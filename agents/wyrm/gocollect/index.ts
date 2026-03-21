/**
 * GOCOLLECT AGENT
 * 
 * MANDATE:
 * - Ingest market pricing and census data from GoCollect
 * - Emit observation_type: "sale" | "valuation" | "census"
 * - Write ONLY to pricing_observations table
 * - No price synthesis, normalization, or caps
 * - Log failures, continue operation
 * 
 * GRADING COMPANY AUTHORITY:
 * - MULTI-COMPANY: CGC, CBCS, PGX supported
 * - grading_company MUST be explicitly detected at ROW level
 * - If grading company cannot be determined, discard the record
 * - NO page-level defaults
 * - NO inference
 * 
 * DATA SOURCE:
 * - GoCollect.com - Market pricing and census data
 * - NO API - requires DOM scraping
 * - Pages may mix grading companies; treat each row independently
 * 
 * CONSTRAINTS (from agent_contract.json):
 * - writes_allowed: ["pricing_observations"]
 * - reads_allowed: []
 * - No price filtering (min/max/outlier rejection)
 * - Network access declared explicitly per-agent
 * 
 * PAGE STRUCTURE ASSUMPTIONS (GoCollect):
 * - Market page: /comic/[title-slug] contains pricing and census tables
 * - Grade cells typically in format "9.8", "9.6", etc.
 * - Grading company labels: CGC, CBCS, PGX in row context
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
const LOG_FILE = path.join(LOG_DIR, 'gocollect.log');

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
    agent: 'gocollect',
    message,
    ...data,
  };
  const line = JSON.stringify(entry) + '\n';
  fs.appendFileSync(LOG_FILE, line);
  
  if (level === 'ERROR') {
    console.error(`[GOCOLLECT] ${message}`, data || '');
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
// GOCOLLECT PAGE STRUCTURE INTERFACES
// RAW FIDELITY: All fields store exactly as scraped - no normalization
// ============================================================================

interface GoCollectCensusRow {
  raw_grade: string;           // Exactly as scraped
  raw_population: string;      // Exactly as scraped
  detected_company: string | null;  // Detected from row context ONLY
}

interface GoCollectSaleRecord {
  raw_grade: string;           // Exactly as scraped
  raw_price: string;           // Exactly as scraped (e.g., "$1,234.00")
  raw_sale_date: string | null;
  detected_company: string | null;  // Detected from row context ONLY
  sale_id: string | null;
}

interface GoCollectValuationRecord {
  raw_grade: string;           // Exactly as scraped
  raw_value: string;           // Exactly as scraped
  detected_company: string | null;  // Detected from row context ONLY
  value_type: string | null;   // e.g., "FMV", "Last Sale", "Avg"
}

// ============================================================================
// GRADING COMPANY DETECTION - ROW LEVEL ONLY
// ============================================================================

/**
 * HARD RULE: GRADING COMPANY MUST BE EXPLICIT AT ROW LEVEL
 * 
 * GoCollect agent supports CGC, CBCS, and PGX.
 * Detection strategy:
 * 1. Check for explicit grading company markers in the row HTML
 * 2. If no explicit marker found, return null (record will be discarded)
 * 3. NO page-level defaults
 * 4. NO inference from grade format
 * 
 * Markers are checked in order of specificity:
 * - First check for CBCS and PGX (more specific)
 * - Then check for CGC (most common)
 */

type GradingCompany = 'CGC' | 'CBCS' | 'PGX';

const VALID_GRADING_COMPANIES: GradingCompany[] = ['CGC', 'CBCS', 'PGX'];

const GRADING_COMPANY_MARKERS: Record<GradingCompany, string[]> = {
  CGC: ['CGC', 'CERTIFIED GUARANTY', 'CERTIFIED GUARANTY COMPANY'],
  CBCS: ['CBCS', 'COMIC BOOK CERTIFICATION SERVICE'],
  PGX: ['PGX', 'PGCX', 'PROFESSIONAL GRADING EXPERTS'],
};

/**
 * Detect grading company from row-level HTML content ONLY.
 * Returns null if no explicit marker found - record will be discarded.
 * 
 * IMPORTANT: This function must be called with row-level HTML only,
 * not page-level or section-level content.
 */
