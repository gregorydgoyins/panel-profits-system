/**
 * COVERPRICE AGENT
 * 
 * MANDATE:
 * - Ingest RAW pricing primary and graded summary observations from CoverPrice
 * - Emit observation_type: "sale" | "valuation"
 * - Write ONLY to pricing_observations table
 * - No price synthesis, normalization, or caps
 * - Log failures, continue operation
 * 
 * RAW PRICING AUTHORITY:
 * - RAW pricing is the PRIMARY raw market observation
 * - RAW pricing rows MUST have:
 *   grade = null
 *   grading_company = null
 * - No inferred grades for raw pricing
 * 
 * GRADED SUMMARY HANDLING:
 * - Graded pricing from CoverPrice is SUMMARY-LEVEL only
 * - These rows MUST be emitted as observation_type = "valuation"
 * - Do NOT attempt grade-by-grade authority
 * - Do NOT replace GPA or GoCollect graded pricing
 * - Graded summaries may include grade ranges or aggregate values
 * 
 * DATA SOURCE:
 * - CoverPrice.com - RAW pricing primary + graded summaries
 * - NO API - requires DOM scraping
 * - Variants must be preserved distinctly in metadata
 * 
 * CONSTRAINTS (from agent_contract.json):
 * - writes_allowed: ["pricing_observations"]
 * - reads_allowed: []
 * - No price filtering (min/max/outlier rejection)
 * - Network access declared explicitly per-agent
 * 
 * PAGE STRUCTURE ASSUMPTIONS (CoverPrice):
 * - Issue page: /comic/[publisher]/[title]/[issue] contains pricing data
 * - RAW pricing typically labeled "Raw" or "Ungraded"
 * - Graded pricing may show as "Graded" or with grade labels (9.8, NM, etc.)
 * - Prices in USD format "$X.XX" or plain numbers
 * - Variants identified by cover letter, printing, or variant name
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
// CoverPrice emits: sale, valuation
// NO census emissions from this agent
// ============================================================================

type ObservationType = 'sale' | 'listing' | 'valuation' | 'census' | 'demand_signal';

const VALID_OBSERVATION_TYPES = new Set(observationEnum.observation_types);

// CoverPrice-specific allowed types (no census)
const COVERPRICE_ALLOWED_TYPES: Set<string> = new Set(['sale', 'valuation']);

function validateObservationType(type: string): type is ObservationType {
  return VALID_OBSERVATION_TYPES.has(type) && COVERPRICE_ALLOWED_TYPES.has(type);
}

// ============================================================================
// LOGGING INFRASTRUCTURE
// ============================================================================

const LOG_DIR = 'logs/wyrm';
const LOG_FILE = path.join(LOG_DIR, 'coverprice.log');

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
    agent: 'coverprice',
    message,
    ...data,
  };
  const line = JSON.stringify(entry) + '\n';
  fs.appendFileSync(LOG_FILE, line);
  
  if (level === 'ERROR') {
    console.error(`[COVERPRICE] ${message}`, data || '');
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
// COVERPRICE PAGE STRUCTURE INTERFACES
// RAW FIDELITY: All fields store exactly as scraped - no normalization
// ============================================================================

/**
 * RAW PRICING RECORD
 * 
 * RAW pricing is the PRIMARY raw market observation from CoverPrice.
 * These records MUST have:
 * - grade = null (REQUIRED - RAW means ungraded)
 * - grading_company = null (REQUIRED - no grading company for raw)
 * - observation_type = "valuation" or "sale"
 */
interface CoverPriceRawRecord {
  raw_price: string;           // Exactly as scraped (e.g., "$25.00")
  raw_label: string;           // e.g., "Raw", "Ungraded", "Near Mint Raw"
  price_type: 'valuation' | 'sale';
  variant_info: string | null; // Cover letter, printing, variant name
  sale_date: string | null;    // Only for sale type
}

/**
 * GRADED SUMMARY RECORD
 * 
 * Graded pricing from CoverPrice is SUMMARY-LEVEL only.
 * These records:
 * - Are emitted as observation_type = "valuation" ONLY
 * - Do NOT replace grade-by-grade authority from GPA/GoCollect
 * - May contain grade ranges or aggregate values
 * - grading_company is optional (CoverPrice may not specify)
 */
interface CoverPriceGradedSummaryRecord {
  raw_grade: string;           // Exactly as scraped (e.g., "9.8", "NM", "9.0-9.2")
  raw_price: string;           // Exactly as scraped
  raw_label: string;           // e.g., "Graded", "CGC 9.8", "High Grade"
  grading_company: string | null; // May be null if not specified
  variant_info: string | null;
}

