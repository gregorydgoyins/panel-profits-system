/**
 * PHASE 15 — MARKET ECOLOGY
 * 
 * "I was right" still loses to "Everyone tried to sell at once."
 * 
 * This is the last structural phase.
 * Phase 15 adds player-to-player interaction effects.
 * 
 * What it adds:
 * - Crowding effects (too many players in same position)
 * - Liquidity pools (thin vs thick markets)
 * - Price discovery under stress (slippage, bid collapse)
 * - Exit cascades and momentum
 */

export const PHASE_15_ENABLED = true;

// ═══════════════════════════════════════════════════════════════════════════
// LIQUIDITY STATE
// ═══════════════════════════════════════════════════════════════════════════

export type LiquidityState = 'DEEP' | 'NORMAL' | 'THIN' | 'STRESSED' | 'LOCKED';

export const LIQUIDITY_PARAMS = {
  DEEP_SLIPPAGE: 0.1,
  NORMAL_SLIPPAGE: 0.5,
  THIN_SLIPPAGE: 2.0,
  STRESSED_SLIPPAGE: 5.0,
  LOCKED_SLIPPAGE: 15.0,
  
  CROWD_THRESHOLD_WARNING: 5,
  CROWD_THRESHOLD_CRITICAL: 10,
  CROWD_SLIPPAGE_MULTIPLIER: 0.3,
  
  EXIT_CASCADE_THRESHOLD: 3,
  CASCADE_MOMENTUM_DECAY: 0.8
} as const;

// ═══════════════════════════════════════════════════════════════════════════
// MARKET DEPTH
// ═══════════════════════════════════════════════════════════════════════════

export interface DepthLevel {
  price: number;
  size: number;
  cumulativeSize: number;
}

export interface OrderBook {
  exposureId: string;
  bids: DepthLevel[];
  asks: DepthLevel[];
  midPrice: number;
  spread: number;
  liquidityState: LiquidityState;
}

export function createOrderBook(
  exposureId: string,
  midPrice: number,
  liquidityState: LiquidityState
): OrderBook {
  const spreadPct = getSpreadForState(liquidityState);
  const halfSpread = midPrice * (spreadPct / 100) / 2;
  
  const depthMultiplier = getDepthMultiplier(liquidityState);
  
  const bids: DepthLevel[] = [];
  const asks: DepthLevel[] = [];
  
  let cumBid = 0;
  let cumAsk = 0;
  
  for (let i = 0; i < 3; i++) {
    const bidPrice = midPrice - halfSpread - (i * midPrice * 0.005);
    const askPrice = midPrice + halfSpread + (i * midPrice * 0.005);
    const size = (100 - i * 20) * depthMultiplier;
    
    cumBid += size;
    cumAsk += size;
    
    bids.push({ price: bidPrice, size, cumulativeSize: cumBid });
    asks.push({ price: askPrice, size, cumulativeSize: cumAsk });
  }
  
  return {
    exposureId,
    bids,
    asks,
    midPrice,
    spread: spreadPct,
    liquidityState
  };
}

function getSpreadForState(state: LiquidityState): number {
  switch (state) {
    case 'DEEP': return 0.5;
    case 'NORMAL': return 1.0;
    case 'THIN': return 2.5;
    case 'STRESSED': return 5.0;
    case 'LOCKED': return 15.0;
  }
}

