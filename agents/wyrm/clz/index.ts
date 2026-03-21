/**
 * CLZ AGENT
 * 
 * MANDATE:
 * - Ingest demand and ownership signals from CLZ (Comic Collector)
 * - Emit observation_type: "demand_signal" ONLY
 * - Write ONLY to pricing_observations table
 * - NON-AUTHORITATIVE source (not used for price synthesis)
 * - Log failures, continue operation
 * 
 * CRITICAL RULE: NO PRICE EMISSIONS
 * - observed_price MUST be null for ALL observations
 * - Any CLZ price-like fields MUST be discarded
 * - This agent is for demand signals ONLY
 * 
 * SIGNAL CONTENT:
 * - Ownership counts (how many collectors own this issue)
 * - Collection density (how often this appears in collections)
 * - Watchlist / interest metrics
 * - Any CLZ-exposed demand proxies
 * 
 * DATA SOURCE:
 * - CLZ Core / Comic Collector database
 * - NO API - requires DOM scraping
 * - Signals may be sparse or partial; emit what exists
 * 
 * CONSTRAINTS (from agent_contract.json):
 * - writes_allowed: ["pricing_observations"]
 * - reads_allowed: []
 * - No price filtering (not applicable - no prices)
 * - Network access declared explicitly per-agent
 * 
 * PAGE STRUCTURE ASSUMPTIONS (CLZ):
 * - Issue page may contain ownership/collection statistics
 * - Watchlist/want counts may be exposed
 * - Rarity/demand indicators may be present
 * - Grade distribution may be available (for signal, not pricing)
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
// CLZ emits: demand_signal ONLY
// NO other observation types allowed
// ============================================================================

type ObservationType = 'sale' | 'listing' | 'valuation' | 'census' | 'demand_signal';

const VALID_OBSERVATION_TYPES = new Set(observationEnum.observation_types);

// CLZ-specific: ONLY demand_signal allowed
const CLZ_ALLOWED_TYPES: Set<string> = new Set(['demand_signal']);

function validateObservationType(type: string): type is ObservationType {
  return VALID_OBSERVATION_TYPES.has(type) && CLZ_ALLOWED_TYPES.has(type);
}

// ============================================================================
// LOGGING INFRASTRUCTURE
// ============================================================================

const LOG_DIR = 'logs/wyrm';
const LOG_FILE = path.join(LOG_DIR, 'clz.log');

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
    agent: 'clz',
    message,
    ...data,
  };
  const line = JSON.stringify(entry) + '\n';
  fs.appendFileSync(LOG_FILE, line);
  
  if (level === 'ERROR') {
    console.error(`[CLZ] ${message}`, data || '');
  }
}

// ============================================================================
// PRICING OBSERVATION INTERFACE
// ============================================================================

interface PricingObservation {
  source: string;
  asset_identifier: string;
  observed_price: null;  // ALWAYS null for CLZ - NO PRICE EMISSIONS
  observation_type: 'demand_signal';  // ALWAYS demand_signal for CLZ
  grade: string | null;
  grading_company: string | null;
  raw_html_hash: string;
  scraped_at: string;
  metadata: Record<string, unknown>;
}

// ============================================================================
// CLZ DEMAND SIGNAL INTERFACES
// RAW FIDELITY: All fields store exactly as scraped - no normalization
// ============================================================================

/**
 * CLZ DEMAND SIGNAL RECORD
 * 
 * Captures demand proxies from CLZ:
 * - Ownership counts (how many collectors own this)
 * - Collection density (frequency in collections)
 * - Watchlist/want counts
 * - Interest metrics
 * 
 * CRITICAL: No price data captured or emitted
 */
interface CLZDemandSignal {
  signal_type: 'ownership' | 'watchlist' | 'collection' | 'interest' | 'rarity';
  raw_value: string;           // Exactly as scraped
  parsed_value: number | null; // Parsed numeric if applicable
  raw_label: string;           // e.g., "Owned by 1,234 collectors"
  grade: string | null;        // Grade if signal is grade-specific
  grading_company: string | null;
}

// ============================================================================
// SIGNAL TYPE DETECTION
// ============================================================================

