/**
 * ORDER BOOK ENGINE - REAL IMPLEMENTATION
 * 
 * Calculates spreads, depth, and execution quality based on:
 * - Firm competency matrices (ELITE → AVOID)
 * - Agent population aggregates (broker counts, client wealth tiers)
 * - Liquidity and volatility state
 * - Time since market open
 * 
 * CONSTRAINTS:
 * - No per-agent order generation
 * - No randomness without seed
 * - Deterministic outputs (same inputs = same outputs)
 * - Outputs state deltas, not actions
 */

import { AssetClass, ASSET_CLASSES, CompetencyRating, CANONICAL_FIRMS, FirmDefinition } from '../../data/canonicalFirms.js';

export interface OrderBookInput {
  activeFirmIds: string[];
  simulatedTime: Date;
  globalStressLevel: number;
  tickNumber: number;
  liquidityFactors?: Map<string, number>;
  volatilityState?: number;
}

export interface OrderFill {
  orderId: string;
  assetId: string;
  firmId: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  fillTime: Date;
  slippage: number;
}

export interface SpreadSnapshot {
  assetId: string;
  firmId: string;
  assetClass: AssetClass;
  bid: number;
  ask: number;
  spread: number;
  spreadBps: number;
  midpoint: number;
  timestamp: Date;
}

export interface DepthLevel {
  price: number;
  quantity: number;
  orderCount: number;
}

export interface MarketDepth {
  assetId: string;
  assetClass: AssetClass;
  firmId: string;
  bids: DepthLevel[];
  asks: DepthLevel[];
  imbalance: number;
  totalBidDepth: number;
  totalAskDepth: number;
  timestamp: Date;
}

export interface ExecutionQuality {
  firmId: string;
  assetClass: AssetClass;
  expectedSlippage: number;
  partialFillProbability: number;
  delayEstimateMs: number;
}

export interface OrderBookOutput {
  fills: OrderFill[];
  spreads: SpreadSnapshot[];
  depths: MarketDepth[];
  executionQualities: ExecutionQuality[];
  processedOrderCount: number;
  rejectedOrderCount: number;
  averageSlippage: number;
  averageSpreadBps: number;
  processingTimeMs: number;
}

const COMPETENCY_SPREAD_MODIFIERS: Record<CompetencyRating, number> = {
  'ELITE': 0.75,
  'STRONG': 0.90,
  'PASSABLE': 1.00,
  'WEAK': 1.15,
  'AVOID': 1.40
};

const COMPETENCY_DEPTH_MODIFIERS: Record<CompetencyRating, number> = {
  'ELITE': 1.25,
  'STRONG': 1.10,
  'PASSABLE': 1.00,
  'WEAK': 0.85,
  'AVOID': 0.60
};

const BASE_SPREADS_BPS: Record<AssetClass, number> = {
  'GOLDEN_AGE_COMICS': 150,
  'SILVER_AGE_COMICS': 120,
  'BRONZE_AGE_COMICS': 100,
  'MODERN_AGE_COMICS': 80,
  'KEYS': 200,
  'VARIANTS': 180,
  'CGC_SLABS': 100,
  'RAW_COMICS': 140,
  'ORIGINAL_ART': 300,
  'MEMORABILIA': 250,
  'PUBLISHER_EQUITY': 25,
  'CORPORATE_BONDS': 15,
  'OPTIONS_DERIVATIVES': 40,
  'FUTURES': 20,
  'ETFS_INDICES': 10,
  'FOREX_CURRENCY': 5,
  'COMMODITIES': 30,
  'REITS': 35,
  'STRUCTURED_PRODUCTS': 60,
  'CRYPTO_DIGITAL': 80
};

const BASE_PRICES: Record<AssetClass, number> = {
  'GOLDEN_AGE_COMICS': 15000,
  'SILVER_AGE_COMICS': 5000,
  'BRONZE_AGE_COMICS': 1200,
  'MODERN_AGE_COMICS': 150,
  'KEYS': 25000,
  'VARIANTS': 800,
  'CGC_SLABS': 3500,
  'RAW_COMICS': 400,
  'ORIGINAL_ART': 50000,
  'MEMORABILIA': 8000,
  'PUBLISHER_EQUITY': 100,
  'CORPORATE_BONDS': 1000,
  'OPTIONS_DERIVATIVES': 50,
  'FUTURES': 2500,
  'ETFS_INDICES': 250,
  'FOREX_CURRENCY': 1.0,
  'COMMODITIES': 75,
  'REITS': 45,
  'STRUCTURED_PRODUCTS': 10000,
  'CRYPTO_DIGITAL': 500
};

