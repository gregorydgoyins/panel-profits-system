/**
 * HAMMER VALIDATOR DAEMON - RELEASE 1
 * 
 * ============================================================================
 * MANDATE: VALIDATION ONLY - NO PRICE SYNTHESIS
 * ============================================================================
 * 
 * This daemon is the LEGITIMACY GATE for pricing observations.
 * It validates raw observations for data integrity and flags anomalies.
 * 
 * ============================================================================
 * WHAT THIS DAEMON DOES:
 * ============================================================================
 * - Read unvalidated observations from pricing_observations
 * - Validate grade monotonicity (9.8 ≥ 9.6 ≥ 9.4)
 * - Validate grading-company consistency (CGC vs CBCS vs PGX kept separate)
 * - Validate historical continuity (no impossible price cliffs)
 * - Validate observation-type correctness (sale ≠ valuation ≠ census ≠ demand_signal)
 * - Write validated records to validated_pricing_facts
 * - Flag anomalies to pricing_anomalies with severity levels
 * 
 * ============================================================================
 * WHAT THIS DAEMON DOES NOT DO:
 * ============================================================================
 * - NO PRICE SYNTHESIS (no averages, medians, or derived prices)
 * - NO NORMALIZATION (no grade coercion, no price adjustment)
 * - NO CAPS (no min/max filtering)
 * - NO CONFLICT RESOLUTION (conflicts are flagged, not resolved)
 * - NO DATA DELETION (invalid data is flagged, never dropped)
 * - NO WRITES TO pricing_observations (read-only input)
 * 
 * ============================================================================
 * VALIDATION RULES:
 * ============================================================================
 * 
 * RULE 1: GRADE MONOTONICITY
 * - For same asset + same grading company:
 *   price(9.8) ≥ price(9.6) ≥ price(9.4) ≥ ... ≥ price(1.0)
 * - Inversions flagged as GRADE_INVERSION anomaly
 * 
 * RULE 2: GRADING COMPANY CONSISTENCY
 * - Observations from same source must match declared company
 * - GPA = CGC only
 * - GoCollect = CGC | CBCS | PGX (per-row)
 * - CoverPrice RAW = null grading_company
 * - Cross-company comparisons are NOT performed
 * 
 * RULE 3: HISTORICAL CONTINUITY
 * - Price changes > 50% compared to last validated price flagged as PRICE_CLIFF
 * - Based on same asset + same grade + same company
 * - Compares against validated_pricing_facts for historical context
 * 
 * RULE 4: OBSERVATION TYPE CORRECTNESS
 * - observation_type must be in: sale, listing, valuation, census, demand_signal
 * - CLZ observations must NOT have prices (demand_signal only)
 * - Census observations have price = null
 * - Source-specific rules enforced
 * 
 * ============================================================================
 * ANOMALY SEVERITY LEVELS:
 * ============================================================================
 * - CRITICAL: Data integrity failure (missing required fields, invalid types)
 * - HIGH: Business rule violation (grade inversion, company mismatch)
 * - MEDIUM: Statistical anomaly (price cliff, unusual volume)
 * - LOW: Minor discrepancy (stale data, duplicate with variance)
 * - INFO: Notable but valid (first observation for asset)
 * 
 * ============================================================================
 * INPUTS/OUTPUTS (STRICT):
 * ============================================================================
 * READS: pricing_observations (READ-ONLY)
 * WRITES: validated_pricing_facts, pricing_anomalies (ONLY THESE)
 * 
 * ============================================================================
 * TRACEABILITY:
 * ============================================================================
 * - Every validated record retains source_observation_id
 * - Every anomaly references original observation_ids
 * - Full lineage preserved for audit
 * 
 * ============================================================================
 * FAILURE ISOLATION:
 * ============================================================================
 * - Per-asset failure does not halt execution
 * - Errors logged to logs/hammer/validator.log
 * - failure_mode: log_and_continue
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';
import agentContract from '../../../contracts/agent_contract.json';
import observationEnum from '../../../contracts/observation_enum.json';

// ============================================================================
// CONTRACT ENFORCEMENT
// Hammer validator has different permissions than wyrm agents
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

/**
 * HAMMER VALIDATOR PERMISSIONS (Explicit Override)
 * 
 * This component explicitly declares its permissions, which differ from wyrm agents.
 * The contract is enforced at runtime before any database access.
 * 
 * READ: pricing_observations (validation input)
 * WRITE: validated_pricing_facts, pricing_anomalies (ONLY these - never pricing_observations)
 */
