/**
 * PANEL PROFITS — CANONICAL ASSET PRICING ENGINE
 * DETERMINISTIC · TRACEABLE · REPLAYABLE
 * 
 * NO RANDOM WALK · NO BACKGROUND DRIFT · NO VOLATILITY NOISE
 * Prices move ONLY from explicit trades.
 */

// =============================================
// TIER MODIFIERS (from canonical spec)
// =============================================

export const TIER_LIQUIDITY_MODIFIERS = {
  'I': 1.60,   // Systemic - high liquidity
  'II': 1.15,  // Major - moderate liquidity
  'III': 0.90  // Disruptor - low liquidity
} as const;

export const TIER_PRICE_IMPACT_MODIFIERS = {
  'I': 0.70,   // Systemic - hard to move
  'II': 1.00,  // Major - standard impact
  'III': 1.35  // Disruptor - easy to move
} as const;

export const TIER_VOLATILITY_MODIFIERS = {
  'I': 0.75,   // Systemic - damped swings
  'II': 1.00,  // Major - standard volatility
  'III': 1.40  // Disruptor - amplified swings
} as const;

// =============================================
// COMPETENCY MULTIPLIERS (from canonical spec)
// =============================================

export const COMPETENCY_LIQUIDITY_MULT = {
  primary: 1.25,
  secondary: 1.05,
  weak: 0.85
} as const;

export const COMPETENCY_PRICE_IMPACT_MULT = {
  primary: 0.85,
  secondary: 0.95,
  weak: 1.15
} as const;

export const COMPETENCY_VOLATILITY_MULT = {
  primary: 0.85,
  secondary: 0.95,
  weak: 1.20
} as const;

// =============================================
// ALIGNMENT MODIFIERS
// =============================================

export const ALIGNMENT_MODIFIERS = {
  aligned: 1.10,    // Trade aligns with dominant House
  neutral: 1.00,    // Trade is neutral
  opposed: 0.80     // Trade fights dominant House
} as const;

// =============================================
// TYPES
// =============================================

export type HouseTier = 'I' | 'II' | 'III';
export type Competency = 'primary' | 'secondary' | 'weak';
export type TradeDirection = 1 | -1;  // BUY = +1, SELL = -1
export type Alignment = 'aligned' | 'neutral' | 'opposed';

export interface Trade {
  id: string;
  houseId: string;
  houseTier: HouseTier;
  assetId: string;
  assetClassId: string;
  competency: Competency;
  tradeSize: number;       // Normalized capital units (always positive)
  direction: TradeDirection;
  alignment: Alignment;
  tick: number;
  timestamp: number;
}

export interface TradeImpact {
  tradeId: string;
  houseId: string;
  assetId: string;
  tradeSize: number;
  direction: TradeDirection;
  liquidityModifier: number;
  priceImpactModifier: number;
  volatilityModifier: number;
  alignmentModifier: number;
  impact: number;          // Final calculated impact
}

export interface PriceUpdate {
  assetId: string;
  tick: number;
  previousPrice: number;
  newPrice: number;
  deltaPrice: number;
  tradeImpacts: TradeImpact[];
  dominantHouseId: string | null;
}

// =============================================
// CORE PRICING FUNCTIONS
// =============================================

/**
 * Calculate Liquidity Modifier (LM)
 * LM = HouseTierLM × CompetencyMultiplier
 */
export function calculateLiquidityModifier(tier: HouseTier, competency: Competency): number {
  const baseLM = TIER_LIQUIDITY_MODIFIERS[tier];
  const compMult = COMPETENCY_LIQUIDITY_MULT[competency];
  return Math.round(baseLM * compMult * 1000) / 1000;
}

/**
 * Calculate Price Impact Modifier (PIM)
 * PIM = BasePIM × CompetencyMultiplier
 */
export function calculatePriceImpactModifier(tier: HouseTier, competency: Competency): number {
  const basePIM = TIER_PRICE_IMPACT_MODIFIERS[tier];
  const compMult = COMPETENCY_PRICE_IMPACT_MULT[competency];
  return Math.round(basePIM * compMult * 1000) / 1000;
}

/**
 * Calculate Volatility Modifier (VM)
 * VM = BaseVM × CompetencyMultiplier
 * Disruptor Override: When Tier III active, VM = max(VM, 1.15)
 */
export function calculateVolatilityModifier(
  tier: HouseTier, 
  competency: Competency,
  hasDisruptorActive: boolean = false
): number {
  const baseVM = TIER_VOLATILITY_MODIFIERS[tier];
  const compMult = COMPETENCY_VOLATILITY_MULT[competency];
  let vm = baseVM * compMult;
  
  // Disruptor override rule
  if (hasDisruptorActive) {
    vm = Math.max(vm, 1.15);
  }
  
  return Math.round(vm * 1000) / 1000;
}

/**
 * Calculate single Trade Impact
 * TradeImpact = TradeSize × Direction × LM × PIM × VM × AM
 */