/**
 * Signal type markers for CLZ content.
 * These help identify what kind of demand signal we're extracting.
 */
const SIGNAL_TYPE_MARKERS: Record<string, string[]> = {
  ownership: ['OWNED', 'OWNER', 'HAVE', 'IN COLLECTION', 'COLLECTORS OWN'],
  watchlist: ['WATCHLIST', 'WATCHING', 'WANT', 'WANTED', 'WISH'],
  collection: ['COLLECTION', 'COLLECTED', 'ADDED TO'],
  interest: ['INTEREST', 'POPULAR', 'TRENDING', 'HOT'],
  rarity: ['RARE', 'RARITY', 'SCARCITY', 'HARD TO FIND'],
};

/**
 * Detect signal type from content.
 */
function detectSignalType(content: string): 'ownership' | 'watchlist' | 'collection' | 'interest' | 'rarity' | null {
  const upper = content.toUpperCase();
  
  for (const [signalType, markers] of Object.entries(SIGNAL_TYPE_MARKERS)) {
    for (const marker of markers) {
      if (upper.includes(marker)) {
        return signalType as 'ownership' | 'watchlist' | 'collection' | 'interest' | 'rarity';
      }
    }
  }
  
  return null;
}

// ============================================================================
// GRADING COMPANY DETECTION (for grade-specific signals)
// ============================================================================

/**
 * Detect grading company from content (optional for CLZ).
 * CLZ signals may or may not be grade-specific.
 */
function detectGradingCompany(content: string): string | null {
  const upper = content.toUpperCase();
  
  if (upper.includes('CBCS')) return 'CBCS';
  if (upper.includes('PGX') || upper.includes('PGCX')) return 'PGX';
  if (upper.includes('CGC')) return 'CGC';
  
  return null;
}

/**
 * Extract grade from content (optional for CLZ).
 */
function extractGrade(content: string): string | null {
  // Numeric grade pattern (9.8, 10.0, etc.)
  const numericMatch = content.match(/\b(\d+\.?\d*)\b/);
  if (numericMatch && parseFloat(numericMatch[1]) <= 10) {
    return numericMatch[1];
  }
  
  // Letter grade pattern (NM, VF, etc.)
  const letterMatch = content.match(/\b(NM|VF|FN|VG|GD|FA|PR)(?:[+-])?\b/i);
  if (letterMatch) {
    return letterMatch[1].toUpperCase();
  }
  
  return null;
}

// ============================================================================
// NUMERIC VALUE PARSING
// ============================================================================

/**
 * Parse numeric value from signal content.
 * 
 * RAW FIDELITY: Extracts numeric value for parsed_value.
 * Original raw_value string preserved for traceability.
 * No normalization or scaling applied.
 */
