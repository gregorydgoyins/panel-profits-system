/**
 * ASSET PRICING SERVICE
 * 
 * Unified pricing for ALL asset types in Panel Profits.
 * Every price comes with confidence state and order book context.
 * 
 * Asset Categories:
 * - EQUITY: Characters, Creators, Publishers (Common, Variant, Preferred)
 * - BOND: Treasury, Corporate, Municipal
 * - DERIVATIVE: Options, Futures, Swaps
 * - STRUCTURED: ABS, MBS, CDO, CLO
 * - FUND: ETFs, Index Funds, Mutual Funds, REITs, Hedge Funds
 * - ALTERNATIVE: Private Equity, Commodities, Exotics
 * 
 * Pricing Philosophy:
 * - No price without order book context
 * - Confidence states are mandatory
 * - Time-aware pricing (market hours)
 * - WAV-backed equities first, then extend
 */

import { v4 as uuidv4 } from 'uuid';
import * as PriceConfidence from './priceConfidenceService.js';
import * as OrderBook from './orderBookEngineService.js';
import * as MarketHours from './marketHoursService.js';

export type AssetCategory = 
  | 'EQUITY'
  | 'BOND'
  | 'DERIVATIVE'
  | 'STRUCTURED'
  | 'FUND'
  | 'ALTERNATIVE';

export type EquityType = 'COMMON' | 'VARIANT' | 'PREFERRED';
export type BondType = 'TREASURY' | 'CORPORATE' | 'MUNICIPAL';
export type FundType = 'ETF' | 'INDEX_FUND' | 'MUTUAL_FUND' | 'REIT' | 'HEDGE_FUND';

export interface AssetPriceRequest {
  assetId: string;
  category: AssetCategory;
  subType?: string;
  
  modelPrice?: number;
  wavConditioned?: number;
  
  requireLiveBook?: boolean;
  includeDepth?: boolean;
  includeImpact?: boolean;
  impactQuantity?: number;
}

export interface AssetPrice {
  assetId: string;
  category: AssetCategory;
  subType?: string;
  
  price: number;
  displayPrice: string;
  isActionable: boolean;
  
  confidence: PriceConfidence.PriceConfidence;
  marketState: MarketHours.MarketState;
  
  bestBid: number | null;
  bestAsk: number | null;
  midPrice: number | null;
  spread: number;
  spreadBps: number;
  
  depth?: {
    bids: { price: number; quantity: number; cumulative: number }[];
    asks: { price: number; quantity: number; cumulative: number }[];
  };
  
  impact?: OrderBook.MarketImpact;
  
  source: 'ORDER_BOOK' | 'MODEL' | 'WAV' | 'REFERENCE';
  timestamp: Date;
}

interface AssetRecord {
  assetId: string;
  category: AssetCategory;
  subType?: string;
  name: string;
  modelPrice: number;
  wavConditioned?: number;
  createdAt: Date;
  updatedAt: Date;
}

const assetRegistry: Map<string, AssetRecord> = new Map();

const PRICE_SOURCES: Record<AssetCategory, string[]> = {
  EQUITY: ['ORDER_BOOK', 'WAV', 'MODEL'],
  BOND: ['ORDER_BOOK', 'MODEL', 'REFERENCE'],
  DERIVATIVE: ['ORDER_BOOK', 'MODEL'],
  STRUCTURED: ['MODEL', 'REFERENCE'],
  FUND: ['ORDER_BOOK', 'MODEL', 'REFERENCE'],
  ALTERNATIVE: ['MODEL', 'REFERENCE']
};

export function registerAsset(
  assetId: string,
  category: AssetCategory,
  name: string,
  modelPrice: number,
  options?: {
    subType?: string;
    wavConditioned?: number;
  }
): AssetRecord {
  const record: AssetRecord = {
    assetId,
    category,
    subType: options?.subType,
    name,
    modelPrice,
    wavConditioned: options?.wavConditioned,
    createdAt: new Date(),
    updatedAt: new Date()
  };
  
  assetRegistry.set(assetId, record);
  
  OrderBook.resetOrderBook(assetId);
  
  return record;
}

