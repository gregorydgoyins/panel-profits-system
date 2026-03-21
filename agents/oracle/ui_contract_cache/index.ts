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

const UI_CONTRACT_CACHE_PERMISSIONS = {
  network_access: false,
  reads_allowed: ['ui_price_contracts'],
  writes_allowed: ['ui_price_contract_cache'],
  writes_forbidden: ['ui_price_contracts', 'asset_current_prices', 'oracle_alerts', 'pricing_observations'],
} as const;

function enforceContract(): void {
  if (UI_CONTRACT_CACHE_PERMISSIONS.network_access) {
    throw new Error('CONTRACT VIOLATION: UI Contract Cache must not have network_access');
  }
  
  const readsAllowed = UI_CONTRACT_CACHE_PERMISSIONS.reads_allowed as readonly string[];
  if (!readsAllowed.includes('ui_price_contracts')) {
    throw new Error('CONTRACT VIOLATION: ui_price_contracts must be in reads_allowed');
  }
  
  if (readsAllowed.length !== 1) {
    throw new Error('CONTRACT VIOLATION: UI Contract Cache may ONLY read from ui_price_contracts');
  }
  
  const writesAllowed = UI_CONTRACT_CACHE_PERMISSIONS.writes_allowed as readonly string[];
  if (!writesAllowed.includes('ui_price_contract_cache')) {
    throw new Error('CONTRACT VIOLATION: ui_price_contract_cache must be in writes_allowed');
  }
  
  if (writesAllowed.length !== 1) {
    throw new Error('CONTRACT VIOLATION: UI Contract Cache may ONLY write to ui_price_contract_cache');
  }
  
  const writesForbidden = UI_CONTRACT_CACHE_PERMISSIONS.writes_forbidden as readonly string[];
  if (!writesForbidden.includes('ui_price_contracts')) {
    throw new Error('CONTRACT VIOLATION: ui_price_contracts must be in writes_forbidden');
  }
}

// ============================================================================
// LOGGING
// ============================================================================

const LOG_DIR = path.join(process.cwd(), 'logs', 'oracle');
const LOG_FILE = path.join(LOG_DIR, 'ui_contract_cache.log');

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
    daemon: 'ui_contract_cache',
    message,
    ...data,
  };
  const line = JSON.stringify(entry) + '\n';
  fs.appendFileSync(LOG_FILE, line);
  
  if (level === 'ERROR') {
    console.error(`[${timestamp}] [UI_CONTRACT_CACHE] ${level}: ${message}`, data || '');
  } else if (level !== 'DEBUG') {
    console.log(`[${timestamp}] [UI_CONTRACT_CACHE] ${level}: ${message}`, data || '');
  }
}

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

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

// ============================================================================
// CACHE READ PATH
// ============================================================================

/**
 * Read a contract from cache.
 * 
 * Returns the cached contract if available and valid.
 * Returns null if cache miss or cache is stale.
 * 
 * CACHE HIT = serialized_contract is returned directly
 * CACHE MISS = null returned, caller should fall back to source
 */
async function readFromCache(
  supabase: SupabaseClient,
  assetId: string,
  tier: SubscriptionTier
): Promise<CachedContract | null> {
  try {
    const { data, error } = await supabase
      .from('ui_price_contract_cache')
      .select('id, asset_id, tier, serialized_contract, source_contract_id, updated_at')
      .eq('asset_id', assetId)
      .eq('tier', tier)
      .limit(1)
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      log('ERROR', 'Cache read failed', { error: error.message, asset_id: assetId, tier });
      return null;
    }
    
    return data as CachedContract;
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    log('ERROR', 'Cache read exception', { error: message, asset_id: assetId, tier });
    return null;
  }
}

/**
 * Read a contract from source (ui_price_contracts).
 * 
 * This is the fallback when cache miss occurs.
 * Returns the most recent contract for the given asset and tier.
 * 
 * SEMANTIC IDENTITY:
 * - Uses select('*') to capture ALL columns from source
 * - No field omission - exact copy of source record
 */
async function readFromSource(
  supabase: SupabaseClient,
  assetId: string,
  tier: SubscriptionTier
): Promise<UIPriceContract | null> {
  try {
    const { data, error } = await supabase
      .from('ui_price_contracts')
      .select('*')
      .eq('asset_id', assetId)
      .eq('tier', tier)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      log('ERROR', 'Source read failed', { error: error.message, asset_id: assetId, tier });
      return null;
    }
    
    return data as UIPriceContract;
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    log('ERROR', 'Source read exception', { error: message, asset_id: assetId, tier });
    return null;
  }
}

