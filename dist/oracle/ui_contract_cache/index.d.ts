/**
 * UI CONTRACT CACHE - PHASE 6.5
 *
 * ============================================================================
 * MANDATE: PERFORMANCE OPTIMIZATION ONLY - NO SEMANTIC CHANGES
 * ============================================================================
 *
 * This daemon provides a caching layer for ui_price_contracts to improve
 * UI performance. Cached data must be semantically identical to source.
 *
 * ============================================================================
 * WHAT THIS DAEMON DOES:
 * ============================================================================
 * - Caches ui_price_contracts for faster UI reads
 * - Provides fallback to source on cache miss
 * - Invalidates cache when source contracts change
 *
 * ============================================================================
 * WHAT THIS DAEMON DOES NOT DO:
 * ============================================================================
 * - NO semantic changes to contracts
 * - NO field omission
 * - NO transformation
 * - NO background mutation (write-through only)
 *
 * ============================================================================
 * CACHE DISCIPLINE:
 * ============================================================================
 *
 * 1. NO SEMANTIC CHANGES:
 *    - Cached contract EXACTLY matches source contract
 *    - No field omission
 *    - No transformation
 *    - serialized_contract is a JSON copy of the source
 *
 * 2. INVALIDATION LOGIC:
 *    - Cache entry invalidated when:
 *      a) ui_price_contract changes (source_contract_id differs)
 *      b) tier changes
 *
 * 3. READ PATH:
 *    - UI reads from cache when available
 *    - Falls back to ui_price_contracts if cache miss
 *
 * 4. WRITE DISCIPLINE:
 *    - Write-through only
 *    - No background mutation
 *    - Cache populated only when source is read
 *
 * 5. FAILURE ISOLATION:
 *    - Cache failure must not affect core UI resolution
 *    - Log and continue
 *
 * ============================================================================
 * INPUTS (READ-ONLY):
 * ============================================================================
 * - ui_price_contracts
 *
 * ============================================================================
 * OUTPUTS:
 * ============================================================================
 * - ui_price_contract_cache
 *
 * ============================================================================
 * CONTRACT ENFORCEMENT:
 * ============================================================================
 * - network_access = false
 * - Reads ONLY ui_price_contracts
 * - Writes ONLY ui_price_contract_cache
 */
declare const UI_CONTRACT_CACHE_PERMISSIONS: {
    readonly network_access: false;
    readonly reads_allowed: readonly ["ui_price_contracts"];
    readonly writes_allowed: readonly ["ui_price_contract_cache"];
    readonly writes_forbidden: readonly ["ui_price_contracts", "asset_current_prices", "oracle_alerts", "pricing_observations"];
};
declare function enforceContract(): void;
export type SubscriptionTier = 'FREE' | 'T1' | 'T3' | 'T5';
export interface UIPriceContract {
    id: string;
    source_price_id: string;
    tier: SubscriptionTier;
    display_price: string | null;
    display_confidence: string | null;
    price_masked: boolean;
    confidence_masked: boolean;
    lineage_visible: boolean;
    raw_data_visible: boolean;
    created_at: string;
    asset_id?: string;
}
export interface CachedContract {
    id: string;
    asset_id: string;
    tier: SubscriptionTier;
    serialized_contract: UIPriceContract;
    source_contract_id: string;
    updated_at: string;
}
export interface CacheReadResult {
    contract: UIPriceContract | null;
    source: 'cache' | 'source' | 'none';
    cache_hit: boolean;
}
export interface UIContractCacheConfig {
    supabaseUrl?: string;
    supabaseServiceKey?: string;
    batchSize?: number;
}
/**
 * Read a UI contract with cache.
 *
 * READ PATH (WRITE-THROUGH):
 * 1. Check cache for entry
 * 2. If cache hit, return cached contract (trust cache)
 * 3. If cache miss, read from source
 * 4. Write to cache (write-through)
 * 5. Return contract
 *
 * WRITE-THROUGH DISCIPLINE:
 * - Cache is populated ONLY on cache miss
 * - No background mutation
 * - No periodic refresh
 *
 * FAILURE ISOLATION:
 * - Cache failures do not affect core resolution
 * - Falls back to source on any cache error
 */
export declare function getContract(assetId: string, tier: SubscriptionTier, config?: UIContractCacheConfig): Promise<CacheReadResult>;
/**
 * Manually invalidate a cache entry.
 *
 * Called externally when ui_price_contracts changes.
 * This is the ONLY way to invalidate cache other than natural expiry.
 *
 * INVALIDATION LOGIC:
 * - Called by external systems when source changes
 * - Next read will miss and populate from source
 */
export declare function invalidateCacheEntry(assetId: string, tier: SubscriptionTier, config?: UIContractCacheConfig): Promise<boolean>;
export { UI_CONTRACT_CACHE_PERMISSIONS, enforceContract };
//# sourceMappingURL=index.d.ts.map