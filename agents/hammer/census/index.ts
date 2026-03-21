/**
 * HAMMER CENSUS DAEMON - RELEASE 2
 * 
 * ============================================================================
 * MANDATE: CENSUS RECONCILIATION ONLY - NO PRICING
 * ============================================================================
 * 
 * This daemon reconciles population data across validated observations.
 * It produces scarcity confidence metrics for downstream consumption.
 * 
 * ============================================================================
 * WHAT THIS DAEMON DOES:
 * ============================================================================
 * - Read census observations from validated_pricing_facts
 * - Read pricing_anomalies for context (optional, informs confidence)
 * - Reconcile population counts per asset/grade/grading_company
 * - Keep CGC, CBCS, PGX census data SEPARATE
 * - Handle unknown/null grading companies in separate bucket
 * - Retain conflicting census values (no "correction")
 * - Validate source-company compatibility
 * - Emit confidence scores based on source agreement
 * - Write to asset_census and census_confidence tables
 * 
 * ============================================================================
 * WHAT THIS DAEMON DOES NOT DO:
 * ============================================================================
 * - NO PRICING (no price computation, no value inference)
 * - NO CROSS-COMPANY MERGING (CGC ≠ CBCS ≠ PGX)
 * - NO CONFLICT RESOLUTION (both values retained)
 * - NO WRITES TO asset_current_prices or price_history
 * 
 * ============================================================================
 * CENSUS SOURCES AND COMPANY RULES:
 * ============================================================================
 * - GPA: CGC census ONLY (source-company mismatch logged)
 * - GoCollect: CGC, CBCS, PGX census (per-row company validation)
 * - Other sources: Any grading_company accepted
 * - Unknown/null grading_company: Stored in "UNKNOWN" bucket
 * 
 * ============================================================================
 * RECONCILIATION LOGIC:
 * ============================================================================
 * 
 * 1. PREFER DIRECT CENSUS:
 *    - Observations with observation_type = "census" are authoritative
 *    - Sale/listing counts are NOT used for census
 * 
 * 2. SOURCE-COMPANY VALIDATION:
 *    - GPA observations MUST have grading_company = "CGC"
 *    - GoCollect observations MUST have grading_company in [CGC, CBCS, PGX]
 *    - Violations logged but data retained
 * 
 * 3. CONFLICT HANDLING:
 *    - When sources disagree, ALL values are retained
 *    - Confidence score reflects agreement level
 *    - No "corrected" or "averaged" census
 * 
 * 4. CONFIDENCE SCORING:
 *    - 1.0: Single authoritative source, no conflicts
 *    - 0.8-0.99: Multiple sources agree
 *    - 0.5-0.79: Minor disagreements
 *    - 0.1-0.49: Major conflicts
 *    - 0.0: No census data available
 * 
 * ============================================================================
 * OUTPUT STRUCTURE:
 * ============================================================================
 * 
 * asset_census:
 *   - asset_id: Asset identifier
 *   - grading_company: CGC | CBCS | PGX | UNKNOWN
 *   - grade: Numeric grade (9.8, 9.6, etc.) or null
 *   - census_count: Population count from source
 *   - source: Origin of this census (gpa, gocollect, etc.)
 *   - source_observation_ids: Traceability to original observations
 *   - as_of_date: When this census was observed
 *   - source_company_valid: Whether source-company rule was satisfied
 * 
 * census_confidence:
 *   - asset_id: Asset identifier
 *   - grading_company: CGC | CBCS | PGX | UNKNOWN
 *   - grade: Numeric grade or null
 *   - confidence_score: 0-1 confidence level
 *   - supporting_sources: Sources that agree
 *   - conflicting_sources: Sources that disagree
 *   - has_anomaly_context: Whether anomalies were found for this asset
 *   - computed_at: When confidence was calculated
 * 
 * ============================================================================
 * INPUTS/OUTPUTS (STRICT):
 * ============================================================================
 * READS: validated_pricing_facts, pricing_anomalies (optional context)
 * WRITES: asset_census, census_confidence (ONLY THESE)
 * 
 * ============================================================================
 * TRACEABILITY:
 * ============================================================================
 * - Every census row references source_observation_ids
 * - Confidence rows list all contributing sources
 * 
 * ============================================================================
 * FAILURE ISOLATION:
 * ============================================================================
 * - Per-asset failure does not halt execution
 * - Errors logged to logs/hammer/census.log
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

const CENSUS_PERMISSIONS = {
  network_access: false,
  reads_allowed: ['validated_pricing_facts', 'pricing_anomalies'],
  writes_allowed: ['asset_census', 'census_confidence'],
  writes_forbidden: ['pricing_observations', 'asset_current_prices', 'price_history', 'validated_pricing_facts'],
} as const;

function enforceContract(): void {
  if (CENSUS_PERMISSIONS.network_access) {
    throw new Error('CONTRACT VIOLATION: Census daemon must not have network_access');
  }
  
  const readsAllowed = CENSUS_PERMISSIONS.reads_allowed as readonly string[];
  if (!readsAllowed.includes('validated_pricing_facts')) {
    throw new Error('CONTRACT VIOLATION: Census daemon must read from validated_pricing_facts');
  }
  
  const writesAllowed = CENSUS_PERMISSIONS.writes_allowed as readonly string[];
  const requiredWrites = ['asset_census', 'census_confidence'];
  for (const table of requiredWrites) {
    if (!writesAllowed.includes(table)) {
      throw new Error(`CONTRACT VIOLATION: ${table} must be in writes_allowed`);
    }
  }
  
  const writesForbidden = CENSUS_PERMISSIONS.writes_forbidden as readonly string[];
  if (!writesForbidden.includes('asset_current_prices')) {
    throw new Error('CONTRACT VIOLATION: asset_current_prices must be in writes_forbidden');
  }
  if (!writesForbidden.includes('price_history')) {
    throw new Error('CONTRACT VIOLATION: price_history must be in writes_forbidden');
  }
  
  if (baseContract.price_synthesis) {
    throw new Error('CONTRACT VIOLATION: price_synthesis must be false');
  }
  
  if (baseContract.failure_mode !== 'log_and_continue') {
    throw new Error('CONTRACT VIOLATION: failure_mode must be log_and_continue');
  }
}

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

type GradingCompanyStrict = 'CGC' | 'CBCS' | 'PGX';
type GradingCompanyExtended = GradingCompanyStrict | 'UNKNOWN';

interface ValidatedCensusObservation {
  id: string;
  source: string;
  asset_identifier: string;
  observation_type: string;
  grade: string | null;
  grading_company: string | null;
  scraped_at: string;
  metadata: Record<string, unknown>;
}

interface AssetAnomaly {
  asset_identifier: string;
  anomaly_type: string;
  severity: string;
}

interface AssetCensus {
  asset_id: string;
  grading_company: GradingCompanyExtended;
  grade: string | null;
  census_count: number;
  source: string;
  source_observation_ids: string[];
  as_of_date: string;
  source_company_valid: boolean;
}

interface CensusConfidence {
  asset_id: string;
  grading_company: GradingCompanyExtended;
  grade: string | null;
  confidence_score: number;
  supporting_sources: string[];
  conflicting_sources: string[];
  census_values: Record<string, number>;
  has_anomaly_context: boolean;
  computed_at: string;
}

interface CensusGroupKey {
  asset_id: string;
  grading_company: GradingCompanyExtended;
  grade: string | null;
}

interface SourceCensusData {
  count: number;
  obsIds: string[];
  scrapedAt: string;
  sourceCompanyValid: boolean;
}

interface CensusObservationGroup {
  key: CensusGroupKey;
  observations: ValidatedCensusObservation[];
  countsBySource: Map<string, SourceCensusData>;
  hasAnomalyContext: boolean;
}

// ============================================================================
// SOURCE-COMPANY VALIDATION RULES
// ============================================================================

/**
 * SOURCE-COMPANY COMPATIBILITY RULES
 * 
 * GPA: CGC only (GPA is the official CGC population reporter)
 * GoCollect: CGC, CBCS, PGX (supports all major grading companies)
 * Others: Any grading_company accepted (no strict rules)
 */