export function calculateTradeImpact(trade: Trade, hasDisruptorActive: boolean = false): TradeImpact {
  const lm = calculateLiquidityModifier(trade.houseTier, trade.competency);
  const pim = calculatePriceImpactModifier(trade.houseTier, trade.competency);
  const vm = calculateVolatilityModifier(trade.houseTier, trade.competency, hasDisruptorActive);
  const am = ALIGNMENT_MODIFIERS[trade.alignment];
  
  // HARD CALCULATION per spec
  const impact = trade.tradeSize * trade.direction * lm * pim * vm * am;
  
  return {
    tradeId: trade.id,
    houseId: trade.houseId,
    assetId: trade.assetId,
    tradeSize: trade.tradeSize,
    direction: trade.direction,
    liquidityModifier: lm,
    priceImpactModifier: pim,
    volatilityModifier: vm,
    alignmentModifier: am,
    impact: Math.round(impact * 100) / 100
  };
}

/**
 * Determine dominant House from trades
 * Dominant = max( Σ |TradeSize × Direction| ) per house
 */
export function determineDominantHouse(trades: Trade[]): string | null {
  if (trades.length === 0) return null;
  
  const housePressure: Record<string, number> = {};
  
  for (const trade of trades) {
    const pressure = Math.abs(trade.tradeSize * trade.direction);
    housePressure[trade.houseId] = (housePressure[trade.houseId] || 0) + pressure;
  }
  
  let dominantHouse: string | null = null;
  let maxPressure = 0;
  
  for (const [houseId, pressure] of Object.entries(housePressure)) {
    if (pressure > maxPressure) {
      maxPressure = pressure;
      dominantHouse = houseId;
    }
  }
  
  return dominantHouse;
}

/**
 * Calculate price update for a single tick
 * Price(t+1) = max( Price(t) + ΔPrice(t), 0 )
 * 
 * ΔPrice(t) = Σ TradeImpact_i(t)
 * 
 * IF NO TRADES: Price remains UNCHANGED
 */
export function calculatePriceUpdate(
  assetId: string,
  currentPrice: number,
  tick: number,
  trades: Trade[]
): PriceUpdate {
  // Filter trades for this asset at this tick
  const assetTrades = trades.filter(t => t.assetId === assetId && t.tick === tick);
  
  // NO TRADES = NO PRICE CHANGE (core rule)
  if (assetTrades.length === 0) {
    return {
      assetId,
      tick,
      previousPrice: currentPrice,
      newPrice: currentPrice,
      deltaPrice: 0,
      tradeImpacts: [],
      dominantHouseId: null
    };
  }
  
  // Check if any Disruptor (Tier III) is active
  const hasDisruptorActive = assetTrades.some(t => t.houseTier === 'III');
  
  // Calculate all trade impacts
  const tradeImpacts = assetTrades.map(trade => 
    calculateTradeImpact(trade, hasDisruptorActive)
  );
  
  // Sum all impacts (no averaging, no blending - capital wins)
  const deltaPrice = tradeImpacts.reduce((sum, ti) => sum + ti.impact, 0);
  
  // Determine dominant house
  const dominantHouseId = determineDominantHouse(assetTrades);
  
  // Calculate new price (cannot go negative)
  const newPrice = Math.max(currentPrice + deltaPrice, 0);
  
  return {
    assetId,
    tick,
    previousPrice: currentPrice,
    newPrice: Math.round(newPrice * 100) / 100,
    deltaPrice: Math.round(deltaPrice * 100) / 100,
    tradeImpacts,
    dominantHouseId
  };
}

/**
 * Audit trail formatter
 * Every price change must be explainable as:
 * Which trade × Which House × Which asset × Which modifiers = Which price move
 */
export function formatAuditTrail(update: PriceUpdate): string {
  if (update.tradeImpacts.length === 0) {
    return `[Tick ${update.tick}] ${update.assetId}: No trades, price unchanged at $${update.previousPrice.toFixed(2)}`;
  }
  
  const lines = [
    `[Tick ${update.tick}] ${update.assetId}: $${update.previousPrice.toFixed(2)} → $${update.newPrice.toFixed(2)} (Δ${update.deltaPrice >= 0 ? '+' : ''}${update.deltaPrice.toFixed(2)})`,
    `  Dominant House: ${update.dominantHouseId || 'None'}`,
    `  Trades:`
  ];
  
  for (const ti of update.tradeImpacts) {
    lines.push(
      `    - Trade ${ti.tradeId}: House ${ti.houseId}`,
      `      Size: ${ti.tradeSize} × Dir: ${ti.direction > 0 ? 'BUY' : 'SELL'}`,
      `      LM: ${ti.liquidityModifier} × PIM: ${ti.priceImpactModifier} × VM: ${ti.volatilityModifier} × AM: ${ti.alignmentModifier}`,
      `      Impact: ${ti.impact >= 0 ? '+' : ''}${ti.impact.toFixed(2)}`
    );
  }
  
  return lines.join('\n');
}
