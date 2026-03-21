/**
 * FREEMARKET AGENT (eBay Sold Listings)
 * 
 * MANDATE:
 * - Ingest SOLD listing data from eBay for anomaly detection
 * - Emit observation_type: "sale" ONLY
 * - ANOMALY DETECTION ONLY - NOT primary pricing authority
 * - Write ONLY to pricing_observations table
 * - No price synthesis, normalization, or caps
 * - Log failures, continue operation
 * 
 * CRITICAL: NON-AUTHORITATIVE BY DESIGN
 * - These observations are NOISY by nature
 * - Do NOT attempt to clean, normalize, or reject data
 * - Every observation is written as-is
 * - Downstream Hammer daemons handle validation
 * 
 * GRADE AUTHORITY:
 * - Capture grade + grading_company ONLY when explicitly stated
 * - If grading is ambiguous or absent: grade = null, grading_company = null
 * - NO inference allowed
 * 
 * CONSTRAINTS (from agent_contract.json):
 * - writes_allowed: ["pricing_observations"]
 * - reads_allowed: []
 * - Network access via per-agent override
 * - No price filtering (min/max/outlier rejection)
 * - Implausible data must be written, not dropped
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
// FreeMarket emits: "sale" ONLY
// No valuation, listing, census, or demand_signal
// ============================================================================

type ObservationType = 'sale' | 'listing' | 'valuation' | 'census' | 'demand_signal';

const VALID_OBSERVATION_TYPES = new Set(observationEnum.observation_types);

// FreeMarket-specific: ONLY "sale" allowed (sold listings only)
const FREEMARKET_ALLOWED_TYPES: Set<string> = new Set(['sale']);

function validateObservationType(type: string): type is ObservationType {
  return VALID_OBSERVATION_TYPES.has(type) && FREEMARKET_ALLOWED_TYPES.has(type);
}

// ============================================================================
// LOGGING INFRASTRUCTURE
// ============================================================================

const LOG_DIR = 'logs/wyrm';
const LOG_FILE = path.join(LOG_DIR, 'freemarket.log');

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
    agent: 'freemarket',
    message,
    ...data,
  };
  const line = JSON.stringify(entry) + '\n';
  fs.appendFileSync(LOG_FILE, line);
  
  if (level === 'ERROR') {
    console.error(`[FREEMARKET] ${message}`, data || '');
  }
}

// ============================================================================
// PRICING OBSERVATION INTERFACE
// ============================================================================

interface PricingObservation {
  source: string;
  asset_identifier: string;
  observed_price: number | null;
  observation_type: 'sale';  // ALWAYS sale for FreeMarket
  grade: string | null;
  grading_company: string | null;
  raw_html_hash: string;
  scraped_at: string;
  metadata: Record<string, unknown>;
}

// ============================================================================
// RAW PRICE PARSING
// CRITICAL: Parse as-is, no caps, no filtering, no rejection
// ============================================================================

/**
 * Parse raw price string to numeric value.
 * 
 * RAW FIDELITY RULES:
 * - Extract numeric value from string
 * - No caps applied (even $1M sales are valid)
 * - No outlier rejection (that's Hammer's job)
 * - No averaging (each observation is independent)
 * - Return null only if truly unparseable
 */
function parseRawPrice(rawPrice: string): number | null {
  if (!rawPrice) return null;
  
  // Remove currency symbols, commas, whitespace
  const cleaned = rawPrice.replace(/[$£€,\s]/g, '').trim();
  
  // Extract numeric value (including decimals)
  const match = cleaned.match(/^(\d+\.?\d*)$/);
  if (match) {
    const value = parseFloat(match[1]);
    if (!isNaN(value) && isFinite(value)) {
      // NO CAPS - even $999,999 is valid for anomaly detection
      // NO MINIMUM - even $0.01 is valid
      return value;
    }
  }
  
  // Try extracting from more complex strings
  const complexMatch = rawPrice.match(/(\d[\d,]*\.?\d*)/);
  if (complexMatch) {
    const cleanedMatch = complexMatch[1].replace(/,/g, '');
    const value = parseFloat(cleanedMatch);
    if (!isNaN(value) && isFinite(value)) {
      return value;
    }
  }
  
  return null;
}

// ============================================================================
// GRADING DETECTION
// CRITICAL: Only capture when EXPLICITLY stated
// ============================================================================

/**
 * Detect grading company from listing content.
 * 
 * RULES:
 * - Return company ONLY if explicitly stated WITH adjacent grade
 * - If ambiguous or absent, return null
 * - NO inference from context
 * - Company name alone is NOT enough (must have grade)
 */
