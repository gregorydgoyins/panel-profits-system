/**
 * ORACLE CORRELATION DAEMON - PHASE 6.3
 * 
 * ============================================================================
 * MANDATE: PATTERN DETECTION ONLY - NO DATA MODIFICATION
 * ============================================================================
 * 
 * This daemon detects synchronized movements across related assets.
 * It has NO AUTHORITY to modify prices or confidence.
 * 
 * ============================================================================
 * WHAT THIS DAEMON DOES:
 * ============================================================================
 * - Read synthesized prices from asset_current_prices
 * - Read confidence snapshots from oracle_confidence_snapshots
 * - Read existing alerts from oracle_alerts (optional context)
 * - Detect correlation patterns across assets
 * - Write correlation events to oracle_correlation_events
 * - Write alerts to oracle_alerts
 * 
 * ============================================================================
 * WHAT THIS DAEMON DOES NOT DO:
 * ============================================================================
 * - NO modification of asset_current_prices
 * - NO modification of confidence scores
 * - NO explanation of WHY assets moved
 * - NO labeling of causes
 * - NO inference of intent
 * 
 * ============================================================================
 * CORE PRINCIPLE: CORRELATION ≠ CAUSATION
 * ============================================================================
 * 
 * This daemon ONLY detects that assets moved together.
 * It does NOT explain why. It does NOT suggest causes.
 * 
 * ============================================================================
 * CORRELATION TYPES (EXPLICIT):
 * ============================================================================
 * 
 * 1. PRICE:
 *    - Synchronized price direction (up/down) across assets
 *    - Window: 24h or 48h fixed
 *    - Minimum 3 assets required
 * 
 * 2. CONFIDENCE:
 *    - Synchronized confidence drops across assets
 *    - Window: 24h or 48h fixed
 *    - Minimum 3 assets required
 * 
 * 3. ANOMALY:
 *    - Shared anomaly patterns across assets
 *    - Same anomaly types appearing across multiple assets
 *    - Minimum 3 assets required
 * 
 * ============================================================================
 * CORRELATION STRENGTH DEFINITION:
 * ============================================================================
 * 
 * correlation_strength ∈ [0,1] defined as:
 * 
 * For PRICE correlation:
 *   strength = (assets_with_same_direction) / (total_assets_in_window)
 *   e.g., 8 of 10 assets moved up = 0.8
 * 
 * For CONFIDENCE correlation:
 *   strength = (assets_with_confidence_drop) / (total_assets_in_window)
 *   e.g., 5 of 10 assets had drops = 0.5
 * 
 * For ANOMALY correlation:
 *   strength = (assets_with_shared_anomaly_type) / (total_assets_checked)
 *   e.g., 6 of 10 assets have GRADE_INVERSION = 0.6
 * 
 * ============================================================================
 * WINDOWED DETECTION (STRICT):
 * ============================================================================
 * - Fixed windows ONLY: 24h, 48h
 * - NO rolling averages
 * - NO adaptive windows
 * - NO trend extrapolation
 * 
 * ============================================================================
 * THRESHOLDS:
 * ============================================================================
 * - Minimum 3 assets per correlation event
 * - correlation_strength >= 0.5 to emit event
 * - Alert severity based on strength:
 *   - >= 0.8 = CRITICAL
 *   - >= 0.6 = WARN
 *   - >= 0.5 = INFO
 * 
 * ============================================================================
 * INPUTS/OUTPUTS (STRICT):
 * ============================================================================
 * READS: asset_current_prices, oracle_confidence_snapshots, oracle_alerts
 * WRITES: oracle_correlation_events, oracle_alerts (ONLY THESE)
 * 
 * ============================================================================
 * FAILURE ISOLATION:
 * ============================================================================
 * - Per-window failure does not halt execution
 * - Errors logged to logs/oracle/correlation.log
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

const ORACLE_CORRELATION_PERMISSIONS = {
  network_access: false,
  reads_allowed: ['asset_current_prices', 'oracle_confidence_snapshots', 'oracle_alerts'],
  writes_allowed: ['oracle_correlation_events', 'oracle_alerts'],
  writes_forbidden: ['asset_current_prices', 'oracle_confidence_snapshots', 'pricing_observations', 'validated_pricing_facts', 'price_history'],
} as const;

function enforceContract(): void {
  if (ORACLE_CORRELATION_PERMISSIONS.network_access) {
    throw new Error('CONTRACT VIOLATION: Oracle Correlation daemon must not have network_access');
  }
  
  const readsAllowed = ORACLE_CORRELATION_PERMISSIONS.reads_allowed as readonly string[];
  const requiredReads = ['asset_current_prices', 'oracle_confidence_snapshots', 'oracle_alerts'];
  for (const table of requiredReads) {
    if (!readsAllowed.includes(table)) {
      throw new Error(`CONTRACT VIOLATION: ${table} must be in reads_allowed`);
    }
  }
  
  if (readsAllowed.length !== 3) {
    throw new Error('CONTRACT VIOLATION: Oracle Correlation daemon may ONLY read from asset_current_prices, oracle_confidence_snapshots, and oracle_alerts');
  }
  
  const writesAllowed = ORACLE_CORRELATION_PERMISSIONS.writes_allowed as readonly string[];
  if (!writesAllowed.includes('oracle_correlation_events')) {
    throw new Error('CONTRACT VIOLATION: oracle_correlation_events must be in writes_allowed');
  }
  if (!writesAllowed.includes('oracle_alerts')) {
    throw new Error('CONTRACT VIOLATION: oracle_alerts must be in writes_allowed');
  }
  
  if (writesAllowed.length !== 2) {
    throw new Error('CONTRACT VIOLATION: Oracle Correlation daemon may ONLY write to oracle_correlation_events and oracle_alerts');
  }
  
  const writesForbidden = ORACLE_CORRELATION_PERMISSIONS.writes_forbidden as readonly string[];
  const criticalForbidden = ['asset_current_prices', 'oracle_confidence_snapshots'];
  for (const table of criticalForbidden) {
    if (!writesForbidden.includes(table)) {
      throw new Error(`CONTRACT VIOLATION: ${table} must be in writes_forbidden`);
    }
  }
}

// ============================================================================
// LOGGING
// ============================================================================

const LOG_DIR = path.join(process.cwd(), 'logs', 'oracle');
const LOG_FILE = path.join(LOG_DIR, 'correlation.log');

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
    daemon: 'oracle_correlation',
    message,
    ...data,
  };
  const line = JSON.stringify(entry) + '\n';
  fs.appendFileSync(LOG_FILE, line);
  
  if (level === 'ERROR') {
    console.error(`[${timestamp}] [ORACLE_CORRELATION] ${level}: ${message}`, data || '');
  } else if (level !== 'DEBUG') {
    console.log(`[${timestamp}] [ORACLE_CORRELATION] ${level}: ${message}`, data || '');
  }
}

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

interface AssetCurrentPrice {
  id: string;
  asset_id: string;
  grade: string | null;
  grading_company: string | null;
  price_cents: number;
  confidence: number;
  synthesized_at: string;
  source_price_id: string | null;
}

interface ConfidenceSnapshot {
  id: string;
  asset_id: string;
  grade: string | null;
  grading_company: string | null;
  confidence: number;
  captured_at: string;
  source_price_id: string | null;
}

interface OracleAlert {
  asset_id: string;
  alert_type: string;
  severity: 'INFO' | 'WARN' | 'CRITICAL';
  message: string;
  created_at: string;
}

interface CorrelationEvent {
  asset_ids: string[];
  correlation_type: 'price' | 'confidence' | 'anomaly';
  window_start: string;
  window_end: string;
  correlation_strength: number;
  created_at: string;
  metadata: Record<string, unknown>;
}

interface OracleCorrelationAlert {
  asset_id: string;
  alert_type: 'CROSS_ASSET_CORRELATION';
  severity: 'INFO' | 'WARN' | 'CRITICAL';
  message: string;
  related_ids: string[];
  metadata: Record<string, unknown>;
  created_at: string;
}

type CorrelationType = 'price' | 'confidence' | 'anomaly';

interface OracleCorrelationConfig {
  supabaseUrl?: string;
  supabaseServiceKey?: string;
  windowHours?: number;
  referenceDate?: Date;
  batchSize?: number;
}

// ============================================================================
// CONSTANTS
// ============================================================================

const MIN_ASSETS_FOR_CORRELATION = 3;
const MIN_CORRELATION_STRENGTH = 0.5;
const WINDOW_HOURS_24H = 24;
const WINDOW_HOURS_48H = 48;

// ============================================================================
// DATA FETCHING
// ============================================================================

async function fetchRecentPrices(
  supabase: SupabaseClient,
  windowStart: Date,
  windowEnd: Date
): Promise<AssetCurrentPrice[]> {
  const { data, error } = await supabase
    .from('asset_current_prices')
    .select('id, asset_id, grade, grading_company, price_cents, confidence, synthesized_at, source_price_id')
    .gte('synthesized_at', windowStart.toISOString())
    .lte('synthesized_at', windowEnd.toISOString())
    .order('synthesized_at', { ascending: false });
  
  if (error) {
    log('ERROR', 'Failed to fetch recent prices', { error: error.message });
    return [];
  }
  
  return data || [];
}

async function fetchRecentSnapshots(
  supabase: SupabaseClient,
  windowStart: Date,
  windowEnd: Date
): Promise<ConfidenceSnapshot[]> {
  const { data, error } = await supabase
    .from('oracle_confidence_snapshots')
    .select('id, asset_id, grade, grading_company, confidence, captured_at, source_price_id')
    .gte('captured_at', windowStart.toISOString())
    .lte('captured_at', windowEnd.toISOString())
    .order('captured_at', { ascending: false });
  
  if (error) {
    log('ERROR', 'Failed to fetch recent snapshots', { error: error.message });
    return [];
  }
  
  return data || [];
}

async function fetchRecentAlerts(
  supabase: SupabaseClient,
  windowStart: Date,
  windowEnd: Date
): Promise<OracleAlert[]> {
  const { data, error } = await supabase
    .from('oracle_alerts')
    .select('asset_id, alert_type, severity, message, created_at')
    .gte('created_at', windowStart.toISOString())
    .lte('created_at', windowEnd.toISOString())
    .order('created_at', { ascending: false });
  
  if (error) {
    log('ERROR', 'Failed to fetch recent alerts', { error: error.message });
    return [];
  }
  
  return data || [];
}

// ============================================================================
// CORRELATION DETECTION
// ============================================================================

/**
 * Detect PRICE correlation: synchronized price direction across assets
 * 
 * correlation_strength = (assets_with_same_direction) / (total_assets_in_window)
 * 
 * Direction is determined by comparing earliest and latest price for each asset
 * within the window. Assets with only one price point are excluded.
 */
