/**
 * TRADE EXECUTION MODULE (CANONICAL - LOCKED)
 * 
 * CORE CAUSALITY RULE (NON-NEGOTIABLE):
 * Prices move ONLY from explicit trades.
 * 
 * All modifiers are:
 * - Sampled at trade execution time
 * - Applied to that trade ONLY
 * - Snapshotted into the trade ledger
 * - NEVER retroactively alter prices
 * 
 * No background repricing. No periodic recalculation.
 * No "market response" without a trade.
 * If no trades occur → nothing moves (including options).
 */

import { GradeInfo, getGradeModifiers, GradeModifiers } from './gradeMechanics';
import { 
  VariantType, 
  getVariantModifiers, 
  VariantModifiers,
  ActiveSpike 
} from './variantDynamics';
import { 
  MarketEvent, 
  getEventModifiers, 
  EventModifiers,
  CharacterRoleState 
} from './eventEngine';
import { 
  getHouseBiasById, 
  getHouseBiasModifiers,
  HouseBiasModifiers 
} from './houseBias';
import { 
  isAssetHalted, 
  MarketHalt, 
  createHalt,
  checkPriceMoveTrigger,
  PriceMoveWindow
} from './circuitBreakers';
import { 
  TradeCausality, 
  TradeModifierSnapshot, 
  logTrade, 
  AuditLogStore 
} from './auditLog';
import { House, getCompetencyMultiplier, mapAssetTypeToCategory } from './houseSystem';

export interface TradeRequest {
  assetId: string;
  assetSymbol: string;
  assetType: string;
  
  houseId: string;
  house: House;
  
  direction: 'buy' | 'sell';
  dollarAmount: number;
  
  currentPrice: number;
  
  gradeInfo?: GradeInfo;
  variantType?: VariantType;
  variantYearsOld?: number;
  
  activeSpike?: ActiveSpike | null;
  hasActiveReprint?: boolean;
  activeEvents?: MarketEvent[];
  roleState?: CharacterRoleState;
  
  anchorRef?: {
    anchorSymbol: string;
    anchorPrice: number;
    derivationMultiplier: number;
  };
}

export interface TradeResult {
  success: boolean;
  tradeId: string;
  
  oldPrice: number;
  newPrice: number;
  priceChange: number;
  priceChangePercent: number;
  
  sharesTraded: number;
  effectiveImpact: number;
  
  modifiersSnapshot: TradeModifierSnapshot;
  
  haltTriggered?: MarketHalt;
  
  causality: TradeCausality;
  
  errorMessage?: string;
}

export interface MarketState {
  activeHalts: MarketHalt[];
  activeSpikes: Map<string, ActiveSpike>;
  activeEvents: MarketEvent[];
  roleStates: Map<string, CharacterRoleState>;
  reprintedIssues: Set<string>;
  
  priceWindows: Map<string, PriceMoveWindow>;
  
  auditStore: AuditLogStore;
}

export function createMarketState(): MarketState {
  return {
    activeHalts: [],
    activeSpikes: new Map(),
    activeEvents: [],
    roleStates: new Map(),
    reprintedIssues: new Set(),
    priceWindows: new Map(),
    auditStore: {
      entries: [],
      trades: [],
      maxEntries: 10000,
    },
  };
}

