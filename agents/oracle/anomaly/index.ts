/**
 * ORACLE ANOMALY DAEMON - RELEASE 1
 * 
 * ============================================================================
 * MANDATE: MONITORING & ALERTING ONLY - NO DATA MODIFICATION
 * ============================================================================
 * 
 * This daemon monitors synthesized prices and surfaces alerts.
 * It has NO AUTHORITY to modify any data.
 * 
 * ============================================================================
 * WHAT THIS DAEMON DOES:
 * ============================================================================
 * - Read synthesized prices from asset_current_prices
 * - Read existing anomalies from pricing_anomalies
 * - Read census confidence from census_confidence
 * - Detect alert conditions (patterns, degradations, divergences)
 * - Write alerts to oracle_alerts
 * 
 * ============================================================================
 * WHAT THIS DAEMON DOES NOT DO:
 * ============================================================================
 * - NO modification of asset_current_prices
 * - NO modification of pricing_anomalies
 * - NO interpretation or suggested actions
 * - NO resolution of any condition
 * 
 * ============================================================================
 * ALERT CONDITIONS (DETECTED PATTERNS):
 * ============================================================================
 * 
 * ACTIVE CONDITIONS:
 * 
 * 1. CONFIDENCE_DROP:
 *    - Price confidence decreased significantly from prior snapshot
 *    - Thresholds: drop >= 0.20 = WARN, drop >= 0.40 = CRITICAL
 *    - Requires prior snapshot in oracle_confidence_snapshots
 *    - Silent skip if no prior snapshot exists
 * 
 * 2. LOW_CONFIDENCE_PRICE:
 *    - Synthesized price has very low confidence
 *    - Thresholds: <0.3 = WARN, <0.15 = CRITICAL
 * 
 * 3. REPEATED_ANOMALIES:
 *    - Multiple HIGH/CRITICAL anomalies for same asset
 *    - Thresholds: 3+ HIGH = WARN, 2+ CRITICAL = CRITICAL
 * 
 * 4. CENSUS_DETERIORATION:
 *    - Census confidence dropped below threshold
 *    - Thresholds: <0.5 = WARN, <0.3 = CRITICAL
 * 
 * 5. PRICE_DIVERGENCE:
 *    - Price spread across grades exceeds expectations
 *    - Lower grade priced higher than higher grade = WARN
 * 
 * 6. STALE_PRICE:
 *    - Price data has not been updated recently
 *    - Thresholds: >30 days = WARN, >90 days = CRITICAL
 * 
 * ============================================================================
 * ALERT STRUCTURE (oracle_alerts):
 * ============================================================================
 * 
 * - alert_id: Unique identifier (UUID)
 * - asset_id: Asset being alerted on
 * - alert_type: Type of condition detected
 * - severity: INFO | WARN | CRITICAL
 * - message: Human-readable description of condition
 * - related_ids: IDs of related records (observation_ids, anomaly_ids)
 * - metadata: Additional context (thresholds, values)
 * - created_at: When alert was generated
 * 
 * ============================================================================
 * NO INTERPRETATION RULE:
 * ============================================================================
 * 
 * Alerts ONLY describe conditions. They do NOT:
 * - Suggest actions to take
 * - Recommend fixes
 * - Resolve or dismiss anything
 * - Make predictions
 * 
 * Example CORRECT alert:
 *   "Asset XYZ has 3 unresolved HIGH anomalies"
 * 
 * Example INCORRECT alert (DO NOT DO):
 *   "Asset XYZ should be reviewed and anomalies resolved"
 * 
 * ============================================================================
 * INPUTS/OUTPUTS (STRICT):
 * ============================================================================
 * READS: asset_current_prices, pricing_anomalies, census_confidence, oracle_confidence_snapshots
 * WRITES: oracle_alerts (ONLY THIS)
 * 
 * ============================================================================
 * FAILURE ISOLATION:
 * ============================================================================
 * - Per-asset failure does not halt execution
 * - Errors logged to logs/oracle/anomaly.log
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

const ORACLE_ANOMALY_PERMISSIONS = {
  network_access: false,
  reads_allowed: ['asset_current_prices', 'pricing_anomalies', 'census_confidence', 'oracle_confidence_snapshots'],
  writes_allowed: ['oracle_alerts'],
  writes_forbidden: ['asset_current_prices', 'pricing_anomalies', 'pricing_observations', 'validated_pricing_facts', 'price_history', 'oracle_confidence_snapshots'],
} as const;

function enforceContract(): void {
  if (ORACLE_ANOMALY_PERMISSIONS.network_access) {
    throw new Error('CONTRACT VIOLATION: Oracle Anomaly daemon must not have network_access');
  }
  
  const writesAllowed = ORACLE_ANOMALY_PERMISSIONS.writes_allowed as readonly string[];
  if (!writesAllowed.includes('oracle_alerts')) {
    throw new Error('CONTRACT VIOLATION: oracle_alerts must be in writes_allowed');
  }
  
  if (writesAllowed.length !== 1) {
    throw new Error('CONTRACT VIOLATION: Oracle Anomaly daemon may ONLY write to oracle_alerts');
  }
  
  const writesForbidden = ORACLE_ANOMALY_PERMISSIONS.writes_forbidden as readonly string[];
  const criticalForbidden = ['asset_current_prices', 'pricing_anomalies', 'pricing_observations'];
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

type AlertSeverity = 'INFO' | 'WARN' | 'CRITICAL';
type AlertType = 
  | 'CONFIDENCE_DROP'
  | 'REPEATED_ANOMALIES'
  | 'CENSUS_DETERIORATION'
  | 'PRICE_DIVERGENCE'
  | 'LOW_CONFIDENCE_PRICE'
  | 'STALE_PRICE';

interface AssetCurrentPrice {
  asset_id: string;
  grade: string | null;
  grading_company: string | null;
  current_price: number;
  price_confidence: number;
  synthesized_at: string;
}

interface PricingAnomaly {
  id: string;
  asset_identifier: string;
  anomaly_type: string;
  severity: string;
  resolved: boolean;
  created_at: string;
}

interface CensusConfidenceRow {
  asset_id: string;
  grading_company: string;
  grade: string | null;
  confidence_score: number;
}

interface ConfidenceSnapshot {
  asset_id: string;
  grade: string | null;
  grading_company: string | null;
  confidence: number;
  source_price_id: string;
  captured_at: string;
}

interface OracleAlert {
  asset_id: string;
  alert_type: AlertType;
  severity: AlertSeverity;
  message: string;
  related_ids: string[];
  metadata: Record<string, unknown>;
}

// ============================================================================
// ALERT THRESHOLDS (CONFIGURABLE)
// ============================================================================

const THRESHOLDS = {
  CONFIDENCE_DROP_WARN: 0.2,
  CONFIDENCE_DROP_CRITICAL: 0.4,
  
  LOW_CONFIDENCE_WARN: 0.3,
  LOW_CONFIDENCE_CRITICAL: 0.15,
  
  CENSUS_CONFIDENCE_WARN: 0.5,
  CENSUS_CONFIDENCE_CRITICAL: 0.3,
  
  REPEATED_HIGH_ANOMALIES_WARN: 3,
  REPEATED_CRITICAL_ANOMALIES_CRITICAL: 2,
  
  STALE_PRICE_DAYS_WARN: 30,
  STALE_PRICE_DAYS_CRITICAL: 90,
} as const;

// ============================================================================
// LOGGING
// ============================================================================

const LOG_DIR = path.join(process.cwd(), 'logs', 'oracle');
const LOG_FILE = path.join(LOG_DIR, 'anomaly.log');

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
    component: 'oracle_anomaly',
    message,
    ...data,
  };
  const line = JSON.stringify(entry) + '\n';
  
  try {
    ensureLogDir();
    fs.appendFileSync(LOG_FILE, line);
  } catch (e) {
    console.error('[ORACLE_ANOMALY] Failed to write log:', e);
  }
  
  if (level === 'ERROR') {
    console.error(`[ORACLE_ANOMALY] ${message}`, data || '');
  } else if (level === 'WARN') {
    console.warn(`[ORACLE_ANOMALY] ${message}`, data || '');
  } else if (level === 'DEBUG') {
    // Debug logs only to file
  } else {
    console.log(`[ORACLE_ANOMALY] ${message}`, data || '');
  }
}

// ============================================================================
// ALERT DETECTION FUNCTIONS
// ============================================================================

/**
 * CONFIDENCE_DROP DETECTION
 * 
 * Detects sudden confidence drops by comparing current price confidence
 * to a prior snapshot from oracle_confidence_snapshots.
 * 
 * HISTORICAL REQUIREMENT:
 * - CONFIDENCE_DROP may ONLY trigger if:
 *   a) At least one prior snapshot exists for same asset_id + grade + grading_company
 *   b) The prior snapshot predates the current price record
 * 
 * DROP LOGIC (EXPLICIT):
 * - Calculate: prior_confidence - current_confidence
 * - WARN if drop >= 0.20
 * - CRITICAL if drop >= 0.40
 * - Ignore increases (no alert)
 * 
 * NO INTERPRETATION:
 * - No rolling averages
 * - No smoothing
 * - No trend extrapolation
 * 
 * Missing snapshots = silent skip (return null)
 */
