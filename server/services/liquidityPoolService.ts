/**
 * PANEL PROFITS — LIQUIDITY POOL SERVICE
 * 
 * Constant-product AMM for crypto pairs.
 * Senior Partner domain ONLY.
 * 
 * RULES:
 * - Two crypto assets only
 * - Constant-product (x * y = k)
 * - No leverage, no yield, no rescue
 * - Once live, belongs to the market
 * - No post-launch parameter changes
 * 
 * TIER ENFORCEMENT:
 * Senior Partners ONLY via "Unbacked Asset Stewardship" ability
 */

import * as stenographer from './observation/stenographer';
import { PlayerTier, CryptoAsset, getCryptoAsset } from './cryptoService';

// ========================================
// LIQUIDITY POOL TYPES
// ========================================

export type PoolStatus =
  | 'active'
  | 'drained'
  | 'collapsed';

export interface LiquidityPool {
  id: string;
  asset1Id: string;
  asset2Id: string;
  asset1Symbol: string;
  asset2Symbol: string;
  reserve1: number;           // Amount of asset1 in pool
  reserve2: number;           // Amount of asset2 in pool
  k: number;                  // Constant product (reserve1 * reserve2)
  stewardId: string;          // Senior Partner who created it
  firmId?: string;
  createdAt: Date;
  lastSwapAt: Date | null;
  swapCount: number;
  status: PoolStatus;
  readonly: true;
}

export interface SwapResult {
  poolId: string;
  assetIn: string;
  amountIn: number;
  assetOut: string;
  amountOut: number;
  newReserve1: number;
  newReserve2: number;
  priceImpact: number;        // Slippage percentage
  success: boolean;
}

// ========================================
// LIQUIDITY POOL REGISTRY
// ========================================

const liquidityPools: Map<string, LiquidityPool> = new Map();

// ========================================
// POOL CREATION (SENIOR PARTNER ONLY)
// ========================================

export interface CreatePoolParams {
  asset1Id: string;
  asset2Id: string;
  initialReserve1: number;
  initialReserve2: number;
  stewardId: string;
  firmId?: string;
}

export interface CreatePoolResult {
  success: boolean;
  pool?: LiquidityPool;
  error?: string;
}

export function createLiquidityPool(params: CreatePoolParams): CreatePoolResult {
  const asset1 = getCryptoAsset(params.asset1Id);
  const asset2 = getCryptoAsset(params.asset2Id);
  
  if (!asset1) {
    return { success: false, error: `Asset ${params.asset1Id} not found` };
  }
  
  if (!asset2) {
    return { success: false, error: `Asset ${params.asset2Id} not found` };
  }
  
  if (params.asset1Id === params.asset2Id) {
    return { success: false, error: 'Pool requires two different assets' };
  }
  
  if (params.initialReserve1 <= 0 || params.initialReserve2 <= 0) {
    return { success: false, error: 'Initial reserves must be positive' };
  }
  
  const id = `POOL-${asset1.symbol}-${asset2.symbol}-${Date.now()}`;
  const k = params.initialReserve1 * params.initialReserve2;
  
  const pool: LiquidityPool = {
    id,
    asset1Id: params.asset1Id,
    asset2Id: params.asset2Id,
    asset1Symbol: asset1.symbol,
    asset2Symbol: asset2.symbol,
    reserve1: params.initialReserve1,
    reserve2: params.initialReserve2,
    k,
    stewardId: params.stewardId,
    firmId: params.firmId,
    createdAt: new Date(),
    lastSwapAt: null,
    swapCount: 0,
    status: 'active',
    readonly: true,
  };
  
  liquidityPools.set(id, pool);
  
  stenographer.recordPoolCreation(
    id,
    asset1.symbol,
    asset2.symbol,
    params.stewardId
  );
  
  return { success: true, pool: { ...pool } };
}

export function getLiquidityPool(id: string): LiquidityPool | null {
  const pool = liquidityPools.get(id);
  return pool ? { ...pool } : null;
}

export function getAllLiquidityPools(): LiquidityPool[] {
  return Array.from(liquidityPools.values()).map(p => ({ ...p }));
}

export function getPoolsBySteward(stewardId: string): LiquidityPool[] {
  return Array.from(liquidityPools.values())
    .filter(p => p.stewardId === stewardId)
    .map(p => ({ ...p }));
}

// ========================================
// CONSTANT-PRODUCT AMM MECHANICS
// ========================================

export function calculateSwapOutput(
  reserveIn: number,
  reserveOut: number,
  amountIn: number
): number {
  const newReserveIn = reserveIn + amountIn;
  const newReserveOut = (reserveIn * reserveOut) / newReserveIn;
  return reserveOut - newReserveOut;
}

export function calculatePriceImpact(
  reserveIn: number,
  amountIn: number
): number {
  return amountIn / (reserveIn + amountIn);
}

