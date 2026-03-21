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
export declare function run(): Promise<void>;
export declare const snapshotContract: {
    reads_allowed: string[];
    writes_allowed: string[];
    writes_forbidden: string[];
    role: string;
    authority: string;
    generates_alerts: boolean;
    generates_prices: boolean;
    interprets_data: boolean;
};
declare const _default: {
    run: typeof run;
    snapshotContract: {
        reads_allowed: string[];
        writes_allowed: string[];
        writes_forbidden: string[];
        role: string;
        authority: string;
        generates_alerts: boolean;
        generates_prices: boolean;
        interprets_data: boolean;
    };
};
export default _default;
//# sourceMappingURL=index.d.ts.map