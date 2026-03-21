/**
 * PRICECHARTING AGENT - WYRM RELEASE 1
 * 
 * MANDATE:
 * - Ingest historical WAV (Whole Asset Value) observations from PriceCharting
 * - COMICS ONLY - Video games are explicitly excluded
 * - Emit observation_type: "sale" | "listing" | "valuation"
 * - Write ONLY to pricing_observations table
 * - No price synthesis, normalization, or caps
 * - Log failures, continue operation
 * 
 * SOURCE AUTHORITY: NONE
 * - This agent NEVER computes or synthesizes prices
 * - Raw observations only, no transforms
 * 
 * GRADE HANDLING:
 * - Accept grades as-is from source
 * - grading_company = null for raw comics
 * - grading_company = "CGC" for graded prices
 * - Normalize grade strings, never coerce (9.8 ≠ NM/MT)
 * 
 * CONSTRAINTS (from agent_contract.json):
 * - writes_allowed: ["pricing_observations"]
 * - reads_allowed: []
 * - No price filtering (min/max/outlier rejection)
 * - Implausible data written and flagged, never dropped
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

// Merge base contract with per-agent overrides
const contract: AgentContract = {
  ...baseContract,
  ...AGENT_PERMISSIONS,
};

function enforceContract(): void {
  // Validate writes_allowed
  if (!contract.writes_allowed.includes('pricing_observations')) {
    throw new Error('CONTRACT VIOLATION: pricing_observations not in writes_allowed');
  }
  
  // Validate writes_forbidden (agent must not write to these)
  const FORBIDDEN_TABLES = ['asset_current_prices', 'price_history', 'pricing_candidates', 'pricing_modifiers'];
  for (const table of FORBIDDEN_TABLES) {
    if (!contract.writes_forbidden.includes(table)) {
      throw new Error(`CONTRACT VIOLATION: ${table} must be in writes_forbidden`);
    }
  }
  
  // Validate reads_allowed (wyrm agents should not read from DB)
  if (contract.reads_allowed.length > 0) {
    throw new Error('CONTRACT VIOLATION: wyrm agents must have empty reads_allowed');
  }
  
  // Validate network_access (wyrm agents require network for scraping)
  // This is now declared explicitly in AGENT_PERMISSIONS above
  if (!contract.network_access) {
    throw new Error('CONTRACT VIOLATION: network_access must be true for wyrm agents');
  }
  
  // Validate no price synthesis
  if (contract.price_synthesis) {
    throw new Error('CONTRACT VIOLATION: price_synthesis must be false');
  }
  
  // Validate no normalization
  if (contract.normalization) {
    throw new Error('CONTRACT VIOLATION: normalization must be false');
  }
  
  // Validate no caps
  if (contract.caps_allowed) {
    throw new Error('CONTRACT VIOLATION: caps_allowed must be false');
  }
  
  // Validate no cross-agent reads
  if (contract.cross_agent_reads) {
    throw new Error('CONTRACT VIOLATION: cross_agent_reads must be false');
  }
  
  // Validate failure mode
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
// LOGGING
// ============================================================================

const LOG_DIR = path.join(process.cwd(), 'logs', 'wyrm');
const LOG_FILE = path.join(LOG_DIR, 'pricecharting.log');

function ensureLogDir(): void {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

function log(level: 'INFO' | 'WARN' | 'ERROR', message: string, data?: any): void {
  const timestamp = new Date().toISOString();
  const entry = {
    timestamp,
    level,
    agent: 'pricecharting',
    message,
    data
  };
  const line = JSON.stringify(entry) + '\n';
  
  try {
    ensureLogDir();
    fs.appendFileSync(LOG_FILE, line);
  } catch (e) {
    console.error('[PRICECHARTING] Failed to write log:', e);
  }
  
  if (level === 'ERROR') {
    console.error(`[PRICECHARTING] ${message}`, data || '');
  } else if (level === 'WARN') {
    console.warn(`[PRICECHARTING] ${message}`, data || '');
  } else {
    console.log(`[PRICECHARTING] ${message}`, data || '');
  }
}

// ============================================================================
// SESSION ROTATION (User-Agent Cycling)
// ============================================================================

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
];

let userAgentIndex = 0;

function getNextUserAgent(): string {
  const ua = USER_AGENTS[userAgentIndex % USER_AGENTS.length];
  userAgentIndex++;
  return ua;
}

// ============================================================================
// RAW HTML HASH
// ============================================================================

function generateRawHash(data: any): string {
  const str = JSON.stringify(data);
  return crypto.createHash('sha256').update(str).digest('hex').substring(0, 16);
}

// ============================================================================
// PRICECHARTING API INTERFACE
// ============================================================================

interface PriceChartingProduct {
  id: string;
  'product-name': string;
  'console-name': string;
  'publisher-name'?: string;
  'series-name'?: string;
  genre?: string;
  'release-date'?: string;
  'sales-volume'?: string;
  'loose-price'?: number;
  'cib-price'?: number;
  'new-price'?: number;
  'graded-price'?: number;
  'manual-only-price'?: number;
  'box-only-price'?: number;
  'bgs-10-price'?: number;
  'condition-17-price'?: number;
  'condition-18-price'?: number;
}

interface ProductsResponse {
  status: string;
  products?: PriceChartingProduct[];
}

// ============================================================================
// PRICING OBSERVATION SCHEMA
// ============================================================================

interface PricingObservation {
  source: string;
  asset_identifier: string;
  observed_price: number;
  observation_type: ObservationType;
  grade: string | null;
  grading_company: string | null;
  raw_html_hash: string;
  scraped_at: string;
  metadata: {
    product_id: string;
    product_name: string;
    publisher?: string;
    series?: string;
    release_date?: string;
    console_name?: string;
    price_field: string;
    raw_cents_value: number;
  };
}

// ============================================================================
// COMIC DETECTION
// ============================================================================

/**
 * HARD RULE: Exclude video games explicitly. Comics only.
 * Detection strategy:
 * 1. console-name starts with "Comic Books" = COMIC
 * 2. genre === "Comic Book" = COMIC
 * 3. Everything else = REJECTED
 */