export function executeSwap(
  poolId: string,
  assetInId: string,
  amountIn: number
): SwapResult {
  const pool = liquidityPools.get(poolId);
  
  if (!pool) {
    return {
      poolId,
      assetIn: assetInId,
      amountIn,
      assetOut: '',
      amountOut: 0,
      newReserve1: 0,
      newReserve2: 0,
      priceImpact: 0,
      success: false,
    };
  }
  
  if (pool.status !== 'active') {
    return {
      poolId,
      assetIn: assetInId,
      amountIn,
      assetOut: '',
      amountOut: 0,
      newReserve1: pool.reserve1,
      newReserve2: pool.reserve2,
      priceImpact: 0,
      success: false,
    };
  }
  
  const isAsset1In = assetInId === pool.asset1Id;
  const isAsset2In = assetInId === pool.asset2Id;
  
  if (!isAsset1In && !isAsset2In) {
    return {
      poolId,
      assetIn: assetInId,
      amountIn,
      assetOut: '',
      amountOut: 0,
      newReserve1: pool.reserve1,
      newReserve2: pool.reserve2,
      priceImpact: 0,
      success: false,
    };
  }
  
  const reserveIn = isAsset1In ? pool.reserve1 : pool.reserve2;
  const reserveOut = isAsset1In ? pool.reserve2 : pool.reserve1;
  const assetOutId = isAsset1In ? pool.asset2Id : pool.asset1Id;
  const assetOutSymbol = isAsset1In ? pool.asset2Symbol : pool.asset1Symbol;
  const assetInSymbol = isAsset1In ? pool.asset1Symbol : pool.asset2Symbol;
  
  const amountOut = calculateSwapOutput(reserveIn, reserveOut, amountIn);
  const priceImpact = calculatePriceImpact(reserveIn, amountIn);
  
  if (amountOut >= reserveOut) {
    return {
      poolId,
      assetIn: assetInId,
      amountIn,
      assetOut: assetOutId,
      amountOut: 0,
      newReserve1: pool.reserve1,
      newReserve2: pool.reserve2,
      priceImpact: 1.0,
      success: false,
    };
  }
  
  const newReserveIn = reserveIn + amountIn;
  const newReserveOut = reserveOut - amountOut;
  
  const newReserve1 = isAsset1In ? newReserveIn : newReserveOut;
  const newReserve2 = isAsset1In ? newReserveOut : newReserveIn;
  
  const updatedPool: LiquidityPool = {
    ...pool,
    reserve1: newReserve1,
    reserve2: newReserve2,
    lastSwapAt: new Date(),
    swapCount: pool.swapCount + 1,
    status: (newReserve1 < 0.01 || newReserve2 < 0.01) ? 'drained' : 'active',
  };
  
  liquidityPools.set(poolId, updatedPool);
  
  stenographer.recordPoolSwap(
    poolId,
    assetInSymbol,
    amountIn,
    assetOutSymbol,
    amountOut
  );
  
  if (updatedPool.status === 'drained') {
    const remainingAsset = newReserve1 >= newReserve2 ? pool.asset1Symbol : pool.asset2Symbol;
    const remainingAmount = Math.max(newReserve1, newReserve2);
    stenographer.recordPoolDrained(poolId, remainingAsset, remainingAmount);
  }
  
  return {
    poolId,
    assetIn: assetInId,
    amountIn,
    assetOut: assetOutId,
    amountOut,
    newReserve1,
    newReserve2,
    priceImpact,
    success: true,
  };
}

// ========================================
// LIQUIDITY MANAGEMENT
// ========================================

export function addLiquidity(
  poolId: string,
  amount1: number,
  amount2: number
): LiquidityPool | null {
  const pool = liquidityPools.get(poolId);
  if (!pool) return null;
  
  if (pool.status === 'collapsed') {
    return { ...pool };
  }
  
  const newReserve1 = pool.reserve1 + amount1;
  const newReserve2 = pool.reserve2 + amount2;
  
  const updatedPool: LiquidityPool = {
    ...pool,
    reserve1: newReserve1,
    reserve2: newReserve2,
    k: newReserve1 * newReserve2,
    status: 'active',
  };
  
  liquidityPools.set(poolId, updatedPool);
  
  stenographer.recordPoolLiquidity(
    poolId,
    'added',
    amount1,
    pool.asset1Symbol,
    amount2,
    pool.asset2Symbol
  );
  
  return { ...updatedPool };
}

export function removeLiquidity(
  poolId: string,
  amount1: number,
  amount2: number
): LiquidityPool | null {
  const pool = liquidityPools.get(poolId);
  if (!pool) return null;
  
  const newReserve1 = Math.max(0, pool.reserve1 - amount1);
  const newReserve2 = Math.max(0, pool.reserve2 - amount2);
  
  const updatedPool: LiquidityPool = {
    ...pool,
    reserve1: newReserve1,
    reserve2: newReserve2,
    k: newReserve1 * newReserve2,
    status: (newReserve1 < 0.01 || newReserve2 < 0.01) ? 'drained' : pool.status,
  };
  
  liquidityPools.set(poolId, updatedPool);
  
  stenographer.recordPoolLiquidity(
    poolId,
    'removed',
    amount1,
    pool.asset1Symbol,
    amount2,
    pool.asset2Symbol
  );
  
  return { ...updatedPool };
}