function detectGradingCompanyExplicit(content: string): string | null {
  const upper = content.toUpperCase();
  
  // STRICT: Must have company name ADJACENT to numeric grade (0-10)
  // Pattern: CGC 9.8, CBCS 9.6, PGX 9.4, etc.
  const cgcExplicit = upper.match(/\bCGC\s+(\d+\.?\d*)\b/);
  if (cgcExplicit) {
    const grade = parseFloat(cgcExplicit[1]);
    if (!isNaN(grade) && grade >= 0 && grade <= 10) return 'CGC';
  }
  
  const cbcsExplicit = upper.match(/\bCBCS\s+(\d+\.?\d*)\b/);
  if (cbcsExplicit) {
    const grade = parseFloat(cbcsExplicit[1]);
    if (!isNaN(grade) && grade >= 0 && grade <= 10) return 'CBCS';
  }
  
  const pgxExplicit = upper.match(/\bPGX\s+(\d+\.?\d*)\b/);
  if (pgxExplicit) {
    const grade = parseFloat(pgxExplicit[1]);
    if (!isNaN(grade) && grade >= 0 && grade <= 10) return 'PGX';
  }
  
  // Also accept "graded by X" patterns WITH adjacent numeric grade
  const gradedByMatch = upper.match(/GRADED\s+BY\s+(CGC|CBCS|PGX)\s+(\d+\.?\d*)\b/);
  if (gradedByMatch) {
    const grade = parseFloat(gradedByMatch[2]);
    if (!isNaN(grade) && grade >= 0 && grade <= 10) return gradedByMatch[1];
  }
  
  // Company name alone is NOT sufficient - return null
  // This prevents inference from ambiguous mentions like "CGC case" or "like CGC"
  return null;
}

/**
 * Extract grade from listing content.
 * 
 * RULES:
 * - Return grade ONLY if explicitly stated
 * - If ambiguous or absent, return null
 * - NO inference
 */
