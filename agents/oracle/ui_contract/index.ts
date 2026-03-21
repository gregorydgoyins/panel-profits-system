/**
 * ============================================================================
 * ORACLE UI CONTRACT DAEMON
 * Phase 5 - Release 2 (FINAL SYSTEM COMPONENT)
 * ============================================================================
 * 
 * MANDATE (STRICT):
 * - Role: UI visibility & framing ONLY
 * - Authority: NONE
 * - This daemon MUST NOT modify prices, confidence, or anomalies
 * 
 * ============================================================================
 * FRAMING, NOT FILTERING:
 * ============================================================================
 * 
 * This daemon does NOT:
 * - Suppress prices
 * - Hide anomalies
 * - Modify confidence values
 * - Change any source data
 * 
 * This daemon MAY:
 * - Mask (show partial data based on tier)
 * - Gate (require higher tier for full access)
 * - Annotate (add context for presentation)
 * - Warn (attach warning flags for display)
 * 
 * ============================================================================
 * TIER-BASED VISIBILITY:
 * ============================================================================
 * 
 * FREE (Tier 0):
 *   - Rounded prices (no decimals)
 *   - Confidence badge only (not numeric)
 *   - Warning badges instead of raw alerts
 *   - Hidden lineage
 *   - Masked low-confidence prices (shows "UNCERTAIN")
 * 
 * T1 (Basic Subscriber):
 *   - Prices rounded to 2 decimals
 *   - Confidence as percentage
 *   - Summary alert flags
 *   - Partial lineage (source only)
 *   - Low-confidence prices shown with warning
 * 
 * T3 (Pro Subscriber):
 *   - Full decimal prices
 *   - Full confidence with reason
 *   - Alert details visible
 *   - Full lineage
 *   - Low-confidence prices fully visible
 * 
 * T5 (Institutional):
 *   - Raw prices (no formatting)
 *   - Full confidence + anomaly history
 *   - Complete alert metadata
 *   - Full lineage with observation IDs
 *   - All data fully visible
 * 
 * ============================================================================
 * UI CONTRACT STRUCTURE (ui_price_contracts):
 * ============================================================================
 * 
 * - asset_id: Asset identifier
 * - visible_price: Price formatted for tier
 * - visible_confidence: Confidence formatted for tier
 * - confidence_badge: Badge enum (HIGH/MEDIUM/LOW/UNCERTAIN)
 * - warning_flags: Array of warning types for display
 * - lineage_visibility: What lineage level to show
 * - tier_required: Minimum tier for full data
 * - metadata: Additional presentation metadata
 * - created_at: Contract creation timestamp
 * 
 * ============================================================================
 * INPUTS/OUTPUTS (STRICT):
 * ============================================================================
 * READS: asset_current_prices, oracle_alerts, census_confidence
 * WRITES: ui_price_contracts (ONLY THIS)
 * 
 * ============================================================================
 * DETERMINISM GUARANTEE:
 * ============================================================================
 * - Same inputs + same tier = same output
 * - No randomness
 * - No time-based logic in formatting
 * - All formatting is pure function of input data
 * - Staleness derived from synthesized_at age relative to reference timestamp
 *   (reference timestamp passed as input, not generated internally)
 * 
 * ============================================================================
 * FAILURE ISOLATION:
 * ============================================================================
 * - Per-asset failure does not halt execution
 * - Errors logged to logs/oracle/ui_contract.log
 * - failure_mode: log_and_continue
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';
import agentContract from '../../../contracts/agent_contract.json' with { type: 'json' };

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

const UI_CONTRACT_PERMISSIONS = {
  network_access: false,
  reads_allowed: ['asset_current_prices', 'oracle_alerts', 'census_confidence'],
  writes_allowed: ['ui_price_contracts'],
  writes_forbidden: ['asset_current_prices', 'oracle_alerts', 'pricing_observations', 'validated_pricing_facts', 'price_history'],
} as const;

function enforceContract(): void {
  if (UI_CONTRACT_PERMISSIONS.network_access) {
    throw new Error('CONTRACT VIOLATION: UI Contract daemon must not have network_access');
  }
  
  const writesAllowed = UI_CONTRACT_PERMISSIONS.writes_allowed as readonly string[];
  if (!writesAllowed.includes('ui_price_contracts')) {
    throw new Error('CONTRACT VIOLATION: ui_price_contracts must be in writes_allowed');
  }
  
  if (writesAllowed.length !== 1) {
    throw new Error('CONTRACT VIOLATION: UI Contract daemon may ONLY write to ui_price_contracts');
  }
  
  const writesForbidden = UI_CONTRACT_PERMISSIONS.writes_forbidden as readonly string[];
  const criticalForbidden = ['asset_current_prices', 'oracle_alerts', 'pricing_observations'];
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

type SubscriptionTier = 'FREE' | 'T1' | 'T3' | 'T5';
type ConfidenceBadge = 'HIGH' | 'MEDIUM' | 'LOW' | 'UNCERTAIN';
type LineageVisibility = 'HIDDEN' | 'SOURCE_ONLY' | 'FULL' | 'FULL_WITH_IDS';
type WarningFlag = 
  | 'LOW_CONFIDENCE'
  | 'STALE_DATA'
  | 'PRICE_ANOMALY'
  | 'CENSUS_ISSUE'
  | 'GRADE_INVERSION'
  | 'MULTIPLE_ALERTS';

interface AssetCurrentPrice {
  asset_id: string;
  grade: string | null;
  grading_company: string | null;
  current_price: number;
  price_type: string | null;
  price_confidence: number;
  confidence_reason: string | null;
  contributing_sources: string[] | null;
  source_observation_ids: string[] | null;
  census_count: number | null;
  synthesized_at: string;
}

interface OracleAlert {
  id: string;
  asset_id: string;
  alert_type: string;
  severity: string;
  message: string;
  related_ids: string[] | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

interface CensusConfidenceRow {
  asset_id: string;
  grading_company: string;
  grade: string | null;
  confidence_score: number;
}

interface UIPriceContract {
  asset_id: string;
  grade: string | null;
  grading_company: string | null;
  visible_price: string;
  visible_confidence: string;
  confidence_badge: ConfidenceBadge;
  warning_flags: WarningFlag[];
  lineage_visibility: LineageVisibility;
  tier_required: SubscriptionTier;
  alert_count: number;
  has_critical_alert: boolean;
  tier: SubscriptionTier;
  metadata: TierGatedMetadata;
  created_at: string;
}

interface TierGatedMetadata {
  raw_price: number | null;
  raw_confidence: number | null;
  contributing_sources: string[] | null;
  source_observation_ids: string[] | null;
  census_count: number | null;
  alert_types: string[] | null;
  alert_summary: string | null;
  synthesized_at: string | null;
}

interface TierFormatRules {
  price_decimals: number;
  show_numeric_confidence: boolean;
  show_confidence_reason: boolean;
  show_alert_details: boolean;
  lineage_level: LineageVisibility;
  mask_low_confidence: boolean;
  low_confidence_threshold: number;
}

// ============================================================================
// TIER CONFIGURATION
// ============================================================================

const TIER_RULES: Record<SubscriptionTier, TierFormatRules> = {
  FREE: {
    price_decimals: 0,
    show_numeric_confidence: false,
    show_confidence_reason: false,
    show_alert_details: false,
    lineage_level: 'HIDDEN',
    mask_low_confidence: true,
    low_confidence_threshold: 0.3,
  },
  T1: {
    price_decimals: 2,
    show_numeric_confidence: true,
    show_confidence_reason: false,
    show_alert_details: false,
    lineage_level: 'SOURCE_ONLY',
    mask_low_confidence: false,
    low_confidence_threshold: 0.15,
  },
  T3: {
    price_decimals: -1, // -1 = raw, full decimals
    show_numeric_confidence: true,
    show_confidence_reason: true,
    show_alert_details: true,
    lineage_level: 'FULL',
    mask_low_confidence: false,
    low_confidence_threshold: 0.0,
  },
  T5: {
    price_decimals: -1, // -1 = raw, no formatting
    show_numeric_confidence: true,
    show_confidence_reason: true,
    show_alert_details: true,
    lineage_level: 'FULL_WITH_IDS',
    mask_low_confidence: false,
    low_confidence_threshold: 0.0,
  },
};

// ============================================================================
// LOGGING
// ============================================================================

const LOG_DIR = 'logs/oracle';
const LOG_FILE = 'ui_contract.log';

function ensureLogDirectory(): void {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

function log(level: 'INFO' | 'WARN' | 'ERROR', message: string, data?: Record<string, unknown>): void {
  const timestamp = new Date().toISOString();
  const logEntry = {
    timestamp,
    level,
    daemon: 'oracle_ui_contract',
    message,
    ...data,
  };
  
  const logPath = path.join(LOG_DIR, LOG_FILE);
  const logLine = JSON.stringify(logEntry) + '\n';
  
  try {
    fs.appendFileSync(logPath, logLine);
  } catch (err) {
    console.error(`Failed to write to log file: ${err}`);
  }
  
  if (level === 'ERROR') {
    console.error(`[${timestamp}] ${level}: ${message}`, data || '');
  }
}

// ============================================================================
// FORMATTING FUNCTIONS (PURE, DETERMINISTIC)
// ============================================================================

function formatPriceForTier(price: number, confidence: number, rules: TierFormatRules): string {
  if (rules.mask_low_confidence && confidence < rules.low_confidence_threshold) {
    return 'UNCERTAIN';
  }
  
  if (rules.price_decimals === -1) {
    return price.toString();
  }
  
  return price.toFixed(rules.price_decimals);
}

function formatConfidenceForTier(confidence: number, reason: string | null, rules: TierFormatRules): string {
  if (!rules.show_numeric_confidence) {
    return '';
  }
  
  const percentage = `${(confidence * 100).toFixed(1)}%`;
  
  if (rules.show_confidence_reason && reason) {
    return `${percentage} (${reason})`;
  }
  
  return percentage;
}

function deriveConfidenceBadge(confidence: number): ConfidenceBadge {
  if (confidence >= 0.7) return 'HIGH';
  if (confidence >= 0.4) return 'MEDIUM';
  if (confidence >= 0.15) return 'LOW';
  return 'UNCERTAIN';
}

function deriveLineageVisibility(rules: TierFormatRules): LineageVisibility {
  return rules.lineage_level;
}

function deriveWarningFlags(
  price: AssetCurrentPrice,
  alerts: OracleAlert[],
  censusConfidence: number | null,
  referenceTimestamp: Date
): WarningFlag[] {
  const flags: WarningFlag[] = [];
  
  if (price.price_confidence < 0.3) {
    flags.push('LOW_CONFIDENCE');
  }
  
  const synthesizedDate = new Date(price.synthesized_at);
  const daysDiff = (referenceTimestamp.getTime() - synthesizedDate.getTime()) / (1000 * 60 * 60 * 24);
  if (daysDiff > 30) {
    flags.push('STALE_DATA');
  }
  
  const alertTypes = new Set(alerts.map(a => a.alert_type));
  
  if (alertTypes.has('PRICE_DIVERGENCE') || alertTypes.has('LOW_CONFIDENCE_PRICE')) {
    flags.push('PRICE_ANOMALY');
  }
  
  if (alertTypes.has('CENSUS_DETERIORATION') || (censusConfidence !== null && censusConfidence < 0.5)) {
    flags.push('CENSUS_ISSUE');
  }
  
  for (const alert of alerts) {
    if (alert.alert_type === 'PRICE_DIVERGENCE' && 
        alert.metadata && 
        (alert.metadata as Record<string, unknown>).is_grade_inversion) {
      flags.push('GRADE_INVERSION');
      break;
    }
  }
  
  if (alerts.length >= 3) {
    flags.push('MULTIPLE_ALERTS');
  }
  
  return [...new Set(flags)];
}

function determineTierRequired(
  price: AssetCurrentPrice,
  alerts: OracleAlert[],
  warningFlags: WarningFlag[]
): SubscriptionTier {
  const hasCritical = alerts.some(a => a.severity === 'CRITICAL');
  if (hasCritical) {
    return 'T3';
  }
  
  if (warningFlags.includes('LOW_CONFIDENCE') || warningFlags.includes('PRICE_ANOMALY')) {
    return 'T1';
  }
  
  return 'FREE';
}

function buildTierGatedMetadata(
  price: AssetCurrentPrice,
  alerts: OracleAlert[],
  alertTypes: string[],
  tier: SubscriptionTier,
  rules: TierFormatRules
): TierGatedMetadata {
  switch (tier) {
    case 'FREE':
      return {
        raw_price: null,
        raw_confidence: null,
        contributing_sources: null,
        source_observation_ids: null,
        census_count: null,
        alert_types: null,
        alert_summary: alerts.length > 0 ? `${alerts.length} alert(s)` : null,
        synthesized_at: null,
      };
      
    case 'T1':
      return {
        raw_price: null,
        raw_confidence: null,
        contributing_sources: price.contributing_sources,
        source_observation_ids: null,
        census_count: price.census_count,
        alert_types: null,
        alert_summary: alerts.length > 0 ? `${alerts.length} alert(s): ${alertTypes.length} type(s)` : null,
        synthesized_at: price.synthesized_at,
      };
      
    case 'T3':
      return {
        raw_price: price.current_price,
        raw_confidence: price.price_confidence,
        contributing_sources: price.contributing_sources,
        source_observation_ids: null,
        census_count: price.census_count,
        alert_types: alertTypes,
        alert_summary: null,
        synthesized_at: price.synthesized_at,
      };
      
    case 'T5':
      return {
        raw_price: price.current_price,
        raw_confidence: price.price_confidence,
        contributing_sources: price.contributing_sources,
        source_observation_ids: price.source_observation_ids,
        census_count: price.census_count,
        alert_types: alertTypes,
        alert_summary: null,
        synthesized_at: price.synthesized_at,
      };
  }
}

// ============================================================================
// CONTRACT GENERATION
// ============================================================================

function generateContractForAsset(
  price: AssetCurrentPrice,
  alerts: OracleAlert[],
  censusConfidence: number | null,
  tier: SubscriptionTier,
  referenceTimestamp: Date
): UIPriceContract {
  const rules = TIER_RULES[tier];
  
  const warningFlags = deriveWarningFlags(price, alerts, censusConfidence, referenceTimestamp);
  const tierRequired = determineTierRequired(price, alerts, warningFlags);
  
  const visiblePrice = formatPriceForTier(price.current_price, price.price_confidence, rules);
  const visibleConfidence = formatConfidenceForTier(
    price.price_confidence,
    price.confidence_reason,
    rules
  );
  const confidenceBadge = deriveConfidenceBadge(price.price_confidence);
  const lineageVisibility = deriveLineageVisibility(rules);
  
  const alertTypes = [...new Set(alerts.map(a => a.alert_type))].sort();
  const hasCritical = alerts.some(a => a.severity === 'CRITICAL');
  
  const metadata = buildTierGatedMetadata(price, alerts, alertTypes, tier, rules);
  
  return {
    asset_id: price.asset_id,
    grade: price.grade,
    grading_company: price.grading_company,
    visible_price: visiblePrice,
    visible_confidence: visibleConfidence,
    confidence_badge: confidenceBadge,
    warning_flags: warningFlags,
    lineage_visibility: lineageVisibility,
    tier_required: tierRequired,
    alert_count: alerts.length,
    has_critical_alert: hasCritical,
    tier: tier,
    metadata: metadata,
    created_at: referenceTimestamp.toISOString(),
  };
}

function generateContractsForAllTiers(
  price: AssetCurrentPrice,
  alerts: OracleAlert[],
  censusConfidence: number | null,
  referenceTimestamp: Date
): UIPriceContract[] {
  const tiers: SubscriptionTier[] = ['FREE', 'T1', 'T3', 'T5'];
  
  return tiers.map(tier => 
    generateContractForAsset(price, alerts, censusConfidence, tier, referenceTimestamp)
  );
}

// ============================================================================
// DATABASE OPERATIONS
// ============================================================================

async function fetchAssetCurrentPrices(supabase: SupabaseClient): Promise<AssetCurrentPrice[]> {
  const { data, error } = await supabase
    .from('asset_current_prices')
    .select('*');
  
  if (error) {
    log('ERROR', 'Failed to fetch asset_current_prices', { error: error.message });
    throw error;
  }
  
  return (data || []) as AssetCurrentPrice[];
}

async function fetchOracleAlerts(supabase: SupabaseClient): Promise<OracleAlert[]> {
  const { data, error } = await supabase
    .from('oracle_alerts')
    .select('*');
  
  if (error) {
    log('ERROR', 'Failed to fetch oracle_alerts', { error: error.message });
    throw error;
  }
  
  return (data || []) as OracleAlert[];
}

async function fetchCensusConfidence(supabase: SupabaseClient): Promise<CensusConfidenceRow[]> {
  const { data, error } = await supabase
    .from('census_confidence')
    .select('*');
  
  if (error) {
    log('ERROR', 'Failed to fetch census_confidence', { error: error.message });
    throw error;
  }
  
  return (data || []) as CensusConfidenceRow[];
}

async function writeUIContracts(
  supabase: SupabaseClient,
  contracts: UIPriceContract[]
): Promise<{ inserted: number; errors: number }> {
  if (contracts.length === 0) {
    return { inserted: 0, errors: 0 };
  }
  
  const BATCH_SIZE = 100;
  let inserted = 0;
  let errors = 0;
  
  for (let i = 0; i < contracts.length; i += BATCH_SIZE) {
    const batch = contracts.slice(i, i + BATCH_SIZE);
    
    const { error } = await supabase
      .from('ui_price_contracts')
      .upsert(batch, { 
        onConflict: 'asset_id,grade,grading_company,tier',
        ignoreDuplicates: false 
      });
    
    if (error) {
      log('ERROR', 'Failed to upsert UI contracts batch', { 
        error: error.message,
        batch_start: i,
        batch_size: batch.length 
      });
      errors += batch.length;
    } else {
      inserted += batch.length;
    }
  }
  
  return { inserted, errors };
}

// ============================================================================
// MAIN EXECUTION
// ============================================================================

export async function run(): Promise<void> {
  ensureLogDirectory();
  log('INFO', 'Oracle UI Contract daemon starting');
  
  enforceContract();
  log('INFO', 'Contract enforcement passed');
  
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  
  if (!supabaseUrl || !supabaseKey) {
    log('ERROR', 'Missing Supabase credentials');
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }
  
  const supabase = createClient(supabaseUrl, supabaseKey);
  
  const referenceTimestamp = new Date();
  
  log('INFO', 'Fetching input data');
  const [prices, alerts, censusRows] = await Promise.all([
    fetchAssetCurrentPrices(supabase),
    fetchOracleAlerts(supabase),
    fetchCensusConfidence(supabase),
  ]);
  
  log('INFO', 'Input data fetched', {
    prices_count: prices.length,
    alerts_count: alerts.length,
    census_rows_count: censusRows.length,
  });
  
  if (prices.length === 0) {
    log('WARN', 'No prices to process');
    return;
  }
  
  const alertsByAsset = new Map<string, OracleAlert[]>();
  for (const alert of alerts) {
    const key = alert.asset_id;
    if (!alertsByAsset.has(key)) {
      alertsByAsset.set(key, []);
    }
    alertsByAsset.get(key)!.push(alert);
  }
  
  const censusConfidenceMap = new Map<string, number>();
  for (const row of censusRows) {
    const key = `${row.asset_id}|${row.grading_company}|${row.grade || 'null'}`;
    censusConfidenceMap.set(key, row.confidence_score);
  }
  
  const allContracts: UIPriceContract[] = [];
  let processedCount = 0;
  let errorCount = 0;
  
  for (const price of prices) {
    try {
      const assetAlerts = alertsByAsset.get(price.asset_id) || [];
      const censusKey = `${price.asset_id}|${price.grading_company || 'null'}|${price.grade || 'null'}`;
      const censusConfidence = censusConfidenceMap.get(censusKey) ?? null;
      
      const contracts = generateContractsForAllTiers(
        price,
        assetAlerts,
        censusConfidence,
        referenceTimestamp
      );
      
      allContracts.push(...contracts);
      processedCount++;
      
    } catch (err) {
      errorCount++;
      log('ERROR', 'Failed to generate contract for asset', {
        asset_id: price.asset_id,
        grade: price.grade,
        grading_company: price.grading_company,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
  
  log('INFO', 'Contract generation complete', {
    prices_processed: processedCount,
    contracts_generated: allContracts.length,
    errors: errorCount,
  });
  
  const { inserted, errors } = await writeUIContracts(supabase, allContracts);
  
  log('INFO', 'Oracle UI Contract daemon complete', {
    contracts_written: inserted,
    write_errors: errors,
    total_prices: prices.length,
    total_alerts: alerts.length,
  });
}

export const uiContract = {
  reads_allowed: [
    'asset_current_prices',
    'oracle_alerts',
    'census_confidence',
  ],
  writes_allowed: ['ui_price_contracts'],
  writes_forbidden: [
    'asset_current_prices',
    'oracle_alerts',
    'pricing_observations',
    'validated_pricing_facts',
    'price_history',
  ],
  freshness_guarantee: 'best_effort',
  source_of_truth: 'supabase',
  tiers: ['FREE', 'T1', 'T3', 'T5'],
  tier_rules: TIER_RULES,
};

export default { run, uiContract };