function detectGradingCompanyFromRow(rowHtml: string): GradingCompany | null {
  const upper = rowHtml.toUpperCase();
  
  // Check CBCS first (more specific than CGC)
  for (const marker of GRADING_COMPANY_MARKERS.CBCS) {
    if (upper.includes(marker)) {
      return 'CBCS';
    }
  }
  
  // Check PGX second
  for (const marker of GRADING_COMPANY_MARKERS.PGX) {
    if (upper.includes(marker)) {
      return 'PGX';
    }
  }
  
  // Check CGC last (most common, but also substring of other markers)
  for (const marker of GRADING_COMPANY_MARKERS.CGC) {
    if (upper.includes(marker)) {
      return 'CGC';
    }
  }
  
  return null;
}

/**
 * Validate that a grading company is one of the allowed values.
 */
function isValidGradingCompany(company: string | null): company is GradingCompany {
  return company !== null && VALID_GRADING_COMPANIES.includes(company as GradingCompany);
}

// ============================================================================
// RAW PRICE PARSING
// ============================================================================

/**
 * Parse raw price string to numeric value.
 * 
 * RAW FIDELITY: This extracts the numeric value ONLY for observed_price.
 * The original raw_price string is preserved in metadata for traceability.
 * 
 * No normalization, averaging, or caps applied.
 */
function parseRawPrice(rawPrice: string): number | null {
  if (!rawPrice) return null;
  
  // Remove currency symbols, commas, and whitespace
  const cleaned = rawPrice.replace(/[$,\s]/g, '').trim();
  
  // Parse as float
  const value = parseFloat(cleaned);
  
  if (isNaN(value) || !isFinite(value)) {
    return null;
  }
  
  return value;
}

// ============================================================================
// RAW HTML HASH GENERATION
// ============================================================================

function generateRawHash(data: Record<string, unknown>): string {
  const content = JSON.stringify(data);
  return crypto.createHash('sha256').update(content).digest('hex').substring(0, 32);
}

// ============================================================================
// NETWORK UTILITIES
// ============================================================================

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15',
];

function getRandomUserAgent(): string {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

function getRandomDelay(): number {
  return 2000 + Math.random() * 3000;
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

interface FetchResult {
  success: boolean;
  html?: string;
  error?: string;
}

async function fetchPage(url: string): Promise<FetchResult> {
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': getRandomUserAgent(),
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
      },
    });
    
    if (!response.ok) {
      return {
        success: false,
        error: `HTTP ${response.status}: ${response.statusText}`,
      };
    }
    
    const html = await response.text();
    return { success: true, html };
    
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    return { success: false, error: errorMessage };
  }
}

// ============================================================================
// GOCOLLECT PAGE IDENTIFIER EXTRACTION
// ============================================================================

interface GoCollectPageIdentifiers {
  gocollect_issue_id?: string;
  gocollect_slug?: string;
  gocollect_url?: string;
}