function parseSignalValue(rawValue: string): number | null {
  if (!rawValue) return null;
  
  // Remove commas and common text
  const cleaned = rawValue.replace(/[,\s]/g, '').replace(/collectors?|owners?|users?/gi, '').trim();
  
  // Extract first number
  const match = cleaned.match(/(\d+)/);
  if (match) {
    const value = parseInt(match[1], 10);
    if (!isNaN(value) && isFinite(value)) {
      return value;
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
// CLZ PAGE IDENTIFIER EXTRACTION
// ============================================================================

interface CLZPageIdentifiers {
  clz_issue_id?: string;
  clz_collection_id?: string;
  clz_slug?: string;
  clz_url?: string;
}

function extractCLZPageIdentifiers(url: string, html: string): CLZPageIdentifiers {
  const identifiers: CLZPageIdentifiers = {
    clz_url: url,
  };
  
  // Extract slug from URL
  const slugMatch = url.match(/\/comic\/([^?#]+)/i) ||
                    url.match(/\/issue\/([^?#]+)/i);
  if (slugMatch) {
    identifiers.clz_slug = slugMatch[1];
  }
  
  // Extract issue ID from page content
  const issueIdMatch = html.match(/data-issue-id=["']([^"']+)["']/i) ||
                       html.match(/data-comic-id=["']([^"']+)["']/i) ||
                       html.match(/issueId["']?\s*:\s*["']?([^"',\s]+)/i);
  if (issueIdMatch) {
    identifiers.clz_issue_id = issueIdMatch[1];
  }
  
  // Extract collection ID if present
  const collectionIdMatch = html.match(/data-collection-id=["']([^"']+)["']/i) ||
                            html.match(/collectionId["']?\s*:\s*["']?([^"',\s]+)/i);
  if (collectionIdMatch) {
    identifiers.clz_collection_id = collectionIdMatch[1];
  }
  
  return identifiers;
}

// ============================================================================
// DEMAND SIGNAL PARSING
// ============================================================================

/**
 * Parse demand signals from CLZ HTML.
 * 
 * CRITICAL RULES:
 * - Extract demand/ownership signals ONLY
 * - DISCARD any price-like fields
 * - Signals may be sparse; emit what exists
 * - Treat signals as directional, not authoritative
 */
function parseDemandSignalsFromHTML(html: string, pageUrl: string): CLZDemandSignal[] {
  const signals: CLZDemandSignal[] = [];
  
  // Find statistics/metrics sections
  const statsSectionRegex = /<(?:div|section|span)[^>]*(?:class|id)[^>]*(?:stats|metrics|ownership|collection|demand|popularity)[^>]*>([\s\S]*?)<\/(?:div|section|span)>/gi;
  const statsSections = html.match(statsSectionRegex) || [];
  
  // Also look for specific signal patterns in the full HTML
  const signalPatterns = [
    // Ownership count patterns
    /(\d[\d,]*)\s*(?:collectors?\s+)?(?:own|have|in\s+collection)/gi,
    /(?:owned\s+by|in)\s+(\d[\d,]*)\s*(?:collectors?|users?)?/gi,
    
    // Watchlist patterns
    /(\d[\d,]*)\s*(?:users?\s+)?(?:watching|on\s+watchlist)/gi,
    /(?:watchlist|want)\s*[:\s]*(\d[\d,]*)/gi,
    
    // Collection patterns
    /(?:added\s+to|in)\s+(\d[\d,]*)\s*collections?/gi,
    
    // Interest/popularity patterns
    /(\d[\d,]*)\s*(?:interested|views?|clicks?)/gi,
    /popularity\s*[:\s]*(\d[\d,]*)/gi,
  ];
  
  // Process stats sections
  for (const section of statsSections) {
    const signalType = detectSignalType(section);
    if (!signalType) continue;
    
    // Extract numeric value from section
    const numberMatch = section.match(/(\d[\d,]*)/);
    if (numberMatch) {
      const rawValue = numberMatch[1];
      const rawLabel = section.replace(/<[^>]*>/g, '').trim().substring(0, 100);
      
      signals.push({
        signal_type: signalType,
        raw_value: rawValue,
        parsed_value: parseSignalValue(rawValue),
        raw_label: rawLabel,
        grade: extractGrade(section),
        grading_company: detectGradingCompany(section),
      });
    }
  }
  
  // Search for inline signals using patterns
  for (const pattern of signalPatterns) {
    let match;
    while ((match = pattern.exec(html)) !== null) {
      const context = html.substring(Math.max(0, match.index - 50), Math.min(html.length, match.index + match[0].length + 50));
      const signalType = detectSignalType(context);
      
      if (signalType) {
        const rawValue = match[1];
        const rawLabel = match[0].replace(/<[^>]*>/g, '').trim();
        
        // Check for duplicates
        const isDuplicate = signals.some(s => 
          s.signal_type === signalType && s.raw_value === rawValue
        );
        
        if (!isDuplicate) {
          signals.push({
            signal_type: signalType,
            raw_value: rawValue,
            parsed_value: parseSignalValue(rawValue),
            raw_label: rawLabel,
            grade: extractGrade(context),
            grading_company: detectGradingCompany(context),
          });
        }
      }
    }
  }
  
  // Look for grade-specific signals (e.g., "CGC 9.8: 45 owners")
  const gradeSignalRegex = /(?:CGC|CBCS|PGX)\s*(\d+\.?\d*)\s*[:\-]?\s*(\d[\d,]*)\s*(?:owner|collector|in\s+collection)/gi;
  let gradeMatch;
  while ((gradeMatch = gradeSignalRegex.exec(html)) !== null) {
    const context = html.substring(Math.max(0, gradeMatch.index - 20), gradeMatch.index + gradeMatch[0].length);
    
    signals.push({
      signal_type: 'ownership',
      raw_value: gradeMatch[2],
      parsed_value: parseSignalValue(gradeMatch[2]),
      raw_label: gradeMatch[0].trim(),
      grade: gradeMatch[1],
      grading_company: detectGradingCompany(context),
    });
  }
  
  log('DEBUG', `Parsed ${signals.length} demand signals from ${pageUrl}`);
  return signals;
}

// ============================================================================
// OBSERVATION EXTRACTION
// ============================================================================

/**
 * Extract observations from demand signals.
 * 
 * CRITICAL RULES:
 * - observed_price = null (ALWAYS - NO PRICE EMISSIONS)
 * - observation_type = "demand_signal" (ALWAYS)
 * - Signal content preserved in metadata
 */
function extractObservationsFromSignals(
  signals: CLZDemandSignal[],
  assetIdentifier: string,
  pageUrl: string,
  scrapedAt: string,
  pageIdentifiers: CLZPageIdentifiers
): PricingObservation[] {
  const observations: PricingObservation[] = [];
  
  for (const signal of signals) {
    // Validate observation type (must be demand_signal)
    if (!validateObservationType('demand_signal')) {
      log('ERROR', 'Invalid observation type: demand_signal');
      continue;
    }
    
    // CRITICAL: observed_price MUST be null - NO PRICE EMISSIONS
    const observation: PricingObservation = {
      source: 'clz',
      asset_identifier: assetIdentifier,
      observed_price: null,  // ALWAYS null - NO PRICE EMISSIONS
      observation_type: 'demand_signal',  // ALWAYS demand_signal
      grade: signal.grade,
      grading_company: signal.grading_company,
      raw_html_hash: generateRawHash({ 
        source: 'clz', 
        type: 'demand_signal',
        signal_type: signal.signal_type,
        raw_value: signal.raw_value,
        raw_label: signal.raw_label,
        grade: signal.grade,
        grading_company: signal.grading_company,
        url: pageUrl,
      }),
      scraped_at: scrapedAt,
      metadata: {
        signal_type: signal.signal_type,
        raw_value: signal.raw_value,
        parsed_value: signal.parsed_value,
        raw_label: signal.raw_label,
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
      // SAFETY CHECK: Ensure no price is being written
      if (obs.observed_price !== null) {
        log('ERROR', 'CRITICAL: Attempted to write price from CLZ agent - BLOCKED', {
          asset: obs.asset_identifier,
          attempted_price: obs.observed_price,
        });
        errors++;
        continue;
      }
      
      const { error } = await supabase
        .from('pricing_observations')
        .insert({
          source: obs.source,
          asset_identifier: obs.asset_identifier,
          observed_price: null,  // Explicitly null - safety enforcement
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
      const pageIdentifiers = extractCLZPageIdentifiers(target.issue_url, result.html);
      
      // Parse demand signals (NO pricing data)
      const signals = parseDemandSignalsFromHTML(result.html, target.issue_url);
      
      // Extract observations (all demand_signal type, all observed_price=null)
      const observations = extractObservationsFromSignals(
        signals,
        target.asset_identifier,
        target.issue_url,
        scrapedAt,
        pageIdentifiers
      );
      
      if (observations.length > 0) {
        const { written, errors } = await writeObservations(supabase, observations);
        totalObservations += written;
        totalErrors += errors;
        log('INFO', `Demand signal observations written`, { 
          asset: target.asset_identifier, 
          signals: observations.length,
          written, 
          errors,
        });
      } else {
        // Absence of signal is acceptable
        log('DEBUG', `No demand signals extracted (acceptable)`, { 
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

export interface CLZAgentConfig {
  targets: ScrapeTarget[];
  supabaseUrl?: string;
  supabaseKey?: string;
}

export async function run(config?: CLZAgentConfig): Promise<void> {
  log('INFO', 'CLZ Agent starting');
  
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
  
  log('INFO', 'CLZ Agent run complete', {
    targets_processed: processedTargets,
    total_observations: totalObservations,
    total_errors: totalErrors,
  });
}

export default { run };
