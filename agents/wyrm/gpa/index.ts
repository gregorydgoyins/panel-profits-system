/**
 * GPA (GPANALYSIS) AGENT
 * 
 * MANDATE:
 * - Ingest census and sales data from GPAnalysis
 * - Emit observation_type: "sale" | "valuation" | "census"
 * - Write ONLY to pricing_observations table
 * - No price synthesis, normalization, or caps
 * - Log failures, continue operation
 * 
 * GRADE AUTHORITY:
 * - CGC ONLY - All non-CGC grades MUST be discarded before write
 * - grading_company must be explicitly set to "CGC"
 * - Normalize grade strings, never coerce
 * 
 * DATA SOURCE:
 * - GPAnalysis.com - Historical CGC sales and census data
 * - NO API - requires DOM scraping
 * - Hostile layouts, rate limits expected
 * - Session rotation allowed
 * 
 * CONSTRAINTS (from agent_contract.json):
 * - writes_allowed: ["pricing_observations"]
 * - reads_allowed: []
 * - No price filtering (min/max/outlier rejection)
 * - Network access declared explicitly per-agent
 * 
 * PAGE STRUCTURE ASSUMPTIONS (GPAnalysis):
 * - Census page: /census/[title-slug] contains population tables
 * - Sales page: /sales/[title-slug] contains historical transaction records
 * - Grade cells typically in format "9.8", "9.6", etc.
 * - Prices in USD format "$X,XXX.XX" or plain numbers
 * - Census counts as integers
 * - Historical series may have multiple data points per grade
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import agentContract from '../../../contracts/agent_contract.json';
import observationEnum from '../../../contracts/observation_enum.json';

// ============================================================================
// CONTRACT ENFORCEMENT
// ============================================================================

interface AgentContract {
  writes_allowed: string[];
  reads_allowed: string[];
  writes_forbidden: string[];
  network_access: boolean;
  price_synthesis: boolean;
  normalization: boolean;
  caps_allowed: boolean;
  cross_agent_reads: boolean;
  failure_mode: string;
}

const baseContract = agentContract as AgentContract;

// ============================================================================
// PER-AGENT PERMISSION OVERRIDES
// Network access is declared explicitly per-agent, not in base contract.
// Base contract remains maximally restrictive (network_access: false).
// ============================================================================
const AGENT_PERMISSIONS = {
  network_access: true, // Wyrm ingestion agent - requires network for scraping
} as const;

const contract: AgentContract = {
  ...baseContract,
  ...AGENT_PERMISSIONS,
};

function enforceContract(): void {
  if (!contract.writes_allowed.includes('pricing_observations')) {
    throw new Error('CONTRACT VIOLATION: pricing_observations not in writes_allowed');
  }
  
  const FORBIDDEN_TABLES = ['asset_current_prices', 'price_history', 'pricing_candidates', 'pricing_modifiers'];
  for (const table of FORBIDDEN_TABLES) {
    if (!contract.writes_forbidden.includes(table)) {
      throw new Error(`CONTRACT VIOLATION: ${table} must be in writes_forbidden`);
    }
  }
  
  if (contract.reads_allowed.length > 0) {
    throw new Error('CONTRACT VIOLATION: wyrm agents must have empty reads_allowed');
  }
  
  if (!contract.network_access) {
    throw new Error('CONTRACT VIOLATION: network_access must be true for wyrm agents');
  }
  
  if (contract.price_synthesis) {
    throw new Error('CONTRACT VIOLATION: price_synthesis must be false');
  }
  
  if (contract.normalization) {
    throw new Error('CONTRACT VIOLATION: normalization must be false');
  }
  
  if (contract.caps_allowed) {
    throw new Error('CONTRACT VIOLATION: caps_allowed must be false');
  }
  
  if (contract.cross_agent_reads) {
    throw new Error('CONTRACT VIOLATION: cross_agent_reads must be false');
  }
  
  if (contract.failure_mode !== 'log_and_continue') {
    throw new Error('CONTRACT VIOLATION: failure_mode must be log_and_continue');
  }
}

// ============================================================================
// OBSERVATION TYPES
// ============================================================================

type ObservationType = 'sale' | 'listing' | 'valuation' | 'census' | 'demand_signal';

const VALID_OBSERVATION_TYPES = new Set(observationEnum.observation_types);

function validateObservationType(type: string): type is ObservationType {
  return VALID_OBSERVATION_TYPES.has(type);
}

// ============================================================================
// LOGGING INFRASTRUCTURE
// ============================================================================

const LOG_DIR = 'logs/wyrm';
const LOG_FILE = path.join(LOG_DIR, 'gpa.log');

function ensureLogDir(): void {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

function log(level: 'INFO' | 'WARN' | 'ERROR' | 'DEBUG', message: string, data?: Record<string, unknown>): void {
  ensureLogDir();
  const timestamp = new Date().toISOString();
  const entry = {
    timestamp,
    level,
    agent: 'gpa',
    message,
    ...data,
  };
  const line = JSON.stringify(entry) + '\n';
  fs.appendFileSync(LOG_FILE, line);
  
  if (level === 'ERROR') {
    console.error(`[GPA] ${message}`, data || '');
  }
}

// ============================================================================
// PRICING OBSERVATION INTERFACE
// ============================================================================

interface PricingObservation {
  source: string;
  asset_identifier: string;
  observed_price: number | null;
  observation_type: ObservationType;
  grade: string | null;
  grading_company: string | null;
  raw_html_hash: string;
  scraped_at: string;
  metadata: Record<string, unknown>;
}

// ============================================================================
// GPA PAGE STRUCTURE INTERFACES
// RAW FIDELITY: All fields store exactly as scraped - no normalization
// ============================================================================

interface GPACensusRow {
  raw_grade: string;           // Exactly as scraped
  raw_population: string;      // Exactly as scraped
  detected_company: string | null;  // Detected from page context
}

interface GPASaleRecord {
  raw_grade: string;           // Exactly as scraped
  raw_price: string;           // Exactly as scraped (e.g., "$1,234.00")
  raw_sale_date: string | null;
  detected_company: string | null;
  lot_id: string | null;
}

interface GPAValuationRecord {
  raw_grade: string;           // Exactly as scraped
  raw_value: string;           // Exactly as scraped
  detected_company: string | null;
}

// ============================================================================
// CGC DETECTION FROM PAGE CONTENT
// ============================================================================

/**
 * HARD RULE: CGC ONLY
 * GPA agent is the historical spine for CGC pricing.
 * All non-CGC grades MUST be discarded before write.
 * 
 * CGC attribution MUST be detected from page content, NOT hardcoded.
 * Rows lacking explicit CGC markers are discarded.
 */

