/**
 * LIQUIDITY DECAY ENGINE
 * 
 * Makes time, stress, and attention matter in markets.
 * Liquidity is not binary — it decays continuously.
 * 
 * Core Formula:
 * EffectiveLiquidity(t) = BaseLiquidity × TimeDecay(t) × StressDecay(t) × AttentionFactor(t)
 * 
 * State Derivation (thresholds):
 * - LIVE: Liquidity >= 70%
 * - THIN: Liquidity >= 40%
 * - INDICATIVE: Liquidity >= 20%
 * - STALE: Liquidity >= 5%
 * - CLOSED: Market closed OR Liquidity < 5%
 */

import { TickerGrammarService, ParsedTicker, AssetClass } from '../ticker/tickerGrammarService';

export type PriceConfidenceState = 'LIVE' | 'THIN' | 'INDICATIVE' | 'STALE' | 'CLOSED';

export type GlobalStressState = 
  | 'NORMAL'
  | 'VOLATILITY_SHOCK'
  | 'LIQUIDITY_STRESS'
  | 'SYSTEMIC_EVENT'
  | 'SCARRED';

export interface AssetLiquidity {
  ticker: string;
  assetClass: AssetClass;
  baseLiquidity: number;
  effectiveLiquidity: number;
  timeDecay: number;
  stressDecay: number;
  attentionFactor: number;
  state: PriceConfidenceState;
  lastTradeAt: Date | null;
  lastNewsAt: Date | null;
  marketOpen: boolean;
  decayStartedAt: Date;
  updatedAt: Date;
}

export interface NewsAttention {
  ticker: string;
  weight: number;
  appliedAt: Date;
  expiresAt: Date;
}

const TIME_DECAY_HALF_LIVES: Record<AssetClass, number> = {
  [AssetClass.EQ]: 6,
  [AssetClass.OP]: 2,
  [AssetClass.FT]: 3,
  [AssetClass.BD]: 8,
  [AssetClass.SP]: 12,
  [AssetClass.CM]: 4,
  [AssetClass.FD]: 6,
  [AssetClass.WR]: 6,
  [AssetClass.SW]: 4,
  [AssetClass.NC]: 10,
  [AssetClass.NW]: 10,
  [AssetClass.NL]: 10,
  [AssetClass.NT]: 10,
};

const STRESS_MULTIPLIERS: Record<GlobalStressState, number> = {
  NORMAL: 1.00,
  VOLATILITY_SHOCK: 0.85,
  LIQUIDITY_STRESS: 0.60,
  SYSTEMIC_EVENT: 0.30,
  SCARRED: 0.75,
};

const STATE_THRESHOLDS = {
  LIVE: 0.70,
  THIN: 0.40,
  INDICATIVE: 0.20,
  STALE: 0.05,
};

const ATTENTION_DECAY_HALF_LIFE_MINUTES = 90;

const liquidityRegistry: Map<string, AssetLiquidity> = new Map();
const newsAttentionRegistry: Map<string, NewsAttention[]> = new Map();
let currentStressState: GlobalStressState = 'NORMAL';

export function getHalfLifeHours(assetClass: AssetClass): number {
  return TIME_DECAY_HALF_LIVES[assetClass] || 6;
}

export function calculateTimeDecay(
  hoursElapsed: number,
  assetClass: AssetClass
): number {
  const halfLife = TIME_DECAY_HALF_LIVES[assetClass];
  return Math.exp(-Math.LN2 * hoursElapsed / halfLife);
}

export function calculateStressDecay(stressState: GlobalStressState): number {
  return STRESS_MULTIPLIERS[stressState];
}

export function calculateAttentionFactor(
  attentions: NewsAttention[],
  now: Date = new Date()
): number {
  if (!attentions || attentions.length === 0) {
    return 1.0;
  }

  let totalBoost = 0;
  const halfLifeMs = ATTENTION_DECAY_HALF_LIFE_MINUTES * 60 * 1000;

  for (const attention of attentions) {
    if (now > attention.expiresAt) continue;
    
    const elapsedMs = now.getTime() - attention.appliedAt.getTime();
    const decay = Math.exp(-Math.LN2 * elapsedMs / halfLifeMs);
    totalBoost += attention.weight * decay;
  }

  return 1.0 + totalBoost;
}

export function calculateEffectiveLiquidity(
  baseLiquidity: number,
  timeDecay: number,
  stressDecay: number,
  attentionFactor: number
): number {
  return baseLiquidity * timeDecay * stressDecay * attentionFactor;
}