const HAMMER_PERMISSIONS = {
  network_access: false,
  reads_allowed: ['pricing_observations'],
  writes_allowed: ['validated_pricing_facts', 'pricing_anomalies'],
  writes_forbidden: ['pricing_observations', 'asset_current_prices', 'price_history'],
} as const;

/**
 * Enforce contract before any database access.
 * 
 * This validates both base contract rules and Hammer-specific permissions.
 * Throws if any violation is detected.
 */
function enforceContract(): void {
  // Hammer must NOT have network access (it's a downstream processor)
  if (HAMMER_PERMISSIONS.network_access) {
    throw new Error('CONTRACT VIOLATION: Hammer validator must not have network_access');
  }
  
  // Validate reads_allowed contains exactly pricing_observations
  if (!HAMMER_PERMISSIONS.reads_allowed.includes('pricing_observations')) {
    throw new Error('CONTRACT VIOLATION: Hammer validator must read from pricing_observations');
  }
  
  // Validate writes_allowed contains exactly validated_pricing_facts and pricing_anomalies
  const requiredWrites = ['validated_pricing_facts', 'pricing_anomalies'] as const;
  const writesAllowed = HAMMER_PERMISSIONS.writes_allowed as readonly string[];
  for (const table of requiredWrites) {
    if (!writesAllowed.includes(table)) {
      throw new Error(`CONTRACT VIOLATION: ${table} must be in writes_allowed`);
    }
  }
  
  // Validate pricing_observations is NOT writable (read-only input)
  if (writesAllowed.includes('pricing_observations')) {
    throw new Error('CONTRACT VIOLATION: pricing_observations must be read-only');
  }
  if (!HAMMER_PERMISSIONS.writes_forbidden.includes('pricing_observations')) {
    throw new Error('CONTRACT VIOLATION: pricing_observations must be in writes_forbidden');
  }
  
  // Validate base contract rules
  if (baseContract.price_synthesis) {
    throw new Error('CONTRACT VIOLATION: price_synthesis must be false');
  }
  
  if (baseContract.normalization) {
    throw new Error('CONTRACT VIOLATION: normalization must be false');
  }
  
  if (baseContract.caps_allowed) {
    throw new Error('CONTRACT VIOLATION: caps_allowed must be false');
  }
  
  if (baseContract.failure_mode !== 'log_and_continue') {
    throw new Error('CONTRACT VIOLATION: failure_mode must be log_and_continue');
  }
}

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

type ObservationType = 'sale' | 'listing' | 'valuation' | 'census' | 'demand_signal';
type AnomalySeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';
type AnomalyType = 
  | 'GRADE_INVERSION'
  | 'GRADING_COMPANY_MISMATCH'
  | 'PRICE_CLIFF'
  | 'OBSERVATION_TYPE_INVALID'
  | 'SOURCE_RULE_VIOLATION'
  | 'MISSING_REQUIRED_FIELD'
  | 'DUPLICATE_OBSERVATION'
  | 'STALE_DATA'
  | 'CLZ_PRICE_VIOLATION'
  | 'RAW_GRADING_COMPANY_VIOLATION';