const SOURCE_COMPANY_RULES: Record<string, GradingCompanyStrict[] | null> = {
  gpa: ['CGC'],
  gocollect: ['CGC', 'CBCS', 'PGX'],
};

function validateSourceCompany(source: string, company: string | null): {
  isValid: boolean;
  normalizedCompany: GradingCompanyExtended;
} {
  const strictCompanies: GradingCompanyStrict[] = ['CGC', 'CBCS', 'PGX'];
  
  const normalizedCompany: GradingCompanyExtended = 
    company && strictCompanies.includes(company as GradingCompanyStrict)
      ? (company as GradingCompanyStrict)
      : 'UNKNOWN';
  
  const allowedCompanies = SOURCE_COMPANY_RULES[source.toLowerCase()];
  
  if (allowedCompanies === null || allowedCompanies === undefined) {
    return { isValid: true, normalizedCompany };
  }
  
  if (normalizedCompany === 'UNKNOWN') {
    return { isValid: false, normalizedCompany };
  }
  
  const isValid = allowedCompanies.includes(normalizedCompany as GradingCompanyStrict);
  return { isValid, normalizedCompany };
}

// ============================================================================
// LOGGING
// ============================================================================

const LOG_DIR = path.join(process.cwd(), 'logs', 'hammer');
const LOG_FILE = path.join(LOG_DIR, 'census.log');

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
    component: 'hammer_census',
    message,
    ...data,
  };
  const line = JSON.stringify(entry) + '\n';
  
  try {
    ensureLogDir();
    fs.appendFileSync(LOG_FILE, line);
  } catch (e) {
    console.error('[HAMMER_CENSUS] Failed to write log:', e);
  }
  
  if (level === 'ERROR') {
    console.error(`[HAMMER_CENSUS] ${message}`, data || '');
  } else if (level === 'WARN') {
    console.warn(`[HAMMER_CENSUS] ${message}`, data || '');
  } else if (level === 'DEBUG') {
    // Debug logs only to file
  } else {
    console.log(`[HAMMER_CENSUS] ${message}`, data || '');
  }
}