export function deriveState(
  effectiveLiquidity: number,
  marketOpen: boolean
): PriceConfidenceState {
  if (!marketOpen) {
    return 'CLOSED';
  }

  if (effectiveLiquidity >= STATE_THRESHOLDS.LIVE) {
    return 'LIVE';
  } else if (effectiveLiquidity >= STATE_THRESHOLDS.THIN) {
    return 'THIN';
  } else if (effectiveLiquidity >= STATE_THRESHOLDS.INDICATIVE) {
    return 'INDICATIVE';
  } else if (effectiveLiquidity >= STATE_THRESHOLDS.STALE) {
    return 'STALE';
  } else {
    return 'CLOSED';
  }
}

export function initializeAssetLiquidity(
  ticker: string,
  baseLiquidity: number = 1.0,
  marketOpen: boolean = true
): AssetLiquidity | null {
  const parsed = TickerGrammarService.parse(ticker);
  if (!parsed || !parsed.isValid) {
    return null;
  }

  const now = new Date();
  const assetClass = parsed.assetClass;

  const liquidity: AssetLiquidity = {
    ticker,
    assetClass,
    baseLiquidity,
    effectiveLiquidity: baseLiquidity,
    timeDecay: 1.0,
    stressDecay: STRESS_MULTIPLIERS[currentStressState],
    attentionFactor: 1.0,
    state: marketOpen ? 'LIVE' : 'CLOSED',
    lastTradeAt: now,
    lastNewsAt: null,
    marketOpen,
    decayStartedAt: now,
    updatedAt: now,
  };

  liquidityRegistry.set(ticker, liquidity);
  return liquidity;
}

export function updateAssetLiquidity(
  ticker: string,
  now: Date = new Date()
): AssetLiquidity | null {
  let liquidity = liquidityRegistry.get(ticker);
  
  if (!liquidity) {
    liquidity = initializeAssetLiquidity(ticker);
    if (!liquidity) return null;
  }

  const hoursElapsed = (now.getTime() - liquidity.decayStartedAt.getTime()) / (1000 * 60 * 60);
  
  const timeDecay = calculateTimeDecay(hoursElapsed, liquidity.assetClass);
  const stressDecay = calculateStressDecay(currentStressState);
  const attentions = newsAttentionRegistry.get(ticker) || [];
  const attentionFactor = calculateAttentionFactor(attentions, now);
  
  const effectiveLiquidity = calculateEffectiveLiquidity(
    liquidity.baseLiquidity,
    timeDecay,
    stressDecay,
    attentionFactor
  );
  
  const state = deriveState(effectiveLiquidity, liquidity.marketOpen);

  liquidity.timeDecay = timeDecay;
  liquidity.stressDecay = stressDecay;
  liquidity.attentionFactor = attentionFactor;
  liquidity.effectiveLiquidity = effectiveLiquidity;
  liquidity.state = state;
  liquidity.updatedAt = now;

  liquidityRegistry.set(ticker, liquidity);
  return liquidity;
}

export function recordTrade(ticker: string): AssetLiquidity | null {
  let liquidity = liquidityRegistry.get(ticker);
  
  if (!liquidity) {
    liquidity = initializeAssetLiquidity(ticker);
    if (!liquidity) return null;
  }

  const now = new Date();
  liquidity.lastTradeAt = now;
  liquidity.decayStartedAt = now;
  liquidity.baseLiquidity = Math.min(1.0, liquidity.baseLiquidity + 0.1);
  
  liquidityRegistry.set(ticker, liquidity);
  return updateAssetLiquidity(ticker, now);
}

export function applyNewsAttention(
  ticker: string,
  weight: number,
  durationMinutes: number = 180
): NewsAttention {
  const now = new Date();
  const attention: NewsAttention = {
    ticker,
    weight,
    appliedAt: now,
    expiresAt: new Date(now.getTime() + durationMinutes * 60 * 1000),
  };

  const existing = newsAttentionRegistry.get(ticker) || [];
  existing.push(attention);
  newsAttentionRegistry.set(ticker, existing);

  let liquidity = liquidityRegistry.get(ticker);
  if (liquidity) {
    liquidity.lastNewsAt = now;
    liquidityRegistry.set(ticker, liquidity);
  }

  updateAssetLiquidity(ticker, now);
  return attention;
}