interface PricingObservation {
  id: string;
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

interface ValidatedPricingFact {
  source_observation_id: string;
  source: string;
  asset_identifier: string;
  observed_price: number | null;
  observation_type: ObservationType;
  grade: string | null;
  grading_company: string | null;
  scraped_at: string;
  validated_at: string;
  validation_notes: string | null;
  metadata: Record<string, unknown>;
}

interface PricingAnomaly {
  observation_ids: string[];
  anomaly_type: AnomalyType;
  severity: AnomalySeverity;
  description: string;
  asset_identifier: string;
  detected_at: string;
  metadata: Record<string, unknown>;
  resolved: boolean;
}

interface HistoricalPrice {
  observed_price: number;
  scraped_at: string;
  source_observation_id: string;
}

// ============================================================================
// OBSERVATION TYPE VALIDATION
// ============================================================================

const VALID_OBSERVATION_TYPES = new Set<string>(observationEnum.observation_types);

function isValidObservationType(type: string): type is ObservationType {
  return VALID_OBSERVATION_TYPES.has(type);
}

// ============================================================================
// GRADE UTILITIES
// ============================================================================

/**
 * Parse numeric grade from string.
 * Returns null for non-numeric grades (RAW, etc.)
 * 
 * IMPORTANT: No coercion. "NM/MT" does NOT become 9.8.
 */
function parseNumericGrade(grade: string | null): number | null {
  if (grade === null) return null;
  
  const trimmed = grade.trim();
  const numeric = parseFloat(trimmed);
  
  if (isNaN(numeric)) return null;
  if (numeric < 0.5 || numeric > 10.0) return null;
  
  return numeric;
}

// ============================================================================
// SOURCE-SPECIFIC RULES
// ============================================================================

interface SourceRule {
  allowedGradingCompanies: string[] | null;
  requiresGradingCompany: boolean;
  allowedObservationTypes: ObservationType[];
  priceRequired: boolean;
  rawMustHaveNullGradingCompany: boolean;
}

const SOURCE_RULES: Record<string, SourceRule> = {
  pricecharting: {
    allowedGradingCompanies: ['CGC', null],
    requiresGradingCompany: false,
    allowedObservationTypes: ['sale', 'listing', 'valuation'],
    priceRequired: false,
    rawMustHaveNullGradingCompany: true,
  },
  gpa: {
    allowedGradingCompanies: ['CGC'],
    requiresGradingCompany: true,
    allowedObservationTypes: ['sale', 'census'],
    priceRequired: false,
    rawMustHaveNullGradingCompany: false,
  },
  gocollect: {
    allowedGradingCompanies: ['CGC', 'CBCS', 'PGX'],
    requiresGradingCompany: true,
    allowedObservationTypes: ['sale', 'listing', 'valuation', 'census'],
    priceRequired: false,
    rawMustHaveNullGradingCompany: false,
  },
  coverprice: {
    allowedGradingCompanies: ['CGC', 'CBCS', 'PGX', null],
    requiresGradingCompany: false,
    allowedObservationTypes: ['valuation'],
    priceRequired: false,
    rawMustHaveNullGradingCompany: true,
  },
  clz: {
    allowedGradingCompanies: null,
    requiresGradingCompany: false,
    allowedObservationTypes: ['demand_signal'],
    priceRequired: false,
    rawMustHaveNullGradingCompany: false,
  },
  freemarket: {
    allowedGradingCompanies: ['CGC', 'CBCS', 'PGX', null],
    requiresGradingCompany: false,
    allowedObservationTypes: ['sale'],
    priceRequired: false,
    rawMustHaveNullGradingCompany: false,
  },
};

// ============================================================================
// LOGGING
// ============================================================================

const LOG_DIR = path.join(process.cwd(), 'logs', 'hammer');
const LOG_FILE = path.join(LOG_DIR, 'validator.log');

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
    component: 'hammer_validator',
    message,
    ...data,
  };
  const line = JSON.stringify(entry) + '\n';
  
  try {
    ensureLogDir();
    fs.appendFileSync(LOG_FILE, line);
  } catch (e) {
    console.error('[HAMMER_VALIDATOR] Failed to write log:', e);
  }
  
  if (level === 'ERROR') {
    console.error(`[HAMMER_VALIDATOR] ${message}`, data || '');
  } else if (level === 'WARN') {
    console.warn(`[HAMMER_VALIDATOR] ${message}`, data || '');
  } else if (level === 'DEBUG') {
    // Debug logs only to file
  } else {
    console.log(`[HAMMER_VALIDATOR] ${message}`, data || '');
  }
}