function isComic(product: PriceChartingProduct): boolean {
  const consoleName = product['console-name'] || '';
  const genre = product.genre || '';
  
  if (consoleName.startsWith('Comic Books')) {
    return true;
  }
  
  if (genre === 'Comic Book') {
    return true;
  }
  
  return false;
}

// ============================================================================
// GRADE MAPPING
// ============================================================================

/**
 * PriceCharting uses different price fields for different grades.
 * This mapping extracts grades from their field names.
 * 
 * IMPORTANT: We normalize grade strings but NEVER coerce.
 * "9.8" stays "9.8", never becomes "NM/MT"
 */
const GRADE_MAPPINGS: Array<{
  field: keyof PriceChartingProduct;
  grade: string | null;
  grading_company: string | null;
  observation_type: ObservationType;
}> = [
  // RAW (ungraded)
  { field: 'loose-price', grade: null, grading_company: null, observation_type: 'valuation' },
  // CGC graded tiers (low to high)
  { field: 'cib-price', grade: '4.0', grading_company: 'CGC', observation_type: 'valuation' },
  { field: 'condition-17-price', grade: '4.5', grading_company: 'CGC', observation_type: 'valuation' },
  { field: 'new-price', grade: '6.0', grading_company: 'CGC', observation_type: 'valuation' },
  { field: 'condition-18-price', grade: '6.5', grading_company: 'CGC', observation_type: 'valuation' },
  { field: 'graded-price', grade: '8.0', grading_company: 'CGC', observation_type: 'valuation' },
  { field: 'box-only-price', grade: '9.2', grading_company: 'CGC', observation_type: 'valuation' },
  // High grades: 9.8, 9.9, 10.0 - mandate requires coverage where present
  { field: 'manual-only-price', grade: '9.8', grading_company: 'CGC', observation_type: 'valuation' },
  // NOTE: PriceCharting API does not expose a dedicated 9.9 field.
  // If 9.9 data becomes available, add mapping here.
  // { field: 'condition-99-price', grade: '9.9', grading_company: 'CGC', observation_type: 'valuation' },
  { field: 'bgs-10-price', grade: '10.0', grading_company: 'CGC', observation_type: 'valuation' },
];

