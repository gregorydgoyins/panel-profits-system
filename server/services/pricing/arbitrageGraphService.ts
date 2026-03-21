/**
 * ARBITRAGE GRAPH SERVICE
 * 
 * 7 edge types connecting assets for arbitrage detection.
 * Tier-gated access restricts who can see/execute arbitrage opportunities.
 * Crisis conditions suppress certain edge types.
 * 
 * EDGE TYPES:
 * 1. EQ↔OP: Equity to Options (put-call parity)
 * 2. BD↔SW: Bond to Swap (credit spread arbitrage)
 * 3. BD↔SP: Bond to Structured Products (basis trade)
 * 4. FT↔CM: Futures to Commodities (contango/backwardation)
 * 5. EQ↔WR: Equity to Wrappers (ETN/ADR premium)
 * 6. EQ↔EQ: Cross-equity (pairs trading, publisher arbitrage)
 * 7. SP↔SP: Cross-structured (tranche arbitrage)
 * 
 * TIER GATES:
 * - T5: View arbitrage opportunities
 * - T6: Execute arbitrage trades
 * - T7: Customize edge weights and thresholds
 * - T8: Author new edge types
 * 
 * CRISIS BEHAVIOR:
 * - VOLATILITY_SHOCK: OP edges suppressed 50%
 * - LIQUIDITY_STRESS: SP edges suppressed 70%
 * - SYSTEMIC_EVENT: All edges suppressed 80%
 */

import { AssetClass } from '../ticker/tickerGrammarService';
import { LiquidityDecayEngine, GlobalStressState } from './liquidityDecayEngine';

export type ArbitrageEdgeType =
  | 'EQ_OP'
  | 'BD_SW'
  | 'BD_SP'
  | 'FT_CM'
  | 'EQ_WR'
  | 'EQ_EQ'
  | 'SP_SP';

export type TierAccess = 'view' | 'execute' | 'customize' | 'author';

export interface ArbitrageEdge {
  id: string;
  type: ArbitrageEdgeType;
  tickerA: string;
  tickerB: string;
  spreadBps: number;
  direction: 'A_TO_B' | 'B_TO_A' | 'BIDIRECTIONAL';
  confidence: number;
  requiredTier: number;
  suppressed: boolean;
  suppressionReason?: string;
  computedAt: Date;
  expiresAt: Date;
}

export interface ArbitrageOpportunity {
  edgeId: string;
  edge: ArbitrageEdge;
  profitBps: number;
  requiredCapital: number;
  riskScore: number;
  legA: TradeLeg;
  legB: TradeLeg;
}

export interface TradeLeg {
  ticker: string;
  side: 'BUY' | 'SELL';
  price: number;
  quantity: number;
}

const EDGE_TYPE_CONFIG: Record<ArbitrageEdgeType, {
  classA: AssetClass;
  classB: AssetClass;
  minTier: number;
  baseProfitBps: number;
  description: string;
}> = {
  EQ_OP: {
    classA: AssetClass.EQ,
    classB: AssetClass.OP,
    minTier: 5,
    baseProfitBps: 25,
    description: 'Put-call parity arbitrage',
  },
  BD_SW: {
    classA: AssetClass.BD,
    classB: AssetClass.SW,
    minTier: 6,
    baseProfitBps: 15,
    description: 'Credit spread arbitrage',
  },
  BD_SP: {
    classA: AssetClass.BD,
    classB: AssetClass.SP,
    minTier: 6,
    baseProfitBps: 20,
    description: 'Basis trade',
  },
  FT_CM: {
    classA: AssetClass.FT,
    classB: AssetClass.CM,
    minTier: 5,
    baseProfitBps: 30,
    description: 'Contango/backwardation',
  },
  EQ_WR: {
    classA: AssetClass.EQ,
    classB: AssetClass.WR,
    minTier: 5,
    baseProfitBps: 35,
    description: 'ETN/ADR premium',
  },
  EQ_EQ: {
    classA: AssetClass.EQ,
    classB: AssetClass.EQ,
    minTier: 5,
    baseProfitBps: 40,
    description: 'Pairs trading',
  },
  SP_SP: {
    classA: AssetClass.SP,
    classB: AssetClass.SP,
    minTier: 7,
    baseProfitBps: 50,
    description: 'Tranche arbitrage',
  },
};

const TIER_ACCESS_LEVELS: Record<number, TierAccess[]> = {
  1: [],
  2: [],
  3: [],
  4: [],
  5: ['view'],
  6: ['view', 'execute'],
  7: ['view', 'execute', 'customize'],
  8: ['view', 'execute', 'customize', 'author'],
};