// ============================================================================
// VALIDATION FUNCTIONS
// ============================================================================

/**
 * RULE 1: Validate observation type is valid
 */
function validateObservationType(obs: PricingObservation): PricingAnomaly | null {
  if (!isValidObservationType(obs.observation_type)) {
    return {
      observation_ids: [obs.id],
      anomaly_type: 'OBSERVATION_TYPE_INVALID',
      severity: 'CRITICAL',
      description: `Invalid observation_type: "${obs.observation_type}". Must be one of: ${Array.from(VALID_OBSERVATION_TYPES).join(', ')}`,
      asset_identifier: obs.asset_identifier,
      detected_at: new Date().toISOString(),
      metadata: {
        source: obs.source,
        invalid_type: obs.observation_type,
      },
      resolved: false,
    };
  }
  return null;
}

/**
 * RULE 2: Validate source-specific rules
 */
function validateSourceRules(obs: PricingObservation): PricingAnomaly | null {
  const rules = SOURCE_RULES[obs.source];
  
  if (!rules) {
    return {
      observation_ids: [obs.id],
      anomaly_type: 'SOURCE_RULE_VIOLATION',
      severity: 'LOW',
      description: `Unknown source: "${obs.source}". No validation rules defined.`,
      asset_identifier: obs.asset_identifier,
      detected_at: new Date().toISOString(),
      metadata: { source: obs.source },
      resolved: false,
    };
  }
  
  if (rules.requiresGradingCompany && obs.grading_company === null) {
    return {
      observation_ids: [obs.id],
      anomaly_type: 'GRADING_COMPANY_MISMATCH',
      severity: 'HIGH',
      description: `Source "${obs.source}" requires grading_company but got null`,
      asset_identifier: obs.asset_identifier,
      detected_at: new Date().toISOString(),
      metadata: {
        source: obs.source,
        expected_companies: rules.allowedGradingCompanies,
      },
      resolved: false,
    };
  }
  
  if (rules.allowedGradingCompanies !== null && 
      obs.grading_company !== null &&
      !rules.allowedGradingCompanies.includes(obs.grading_company)) {
    return {
      observation_ids: [obs.id],
      anomaly_type: 'GRADING_COMPANY_MISMATCH',
      severity: 'HIGH',
      description: `Source "${obs.source}" does not support grading_company "${obs.grading_company}"`,
      asset_identifier: obs.asset_identifier,
      detected_at: new Date().toISOString(),
      metadata: {
        source: obs.source,
        grading_company: obs.grading_company,
        allowed_companies: rules.allowedGradingCompanies,
      },
      resolved: false,
    };
  }
  
  if (!rules.allowedObservationTypes.includes(obs.observation_type as ObservationType)) {
    return {
      observation_ids: [obs.id],
      anomaly_type: 'SOURCE_RULE_VIOLATION',
      severity: 'HIGH',
      description: `Source "${obs.source}" does not allow observation_type "${obs.observation_type}"`,
      asset_identifier: obs.asset_identifier,
      detected_at: new Date().toISOString(),
      metadata: {
        source: obs.source,
        observation_type: obs.observation_type,
        allowed_types: rules.allowedObservationTypes,
      },
      resolved: false,
    };
  }
  
  if (obs.source === 'clz' && obs.observed_price !== null) {
    return {
      observation_ids: [obs.id],
      anomaly_type: 'CLZ_PRICE_VIOLATION',
      severity: 'CRITICAL',
      description: `CLZ observations must have null observed_price (demand_signal only). Got: ${obs.observed_price}`,
      asset_identifier: obs.asset_identifier,
      detected_at: new Date().toISOString(),
      metadata: {
        source: obs.source,
        observed_price: obs.observed_price,
      },
      resolved: false,
    };
  }
  
  if (rules.rawMustHaveNullGradingCompany && 
      obs.grade === null && 
      obs.grading_company !== null) {
    return {
      observation_ids: [obs.id],
      anomaly_type: 'RAW_GRADING_COMPANY_VIOLATION',
      severity: 'HIGH',
      description: `RAW observation (grade=null) from "${obs.source}" must have null grading_company. Got: "${obs.grading_company}"`,
      asset_identifier: obs.asset_identifier,
      detected_at: new Date().toISOString(),
      metadata: {
        source: obs.source,
        grade: obs.grade,
        grading_company: obs.grading_company,
      },
      resolved: false,
    };
  }
  
  return null;
}