export function cleanupExpiredAttention(now: Date = new Date()): number {
  let cleaned = 0;
  
  for (const [ticker, attentions] of newsAttentionRegistry.entries()) {
    const active = attentions.filter(a => now <= a.expiresAt);
    if (active.length < attentions.length) {
      cleaned += attentions.length - active.length;
      if (active.length === 0) {
        newsAttentionRegistry.delete(ticker);
      } else {
        newsAttentionRegistry.set(ticker, active);
      }
    }
  }
  
  return cleaned;
}

export function setGlobalStressState(state: GlobalStressState): void {
  currentStressState = state;
  
  for (const ticker of liquidityRegistry.keys()) {
    updateAssetLiquidity(ticker);
  }
}

export function getGlobalStressState(): GlobalStressState {
  return currentStressState;
}

export function setMarketOpen(ticker: string, open: boolean): AssetLiquidity | null {
  const liquidity = liquidityRegistry.get(ticker);
  if (!liquidity) return null;

  liquidity.marketOpen = open;
  
  if (open) {
    liquidity.decayStartedAt = new Date();
    liquidity.baseLiquidity = 1.0;
  }
  
  liquidityRegistry.set(ticker, liquidity);
  return updateAssetLiquidity(ticker);
}

export function getAssetLiquidity(ticker: string): AssetLiquidity | null {
  return updateAssetLiquidity(ticker);
}

export function getAssetsByState(state: PriceConfidenceState): AssetLiquidity[] {
  const result: AssetLiquidity[] = [];
  
  for (const ticker of liquidityRegistry.keys()) {
    const liquidity = updateAssetLiquidity(ticker);
    if (liquidity && liquidity.state === state) {
      result.push(liquidity);
    }
  }
  
  return result;
}

export function getLiquidityStats(): {
  total: number;
  byState: Record<PriceConfidenceState, number>;
  byClass: Record<AssetClass, number>;
  averageEffectiveLiquidity: number;
  stressState: GlobalStressState;
} {
  const byState: Record<PriceConfidenceState, number> = {
    LIVE: 0,
    THIN: 0,
    INDICATIVE: 0,
    STALE: 0,
    CLOSED: 0,
  };

  const byClass: Record<AssetClass, number> = {
    [AssetClass.EQ]: 0, [AssetClass.OP]: 0, [AssetClass.FT]: 0, 
    [AssetClass.BD]: 0, [AssetClass.SP]: 0, [AssetClass.CM]: 0, 
    [AssetClass.FD]: 0, [AssetClass.WR]: 0, [AssetClass.SW]: 0,
    [AssetClass.NC]: 0, [AssetClass.NW]: 0, [AssetClass.NL]: 0, [AssetClass.NT]: 0,
  };

  let totalLiquidity = 0;
  let count = 0;

  for (const ticker of liquidityRegistry.keys()) {
    const liquidity = updateAssetLiquidity(ticker);
    if (liquidity) {
      byState[liquidity.state]++;
      byClass[liquidity.assetClass]++;
      totalLiquidity += liquidity.effectiveLiquidity;
      count++;
    }
  }

  return {
    total: count,
    byState,
    byClass,
    averageEffectiveLiquidity: count > 0 ? totalLiquidity / count : 0,
    stressState: currentStressState,
  };
}

export function decayAllAssets(now: Date = new Date()): number {
  let updated = 0;
  
  for (const ticker of liquidityRegistry.keys()) {
    updateAssetLiquidity(ticker, now);
    updated++;
  }
  
  cleanupExpiredAttention(now);
  return updated;
}

export function resetEngine(): void {
  liquidityRegistry.clear();
  newsAttentionRegistry.clear();
  currentStressState = 'NORMAL';
}

export function getRegisteredTickers(): string[] {
  return Array.from(liquidityRegistry.keys());
}

export function removeAsset(ticker: string): boolean {
  newsAttentionRegistry.delete(ticker);
  return liquidityRegistry.delete(ticker);
}

export const LiquidityDecayEngine = {
  getHalfLifeHours,
  calculateTimeDecay,
  calculateStressDecay,
  calculateAttentionFactor,
  calculateEffectiveLiquidity,
  deriveState,
  initializeAssetLiquidity,
  updateAssetLiquidity,
  recordTrade,
  applyNewsAttention,
  cleanupExpiredAttention,
  setGlobalStressState,
  getGlobalStressState,
  setMarketOpen,
  getAssetLiquidity,
  getAssetsByState,
  getLiquidityStats,
  decayAllAssets,
  resetEngine,
  getRegisteredTickers,
  removeAsset,
  STATE_THRESHOLDS,
  TIME_DECAY_HALF_LIVES,
  STRESS_MULTIPLIERS,
};

export default LiquidityDecayEngine;