function detectConfidenceDrop(
  currentPrice: AssetCurrentPrice,
  priorSnapshot: ConfidenceSnapshot | null
): OracleAlert | null {
  if (priorSnapshot === null) {
    return null;
  }
  
  const priorDate = new Date(priorSnapshot.captured_at);
  const currentDate = new Date(currentPrice.synthesized_at);
  if (priorDate >= currentDate) {
    return null;
  }
  
  const currentConfidence = currentPrice.price_confidence;
  const priorConfidence = priorSnapshot.confidence;
  const drop = priorConfidence - currentConfidence;
  
  if (drop < 0) {
    return null;
  }
  
  if (drop >= THRESHOLDS.CONFIDENCE_DROP_CRITICAL) {
    return {
      asset_id: currentPrice.asset_id,
      alert_type: 'CONFIDENCE_DROP',
      severity: 'CRITICAL',
      message: `Confidence dropped ${(drop * 100).toFixed(1)}% from ${(priorConfidence * 100).toFixed(1)}% (${priorSnapshot.captured_at}) to ${(currentConfidence * 100).toFixed(1)}% (${currentPrice.synthesized_at})`,
      related_ids: [priorSnapshot.source_price_id],
      metadata: {
        current_confidence: currentConfidence,
        prior_confidence: priorConfidence,
        drop_amount: drop,
        threshold: THRESHOLDS.CONFIDENCE_DROP_CRITICAL,
        grade: currentPrice.grade,
        grading_company: currentPrice.grading_company,
        prior_snapshot_at: priorSnapshot.captured_at,
        current_price_at: currentPrice.synthesized_at,
      },
    };
  }
  
  if (drop >= THRESHOLDS.CONFIDENCE_DROP_WARN) {
    return {
      asset_id: currentPrice.asset_id,
      alert_type: 'CONFIDENCE_DROP',
      severity: 'WARN',
      message: `Confidence dropped ${(drop * 100).toFixed(1)}% from ${(priorConfidence * 100).toFixed(1)}% (${priorSnapshot.captured_at}) to ${(currentConfidence * 100).toFixed(1)}% (${currentPrice.synthesized_at})`,
      related_ids: [priorSnapshot.source_price_id],
      metadata: {
        current_confidence: currentConfidence,
        prior_confidence: priorConfidence,
        drop_amount: drop,
        threshold: THRESHOLDS.CONFIDENCE_DROP_WARN,
        grade: currentPrice.grade,
        grading_company: currentPrice.grading_company,
        prior_snapshot_at: priorSnapshot.captured_at,
        current_price_at: currentPrice.synthesized_at,
      },
    };
  }
  
  return null;
}