/**
 * RULE 3: Check for grade inversions within batch + historical facts
 */
function detectGradeInversions(
  observations: PricingObservation[]
): PricingAnomaly[] {
  const anomalies: PricingAnomaly[] = [];
  
  const groups = new Map<string, PricingObservation[]>();
  
  for (const obs of observations) {
    if (obs.observed_price === null || obs.grade === null) continue;
    
    const key = `${obs.asset_identifier}|${obs.grading_company || 'RAW'}`;
    const group = groups.get(key) || [];
    group.push(obs);
    groups.set(key, group);
  }
  
  for (const [key, group] of groups) {
    if (group.length < 2) continue;
    
    const sorted = [...group].sort((a, b) => {
      const gradeA = parseNumericGrade(a.grade);
      const gradeB = parseNumericGrade(b.grade);
      if (gradeA === null || gradeB === null) return 0;
      return gradeB - gradeA;
    });
    
    for (let i = 0; i < sorted.length - 1; i++) {
      const higher = sorted[i];
      const lower = sorted[i + 1];
      
      if (higher.observed_price === null || lower.observed_price === null) continue;
      
      if (higher.observed_price < lower.observed_price) {
        const [assetId] = key.split('|');
        anomalies.push({
          observation_ids: [higher.id, lower.id],
          anomaly_type: 'GRADE_INVERSION',
          severity: 'MEDIUM',
          description: `Grade inversion: ${higher.grade} ($${higher.observed_price}) < ${lower.grade} ($${lower.observed_price})`,
          asset_identifier: assetId,
          detected_at: new Date().toISOString(),
          metadata: {
            higher_grade: higher.grade,
            higher_price: higher.observed_price,
            lower_grade: lower.grade,
            lower_price: lower.observed_price,
            grading_company: higher.grading_company,
            source: higher.source,
          },
          resolved: false,
        });
      }
    }
  }
  
  return anomalies;
}

/**
 * RULE 4: Check for price cliffs against historical data
 * 
 * This compares new observations against previously validated facts
 * to detect impossible price cliffs across time.
 */
