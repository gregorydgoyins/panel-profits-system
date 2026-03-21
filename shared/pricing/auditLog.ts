/**
 * AUDIT LOG MODULE (CANONICAL - LOCKED)
 * 
 * Every price move MUST be logged with full causality.
 * If you cannot answer "why did this move?", the system fails.
 * 
 * Supports:
 * - Step-by-step replay
 * - Toggle layers (events on/off)
 * - House-by-house isolation
 * - "What if" simulation (read-only)
 */

import { GradeModifiers } from './gradeMechanics';
import { VariantModifiers, VariantType } from './variantDynamics';
import { MarketEvent } from './eventEngine';
import { HouseBiasModifiers } from './houseBias';
import { MarketHalt } from './circuitBreakers';

export interface TradeModifierSnapshot {
  liquidityWeight: number;
  volatilityMultiplier: number;
  eventBoost: number;
  houseBias: number;
  competencyMultiplier: number;
  variantDecay: number;
  variantSpike: number;
  reprintDampening: number;
}

export interface TradeCausality {
  tradeId: string;
  timestamp: Date;
  
  assetId: string;
  assetSymbol: string;
  assetType: string;
  
  houseId: string;
  houseName: string;
  houseType: string;
  
  tradeDirection: 'buy' | 'sell';
  tradeSize: number;
  shareCount: number;
  
  oldPrice: number;
  newPrice: number;
  priceChange: number;
  priceChangePercent: number;
  
  gradeInfo?: {
    company: string;
    grade?: number;
    rawCondition?: string;
  };
  
  variantInfo?: {
    type: VariantType;
    yearsOld: number;
  };
  
  modifiersSnapshot: TradeModifierSnapshot;
  
  effectiveTradeImpact: number;
  
  activeEvents: Array<{
    eventId: string;
    eventType: string;
    boostContribution: number;
  }>;
  
  haltTriggered?: {
    haltId: string;
    reason: string;
    level: string;
  };
  
  anchorRef?: {
    anchorSymbol: string;
    anchorPrice: number;
    derivationMultiplier: number;
  };
}

export interface PriceAuditEntry {
  entryId: string;
  timestamp: Date;
  
  assetId: string;
  oldPrice: number;
  newPrice: number;
  
  contributingTrades: TradeCausality[];
  
  netPriceImpact: number;
  
  modifiersApplied: {
    gradeModifiers?: GradeModifiers;
    variantModifiers?: VariantModifiers;
    eventModifiers?: {
      totalBoost: number;
      activeEventIds: string[];
    };
    houseBiasModifiers?: HouseBiasModifiers;
  };
  
  anchorState?: {
    anchorAssetId: string;
    anchorPrice: number;
    maxCap: number;
    currentUtilization: number;
  };
  
  haltState?: {
    isHalted: boolean;
    activeHaltIds: string[];
  };
}

export interface AuditLogStore {
  entries: PriceAuditEntry[];
  trades: TradeCausality[];
  maxEntries: number;
}

export function createAuditStore(maxEntries: number = 10000): AuditLogStore {
  return {
    entries: [],
    trades: [],
    maxEntries,
  };
}

export function logTrade(
  store: AuditLogStore,
  trade: TradeCausality
): void {
  store.trades.push(trade);
  
  if (store.trades.length > store.maxEntries) {
    store.trades = store.trades.slice(-store.maxEntries);
  }
}

export function logPriceChange(
  store: AuditLogStore,
  entry: PriceAuditEntry
): void {
  store.entries.push(entry);
  
  if (store.entries.length > store.maxEntries) {
    store.entries = store.entries.slice(-store.maxEntries);
  }
}

export function getTradesForAsset(
  store: AuditLogStore,
  assetId: string,
  limit: number = 100
): TradeCausality[] {
  return store.trades
    .filter(t => t.assetId === assetId)
    .slice(-limit);
}

export function getTradesForHouse(
  store: AuditLogStore,
  houseId: string,
  limit: number = 100
): TradeCausality[] {
  return store.trades
    .filter(t => t.houseId === houseId)
    .slice(-limit);
}

export function getTradesInTimeRange(
  store: AuditLogStore,
  startTime: Date,
  endTime: Date
): TradeCausality[] {
  return store.trades.filter(t => 
    t.timestamp >= startTime && t.timestamp <= endTime
  );
}

export function getPriceHistory(
  store: AuditLogStore,
  assetId: string,
  limit: number = 100
): PriceAuditEntry[] {
  return store.entries
    .filter(e => e.assetId === assetId)
    .slice(-limit);
}

export interface ReplayState {
  currentIndex: number;
  isPlaying: boolean;
  speed: number;
  assetFilter?: string;
  houseFilter?: string;
  eventFilter?: boolean;
  startTime?: Date;
  endTime?: Date;
}

export function createReplayState(): ReplayState {
  return {
    currentIndex: 0,
    isPlaying: false,
    speed: 1,
  };
}

export function getReplayFrame(
  store: AuditLogStore,
  state: ReplayState
): TradeCausality | null {
  let trades = store.trades;
  
  if (state.assetFilter) {
    trades = trades.filter(t => t.assetId === state.assetFilter);
  }
  
  if (state.houseFilter) {
    trades = trades.filter(t => t.houseId === state.houseFilter);
  }
  
  if (state.startTime && state.endTime) {
    trades = trades.filter(t => 
      t.timestamp >= state.startTime! && t.timestamp <= state.endTime!
    );
  }
  
  if (state.currentIndex >= 0 && state.currentIndex < trades.length) {
    return trades[state.currentIndex];
  }
  
  return null;
}

export function advanceReplay(state: ReplayState): ReplayState {
  return {
    ...state,
    currentIndex: state.currentIndex + 1,
  };
}