// ============================================================================
// RAW VS GRADED DETECTION
// ============================================================================

/**
 * RAW DETECTION MARKERS
 * 
 * These markers indicate RAW (ungraded) pricing.
 * RAW pricing rows MUST have grade=null and grading_company=null.
 */
const RAW_MARKERS = [
  'RAW',
  'UNGRADED',
  'NOT GRADED',
  'UN-GRADED',
];

/**
 * GRADED DETECTION MARKERS
 * 
 * These markers indicate graded pricing (summary level only).
 * Graded summaries are emitted as valuation type.
 */
const GRADED_MARKERS = [
  'CGC',
  'CBCS',
  'PGX',
  'GRADED',
  'SLABBED',
];

/**
 * Detect if a row is RAW pricing.
 * RAW pricing has grade=null and grading_company=null.
 */
function isRawPricingRow(rowHtml: string): boolean {
  const upper = rowHtml.toUpperCase();
  
  for (const marker of RAW_MARKERS) {
    if (upper.includes(marker)) {
      return true;
    }
  }
  
  return false;
}

/**
 * Detect if a row is graded pricing (summary level).
 * Returns the detected grading company if explicit, otherwise null.
 */
function detectGradedSummary(rowHtml: string): { isGraded: boolean; company: string | null } {
  const upper = rowHtml.toUpperCase();
  
  // Check for explicit grading companies first
  if (upper.includes('CGC')) {
    return { isGraded: true, company: 'CGC' };
  }
  if (upper.includes('CBCS')) {
    return { isGraded: true, company: 'CBCS' };
  }
  if (upper.includes('PGX') || upper.includes('PGCX')) {
    return { isGraded: true, company: 'PGX' };
  }
  
  // Check for generic graded markers
  for (const marker of GRADED_MARKERS) {
    if (upper.includes(marker)) {
      return { isGraded: true, company: null };
    }
  }
  
  return { isGraded: false, company: null };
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
// COVERPRICE PAGE IDENTIFIER EXTRACTION
// ============================================================================

interface CoverPricePageIdentifiers {
  coverprice_issue_id?: string;
  coverprice_slug?: string;
  coverprice_url?: string;
  publisher?: string;
  title?: string;
  issue_number?: string;
}

function extractCoverPricePageIdentifiers(url: string, html: string): CoverPricePageIdentifiers {
  const identifiers: CoverPricePageIdentifiers = {
    coverprice_url: url,
  };
  
  // Extract slug from URL: /comic/marvel/amazing-spider-man/1 -> marvel/amazing-spider-man/1
  const slugMatch = url.match(/\/comic\/([^?#]+)/i);
  if (slugMatch) {
    identifiers.coverprice_slug = slugMatch[1];
    
    // Parse publisher/title/issue from slug
    const parts = slugMatch[1].split('/');
    if (parts.length >= 1) identifiers.publisher = parts[0];
    if (parts.length >= 2) identifiers.title = parts[1];
    if (parts.length >= 3) identifiers.issue_number = parts[2];
  }
  
  // Extract issue ID from page content
  const issueIdMatch = html.match(/data-issue-id=["'](\d+)["']/i) ||
                       html.match(/data-comic-id=["'](\d+)["']/i) ||
                       html.match(/issue_id["']?\s*:\s*["']?(\d+)/i) ||
                       html.match(/comicId["']?\s*:\s*["']?(\d+)/i);
  if (issueIdMatch) {
    identifiers.coverprice_issue_id = issueIdMatch[1];
  }
  
  return identifiers;
}

// ============================================================================
// VARIANT EXTRACTION
// ============================================================================

/**
 * Extract variant information from row HTML.
 * Variants are preserved distinctly - not collapsed into base issues.
 */
function extractVariantInfo(rowHtml: string): string | null {
  // Look for common variant indicators
  const variantPatterns = [
    /variant[:\s]+([^<,]+)/i,
    /cover\s*([a-z])\b/i,
    /(\d+(?:st|nd|rd|th)\s+print)/i,
    /(newsstand|direct)/i,
    /(virgin|ratio|incentive)/i,
    /edition[:\s]+([^<,]+)/i,
  ];
  
  for (const pattern of variantPatterns) {
    const match = rowHtml.match(pattern);
    if (match) {
      return match[1] || match[0];
    }
  }
  
  return null;
}

// ============================================================================
// RAW PRICING PARSING
// ============================================================================

/**
 * Parse RAW pricing data from CoverPrice HTML.
 * 
 * RAW PRICING RULES:
 * - RAW pricing rows MUST have grade=null and grading_company=null
 * - No inferred grades for raw pricing
 * - Detect "Raw", "Ungraded" labels explicitly
 * - May include sale or valuation types
 */
function parseRawPricingFromHTML(html: string, pageUrl: string): CoverPriceRawRecord[] {
  const records: CoverPriceRawRecord[] = [];
  
  // Find pricing tables/sections
  const pricingSectionRegex = /<(?:table|div)[^>]*(?:class|id)[^>]*(?:price|value|raw|ungraded)[^>]*>([\s\S]*?)<\/(?:table|div)>/gi;
  const pricingSections = html.match(pricingSectionRegex) || [];
  
  // Also search for tables with pricing-like content
  const tableRegex = /<table[^>]*>([\s\S]*?)<\/table>/gi;
  const allTables = html.match(tableRegex) || [];
  
  const tablesToProcess = [...pricingSections];
  for (const table of allTables) {
    const upperTable = table.toUpperCase();
    if (upperTable.includes('PRICE') || 
        upperTable.includes('VALUE') || 
        upperTable.includes('RAW') ||
        upperTable.includes('UNGRADED')) {
      if (!tablesToProcess.includes(table)) {
        tablesToProcess.push(table);
      }
    }
  }
  
  for (const tableHtml of tablesToProcess) {
    const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let rowMatch;
    
    while ((rowMatch = rowRegex.exec(tableHtml)) !== null) {
      const rowHtml = rowMatch[0];
      const rowContent = rowMatch[1];
      
      // Skip header rows
      if (rowContent.includes('<th')) continue;
      
      // Check if this is a RAW pricing row
      if (!isRawPricingRow(rowHtml)) continue;
      
      // Extract cells
      const cellRegex = /<td[^>]*>([\s\S]*?)<\/td>/gi;
      const cells: string[] = [];
      let cellMatch;
      
      while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
        const cellText = cellMatch[1].replace(/<[^>]*>/g, '').trim();
        cells.push(cellText);
      }
      
      // Find price and label
      let rawPrice: string | null = null;
      let rawLabel = 'Raw';
      let saleDate: string | null = null;
      let isSale = false;
      
      for (const cell of cells) {
        // Price pattern
        if (cell.startsWith('$') || /^\$?[\d,]+\.?\d*$/.test(cell)) {
          rawPrice = cell;
        }
        // Label pattern (Raw, Ungraded, etc.)
        else if (/raw|ungraded|not\s*graded/i.test(cell)) {
          rawLabel = cell;
        }
        // Sale indicators
        else if (/sold|sale|auction/i.test(cell)) {
          isSale = true;
        }
        // Date pattern
        else if (/\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}/.test(cell) ||
                 /\w+\s+\d{1,2},?\s+\d{4}/.test(cell)) {
          saleDate = cell;
          isSale = true; // Date suggests sale record
        }
      }
      
      if (rawPrice) {
        const variantInfo = extractVariantInfo(rowHtml);
        
        records.push({
          raw_price: rawPrice,
          raw_label: rawLabel,
          price_type: isSale ? 'sale' : 'valuation',
          variant_info: variantInfo,
          sale_date: saleDate,
        });
      }
    }
  }
  
  // Also check for inline RAW pricing (not in tables)
  const inlineRawRegex = /(?:raw|ungraded)[^<]*\$[\d,.]+/gi;
  const inlineMatches = html.match(inlineRawRegex) || [];
  
  for (const match of inlineMatches) {
    const priceMatch = match.match(/\$[\d,.]+/);
    if (priceMatch) {
      records.push({
        raw_price: priceMatch[0],
        raw_label: 'Raw (inline)',
        price_type: 'valuation',
        variant_info: null,
        sale_date: null,
      });
    }
  }
  
  log('DEBUG', `Parsed ${records.length} RAW pricing records from ${pageUrl}`);
  return records;
}

// ============================================================================
// GRADED SUMMARY PARSING
// ============================================================================

/**
 * Parse graded summary data from CoverPrice HTML.
 * 
 * GRADED SUMMARY RULES:
 * - Graded pricing is SUMMARY-LEVEL only
 * - Emitted as observation_type = "valuation" ONLY
 * - Do NOT attempt grade-by-grade authority
 * - grading_company is optional (may be null)
 */
function parseGradedSummariesFromHTML(html: string, pageUrl: string): CoverPriceGradedSummaryRecord[] {
  const records: CoverPriceGradedSummaryRecord[] = [];
  
  // Find graded pricing tables/sections
  const gradedSectionRegex = /<(?:table|div)[^>]*(?:class|id)[^>]*(?:graded|cgc|cbcs|slabbed)[^>]*>([\s\S]*?)<\/(?:table|div)>/gi;
  const gradedSections = html.match(gradedSectionRegex) || [];
  
  // Also search for tables with graded content
  const tableRegex = /<table[^>]*>([\s\S]*?)<\/table>/gi;
  const allTables = html.match(tableRegex) || [];
  
  const tablesToProcess = [...gradedSections];
  for (const table of allTables) {
    const upperTable = table.toUpperCase();
    if (upperTable.includes('GRADED') || 
        upperTable.includes('CGC') || 
        upperTable.includes('CBCS') ||
        upperTable.includes('PGX') ||
        upperTable.includes('SLABBED')) {
      if (!tablesToProcess.includes(table)) {
        tablesToProcess.push(table);
      }
    }
  }
  
  for (const tableHtml of tablesToProcess) {
    const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let rowMatch;
    
    while ((rowMatch = rowRegex.exec(tableHtml)) !== null) {
      const rowHtml = rowMatch[0];
      const rowContent = rowMatch[1];
      
      // Skip header rows
      if (rowContent.includes('<th')) continue;
      
      // Skip RAW pricing rows (already handled)
      if (isRawPricingRow(rowHtml)) continue;
      
      // Check if this is a graded pricing row
      const { isGraded, company } = detectGradedSummary(rowHtml);
      if (!isGraded) continue;
      
      // Extract cells
      const cellRegex = /<td[^>]*>([\s\S]*?)<\/td>/gi;
      const cells: string[] = [];
      let cellMatch;
      
      while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
        const cellText = cellMatch[1].replace(/<[^>]*>/g, '').trim();
        cells.push(cellText);
      }
      
      // Find grade and price
      let rawGrade: string | null = null;
      let rawPrice: string | null = null;
      let rawLabel = 'Graded';
      
      for (const cell of cells) {
        // Grade patterns: numeric (9.8), letter (NM), ranges (9.0-9.2)
        if (/^\d+\.?\d*$/.test(cell) && parseFloat(cell) <= 10) {
          if (!rawGrade) rawGrade = cell;
        }
        else if (/^(?:NM|VF|FN|VG|GD|FA|PR)(?:[+-])?$/i.test(cell)) {
          if (!rawGrade) rawGrade = cell;
        }
        else if (/^\d+\.?\d*\s*-\s*\d+\.?\d*$/.test(cell)) {
          // Grade range
          if (!rawGrade) rawGrade = cell;
        }
        // Price pattern
        else if (cell.startsWith('$') || /^\$?[\d,]+\.?\d*$/.test(cell)) {
          rawPrice = cell;
        }
        // Label pattern
        else if (/graded|cgc|cbcs|pgx|slabbed/i.test(cell)) {
          rawLabel = cell;
        }
      }
      
      if (rawGrade && rawPrice) {
        const variantInfo = extractVariantInfo(rowHtml);
        
        records.push({
          raw_grade: rawGrade,
          raw_price: rawPrice,
          raw_label: rawLabel,
          grading_company: company,
          variant_info: variantInfo,
        });
      }
    }
  }
  
  log('DEBUG', `Parsed ${records.length} graded summary records from ${pageUrl}`);
  return records;
}

// ============================================================================
// OBSERVATION EXTRACTION - RAW PRICING
// ============================================================================

/**
 * Extract observations from RAW pricing records.
 * 
 * RAW PRICING RULES:
 * - grade = null (REQUIRED)
 * - grading_company = null (REQUIRED)
 * - observation_type = "sale" or "valuation"
 */
function extractObservationsFromRawPricing(
  records: CoverPriceRawRecord[],
  assetIdentifier: string,
  pageUrl: string,
  scrapedAt: string,
  pageIdentifiers: CoverPricePageIdentifiers
): PricingObservation[] {
  const observations: PricingObservation[] = [];
  
  for (const record of records) {
    const obsType = record.price_type;
    
    if (!validateObservationType(obsType)) {
      log('ERROR', `Invalid observation type: ${obsType}`);
      continue;
    }
    
    const parsedPrice = parseRawPrice(record.raw_price);
    
    // RAW PRICING: grade=null, grading_company=null (REQUIRED)
    const observation: PricingObservation = {
      source: 'coverprice',
      asset_identifier: assetIdentifier,
      observed_price: parsedPrice,
      observation_type: obsType as ObservationType,
      grade: null,              // RAW = no grade
      grading_company: null,    // RAW = no grading company
      raw_html_hash: generateRawHash({ 
        source: 'coverprice', 
        type: 'raw',
        raw_price: record.raw_price,
        raw_label: record.raw_label,
        price_type: record.price_type,
        variant_info: record.variant_info,
        sale_date: record.sale_date,
        url: pageUrl,
      }),
      scraped_at: scrapedAt,
      metadata: {
        raw_price: record.raw_price,
        raw_label: record.raw_label,
        is_raw: true,
        variant_info: record.variant_info,
        sale_date: record.sale_date,
        page_url: pageUrl,
        ...pageIdentifiers,
      },
    };
    
    observations.push(observation);
  }
  
  return observations;
}

// ============================================================================
// OBSERVATION EXTRACTION - GRADED SUMMARIES
// ============================================================================

/**
 * Extract observations from graded summary records.
 * 
 * GRADED SUMMARY RULES:
 * - observation_type = "valuation" ONLY
 * - grade = raw_grade from record
 * - grading_company = detected company or null
 * - These are summary-level, not grade-by-grade authority
 */
function extractObservationsFromGradedSummaries(
  records: CoverPriceGradedSummaryRecord[],
  assetIdentifier: string,
  pageUrl: string,
  scrapedAt: string,
  pageIdentifiers: CoverPricePageIdentifiers
): PricingObservation[] {
  const observations: PricingObservation[] = [];
  
  for (const record of records) {
    // GRADED SUMMARIES: Always "valuation" type
    if (!validateObservationType('valuation')) {
      log('ERROR', 'Invalid observation type: valuation');
      continue;
    }
    
    const parsedPrice = parseRawPrice(record.raw_price);
    
    const observation: PricingObservation = {
      source: 'coverprice',
      asset_identifier: assetIdentifier,
      observed_price: parsedPrice,
      observation_type: 'valuation',  // GRADED SUMMARIES = valuation only
      grade: record.raw_grade,
      grading_company: record.grading_company,
      raw_html_hash: generateRawHash({ 
        source: 'coverprice', 
        type: 'graded_summary',
        raw_grade: record.raw_grade,
        raw_price: record.raw_price,
        raw_label: record.raw_label,
        grading_company: record.grading_company,
        variant_info: record.variant_info,
        url: pageUrl,
      }),
      scraped_at: scrapedAt,
      metadata: {
        raw_price: record.raw_price,
        raw_grade: record.raw_grade,
        raw_label: record.raw_label,
        is_graded_summary: true,
        variant_info: record.variant_info,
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
  issue_url?: string;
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
  
  if (target.issue_url) {
    log('INFO', `Fetching issue page`, { url: target.issue_url });
    const result = await fetchPage(target.issue_url);
    
    if (result.success && result.html) {
      const pageIdentifiers = extractCoverPricePageIdentifiers(target.issue_url, result.html);
      
      // Parse RAW pricing (primary)
      const rawRecords = parseRawPricingFromHTML(result.html, target.issue_url);
      
      // Parse graded summaries (valuation only)
      const gradedRecords = parseGradedSummariesFromHTML(result.html, target.issue_url);
      
      // Extract observations
      const rawObservations = extractObservationsFromRawPricing(
        rawRecords,
        target.asset_identifier,
        target.issue_url,
        scrapedAt,
        pageIdentifiers
      );
      
      const gradedObservations = extractObservationsFromGradedSummaries(
        gradedRecords,
        target.asset_identifier,
        target.issue_url,
        scrapedAt,
        pageIdentifiers
      );
      
      const allObservations = [...rawObservations, ...gradedObservations];
      
      if (allObservations.length > 0) {
        const { written, errors } = await writeObservations(supabase, allObservations);
        totalObservations += written;
        totalErrors += errors;
        log('INFO', `Observations written`, { 
          asset: target.asset_identifier, 
          raw: rawObservations.length,
          graded_summaries: gradedObservations.length,
          written, 
          errors,
        });
      } else {
        log('WARN', `No observations extracted`, { 
          asset: target.asset_identifier,
          url: target.issue_url,
        });
      }
    } else {
      log('ERROR', `Failed to fetch issue page`, { 
        url: target.issue_url, 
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

export interface CoverPriceAgentConfig {
  targets: ScrapeTarget[];
  supabaseUrl?: string;
  supabaseKey?: string;
}

export async function run(config?: CoverPriceAgentConfig): Promise<void> {
  log('INFO', 'CoverPrice Agent starting');
  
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
  
  log('INFO', 'CoverPrice Agent run complete', {
    targets_processed: processedTargets,
    total_observations: totalObservations,
    total_errors: totalErrors,
  });
}

export default { run };