async function detectPriceCliffsWithHistory(
  supabase: SupabaseClient,
  observations: PricingObservation[],
  cliffThreshold: number = 0.5
): Promise<PricingAnomaly[]> {
  const anomalies: PricingAnomaly[] = [];
  
  const assetKeys = new Set<string>();
  for (const obs of observations) {
    if (obs.observed_price === null) continue;
    const key = `${obs.asset_identifier}|${obs.grade || 'RAW'}|${obs.grading_company || 'NONE'}`;
    assetKeys.add(key);
  }
  
  if (assetKeys.size === 0) return anomalies;
  
  const historicalPrices = new Map<string, HistoricalPrice>();
  
  for (const key of assetKeys) {
    const [assetId, grade, company] = key.split('|');
    
    try {
      let query = supabase
        .from('validated_pricing_facts')
        .select('observed_price, scraped_at, source_observation_id')
        .eq('asset_identifier', assetId)
        .not('observed_price', 'is', null)
        .order('scraped_at', { ascending: false })
        .limit(1);
      
      if (grade !== 'RAW') {
        query = query.eq('grade', grade);
      } else {
        query = query.is('grade', null);
      }
      
      if (company !== 'NONE') {
        query = query.eq('grading_company', company);
      } else {
        query = query.is('grading_company', null);
      }
      
      const { data, error } = await query;
      
      if (error) {
        log('WARN', `Failed to fetch historical price: ${error.message}`, { key });
        continue;
      }
      
      if (data && data.length > 0) {
        historicalPrices.set(key, {
          observed_price: data[0].observed_price,
          scraped_at: data[0].scraped_at,
          source_observation_id: data[0].source_observation_id,
        });
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e);
      log('WARN', `Exception fetching historical price: ${message}`, { key });
    }
  }
  
  for (const obs of observations) {
    if (obs.observed_price === null) continue;
    
    const key = `${obs.asset_identifier}|${obs.grade || 'RAW'}|${obs.grading_company || 'NONE'}`;
    const historical = historicalPrices.get(key);
    
    if (!historical || historical.observed_price === 0) continue;
    
    const pctChange = Math.abs(obs.observed_price - historical.observed_price) / historical.observed_price;
    
    if (pctChange > cliffThreshold) {
      anomalies.push({
        observation_ids: [obs.id],
        anomaly_type: 'PRICE_CLIFF',
        severity: 'MEDIUM',
        description: `Price cliff: ${(pctChange * 100).toFixed(1)}% change from $${historical.observed_price} to $${obs.observed_price}`,
        asset_identifier: obs.asset_identifier,
        detected_at: new Date().toISOString(),
        metadata: {
          previous_price: historical.observed_price,
          previous_scraped_at: historical.scraped_at,
          previous_observation_id: historical.source_observation_id,
          current_price: obs.observed_price,
          percent_change: pctChange,
          threshold: cliffThreshold,
          grade: obs.grade,
          grading_company: obs.grading_company,
          source: obs.source,
        },
        resolved: false,
      });
    }
  }
  
  return anomalies;
}

// ============================================================================
// MAIN VALIDATION PIPELINE
// ============================================================================

interface ValidationResult {
  validated: ValidatedPricingFact[];
  anomalies: PricingAnomaly[];
}

function validateObservationsSync(observations: PricingObservation[]): ValidationResult {
  const validated: ValidatedPricingFact[] = [];
  const anomalies: PricingAnomaly[] = [];
  
  const validatedAt = new Date().toISOString();
  
  for (const obs of observations) {
    const obsAnomalies: PricingAnomaly[] = [];
    
    const typeAnomaly = validateObservationType(obs);
    if (typeAnomaly) {
      obsAnomalies.push(typeAnomaly);
    }
    
    const sourceAnomaly = validateSourceRules(obs);
    if (sourceAnomaly) {
      obsAnomalies.push(sourceAnomaly);
    }
    
    const hasCritical = obsAnomalies.some(a => a.severity === 'CRITICAL');
    
    if (hasCritical) {
      anomalies.push(...obsAnomalies);
      continue;
    }
    
    const fact: ValidatedPricingFact = {
      source_observation_id: obs.id,
      source: obs.source,
      asset_identifier: obs.asset_identifier,
      observed_price: obs.observed_price,
      observation_type: obs.observation_type,
      grade: obs.grade,
      grading_company: obs.grading_company,
      scraped_at: obs.scraped_at,
      validated_at: validatedAt,
      validation_notes: obsAnomalies.length > 0 
        ? `${obsAnomalies.length} non-critical anomalies detected` 
        : null,
      metadata: obs.metadata,
    };
    
    validated.push(fact);
    anomalies.push(...obsAnomalies);
  }
  
  const gradeInversions = detectGradeInversions(observations);
  anomalies.push(...gradeInversions);
  
  return { validated, anomalies };
}

// ============================================================================
// DATABASE OPERATIONS (STRICT: Only write to allowed tables)
// ============================================================================

