/**
 * ARBITRAGE GRAPH ENGINE - REAL IMPLEMENTATION
 * 
 * Detects arbitrage opportunities based on:
 * - Cross-firm spread divergence
 * - Cross-asset mispricing
 * - Liquidity-adjusted feasibility
 * - Volatility-adjusted risk
 * 
 * CONSTRAINTS:
 * - Detection only, no execution
 * - Visibility filtered later by career tier
 * - Deterministic outputs
 * - Outputs opportunities, not actions
 */

import { AssetClass, ASSET_CLASSES, CANONICAL_FIRMS, FirmDefinition, CompetencyRating } from '../../data/canonicalFirms.js';

export interface ArbitrageGraphInput {
  spreads: SpreadData[];
  firmLiquidityFactors: FirmLiquidityFactor[];
  volatilityState: number;
  simulatedTime: Date;
  tickNumber: number;
}

export interface SpreadData {
  assetId: string;
  assetClass: AssetClass;
  firmId: string;
  bid: number;
  ask: number;
  midpoint: number;
  spreadBps: number;
  timestamp: Date;
}

export interface FirmLiquidityFactor {
  firmId: string;
  liquidity: number;
  executionRisk: number;
}

export interface ArbitrageEdge {
  id: string;
  edgeType: 'CROSS_FIRM' | 'CROSS_ASSET' | 'TRIANGULAR' | 'LATENCY' | 'COMPETENCY_GAP';
  sourceAssetId: string;
  targetAssetId: string;
  sourceAssetClass: AssetClass;
  targetAssetClass: AssetClass;
  sourceFirmId: string;
  targetFirmId: string;
  grossProfit: number;
  transactionCosts: number;
  profitAfterCosts: number;
  executionRisk: number;
  windowMs: number;
  requiredCapital: number;
  confidence: number;
  riskScore: number;
  competencyAdvantage: number;
  liquidityFeasibility: number;
}

export interface ArbitrageCluster {
  id: string;
  assetClass: AssetClass;
  involvedFirms: string[];
  edgeCount: number;
  totalOpportunityValue: number;
  averageConfidence: number;
  clusterType: 'FRAGMENTED' | 'CONCENTRATED' | 'DISTRIBUTED';
}

export interface MarketEfficiencyMetrics {
  overallEfficiency: number;
  assetClassEfficiency: Map<AssetClass, number>;
  firmPairInefficiency: Map<string, number>;
  arbitragePressure: number;
}

export interface ArbitrageGraphOutput {
  edges: ArbitrageEdge[];
  clusters: ArbitrageCluster[];
  graphDensity: number;
  totalOpportunityValue: number;
  highConfidenceCount: number;
  mediumConfidenceCount: number;
  lowConfidenceCount: number;
  averageWindowMs: number;
  marketEfficiency: number;
  efficiencyMetrics: MarketEfficiencyMetrics;
  riskDistribution: RiskDistribution;
  processingTimeMs: number;
}

export interface RiskDistribution {
  lowRisk: number;
  mediumRisk: number;
  highRisk: number;
  extremeRisk: number;
}

const COMPETENCY_COST_MODIFIER: Record<CompetencyRating, number> = {
  'ELITE': 0.20,
  'STRONG': 0.10,
  'PASSABLE': 0.00,
  'WEAK': 0.15,
  'AVOID': 0.40
};

const BASE_TRANSACTION_COST_BPS = 15;
const MIN_PROFIT_THRESHOLD_BPS = 5;
const CONFIDENCE_DECAY_PER_SECOND = 0.0001;
const LIQUIDITY_RISK_WEIGHT = 0.4;
const VOLATILITY_RISK_WEIGHT = 0.3;
const EXECUTION_RISK_WEIGHT = 0.3;

const ASSET_CORRELATION_MATRIX: Partial<Record<AssetClass, Partial<Record<AssetClass, number>>>> = {
  'GOLDEN_AGE_COMICS': { 'SILVER_AGE_COMICS': 0.7, 'KEYS': 0.8, 'CGC_SLABS': 0.6 },
  'SILVER_AGE_COMICS': { 'GOLDEN_AGE_COMICS': 0.7, 'BRONZE_AGE_COMICS': 0.75, 'KEYS': 0.7 },
  'BRONZE_AGE_COMICS': { 'SILVER_AGE_COMICS': 0.75, 'MODERN_AGE_COMICS': 0.6 },
  'MODERN_AGE_COMICS': { 'BRONZE_AGE_COMICS': 0.6, 'VARIANTS': 0.8 },
  'PUBLISHER_EQUITY': { 'CORPORATE_BONDS': 0.5, 'ETFS_INDICES': 0.7 },
  'CORPORATE_BONDS': { 'PUBLISHER_EQUITY': 0.5, 'STRUCTURED_PRODUCTS': 0.6 },
  'OPTIONS_DERIVATIVES': { 'FUTURES': 0.7, 'ETFS_INDICES': 0.5 },
  'FUTURES': { 'OPTIONS_DERIVATIVES': 0.7, 'COMMODITIES': 0.6 },
  'FOREX_CURRENCY': { 'COMMODITIES': 0.4, 'CRYPTO_DIGITAL': 0.3 }
};