const CRISIS_SUPPRESSION: Record<GlobalStressState, Record<ArbitrageEdgeType, number>> = {
  NORMAL: {
    EQ_OP: 0,
    BD_SW: 0,
    BD_SP: 0,
    FT_CM: 0,
    EQ_WR: 0,
    EQ_EQ: 0,
    SP_SP: 0,
  },
  VOLATILITY_SHOCK: {
    EQ_OP: 0.50,
    BD_SW: 0.20,
    BD_SP: 0.30,
    FT_CM: 0.40,
    EQ_WR: 0.30,
    EQ_EQ: 0.20,
    SP_SP: 0.40,
  },
  LIQUIDITY_STRESS: {
    EQ_OP: 0.40,
    BD_SW: 0.50,
    BD_SP: 0.60,
    FT_CM: 0.30,
    EQ_WR: 0.40,
    EQ_EQ: 0.30,
    SP_SP: 0.70,
  },
  SYSTEMIC_EVENT: {
    EQ_OP: 0.80,
    BD_SW: 0.80,
    BD_SP: 0.80,
    FT_CM: 0.80,
    EQ_WR: 0.80,
    EQ_EQ: 0.80,
    SP_SP: 0.80,
  },
  SCARRED: {
    EQ_OP: 0.30,
    BD_SW: 0.30,
    BD_SP: 0.40,
    FT_CM: 0.20,
    EQ_WR: 0.25,
    EQ_EQ: 0.20,
    SP_SP: 0.50,
  },
};

const edgeRegistry: Map<string, ArbitrageEdge> = new Map();
const opportunityRegistry: Map<string, ArbitrageOpportunity> = new Map();