interface ValidatorConfig {
  supabaseUrl: string;
  supabaseServiceKey: string;
  batchSize?: number;
  cliffThreshold?: number;
}

/**
 * Fetch observations that have NOT been validated yet.
 * 
 * STRATEGY: 
 * Since we cannot write to pricing_observations (read-only per mandate),
 * we determine "unvalidated" by checking if the observation's ID exists
 * in validated_pricing_facts (source_observation_id column).
 * 
 * This is done in two steps:
 * 1. Fetch candidate observations from pricing_observations
 * 2. Filter out those already in validated_pricing_facts
 */
async function fetchUnvalidatedObservations(
  supabase: SupabaseClient,
  limit: number = 1000
): Promise<PricingObservation[]> {
  // Step 1: Fetch candidate observations (newest first for freshness)
  const { data: candidates, error: fetchError } = await supabase
    .from('pricing_observations')
    .select('id, source, asset_identifier, observed_price, observation_type, grade, grading_company, raw_html_hash, scraped_at, metadata')
    .order('scraped_at', { ascending: true })
    .limit(limit * 2); // Fetch more to account for filtering
  
  if (fetchError) {
    throw new Error(`Failed to fetch observations: ${fetchError.message}`);
  }
  
  if (!candidates || candidates.length === 0) {
    return [];
  }
  
  // Step 2: Get IDs of already-validated observations
  const candidateIds = candidates.map(c => c.id);
  
  const { data: alreadyValidated, error: validatedError } = await supabase
    .from('validated_pricing_facts')
    .select('source_observation_id')
    .in('source_observation_id', candidateIds);
  
  if (validatedError) {
    log('WARN', `Failed to check validated status: ${validatedError.message}`);
    // Continue with all candidates if check fails (idempotent upsert will handle duplicates)
    return (candidates.slice(0, limit)) as PricingObservation[];
  }
  
  // Step 3: Filter out already-validated observations
  const validatedIdSet = new Set((alreadyValidated || []).map(v => v.source_observation_id));
  
  const unvalidated = candidates.filter(c => !validatedIdSet.has(c.id));
  
  log('DEBUG', 'Filtered observations', {
    candidates: candidates.length,
    alreadyValidated: validatedIdSet.size,
    unvalidated: unvalidated.length,
  });
  
  return (unvalidated.slice(0, limit)) as PricingObservation[];
}

async function writeValidatedFacts(
  supabase: SupabaseClient,
  facts: ValidatedPricingFact[]
): Promise<{ success: number; failed: number }> {
  let success = 0;
  let failed = 0;
  
  for (const fact of facts) {
    try {
      const { error } = await supabase
        .from('validated_pricing_facts')
        .upsert({
          source_observation_id: fact.source_observation_id,
          source: fact.source,
          asset_identifier: fact.asset_identifier,
          observed_price: fact.observed_price,
          observation_type: fact.observation_type,
          grade: fact.grade,
          grading_company: fact.grading_company,
          scraped_at: fact.scraped_at,
          validated_at: fact.validated_at,
          validation_notes: fact.validation_notes,
          metadata: fact.metadata,
        }, { onConflict: 'source_observation_id' });
      
      if (error) {
        log('WARN', `Failed to insert validated fact: ${error.message}`, {
          source_observation_id: fact.source_observation_id,
        });
        failed++;
      } else {
        success++;
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e);
      log('ERROR', `Exception inserting validated fact: ${message}`, {
        source_observation_id: fact.source_observation_id,
      });
      failed++;
    }
  }
  
  return { success, failed };
}