function mulberry32(seed: number): () => number {
  return function() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

class ArbitrageGraphEngine {
  private isInitialized: boolean = false;
  private firmCache: Map<string, FirmDefinition> = new Map();
  
  public initialize(): void {
    for (const firm of CANONICAL_FIRMS) {
      this.firmCache.set(firm.id, firm);
    }
    console.log('🔺 ArbitrageGraphEngine: Initialized with real market mechanics');
    this.isInitialized = true;
  }
  
  public process(input: ArbitrageGraphInput): ArbitrageGraphOutput {
    const startTime = Date.now();
    const rng = mulberry32(input.tickNumber * 91711);
    
    const edges: ArbitrageEdge[] = [];
    
    const crossFirmEdges = this.detectCrossFirmOpportunities(input, rng);
    edges.push(...crossFirmEdges);
    
    const crossAssetEdges = this.detectCrossAssetOpportunities(input, rng);
    edges.push(...crossAssetEdges);
    
    const competencyEdges = this.detectCompetencyGapOpportunities(input, rng);
    edges.push(...competencyEdges);
    
    const viableEdges = edges.filter(e => e.profitAfterCosts > 0);
    
    const clusters = this.identifyClusters(viableEdges);
    
    const efficiencyMetrics = this.calculateEfficiencyMetrics(viableEdges, input.spreads);
    
    const riskDist = this.calculateRiskDistribution(viableEdges);
    
    const totalValue = viableEdges.reduce((sum, e) => sum + e.profitAfterCosts, 0);
    const highConf = viableEdges.filter(e => e.confidence >= 0.7).length;
    const medConf = viableEdges.filter(e => e.confidence >= 0.4 && e.confidence < 0.7).length;
    const lowConf = viableEdges.filter(e => e.confidence < 0.4).length;
    
    const avgWindow = viableEdges.length > 0
      ? viableEdges.reduce((sum, e) => sum + e.windowMs, 0) / viableEdges.length
      : 0;
    
    const possiblePairs = input.spreads.length * (input.spreads.length - 1) / 2;
    const graphDensity = possiblePairs > 0 ? viableEdges.length / possiblePairs : 0;
    
    return {
      edges: viableEdges,
      clusters,
      graphDensity: Math.round(graphDensity * 10000) / 10000,
      totalOpportunityValue: Math.round(totalValue * 100) / 100,
      highConfidenceCount: highConf,
      mediumConfidenceCount: medConf,
      lowConfidenceCount: lowConf,
      averageWindowMs: Math.round(avgWindow),
      marketEfficiency: Math.round(efficiencyMetrics.overallEfficiency * 1000) / 1000,
      efficiencyMetrics,
      riskDistribution: riskDist,
      processingTimeMs: Date.now() - startTime
    };
  }
  
  private detectCrossFirmOpportunities(
    input: ArbitrageGraphInput,
    rng: () => number
  ): ArbitrageEdge[] {
    const edges: ArbitrageEdge[] = [];
    
    const byAssetClass = new Map<AssetClass, SpreadData[]>();
    for (const spread of input.spreads) {
      const existing = byAssetClass.get(spread.assetClass) || [];
      existing.push(spread);
      byAssetClass.set(spread.assetClass, existing);
    }
    
    for (const [assetClass, spreads] of byAssetClass.entries()) {
      if (spreads.length < 2) continue;
      
      for (let i = 0; i < spreads.length; i++) {
        for (let j = i + 1; j < spreads.length; j++) {
          const a = spreads[i];
          const b = spreads[j];
          
          if (a.bid > b.ask) {
            const edge = this.createEdge(
              'CROSS_FIRM',
              b, a,
              a.bid - b.ask,
              input,
              rng
            );
            if (edge) edges.push(edge);
          }
          
          if (b.bid > a.ask) {
            const edge = this.createEdge(
              'CROSS_FIRM',
              a, b,
              b.bid - a.ask,
              input,
              rng
            );
            if (edge) edges.push(edge);
          }
        }
      }
    }
    
    return edges;
  }
  
  private detectCrossAssetOpportunities(
    input: ArbitrageGraphInput,
    rng: () => number
  ): ArbitrageEdge[] {
    const edges: ArbitrageEdge[] = [];
    
    const byFirm = new Map<string, SpreadData[]>();
    for (const spread of input.spreads) {
      const existing = byFirm.get(spread.firmId) || [];
      existing.push(spread);
      byFirm.set(spread.firmId, existing);
    }
    
    for (const [firmId, spreads] of byFirm.entries()) {
      for (let i = 0; i < spreads.length; i++) {
        for (let j = i + 1; j < spreads.length; j++) {
          const a = spreads[i];
          const b = spreads[j];
          
          const correlation = ASSET_CORRELATION_MATRIX[a.assetClass]?.[b.assetClass] ?? 0;
          if (correlation < 0.5) continue;
          
          const expectedRatio = this.getExpectedAssetRatio(a.assetClass, b.assetClass);
          const actualRatio = a.midpoint / b.midpoint;
          const deviation = Math.abs(actualRatio - expectedRatio) / expectedRatio;
          
          if (deviation > 0.02) {
            const profit = deviation * Math.min(a.midpoint, b.midpoint) * correlation;
            
            const edge = this.createEdge(
              'CROSS_ASSET',
              a, b,
              profit,
              input,
              rng
            );
            if (edge) edges.push(edge);
          }
        }
      }
    }
    
    return edges;
  }
  
  private detectCompetencyGapOpportunities(
    input: ArbitrageGraphInput,
    rng: () => number
  ): ArbitrageEdge[] {
    const edges: ArbitrageEdge[] = [];
    
    const byAssetClass = new Map<AssetClass, SpreadData[]>();
    for (const spread of input.spreads) {
      const existing = byAssetClass.get(spread.assetClass) || [];
      existing.push(spread);
      byAssetClass.set(spread.assetClass, existing);
    }
    
    for (const [assetClass, spreads] of byAssetClass.entries()) {
      const eliteFirms: SpreadData[] = [];
      const weakFirms: SpreadData[] = [];
      
      for (const spread of spreads) {
        const firm = this.firmCache.get(spread.firmId);
        if (!firm) continue;
        
        const competency = firm.competencies[assetClass];
        if (competency === 'ELITE' || competency === 'STRONG') {
          eliteFirms.push(spread);
        } else if (competency === 'WEAK' || competency === 'AVOID') {
          weakFirms.push(spread);
        }
      }
      
      for (const elite of eliteFirms) {
        for (const weak of weakFirms) {
          const eliteFirm = this.firmCache.get(elite.firmId)!;
          const weakFirm = this.firmCache.get(weak.firmId)!;
          
          const eliteCompetency = eliteFirm.competencies[assetClass];
          const weakCompetency = weakFirm.competencies[assetClass];
          
          const eliteCostMod = COMPETENCY_COST_MODIFIER[eliteCompetency];
          const weakCostMod = COMPETENCY_COST_MODIFIER[weakCompetency];
          
          const competencyAdvantage = weakCostMod - eliteCostMod;
          
          if (competencyAdvantage > 0.1) {
            const baseProfit = weak.midpoint * competencyAdvantage * 0.5;
            
            const edge: ArbitrageEdge = {
              id: `arb-comp-${elite.assetId}-${weak.firmId}-${input.tickNumber}`,
              edgeType: 'COMPETENCY_GAP',
              sourceAssetId: weak.assetId,
              targetAssetId: elite.assetId,
              sourceAssetClass: assetClass,
              targetAssetClass: assetClass,
              sourceFirmId: weak.firmId,
              targetFirmId: elite.firmId,
              grossProfit: baseProfit,
              transactionCosts: baseProfit * 0.25,
              profitAfterCosts: baseProfit * 0.75,
              executionRisk: 0.3,
              windowMs: 300000,
              requiredCapital: weak.midpoint * 10,
              confidence: 0.6 + (rng() * 0.2),
              riskScore: 0.4,
              competencyAdvantage: Math.round(competencyAdvantage * 1000) / 1000,
              liquidityFeasibility: 0.7
            };
            
            edges.push(edge);
          }
        }
      }
    }
    
    return edges;
  }
  
  private createEdge(
    edgeType: 'CROSS_FIRM' | 'CROSS_ASSET',
    source: SpreadData,
    target: SpreadData,
    grossProfit: number,
    input: ArbitrageGraphInput,
    rng: () => number
  ): ArbitrageEdge | null {
    const sourceLiquidity = input.firmLiquidityFactors.find(f => f.firmId === source.firmId);
    const targetLiquidity = input.firmLiquidityFactors.find(f => f.firmId === target.firmId);
    
    const avgLiquidity = (
      (sourceLiquidity?.liquidity ?? 0.5) + 
      (targetLiquidity?.liquidity ?? 0.5)
    ) / 2;
    
    const avgExecRisk = (
      (sourceLiquidity?.executionRisk ?? 0.5) + 
      (targetLiquidity?.executionRisk ?? 0.5)
    ) / 2;
    
    const sourceFirm = this.firmCache.get(source.firmId);
    const targetFirm = this.firmCache.get(target.firmId);
    
    let competencyAdvantage = 0;
    if (sourceFirm && targetFirm) {
      const sourceComp = COMPETENCY_COST_MODIFIER[sourceFirm.competencies[source.assetClass]];
      const targetComp = COMPETENCY_COST_MODIFIER[targetFirm.competencies[target.assetClass]];
      competencyAdvantage = sourceComp - targetComp;
    }
    
    const baseCostBps = BASE_TRANSACTION_COST_BPS;
    const liquidityCost = (1 - avgLiquidity) * 20;
    const volatilityCost = input.volatilityState * 15;
    const totalCostBps = baseCostBps + liquidityCost + volatilityCost;
    
    const avgMidpoint = (source.midpoint + target.midpoint) / 2;
    const transactionCosts = avgMidpoint * (totalCostBps / 10000) * 2;
    
    const profitAfterCosts = grossProfit - transactionCosts;
    
    const profitBps = (profitAfterCosts / avgMidpoint) * 10000;
    if (profitBps < MIN_PROFIT_THRESHOLD_BPS) {
      return null;
    }
    
    const liquidityRisk = (1 - avgLiquidity) * LIQUIDITY_RISK_WEIGHT;
    const volatilityRisk = input.volatilityState * VOLATILITY_RISK_WEIGHT;
    const executionRisk = avgExecRisk * EXECUTION_RISK_WEIGHT;
    const totalRisk = liquidityRisk + volatilityRisk + executionRisk;
    
    const windowMs = Math.max(5000, 120000 * avgLiquidity * (1 - input.volatilityState));
    
    const baseConfidence = avgLiquidity * (1 - totalRisk);
    const noiseConfidence = baseConfidence * (0.9 + rng() * 0.2);
    const confidence = Math.max(0.1, Math.min(0.95, noiseConfidence));
    
    return {
      id: `arb-${edgeType.toLowerCase()}-${source.assetId}-${target.firmId}-${input.tickNumber}`,
      edgeType,
      sourceAssetId: source.assetId,
      targetAssetId: target.assetId,
      sourceAssetClass: source.assetClass,
      targetAssetClass: target.assetClass,
      sourceFirmId: source.firmId,
      targetFirmId: target.firmId,
      grossProfit: Math.round(grossProfit * 100) / 100,
      transactionCosts: Math.round(transactionCosts * 100) / 100,
      profitAfterCosts: Math.round(profitAfterCosts * 100) / 100,
      executionRisk: Math.round(avgExecRisk * 1000) / 1000,
      windowMs: Math.round(windowMs),
      requiredCapital: Math.round(avgMidpoint * 100),
      confidence: Math.round(confidence * 1000) / 1000,
      riskScore: Math.round(totalRisk * 1000) / 1000,
      competencyAdvantage: Math.round(competencyAdvantage * 1000) / 1000,
      liquidityFeasibility: Math.round(avgLiquidity * 1000) / 1000
    };
  }
  
  private getExpectedAssetRatio(assetA: AssetClass, assetB: AssetClass): number {
    const baseRatios: Partial<Record<AssetClass, number>> = {
      'GOLDEN_AGE_COMICS': 1.0,
      'SILVER_AGE_COMICS': 0.33,
      'BRONZE_AGE_COMICS': 0.08,
      'MODERN_AGE_COMICS': 0.01,
      'KEYS': 1.67,
      'PUBLISHER_EQUITY': 0.007,
      'CORPORATE_BONDS': 0.067,
      'FOREX_CURRENCY': 0.00007
    };
    
    const ratioA = baseRatios[assetA] ?? 1;
    const ratioB = baseRatios[assetB] ?? 1;
    
    return ratioA / ratioB;
  }
  
  private identifyClusters(edges: ArbitrageEdge[]): ArbitrageCluster[] {
    const clusters: ArbitrageCluster[] = [];
    const byAssetClass = new Map<AssetClass, ArbitrageEdge[]>();
    
    for (const edge of edges) {
      const ac = edge.sourceAssetClass;
      const existing = byAssetClass.get(ac) || [];
      existing.push(edge);
      byAssetClass.set(ac, existing);
    }
    
    for (const [assetClass, assetEdges] of byAssetClass.entries()) {
      if (assetEdges.length === 0) continue;
      
      const firms = new Set<string>();
      for (const edge of assetEdges) {
        firms.add(edge.sourceFirmId);
        firms.add(edge.targetFirmId);
      }
      
      const totalValue = assetEdges.reduce((sum, e) => sum + e.profitAfterCosts, 0);
      const avgConf = assetEdges.reduce((sum, e) => sum + e.confidence, 0) / assetEdges.length;
      
      let clusterType: 'FRAGMENTED' | 'CONCENTRATED' | 'DISTRIBUTED';
      if (firms.size <= 2) clusterType = 'CONCENTRATED';
      else if (firms.size >= 5) clusterType = 'DISTRIBUTED';
      else clusterType = 'FRAGMENTED';
      
      clusters.push({
        id: `cluster-${assetClass}`,
        assetClass,
        involvedFirms: Array.from(firms),
        edgeCount: assetEdges.length,
        totalOpportunityValue: Math.round(totalValue * 100) / 100,
        averageConfidence: Math.round(avgConf * 1000) / 1000,
        clusterType
      });
    }
    
    return clusters.sort((a, b) => b.totalOpportunityValue - a.totalOpportunityValue);
  }
  
  private calculateEfficiencyMetrics(
    edges: ArbitrageEdge[],
    spreads: SpreadData[]
  ): MarketEfficiencyMetrics {
    const totalSpreadValue = spreads.reduce((sum, s) => sum + s.midpoint, 0);
    const totalArbValue = edges.reduce((sum, e) => sum + e.profitAfterCosts, 0);
    
    const overallEfficiency = totalSpreadValue > 0
      ? Math.max(0, 1 - (totalArbValue / totalSpreadValue) * 100)
      : 1;
    
    const assetClassEfficiency = new Map<AssetClass, number>();
    for (const assetClass of ASSET_CLASSES) {
      const classEdges = edges.filter(e => e.sourceAssetClass === assetClass);
      const classSpreads = spreads.filter(s => s.assetClass === assetClass);
      
      const classSpreadValue = classSpreads.reduce((sum, s) => sum + s.midpoint, 0);
      const classArbValue = classEdges.reduce((sum, e) => sum + e.profitAfterCosts, 0);
      
      const efficiency = classSpreadValue > 0
        ? Math.max(0, 1 - (classArbValue / classSpreadValue) * 100)
        : 1;
      
      assetClassEfficiency.set(assetClass, Math.round(efficiency * 1000) / 1000);
    }
    
    const firmPairInefficiency = new Map<string, number>();
    for (const edge of edges) {
      const pairKey = [edge.sourceFirmId, edge.targetFirmId].sort().join('-');
      const current = firmPairInefficiency.get(pairKey) ?? 0;
      firmPairInefficiency.set(pairKey, current + edge.profitAfterCosts);
    }
    
    const arbitragePressure = edges.length / Math.max(1, spreads.length);
    
    return {
      overallEfficiency: Math.round(overallEfficiency * 1000) / 1000,
      assetClassEfficiency,
      firmPairInefficiency,
      arbitragePressure: Math.round(arbitragePressure * 1000) / 1000
    };
  }
  
  private calculateRiskDistribution(edges: ArbitrageEdge[]): RiskDistribution {
    const dist = { lowRisk: 0, mediumRisk: 0, highRisk: 0, extremeRisk: 0 };
    
    for (const edge of edges) {
      if (edge.riskScore < 0.25) dist.lowRisk++;
      else if (edge.riskScore < 0.5) dist.mediumRisk++;
      else if (edge.riskScore < 0.75) dist.highRisk++;
      else dist.extremeRisk++;
    }
    
    return dist;
  }
  
  public isReady(): boolean {
    return this.isInitialized;
  }
  
  public getStatus(): string {
    return this.isInitialized ? 'REAL_ENGINE_READY' : 'NOT_INITIALIZED';
  }
}

export const arbitrageGraphEngine = new ArbitrageGraphEngine();
export { ArbitrageGraphEngine };