function extractGoCollectPageIdentifiers(url: string, html: string): GoCollectPageIdentifiers {
  const identifiers: GoCollectPageIdentifiers = {
    gocollect_url: url,
  };
  
  // Extract slug from URL: /comic/amazing-spider-man-1-1963 -> amazing-spider-man-1-1963
  const slugMatch = url.match(/\/comic\/([^/?#]+)/i);
  if (slugMatch) {
    identifiers.gocollect_slug = slugMatch[1];
  }
  
  // Extract issue ID from page content (data attribute or meta tag)
  const issueIdMatch = html.match(/data-issue-id=["'](\d+)["']/i) ||
                       html.match(/data-comic-id=["'](\d+)["']/i) ||
                       html.match(/issue_id["']?\s*:\s*["']?(\d+)/i);
  if (issueIdMatch) {
    identifiers.gocollect_issue_id = issueIdMatch[1];
  }
  
  return identifiers;
}

// ============================================================================
// CENSUS TABLE PARSING
// ============================================================================

/**
 * Parse census data from GoCollect HTML.
 * 
 * RAW FIDELITY RULES:
 * - Detect grading company at ROW level ONLY
 * - Store raw_grade and raw_population exactly as scraped
 * - No page-level defaults for grading company
 * - Rows without explicit grading company markers are discarded
 * 
 * GoCollect census tables typically show population counts per grade.
 * Tables may mix grading companies - each row must be checked independently.
 */
function parseCensusFromHTML(html: string, pageUrl: string): GoCollectCensusRow[] {
  const records: GoCollectCensusRow[] = [];
  
  // Find census/population tables
  // GoCollect uses various class names for census sections
  const censusSectionRegex = /<(?:table|div)[^>]*(?:class|id)[^>]*(?:census|population|graded-count|grade-pop)[^>]*>([\s\S]*?)<\/(?:table|div)>/gi;
  const censusSections = html.match(censusSectionRegex) || [];
  
  // Also try to find tables with census-like headers
  const tableRegex = /<table[^>]*>([\s\S]*?)<\/table>/gi;
  const allTables = html.match(tableRegex) || [];
  
  const tablesToProcess = [...censusSections];
  for (const table of allTables) {
    const upperTable = table.toUpperCase();
    if (upperTable.includes('CENSUS') || 
        upperTable.includes('POPULATION') || 
        upperTable.includes('GRADED') ||
        (upperTable.includes('GRADE') && upperTable.includes('COUNT'))) {
      if (!tablesToProcess.includes(table)) {
        tablesToProcess.push(table);
      }
    }
  }
  
  for (const tableHtml of tablesToProcess) {
    const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let rowMatch;
    
    while ((rowMatch = rowRegex.exec(tableHtml)) !== null) {
      const rowHtml = rowMatch[0]; // Full row including <tr> tags
      const rowContent = rowMatch[1];
      
      // Skip header rows
      if (rowContent.includes('<th')) continue;
      
      // HARD RULE: Detect grading company at ROW level ONLY
      const detectedCompany = detectGradingCompanyFromRow(rowHtml);
      
      if (!isValidGradingCompany(detectedCompany)) {
        log('DEBUG', 'Discarding census row: no explicit grading company marker', { 
          rowPreview: rowContent.substring(0, 100),
        });
        continue;
      }
      
      // Extract cells
      const cellRegex = /<td[^>]*>([\s\S]*?)<\/td>/gi;
      const cells: string[] = [];
      let cellMatch;
      
      while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
        const cellText = cellMatch[1].replace(/<[^>]*>/g, '').trim();
        cells.push(cellText);
      }
      
      // GoCollect census rows typically: Grade | Count or Company | Grade | Count
      if (cells.length >= 2) {
        // Find grade-like and count-like values
        let rawGrade: string | null = null;
        let rawPopulation: string | null = null;
        
        for (const cell of cells) {
          // Grade pattern: numeric or numeric with decimal (9.8, 10.0, etc.)
          if (/^\d+\.?\d*$/.test(cell) && parseFloat(cell) <= 10) {
            if (!rawGrade) rawGrade = cell;
            else if (!rawPopulation) rawPopulation = cell;
          }
          // Population pattern: integer, possibly with commas
          else if (/^[\d,]+$/.test(cell.replace(/,/g, ''))) {
            rawPopulation = cell;
          }
        }
        
        if (rawGrade && rawPopulation) {
          records.push({
            raw_grade: rawGrade,
            raw_population: rawPopulation,
            detected_company: detectedCompany,
          });
        }
      }
    }
  }
  
  log('DEBUG', `Parsed ${records.length} census records from ${pageUrl}`);
  return records;
}

// ============================================================================
// SALES TABLE PARSING
// ============================================================================

/**
 * Parse sales data from GoCollect HTML.
 * 
 * RAW FIDELITY RULES:
 * - Detect grading company at ROW level ONLY
 * - Store raw_grade, raw_price, raw_sale_date exactly as scraped
 * - No page-level defaults for grading company
 * - Rows without explicit grading company markers are discarded
 * 
 * GoCollect sales tables show historical transaction data.
 * Tables may mix grading companies - each row must be checked independently.
 */
function parseSalesFromHTML(html: string, pageUrl: string): GoCollectSaleRecord[] {
  const records: GoCollectSaleRecord[] = [];
  
  // Find sales/transaction tables
  const salesSectionRegex = /<(?:table|div)[^>]*(?:class|id)[^>]*(?:sales|transaction|sold|history|price-history)[^>]*>([\s\S]*?)<\/(?:table|div)>/gi;
  const salesSections = html.match(salesSectionRegex) || [];
  
  // Also try to find tables with sales-like headers
  const tableRegex = /<table[^>]*>([\s\S]*?)<\/table>/gi;
  const allTables = html.match(tableRegex) || [];
  
  const tablesToProcess = [...salesSections];
  for (const table of allTables) {
    const upperTable = table.toUpperCase();
    if (upperTable.includes('SALE') || 
        upperTable.includes('SOLD') || 
        upperTable.includes('AUCTION') ||
        upperTable.includes('TRANSACTION') ||
        (upperTable.includes('DATE') && upperTable.includes('PRICE'))) {
      if (!tablesToProcess.includes(table)) {
        tablesToProcess.push(table);
      }
    }
  }
  
  for (const tableHtml of tablesToProcess) {
    const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let rowMatch;
    
    while ((rowMatch = rowRegex.exec(tableHtml)) !== null) {
      const rowHtml = rowMatch[0]; // Full row including <tr> tags
      const rowContent = rowMatch[1];
      
      // Skip header rows
      if (rowContent.includes('<th')) continue;
      
      // HARD RULE: Detect grading company at ROW level ONLY
      const detectedCompany = detectGradingCompanyFromRow(rowHtml);
      
      if (!isValidGradingCompany(detectedCompany)) {
        log('DEBUG', 'Discarding sale row: no explicit grading company marker', { 
          rowPreview: rowContent.substring(0, 100),
        });
        continue;
      }
      
      // Extract cells
      const cellRegex = /<td[^>]*>([\s\S]*?)<\/td>/gi;
      const cells: string[] = [];
      let cellMatch;
      
      while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
        const cellText = cellMatch[1].replace(/<[^>]*>/g, '').trim();
        cells.push(cellText);
      }
      
      // GoCollect sales rows typically: Date | Grade | Price or similar
      if (cells.length >= 2) {
        let rawGrade: string | null = null;
        let rawPrice: string | null = null;
        let rawSaleDate: string | null = null;
        
        for (const cell of cells) {
          // Grade pattern: numeric grade (9.8, 10.0, etc.)
          if (/^\d+\.?\d*$/.test(cell) && parseFloat(cell) <= 10) {
            if (!rawGrade) rawGrade = cell;
          }
          // Price pattern: starts with $ or is pure number with commas
          else if (cell.startsWith('$') || /^\$?[\d,]+\.?\d*$/.test(cell)) {
            rawPrice = cell;
          }
          // Date pattern: various formats
          else if (/\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}/.test(cell) ||
                   /\w+\s+\d{1,2},?\s+\d{4}/.test(cell) ||
                   /\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}/.test(cell)) {
            rawSaleDate = cell;
          }
        }
        
        if (rawGrade && rawPrice) {
          // Generate a sale ID from row content for deduplication
          const saleId = generateRawHash({ 
            grade: rawGrade, 
            price: rawPrice, 
            date: rawSaleDate,
            company: detectedCompany,
          }).substring(0, 16);
          
          records.push({
            raw_grade: rawGrade,
            raw_price: rawPrice,
            raw_sale_date: rawSaleDate,
            detected_company: detectedCompany,
            sale_id: saleId,
          });
        }
      }
    }
  }
  
  log('DEBUG', `Parsed ${records.length} sale records from ${pageUrl}`);
  return records;
}

// ============================================================================
// VALUATION TABLE PARSING
// ============================================================================

/**
 * Parse valuation data from GoCollect HTML.
 * 
 * RAW FIDELITY RULES:
 * - Detect grading company at ROW level ONLY
 * - Store raw_grade and raw_value exactly as scraped
 * - No page-level defaults for grading company
 * - Rows without explicit grading company markers are discarded
 * 
 * GoCollect valuation tables show FMV, averages, and other computed values.
 * These are "valuation" observation types, distinct from actual sales.
 */
function parseValuationsFromHTML(html: string, pageUrl: string): GoCollectValuationRecord[] {
  const records: GoCollectValuationRecord[] = [];
  
  // Find valuation/FMV tables
  const valuationSectionRegex = /<(?:table|div)[^>]*(?:class|id)[^>]*(?:value|fmv|fair.?market|price-guide|current-value)[^>]*>([\s\S]*?)<\/(?:table|div)>/gi;
  const valuationSections = html.match(valuationSectionRegex) || [];
  
  // Also try to find tables with valuation-like headers
  const tableRegex = /<table[^>]*>([\s\S]*?)<\/table>/gi;
  const allTables = html.match(tableRegex) || [];
  
  const tablesToProcess = [...valuationSections];
  for (const table of allTables) {
    const upperTable = table.toUpperCase();
    if (upperTable.includes('VALUE') || 
        upperTable.includes('FMV') || 
        upperTable.includes('FAIR MARKET') ||
        upperTable.includes('PRICE GUIDE') ||
        (upperTable.includes('GRADE') && upperTable.includes('VALUE'))) {
      if (!tablesToProcess.includes(table)) {
        tablesToProcess.push(table);
      }
    }
  }
  
  for (const tableHtml of tablesToProcess) {
    const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let rowMatch;
    
    while ((rowMatch = rowRegex.exec(tableHtml)) !== null) {
      const rowHtml = rowMatch[0]; // Full row including <tr> tags
      const rowContent = rowMatch[1];
      
      // Skip header rows
      if (rowContent.includes('<th')) continue;
      
      // HARD RULE: Detect grading company at ROW level ONLY
      const detectedCompany = detectGradingCompanyFromRow(rowHtml);
      
      if (!isValidGradingCompany(detectedCompany)) {
        log('DEBUG', 'Discarding valuation row: no explicit grading company marker', { 
          rowPreview: rowContent.substring(0, 100),
        });
        continue;
      }
      
      // Extract cells
      const cellRegex = /<td[^>]*>([\s\S]*?)<\/td>/gi;
      const cells: string[] = [];
      let cellMatch;
      
      while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
        const cellText = cellMatch[1].replace(/<[^>]*>/g, '').trim();
        cells.push(cellText);
      }
      
      // GoCollect valuation rows typically: Grade | Value or Company | Grade | Value
      if (cells.length >= 2) {
        let rawGrade: string | null = null;
        let rawValue: string | null = null;
        let valueType: string | null = null;
        
        for (const cell of cells) {
          // Grade pattern: numeric grade (9.8, 10.0, etc.)
          if (/^\d+\.?\d*$/.test(cell) && parseFloat(cell) <= 10) {
            if (!rawGrade) rawGrade = cell;
          }
          // Value pattern: starts with $ or is pure number with commas
          else if (cell.startsWith('$') || /^\$?[\d,]+\.?\d*$/.test(cell)) {
            rawValue = cell;
          }
          // Value type indicators
          else if (/fmv|fair.?market|avg|average|last/i.test(cell)) {
            valueType = cell;
          }
        }
        
        if (rawGrade && rawValue) {
          records.push({
            raw_grade: rawGrade,
            raw_value: rawValue,
            detected_company: detectedCompany,
            value_type: valueType || 'gocollect_value',
          });
        }
      }
    }
  }
  
  log('DEBUG', `Parsed ${records.length} valuation records from ${pageUrl}`);
  return records;
}

// ============================================================================
// OBSERVATION EXTRACTION - CENSUS
// ============================================================================

function extractObservationsFromCensus(
  records: GoCollectCensusRow[],
  assetIdentifier: string,
  pageUrl: string,
  scrapedAt: string,
  pageIdentifiers: GoCollectPageIdentifiers
): PricingObservation[] {
  const observations: PricingObservation[] = [];
  
  for (const record of records) {
    // HARD RULE: Only accept valid grading companies
    if (!isValidGradingCompany(record.detected_company)) {
      log('DEBUG', `Discarding census record: invalid grading company`, { 
        raw_grade: record.raw_grade, 
        detected_company: record.detected_company,
      });
      continue;
    }
    
    if (!validateObservationType('census')) {
      log('ERROR', 'Invalid observation type: census');
      continue;
    }
    
    const observation: PricingObservation = {
      source: 'gocollect',
      asset_identifier: assetIdentifier,
      observed_price: null, // Census has NO price
      observation_type: 'census',
      grade: record.raw_grade,
      grading_company: record.detected_company,
      raw_html_hash: generateRawHash({ 
        source: 'gocollect', 
        type: 'census',
        raw_grade: record.raw_grade, 
        raw_population: record.raw_population,
        grading_company: record.detected_company,
        url: pageUrl,
      }),
      scraped_at: scrapedAt,
      metadata: {
        raw_population: record.raw_population,
        page_url: pageUrl,
        ...pageIdentifiers,
      },
    };
    
    observations.push(observation);
  }
  
  return observations;
}

// ============================================================================
// OBSERVATION EXTRACTION - SALES
// ============================================================================

function extractObservationsFromSales(
  records: GoCollectSaleRecord[],
  assetIdentifier: string,
  pageUrl: string,
  scrapedAt: string,
  pageIdentifiers: GoCollectPageIdentifiers
): PricingObservation[] {
  const observations: PricingObservation[] = [];
  
  for (const record of records) {
    // HARD RULE: Only accept valid grading companies
    if (!isValidGradingCompany(record.detected_company)) {
      log('DEBUG', `Discarding sale record: invalid grading company`, { 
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
      source: 'gocollect',
      asset_identifier: assetIdentifier,
      observed_price: parsedPrice,
      observation_type: 'sale',
      grade: record.raw_grade,
      grading_company: record.detected_company,
      raw_html_hash: generateRawHash({ 
        source: 'gocollect', 
        type: 'sale',
        raw_grade: record.raw_grade, 
        raw_price: record.raw_price,
        raw_sale_date: record.raw_sale_date,
        grading_company: record.detected_company,
        sale_id: record.sale_id,
        url: pageUrl,
      }),
      scraped_at: scrapedAt,
      metadata: {
        raw_price: record.raw_price,
        raw_sale_date: record.raw_sale_date,
        sale_id: record.sale_id,
        page_url: pageUrl,
        ...pageIdentifiers,
      },
    };
    
    observations.push(observation);
  }
  
  return observations;
}

// ============================================================================
// OBSERVATION EXTRACTION - VALUATIONS
// ============================================================================

function extractObservationsFromValuations(
  records: GoCollectValuationRecord[],
  assetIdentifier: string,
  pageUrl: string,
  scrapedAt: string,
  pageIdentifiers: GoCollectPageIdentifiers
): PricingObservation[] {
  const observations: PricingObservation[] = [];
  
  for (const record of records) {
    // HARD RULE: Only accept valid grading companies
    if (!isValidGradingCompany(record.detected_company)) {
      log('DEBUG', `Discarding valuation record: invalid grading company`, { 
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
      source: 'gocollect',
      asset_identifier: assetIdentifier,
      observed_price: parsedValue,
      observation_type: 'valuation',
      grade: record.raw_grade,
      grading_company: record.detected_company,
      raw_html_hash: generateRawHash({ 
        source: 'gocollect', 
        type: 'valuation',
        raw_grade: record.raw_grade, 
        raw_value: record.raw_value,
        grading_company: record.detected_company,
        value_type: record.value_type,
        url: pageUrl,
      }),
      scraped_at: scrapedAt,
      metadata: {
        raw_value: record.raw_value,
        value_type: record.value_type,
        page_url: pageUrl,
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
  market_url?: string;  // GoCollect typically has single page with all data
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
  
  if (target.market_url) {
    log('INFO', `Fetching market page`, { url: target.market_url });
    const result = await fetchPage(target.market_url);
    
    if (result.success && result.html) {
      const pageIdentifiers = extractGoCollectPageIdentifiers(target.market_url, result.html);
      
      // Parse all data types from the same page
      const censusRows = parseCensusFromHTML(result.html, target.market_url);
      const saleRecords = parseSalesFromHTML(result.html, target.market_url);
      const valuationRecords = parseValuationsFromHTML(result.html, target.market_url);
      
      // Extract observations for each type
      const censusObservations = extractObservationsFromCensus(
        censusRows,
        target.asset_identifier,
        target.market_url,
        scrapedAt,
        pageIdentifiers
      );
      
      const salesObservations = extractObservationsFromSales(
        saleRecords,
        target.asset_identifier,
        target.market_url,
        scrapedAt,
        pageIdentifiers
      );
      
      const valuationObservations = extractObservationsFromValuations(
        valuationRecords,
        target.asset_identifier,
        target.market_url,
        scrapedAt,
        pageIdentifiers
      );
      
      const allObservations = [
        ...censusObservations,
        ...salesObservations,
        ...valuationObservations,
      ];
      
      if (allObservations.length > 0) {
        const { written, errors } = await writeObservations(supabase, allObservations);
        totalObservations += written;
        totalErrors += errors;
        log('INFO', `Observations written`, { 
          asset: target.asset_identifier, 
          census: censusObservations.length,
          sales: salesObservations.length,
          valuations: valuationObservations.length,
          written, 
          errors,
        });
      } else {
        log('WARN', `No observations extracted`, { 
          asset: target.asset_identifier,
          url: target.market_url,
        });
      }
    } else {
      log('ERROR', `Failed to fetch market page`, { 
        url: target.market_url, 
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

export interface GoCollectAgentConfig {
  targets: ScrapeTarget[];
  supabaseUrl?: string;
  supabaseKey?: string;
}

export async function run(config?: GoCollectAgentConfig): Promise<void> {
  log('INFO', 'GoCollect Agent starting');
  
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
  
  log('INFO', 'GoCollect Agent run complete', {
    targets_processed: processedTargets,
    total_observations: totalObservations,
    total_errors: totalErrors,
  });
}

export default { run };