function detectLowConfidencePrice(price: AssetCurrentPrice): OracleAlert | null {
  const confidence = price.price_confidence;
  
  if (confidence < THRESHOLDS.LOW_CONFIDENCE_CRITICAL) {
    return {
      asset_id: price.asset_id,
      alert_type: 'LOW_CONFIDENCE_PRICE',
      severity: 'CRITICAL',
      message: `Price confidence is critically low at ${(confidence * 100).toFixed(1)}%`,
      related_ids: [],
      metadata: {
        current_confidence: confidence,
        threshold: THRESHOLDS.LOW_CONFIDENCE_CRITICAL,
        grade: price.grade,
        grading_company: price.grading_company,
      },
    };
  }
  
  if (confidence < THRESHOLDS.LOW_CONFIDENCE_WARN) {
    return {
      asset_id: price.asset_id,
      alert_type: 'LOW_CONFIDENCE_PRICE',
      severity: 'WARN',
      message: `Price confidence is low at ${(confidence * 100).toFixed(1)}%`,
      related_ids: [],
      metadata: {
        current_confidence: confidence,
        threshold: THRESHOLDS.LOW_CONFIDENCE_WARN,
        grade: price.grade,
        grading_company: price.grading_company,
      },
    };
  }
  
  return null;
}

function detectRepeatedAnomalies(
  assetId: string,
  anomalies: PricingAnomaly[]
): OracleAlert | null {
  const unresolvedAnomalies = anomalies.filter(a => !a.resolved);
  const criticalAnomalies = unresolvedAnomalies.filter(a => a.severity === 'CRITICAL');
  const highAnomalies = unresolvedAnomalies.filter(a => a.severity === 'HIGH');
  
  if (criticalAnomalies.length >= THRESHOLDS.REPEATED_CRITICAL_ANOMALIES_CRITICAL) {
    return {
      asset_id: assetId,
      alert_type: 'REPEATED_ANOMALIES',
      severity: 'CRITICAL',
      message: `Asset has ${criticalAnomalies.length} unresolved CRITICAL anomalies`,
      related_ids: criticalAnomalies.map(a => a.id),
      metadata: {
        critical_count: criticalAnomalies.length,
        high_count: highAnomalies.length,
        total_unresolved: unresolvedAnomalies.length,
        anomaly_types: [...new Set(criticalAnomalies.map(a => a.anomaly_type))],
      },
    };
  }
  
  if (highAnomalies.length >= THRESHOLDS.REPEATED_HIGH_ANOMALIES_WARN) {
    return {
      asset_id: assetId,
      alert_type: 'REPEATED_ANOMALIES',
      severity: 'WARN',
      message: `Asset has ${highAnomalies.length} unresolved HIGH anomalies`,
      related_ids: highAnomalies.map(a => a.id),
      metadata: {
        critical_count: criticalAnomalies.length,
        high_count: highAnomalies.length,
        total_unresolved: unresolvedAnomalies.length,
        anomaly_types: [...new Set(highAnomalies.map(a => a.anomaly_type))],
      },
    };
  }
  
  return null;
}