function extractGradeExplicit(content: string, gradingCompany: string | null): string | null {
  // If no grading company detected, grade must be null
  if (!gradingCompany) return null;
  
  // Look for grade adjacent to grading company
  const companyPattern = new RegExp(`\\b${gradingCompany}\\s*(\\d+\\.?\\d*)\\b`, 'i');
  const match = content.match(companyPattern);
  if (match) {
    const grade = parseFloat(match[1]);
    if (!isNaN(grade) && grade >= 0 && grade <= 10) {
      return match[1];
    }
  }
  
  // Look for standalone grade patterns if company was found
  const gradeMatch = content.match(/\b(\d+\.?\d*)\s*(?:grade|graded)/i);
  if (gradeMatch) {
    const grade = parseFloat(gradeMatch[1]);
    if (!isNaN(grade) && grade >= 0 && grade <= 10) {
      return gradeMatch[1];
    }
  }
  
  return null;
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
  return 3000 + Math.random() * 4000; // 3-7 seconds (eBay is more aggressive)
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
        'Cache-Control': 'no-cache',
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
// EBAY SOLD LISTING INTERFACES
// ============================================================================

/**
 * eBay Sold Listing Record
 * 
 * ANOMALY DETECTION ROLE:
 * - Each listing is an independent observation
 * - No deduplication across sellers
 * - Noisy data is expected and written as-is
 */
interface EbaySoldListing {
  listing_url: string;
  listing_id: string;
  title: string;
  raw_price: string;
  parsed_price: number | null;
  sale_date: string | null;
  seller_id: string | null;
  grade: string | null;
  grading_company: string | null;
  raw_condition: string | null;
}

// ============================================================================
// EBAY PAGE PARSING
// ============================================================================

/**
 * Extract listing ID from eBay URL.
 */
function extractListingId(url: string): string | null {
  const match = url.match(/\/itm\/(\d+)/i) ||
                url.match(/item=(\d+)/i) ||
                url.match(/\/(\d{12})/);
  return match ? match[1] : null;
}

/**
 * Extract seller ID from listing content.
 */
function extractSellerId(content: string): string | null {
  // Look for seller patterns
  const patterns = [
    /seller[:\s]+([a-z0-9_-]+)/i,
    /sold\s+by[:\s]+([a-z0-9_-]+)/i,
    /data-seller=["']([^"']+)["']/i,
    /usr\/([a-z0-9_-]+)/i,
  ];
  
  for (const pattern of patterns) {
    const match = content.match(pattern);
    if (match) return match[1];
  }
  
  return null;
}

/**
 * Extract sale date from listing content.
 * 
 * eBay sold listings show "Sold [date]" or "Ended [date]".
 */
function extractSaleDate(content: string): string | null {
  // Common eBay date patterns
  const patterns = [
    /sold\s+(?:on\s+)?(\w+\s+\d{1,2},?\s+\d{4})/i,
    /ended\s+(?:on\s+)?(\w+\s+\d{1,2},?\s+\d{4})/i,
    /(\d{1,2}\/\d{1,2}\/\d{2,4})/,
    /(\d{4}-\d{2}-\d{2})/,
  ];
  
  for (const pattern of patterns) {
    const match = content.match(pattern);
    if (match) return match[1];
  }
  
  return null;
}

/**
 * Parse sold listings from eBay search results page.
 * 
 * ANOMALY DETECTION:
 * - Extract every sold listing visible
 * - No filtering of "implausible" prices
 * - Each observation is independent
 */
function parseSoldListingsFromHTML(html: string, searchUrl: string): EbaySoldListing[] {
  const listings: EbaySoldListing[] = [];
  
  // eBay listing item patterns (search results page)
  const listingPatterns = [
    // Standard search result items
    /<div[^>]*class="[^"]*s-item[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/gi,
    // Alternative item containers
    /<li[^>]*class="[^"]*s-item[^"]*"[^>]*>([\s\S]*?)<\/li>/gi,
    // Sold listing specific
    /<div[^>]*data-view="[^"]*item[^"]*"[^>]*>([\s\S]*?)<\/div>/gi,
  ];
  
  const foundItems: string[] = [];
  
  for (const pattern of listingPatterns) {
    let match;
    while ((match = pattern.exec(html)) !== null) {
      foundItems.push(match[1]);
    }
  }
  
  // Dedupe by listing_id only (not content) to avoid parser artifacts
  // Different sellers with same listing are kept - no cross-seller dedup
  const seenListingIds = new Set<string>();
  
  for (const itemHtml of foundItems) {
    try {
      // Extract listing URL
      const urlMatch = itemHtml.match(/href="([^"]*\/itm\/[^"]+)"/i) ||
                       itemHtml.match(/href="([^"]*ebay[^"]*\/\d{12}[^"]*)"/i);
      if (!urlMatch) continue;
      
      const listingUrl = urlMatch[1].startsWith('http') ? urlMatch[1] : `https://www.ebay.com${urlMatch[1]}`;
      const listingId = extractListingId(listingUrl);
      if (!listingId) continue;
      
      // Dedup only by listing_id (same listing appearing multiple times in DOM)
      if (seenListingIds.has(listingId)) continue;
      seenListingIds.add(listingId);
      
      // Extract title
      const titleMatch = itemHtml.match(/<(?:h3|span)[^>]*class="[^"]*(?:s-item__title|item-title)[^"]*"[^>]*>([\s\S]*?)<\/(?:h3|span)>/i) ||
                         itemHtml.match(/<a[^>]*class="[^"]*s-item__link[^"]*"[^>]*title="([^"]+)"/i) ||
                         itemHtml.match(/title="([^"]+)"/i);
      const title = titleMatch 
        ? titleMatch[1].replace(/<[^>]*>/g, '').trim()
        : 'Unknown Title';
      
      // Extract price - DO NOT skip if unparseable (emit with null)
      const priceMatch = itemHtml.match(/<span[^>]*class="[^"]*(?:s-item__price|price)[^"]*"[^>]*>([^<]+)</i) ||
                         itemHtml.match(/\$(\d[\d,]*\.?\d*)/);
      
      // Raw price preserved even if we can't extract match
      const rawPrice = priceMatch ? priceMatch[1].trim() : null;
      const parsedPrice = rawPrice ? parseRawPrice(rawPrice) : null;
      
      // DO NOT skip unparseable prices - emit with observed_price=null
      // Hammer daemons handle validation, not us
      if (parsedPrice === null && rawPrice) {
        log('DEBUG', 'Unparseable price - emitting with null', { listingId, rawPrice });
      }
      
      // Extract grading info (only if explicit company+grade adjacency)
      const gradingCompany = detectGradingCompanyExplicit(title + ' ' + itemHtml);
      const grade = extractGradeExplicit(title + ' ' + itemHtml, gradingCompany);
      
      // Extract seller and date
      const sellerId = extractSellerId(itemHtml);
      const saleDate = extractSaleDate(itemHtml);
      
      // Extract condition if present
      const conditionMatch = itemHtml.match(/<span[^>]*class="[^"]*(?:condition|secondary)[^"]*"[^>]*>([^<]+)</i);
      const rawCondition = conditionMatch ? conditionMatch[1].trim() : null;
      
      listings.push({
        listing_url: listingUrl,
        listing_id: listingId,
        title: title,
        raw_price: rawPrice || 'UNKNOWN',  // Preserve raw even if unparseable
        parsed_price: parsedPrice,  // May be null - that's OK
        sale_date: saleDate,
        seller_id: sellerId,
        grade: grade,
        grading_company: gradingCompany,
        raw_condition: rawCondition,
      });
      
    } catch (err) {
      log('DEBUG', 'Failed to parse listing item', { error: String(err) });
      // Continue - failure isolation per listing
    }
  }
  
  log('DEBUG', `Parsed ${listings.length} sold listings`, { url: searchUrl });
  return listings;
}