export function rewindReplay(state: ReplayState): ReplayState {
  return {
    ...state,
    currentIndex: Math.max(0, state.currentIndex - 1),
  };
}

export interface WhatIfScenario {
  scenarioId: string;
  description: string;
  modifierOverrides: Partial<TradeModifierSnapshot>;
  originalTrades: TradeCausality[];
  simulatedTrades: TradeCausality[];
}

export function simulateWhatIf(
  originalTrade: TradeCausality,
  modifierOverrides: Partial<TradeModifierSnapshot>
): TradeCausality {
  const simulatedModifiers = {
    ...originalTrade.modifiersSnapshot,
    ...modifierOverrides,
  };
  
  const originalImpact = originalTrade.effectiveTradeImpact;
  const originalModifierProduct = 
    originalTrade.modifiersSnapshot.liquidityWeight *
    originalTrade.modifiersSnapshot.volatilityMultiplier *
    (1 + originalTrade.modifiersSnapshot.eventBoost) *
    originalTrade.modifiersSnapshot.houseBias *
    originalTrade.modifiersSnapshot.competencyMultiplier;
  
  const newModifierProduct = 
    simulatedModifiers.liquidityWeight *
    simulatedModifiers.volatilityMultiplier *
    (1 + simulatedModifiers.eventBoost) *
    simulatedModifiers.houseBias *
    simulatedModifiers.competencyMultiplier;
  
  const simulatedImpact = (originalImpact / originalModifierProduct) * newModifierProduct;
  const simulatedPriceChange = (simulatedImpact / originalImpact) * originalTrade.priceChange;
  const simulatedNewPrice = originalTrade.oldPrice + simulatedPriceChange;
  
  return {
    ...originalTrade,
    tradeId: `sim_${originalTrade.tradeId}`,
    modifiersSnapshot: simulatedModifiers,
    effectiveTradeImpact: simulatedImpact,
    newPrice: simulatedNewPrice,
    priceChange: simulatedPriceChange,
    priceChangePercent: (simulatedPriceChange / originalTrade.oldPrice) * 100,
  };
}

export function explainPriceMove(trade: TradeCausality): string {
  const lines: string[] = [
    `TRADE CAUSALITY REPORT`,
    `══════════════════════`,
    ``,
    `Asset: ${trade.assetSymbol} (${trade.assetType})`,
    `Time: ${trade.timestamp.toISOString()}`,
    ``,
    `TRADE DETAILS:`,
    `• House: ${trade.houseName} (${trade.houseType})`,
    `• Direction: ${trade.tradeDirection.toUpperCase()}`,
    `• Size: $${trade.tradeSize.toLocaleString()}`,
    `• Shares: ${trade.shareCount}`,
    ``,
    `PRICE IMPACT:`,
    `• Old Price: $${trade.oldPrice.toFixed(2)}`,
    `• New Price: $${trade.newPrice.toFixed(2)}`,
    `• Change: $${trade.priceChange.toFixed(2)} (${trade.priceChangePercent.toFixed(3)}%)`,
    ``,
    `MODIFIERS APPLIED:`,
    `• Liquidity Weight: ${trade.modifiersSnapshot.liquidityWeight.toFixed(2)}`,
    `• Volatility Multiplier: ${trade.modifiersSnapshot.volatilityMultiplier.toFixed(2)}`,
    `• Event Boost: +${(trade.modifiersSnapshot.eventBoost * 100).toFixed(1)}%`,
    `• House Bias: ${trade.modifiersSnapshot.houseBias.toFixed(2)}`,
    `• Competency: ${trade.modifiersSnapshot.competencyMultiplier.toFixed(2)}`,
  ];
  
  if (trade.gradeInfo) {
    lines.push(``, `GRADE INFO:`);
    lines.push(`• ${trade.gradeInfo.company} ${trade.gradeInfo.grade || trade.gradeInfo.rawCondition}`);
  }
  
  if (trade.variantInfo) {
    lines.push(``, `VARIANT INFO:`);
    lines.push(`• Type: ${trade.variantInfo.type}`);
    lines.push(`• Age: ${trade.variantInfo.yearsOld} years`);
    if (trade.modifiersSnapshot.variantDecay > 0) {
      lines.push(`• Decay Applied: -${(trade.modifiersSnapshot.variantDecay * 100).toFixed(1)}%`);
    }
    if (trade.modifiersSnapshot.variantSpike > 1) {
      lines.push(`• Spike Active: ×${trade.modifiersSnapshot.variantSpike.toFixed(2)}`);
    }
  }
  
  if (trade.activeEvents.length > 0) {
    lines.push(``, `ACTIVE EVENTS:`);
    for (const event of trade.activeEvents) {
      lines.push(`• ${event.eventType}: +${(event.boostContribution * 100).toFixed(1)}% liquidity`);
    }
  }
  
  if (trade.anchorRef) {
    lines.push(``, `ANCHOR DERIVATION:`);
    lines.push(`• Anchor: ${trade.anchorRef.anchorSymbol}`);
    lines.push(`• Anchor Price: $${trade.anchorRef.anchorPrice.toLocaleString()}`);
    lines.push(`• Multiplier: ${trade.anchorRef.derivationMultiplier}×`);
  }
  
  if (trade.haltTriggered) {
    lines.push(``, `⚠️ HALT TRIGGERED:`);
    lines.push(`• Level: ${trade.haltTriggered.level}`);
    lines.push(`• Reason: ${trade.haltTriggered.reason}`);
  }
  
  lines.push(``, `Effective Trade Impact: $${trade.effectiveTradeImpact.toFixed(2)}`);
  
  return lines.join('\n');
}