// ============================================================================
// CENSUS COUNT EXTRACTION
// ============================================================================

function extractCensusCount(obs: ValidatedCensusObservation): number | null {
  const meta = obs.metadata || {};
  
  const countFields = [
    'census_count',
    'population',
    'census',
    'graded_count',
    'pop_count',
    'total_graded',
    'count',
  ];
  
  for (const field of countFields) {
    const value = meta[field];
    if (value !== undefined && value !== null) {
      const num = typeof value === 'number' ? value : parseInt(String(value), 10);
      if (!isNaN(num) && num >= 0) {
        return num;
      }
    }
  }
  
  return null;
}

// ============================================================================
// CENSUS GROUPING
// ============================================================================

function groupCensusObservations(
  observations: ValidatedCensusObservation[],
  assetAnomalies: Set<string>
): Map<string, CensusObservationGroup> {
  const groups = new Map<string, CensusObservationGroup>();
  
  for (const obs of observations) {
    const { isValid, normalizedCompany } = validateSourceCompany(obs.source, obs.grading_company);
    
    if (!isValid) {
      log('WARN', 'Source-company mismatch', {
        id: obs.id,
        source: obs.source,
        grading_company: obs.grading_company,
        expected: SOURCE_COMPANY_RULES[obs.source.toLowerCase()],
      });
    }
    
    const key: CensusGroupKey = {
      asset_id: obs.asset_identifier,
      grading_company: normalizedCompany,
      grade: obs.grade,
    };
    
    const keyStr = `${key.asset_id}|${key.grading_company}|${key.grade || 'NULL'}`;
    
    let group = groups.get(keyStr);
    if (!group) {
      group = {
        key,
        observations: [],
        countsBySource: new Map(),
        hasAnomalyContext: assetAnomalies.has(key.asset_id),
      };
      groups.set(keyStr, group);
    }
    
    group.observations.push(obs);
    
    const count = extractCensusCount(obs);
    if (count !== null) {
      const existing = group.countsBySource.get(obs.source);
      if (existing) {
        if (new Date(obs.scraped_at) > new Date(existing.scrapedAt)) {
          existing.count = count;
          existing.scrapedAt = obs.scraped_at;
          existing.sourceCompanyValid = isValid;
        }
        existing.obsIds.push(obs.id);
      } else {
        group.countsBySource.set(obs.source, {
          count,
          obsIds: [obs.id],
          scrapedAt: obs.scraped_at,
          sourceCompanyValid: isValid,
        });
      }
    }
  }
  
  return groups;
}

