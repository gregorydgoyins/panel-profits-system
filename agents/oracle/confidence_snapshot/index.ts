/**
 * ============================================================================
 * ORACLE CONFIDENCE SNAPSHOT DAEMON
 * Phase 6.1 — Oracle Confidence Baseline
 * ============================================================================
 * 
 * MANDATE (STRICT):
 * - Role: Historical memory ONLY
 * - Authority: NONE
 * - This daemon MUST NOT generate alerts or prices
 * 
 * ============================================================================
 * PURPOSE:
 * ============================================================================
 * 
 * This daemon records historical confidence baselines from asset_current_prices
 * for future comparison. It enables:
 * - CONFIDENCE_DROP detection in Oracle Anomaly daemon
 * - Historical trend analysis
 * - Confidence auditing
 * 
 * ============================================================================
 * NO INTERPRETATION RULE:
 * ============================================================================
 * 
 * This daemon DOES NOT:
 * - Compare values
 * - Emit alerts
 * - Infer trends
 * - Calculate deltas
 * - Generate any derived data
 * 
 * It ONLY copies confidence values verbatim from asset_current_prices
 * into oracle_confidence_snapshots for historical preservation.
 * 
 * ============================================================================
 * PURE SNAPSHOT:
 * ============================================================================
 * 
 * - One row per asset_id + grade + grading_company per run
 * - captured_at = run timestamp (captured once, used consistently)
 * - confidence copied VERBATIM from asset_current_prices
 * - No transformation, no formatting, no interpretation
 * 
 * ============================================================================
 * OUTPUT STRUCTURE (oracle_confidence_snapshots):
 * ============================================================================
 * 
 * - asset_id: Asset identifier
 * - grade: Numeric grade (9.8, 9.6, etc.) or null for RAW
 * - grading_company: CGC | CBCS | PGX | null for RAW
 * - confidence: Copied verbatim from asset_current_prices.price_confidence
 * - source_price_id: Reference to asset_current_prices.id (traceability)
 * - captured_at: Timestamp of this snapshot run
 * 
 * ============================================================================
 * INPUTS/OUTPUTS (STRICT):
 * ============================================================================
 * READS: asset_current_prices (ONLY)
 * WRITES: oracle_confidence_snapshots (ONLY)
 * 
 * ============================================================================
 * TRACEABILITY:
 * ============================================================================
 * 
 * - source_price_id references asset_current_prices.id
 * - No denormalization (grade/company copied for query convenience only)
 * - Full audit trail from snapshot back to source price
 * 
 * ============================================================================
 * FAILURE ISOLATION:
 * ============================================================================
 * - Per-asset failure does not halt execution
 * - Errors logged to logs/oracle/confidence_snapshot.log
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

const CONFIDENCE_SNAPSHOT_PERMISSIONS = {
  network_access: false,
  reads_allowed: ['asset_current_prices'],
  writes_allowed: ['oracle_confidence_snapshots'],
  writes_forbidden: [
    'asset_current_prices',
    'oracle_alerts',
    'pricing_observations',
    'validated_pricing_facts',
    'price_history',
    'ui_price_contracts',
  ],
} as const;

function enforceContract(): void {
  if (CONFIDENCE_SNAPSHOT_PERMISSIONS.network_access) {
    throw new Error('CONTRACT VIOLATION: Confidence Snapshot daemon must not have network_access');
  }
  
  const writesAllowed = CONFIDENCE_SNAPSHOT_PERMISSIONS.writes_allowed as readonly string[];
  if (!writesAllowed.includes('oracle_confidence_snapshots')) {
    throw new Error('CONTRACT VIOLATION: oracle_confidence_snapshots must be in writes_allowed');
  }
  
  if (writesAllowed.length !== 1) {
    throw new Error('CONTRACT VIOLATION: Confidence Snapshot daemon may ONLY write to oracle_confidence_snapshots');
  }
  
  const writesForbidden = CONFIDENCE_SNAPSHOT_PERMISSIONS.writes_forbidden as readonly string[];
  const criticalForbidden = ['asset_current_prices', 'oracle_alerts'];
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

interface AssetCurrentPrice {
  id: string;
  asset_id: string;
  grade: string | null;
  grading_company: string | null;
  price_confidence: number;
}

interface ConfidenceSnapshot {
  asset_id: string;
  grade: string | null;
  grading_company: string | null;
  confidence: number;
  source_price_id: string;
  captured_at: string;
}

// ============================================================================
// LOGGING
// ============================================================================

const LOG_DIR = 'logs/oracle';
const LOG_FILE = 'confidence_snapshot.log';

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
    daemon: 'oracle_confidence_snapshot',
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
// SNAPSHOT GENERATION (PURE, NO INTERPRETATION)
// ============================================================================

function createSnapshot(
  price: AssetCurrentPrice,
  capturedAt: string
): ConfidenceSnapshot {
  return {
    asset_id: price.asset_id,
    grade: price.grade,
    grading_company: price.grading_company,
    confidence: price.price_confidence,
    source_price_id: price.id,
    captured_at: capturedAt,
  };
}

// ============================================================================
// DATABASE OPERATIONS
// ============================================================================

async function fetchAssetCurrentPrices(supabase: SupabaseClient): Promise<AssetCurrentPrice[]> {
  const { data, error } = await supabase
    .from('asset_current_prices')
    .select('id, asset_id, grade, grading_company, price_confidence');
  
  if (error) {
    log('ERROR', 'Failed to fetch asset_current_prices', { error: error.message });
    throw error;
  }
  
  return (data || []) as AssetCurrentPrice[];
}

async function writeSnapshots(
  supabase: SupabaseClient,
  snapshots: ConfidenceSnapshot[]
): Promise<{ inserted: number; errors: number }> {
  if (snapshots.length === 0) {
    return { inserted: 0, errors: 0 };
  }
  
  const BATCH_SIZE = 100;
  let inserted = 0;
  let errors = 0;
  
  for (let i = 0; i < snapshots.length; i += BATCH_SIZE) {
    const batch = snapshots.slice(i, i + BATCH_SIZE);
    
    const { error } = await supabase
      .from('oracle_confidence_snapshots')
      .insert(batch);
    
    if (error) {
      log('ERROR', 'Failed to insert snapshot batch', { 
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
  log('INFO', 'Oracle Confidence Snapshot daemon starting');
  
  enforceContract();
  log('INFO', 'Contract enforcement passed');
  
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  
  if (!supabaseUrl || !supabaseKey) {
    log('ERROR', 'Missing Supabase credentials');
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }
  
  const supabase = createClient(supabaseUrl, supabaseKey);
  
  const capturedAt = new Date().toISOString();
  
  log('INFO', 'Fetching current prices');
  const prices = await fetchAssetCurrentPrices(supabase);
  
  log('INFO', 'Prices fetched', { count: prices.length });
  
  if (prices.length === 0) {
    log('WARN', 'No prices to snapshot');
    return;
  }
  
  const snapshots: ConfidenceSnapshot[] = [];
  let processedCount = 0;
  let errorCount = 0;
  
  for (const price of prices) {
    try {
      const snapshot = createSnapshot(price, capturedAt);
      snapshots.push(snapshot);
      processedCount++;
    } catch (err) {
      errorCount++;
      log('ERROR', 'Failed to create snapshot for asset', {
        asset_id: price.asset_id,
        grade: price.grade,
        grading_company: price.grading_company,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
  
  log('INFO', 'Snapshot generation complete', {
    snapshots_created: snapshots.length,
    errors: errorCount,
  });
  
  const { inserted, errors } = await writeSnapshots(supabase, snapshots);
  
  log('INFO', 'Oracle Confidence Snapshot daemon complete', {
    snapshots_written: inserted,
    write_errors: errors,
    total_prices: prices.length,
    captured_at: capturedAt,
  });
}

export const snapshotContract = {
  reads_allowed: ['asset_current_prices'],
  writes_allowed: ['oracle_confidence_snapshots'],
  writes_forbidden: [
    'asset_current_prices',
    'oracle_alerts',
    'pricing_observations',
    'validated_pricing_facts',
    'price_history',
    'ui_price_contracts',
  ],
  role: 'historical_memory',
  authority: 'none',
  generates_alerts: false,
  generates_prices: false,
  interprets_data: false,
};

export default { run, snapshotContract };