// ============================================================================
// CORE AGENT LOGIC
// ============================================================================

interface AgentConfig {
  apiToken: string;
  supabaseUrl: string;
  supabaseServiceKey: string;
  searchQueries?: string[];
  batchSize?: number;
  delayBetweenRequests?: number;
}

async function fetchProducts(
  apiToken: string,
  query: string
): Promise<PriceChartingProduct[]> {
  const baseUrl = 'https://www.pricecharting.com/api';
  const url = `${baseUrl}/products?t=${apiToken}&q=${encodeURIComponent(query)}`;
  
  const response = await fetch(url, {
    headers: {
      'User-Agent': getNextUserAgent(),
      'Accept': 'application/json',
    },
  });
  
  if (!response.ok) {
    throw new Error(`API error: ${response.status} ${response.statusText}`);
  }
  
  const data: ProductsResponse = await response.json();
  
  if (data.status !== 'success' || !data.products) {
    throw new Error(`API returned non-success status: ${data.status}`);
  }
  
  return data.products;
}

function extractObservations(product: PriceChartingProduct): PricingObservation[] {
  const observations: PricingObservation[] = [];
  const scrapedAt = new Date().toISOString();
  
  for (const mapping of GRADE_MAPPINGS) {
    const rawValue = product[mapping.field];
    
    if (rawValue === undefined || rawValue === null) {
      continue;
    }
    
    const numValue = typeof rawValue === 'number' ? rawValue : parseFloat(String(rawValue));
    
    if (isNaN(numValue)) {
      continue;
    }
    
    // NO FILTERING: Even $0 or implausible values are written
    // RAW OBSERVATION FIDELITY: observed_price stored exactly as scraped (cents)
    // NO TRANSFORMS: Conversion to dollars forbidden - downstream Hammer handles this
    
    // Validate observation type against enum
    if (!validateObservationType(mapping.observation_type)) {
      log('ERROR', `Invalid observation type: ${mapping.observation_type}`, { product_id: product.id });
      continue;
    }
    
    const observation: PricingObservation = {
      source: 'pricecharting',
      asset_identifier: `pc:${product.id}`,
      observed_price: numValue, // RAW CENTS - no conversion
      observation_type: mapping.observation_type,
      grade: mapping.grade,
      grading_company: mapping.grading_company,
      raw_html_hash: generateRawHash({ product_id: product.id, field: mapping.field, value: rawValue }),
      scraped_at: scrapedAt,
      metadata: {
        product_id: product.id,
        product_name: product['product-name'],
        publisher: product['publisher-name'],
        series: product['series-name'],
        release_date: product['release-date'],
        console_name: product['console-name'],
        price_field: mapping.field,
        raw_cents_value: numValue,
      },
    };
    
    observations.push(observation);
  }
  
  return observations;
}

async function writeObservations(
  supabase: SupabaseClient,
  observations: PricingObservation[]
): Promise<{ success: number; failed: number }> {
  let success = 0;
  let failed = 0;
  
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
        log('WARN', `Failed to insert observation: ${error.message}`, {
          asset_identifier: obs.asset_identifier,
          error: error.message,
        });
        failed++;
      } else {
        success++;
      }
    } catch (e: any) {
      log('ERROR', `Exception inserting observation: ${e.message}`, {
        asset_identifier: obs.asset_identifier,
        error: e.message,
      });
      failed++;
    }
  }
  
  return { success, failed };
}

// ============================================================================
// DEFAULT SEARCH QUERIES
// ============================================================================

