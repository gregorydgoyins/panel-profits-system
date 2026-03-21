/**
 * HAMMER SYNTH DAEMON - RELEASE 3 (FINAL HAMMER STEP)
 * 
 * ============================================================================
 * MANDATE: PRICE SYNTHESIS - SOLE PRICE EMITTER
 * ============================================================================
 * 
 * This daemon is the ONLY component authorized to write to asset_current_prices.
 * It deterministically synthesizes canonical prices from validated observations.
 * 
 * ============================================================================
 * WHAT THIS DAEMON DOES:
 * ============================================================================
 * - Read validated observations from validated_pricing_facts
 * - Read census data from asset_census and census_confidence
 * - Read anomaly context from pricing_anomalies
 * - Apply deterministic source priority rules
 * - Synthesize a single canonical price per asset+grade+grading_company
 * - Emit confidence scores and traceability
 * - Write ONLY to asset_current_prices
 * 
 * ============================================================================
 * WHAT THIS DAEMON DOES NOT DO:
 * ============================================================================
 * - NO writes to price_history (that's upstream)
 * - NO writes to validated_pricing_facts (that's Validator)
 * - NO network access
 * - NO randomness
 * - NO time-based weighting (deterministic guarantee)
 * 
 * ============================================================================
 * SOURCE PRIORITY (LOCKED - DO NOT MODIFY):
 * ============================================================================
 * 
 * CGC GRADED:
 *   1. GPA (authoritative, official CGC census reporter)
 *   2. GoCollect (secondary, multi-company)
 *   3. PriceCharting (tertiary, historical)
 * 
 * CBCS / PGX GRADED:
 *   1. GoCollect ONLY (authoritative for non-CGC)
 * 
 * RAW (UNGRADED):
 *   1. CoverPrice ONLY (primary raw valuation)
 *   - FreeMarket: EXCLUDED from price selection (contextual only)
 *   - CLZ: EXCLUDED from price selection (demand signal only)
 * 
 * DEMAND SIGNALS:
 *   - CLZ: Modifies CONFIDENCE, never price (excluded from selection)
 * 
 * ============================================================================
 * PRICE SELECTION LOGIC:
 * ============================================================================
 * 
 * 1. PREFER MOST RECENT SALE:
 *    - observation_type = "sale" with most recent scraped_at
 *    - Sale prices are real market transactions
 * 
 * 2. FALL BACK TO VALUATION:
 *    - observation_type = "valuation" if no sales exist
 *    - Valuations are model estimates
 * 
 * 3. NEVER MIX SALE + VALUATION:
 *    - A single price row is either sale-derived OR valuation-derived
 *    - price_type field indicates which
 * 
 * ============================================================================
 * DETERMINISTIC GUARANTEE:
 * ============================================================================
 * 
 * Given identical inputs (validated_pricing_facts, asset_census, 
 * census_confidence, pricing_anomalies), this daemon MUST produce
 * identical outputs.
 * 
 * Determinism is achieved by:
 * - Fixed source priority order
 * - Lexicographic tie-breaking on observation_id
 * - No Math.random() or Date.now() in selection logic
 * - NO time-based confidence adjustments (removed for determinism)
 * 
 * ============================================================================
 * ANOMALY HANDLING:
 * ============================================================================
 * 
 * - If HIGH or CRITICAL anomalies exist for an asset:
 *   - Emit price WITH reduced confidence (not suppressed)
 *   - Set confidence_reason to indicate anomaly
 * 
 * - Only suppress price if literally no valid observations exist
 * 
 * ============================================================================
 * OUTPUT STRUCTURE (asset_current_prices):
 * ============================================================================
 * 
 * - asset_id: Asset identifier (title + issue)
 * - grade: Numeric grade (9.8, 9.6, etc.) or null for RAW
 * - grading_company: CGC | CBCS | PGX | null for RAW
 * - current_price: Synthesized canonical price
 * - price_type: "sale" | "valuation"
 * - price_confidence: 0-1 confidence score
 * - confidence_reason: Human-readable explanation
 * - contributing_sources: Array of sources used
 * - source_observation_ids: Traceability to selected observation(s)
 * - census_count: From asset_census (if available)
 * - synthesized_at: Timestamp of synthesis
 * 
 * ============================================================================
 * INPUTS/OUTPUTS (STRICT):
 * ============================================================================
 * READS: validated_pricing_facts, asset_census, census_confidence, pricing_anomalies
 * WRITES: asset_current_prices (ONLY THIS - SOLE PRICE EMITTER)
 * 
 * ============================================================================
 * TRACEABILITY:
 * ============================================================================
 * - Every price references source_observation_ids of the SELECTED fact
 * - contributing_sources lists the selected source
 * - Full lineage is mandatory
 * 
 * ============================================================================
 * FAILURE ISOLATION:
 * ============================================================================
 * - Per-asset failure does not halt execution
 * - Errors logged to logs/hammer/synth.log
 * - failure_mode: log_and_continue
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';
import agentContract from '../../../contracts/agent_contract.json';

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

const SYNTH_PERMISSIONS = {
  network_access: false,
  reads_allowed: ['validated_pricing_facts', 'asset_census', 'census_confidence', 'pricing_anomalies'],
  writes_allowed: ['asset_current_prices'],
  writes_forbidden: ['pricing_observations', 'validated_pricing_facts', 'price_history', 'asset_census', 'census_confidence'],
} as const;

function enforceContract(): void {
  if (SYNTH_PERMISSIONS.network_access) {
    throw new Error('CONTRACT VIOLATION: Synth daemon must not have network_access');
  }
  
  const writesAllowed = SYNTH_PERMISSIONS.writes_allowed as readonly string[];
  if (!writesAllowed.includes('asset_current_prices')) {
    throw new Error('CONTRACT VIOLATION: asset_current_prices must be in writes_allowed');
  }
  
  if (writesAllowed.length !== 1) {
    throw new Error('CONTRACT VIOLATION: Synth daemon may ONLY write to asset_current_prices');
  }
  
  const writesForbidden = SYNTH_PERMISSIONS.writes_forbidden as readonly string[];
  const criticalForbidden = ['pricing_observations', 'validated_pricing_facts', 'price_history'];
  for (const table of criticalForbidden) {
    if (!writesForbidden.includes(table)) {
      throw new Error(`CONTRACT VIOLATION: ${table} must be in writes_forbidden`);
    }
  }
  
  if (baseContract.failure_mode !== 'log_and_continue') {
    throw new Error('CONTRACT VIOLATION: failure_mode must be log_and_continue');
  }
}

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

type GradingCompany = 'CGC' | 'CBCS' | 'PGX' | null;
type ObservationType = 'sale' | 'valuation' | 'census' | 'listing' | 'demand';
type PriceType = 'sale' | 'valuation';
type AnomalySeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';

interface ValidatedFact {
  id: string;
  source_observation_id: string;
  source: string;
  asset_identifier: string;
  observation_type: ObservationType;
  grade: string | null;
  grading_company: string | null;
  price: number | null;
  scraped_at: string;
  metadata: Record<string, unknown>;
}

interface AssetCensusRow {
  asset_id: string;
  grading_company: string;
  grade: string | null;
  census_count: number;
  source: string;
}

interface CensusConfidenceRow {
  asset_id: string;
  grading_company: string;
  grade: string | null;
  confidence_score: number;
}

interface PricingAnomalyRow {
  asset_identifier: string;
  anomaly_type: string;
  severity: AnomalySeverity;
  resolved: boolean;
}

interface SynthesizedPrice {
  asset_id: string;
  grade: string | null;
  grading_company: GradingCompany;
  current_price: number;
  price_type: PriceType;
  price_confidence: number;
  confidence_reason: string;
  contributing_sources: string[];
  source_observation_ids: string[];
  census_count: number | null;
  synthesized_at: string;
}

// ============================================================================
// SOURCE PRIORITY CONFIGURATION (LOCKED - DO NOT MODIFY)
// ============================================================================

const SOURCE_PRIORITY_CGC: string[] = ['gpa', 'gocollect', 'pricecharting'];
const SOURCE_PRIORITY_CBCS_PGX: string[] = ['gocollect'];
const SOURCE_PRIORITY_RAW: string[] = ['coverprice'];

const EXCLUDED_SOURCES_RAW: string[] = ['freemarket', 'clz'];
const EXCLUDED_SOURCES_ALL: string[] = [];

function getSourcePriority(gradingCompany: GradingCompany): string[] {
  if (gradingCompany === null) {
    return SOURCE_PRIORITY_RAW;
  }
  if (gradingCompany === 'CGC') {
    return SOURCE_PRIORITY_CGC;
  }
  if (gradingCompany === 'CBCS' || gradingCompany === 'PGX') {
    return SOURCE_PRIORITY_CBCS_PGX;
  }
  return SOURCE_PRIORITY_RAW;
}

function getExcludedSources(gradingCompany: GradingCompany): string[] {
  if (gradingCompany === null) {
    return EXCLUDED_SOURCES_RAW;
  }
  return EXCLUDED_SOURCES_ALL;
}

function getSourceRank(source: string, priorityList: string[]): number {
  const idx = priorityList.indexOf(source.toLowerCase());
  return idx === -1 ? 999 : idx;
}

function isSourceAllowedForPricing(source: string, gradingCompany: GradingCompany): boolean {
  const excluded = getExcludedSources(gradingCompany);
  if (excluded.includes(source.toLowerCase())) {
    return false;
  }
  
  const priority = getSourcePriority(gradingCompany);
  return priority.includes(source.toLowerCase());
}

// ============================================================================
// LOGGING
// ============================================================================

const LOG_DIR = path.join(process.cwd(), 'logs', 'hammer');
const LOG_FILE = path.join(LOG_DIR, 'synth.log');

function ensureLogDir(): void {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

function log(
  level: 'INFO' | 'WARN' | 'ERROR' | 'DEBUG',
  message: string,
  data?: Record<string, unknown>
): void {
  const timestamp = new Date().toISOString();
  const entry = {
    timestamp,
    level,
    component: 'hammer_synth',
    message,
    ...data,
  };
  const line = JSON.stringify(entry) + '\n';
  
  try {
    ensureLogDir();
    fs.appendFileSync(LOG_FILE, line);
  } catch (e) {
    console.error('[HAMMER_SYNTH] Failed to write log:', e);
  }
  
  if (level === 'ERROR') {
    console.error(`[HAMMER_SYNTH] ${message}`, data || '');
  } else if (level === 'WARN') {
    console.warn(`[HAMMER_SYNTH] ${message}`, data || '');
  } else if (level === 'DEBUG') {
    // Debug logs only to file
  } else {
    console.log(`[HAMMER_SYNTH] ${message}`, data || '');
  }
}

// ============================================================================
// PRICE EXTRACTION
// ============================================================================

function extractPrice(fact: ValidatedFact): number | null {
  if (fact.price !== null && fact.price !== undefined && fact.price > 0) {
    return fact.price;
  }
  
  const meta = fact.metadata || {};
  const priceFields = ['price', 'sale_price', 'value', 'valuation', 'fair_market_value', 'fmv'];
  
  for (const field of priceFields) {
    const value = meta[field];
    if (value !== undefined && value !== null) {
      const num = typeof value === 'number' ? value : parseFloat(String(value));
      if (!isNaN(num) && num > 0) {
        return num;
      }
    }
  }
  
  return null;
}

// ============================================================================
// DETERMINISTIC FACT SELECTION
// ============================================================================

function selectBestFact(
  facts: ValidatedFact[],
  gradingCompany: GradingCompany
): { fact: ValidatedFact; priceType: PriceType } | null {
  if (facts.length === 0) return null;
  
  const sourcePriority = getSourcePriority(gradingCompany);
  
  const eligibleFacts = facts.filter(f => isSourceAllowedForPricing(f.source, gradingCompany));
  
  if (eligibleFacts.length === 0) {
    log('DEBUG', 'No eligible sources for price selection', {
      totalFacts: facts.length,
      gradingCompany,
      sources: [...new Set(facts.map(f => f.source))],
    });
    return null;
  }
  
  const sales = eligibleFacts.filter(f => f.observation_type === 'sale' && extractPrice(f) !== null);
  const valuations = eligibleFacts.filter(f => f.observation_type === 'valuation' && extractPrice(f) !== null);
  
  const selectFromPool = (pool: ValidatedFact[]): ValidatedFact | null => {
    if (pool.length === 0) return null;
    
    const sorted = [...pool].sort((a, b) => {
      const rankA = getSourceRank(a.source, sourcePriority);
      const rankB = getSourceRank(b.source, sourcePriority);
      if (rankA !== rankB) return rankA - rankB;
      
      const dateA = new Date(a.scraped_at).getTime();
      const dateB = new Date(b.scraped_at).getTime();
      if (dateA !== dateB) return dateB - dateA;
      
      return a.source_observation_id.localeCompare(b.source_observation_id);
    });
    
    return sorted[0];
  };
  
  const bestSale = selectFromPool(sales);
  if (bestSale) {
    return { fact: bestSale, priceType: 'sale' };
  }
  
  const bestValuation = selectFromPool(valuations);
  if (bestValuation) {
    return { fact: bestValuation, priceType: 'valuation' };
  }
  
  return null;
}

// ============================================================================
// CONFIDENCE CALCULATION (DETERMINISTIC - NO TIME-BASED WEIGHTING)
// ============================================================================

interface ConfidenceResult {
  score: number;
  reason: string;
}

function calculateConfidence(
  selectedFact: ValidatedFact,
  priceType: PriceType,
  allFacts: ValidatedFact[],
  censusConfidence: number | null,
  anomalies: PricingAnomalyRow[],
  gradingCompany: GradingCompany
): ConfidenceResult {
  let score = 1.0;
  const reasons: string[] = [];
  
  if (priceType === 'sale') {
    score *= 1.0;
    reasons.push('sale-derived');
  } else {
    score *= 0.85;
    reasons.push('valuation-derived');
  }
  
  const sourcePriority = getSourcePriority(gradingCompany);
  const sourceRank = getSourceRank(selectedFact.source, sourcePriority);
  
  if (sourceRank === 0) {
    reasons.push(`authoritative-source:${selectedFact.source}`);
  } else if (sourceRank === 1) {
    score *= 0.95;
    reasons.push(`secondary-source:${selectedFact.source}`);
  } else if (sourceRank === 2) {
    score *= 0.9;
    reasons.push(`tertiary-source:${selectedFact.source}`);
  } else {
    score *= 0.7;
    reasons.push(`unknown-source:${selectedFact.source}`);
  }
  
  const criticalAnomalies = anomalies.filter(a => a.severity === 'CRITICAL' && !a.resolved);
  const highAnomalies = anomalies.filter(a => a.severity === 'HIGH' && !a.resolved);
  
  if (criticalAnomalies.length > 0) {
    score *= 0.5;
    reasons.push(`critical-anomalies:${criticalAnomalies.length}`);
  } else if (highAnomalies.length > 0) {
    score *= 0.75;
    reasons.push(`high-anomalies:${highAnomalies.length}`);
  }
  
  if (censusConfidence !== null) {
    const censusImpact = 0.1 * censusConfidence;
    score = score * 0.9 + censusImpact;
    if (censusConfidence < 0.5) {
      reasons.push('low-census-confidence');
    }
  }
  
  const clzFacts = allFacts.filter(f => f.source.toLowerCase() === 'clz');
  if (clzFacts.length > 0) {
    score *= 1.05;
    if (score > 1.0) score = 1.0;
    reasons.push('demand-signal:clz');
  }
  
  score = Math.round(Math.max(0, Math.min(1, score)) * 100) / 100;
  
  return {
    score,
    reason: reasons.join('; '),
  };
}

// ============================================================================
// ASSET KEY GENERATION
// ============================================================================

function makeAssetKey(assetId: string, grade: string | null, gradingCompany: GradingCompany): string {
  const gradeStr = grade || 'RAW';
  const companyStr = gradingCompany || 'UNGRADED';
  return `${assetId}|${gradeStr}|${companyStr}`;
}

function parseGradingCompany(company: string | null): GradingCompany {
  if (company === 'CGC' || company === 'CBCS' || company === 'PGX') {
    return company;
  }
  return null;
}

// ============================================================================
// DATABASE OPERATIONS
// ============================================================================

interface SynthConfig {
  supabaseUrl: string;
  supabaseServiceKey: string;
  batchSize?: number;
}

async function fetchValidatedFacts(
  supabase: SupabaseClient,
  limit: number = 10000
): Promise<ValidatedFact[]> {
  const { data, error } = await supabase
    .from('validated_pricing_facts')
    .select('id, source_observation_id, source, asset_identifier, observation_type, grade, grading_company, price, scraped_at, metadata')
    .in('observation_type', ['sale', 'valuation'])
    .order('scraped_at', { ascending: false })
    .limit(limit);
  
  if (error) {
    throw new Error(`Failed to fetch validated facts: ${error.message}`);
  }
  
  return (data || []).map(d => ({
    id: d.id,
    source_observation_id: d.source_observation_id,
    source: d.source,
    asset_identifier: d.asset_identifier,
    observation_type: d.observation_type as ObservationType,
    grade: d.grade,
    grading_company: d.grading_company,
    price: d.price,
    scraped_at: d.scraped_at,
    metadata: d.metadata || {},
  }));
}

async function fetchAssetCensus(
  supabase: SupabaseClient,
  assetIds: string[]
): Promise<Map<string, AssetCensusRow>> {
  if (assetIds.length === 0) return new Map();
  
  try {
    const { data, error } = await supabase
      .from('asset_census')
      .select('asset_id, grading_company, grade, census_count, source')
      .in('asset_id', assetIds);
    
    if (error) {
      log('WARN', `Failed to fetch census: ${error.message}`);
      return new Map();
    }
    
    const map = new Map<string, AssetCensusRow>();
    for (const row of data || []) {
      const key = makeAssetKey(row.asset_id, row.grade, parseGradingCompany(row.grading_company));
      if (!map.has(key)) {
        map.set(key, row);
      }
    }
    return map;
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    log('WARN', `Exception fetching census: ${message}`);
    return new Map();
  }
}

async function fetchCensusConfidence(
  supabase: SupabaseClient,
  assetIds: string[]
): Promise<Map<string, number>> {
  if (assetIds.length === 0) return new Map();
  
  try {
    const { data, error } = await supabase
      .from('census_confidence')
      .select('asset_id, grading_company, grade, confidence_score')
      .in('asset_id', assetIds);
    
    if (error) {
      log('WARN', `Failed to fetch census confidence: ${error.message}`);
      return new Map();
    }
    
    const map = new Map<string, number>();
    for (const row of data || []) {
      const key = makeAssetKey(row.asset_id, row.grade, parseGradingCompany(row.grading_company));
      map.set(key, row.confidence_score);
    }
    return map;
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    log('WARN', `Exception fetching census confidence: ${message}`);
    return new Map();
  }
}

async function fetchPricingAnomalies(
  supabase: SupabaseClient,
  assetIds: string[]
): Promise<Map<string, PricingAnomalyRow[]>> {
  if (assetIds.length === 0) return new Map();
  
  try {
    const { data, error } = await supabase
      .from('pricing_anomalies')
      .select('asset_identifier, anomaly_type, severity, resolved')
      .in('asset_identifier', assetIds)
      .eq('resolved', false);
    
    if (error) {
      log('WARN', `Failed to fetch anomalies: ${error.message}`);
      return new Map();
    }
    
    const map = new Map<string, PricingAnomalyRow[]>();
    for (const row of data || []) {
      const existing = map.get(row.asset_identifier) || [];
      existing.push({
        asset_identifier: row.asset_identifier,
        anomaly_type: row.anomaly_type,
        severity: row.severity as AnomalySeverity,
        resolved: row.resolved,
      });
      map.set(row.asset_identifier, existing);
    }
    return map;
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    log('WARN', `Exception fetching anomalies: ${message}`);
    return new Map();
  }
}

async function writeSynthesizedPrices(
  supabase: SupabaseClient,
  prices: SynthesizedPrice[]
): Promise<{ success: number; failed: number }> {
  let success = 0;
  let failed = 0;
  
  for (const price of prices) {
    try {
      const { error } = await supabase
        .from('asset_current_prices')
        .upsert({
          asset_id: price.asset_id,
          grade: price.grade,
          grading_company: price.grading_company,
          current_price: price.current_price,
          price_type: price.price_type,
          price_confidence: price.price_confidence,
          confidence_reason: price.confidence_reason,
          contributing_sources: price.contributing_sources,
          source_observation_ids: price.source_observation_ids,
          census_count: price.census_count,
          synthesized_at: price.synthesized_at,
        }, { onConflict: 'asset_id,grade,grading_company' });
      
      if (error) {
        log('WARN', `Failed to upsert price: ${error.message}`, {
          asset_id: price.asset_id,
          grade: price.grade,
          grading_company: price.grading_company,
        });
        failed++;
      } else {
        success++;
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e);
      log('ERROR', `Exception upserting price: ${message}`, {
        asset_id: price.asset_id,
      });
      failed++;
    }
  }
  
  return { success, failed };
}

// ============================================================================
// SYNTHESIS PIPELINE
// ============================================================================

function groupFactsByAsset(facts: ValidatedFact[]): Map<string, ValidatedFact[]> {
  const groups = new Map<string, ValidatedFact[]>();
  
  for (const fact of facts) {
    const key = makeAssetKey(
      fact.asset_identifier,
      fact.grade,
      parseGradingCompany(fact.grading_company)
    );
    
    const existing = groups.get(key) || [];
    existing.push(fact);
    groups.set(key, existing);
  }
  
  return groups;
}

/**
 * DETERMINISTIC SYNTHESIS PIPELINE
 * 
 * CRITICAL: synthesized_at is derived from the selected fact's scraped_at
 * timestamp to ensure deterministic outputs. Using wall-clock time would
 * violate the mandate's determinism requirement.
 */