// ============================================================================
// OBSERVATION EXTRACTION
// ============================================================================

/**
 * Extract observations from sold listings.
 * 
 * CRITICAL RULES:
 * - observation_type = "sale" ALWAYS
 * - observed_price = parsed numeric value (no caps, no filtering)
 * - Each listing is independent (no deduplication)
 */
function extractObservationsFromListings(
  listings: EbaySoldListing[],
  assetIdentifier: string,
  scrapedAt: string
): PricingObservation[] {
  const observations: PricingObservation[] = [];
  
  for (const listing of listings) {
    // Validate observation type (must be sale)
    if (!validateObservationType('sale')) {
      log('ERROR', 'Invalid observation type: sale');
      continue;
    }
    
    // Build observation
    const observation: PricingObservation = {
      source: 'ebay',
      asset_identifier: assetIdentifier,
      observed_price: listing.parsed_price,  // Parsed numeric, no caps
      observation_type: 'sale',  // ALWAYS sale
      grade: listing.grade,  // Only if explicitly stated
      grading_company: listing.grading_company,  // Only if explicitly stated
      raw_html_hash: generateRawHash({
        source: 'ebay',
        listing_id: listing.listing_id,
        title: listing.title,
        raw_price: listing.raw_price,
        url: listing.listing_url,
      }),
      scraped_at: scrapedAt,
      metadata: {
        // Traceability fields
        listing_url: listing.listing_url,
        listing_id: listing.listing_id,
        seller_id: listing.seller_id,
        sale_date: listing.sale_date,
        // Raw fidelity
        raw_price: listing.raw_price,
        raw_title: listing.title,
        raw_condition: listing.raw_condition,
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
          listing: obs.metadata.listing_id,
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
        listing: obs.metadata.listing_id,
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
  search_url?: string;  // eBay sold listings search URL
  search_query?: string;  // Alternative: build search URL from query
}

/**
 * Build eBay sold listings search URL from query.
 */
function buildEbaySoldSearchUrl(query: string): string {
  const encoded = encodeURIComponent(query);
  return `https://www.ebay.com/sch/i.html?_nkw=${encoded}&LH_Complete=1&LH_Sold=1&_sop=13`;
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
  
  // Determine search URL
  const searchUrl = target.search_url || 
    (target.search_query ? buildEbaySoldSearchUrl(target.search_query) : null);
  
  if (!searchUrl) {
    log('ERROR', 'No search URL or query provided', { asset: target.asset_identifier });
    return { observations: 0, errors: 1 };
  }
  
  log('INFO', `Fetching eBay sold listings`, { url: searchUrl });
  const result = await fetchPage(searchUrl);
  
  if (result.success && result.html) {
    // Parse sold listings from search results
    const listings = parseSoldListingsFromHTML(result.html, searchUrl);
    
    // Extract observations (all "sale" type)
    const observations = extractObservationsFromListings(
      listings,
      target.asset_identifier,
      scrapedAt
    );
    
    if (observations.length > 0) {
      const { written, errors } = await writeObservations(supabase, observations);
      totalObservations += written;
      totalErrors += errors;
      log('INFO', `Sale observations written`, { 
        asset: target.asset_identifier, 
        listings: listings.length,
        written, 
        errors,
      });
    } else {
      log('DEBUG', `No sold listings extracted`, { 
        asset: target.asset_identifier,
        url: searchUrl,
      });
    }
  } else {
    log('ERROR', `Failed to fetch eBay search`, { 
      url: searchUrl, 
      error: result.error,
    });
    totalErrors++;
  }
  
  return { observations: totalObservations, errors: totalErrors };
}

// ============================================================================
// EXPORTED RUN FUNCTION
// ============================================================================

export interface FreeMarketAgentConfig {
  targets: ScrapeTarget[];
  supabaseUrl?: string;
  supabaseKey?: string;
}

export async function run(config?: FreeMarketAgentConfig): Promise<void> {
  log('INFO', 'FreeMarket Agent starting');
  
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
      
      // Longer delay for eBay (more aggressive rate limiting)
      await delay(getRandomDelay());
      
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      log('ERROR', 'Target processing failed', { 
        asset: target.asset_identifier, 
        error: errorMessage,
      });
      totalErrors++;
      // Continue - per-target failure isolation
    }
  }
  
  log('INFO', 'FreeMarket Agent run complete', {
    targets_processed: processedTargets,
    total_observations: totalObservations,
    total_errors: totalErrors,
  });
}

export default { run };