function detectCensusDeterioration(
  assetId: string,
  censusConfidence: CensusConfidenceRow
): OracleAlert | null {
  const score = censusConfidence.confidence_score;
  
  if (score < THRESHOLDS.CENSUS_CONFIDENCE_CRITICAL) {
    return {
      asset_id: assetId,
      alert_type: 'CENSUS_DETERIORATION',
      severity: 'CRITICAL',
      message: `Census confidence is critically low at ${(score * 100).toFixed(1)}%`,
      related_ids: [],
      metadata: {
        confidence_score: score,
        threshold: THRESHOLDS.CENSUS_CONFIDENCE_CRITICAL,
        grading_company: censusConfidence.grading_company,
        grade: censusConfidence.grade,
      },
    };
  }
  
  if (score < THRESHOLDS.CENSUS_CONFIDENCE_WARN) {
    return {
      asset_id: assetId,
      alert_type: 'CENSUS_DETERIORATION',
      severity: 'WARN',
      message: `Census confidence is low at ${(score * 100).toFixed(1)}%`,
      related_ids: [],
      metadata: {
        confidence_score: score,
        threshold: THRESHOLDS.CENSUS_CONFIDENCE_WARN,
        grading_company: censusConfidence.grading_company,
        grade: censusConfidence.grade,
      },
    };
  }
  
  return null;
}

function detectPriceDivergence(
  assetId: string,
  prices: AssetCurrentPrice[]
): OracleAlert | null {
  const gradedPrices = prices.filter(p => p.grade !== null && p.grading_company !== null);
  
  if (gradedPrices.length < 2) return null;
  
  const sorted = [...gradedPrices].sort((a, b) => {
    const gradeA = parseFloat(a.grade || '0');
    const gradeB = parseFloat(b.grade || '0');
    return gradeB - gradeA;
  });
  
  const inversions: { higher: AssetCurrentPrice; lower: AssetCurrentPrice }[] = [];
  
  for (let i = 0; i < sorted.length - 1; i++) {
    const higherGrade = sorted[i];
    const lowerGrade = sorted[i + 1];
    
    if (higherGrade.grading_company !== lowerGrade.grading_company) continue;
    
    if (lowerGrade.current_price > higherGrade.current_price * 1.1) {
      inversions.push({ higher: higherGrade, lower: lowerGrade });
    }
  }
  
  if (inversions.length > 0) {
    const firstInversion = inversions[0];
    return {
      asset_id: assetId,
      alert_type: 'PRICE_DIVERGENCE',
      severity: 'WARN',
      message: `Grade inversion detected: ${firstInversion.lower.grade} priced higher than ${firstInversion.higher.grade}`,
      related_ids: [],
      metadata: {
        inversions: inversions.map(inv => ({
          higher_grade: inv.higher.grade,
          higher_price: inv.higher.current_price,
          lower_grade: inv.lower.grade,
          lower_price: inv.lower.current_price,
          grading_company: inv.higher.grading_company,
        })),
        inversion_count: inversions.length,
      },
    };
  }
  
  return null;
}