function synthesizePrices(
  factGroups: Map<string, ValidatedFact[]>,
  censusMap: Map<string, AssetCensusRow>,
  confidenceMap: Map<string, number>,
  anomalyMap: Map<string, PricingAnomalyRow[]>
): SynthesizedPrice[] {
  const prices: SynthesizedPrice[] = [];
  
  for (const [key, facts] of factGroups) {
    try {
      if (facts.length === 0) continue;
      
      const sampleFact = facts[0];
      const gradingCompany = parseGradingCompany(sampleFact.grading_company);
      
      const selection = selectBestFact(facts, gradingCompany);
      if (!selection) {
        log('DEBUG', 'No valid price fact for asset', { key });
        continue;
      }
      
      const { fact, priceType } = selection;
      const price = extractPrice(fact);
      
      if (price === null || price <= 0) {
        log('DEBUG', 'Price extraction failed', { key, factId: fact.id });
        continue;
      }
      
      const census = censusMap.get(key);
      const censusConfidence = confidenceMap.get(key) ?? null;
      const anomalies = anomalyMap.get(fact.asset_identifier) || [];
      
      const { score, reason } = calculateConfidence(
        fact,
        priceType,
        facts,
        censusConfidence,
        anomalies,
        gradingCompany
      );
      
      const synthesized: SynthesizedPrice = {
        asset_id: fact.asset_identifier,
        grade: fact.grade,
        grading_company: gradingCompany,
        current_price: price,
        price_type: priceType,
        price_confidence: score,
        confidence_reason: reason,
        contributing_sources: [fact.source],
        source_observation_ids: [fact.source_observation_id],
        census_count: census?.census_count ?? null,
        synthesized_at: fact.scraped_at,
      };
      
      prices.push(synthesized);
      
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e);
      log('ERROR', 'Failed to synthesize price', { key, error: message });
    }
  }
  
  return prices;
}