function seededRandom(seed: number): number {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

function mulberry32(seed: number): () => number {
  return function() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

class OrderBookEngine {
  private isInitialized: boolean = false;
  private firmCache: Map<string, FirmDefinition> = new Map();
  
  public initialize(): void {
    for (const firm of CANONICAL_FIRMS) {
      this.firmCache.set(firm.id, firm);
    }
    console.log('📚 OrderBookEngine: Initialized with real market mechanics');
    this.isInitialized = true;
  }
  
  public process(input: OrderBookInput): OrderBookOutput {
    const startTime = Date.now();
    const rng = mulberry32(input.tickNumber * 31337);
    
    const spreads: SpreadSnapshot[] = [];
    const depths: MarketDepth[] = [];
    const executionQualities: ExecutionQuality[] = [];
    
    for (const firmId of input.activeFirmIds) {
      const firm = this.firmCache.get(firmId);
      if (!firm || !firm.isActive) continue;
      
      const firmLiquidity = input.liquidityFactors?.get(firmId) ?? 1.0;
      const volatility = input.volatilityState ?? 0.15;
      const timeFactor = this.calculateTimeFactor(input.simulatedTime, firm);
      
      for (const assetClass of ASSET_CLASSES) {
        const competency = firm.competencies[assetClass];
        const spreadMod = COMPETENCY_SPREAD_MODIFIERS[competency];
        const depthMod = COMPETENCY_DEPTH_MODIFIERS[competency];
        
        const baseSpreadBps = BASE_SPREADS_BPS[assetClass];
        const stressSpreadMult = 1 + (input.globalStressLevel * 2.0);
        const volatilitySpreadMult = 1 + (volatility * 1.5);
        const liquiditySpreadMult = 2 - firmLiquidity;
        const timeSpreadMult = 1 + ((1 - timeFactor) * 0.3);
        
        const finalSpreadBps = baseSpreadBps 
          * spreadMod 
          * stressSpreadMult 
          * volatilitySpreadMult 
          * liquiditySpreadMult
          * timeSpreadMult;
        
        const basePrice = BASE_PRICES[assetClass];
        const priceNoise = (rng() - 0.5) * 0.002;
        const adjustedPrice = basePrice * (1 + priceNoise);
        const halfSpread = (adjustedPrice * finalSpreadBps) / 20000;
        
        const bid = adjustedPrice - halfSpread;
        const ask = adjustedPrice + halfSpread;
        
        const assetId = `${firmId}:${assetClass}`;
        
        spreads.push({
          assetId,
          firmId,
          assetClass,
          bid: Math.round(bid * 100) / 100,
          ask: Math.round(ask * 100) / 100,
          spread: Math.round((ask - bid) * 100) / 100,
          spreadBps: Math.round(finalSpreadBps * 10) / 10,
          midpoint: Math.round(adjustedPrice * 100) / 100,
          timestamp: input.simulatedTime
        });
        
        const baseDepth = this.calculateBaseDepth(firm, assetClass);
        const adjustedDepth = baseDepth * depthMod * firmLiquidity * (1 - input.globalStressLevel * 0.5);
        
        const depth = this.generateDepthLevels(
          adjustedPrice, 
          halfSpread, 
          adjustedDepth, 
          rng,
          input.globalStressLevel
        );
        
        depths.push({
          assetId,
          assetClass,
          firmId,
          bids: depth.bids,
          asks: depth.asks,
          imbalance: depth.imbalance,
          totalBidDepth: depth.totalBidDepth,
          totalAskDepth: depth.totalAskDepth,
          timestamp: input.simulatedTime
        });
        
        const execQuality = this.calculateExecutionQuality(
          firm,
          assetClass,
          firmLiquidity,
          input.globalStressLevel,
          volatility
        );
        executionQualities.push(execQuality);
      }
    }
    
    const avgSpreadBps = spreads.length > 0
      ? spreads.reduce((sum, s) => sum + s.spreadBps, 0) / spreads.length
      : 0;
    
    const avgSlippage = executionQualities.length > 0
      ? executionQualities.reduce((sum, e) => sum + e.expectedSlippage, 0) / executionQualities.length
      : 0;
    
    return {
      fills: [],
      spreads,
      depths,
      executionQualities,
      processedOrderCount: 0,
      rejectedOrderCount: 0,
      averageSlippage: Math.round(avgSlippage * 10000) / 10000,
      averageSpreadBps: Math.round(avgSpreadBps * 10) / 10,
      processingTimeMs: Date.now() - startTime
    };
  }
  
  private calculateTimeFactor(simulatedTime: Date, firm: FirmDefinition): number {
    const hour = simulatedTime.getUTCHours();
    const firmHour = (hour + firm.utcOffset) % 24;
    
    const marketOpen = 9;
    const marketClose = 17;
    
    if (firmHour < marketOpen || firmHour >= marketClose) {
      return 0.3;
    }
    
    const midday = (marketOpen + marketClose) / 2;
    const distanceFromMidDay = Math.abs(firmHour - midday);
    const maxDistance = (marketClose - marketOpen) / 2;
    
    return 1.0 - (distanceFromMidDay / maxDistance) * 0.3;
  }
  
  private calculateBaseDepth(firm: FirmDefinition, assetClass: AssetClass): number {
    const brokerCapacity = firm.brokerCount * firm.avgClientsPerBroker;
    const aumFactor = Math.log10(firm.aumBillions + 1) / 4;
    
    const sizeTierMultiplier = {
      'GIANT': 2.0,
      'LARGE': 1.5,
      'MID': 1.0,
      'SMALL': 0.7,
      'BOUTIQUE': 0.4
    }[firm.sizeTier];
    
    const assetLiquidityBase = {
      'PUBLISHER_EQUITY': 10000,
      'CORPORATE_BONDS': 8000,
      'ETFS_INDICES': 15000,
      'FOREX_CURRENCY': 50000,
      'FUTURES': 12000,
      'OPTIONS_DERIVATIVES': 5000,
      'COMMODITIES': 8000,
      'REITS': 4000,
      'STRUCTURED_PRODUCTS': 2000,
      'CRYPTO_DIGITAL': 6000,
      'GOLDEN_AGE_COMICS': 50,
      'SILVER_AGE_COMICS': 200,
      'BRONZE_AGE_COMICS': 500,
      'MODERN_AGE_COMICS': 2000,
      'KEYS': 30,
      'VARIANTS': 300,
      'CGC_SLABS': 400,
      'RAW_COMICS': 1000,
      'ORIGINAL_ART': 20,
      'MEMORABILIA': 100
    }[assetClass];
    
    return assetLiquidityBase * sizeTierMultiplier * aumFactor * (brokerCapacity / 50000);
  }
  
  private generateDepthLevels(
    midPrice: number,
    halfSpread: number,
    baseDepth: number,
    rng: () => number,
    stressLevel: number
  ): { 
    bids: DepthLevel[]; 
    asks: DepthLevel[]; 
    imbalance: number;
    totalBidDepth: number;
    totalAskDepth: number;
  } {
    const bids: DepthLevel[] = [];
    const asks: DepthLevel[] = [];
    const levels = 5;
    
    let totalBidQty = 0;
    let totalAskQty = 0;
    
    const stressSkew = stressLevel * 0.4;
    
    for (let i = 0; i < levels; i++) {
      const levelDistance = (i + 1) * halfSpread * 0.5;
      const levelDepthDecay = Math.pow(0.7, i);
      
      const bidNoise = 0.8 + rng() * 0.4;
      const askNoise = 0.8 + rng() * 0.4;
      
      const bidQty = Math.floor(baseDepth * levelDepthDecay * bidNoise * (1 - stressSkew));
      const askQty = Math.floor(baseDepth * levelDepthDecay * askNoise * (1 + stressSkew * 0.5));
      
      const bidOrders = Math.max(1, Math.floor(bidQty / (100 + rng() * 200)));
      const askOrders = Math.max(1, Math.floor(askQty / (100 + rng() * 200)));
      
      bids.push({
        price: Math.round((midPrice - halfSpread - levelDistance) * 100) / 100,
        quantity: bidQty,
        orderCount: bidOrders
      });
      
      asks.push({
        price: Math.round((midPrice + halfSpread + levelDistance) * 100) / 100,
        quantity: askQty,
        orderCount: askOrders
      });
      
      totalBidQty += bidQty;
      totalAskQty += askQty;
    }
    
    const imbalance = totalAskQty > 0 
      ? (totalBidQty - totalAskQty) / (totalBidQty + totalAskQty)
      : 0;
    
    return { 
      bids, 
      asks, 
      imbalance: Math.round(imbalance * 1000) / 1000,
      totalBidDepth: totalBidQty,
      totalAskDepth: totalAskQty
    };
  }
  
  private calculateExecutionQuality(
    firm: FirmDefinition,
    assetClass: AssetClass,
    liquidity: number,
    stressLevel: number,
    volatility: number
  ): ExecutionQuality {
    const competency = firm.competencies[assetClass];
    
    const baseSlippage = {
      'ELITE': 0.001,
      'STRONG': 0.002,
      'PASSABLE': 0.004,
      'WEAK': 0.008,
      'AVOID': 0.015
    }[competency];
    
    const slippage = baseSlippage * (2 - liquidity) * (1 + stressLevel) * (1 + volatility);
    
    const partialFillBase = {
      'ELITE': 0.05,
      'STRONG': 0.10,
      'PASSABLE': 0.20,
      'WEAK': 0.35,
      'AVOID': 0.50
    }[competency];
    
    const partialFillProb = Math.min(0.9, partialFillBase * (2 - liquidity) * (1 + stressLevel * 0.5));
    
    const delayBase = {
      'GIANT': 50,
      'LARGE': 100,
      'MID': 200,
      'SMALL': 400,
      'BOUTIQUE': 800
    }[firm.sizeTier];
    
    const delayMs = delayBase * (2 - liquidity) * (1 + stressLevel * 2);
    
    return {
      firmId: firm.id,
      assetClass,
      expectedSlippage: Math.round(slippage * 10000) / 10000,
      partialFillProbability: Math.round(partialFillProb * 1000) / 1000,
      delayEstimateMs: Math.round(delayMs)
    };
  }
  
  public isReady(): boolean {
    return this.isInitialized;
  }
  
  public getStatus(): string {
    return this.isInitialized ? 'REAL_ENGINE_READY' : 'NOT_INITIALIZED';
  }
}

export const orderBookEngine = new OrderBookEngine();
export { OrderBookEngine };