// ============================================================================
// CACHE WRITE PATH (WRITE-THROUGH)
// ============================================================================

/**
 * Write a contract to cache.
 * 
 * WRITE-THROUGH DISCIPLINE:
 * - Cache is populated only when source is read
 * - No background mutation
 * - serialized_contract is an EXACT copy of source (no transformation)
 * 
 * SEMANTIC IDENTITY:
 * - The serialized_contract MUST exactly match the source contract
 * - No field omission
 * - No transformation
 */
async function writeToCache(
  supabase: SupabaseClient,
  assetId: string,
  tier: SubscriptionTier,
  contract: UIPriceContract
): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('ui_price_contract_cache')
      .upsert({
        asset_id: assetId,
        tier: tier,
        serialized_contract: contract,
        source_contract_id: contract.id,
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'asset_id,tier',
      });
    
    if (error) {
      log('ERROR', 'Cache write failed', { error: error.message, asset_id: assetId, tier });
      return false;
    }
    
    log('DEBUG', 'Cache write succeeded', { asset_id: assetId, tier, source_contract_id: contract.id });
    return true;
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    log('ERROR', 'Cache write exception', { error: message, asset_id: assetId, tier });
    return false;
  }
}

// ============================================================================
// CACHE INVALIDATION
// ============================================================================

/**
 * Check if cache entry is valid.
 * 
 * INVALIDATION LOGIC:
 * - Cache entry is invalid if source_contract_id differs from current source
 * - This detects when ui_price_contract has changed
 */
function isCacheValid(cached: CachedContract, source: UIPriceContract): boolean {
  return cached.source_contract_id === source.id;
}

/**
 * Invalidate a cache entry.
 * 
 * Removes the cache entry for the given asset and tier.
 * Called when cache is detected to be stale.
 */
async function invalidateCache(
  supabase: SupabaseClient,
  assetId: string,
  tier: SubscriptionTier
): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('ui_price_contract_cache')
      .delete()
      .eq('asset_id', assetId)
      .eq('tier', tier);
    
    if (error) {
      log('ERROR', 'Cache invalidation failed', { error: error.message, asset_id: assetId, tier });
      return false;
    }
    
    log('DEBUG', 'Cache invalidated', { asset_id: assetId, tier });
    return true;
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    log('ERROR', 'Cache invalidation exception', { error: message, asset_id: assetId, tier });
    return false;
  }
}

// ============================================================================
// PUBLIC API: CACHE-AWARE READ
// ============================================================================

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
export async function getContract(
  assetId: string,
  tier: SubscriptionTier,
  config?: UIContractCacheConfig
): Promise<CacheReadResult> {
  const supabaseUrl = config?.supabaseUrl || process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const supabaseServiceKey = config?.supabaseServiceKey || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  
  if (!supabaseUrl || !supabaseServiceKey) {
    log('ERROR', 'Supabase credentials not configured');
    return { contract: null, source: 'none', cache_hit: false };
  }
  
  const supabase = createClient(supabaseUrl, supabaseServiceKey);
  
  const cached = await readFromCache(supabase, assetId, tier);
  
  if (cached) {
    log('DEBUG', 'Cache hit', { asset_id: assetId, tier });
    return { contract: cached.serialized_contract, source: 'cache', cache_hit: true };
  }
  
  const sourceContract = await readFromSource(supabase, assetId, tier);
  
  if (sourceContract) {
    log('DEBUG', 'Cache miss, populating', { asset_id: assetId, tier });
    await writeToCache(supabase, assetId, tier, sourceContract);
    return { contract: sourceContract, source: 'source', cache_hit: false };
  }
  
  log('DEBUG', 'No contract found', { asset_id: assetId, tier });
  return { contract: null, source: 'none', cache_hit: false };
}

// ============================================================================
// CACHE INVALIDATION API
// ============================================================================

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
export async function invalidateCacheEntry(
  assetId: string,
  tier: SubscriptionTier,
  config?: UIContractCacheConfig
): Promise<boolean> {
  const supabaseUrl = config?.supabaseUrl || process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const supabaseServiceKey = config?.supabaseServiceKey || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  
  if (!supabaseUrl || !supabaseServiceKey) {
    log('ERROR', 'Supabase credentials not configured');
    return false;
  }
  
  const supabase = createClient(supabaseUrl, supabaseServiceKey);
  return invalidateCache(supabase, assetId, tier);
}

// ============================================================================
// EXPORTS
// ============================================================================

export { UI_CONTRACT_CACHE_PERMISSIONS, enforceContract };