// ============================================================================
// MAIN RUN FUNCTION
// ============================================================================

export async function run(config?: Partial<SynthConfig>): Promise<{
  factsProcessed: number;
  assetGroupsProcessed: number;
  pricesWritten: number;
  pricesFailed: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let factsProcessed = 0;
  let assetGroupsProcessed = 0;
  let pricesWritten = 0;
  let pricesFailed = 0;
  
  try {
    enforceContract();
    log('INFO', 'Contract validated successfully', {
      reads_allowed: SYNTH_PERMISSIONS.reads_allowed,
      writes_allowed: SYNTH_PERMISSIONS.writes_allowed,
      writes_forbidden: SYNTH_PERMISSIONS.writes_forbidden,
    });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    log('ERROR', 'Contract enforcement failed', { error: message });
    throw e;
  }
  
  const supabaseUrl = config?.supabaseUrl || process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const supabaseServiceKey = config?.supabaseServiceKey || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const batchSize = config?.batchSize || 10000;
  
  if (!supabaseUrl || !supabaseServiceKey) {
    log('ERROR', 'Supabase credentials not configured');
    errors.push('Supabase credentials not configured');
    return {
      factsProcessed,
      assetGroupsProcessed,
      pricesWritten,
      pricesFailed,
      errors,
    };
  }
  
  const supabase = createClient(supabaseUrl, supabaseServiceKey);
  
  log('INFO', 'Hammer Synth daemon started', { batchSize });
  
  try {
    const facts = await fetchValidatedFacts(supabase, batchSize);
    factsProcessed = facts.length;
    
    if (facts.length === 0) {
      log('INFO', 'No validated facts found');
      return {
        factsProcessed,
        assetGroupsProcessed,
        pricesWritten,
        pricesFailed,
        errors,
      };
    }
    
    log('INFO', `Fetched ${facts.length} validated facts`);
    
    const factGroups = groupFactsByAsset(facts);
    assetGroupsProcessed = factGroups.size;
    
    log('INFO', `Grouped into ${factGroups.size} asset combinations`);
    
    const uniqueAssetIds = [...new Set(facts.map(f => f.asset_identifier))];
    
    const [censusMap, confidenceMap, anomalyMap] = await Promise.all([
      fetchAssetCensus(supabase, uniqueAssetIds),
      fetchCensusConfidence(supabase, uniqueAssetIds),
      fetchPricingAnomalies(supabase, uniqueAssetIds),
    ]);
    
    log('INFO', 'Fetched context data', {
      censusRows: censusMap.size,
      confidenceRows: confidenceMap.size,
      anomalyAssets: anomalyMap.size,
    });
    
    const synthesizedPrices = synthesizePrices(
      factGroups,
      censusMap,
      confidenceMap,
      anomalyMap
    );
    
    log('INFO', `Synthesized ${synthesizedPrices.length} prices`);
    
    if (synthesizedPrices.length > 0) {
      const result = await writeSynthesizedPrices(supabase, synthesizedPrices);
      pricesWritten = result.success;
      pricesFailed = result.failed;
    }
    
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    log('ERROR', `Synth run failed: ${message}`, { error: message });
    errors.push(message);
  }
  
  log('INFO', 'Hammer Synth daemon completed', {
    factsProcessed,
    assetGroupsProcessed,
    pricesWritten,
    pricesFailed,
    errorCount: errors.length,
  });
  
  return {
    factsProcessed,
    assetGroupsProcessed,
    pricesWritten,
    pricesFailed,
    errors,
  };
}

export default { run };