// ============================================================================
// CONFIDENCE SCORING
// ============================================================================

function calculateConfidence(
  countsBySource: Map<string, SourceCensusData>,
  hasAnomalyContext: boolean
): {
  score: number;
  supporting: string[];
  conflicting: string[];
} {
  const sources = Array.from(countsBySource.entries());
  
  if (sources.length === 0) {
    return { score: 0, supporting: [], conflicting: [] };
  }
  
  if (sources.length === 1) {
    const [source, data] = sources[0];
    const isAuthoritative = source === 'gpa' || source === 'gocollect';
    let baseScore = isAuthoritative ? 1.0 : 0.8;
    
    if (!data.sourceCompanyValid) {
      baseScore *= 0.7;
    }
    
    if (hasAnomalyContext) {
      baseScore *= 0.9;
    }
    
    return {
      score: Math.round(baseScore * 100) / 100,
      supporting: [source],
      conflicting: [],
    };
  }
  
  const validSources = sources.filter(([, d]) => d.sourceCompanyValid);
  const counts = sources.map(([, data]) => data.count);
  const maxCount = Math.max(...counts);
  const minCount = Math.min(...counts);
  
  if (maxCount === 0) {
    return {
      score: 0.5,
      supporting: sources.map(([s]) => s),
      conflicting: [],
    };
  }
  
  const variance = (maxCount - minCount) / maxCount;
  
  const supporting: string[] = [];
  const conflicting: string[] = [];
  
  const sortedCounts = [...counts].sort((a, b) => a - b);
  const medianCount = sortedCounts[Math.floor(sortedCounts.length / 2)];
  
  for (const [source, data] of sources) {
    if (medianCount === 0) {
      supporting.push(source);
      continue;
    }
    const deviation = Math.abs(data.count - medianCount) / medianCount;
    if (deviation <= 0.1) {
      supporting.push(source);
    } else {
      conflicting.push(source);
    }
  }
  
  let score: number;
  if (variance === 0) {
    score = 0.95;
  } else if (variance <= 0.05) {
    score = 0.9;
  } else if (variance <= 0.1) {
    score = 0.8;
  } else if (variance <= 0.25) {
    score = 0.6;
  } else if (variance <= 0.5) {
    score = 0.4;
  } else {
    score = 0.2;
  }
  
  const invalidRatio = (sources.length - validSources.length) / sources.length;
  score *= (1 - invalidRatio * 0.2);
  
  if (hasAnomalyContext) {
    score *= 0.9;
  }
  
  return { 
    score: Math.round(score * 100) / 100, 
    supporting, 
    conflicting 
  };
}

// ============================================================================
// RECONCILIATION PIPELINE
// ============================================================================

interface ReconciliationResult {
  censusRecords: AssetCensus[];
  confidenceRecords: CensusConfidence[];
}

function reconcileCensusData(
  groups: Map<string, CensusObservationGroup>
): ReconciliationResult {
  const censusRecords: AssetCensus[] = [];
  const confidenceRecords: CensusConfidence[] = [];
  
  const computedAt = new Date().toISOString();
  
  for (const [, group] of groups) {
    try {
      for (const [source, data] of group.countsBySource) {
        const census: AssetCensus = {
          asset_id: group.key.asset_id,
          grading_company: group.key.grading_company,
          grade: group.key.grade,
          census_count: data.count,
          source,
          source_observation_ids: data.obsIds,
          as_of_date: data.scrapedAt,
          source_company_valid: data.sourceCompanyValid,
        };
        censusRecords.push(census);
      }
      
      const { score, supporting, conflicting } = calculateConfidence(
        group.countsBySource,
        group.hasAnomalyContext
      );
      
      const censusValues: Record<string, number> = {};
      for (const [source, data] of group.countsBySource) {
        censusValues[source] = data.count;
      }
      
      const confidence: CensusConfidence = {
        asset_id: group.key.asset_id,
        grading_company: group.key.grading_company,
        grade: group.key.grade,
        confidence_score: score,
        supporting_sources: supporting,
        conflicting_sources: conflicting,
        census_values: censusValues,
        has_anomaly_context: group.hasAnomalyContext,
        computed_at: computedAt,
      };
      confidenceRecords.push(confidence);
      
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e);
      log('ERROR', 'Failed to reconcile census group', {
        asset_id: group.key.asset_id,
        grading_company: group.key.grading_company,
        error: message,
      });
    }
  }
  
  return { censusRecords, confidenceRecords };
}

