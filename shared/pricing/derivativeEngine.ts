/**
 * DERIVATIVE & COST ENGINE FOR PANEL PROFITS
 * 
 * DERIVATIVE TYPES:
 * - Characters (Lex Luthor, Batman) - exposure to issues where they appear
 * - Creators (Stan Lee, Jack Kirby) - exposure to issues they worked on
 * - Objects/Concepts (Kryptonite) - derived from narrative relevance
 * - Events (Crisis on Infinite Earths) - time-limited narrative exposure
 * 
 * KEY PRINCIPLE: Derivatives never mint shares. They settle in cash P&L.
 * Issues are things you own. Characters are stories you bet on.
 * 
 * VOLATILITY CAPS prevent derivatives from dominating primary issues.
 * POST-TRADE COSTS are layered after execution, not baked into WAV/TSP.
 */

import pricingConfig from './pricing_config.json';

export type DerivativeType = 
  | 'franchise_icon' 
  | 'core_villain' 
  | 'secondary_character' 
  | 'objects_concepts' 
  | 'events_narrative';

export type LiquidityTier = 'high_liquidity' | 'normal_liquidity' | 'low_liquidity' | 'illiquid';
export type CareerTier = 'tier_1' | 'tier_2' | 'tier_3' | 'tier_4' | 'tier_5';
export type HouseSkill = 'elite' | 'strong' | 'average' | 'weak' | 'avoid';

export interface DerivativePosition {
  derivativeType: DerivativeType;
  positionSize: number;
  indexStart: number;
  indexEnd: number;
  daysHeld: number;
  narrativeRelevance: number;
}

export interface TradeExecution {
  executionPrice: number;
  lotSize: number;
  careerTier: CareerTier;
  houseSkill: HouseSkill;
  liquidityTier: LiquidityTier;
  isBuy: boolean;
}

export interface TradeCosts {
  brokerageCommission: number;
  houseCarryCost: number;
  transactionFriction: number;
  totalCost: number;
  netProceedsOrOutlay: number;
}

export interface DerivativePnL {
  grossPnL: number;
  timeDecay: number;
  netPnL: number;
  isCollapsed: boolean;
  collapseReason?: string;
}

export function getDerivativeVolatilityCap(derivativeType: DerivativeType): number {
  const caps = pricingConfig.derivative_volatility_caps;
  return caps[derivativeType] ?? 1.5;
}

export function capDerivativeVolatility(
  underlyingBasketVolatility: number,
  derivativeType: DerivativeType
): number {
  const cap = getDerivativeVolatilityCap(derivativeType);
  const maxVolatility = underlyingBasketVolatility * cap;
  return maxVolatility;
}

export function calculateBrokerageCommission(
  tradeValue: number,
  careerTier: CareerTier
): number {
  const rates = pricingConfig.post_trade_costs.brokerage_commission;
  const rate = rates[careerTier] ?? 0.015;
  return tradeValue * rate;
}

export function calculateHouseCarryCost(
  positionValue: number,
  houseSkill: HouseSkill,
  daysHeld: number
): number {
  const rates = pricingConfig.post_trade_costs.house_carry_cost;
  const dailyRate = rates[houseSkill] ?? 0.012;
  return positionValue * dailyRate * daysHeld;
}

export function calculateTransactionFriction(
  tradeValue: number,
  liquidityTier: LiquidityTier
): number {
  const rates = pricingConfig.post_trade_costs.transaction_friction;
  const rate = rates[liquidityTier] ?? 0.005;
  return tradeValue * rate;
}

export function calculateTradeCosts(execution: TradeExecution): TradeCosts {
  const tradeValue = execution.executionPrice * execution.lotSize;
  
  const brokerageCommission = calculateBrokerageCommission(tradeValue, execution.careerTier);
  const transactionFriction = calculateTransactionFriction(tradeValue, execution.liquidityTier);
  const houseCarryCost = 0;
  
  const totalCost = brokerageCommission + houseCarryCost + transactionFriction;
  
  const netProceedsOrOutlay = execution.isBuy 
    ? tradeValue + totalCost
    : tradeValue - totalCost;
  
  return {
    brokerageCommission,
    houseCarryCost,
    transactionFriction,
    totalCost,
    netProceedsOrOutlay
  };
}

export function calculateDerivativePnL(position: DerivativePosition): DerivativePnL {
  const grossPnL = position.positionSize * (position.indexEnd - position.indexStart);
  
  const decayConfig = pricingConfig.derivative_settlement.time_decay;
  const isEvent = position.derivativeType === 'events_narrative';
  const dailyDecayRate = isEvent ? decayConfig.event_decay : decayConfig.narrative_relevance_decay;
  
  const timeDecay = Math.abs(grossPnL) * dailyDecayRate * position.daysHeld;
  
  const crisisTriggers = pricingConfig.derivative_crisis_triggers;
  let isCollapsed = false;
  let collapseReason: string | undefined;
  
  if (position.narrativeRelevance < crisisTriggers.narrative_relevance_floor) {
    isCollapsed = true;
    collapseReason = 'Narrative relevance below floor';
  }
  
  const netPnL = isCollapsed ? 0 : (grossPnL > 0 ? grossPnL - timeDecay : grossPnL + timeDecay);
  
  return {
    grossPnL,
    timeDecay,
    netPnL,
    isCollapsed,
    collapseReason
  };
}

export function checkCrisisTriggers(
  liquidityRatio: number,
  narrativeRelevance: number,
  consecutiveVolatilityBreaches: number,
  publisherState: string
): { triggered: boolean; reasons: string[] } {
  const triggers = pricingConfig.derivative_crisis_triggers;
  const reasons: string[] = [];
  
  if (liquidityRatio < triggers.liquidity_threshold) {
    reasons.push(`Liquidity below threshold (${(liquidityRatio * 100).toFixed(1)}% < ${(triggers.liquidity_threshold * 100).toFixed(1)}%)`);
  }
  
  if (narrativeRelevance < triggers.narrative_relevance_floor) {
    reasons.push(`Narrative relevance below floor (${(narrativeRelevance * 100).toFixed(1)}% < ${(triggers.narrative_relevance_floor * 100).toFixed(1)}%)`);
  }
  
  if (consecutiveVolatilityBreaches >= triggers.consecutive_volatility_breach_cycles) {
    reasons.push(`Volatility cap breached ${consecutiveVolatilityBreaches} consecutive cycles`);
  }
  
  if (triggers.publisher_distress_states.includes(publisherState)) {
    reasons.push(`Publisher in distress state: ${publisherState}`);
  }
  
  return {
    triggered: reasons.length > 0,
    reasons
  };
}

export function getCollapseActions(): string[] {
  return pricingConfig.derivative_crisis_triggers.collapse_actions;
}

export function calculateWinLoss(
  buyProceedsWithCosts: number,
  sellProceedsAfterCosts: number
): { profit: number; isWin: boolean; returnPercent: number } {
  const profit = sellProceedsAfterCosts - buyProceedsWithCosts;
  const isWin = profit > 0;
  const returnPercent = (profit / buyProceedsWithCosts) * 100;
  
  return { profit, isWin, returnPercent };
}