function generateEdgeId(): string {
  return `EDGE-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

export function getAllEdgeTypes(): ArbitrageEdgeType[] {
  return Object.keys(EDGE_TYPE_CONFIG) as ArbitrageEdgeType[];
}

export function getEdgeTypeConfig(type: ArbitrageEdgeType) {
  return EDGE_TYPE_CONFIG[type];
}

export function getTierAccessLevels(tier: number): TierAccess[] {
  return TIER_ACCESS_LEVELS[tier] || [];
}

export function canView(tier: number): boolean {
  return tier >= 5;
}

export function canExecute(tier: number): boolean {
  return tier >= 6;
}

export function canCustomize(tier: number): boolean {
  return tier >= 7;
}

export function canAuthor(tier: number): boolean {
  return tier >= 8;
}

export function getMinTierForEdge(type: ArbitrageEdgeType): number {
  return EDGE_TYPE_CONFIG[type].minTier;
}

export function getCrisisSuppression(stressState: GlobalStressState, edgeType: ArbitrageEdgeType): number {
  return CRISIS_SUPPRESSION[stressState][edgeType];
}

export function createEdge(params: {
  type: ArbitrageEdgeType;
  tickerA: string;
  tickerB: string;
  spreadBps: number;
  direction?: 'A_TO_B' | 'B_TO_A' | 'BIDIRECTIONAL';
  confidence?: number;
  durationMinutes?: number;
}): ArbitrageEdge {
  const config = EDGE_TYPE_CONFIG[params.type];
  const now = new Date();
  const stressState = LiquidityDecayEngine.getGlobalStressState();
  const suppression = CRISIS_SUPPRESSION[stressState][params.type];
  
  const edge: ArbitrageEdge = {
    id: generateEdgeId(),
    type: params.type,
    tickerA: params.tickerA,
    tickerB: params.tickerB,
    spreadBps: params.spreadBps,
    direction: params.direction || 'BIDIRECTIONAL',
    confidence: (params.confidence ?? 0.8) * (1 - suppression),
    requiredTier: config.minTier,
    suppressed: suppression > 0.5,
    suppressionReason: suppression > 0.5 ? `${stressState} suppression (${(suppression * 100).toFixed(0)}%)` : undefined,
    computedAt: now,
    expiresAt: new Date(now.getTime() + (params.durationMinutes || 15) * 60 * 1000),
  };
  
  edgeRegistry.set(edge.id, edge);
  return edge;
}

export function getEdge(id: string): ArbitrageEdge | null {
  return edgeRegistry.get(id) || null;
}

export function findEdges(params: {
  type?: ArbitrageEdgeType;
  ticker?: string;
  minSpreadBps?: number;
  maxTier?: number;
  includeSuppressed?: boolean;
}): ArbitrageEdge[] {
  const now = new Date();
  const result: ArbitrageEdge[] = [];
  
  for (const edge of edgeRegistry.values()) {
    if (now > edge.expiresAt) continue;
    if (params.type && edge.type !== params.type) continue;
    if (params.ticker && edge.tickerA !== params.ticker && edge.tickerB !== params.ticker) continue;
    if (params.minSpreadBps && edge.spreadBps < params.minSpreadBps) continue;
    if (params.maxTier && edge.requiredTier > params.maxTier) continue;
    if (!params.includeSuppressed && edge.suppressed) continue;
    
    result.push(edge);
  }
  
  return result.sort((a, b) => b.spreadBps - a.spreadBps);
}

export function detectArbitrageOpportunity(
  tickerA: string,
  priceA: number,
  tickerB: string,
  priceB: number,
  type: ArbitrageEdgeType
): ArbitrageOpportunity | null {
  const config = EDGE_TYPE_CONFIG[type];
  const priceDiff = Math.abs(priceA - priceB);
  const avgPrice = (priceA + priceB) / 2;
  const spreadBps = (priceDiff / avgPrice) * 10000;
  
  if (spreadBps < config.baseProfitBps) {
    return null;
  }
  
  const edge = createEdge({
    type,
    tickerA,
    tickerB,
    spreadBps,
    direction: priceA > priceB ? 'B_TO_A' : 'A_TO_B',
  });
  
  if (edge.suppressed) {
    return null;
  }
  
  const buyTicker = priceA < priceB ? tickerA : tickerB;
  const sellTicker = priceA < priceB ? tickerB : tickerA;
  const buyPrice = Math.min(priceA, priceB);
  const sellPrice = Math.max(priceA, priceB);
  
  const opportunity: ArbitrageOpportunity = {
    edgeId: edge.id,
    edge,
    profitBps: spreadBps - 10,
    requiredCapital: avgPrice * 100,
    riskScore: edge.suppressed ? 0.8 : 0.3,
    legA: {
      ticker: buyTicker,
      side: 'BUY',
      price: buyPrice,
      quantity: 100,
    },
    legB: {
      ticker: sellTicker,
      side: 'SELL',
      price: sellPrice,
      quantity: 100,
    },
  };
  
  opportunityRegistry.set(edge.id, opportunity);
  return opportunity;
}

export function getOpportunity(edgeId: string): ArbitrageOpportunity | null {
  return opportunityRegistry.get(edgeId) || null;
}

export function getActiveOpportunities(maxTier?: number): ArbitrageOpportunity[] {
  const now = new Date();
  const result: ArbitrageOpportunity[] = [];
  
  for (const opp of opportunityRegistry.values()) {
    if (now > opp.edge.expiresAt) continue;
    if (opp.edge.suppressed) continue;
    if (maxTier && opp.edge.requiredTier > maxTier) continue;
    
    result.push(opp);
  }
  
  return result.sort((a, b) => b.profitBps - a.profitBps);
}

export function checkEdgeAccess(tier: number, edgeType: ArbitrageEdgeType, action: TierAccess): boolean {
  const accessLevels = getTierAccessLevels(tier);
  if (!accessLevels.includes(action)) {
    return false;
  }
  
  const minTier = getMinTierForEdge(edgeType);
  return tier >= minTier;
}

export function updateEdgeSuppression(): number {
  const stressState = LiquidityDecayEngine.getGlobalStressState();
  let updated = 0;
  
  for (const edge of edgeRegistry.values()) {
    const suppression = CRISIS_SUPPRESSION[stressState][edge.type];
    const wasSuppressed = edge.suppressed;
    
    edge.suppressed = suppression > 0.5;
    edge.suppressionReason = edge.suppressed ? `${stressState} suppression (${(suppression * 100).toFixed(0)}%)` : undefined;
    edge.confidence = Math.min(edge.confidence, 1 - suppression);
    
    if (wasSuppressed !== edge.suppressed) {
      updated++;
    }
  }
  
  return updated;
}

export function cleanupExpiredEdges(now: Date = new Date()): number {
  let cleaned = 0;
  
  for (const [id, edge] of edgeRegistry.entries()) {
    if (now > edge.expiresAt) {
      edgeRegistry.delete(id);
      opportunityRegistry.delete(id);
      cleaned++;
    }
  }
  
  return cleaned;
}

export function getGraphStats(): {
  totalEdges: number;
  activeEdges: number;
  suppressedEdges: number;
  opportunityCount: number;
  byType: Record<ArbitrageEdgeType, number>;
} {
  const now = new Date();
  const byType: Record<ArbitrageEdgeType, number> = {
    EQ_OP: 0,
    BD_SW: 0,
    BD_SP: 0,
    FT_CM: 0,
    EQ_WR: 0,
    EQ_EQ: 0,
    SP_SP: 0,
  };
  
  let active = 0;
  let suppressed = 0;
  
  for (const edge of edgeRegistry.values()) {
    byType[edge.type]++;
    
    if (now <= edge.expiresAt) {
      active++;
      if (edge.suppressed) suppressed++;
    }
  }
  
  return {
    totalEdges: edgeRegistry.size,
    activeEdges: active,
    suppressedEdges: suppressed,
    opportunityCount: opportunityRegistry.size,
    byType,
  };
}

export function resetEngine(): void {
  edgeRegistry.clear();
  opportunityRegistry.clear();
}

export const ArbitrageGraphService = {
  getAllEdgeTypes,
  getEdgeTypeConfig,
  getTierAccessLevels,
  canView,
  canExecute,
  canCustomize,
  canAuthor,
  getMinTierForEdge,
  getCrisisSuppression,
  createEdge,
  getEdge,
  findEdges,
  detectArbitrageOpportunity,
  getOpportunity,
  getActiveOpportunities,
  checkEdgeAccess,
  updateEdgeSuppression,
  cleanupExpiredEdges,
  getGraphStats,
  resetEngine,
  EDGE_TYPE_CONFIG,
  TIER_ACCESS_LEVELS,
  CRISIS_SUPPRESSION,
};

export default ArbitrageGraphService;