// ============================================================================
// DATABASE OPERATIONS
// ============================================================================

interface CensusConfig {
  supabaseUrl: string;
  supabaseServiceKey: string;
  batchSize?: number;
}

async function fetchCensusObservations(
  supabase: SupabaseClient,
  limit: number = 5000
): Promise<ValidatedCensusObservation[]> {
  const { data, error } = await supabase
    .from('validated_pricing_facts')
    .select('source_observation_id, source, asset_identifier, observation_type, grade, grading_company, scraped_at, metadata')
    .eq('observation_type', 'census')
    .order('scraped_at', { ascending: false })
    .limit(limit);
  
  if (error) {
    throw new Error(`Failed to fetch census observations: ${error.message}`);
  }
  
  return (data || []).map(d => ({
    id: d.source_observation_id,
    source: d.source,
    asset_identifier: d.asset_identifier,
    observation_type: d.observation_type,
    grade: d.grade,
    grading_company: d.grading_company,
    scraped_at: d.scraped_at,
    metadata: d.metadata || {},
  }));
}

async function fetchAssetAnomalies(
  supabase: SupabaseClient,
  assetIds: string[]
): Promise<Set<string>> {
  if (assetIds.length === 0) return new Set();
  
  try {
    const { data, error } = await supabase
      .from('pricing_anomalies')
      .select('asset_identifier')
      .in('asset_identifier', assetIds)
      .eq('resolved', false);
    
    if (error) {
      log('WARN', `Failed to fetch anomalies: ${error.message}`);
      return new Set();
    }
    
    const uniqueAssets = new Set((data || []).map(d => d.asset_identifier));
    
    log('DEBUG', 'Fetched anomaly context', {
      requestedAssets: assetIds.length,
      assetsWithAnomalies: uniqueAssets.size,
    });
    
    return uniqueAssets;
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    log('WARN', `Exception fetching anomalies: ${message}`);
    return new Set();
  }
}

async function writeCensusRecords(
  supabase: SupabaseClient,
  records: AssetCensus[]
): Promise<{ success: number; failed: number }> {
  let success = 0;
  let failed = 0;
  
  for (const record of records) {
    try {
      const { error } = await supabase
        .from('asset_census')
        .upsert({
          asset_id: record.asset_id,
          grading_company: record.grading_company,
          grade: record.grade,
          census_count: record.census_count,
          source: record.source,
          source_observation_ids: record.source_observation_ids,
          as_of_date: record.as_of_date,
          source_company_valid: record.source_company_valid,
          created_at: new Date().toISOString(),
        }, { onConflict: 'asset_id,grading_company,grade,source' });
      
      if (error) {
        log('WARN', `Failed to upsert census record: ${error.message}`, {
          asset_id: record.asset_id,
          grading_company: record.grading_company,
        });
        failed++;
      } else {
        success++;
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e);
      log('ERROR', `Exception upserting census: ${message}`, {
        asset_id: record.asset_id,
      });
      failed++;
    }
  }
  
  return { success, failed };
}

async function writeConfidenceRecords(
  supabase: SupabaseClient,
  records: CensusConfidence[]
): Promise<{ success: number; failed: number }> {
  let success = 0;
  let failed = 0;
  
  for (const record of records) {
    try {
      const { error } = await supabase
        .from('census_confidence')
        .upsert({
          asset_id: record.asset_id,
          grading_company: record.grading_company,
          grade: record.grade,
          confidence_score: record.confidence_score,
          supporting_sources: record.supporting_sources,
          conflicting_sources: record.conflicting_sources,
          census_values: record.census_values,
          has_anomaly_context: record.has_anomaly_context,
          computed_at: record.computed_at,
        }, { onConflict: 'asset_id,grading_company,grade' });
      
      if (error) {
        log('WARN', `Failed to upsert confidence record: ${error.message}`, {
          asset_id: record.asset_id,
          grading_company: record.grading_company,
        });
        failed++;
      } else {
        success++;
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e);
      log('ERROR', `Exception upserting confidence: ${message}`, {
        asset_id: record.asset_id,
      });
      failed++;
    }
  }
  
  return { success, failed };
}