function detectPriceCorrelation(
  prices: AssetCurrentPrice[],
  windowStart: Date,
  windowEnd: Date
): CorrelationEvent | null {
  const pricesByAsset = new Map<string, AssetCurrentPrice[]>();
  for (const price of prices) {
    const key = price.asset_id;
    const existing = pricesByAsset.get(key) || [];
    existing.push(price);
    pricesByAsset.set(key, existing);
  }
  
  const directions: { assetId: string; direction: 'up' | 'down' | 'flat' }[] = [];
  
  for (const [assetId, assetPrices] of pricesByAsset) {
    if (assetPrices.length < 2) continue;
    
    const sorted = assetPrices.sort((a, b) => 
      new Date(a.synthesized_at).getTime() - new Date(b.synthesized_at).getTime()
    );
    
    const earliest = sorted[0];
    const latest = sorted[sorted.length - 1];
    
    let direction: 'up' | 'down' | 'flat';
    if (latest.price_cents > earliest.price_cents) {
      direction = 'up';
    } else if (latest.price_cents < earliest.price_cents) {
      direction = 'down';
    } else {
      direction = 'flat';
    }
    
    directions.push({ assetId, direction });
  }
  
  if (directions.length < MIN_ASSETS_FOR_CORRELATION) {
    return null;
  }
  
  const upCount = directions.filter(d => d.direction === 'up').length;
  const downCount = directions.filter(d => d.direction === 'down').length;
  const total = directions.length;
  
  const dominantDirection = upCount >= downCount ? 'up' : 'down';
  const dominantCount = Math.max(upCount, downCount);
  const strength = dominantCount / total;
  
  if (strength < MIN_CORRELATION_STRENGTH) {
    return null;
  }
  
  const correlatedAssetIds = directions
    .filter(d => d.direction === dominantDirection)
    .map(d => d.assetId);
  
  if (correlatedAssetIds.length < MIN_ASSETS_FOR_CORRELATION) {
    return null;
  }
  
  return {
    asset_ids: correlatedAssetIds,
    correlation_type: 'price',
    window_start: windowStart.toISOString(),
    window_end: windowEnd.toISOString(),
    correlation_strength: strength,
    created_at: new Date().toISOString(),
    metadata: {
      dominant_direction: dominantDirection,
      dominant_count: dominantCount,
      total_assets: total,
      up_count: upCount,
      down_count: downCount,
    },
  };
}