const DEFAULT_SEARCH_QUERIES = [
  'Amazing Spider-Man',
  'Batman',
  'Superman',
  'X-Men',
  'Avengers',
  'Fantastic Four',
  'Detective Comics',
  'Action Comics',
  'Incredible Hulk',
  'Iron Man',
  'Captain America',
  'Wolverine',
  'Flash',
  'Green Lantern',
  'Wonder Woman',
  'Justice League',
  'Teen Titans',
  'Daredevil',
  'Thor',
  'Silver Surfer',
];

// ============================================================================
// MAIN RUN FUNCTION
// ============================================================================

export async function run(config?: Partial<AgentConfig>): Promise<{
  totalProducts: number;
  comicsFound: number;
  observationsWritten: number;
  observationsFailed: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let totalProducts = 0;
  let comicsFound = 0;
  let observationsWritten = 0;
  let observationsFailed = 0;
  
  // Contract enforcement
  try {
    enforceContract();
    log('INFO', 'Contract validated successfully');
  } catch (e: any) {
    log('ERROR', 'Contract enforcement failed', { error: e.message });
    throw e;
  }
  
  // Configuration
  const apiToken = config?.apiToken || process.env.PRICECHARTING_API_TOKEN || '';
  const supabaseUrl = config?.supabaseUrl || process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const supabaseServiceKey = config?.supabaseServiceKey || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const searchQueries = config?.searchQueries || DEFAULT_SEARCH_QUERIES;
  const batchSize = config?.batchSize || 50;
  const delayBetweenRequests = config?.delayBetweenRequests || 1000;
  
  if (!apiToken) {
    log('ERROR', 'PRICECHARTING_API_TOKEN not configured');
    errors.push('PRICECHARTING_API_TOKEN not configured');
    return { totalProducts, comicsFound, observationsWritten, observationsFailed, errors };
  }
  
  if (!supabaseUrl || !supabaseServiceKey) {
    log('ERROR', 'Supabase credentials not configured');
    errors.push('Supabase credentials not configured');
    return { totalProducts, comicsFound, observationsWritten, observationsFailed, errors };
  }
  
  const supabase = createClient(supabaseUrl, supabaseServiceKey);
  
  log('INFO', 'PriceCharting agent started', {
    queriesCount: searchQueries.length,
    batchSize,
    delayBetweenRequests,
  });
  
  for (const query of searchQueries) {
    try {
      log('INFO', `Searching: ${query}`);
      
      const products = await fetchProducts(apiToken, query);
      totalProducts += products.length;
      
      // HARD FILTER: Comics only, reject video games
      const comics = products.filter(isComic);
      comicsFound += comics.length;
      
      const rejected = products.length - comics.length;
      if (rejected > 0) {
        log('INFO', `Rejected ${rejected} non-comic products from "${query}"`);
      }
      
      // Extract observations from each comic
      const allObservations: PricingObservation[] = [];
      for (const comic of comics) {
        const observations = extractObservations(comic);
        allObservations.push(...observations);
      }
      
      log('INFO', `Extracted ${allObservations.length} observations from ${comics.length} comics`);
      
      // Write observations in batches
      for (let i = 0; i < allObservations.length; i += batchSize) {
        const batch = allObservations.slice(i, i + batchSize);
        const result = await writeObservations(supabase, batch);
        observationsWritten += result.success;
        observationsFailed += result.failed;
      }
      
      // Rate limiting
      await new Promise(resolve => setTimeout(resolve, delayBetweenRequests));
      
    } catch (e: any) {
      // FAILURE ISOLATION: Log and continue, no cascade
      log('ERROR', `Query "${query}" failed: ${e.message}`, { error: e.message });
      errors.push(`Query "${query}" failed: ${e.message}`);
      // Continue to next query
    }
  }
  
  log('INFO', 'PriceCharting agent completed', {
    totalProducts,
    comicsFound,
    observationsWritten,
    observationsFailed,
    errorCount: errors.length,
  });
  
  return {
    totalProducts,
    comicsFound,
    observationsWritten,
    observationsFailed,
    errors,
  };
}

export default { run };
