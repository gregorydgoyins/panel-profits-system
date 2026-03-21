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
interface OracleAnomalyConfig {
    supabaseUrl: string;
    supabaseServiceKey: string;
    batchSize?: number;
    referenceDate?: Date;
}
export declare function run(config?: Partial<OracleAnomalyConfig>): Promise<{
    pricesAnalyzed: number;
    assetsAnalyzed: number;
    alertsGenerated: number;
    alertsWritten: number;
    alertsFailed: number;
    errors: string[];
}>;
declare const _default: {
    run: typeof run;
};
export default _default;
//# sourceMappingURL=index.d.ts.map