/**
 * Detect CONFIDENCE correlation: synchronized confidence drops across assets
 * 
 * correlation_strength = (assets_with_confidence_drop) / (total_assets_in_window)
 * 
 * A "drop" is defined as confidence decreasing (any amount > 0) from earliest
 * to latest snapshot within the window.
 */
function detectConfidenceCorrelation(
  snapshots: ConfidenceSnapshot[],
  windowStart: Date,
  windowEnd: Date
): CorrelationEvent | null {
  const snapshotsByAsset = new Map<string, ConfidenceSnapshot[]>();
  for (const snapshot of snapshots) {
    const key = `${snapshot.asset_id}|${snapshot.grade ?? 'null'}|${snapshot.grading_company ?? 'null'}`;
    const existing = snapshotsByAsset.get(key) || [];
    existing.push(snapshot);
    snapshotsByAsset.set(key, existing);
  }
  
  const drops: { assetKey: string; assetId: string; drop: number }[] = [];
  const allAssets: string[] = [];
  
  for (const [assetKey, assetSnapshots] of snapshotsByAsset) {
    if (assetSnapshots.length < 2) continue;
    
    const sorted = assetSnapshots.sort((a, b) => 
      new Date(a.captured_at).getTime() - new Date(b.captured_at).getTime()
    );
    
    const earliest = sorted[0];
    const latest = sorted[sorted.length - 1];
    const drop = earliest.confidence - latest.confidence;
    
    allAssets.push(assetSnapshots[0].asset_id);
    
    if (drop > 0) {
      drops.push({ assetKey, assetId: assetSnapshots[0].asset_id, drop });
    }
  }
  
  if (allAssets.length < MIN_ASSETS_FOR_CORRELATION) {
    return null;
  }
  
  const strength = drops.length / allAssets.length;
  
  if (strength < MIN_CORRELATION_STRENGTH) {
    return null;
  }
  
  const correlatedAssetIds = [...new Set(drops.map(d => d.assetId))];
  
  if (correlatedAssetIds.length < MIN_ASSETS_FOR_CORRELATION) {
    return null;
  }
  
  return {
    asset_ids: correlatedAssetIds,
    correlation_type: 'confidence',
    window_start: windowStart.toISOString(),
    window_end: windowEnd.toISOString(),
    correlation_strength: strength,
    created_at: new Date().toISOString(),
    metadata: {
      assets_with_drops: drops.length,
      total_assets: allAssets.length,
      average_drop: drops.reduce((sum, d) => sum + d.drop, 0) / drops.length,
    },
  };
}