export function getAsset(assetId: string): AssetRecord | null {
  return assetRegistry.get(assetId) || null;
}

export function updateModelPrice(assetId: string, modelPrice: number): boolean {
  const record = assetRegistry.get(assetId);
  if (!record) return false;
  
  record.modelPrice = modelPrice;
  record.updatedAt = new Date();
  assetRegistry.set(assetId, record);
  return true;
}

export function updateWav(assetId: string, wavConditioned: number): boolean {
  const record = assetRegistry.get(assetId);
  if (!record) return false;
  
  record.wavConditioned = wavConditioned;
  record.updatedAt = new Date();
  assetRegistry.set(assetId, record);
  return true;
}

export function getPrice(request: AssetPriceRequest): AssetPrice {
  const now = new Date();
  const marketState = MarketHours.getMarketState(now);
  
  const record = assetRegistry.get(request.assetId);
  let basePrice = request.modelPrice || record?.modelPrice || 0;
  const category = request.category || record?.category || 'EQUITY';
  const subType = request.subType || record?.subType;
  
  const orderBookData = PriceConfidence.getBestBidAsk(request.assetId);
  const confidence = getConfidenceForAsset(request.assetId, marketState.isOpen);
  
  let price: number;
  let source: 'ORDER_BOOK' | 'MODEL' | 'WAV' | 'REFERENCE';
  let isActionable = true;
  
  if (request.requireLiveBook && confidence.state !== 'LIVE') {
    price = 0;
    source = 'MODEL';
    isActionable = false;
  } else if (orderBookData.midPrice !== null && confidence.state === 'LIVE') {
    price = orderBookData.midPrice;
    source = 'ORDER_BOOK';
  } else if (orderBookData.midPrice !== null && confidence.state === 'THIN') {
    price = orderBookData.midPrice;
    source = 'ORDER_BOOK';
  } else if (request.wavConditioned || record?.wavConditioned) {
    price = (request.wavConditioned || record?.wavConditioned || basePrice) / 100;
    source = 'WAV';
  } else {
    price = basePrice;
    source = 'MODEL';
  }
  
  if (!marketState.isOpen) {
    source = 'REFERENCE';
    isActionable = false;
  }
  
  price = adjustPriceForMarketState(price, marketState, confidence);
  
  price = Math.round(price * 100) / 100;
  const displayPrice = formatPrice(price);
  
  let depth;
  if (request.includeDepth) {
    depth = OrderBook.getDepth(request.assetId);
  }
  
  let impact;
  if (request.includeImpact && request.impactQuantity) {
    impact = OrderBook.estimateMarketImpact(request.assetId, 'BUY', request.impactQuantity) || undefined;
  }
  
  return {
    assetId: request.assetId,
    category,
    subType,
    price,
    displayPrice,
    isActionable,
    confidence,
    marketState,
    bestBid: orderBookData.bestBid,
    bestAsk: orderBookData.bestAsk,
    midPrice: orderBookData.midPrice,
    spread: orderBookData.spread,
    spreadBps: Math.round(orderBookData.spreadBps),
    depth,
    impact,
    source,
    timestamp: now
  };
}

function getConfidenceForAsset(
  assetId: string,
  marketOpen: boolean
): PriceConfidence.PriceConfidence {
  const book = PriceConfidence.getOrderBook(assetId);
  
  if (!book) {
    return {
      state: marketOpen ? 'INDICATIVE' : 'CLOSED',
      confidence: marketOpen ? 20 : 0,
      lastTradeAt: null,
      lastQuoteAt: null,
      bidDepth: 0,
      askDepth: 0,
      spread: 0,
      spreadBps: 0,
      imbalance: 0,
      staleMinutes: 0,
      reason: marketOpen ? 'No order book data - price from model' : 'Market closed'
    };
  }
  
  return PriceConfidence.determineConfidenceState(book, marketOpen);
}