export function executeTrade(
  request: TradeRequest,
  marketState: MarketState,
  currentTime: Date = new Date()
): TradeResult {
  const tradeId = `trade_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  if (isAssetHalted(request.assetId, marketState.activeHalts, currentTime)) {
    return {
      success: false,
      tradeId,
      oldPrice: request.currentPrice,
      newPrice: request.currentPrice,
      priceChange: 0,
      priceChangePercent: 0,
      sharesTraded: 0,
      effectiveImpact: 0,
      modifiersSnapshot: createEmptyModifierSnapshot(),
      causality: createEmptyCausality(tradeId, request),
      errorMessage: 'Asset is currently halted',
    };
  }
  
  const gradeModifiers = request.gradeInfo 
    ? getGradeModifiers(request.gradeInfo)
    : { liquidityWeight: 1.0, volatilityMultiplier: 1.0, company: 'CGC' as const };
  
  const variantModifiers = request.variantType
    ? getVariantModifiers(
        gradeModifiers.liquidityWeight,
        gradeModifiers.volatilityMultiplier,
        request.variantType,
        request.variantYearsOld || 0,
        request.activeSpike || null,
        request.hasActiveReprint || false,
        {
          company: request.gradeInfo?.company || 'CGC',
          grade: request.gradeInfo?.grade,
          rawCondition: request.gradeInfo?.rawCondition,
        }
      )
    : null;
  
  const eventModifiers = getEventModifiers(
    variantModifiers?.effectiveLiquidity || gradeModifiers.liquidityWeight,
    request.assetId,
    request.activeEvents || marketState.activeEvents,
    request.roleState,
    currentTime
  );
  
  const isSlabbed = request.gradeInfo?.company !== 'RAW';
  const houseBiasModifiers = getHouseBiasModifiers(
    1.0,
    request.house.type,
    isSlabbed
  );
  
  const assetCategory = mapAssetTypeToCategory(request.assetType);
  const competencyMultiplier = getCompetencyMultiplier(request.house, assetCategory);
  
  const modifiersSnapshot: TradeModifierSnapshot = {
    liquidityWeight: eventModifiers.effectiveLiquidity,
    volatilityMultiplier: variantModifiers?.effectiveVolatility || gradeModifiers.volatilityMultiplier,
    eventBoost: eventModifiers.totalEventBoost,
    houseBias: houseBiasModifiers.biasApplied,
    competencyMultiplier,
    variantDecay: variantModifiers?.decayApplied || 0,
    variantSpike: variantModifiers?.hasActiveSpike ? (variantModifiers.effectiveVolatility / gradeModifiers.volatilityMultiplier) : 1,
    reprintDampening: variantModifiers?.dampeningApplied || 0,
  };
  
  const directionMultiplier = request.direction === 'buy' ? 1 : -1;
  
  const baseImpact = request.dollarAmount * directionMultiplier;
  
  const effectiveImpact = baseImpact
    * modifiersSnapshot.liquidityWeight
    * modifiersSnapshot.volatilityMultiplier
    * (1 + modifiersSnapshot.eventBoost)
    * modifiersSnapshot.houseBias
    * modifiersSnapshot.competencyMultiplier
    * request.house.liquidityModifier;
  
  const impactScaleFactor = 0.00001;
  const priceChange = effectiveImpact * impactScaleFactor;
  
  const newPrice = Math.max(0.01, request.currentPrice + priceChange);
  const priceChangePercent = (priceChange / request.currentPrice) * 100;
  
  const sharesTraded = Math.floor(request.dollarAmount / request.currentPrice);
  
  let haltTriggered: MarketHalt | undefined;
  
  if (Math.abs(priceChangePercent) >= 8) {
    haltTriggered = createHalt(
      'issue',
      'price_move_exceeded',
      [request.assetId],
      priceChangePercent,
      currentTime
    );
    marketState.activeHalts.push(haltTriggered);
  }
  
  const causality: TradeCausality = {
    tradeId,
    timestamp: currentTime,
    
    assetId: request.assetId,
    assetSymbol: request.assetSymbol,
    assetType: request.assetType,
    
    houseId: request.houseId,
    houseName: request.house.displayName,
    houseType: request.house.type,
    
    tradeDirection: request.direction,
    tradeSize: request.dollarAmount,
    shareCount: sharesTraded,
    
    oldPrice: request.currentPrice,
    newPrice,
    priceChange,
    priceChangePercent,
    
    gradeInfo: request.gradeInfo ? {
      company: request.gradeInfo.company,
      grade: request.gradeInfo.grade,
      rawCondition: request.gradeInfo.rawCondition,
    } : undefined,
    
    variantInfo: request.variantType ? {
      type: request.variantType,
      yearsOld: request.variantYearsOld || 0,
    } : undefined,
    
    modifiersSnapshot,
    effectiveTradeImpact: effectiveImpact,
    
    activeEvents: eventModifiers.activeEvents.map(e => ({
      eventId: e.id,
      eventType: e.eventType,
      boostContribution: e.liquidityBoost,
    })),
    
    haltTriggered: haltTriggered ? {
      haltId: haltTriggered.id,
      reason: haltTriggered.reason,
      level: haltTriggered.level,
    } : undefined,
    
    anchorRef: request.anchorRef,
  };
  
  logTrade(marketState.auditStore, causality);
  
  return {
    success: true,
    tradeId,
    oldPrice: request.currentPrice,
    newPrice,
    priceChange,
    priceChangePercent,
    sharesTraded,
    effectiveImpact,
    modifiersSnapshot,
    haltTriggered,
    causality,
  };
}

function createEmptyModifierSnapshot(): TradeModifierSnapshot {
  return {
    liquidityWeight: 1.0,
    volatilityMultiplier: 1.0,
    eventBoost: 0,
    houseBias: 1.0,
    competencyMultiplier: 1.0,
    variantDecay: 0,
    variantSpike: 1,
    reprintDampening: 0,
  };
}

function createEmptyCausality(tradeId: string, request: TradeRequest): TradeCausality {
  return {
    tradeId,
    timestamp: new Date(),
    assetId: request.assetId,
    assetSymbol: request.assetSymbol,
    assetType: request.assetType,
    houseId: request.houseId,
    houseName: request.house.displayName,
    houseType: request.house.type,
    tradeDirection: request.direction,
    tradeSize: request.dollarAmount,
    shareCount: 0,
    oldPrice: request.currentPrice,
    newPrice: request.currentPrice,
    priceChange: 0,
    priceChangePercent: 0,
    modifiersSnapshot: createEmptyModifierSnapshot(),
    effectiveTradeImpact: 0,
    activeEvents: [],
  };
}

export function validateTradeIntegrity(result: TradeResult): boolean {
  if (result.priceChange !== 0 && result.effectiveImpact === 0) {
    return false;
  }
  
  if (result.priceChange !== 0 && !result.causality) {
    return false;
  }
  
  return true;
}

export function getModifierExplanation(snapshot: TradeModifierSnapshot): string[] {
  const explanations: string[] = [];
  
  if (snapshot.liquidityWeight !== 1.0) {
    explanations.push(`Liquidity: ${(snapshot.liquidityWeight * 100).toFixed(0)}%`);
  }
  
  if (snapshot.volatilityMultiplier !== 1.0) {
    explanations.push(`Volatility: ×${snapshot.volatilityMultiplier.toFixed(2)}`);
  }
  
  if (snapshot.eventBoost > 0) {
    explanations.push(`Event Boost: +${(snapshot.eventBoost * 100).toFixed(0)}%`);
  }
  
  if (snapshot.houseBias !== 1.0) {
    explanations.push(`House Bias: ×${snapshot.houseBias.toFixed(2)}`);
  }
  
  if (snapshot.competencyMultiplier !== 1.0) {
    explanations.push(`Competency: ×${snapshot.competencyMultiplier.toFixed(2)}`);
  }
  
  if (snapshot.variantDecay > 0) {
    explanations.push(`Variant Decay: -${(snapshot.variantDecay * 100).toFixed(1)}%`);
  }
  
  if (snapshot.variantSpike > 1) {
    explanations.push(`Variant Spike: ×${snapshot.variantSpike.toFixed(2)}`);
  }
  
  if (snapshot.reprintDampening > 0) {
    explanations.push(`Reprint Dampening: -${(snapshot.reprintDampening * 100).toFixed(1)}%`);
  }
  
  return explanations;
}