/**
 * Detect ANOMALY correlation: shared anomaly patterns across assets
 * 
 * correlation_strength = (assets_with_shared_anomaly_type) / (total_assets_checked)
 * 
 * Groups alerts by type and checks if multiple assets share the same anomaly type.
 */
function detectAnomalyCorrelation(
  alerts: OracleAlert[],
  windowStart: Date,
  windowEnd: Date
): CorrelationEvent | null {
  const alertsByType = new Map<string, Set<string>>();
  
  for (const alert of alerts) {
    const existing = alertsByType.get(alert.alert_type) || new Set();
    existing.add(alert.asset_id);
    alertsByType.set(alert.alert_type, existing);
  }
  
  const allAssetIds = new Set<string>();
  for (const alert of alerts) {
    allAssetIds.add(alert.asset_id);
  }
  
  if (allAssetIds.size < MIN_ASSETS_FOR_CORRELATION) {
    return null;
  }
  
  let bestType: string | null = null;
  let bestAssets: string[] = [];
  let bestStrength = 0;
  
  for (const [alertType, assetIds] of alertsByType) {
    if (assetIds.size < MIN_ASSETS_FOR_CORRELATION) continue;
    
    const strength = assetIds.size / allAssetIds.size;
    if (strength >= MIN_CORRELATION_STRENGTH && strength > bestStrength) {
      bestType = alertType;
      bestAssets = Array.from(assetIds);
      bestStrength = strength;
    }
  }
  
  if (!bestType || bestAssets.length < MIN_ASSETS_FOR_CORRELATION) {
    return null;
  }
  
  return {
    asset_ids: bestAssets,
    correlation_type: 'anomaly',
    window_start: windowStart.toISOString(),
    window_end: windowEnd.toISOString(),
    correlation_strength: bestStrength,
    created_at: new Date().toISOString(),
    metadata: {
      shared_anomaly_type: bestType,
      assets_with_anomaly: bestAssets.length,
      total_assets: allAssetIds.size,
    },
  };
}