function detectStalePrice(
  price: AssetCurrentPrice,
  referenceDate: Date
): OracleAlert | null {
  const synthesizedAt = new Date(price.synthesized_at);
  const daysSince = (referenceDate.getTime() - synthesizedAt.getTime()) / (1000 * 60 * 60 * 24);
  
  if (daysSince >= THRESHOLDS.STALE_PRICE_DAYS_CRITICAL) {
    return {
      asset_id: price.asset_id,
      alert_type: 'STALE_PRICE',
      severity: 'CRITICAL',
      message: `Price data is ${Math.floor(daysSince)} days old`,
      related_ids: [],
      metadata: {
        days_since_update: Math.floor(daysSince),
        threshold: THRESHOLDS.STALE_PRICE_DAYS_CRITICAL,
        synthesized_at: price.synthesized_at,
        grade: price.grade,
        grading_company: price.grading_company,
      },
    };
  }
  
  if (daysSince >= THRESHOLDS.STALE_PRICE_DAYS_WARN) {
    return {
      asset_id: price.asset_id,
      alert_type: 'STALE_PRICE',
      severity: 'WARN',
      message: `Price data is ${Math.floor(daysSince)} days old`,
      related_ids: [],
      metadata: {
        days_since_update: Math.floor(daysSince),
        threshold: THRESHOLDS.STALE_PRICE_DAYS_WARN,
        synthesized_at: price.synthesized_at,
        grade: price.grade,
        grading_company: price.grading_company,
      },
    };
  }
  
  return null;
}

// ============================================================================
// DATABASE OPERATIONS
// ============================================================================

interface OracleAnomalyConfig {
  supabaseUrl: string;
  supabaseServiceKey: string;
  batchSize?: number;
  referenceDate?: Date;
}

async function fetchAssetPrices(
  supabase: SupabaseClient,
  limit: number = 10000
): Promise<AssetCurrentPrice[]> {
  const { data, error } = await supabase
    .from('asset_current_prices')
    .select('asset_id, grade, grading_company, current_price, price_confidence, synthesized_at')
    .order('synthesized_at', { ascending: false })
    .limit(limit);
  
  if (error) {
    throw new Error(`Failed to fetch asset prices: ${error.message}`);
  }
  
  return (data || []).map(d => ({
    asset_id: d.asset_id,
    grade: d.grade,
    grading_company: d.grading_company,
    current_price: d.current_price,
    price_confidence: d.price_confidence,
    synthesized_at: d.synthesized_at,
  }));
}