function adjustPriceForMarketState(
  price: number,
  marketState: MarketHours.MarketState,
  confidence: PriceConfidence.PriceConfidence
): number {
  if (confidence.state === 'STALE') {
    const decayFactor = Math.max(0.9, 1 - confidence.staleMinutes * 0.0001);
    price = price * decayFactor;
  }
  
  return price;
}

function formatPrice(price: number): string {
  if (price >= 1000) {
    return `$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `$${price.toFixed(2)}`;
}

export function getPrices(requests: AssetPriceRequest[]): AssetPrice[] {
  return requests.map(req => getPrice(req));
}

export function seedOrderBook(
  assetId: string,
  basePrice: number,
  options?: {
    bidLevels?: number;
    askLevels?: number;
    depthPerLevel?: number;
    spreadBps?: number;
  }
): void {
  const {
    bidLevels = 10,
    askLevels = 10,
    depthPerLevel = 100,
    spreadBps = 50
  } = options || {};
  
  const halfSpread = (spreadBps / 10000) * basePrice / 2;
  const bestBid = basePrice - halfSpread;
  const bestAsk = basePrice + halfSpread;
  
  for (let i = 0; i < bidLevels; i++) {
    const price = Math.round((bestBid - i * halfSpread * 0.5) * 100) / 100;
    const quantity = depthPerLevel * (1 + Math.random() * 0.5);
    OrderBook.submitOrder(assetId, 'MARKET_MAKER', 'BUY', 'LIMIT', quantity, price);
  }
  
  for (let i = 0; i < askLevels; i++) {
    const price = Math.round((bestAsk + i * halfSpread * 0.5) * 100) / 100;
    const quantity = depthPerLevel * (1 + Math.random() * 0.5);
    OrderBook.submitOrder(assetId, 'MARKET_MAKER', 'SELL', 'LIMIT', quantity, price);
  }
}

export function simulateTrade(
  assetId: string,
  side: 'BUY' | 'SELL',
  quantity: number
): OrderBook.MatchResult {
  return OrderBook.submitOrder(assetId, 'SIMULATION', side, 'MARKET', quantity);
}

export function getPriceSummary(assetId: string): {
  price: number;
  displayPrice: string;
  confidenceState: PriceConfidence.PriceConfidenceState;
  confidenceScore: number;
  marketSession: MarketHours.MarketSession;
  isActionable: boolean;
  reason: string;
} {
  const priceData = getPrice({ assetId, category: 'EQUITY' });
  
  const isActionable = 
    priceData.marketState.canTrade && 
    (priceData.confidence.state === 'LIVE' || priceData.confidence.state === 'THIN');
  
  return {
    price: priceData.price,
    displayPrice: priceData.displayPrice,
    confidenceState: priceData.confidence.state,
    confidenceScore: priceData.confidence.confidence,
    marketSession: priceData.marketState.session,
    isActionable,
    reason: priceData.confidence.reason
  };
}

export function getAssetsByCategory(category: AssetCategory): AssetRecord[] {
  return Array.from(assetRegistry.values()).filter(r => r.category === category);
}

export function getAllAssets(): AssetRecord[] {
  return Array.from(assetRegistry.values());
}

export function getStatistics(): {
  totalAssets: number;
  byCategory: Record<AssetCategory, number>;
  orderBookStats: ReturnType<typeof OrderBook.getStatistics>;
  confidenceStats: ReturnType<typeof PriceConfidence.getConfidenceStats>;
  marketState: MarketHours.MarketState;
} {
  const byCategory: Record<AssetCategory, number> = {
    EQUITY: 0,
    BOND: 0,
    DERIVATIVE: 0,
    STRUCTURED: 0,
    FUND: 0,
    ALTERNATIVE: 0
  };
  
  for (const record of assetRegistry.values()) {
    byCategory[record.category]++;
  }
  
  return {
    totalAssets: assetRegistry.size,
    byCategory,
    orderBookStats: OrderBook.getStatistics(),
    confidenceStats: PriceConfidence.getConfidenceStats(),
    marketState: MarketHours.getMarketState()
  };
}

export function resetEngine(): void {
  assetRegistry.clear();
  OrderBook.resetEngine();
}