// ============================================================================
// ALERT GENERATION
// ============================================================================

/**
 * Determine severity based on correlation strength:
 * - >= 0.8 = CRITICAL
 * - >= 0.6 = WARN
 * - >= 0.5 = INFO
 */
function getSeverityFromStrength(strength: number): 'INFO' | 'WARN' | 'CRITICAL' {
  if (strength >= 0.8) return 'CRITICAL';
  if (strength >= 0.6) return 'WARN';
  return 'INFO';
}

function generateCorrelationAlert(
  event: CorrelationEvent,
  eventId: string
): OracleCorrelationAlert {
  const severity = getSeverityFromStrength(event.correlation_strength);
  
  let message: string;
  switch (event.correlation_type) {
    case 'price':
      message = `${event.asset_ids.length} assets showed synchronized price movement (${(event.correlation_strength * 100).toFixed(1)}% correlation) in ${event.metadata.dominant_direction} direction`;
      break;
    case 'confidence':
      message = `${event.asset_ids.length} assets showed synchronized confidence drops (${(event.correlation_strength * 100).toFixed(1)}% correlation)`;
      break;
    case 'anomaly':
      message = `${event.asset_ids.length} assets share ${event.metadata.shared_anomaly_type} anomaly pattern (${(event.correlation_strength * 100).toFixed(1)}% correlation)`;
      break;
  }
  
  return {
    asset_id: event.asset_ids[0],
    alert_type: 'CROSS_ASSET_CORRELATION',
    severity,
    message,
    related_ids: [eventId, ...event.asset_ids],
    metadata: {
      correlation_event_id: eventId,
      correlation_type: event.correlation_type,
      correlation_strength: event.correlation_strength,
      window_start: event.window_start,
      window_end: event.window_end,
      ...event.metadata,
    },
    created_at: new Date().toISOString(),
  };
}

// ============================================================================
// DATA WRITING
// ============================================================================

async function writeCorrelationEvent(
  supabase: SupabaseClient,
  event: CorrelationEvent
): Promise<{ eventId: string | null; success: boolean }> {
  const { data, error } = await supabase
    .from('oracle_correlation_events')
    .insert({
      asset_ids: event.asset_ids,
      correlation_type: event.correlation_type,
      window_start: event.window_start,
      window_end: event.window_end,
      correlation_strength: event.correlation_strength,
      metadata: event.metadata,
      created_at: event.created_at,
    })
    .select('event_id')
    .single();
  
  if (error) {
    log('ERROR', 'Failed to write correlation event', { 
      error: error.message,
      correlation_type: event.correlation_type,
    });
    return { eventId: null, success: false };
  }
  
  return { eventId: data?.event_id || null, success: true };
}

async function writeCorrelationAlert(
  supabase: SupabaseClient,
  alert: OracleCorrelationAlert
): Promise<boolean> {
  const { error } = await supabase
    .from('oracle_alerts')
    .insert({
      asset_id: alert.asset_id,
      alert_type: alert.alert_type,
      severity: alert.severity,
      message: alert.message,
      related_ids: alert.related_ids,
      metadata: alert.metadata,
      created_at: alert.created_at,
    });
  
  if (error) {
    log('ERROR', 'Failed to write correlation alert', { 
      error: error.message,
      alert_type: alert.alert_type,
    });
    return false;
  }
  
  return true;
}

// ============================================================================
// MAIN RUN FUNCTION
// ============================================================================