// ========================================
// POOL FAILURE & COLLAPSE
// ========================================

export function collapsePool(
  poolId: string,
  reason: string
): LiquidityPool | null {
  const pool = liquidityPools.get(poolId);
  if (!pool) return null;
  
  const updatedPool: LiquidityPool = {
    ...pool,
    status: 'collapsed',
  };
  
  liquidityPools.set(poolId, updatedPool);
  
  stenographer.recordPoolCollapse(poolId, reason);
  
  return { ...updatedPool };
}

export function canPoolGoToZero(): true {
  return true;
}

export function poolCollapseTriggersIntervention(): false {
  return false;
}

export function poolCollapseAffectsPartnerStatus(): false {
  return false;
}

// ========================================
// STRUCTURAL ISOLATION
// ========================================

export function poolAffectsPricing(): false {
  return false;
}

export function poolCanBeIndexed(): false {
  return false;
}

export function poolCanBeWrapped(): false {
  return false;
}

export function poolCanBeInsured(): false {
  return false;
}

export function poolCanBeRescued(): false {
  return false;
}

export function validatePoolIsolation(): {
  isolated: true;
  violations: never[];
} {
  return {
    isolated: true,
    violations: [],
  };
}

// ========================================
// POOL RESTRICTIONS
// ========================================

export function poolCanContainCurrency(): false {
  return false;
}

export function poolCanContainBonds(): false {
  return false;
}

export function poolCanContainEquities(): false {
  return false;
}

export function poolCanContainCommodities(): false {
  return false;
}

export function poolRequiresTwoCryptoAssets(): true {
  return true;
}

export function poolAllowsLeverage(): false {
  return false;
}

export function poolProducesYield(): false {
  return false;
}

export function poolAllowsCollateralization(): false {
  return false;
}

export function poolAllowsPostLaunchChanges(): false {
  return false;
}

// ========================================
// RISK WARNINGS (MANDATORY, UNSUPPRESSABLE)
// ========================================

export interface PoolWarning {
  poolId: string;
  warningText: string;
  canBeSuppressed: false;
  displayRequired: true;
}

export function getPoolWarning(poolId: string): PoolWarning {
  return {
    poolId,
    warningText: 'UNBACKED · NO RESCUE · LOSS EXPECTED\nThis liquidity pool has no guarantees.\nPool may drain to zero.\nParticipation is voluntary.',
    canBeSuppressed: false,
    displayRequired: true,
  };
}

// ========================================
// TIER ENFORCEMENT
// ========================================

export function canCreatePool(tier: PlayerTier): boolean {
  return tier === 'senior_partner';
}

export function canManagePool(tier: PlayerTier): boolean {
  return tier === 'senior_partner';
}

export function validatePoolCreationPermission(tier: PlayerTier): {
  allowed: boolean;
  reason: string;
} {
  if (tier === 'senior_partner') {
    return { allowed: true, reason: 'Senior Partner has Unbacked Asset Stewardship ability' };
  }
  
  if (tier === 'agency_owner') {
    return { allowed: false, reason: 'Agency Owners approve but do not operate pools directly' };
  }
  
  return { allowed: false, reason: `${tier} cannot create liquidity pools` };
}

// ========================================
// UTILITY FUNCTIONS
// ========================================

export function clearPoolRegistry(): void {
  liquidityPools.clear();
}

export function getPoolStats(): {
  totalPools: number;
  byStatus: Record<PoolStatus, number>;
  totalSwaps: number;
  totalValueLocked: number;
} {
  const pools = Array.from(liquidityPools.values());
  
  const byStatus: Record<PoolStatus, number> = {
    active: 0,
    drained: 0,
    collapsed: 0,
  };
  
  let totalSwaps = 0;
  let totalValueLocked = 0;
  
  for (const pool of pools) {
    byStatus[pool.status]++;
    totalSwaps += pool.swapCount;
    totalValueLocked += pool.reserve1 + pool.reserve2;
  }
  
  return {
    totalPools: pools.length,
    byStatus,
    totalSwaps,
    totalValueLocked,
  };
}

export function getPoolPrice(poolId: string): {
  price1to2: number;
  price2to1: number;
} | null {
  const pool = liquidityPools.get(poolId);
  if (!pool || pool.reserve1 === 0 || pool.reserve2 === 0) {
    return null;
  }
  
  return {
    price1to2: pool.reserve2 / pool.reserve1,
    price2to1: pool.reserve1 / pool.reserve2,
  };
}