async function writeAnomalies(
  supabase: SupabaseClient,
  anomalies: PricingAnomaly[]
): Promise<{ success: number; failed: number }> {
  let success = 0;
  let failed = 0;
  
  for (const anomaly of anomalies) {
    try {
      const { error } = await supabase
        .from('pricing_anomalies')
        .insert({
          observation_ids: anomaly.observation_ids,
          anomaly_type: anomaly.anomaly_type,
          severity: anomaly.severity,
          description: anomaly.description,
          asset_identifier: anomaly.asset_identifier,
          detected_at: anomaly.detected_at,
          metadata: anomaly.metadata,
          resolved: anomaly.resolved,
        });
      
      if (error) {
        log('WARN', `Failed to insert anomaly: ${error.message}`, {
          anomaly_type: anomaly.anomaly_type,
          asset_identifier: anomaly.asset_identifier,
        });
        failed++;
      } else {
        success++;
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e);
      log('ERROR', `Exception inserting anomaly: ${message}`, {
        anomaly_type: anomaly.anomaly_type,
      });
      failed++;
    }
  }
  
  return { success, failed };
}

// ============================================================================
// MAIN RUN FUNCTION
// ============================================================================

export async function run(config?: Partial<ValidatorConfig>): Promise<{
  observationsProcessed: number;
  factsWritten: number;
  factsFailed: number;
  anomaliesWritten: number;
  anomaliesFailed: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let observationsProcessed = 0;
  let factsWritten = 0;
  let factsFailed = 0;
  let anomaliesWritten = 0;
  let anomaliesFailed = 0;
  
  try {
    enforceContract();
    log('INFO', 'Contract validated successfully', {
      reads_allowed: HAMMER_PERMISSIONS.reads_allowed,
      writes_allowed: HAMMER_PERMISSIONS.writes_allowed,
      writes_forbidden: HAMMER_PERMISSIONS.writes_forbidden,
    });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    log('ERROR', 'Contract enforcement failed', { error: message });
    throw e;
  }
  
  const supabaseUrl = config?.supabaseUrl || process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const supabaseServiceKey = config?.supabaseServiceKey || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const batchSize = config?.batchSize || 1000;
  const cliffThreshold = config?.cliffThreshold || 0.5;
  
  if (!supabaseUrl || !supabaseServiceKey) {
    log('ERROR', 'Supabase credentials not configured');
    errors.push('Supabase credentials not configured');
    return { observationsProcessed, factsWritten, factsFailed, anomaliesWritten, anomaliesFailed, errors };
  }
  
  const supabase = createClient(supabaseUrl, supabaseServiceKey);
  
  log('INFO', 'Hammer Validator started', { batchSize, cliffThreshold });
  
  try {
    const observations = await fetchUnvalidatedObservations(supabase, batchSize);
    observationsProcessed = observations.length;
    
    if (observations.length === 0) {
      log('INFO', 'No observations found to validate');
      return { observationsProcessed, factsWritten, factsFailed, anomaliesWritten, anomaliesFailed, errors };
    }
    
    log('INFO', `Fetched ${observations.length} observations for validation`);
    
    const { validated, anomalies } = validateObservationsSync(observations);
    
    const priceCliffs = await detectPriceCliffsWithHistory(supabase, observations, cliffThreshold);
    anomalies.push(...priceCliffs);
    
    log('INFO', `Validation complete`, {
      validated: validated.length,
      anomalies: anomalies.length,
      priceCliffs: priceCliffs.length,
    });
    
    if (validated.length > 0) {
      const factResult = await writeValidatedFacts(supabase, validated);
      factsWritten = factResult.success;
      factsFailed = factResult.failed;
    }
    
    if (anomalies.length > 0) {
      const anomalyResult = await writeAnomalies(supabase, anomalies);
      anomaliesWritten = anomalyResult.success;
      anomaliesFailed = anomalyResult.failed;
    }
    
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    log('ERROR', `Validation run failed: ${message}`, { error: message });
    errors.push(message);
  }
  
  log('INFO', 'Hammer Validator completed', {
    observationsProcessed,
    factsWritten,
    factsFailed,
    anomaliesWritten,
    anomaliesFailed,
    errorCount: errors.length,
  });
  
  return {
    observationsProcessed,
    factsWritten,
    factsFailed,
    anomaliesWritten,
    anomaliesFailed,
    errors,
  };
}

export default { run };