export async function run(config?: Partial<OracleCorrelationConfig>): Promise<{
  windowsAnalyzed: number;
  eventsGenerated: number;
  eventsWritten: number;
  alertsGenerated: number;
  alertsWritten: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let windowsAnalyzed = 0;
  let eventsGenerated = 0;
  let eventsWritten = 0;
  let alertsGenerated = 0;
  let alertsWritten = 0;
  
  try {
    enforceContract();
    log('INFO', 'Contract validated successfully', {
      reads_allowed: ORACLE_CORRELATION_PERMISSIONS.reads_allowed,
      writes_allowed: ORACLE_CORRELATION_PERMISSIONS.writes_allowed,
      writes_forbidden: ORACLE_CORRELATION_PERMISSIONS.writes_forbidden,
    });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    log('ERROR', 'Contract enforcement failed', { error: message });
    throw e;
  }
  
  const supabaseUrl = config?.supabaseUrl || process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const supabaseServiceKey = config?.supabaseServiceKey || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const referenceDate = config?.referenceDate || new Date();
  
  if (!supabaseUrl || !supabaseServiceKey) {
    log('ERROR', 'Supabase credentials not configured');
    errors.push('Supabase credentials not configured');
    return {
      windowsAnalyzed,
      eventsGenerated,
      eventsWritten,
      alertsGenerated,
      alertsWritten,
      errors,
    };
  }
  
  const supabase = createClient(supabaseUrl, supabaseServiceKey);
  
  log('INFO', 'Oracle Correlation daemon started', { referenceDate: referenceDate.toISOString() });
  
  const windowConfigs = [
    { hours: WINDOW_HOURS_24H, label: '24h' },
    { hours: WINDOW_HOURS_48H, label: '48h' },
  ];
  
  for (const windowConfig of windowConfigs) {
    try {
      const windowEnd = referenceDate;
      const windowStart = new Date(referenceDate.getTime() - windowConfig.hours * 60 * 60 * 1000);
      
      log('INFO', `Analyzing ${windowConfig.label} window`, {
        window_start: windowStart.toISOString(),
        window_end: windowEnd.toISOString(),
      });
      
      windowsAnalyzed++;
      
      const [prices, snapshots, alerts] = await Promise.all([
        fetchRecentPrices(supabase, windowStart, windowEnd),
        fetchRecentSnapshots(supabase, windowStart, windowEnd),
        fetchRecentAlerts(supabase, windowStart, windowEnd),
      ]);
      
      log('INFO', `Fetched data for ${windowConfig.label} window`, {
        prices: prices.length,
        snapshots: snapshots.length,
        alerts: alerts.length,
      });
      
      const correlationDetectors: { type: CorrelationType; detect: () => CorrelationEvent | null }[] = [
        { type: 'price', detect: () => detectPriceCorrelation(prices, windowStart, windowEnd) },
        { type: 'confidence', detect: () => detectConfidenceCorrelation(snapshots, windowStart, windowEnd) },
        { type: 'anomaly', detect: () => detectAnomalyCorrelation(alerts, windowStart, windowEnd) },
      ];
      
      for (const detector of correlationDetectors) {
        try {
          const event = detector.detect();
          
          if (event) {
            eventsGenerated++;
            
            const { eventId, success } = await writeCorrelationEvent(supabase, event);
            
            if (success && eventId) {
              eventsWritten++;
              
              const alert = generateCorrelationAlert(event, eventId);
              alertsGenerated++;
              
              const alertWritten = await writeCorrelationAlert(supabase, alert);
              if (alertWritten) {
                alertsWritten++;
              }
              
              log('INFO', `Detected ${detector.type} correlation`, {
                event_id: eventId,
                asset_count: event.asset_ids.length,
                strength: event.correlation_strength,
                window: windowConfig.label,
              });
            }
          }
        } catch (e: unknown) {
          const message = e instanceof Error ? e.message : String(e);
          log('ERROR', `Failed to detect ${detector.type} correlation`, {
            error: message,
            window: windowConfig.label,
          });
          errors.push(`${detector.type} detection failed: ${message}`);
        }
      }
      
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e);
      log('ERROR', `Window analysis failed: ${windowConfig.label}`, { error: message });
      errors.push(`Window ${windowConfig.label} failed: ${message}`);
    }
  }
  
  log('INFO', 'Oracle Correlation daemon completed', {
    windowsAnalyzed,
    eventsGenerated,
    eventsWritten,
    alertsGenerated,
    alertsWritten,
    errorCount: errors.length,
  });
  
  return {
    windowsAnalyzed,
    eventsGenerated,
    eventsWritten,
    alertsGenerated,
    alertsWritten,
    errors,
  };
}

export { ORACLE_CORRELATION_PERMISSIONS, enforceContract };