function getDepthMultiplier(state: LiquidityState): number {
  switch (state) {
    case 'DEEP': return 2.0;
    case 'NORMAL': return 1.0;
    case 'THIN': return 0.4;
    case 'STRESSED': return 0.15;
    case 'LOCKED': return 0.02;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// CROWDING ANALYSIS
// ═══════════════════════════════════════════════════════════════════════════

export interface CrowdingAnalysis {
  exposureId: string;
  holdersCount: number;
  aggregateWeight: number;
  crowdingLevel: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
  slippageMultiplier: number;
  exitRisk: number;
}

export function analyzeCrowding(
  exposureId: string,
  holdersCount: number,
  aggregateWeight: number
): CrowdingAnalysis {
  let crowdingLevel: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL' = 'LOW';
  let slippageMultiplier = 1.0;
  
  if (holdersCount >= LIQUIDITY_PARAMS.CROWD_THRESHOLD_CRITICAL) {
    crowdingLevel = 'CRITICAL';
    slippageMultiplier = 1 + (holdersCount * LIQUIDITY_PARAMS.CROWD_SLIPPAGE_MULTIPLIER);
  } else if (holdersCount >= LIQUIDITY_PARAMS.CROWD_THRESHOLD_WARNING) {
    crowdingLevel = 'HIGH';
    slippageMultiplier = 1 + (holdersCount * LIQUIDITY_PARAMS.CROWD_SLIPPAGE_MULTIPLIER * 0.5);
  } else if (holdersCount >= 3) {
    crowdingLevel = 'MODERATE';
    slippageMultiplier = 1.2;
  }
  
  const exitRisk = Math.min(1, (holdersCount / LIQUIDITY_PARAMS.CROWD_THRESHOLD_CRITICAL) * 
    (aggregateWeight / 100));
  
  return {
    exposureId,
    holdersCount,
    aggregateWeight,
    crowdingLevel,
    slippageMultiplier,
    exitRisk
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// SLIPPAGE CALCULATION
// ═══════════════════════════════════════════════════════════════════════════

export interface SlippageResult {
  requestedSize: number;
  executedSize: number;
  averagePrice: number;
  slippagePct: number;
  priceImpact: number;
  partialFill: boolean;
}

export function calculateSlippage(
  orderBook: OrderBook,
  size: number,
  isSell: boolean,
  crowding: CrowdingAnalysis
): SlippageResult {
  const levels = isSell ? orderBook.bids : orderBook.asks;
  
  let remaining = size;
  let totalCost = 0;
  let filledSize = 0;
  
  for (const level of levels) {
    const fillAtLevel = Math.min(remaining, level.size);
    totalCost += fillAtLevel * level.price;
    filledSize += fillAtLevel;
    remaining -= fillAtLevel;
    
    if (remaining <= 0) break;
  }
  
  const partialFill = remaining > 0;
  const averagePrice = filledSize > 0 ? totalCost / filledSize : orderBook.midPrice;
  
  let slippagePct = Math.abs((averagePrice - orderBook.midPrice) / orderBook.midPrice) * 100;
  slippagePct *= crowding.slippageMultiplier;
  
  const priceImpact = isSell ? -slippagePct : slippagePct;
  
  return {
    requestedSize: size,
    executedSize: filledSize,
    averagePrice,
    slippagePct,
    priceImpact,
    partialFill
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// EXIT CASCADE
// ═══════════════════════════════════════════════════════════════════════════

export interface CascadeEvent {
  tick: number;
  triggeredBy: string;
  sellers: string[];
  priceImpact: number;
  liquidityStateAfter: LiquidityState;
}

export interface CascadeSimulation {
  initialState: LiquidityState;
  events: CascadeEvent[];
  finalState: LiquidityState;
  totalPriceImpact: number;
  cascadeDepth: number;
}

export function simulateExitCascade(
  exposureId: string,
  initialTrigger: string,
  playerPositions: Map<string, number>,
  initialState: LiquidityState
): CascadeSimulation {
  const events: CascadeEvent[] = [];
  let currentState = initialState;
  let totalImpact = 0;
  let momentum = 1.0;
  
  const remainingPlayers = new Map(playerPositions);
  remainingPlayers.delete(initialTrigger);
  
  const firstSellers = [initialTrigger];
  const firstImpact = getBaseSlippage(currentState) * momentum;
  totalImpact += firstImpact;
  
  currentState = degradeLiquidity(currentState);
  
  events.push({
    tick: 1,
    triggeredBy: initialTrigger,
    sellers: firstSellers,
    priceImpact: firstImpact,
    liquidityStateAfter: currentState
  });
  
  let tick = 2;
  while (remainingPlayers.size > 0 && currentState !== 'LOCKED') {
    momentum *= LIQUIDITY_PARAMS.CASCADE_MOMENTUM_DECAY;
    
    const panicThreshold = 0.3 + (tick * 0.1);
    const panickers: string[] = [];
    
    for (const [player, weight] of remainingPlayers) {
      const panicProbability = (totalImpact / 10) * (weight / 20);
      if (panicProbability > panicThreshold || tick > 5) {
        panickers.push(player);
      }
    }
    
    if (panickers.length === 0) break;
    
    for (const p of panickers) {
      remainingPlayers.delete(p);
    }
    
    const tickImpact = getBaseSlippage(currentState) * momentum * panickers.length * 0.5;
    totalImpact += tickImpact;
    
    if (panickers.length >= LIQUIDITY_PARAMS.EXIT_CASCADE_THRESHOLD) {
      currentState = degradeLiquidity(currentState);
    }
    
    events.push({
      tick,
      triggeredBy: 'cascade',
      sellers: panickers,
      priceImpact: tickImpact,
      liquidityStateAfter: currentState
    });
    
    tick++;
    if (tick > 10) break;
  }
  
  return {
    initialState,
    events,
    finalState: currentState,
    totalPriceImpact: totalImpact,
    cascadeDepth: events.length
  };
}

function getBaseSlippage(state: LiquidityState): number {
  switch (state) {
    case 'DEEP': return LIQUIDITY_PARAMS.DEEP_SLIPPAGE;
    case 'NORMAL': return LIQUIDITY_PARAMS.NORMAL_SLIPPAGE;
    case 'THIN': return LIQUIDITY_PARAMS.THIN_SLIPPAGE;
    case 'STRESSED': return LIQUIDITY_PARAMS.STRESSED_SLIPPAGE;
    case 'LOCKED': return LIQUIDITY_PARAMS.LOCKED_SLIPPAGE;
  }
}

function degradeLiquidity(state: LiquidityState): LiquidityState {
  switch (state) {
    case 'DEEP': return 'NORMAL';
    case 'NORMAL': return 'THIN';
    case 'THIN': return 'STRESSED';
    case 'STRESSED': return 'LOCKED';
    case 'LOCKED': return 'LOCKED';
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// PRICE DISCOVERY UNDER STRESS
// ═══════════════════════════════════════════════════════════════════════════

export interface StressedPriceResult {
  fairValue: number;
  stressedPrice: number;
  discount: number;
  recoveryTimeEstimate: number;
  bidCollapseRisk: boolean;
}

export function calculateStressedPrice(
  fairValue: number,
  liquidityState: LiquidityState,
  crowding: CrowdingAnalysis,
  cascade: CascadeSimulation | null
): StressedPriceResult {
  let discount = getBaseSlippage(liquidityState);
  
  discount *= crowding.slippageMultiplier;
  
  if (cascade) {
    discount += cascade.totalPriceImpact;
  }
  
  discount = Math.min(discount, 50);
  
  const stressedPrice = fairValue * (1 - discount / 100);
  
  const recoveryDays = Math.ceil(discount * 2);
  
  const bidCollapseRisk = liquidityState === 'STRESSED' || liquidityState === 'LOCKED';
  
  return {
    fairValue,
    stressedPrice,
    discount,
    recoveryTimeEstimate: recoveryDays,
    bidCollapseRisk
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// MARKET STATE
// ═══════════════════════════════════════════════════════════════════════════

export interface MarketState {
  exposureId: string;
  orderBook: OrderBook;
  crowding: CrowdingAnalysis;
  recentCascade: CascadeSimulation | null;
  stressedPrice: StressedPriceResult | null;
}

export function analyzeMarket(
  exposureId: string,
  midPrice: number,
  liquidityState: LiquidityState,
  playerPositions: Map<string, number>
): MarketState {
  const orderBook = createOrderBook(exposureId, midPrice, liquidityState);
  
  let aggregateWeight = 0;
  for (const weight of playerPositions.values()) {
    aggregateWeight += weight;
  }
  
  const crowding = analyzeCrowding(exposureId, playerPositions.size, aggregateWeight);
  
  return {
    exposureId,
    orderBook,
    crowding,
    recentCascade: null,
    stressedPrice: null
  };
}
