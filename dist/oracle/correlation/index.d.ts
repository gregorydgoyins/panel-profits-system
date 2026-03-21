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
declare const ORACLE_CORRELATION_PERMISSIONS: {
    readonly network_access: false;
    readonly reads_allowed: readonly ["asset_current_prices", "oracle_confidence_snapshots", "oracle_alerts"];
    readonly writes_allowed: readonly ["oracle_correlation_events", "oracle_alerts"];
    readonly writes_forbidden: readonly ["asset_current_prices", "oracle_confidence_snapshots", "pricing_observations", "validated_pricing_facts", "price_history"];
};
declare function enforceContract(): void;
interface OracleCorrelationConfig {
    supabaseUrl?: string;
    supabaseServiceKey?: string;
    windowHours?: number;
    referenceDate?: Date;
    batchSize?: number;
}
export declare function run(config?: Partial<OracleCorrelationConfig>): Promise<{
    windowsAnalyzed: number;
    eventsGenerated: number;
    eventsWritten: number;
    alertsGenerated: number;
    alertsWritten: number;
    errors: string[];
}>;
export { ORACLE_CORRELATION_PERMISSIONS, enforceContract };
//# sourceMappingURL=index.d.ts.map