const CGC_MARKERS = [
  'CGC',
  'CERTIFIED GUARANTY',
  'CERTIFIED GUARANTY COMPANY',
];

const NON_CGC_MARKERS = [
  'CBCS',
  'PGX',
  'PGCX',
];

function detectGradingCompany(rawText: string): string | null {
  const upper = rawText.toUpperCase();
  
  for (const marker of NON_CGC_MARKERS) {
    if (upper.includes(marker)) {
      return marker === 'PGCX' ? 'PGX' : marker;
    }
  }
  
  for (const marker of CGC_MARKERS) {
    if (upper.includes(marker)) {
      return 'CGC';
    }
  }
  
  return null;
}

function isCGCFromPageContext(html: string): boolean {
  const upper = html.toUpperCase();
  
  for (const marker of CGC_MARKERS) {
    if (upper.includes(marker)) {
      return true;
    }
  }
  
  return false;
}

function extractGPAPageIdentifiers(url: string, html: string): Record<string, string | null> {
  const slugMatch = url.match(/\/(?:census|sales)\/([^/?#]+)/i);
  const issueIdMatch = html.match(/issue[_-]?id[:\s"'=]+(\d+)/i);
  const gpaIdMatch = html.match(/gpa[_-]?id[:\s"'=]+(\d+)/i);
  
  return {
    page_slug: slugMatch ? slugMatch[1] : null,
    issue_id: issueIdMatch ? issueIdMatch[1] : null,
    gpa_id: gpaIdMatch ? gpaIdMatch[1] : null,
  };
}

// ============================================================================
// USER AGENT ROTATION
// ============================================================================

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
];

function getRandomUserAgent(): string {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

// ============================================================================
// RAW HASH GENERATION
// ============================================================================

function generateRawHash(data: Record<string, unknown>): string {
  const str = JSON.stringify(data, Object.keys(data).sort());
  return crypto.createHash('sha256').update(str).digest('hex').substring(0, 32);
}

// ============================================================================
// DOM PARSING UTILITIES
// ============================================================================

/**
 * GPA PAGE STRUCTURE NOTES:
 * 
 * Census Tables:
 * - Typically <table> elements with grade columns
 * - Population counts in cells
 * - May have multiple tables (universal, qualified, signature)
 * 
 * Sales History:
 * - Often tabular or list format
 * - Contains: grade, price, date, lot/auction info
 * - Prices in USD format with commas and decimals
 * 
 * RESILIENT SELECTOR STRATEGY:
 * 1. Try specific class/id selectors first
 * 2. Fall back to semantic structure (table > tr > td)
 * 3. Use text content matching as last resort
 */

// ============================================================================
// RAW VALUE PARSING (for observed_price field)
// Parse raw strings to numbers without normalization/averaging/caps
// ============================================================================

function parseRawPrice(rawPrice: string): number | null {
  if (!rawPrice) return null;
  
  const cleaned = rawPrice.replace(/[$,\s]/g, '');
  const num = parseFloat(cleaned);
  
  if (isNaN(num)) return null;
  return num;
}

// ============================================================================
// GPA HTML PARSERS
// RAW FIDELITY: Store exactly as scraped, detect CGC from explicit markers
// ============================================================================

/**
 * Parse census data from GPA HTML
 * 
 * RAW FIDELITY RULES:
 * - Store raw_grade and raw_population exactly as scraped
 * - Detect grading company from page/row context
 * - Do NOT normalize, parse, or transform values
 * 
 * Expected structure (may vary):
 * <table class="census-table">
 *   <tr><th>Grade</th><th>Population</th>...</tr>
 *   <tr><td>9.8</td><td>1,234</td>...</tr>
 * </table>
 */
function parseCensusFromHTML(html: string, pageUrl: string): GPACensusRow[] {
  const rows: GPACensusRow[] = [];
  
  const tableRegex = /<table[^>]*>[\s\S]*?<\/table>/gi;
  const tables = html.match(tableRegex) || [];
  
  for (const table of tables) {
    const tableCompany = detectGradingCompany(table);
    
    const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let rowMatch;
    
    while ((rowMatch = rowRegex.exec(table)) !== null) {
      const rowHtml = rowMatch[1];
      
      const cellRegex = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
      const cells: string[] = [];
      let cellMatch;
      
      while ((cellMatch = cellRegex.exec(rowHtml)) !== null) {
        const cellText = cellMatch[1].replace(/<[^>]*>/g, '').trim();
        cells.push(cellText);
      }
      
      if (cells.length >= 2) {
        const rawGrade = cells[0];
        const rawPopulation = cells[1];
        
        const rowCompany = detectGradingCompany(rowHtml) || tableCompany;
        
        if (rawGrade && rawPopulation) {
          rows.push({
            raw_grade: rawGrade,
            raw_population: rawPopulation,
            detected_company: rowCompany,
          });
        }
      }
    }
  }
  
  log('DEBUG', `Parsed ${rows.length} census rows from ${pageUrl}`);
  return rows;
}

/**
 * Parse sales data from GPA HTML
 * 
 * RAW FIDELITY RULES:
 * - Store raw_grade and raw_price exactly as scraped
 * - Detect grading company from explicit row/table markers ONLY
 * - Do NOT default from page-level markers
 * - No normalization, averaging, interpolation, or caps
 * 
 * Expected structure (may vary):
 * <table class="sales-history">
 *   <tr><th>Grade</th><th>Price</th><th>Date</th><th>Lot</th></tr>
 *   <tr><td>9.8</td><td>$1,234.00</td><td>2024-01-15</td><td>ABC123</td></tr>
 * </table>
 */
function parseSalesFromHTML(html: string, pageUrl: string): GPASaleRecord[] {
  const records: GPASaleRecord[] = [];
  
  const tableRegex = /<table[^>]*>[\s\S]*?<\/table>/gi;
  const tables = html.match(tableRegex) || [];
  
  for (const table of tables) {
    const tableCompany = detectGradingCompany(table);
    
    const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let rowMatch;
    
    while ((rowMatch = rowRegex.exec(table)) !== null) {
      const rowHtml = rowMatch[1];
      
      if (rowHtml.includes('<th')) continue;
      
      const cellRegex = /<td[^>]*>([\s\S]*?)<\/td>/gi;
      const cells: string[] = [];
      let cellMatch;
      
      while ((cellMatch = cellRegex.exec(rowHtml)) !== null) {
        const cellText = cellMatch[1].replace(/<[^>]*>/g, '').trim();
        cells.push(cellText);
      }
      
      if (cells.length >= 2) {
        const rawGrade = cells[0];
        const rawPrice = cells[1];
        const rawSaleDate = cells.length > 2 ? cells[2] : null;
        const lotId = cells.length > 3 ? cells[3] : null;
        
        const rowCompany = detectGradingCompany(rowHtml) || tableCompany;
        
        if (rawGrade && rawPrice) {
          records.push({
            raw_grade: rawGrade,
            raw_price: rawPrice,
            raw_sale_date: rawSaleDate,
            detected_company: rowCompany,
            lot_id: lotId,
          });
        }
      }
    }
  }
  
  log('DEBUG', `Parsed ${records.length} sale records from ${pageUrl}`);
  return records;
}

/**
 * Parse valuation data from GPA HTML
 * 
 * RAW FIDELITY RULES:
 * - Only extract from CGC-specific FMV tables/sections
 * - Store raw_grade and raw_value exactly as scraped
 * - Do NOT use broad regex over full HTML
 * - Require EXPLICIT CGC markers at section or row level ONLY
 * - Do NOT default from page-level markers
 * 
 * GPA may provide computed FMV (Fair Market Value) per grade.
 * These are "valuation" observation types.
 */
function parseValuationsFromHTML(html: string, pageUrl: string): GPAValuationRecord[] {
  const records: GPAValuationRecord[] = [];
  
  const fmvSectionRegex = /<(?:table|div)[^>]*(?:class|id)[^>]*(?:fmv|fair.?market|valuation)[^>]*>([\s\S]*?)<\/(?:table|div)>/gi;
  const fmvSections = html.match(fmvSectionRegex) || [];
  
  for (const section of fmvSections) {
    const sectionCompany = detectGradingCompany(section);
    
    if (sectionCompany !== 'CGC') {
      log('DEBUG', 'Skipping non-CGC valuation section', { sectionCompany });
      continue;
    }
    
    const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let rowMatch;
    
    while ((rowMatch = rowRegex.exec(section)) !== null) {
      const rowHtml = rowMatch[1];
      
      if (rowHtml.includes('<th')) continue;
      
      const cellRegex = /<td[^>]*>([\s\S]*?)<\/td>/gi;
      const cells: string[] = [];
      let cellMatch;
      
      while ((cellMatch = cellRegex.exec(rowHtml)) !== null) {
        const cellText = cellMatch[1].replace(/<[^>]*>/g, '').trim();
        cells.push(cellText);
      }
      
      if (cells.length >= 2) {
        const rawGrade = cells[0];
        const rawValue = cells[1];
        const rowCompany = detectGradingCompany(rowHtml) || sectionCompany;
        
        if (rawGrade && rawValue) {
          records.push({
            raw_grade: rawGrade,
            raw_value: rawValue,
            detected_company: rowCompany,
          });
        }
      }
    }
  }
  
  log('DEBUG', `Parsed ${records.length} valuation records from ${pageUrl}`);
  return records;
}

// ============================================================================
// RATE LIMITING
// ============================================================================

async function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

const MIN_DELAY_MS = 2000;
const MAX_DELAY_MS = 5000;

function getRandomDelay(): number {
  return MIN_DELAY_MS + Math.random() * (MAX_DELAY_MS - MIN_DELAY_MS);
}

// ============================================================================
// HTTP FETCH WITH RETRY
// ============================================================================

interface FetchResult {
  success: boolean;
  html?: string;
  error?: string;
  statusCode?: number;
}

async function fetchPage(url: string, maxRetries: number = 3): Promise<FetchResult> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': getRandomUserAgent(),
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
          'Connection': 'keep-alive',
          'Cache-Control': 'no-cache',
        },
      });
      
      if (response.status === 429) {
        log('WARN', `Rate limited on attempt ${attempt}`, { url, status: 429 });
        await delay(getRandomDelay() * attempt);
        continue;
      }
      
      if (!response.ok) {
        log('WARN', `HTTP ${response.status} on attempt ${attempt}`, { url, status: response.status });
        if (attempt < maxRetries) {
          await delay(getRandomDelay());
          continue;
        }
        return { success: false, error: `HTTP ${response.status}`, statusCode: response.status };
      }
      
      const html = await response.text();
      return { success: true, html };
      
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      log('WARN', `Fetch error on attempt ${attempt}`, { url, error: errorMessage });
      
      if (attempt < maxRetries) {
        await delay(getRandomDelay());
        continue;
      }
      return { success: false, error: errorMessage };
    }
  }
  
  return { success: false, error: 'Max retries exceeded' };
}

// ============================================================================
// OBSERVATION EXTRACTION
// RAW FIDELITY: Store raw values exactly as scraped, CGC-only filtering
// ============================================================================

function extractObservationsFromCensus(
  censusRows: GPACensusRow[],
  assetIdentifier: string,
  pageUrl: string,
  scrapedAt: string,
  pageIdentifiers: Record<string, string | null>
): PricingObservation[] {
  const observations: PricingObservation[] = [];
  
  for (const row of censusRows) {
    if (row.detected_company !== 'CGC') {
      log('DEBUG', `Discarding non-CGC census row`, { 
        raw_grade: row.raw_grade, 
        detected_company: row.detected_company,
      });
      continue;
    }
    
    if (!validateObservationType('census')) {
      log('ERROR', 'Invalid observation type: census');
      continue;
    }
    
    const observation: PricingObservation = {
      source: 'gpa',
      asset_identifier: assetIdentifier,
      observed_price: null,
      observation_type: 'census',
      grade: row.raw_grade,
      grading_company: 'CGC',
      raw_html_hash: generateRawHash({ 
        source: 'gpa', 
        type: 'census',
        raw_grade: row.raw_grade, 
        raw_population: row.raw_population,
        url: pageUrl,
      }),
      scraped_at: scrapedAt,
      metadata: {
        raw_population: row.raw_population,
        page_url: pageUrl,
        observation_subtype: 'census_population',
        ...pageIdentifiers,
      },
    };
    
    observations.push(observation);
  }
  
  return observations;
}

function extractObservationsFromSales(
  saleRecords: GPASaleRecord[],
  assetIdentifier: string,
  pageUrl: string,
  scrapedAt: string,
  pageIdentifiers: Record<string, string | null>
): PricingObservation[] {
  const observations: PricingObservation[] = [];
  
  for (const record of saleRecords) {
    if (record.detected_company !== 'CGC') {
      log('DEBUG', `Discarding non-CGC sale record`, { 
        raw_grade: record.raw_grade, 
        detected_company: record.detected_company,
      });
      continue;
    }
    
    if (!validateObservationType('sale')) {
      log('ERROR', 'Invalid observation type: sale');
      continue;
    }
    
    const parsedPrice = parseRawPrice(record.raw_price);
    
    const observation: PricingObservation = {
      source: 'gpa',
      asset_identifier: assetIdentifier,
      observed_price: parsedPrice,
      observation_type: 'sale',
      grade: record.raw_grade,
      grading_company: 'CGC',
      raw_html_hash: generateRawHash({ 
        source: 'gpa', 
        type: 'sale',
        raw_grade: record.raw_grade, 
        raw_price: record.raw_price,
        raw_sale_date: record.raw_sale_date,
        lot_id: record.lot_id,
        url: pageUrl,
      }),
      scraped_at: scrapedAt,
      metadata: {
        raw_price: record.raw_price,
        raw_sale_date: record.raw_sale_date,
        lot_id: record.lot_id,
        page_url: pageUrl,
        ...pageIdentifiers,
      },
    };
    
    observations.push(observation);
  }
  
  return observations;
}

function extractObservationsFromValuations(
  valuationRecords: GPAValuationRecord[],
  assetIdentifier: string,
  pageUrl: string,
  scrapedAt: string,
  pageIdentifiers: Record<string, string | null>
): PricingObservation[] {
  const observations: PricingObservation[] = [];
  
  for (const record of valuationRecords) {
    if (record.detected_company !== 'CGC') {
      log('DEBUG', `Discarding non-CGC valuation record`, { 
        raw_grade: record.raw_grade, 
        detected_company: record.detected_company,
      });
      continue;
    }
    
    if (!validateObservationType('valuation')) {
      log('ERROR', 'Invalid observation type: valuation');
      continue;
    }
    
    const parsedValue = parseRawPrice(record.raw_value);
    
    const observation: PricingObservation = {
      source: 'gpa',
      asset_identifier: assetIdentifier,
      observed_price: parsedValue,
      observation_type: 'valuation',
      grade: record.raw_grade,
      grading_company: 'CGC',
      raw_html_hash: generateRawHash({ 
        source: 'gpa', 
        type: 'valuation',
        raw_grade: record.raw_grade, 
        raw_value: record.raw_value,
        url: pageUrl,
      }),
      scraped_at: scrapedAt,
      metadata: {
        raw_value: record.raw_value,
        page_url: pageUrl,
        value_type: 'gpa_fmv',
        ...pageIdentifiers,
      },
    };
    
    observations.push(observation);
  }
  
  return observations;
}

// ============================================================================
// SUPABASE WRITE
// ============================================================================

async function writeObservations(
  supabase: SupabaseClient,
  observations: PricingObservation[]
): Promise<{ written: number; errors: number }> {
  let written = 0;
  let errors = 0;
  
  for (const obs of observations) {
    try {
      const { error } = await supabase
        .from('pricing_observations')
        .insert({
          source: obs.source,
          asset_identifier: obs.asset_identifier,
          observed_price: obs.observed_price,
          observation_type: obs.observation_type,
          grade: obs.grade,
          grading_company: obs.grading_company,
          raw_html_hash: obs.raw_html_hash,
          scraped_at: obs.scraped_at,
          metadata: obs.metadata,
        });
      
      if (error) {
        log('ERROR', 'Failed to write observation', { 
          asset: obs.asset_identifier, 
          error: error.message,
          code: error.code,
        });
        errors++;
      } else {
        written++;
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      log('ERROR', 'Exception writing observation', { 
        asset: obs.asset_identifier, 
        error: errorMessage,
      });
      errors++;
    }
  }
  
  return { written, errors };
}

// ============================================================================
// SCRAPE TARGET INTERFACE
// ============================================================================

interface ScrapeTarget {
  asset_identifier: string;
  census_url?: string;
  sales_url?: string;
}

// ============================================================================
// MAIN SCRAPE FUNCTION
// ============================================================================

async function scrapeTarget(
  supabase: SupabaseClient,
  target: ScrapeTarget
): Promise<{ observations: number; errors: number }> {
  const scrapedAt = new Date().toISOString();
  let totalObservations = 0;
  let totalErrors = 0;
  
  if (target.census_url) {
    log('INFO', `Fetching census page`, { url: target.census_url });
    const result = await fetchPage(target.census_url);
    
    if (result.success && result.html) {
      const pageIdentifiers = extractGPAPageIdentifiers(target.census_url, result.html);
      const censusRows = parseCensusFromHTML(result.html, target.census_url);
      const observations = extractObservationsFromCensus(
        censusRows,
        target.asset_identifier,
        target.census_url,
        scrapedAt,
        pageIdentifiers
      );
      
      if (observations.length > 0) {
        const { written, errors } = await writeObservations(supabase, observations);
        totalObservations += written;
        totalErrors += errors;
        log('INFO', `Census observations written`, { 
          asset: target.asset_identifier, 
          written, 
          errors,
        });
      }
    } else {
      log('ERROR', `Failed to fetch census page`, { 
        url: target.census_url, 
        error: result.error,
      });
      totalErrors++;
    }
    
    await delay(getRandomDelay());
  }
  
  if (target.sales_url) {
    log('INFO', `Fetching sales page`, { url: target.sales_url });
    const result = await fetchPage(target.sales_url);
    
    if (result.success && result.html) {
      const pageIdentifiers = extractGPAPageIdentifiers(target.sales_url, result.html);
      const saleRecords = parseSalesFromHTML(result.html, target.sales_url);
      const salesObservations = extractObservationsFromSales(
        saleRecords,
        target.asset_identifier,
        target.sales_url,
        scrapedAt,
        pageIdentifiers
      );
      
      const valuationRecords = parseValuationsFromHTML(result.html, target.sales_url);
      const valuationObservations = extractObservationsFromValuations(
        valuationRecords,
        target.asset_identifier,
        target.sales_url,
        scrapedAt,
        pageIdentifiers
      );
      
      const allObservations = [...salesObservations, ...valuationObservations];
      
      if (allObservations.length > 0) {
        const { written, errors } = await writeObservations(supabase, allObservations);
        totalObservations += written;
        totalErrors += errors;
        log('INFO', `Sales/valuation observations written`, { 
          asset: target.asset_identifier, 
          written, 
          errors,
        });
      }
    } else {
      log('ERROR', `Failed to fetch sales page`, { 
        url: target.sales_url, 
        error: result.error,
      });
      totalErrors++;
    }
  }
  
  return { observations: totalObservations, errors: totalErrors };
}

// ============================================================================
// EXPORTED RUN FUNCTION
// ============================================================================

export interface GPAAgentConfig {
  targets: ScrapeTarget[];
  supabaseUrl?: string;
  supabaseKey?: string;
}

export async function run(config?: GPAAgentConfig): Promise<void> {
  log('INFO', 'GPA Agent starting');
  
  try {
    enforceContract();
    log('INFO', 'Contract enforcement passed');
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    log('ERROR', 'Contract enforcement failed', { error: errorMessage });
    throw err;
  }
  
  const supabaseUrl = config?.supabaseUrl || process.env.SUPABASE_URL;
  const supabaseKey = config?.supabaseKey || process.env.SUPABASE_SERVICE_ROLE_KEY;
  
  if (!supabaseUrl || !supabaseKey) {
    log('ERROR', 'Missing Supabase credentials');
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY required');
  }
  
  const supabase = createClient(supabaseUrl, supabaseKey);
  
  const targets = config?.targets || [];
  
  if (targets.length === 0) {
    log('INFO', 'No targets provided - dry run complete');
    return;
  }
  
  let totalObservations = 0;
  let totalErrors = 0;
  let processedTargets = 0;
  
  for (const target of targets) {
    try {
      log('INFO', `Processing target`, { asset: target.asset_identifier });
      
      const { observations, errors } = await scrapeTarget(supabase, target);
      totalObservations += observations;
      totalErrors += errors;
      processedTargets++;
      
      await delay(getRandomDelay());
      
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      log('ERROR', 'Target processing failed', { 
        asset: target.asset_identifier, 
        error: errorMessage,
      });
      totalErrors++;
    }
  }
  
  log('INFO', 'GPA Agent run complete', {
    targets_processed: processedTargets,
    total_observations: totalObservations,
    total_errors: totalErrors,
  });
}

export default { run };