async function fetchPricingAnomalies(
  supabase: SupabaseClient,
  assetIds: string[]
): Promise<Map<string, PricingAnomaly[]>> {
  if (assetIds.length === 0) return new Map();
  
  try {
    const { data, error } = await supabase
      .from('pricing_anomalies')
      .select('id, asset_identifier, anomaly_type, severity, resolved, created_at')
      .in('asset_identifier', assetIds);
    
    if (error) {
      log('WARN', `Failed to fetch anomalies: ${error.message}`);
      return new Map();
    }
    
    const map = new Map<string, PricingAnomaly[]>();
    for (const row of data || []) {
      const existing = map.get(row.asset_identifier) || [];
      existing.push({
        id: row.id,
        asset_identifier: row.asset_identifier,
        anomaly_type: row.anomaly_type,
        severity: row.severity,
        resolved: row.resolved,
        created_at: row.created_at,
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

async function fetchCensusConfidence(
  supabase: SupabaseClient,
  assetIds: string[]
): Promise<Map<string, CensusConfidenceRow[]>> {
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
    
    const map = new Map<string, CensusConfidenceRow[]>();
    for (const row of data || []) {
      const existing = map.get(row.asset_id) || [];
      existing.push({
        asset_id: row.asset_id,
        grading_company: row.grading_company,
        grade: row.grade,
        confidence_score: row.confidence_score,
      });
      map.set(row.asset_id, existing);
    }
    return map;
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    log('WARN', `Exception fetching census confidence: ${message}`);
    return new Map();
  }
}

/**
 * Fetch confidence snapshots from oracle_confidence_snapshots.
 * Returns a map keyed by "asset_id|grade|grading_company" for fast lookup.
 * For each key, returns the MOST RECENT snapshot (highest captured_at).
 */
async function fetchConfidenceSnapshots(
  supabase: SupabaseClient
): Promise<Map<string, ConfidenceSnapshot>> {
  try {
    const { data, error } = await supabase
      .from('oracle_confidence_snapshots')
      .select('asset_id, grade, grading_company, confidence, source_price_id, captured_at')
      .order('captured_at', { ascending: false });
    
    if (error) {
      log('WARN', `Failed to fetch confidence snapshots: ${error.message}`);
      return new Map();
    }
    
    const map = new Map<string, ConfidenceSnapshot>();
    for (const row of data || []) {
      const key = `${row.asset_id}|${row.grade ?? 'null'}|${row.grading_company ?? 'null'}`;
      if (!map.has(key)) {
        map.set(key, {
          asset_id: row.asset_id,
          grade: row.grade,
          grading_company: row.grading_company,
          confidence: row.confidence,
          source_price_id: row.source_price_id,
          captured_at: row.captured_at,
        });
      }
    }
    
    log('INFO', `Fetched ${map.size} unique confidence snapshots`);
    return map;
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    log('WARN', `Exception fetching confidence snapshots: ${message}`);
    return new Map();
  }
}

async function writeAlerts(
  supabase: SupabaseClient,
  alerts: OracleAlert[]
): Promise<{ success: number; failed: number }> {
  let success = 0;
  let failed = 0;
  
  const createdAt = new Date().toISOString();
  
  for (const alert of alerts) {
    try {
      const { error } = await supabase
        .from('oracle_alerts')
        .insert({
          asset_id: alert.asset_id,
          alert_type: alert.alert_type,
          severity: alert.severity,
          message: alert.message,
          related_ids: alert.related_ids,
          metadata: alert.metadata,
          created_at: createdAt,
        });
      
      if (error) {
        log('WARN', `Failed to insert alert: ${error.message}`, {
          asset_id: alert.asset_id,
          alert_type: alert.alert_type,
        });
        failed++;
      } else {
        success++;
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e);
      log('ERROR', `Exception inserting alert: ${message}`, {
        asset_id: alert.asset_id,
      });
      failed++;
    }
  }
  
  return { success, failed };
}

// ============================================================================
// ALERT GENERATION PIPELINE
// ============================================================================

function generateAlerts(
  prices: AssetCurrentPrice[],
  anomalyMap: Map<string, PricingAnomaly[]>,
  censusMap: Map<string, CensusConfidenceRow[]>,
  snapshotMap: Map<string, ConfidenceSnapshot>,
  referenceDate: Date
): OracleAlert[] {
  const alerts: OracleAlert[] = [];
  
  const pricesByAsset = new Map<string, AssetCurrentPrice[]>();
  for (const price of prices) {
    const existing = pricesByAsset.get(price.asset_id) || [];
    existing.push(price);
    pricesByAsset.set(price.asset_id, existing);
  }
  
  for (const [assetId, assetPrices] of pricesByAsset) {
    try {
      for (const price of assetPrices) {
        const snapshotKey = `${price.asset_id}|${price.grade ?? 'null'}|${price.grading_company ?? 'null'}`;
        const priorSnapshot = snapshotMap.get(snapshotKey) ?? null;
        const confidenceDropAlert = detectConfidenceDrop(price, priorSnapshot);
        if (confidenceDropAlert) alerts.push(confidenceDropAlert);
        
        const lowConfAlert = detectLowConfidencePrice(price);
        if (lowConfAlert) alerts.push(lowConfAlert);
        
        const staleAlert = detectStalePrice(price, referenceDate);
        if (staleAlert) alerts.push(staleAlert);
      }
      
      const anomalies = anomalyMap.get(assetId) || [];
      if (anomalies.length > 0) {
        const repeatedAlert = detectRepeatedAnomalies(assetId, anomalies);
        if (repeatedAlert) alerts.push(repeatedAlert);
      }
      
      const censusRows = censusMap.get(assetId) || [];
      for (const census of censusRows) {
        const censusAlert = detectCensusDeterioration(assetId, census);
        if (censusAlert) alerts.push(censusAlert);
      }
      
      if (assetPrices.length > 1) {
        const divergenceAlert = detectPriceDivergence(assetId, assetPrices);
        if (divergenceAlert) alerts.push(divergenceAlert);
      }
      
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e);
      log('ERROR', 'Failed to generate alerts for asset', {
        asset_id: assetId,
        error: message,
      });
    }
  }
  
  return alerts;
}

// ============================================================================
// MAIN RUN FUNCTION
// ============================================================================

export async function run(config?: Partial<OracleAnomalyConfig>): Promise<{
  pricesAnalyzed: number;
  assetsAnalyzed: number;
  alertsGenerated: number;
  alertsWritten: number;
  alertsFailed: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let pricesAnalyzed = 0;
  let assetsAnalyzed = 0;
  let alertsGenerated = 0;
  let alertsWritten = 0;
  let alertsFailed = 0;
  
  try {
    enforceContract();
    log('INFO', 'Contract validated successfully', {
      reads_allowed: ORACLE_ANOMALY_PERMISSIONS.reads_allowed,
      writes_allowed: ORACLE_ANOMALY_PERMISSIONS.writes_allowed,
      writes_forbidden: ORACLE_ANOMALY_PERMISSIONS.writes_forbidden,
    });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    log('ERROR', 'Contract enforcement failed', { error: message });
    throw e;
  }
  
  const supabaseUrl = config?.supabaseUrl || process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const supabaseServiceKey = config?.supabaseServiceKey || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const batchSize = config?.batchSize || 10000;
  const referenceDate = config?.referenceDate || new Date();
  
  if (!supabaseUrl || !supabaseServiceKey) {
    log('ERROR', 'Supabase credentials not configured');
    errors.push('Supabase credentials not configured');
    return {
      pricesAnalyzed,
      assetsAnalyzed,
      alertsGenerated,
      alertsWritten,
      alertsFailed,
      errors,
    };
  }
  
  const supabase = createClient(supabaseUrl, supabaseServiceKey);
  
  log('INFO', 'Oracle Anomaly daemon started', { batchSize });
  
  try {
    const prices = await fetchAssetPrices(supabase, batchSize);
    pricesAnalyzed = prices.length;
    
    if (prices.length === 0) {
      log('INFO', 'No asset prices found');
      return {
        pricesAnalyzed,
        assetsAnalyzed,
        alertsGenerated,
        alertsWritten,
        alertsFailed,
        errors,
      };
    }
    
    log('INFO', `Fetched ${prices.length} asset prices`);
    
    const uniqueAssetIds = [...new Set(prices.map(p => p.asset_id))];
    assetsAnalyzed = uniqueAssetIds.length;
    
    const [anomalyMap, censusMap, snapshotMap] = await Promise.all([
      fetchPricingAnomalies(supabase, uniqueAssetIds),
      fetchCensusConfidence(supabase, uniqueAssetIds),
      fetchConfidenceSnapshots(supabase),
    ]);
    
    log('INFO', 'Fetched context data', {
      assetsWithAnomalies: anomalyMap.size,
      assetsWithCensus: censusMap.size,
      snapshotsAvailable: snapshotMap.size,
    });
    
    const alerts = generateAlerts(prices, anomalyMap, censusMap, snapshotMap, referenceDate);
    alertsGenerated = alerts.length;
    
    log('INFO', `Generated ${alerts.length} alerts`);
    
    if (alerts.length > 0) {
      const result = await writeAlerts(supabase, alerts);
      alertsWritten = result.success;
      alertsFailed = result.failed;
    }
    
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    log('ERROR', `Oracle Anomaly run failed: ${message}`, { error: message });
    errors.push(message);
  }
  
  log('INFO', 'Oracle Anomaly daemon completed', {
    pricesAnalyzed,
    assetsAnalyzed,
    alertsGenerated,
    alertsWritten,
    alertsFailed,
    errorCount: errors.length,
  });
  
  return {
    pricesAnalyzed,
    assetsAnalyzed,
    alertsGenerated,
    alertsWritten,
    alertsFailed,
    errors,
  };
}

export default { run };