// ============================================================================
// MAIN RUN FUNCTION
// ============================================================================

export async function run(config?: Partial<CensusConfig>): Promise<{
  observationsProcessed: number;
  censusRecordsWritten: number;
  censusRecordsFailed: number;
  confidenceRecordsWritten: number;
  confidenceRecordsFailed: number;
  groupsProcessed: number;
  assetsWithAnomalies: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let observationsProcessed = 0;
  let censusRecordsWritten = 0;
  let censusRecordsFailed = 0;
  let confidenceRecordsWritten = 0;
  let confidenceRecordsFailed = 0;
  let groupsProcessed = 0;
  let assetsWithAnomalies = 0;
  
  try {
    enforceContract();
    log('INFO', 'Contract validated successfully', {
      reads_allowed: CENSUS_PERMISSIONS.reads_allowed,
      writes_allowed: CENSUS_PERMISSIONS.writes_allowed,
      writes_forbidden: CENSUS_PERMISSIONS.writes_forbidden,
    });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    log('ERROR', 'Contract enforcement failed', { error: message });
    throw e;
  }
  
  const supabaseUrl = config?.supabaseUrl || process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const supabaseServiceKey = config?.supabaseServiceKey || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const batchSize = config?.batchSize || 5000;
  
  if (!supabaseUrl || !supabaseServiceKey) {
    log('ERROR', 'Supabase credentials not configured');
    errors.push('Supabase credentials not configured');
    return {
      observationsProcessed,
      censusRecordsWritten,
      censusRecordsFailed,
      confidenceRecordsWritten,
      confidenceRecordsFailed,
      groupsProcessed,
      assetsWithAnomalies,
      errors,
    };
  }
  
  const supabase = createClient(supabaseUrl, supabaseServiceKey);
  
  log('INFO', 'Hammer Census daemon started', { batchSize });
  
  try {
    const observations = await fetchCensusObservations(supabase, batchSize);
    observationsProcessed = observations.length;
    
    if (observations.length === 0) {
      log('INFO', 'No census observations found');
      return {
        observationsProcessed,
        censusRecordsWritten,
        censusRecordsFailed,
        confidenceRecordsWritten,
        confidenceRecordsFailed,
        groupsProcessed,
        assetsWithAnomalies,
        errors,
      };
    }
    
    log('INFO', `Fetched ${observations.length} census observations`);
    
    const uniqueAssetIds = [...new Set(observations.map(o => o.asset_identifier))];
    const assetAnomalies = await fetchAssetAnomalies(supabase, uniqueAssetIds);
    assetsWithAnomalies = assetAnomalies.size;
    
    log('INFO', `Found ${assetsWithAnomalies} assets with unresolved anomalies`);
    
    const groups = groupCensusObservations(observations, assetAnomalies);
    groupsProcessed = groups.size;
    
    log('INFO', `Grouped into ${groups.size} asset/grade/company combinations`);
    
    const { censusRecords, confidenceRecords } = reconcileCensusData(groups);
    
    log('INFO', 'Reconciliation complete', {
      censusRecords: censusRecords.length,
      confidenceRecords: confidenceRecords.length,
    });
    
    if (censusRecords.length > 0) {
      const censusResult = await writeCensusRecords(supabase, censusRecords);
      censusRecordsWritten = censusResult.success;
      censusRecordsFailed = censusResult.failed;
    }
    
    if (confidenceRecords.length > 0) {
      const confResult = await writeConfidenceRecords(supabase, confidenceRecords);
      confidenceRecordsWritten = confResult.success;
      confidenceRecordsFailed = confResult.failed;
    }
    
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    log('ERROR', `Census run failed: ${message}`, { error: message });
    errors.push(message);
  }
  
  log('INFO', 'Hammer Census daemon completed', {
    observationsProcessed,
    censusRecordsWritten,
    censusRecordsFailed,
    confidenceRecordsWritten,
    confidenceRecordsFailed,
    groupsProcessed,
    assetsWithAnomalies,
    errorCount: errors.length,
  });
  
  return {
    observationsProcessed,
    censusRecordsWritten,
    censusRecordsFailed,
    confidenceRecordsWritten,
    confidenceRecordsFailed,
    groupsProcessed,
    assetsWithAnomalies,
    errors,
  };
}

export default { run };
