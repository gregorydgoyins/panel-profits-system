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
type SubscriptionTier = 'FREE' | 'T1' | 'T3' | 'T5';
type LineageVisibility = 'HIDDEN' | 'SOURCE_ONLY' | 'FULL' | 'FULL_WITH_IDS';
interface TierFormatRules {
    price_decimals: number;
    show_numeric_confidence: boolean;
    show_confidence_reason: boolean;
    show_alert_details: boolean;
    lineage_level: LineageVisibility;
    mask_low_confidence: boolean;
    low_confidence_threshold: number;
}
export declare function run(): Promise<void>;
export declare const uiContract: {
    reads_allowed: string[];
    writes_allowed: string[];
    writes_forbidden: string[];
    freshness_guarantee: string;
    source_of_truth: string;
    tiers: string[];
    tier_rules: Record<SubscriptionTier, TierFormatRules>;
};
declare const _default: {
    run: typeof run;
    uiContract: {
        reads_allowed: string[];
        writes_allowed: string[];
        writes_forbidden: string[];
        freshness_guarantee: string;
        source_of_truth: string;
        tiers: string[];
        tier_rules: Record<SubscriptionTier, TierFormatRules>;
    };
};
export default _default;
//# sourceMappingURL=index.d.ts.map