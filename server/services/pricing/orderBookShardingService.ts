/**
 * ORDER BOOK SHARDING & INDEXING SERVICE
 * 
 * PPCTG-Aware Order Book Infrastructure
 * 
 * SHARDING STRATEGY:
 * - All order books sharded by PPCTG.asset_class
 * - No cross-class books
 * - No mixed liquidity pools
 * 
 * SECONDARY SHARD (Hot Partitioning):
 * - Within each shard, partition by hash(PPCTG.root) % N
 * 
 * INDEXING:
 * - (ppctg_ticker, side, price)
 * - (ppctg_ticker, timestamp)
 * - (state, timestamp)
 * - Selective modifier indexing: .G## (grade), .N (newsstand), .V* (variant)
 */

import { TickerGrammarService, ParsedTicker, AssetClass, PrintRun } from '../ticker/tickerGrammarService';
import { LiquidityDecayEngine, PriceConfidenceState } from './liquidityDecayEngine';

export type OrderSide = 'BID' | 'ASK';

export interface OrderBookLevel {
  price: number;
  quantity: number;
  orderCount: number;
}

export interface Order {
  id: string;
  ticker: string;
  side: OrderSide;
  price: number;
  quantity: number;
  brokerId: string;
  timestamp: Date;
  state: PriceConfidenceState;
}

export interface OrderBookRecord {
  ticker: string;
  assetClass: AssetClass;
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
  lastTradePrice: number | null;
  lastTradeAt: Date | null;
  trades24h: number;
  volume24h: number;
  state: PriceConfidenceState;
  createdAt: Date;
  updatedAt: Date;
}

export interface ShardStats {
  assetClass: AssetClass;
  orderBookCount: number;
  totalOrders: number;
  totalVolume: number;
}

type ShardKey = AssetClass;

const SHARD_NAMES: Record<AssetClass, string> = {
  [AssetClass.EQ]: 'shard_eq',
  [AssetClass.BD]: 'shard_bd',
  [AssetClass.OP]: 'shard_op',
  [AssetClass.FT]: 'shard_ft',
  [AssetClass.SW]: 'shard_sw',
  [AssetClass.SP]: 'shard_sp',
  [AssetClass.CM]: 'shard_cm',
  [AssetClass.FD]: 'shard_fd',
  [AssetClass.WR]: 'shard_wr',
  [AssetClass.NC]: 'shard_nc',
  [AssetClass.NW]: 'shard_nw',
  [AssetClass.NL]: 'shard_nl',
  [AssetClass.NT]: 'shard_nt',
};

const orderBookShards: Map<ShardKey, Map<string, OrderBookRecord>> = new Map();
const orderRegistry: Map<string, Order> = new Map();

const tickerToShard: Map<string, ShardKey> = new Map();
const stateIndex: Map<PriceConfidenceState, Set<string>> = new Map();
const gradeIndex: Map<string, Set<string>> = new Map();
const newstandIndex: Set<string> = new Set();
const variantIndex: Map<string, Set<string>> = new Map();

function initializeShards(): void {
  for (const assetClass of Object.values(AssetClass)) {
    if (!orderBookShards.has(assetClass)) {
      orderBookShards.set(assetClass, new Map());
    }
  }
  
  for (const state of ['LIVE', 'THIN', 'INDICATIVE', 'STALE', 'CLOSED'] as PriceConfidenceState[]) {
    if (!stateIndex.has(state)) {
      stateIndex.set(state, new Set());
    }
  }
}

initializeShards();

export function getShardForTicker(ticker: string): ShardKey | null {
  const cached = tickerToShard.get(ticker);
  if (cached) return cached;
  
  const parsed = TickerGrammarService.parse(ticker);
  if (!parsed || !parsed.isValid) {
    return null;
  }
  
  const shardKey = parsed.assetClass;
  tickerToShard.set(ticker, shardKey);
  return shardKey;
}

export function getShardName(assetClass: AssetClass): string {
  return SHARD_NAMES[assetClass];
}

function hashRoot(root: string, partitions: number = 16): number {
  let hash = 0;
  for (let i = 0; i < root.length; i++) {
    hash = ((hash << 5) - hash) + root.charCodeAt(i);
    hash = hash & hash;
  }
  return Math.abs(hash) % partitions;
}

function updateModifierIndexes(ticker: string, parsed: ParsedTicker): void {
  const modifiers = parsed.modifiers;
  
  if (modifiers.grade !== undefined) {
    const gradeKey = `G${modifiers.grade.toFixed(1)}`;
    if (!gradeIndex.has(gradeKey)) {
      gradeIndex.set(gradeKey, new Set());
    }
    gradeIndex.get(gradeKey)!.add(ticker);
  }
  
  if (modifiers.printRun === PrintRun.NEWSSTAND) {
    newstandIndex.add(ticker);
  }
  
  if (modifiers.variant) {
    const variantKey = modifiers.variant;
    if (!variantIndex.has(variantKey)) {
      variantIndex.set(variantKey, new Set());
    }
    variantIndex.get(variantKey)!.add(ticker);
  }
}

function removeFromModifierIndexes(ticker: string): void {
  for (const tickers of gradeIndex.values()) {
    tickers.delete(ticker);
  }
  newstandIndex.delete(ticker);
  for (const tickers of variantIndex.values()) {
    tickers.delete(ticker);
  }
}

export function createOrderBook(ticker: string): OrderBookRecord | null {
  const parsed = TickerGrammarService.parse(ticker);
  if (!parsed || !parsed.isValid) {
    return null;
  }
  
  const shardKey = parsed.assetClass;
  const shard = orderBookShards.get(shardKey);
  if (!shard) {
    return null;
  }
  
  if (shard.has(ticker)) {
    return shard.get(ticker)!;
  }
  
  const now = new Date();
  const orderBook: OrderBookRecord = {
    ticker,
    assetClass: shardKey,
    bids: [],
    asks: [],
    lastTradePrice: null,
    lastTradeAt: null,
    trades24h: 0,
    volume24h: 0,
    state: 'INDICATIVE',
    createdAt: now,
    updatedAt: now,
  };
  
  shard.set(ticker, orderBook);
  tickerToShard.set(ticker, shardKey);
  
  stateIndex.get('INDICATIVE')!.add(ticker);
  
  updateModifierIndexes(ticker, parsed);
  
  LiquidityDecayEngine.initializeAssetLiquidity(ticker);
  
  return orderBook;
}

export function getOrderBook(ticker: string): OrderBookRecord | null {
  const shardKey = getShardForTicker(ticker);
  if (!shardKey) return null;
  
  const shard = orderBookShards.get(shardKey);
  if (!shard) return null;
  
  return shard.get(ticker) || null;
}

export function addOrder(order: Omit<Order, 'id' | 'timestamp' | 'state'>): Order | null {
  let book = getOrderBook(order.ticker);
  if (!book) {
    book = createOrderBook(order.ticker);
    if (!book) return null;
  }
  
  const orderId = `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  const now = new Date();
  
  const liquidity = LiquidityDecayEngine.getAssetLiquidity(order.ticker);
  const state = liquidity?.state || 'INDICATIVE';
  
  const fullOrder: Order = {
    id: orderId,
    ticker: order.ticker,
    side: order.side,
    price: order.price,
    quantity: order.quantity,
    brokerId: order.brokerId,
    timestamp: now,
    state,
  };
  
  orderRegistry.set(orderId, fullOrder);
  
  const levels = order.side === 'BID' ? book.bids : book.asks;
  const existingLevel = levels.find(l => l.price === order.price);
  
  if (existingLevel) {
    existingLevel.quantity += order.quantity;
    existingLevel.orderCount += 1;
  } else {
    levels.push({
      price: order.price,
      quantity: order.quantity,
      orderCount: 1,
    });
    
    if (order.side === 'BID') {
      book.bids.sort((a, b) => b.price - a.price);
    } else {
      book.asks.sort((a, b) => a.price - b.price);
    }
  }
  
  book.updatedAt = now;
  updateBookState(book);
  
  return fullOrder;
}

export function removeOrder(orderId: string): boolean {
  const order = orderRegistry.get(orderId);
  if (!order) return false;
  
  const book = getOrderBook(order.ticker);
  if (!book) return false;
  
  const levels = order.side === 'BID' ? book.bids : book.asks;
  const levelIndex = levels.findIndex(l => l.price === order.price);
  
  if (levelIndex >= 0) {
    levels[levelIndex].quantity -= order.quantity;
    levels[levelIndex].orderCount = Math.max(0, levels[levelIndex].orderCount - 1);
    
    if (levels[levelIndex].quantity <= 0) {
      levels.splice(levelIndex, 1);
    }
  }
  
  orderRegistry.delete(orderId);
  book.updatedAt = new Date();
  updateBookState(book);
  
  return true;
}

export function executeTrade(
  ticker: string,
  price: number,
  quantity: number
): { success: boolean; book?: OrderBookRecord } {
  let book = getOrderBook(ticker);
  if (!book) {
    book = createOrderBook(ticker);
    if (!book) return { success: false };
  }
  
  const now = new Date();
  
  book.lastTradePrice = price;
  book.lastTradeAt = now;
  book.trades24h += 1;
  book.volume24h += price * quantity;
  book.updatedAt = now;
  
  LiquidityDecayEngine.recordTrade(ticker);
  
  updateBookState(book);
  
  return { success: true, book };
}

function updateBookState(book: OrderBookRecord): void {
  const liquidity = LiquidityDecayEngine.getAssetLiquidity(book.ticker);
  const newState = liquidity?.state || 'INDICATIVE';
  
  if (book.state !== newState) {
    stateIndex.get(book.state)?.delete(book.ticker);
    stateIndex.get(newState)?.add(book.ticker);
    book.state = newState;
  }
}

export function getBestBidAsk(ticker: string): {
  bestBid: number | null;
  bestAsk: number | null;
  midPrice: number | null;
  spread: number;
  spreadBps: number;
} {
  const book = getOrderBook(ticker);
  if (!book) {
    return { bestBid: null, bestAsk: null, midPrice: null, spread: 0, spreadBps: 0 };
  }
  
  const bestBid = book.bids[0]?.price || null;
  const bestAsk = book.asks[0]?.price || null;
  
  let midPrice: number | null = null;
  let spread = 0;
  let spreadBps = 0;
  
  if (bestBid !== null && bestAsk !== null) {
    midPrice = (bestBid + bestAsk) / 2;
    spread = (bestAsk - bestBid) / midPrice;
    spreadBps = spread * 10000;
  }
  
  return { bestBid, bestAsk, midPrice, spread, spreadBps };
}

export function getMarketDepth(ticker: string, levels: number = 10): {
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
  totalBidDepth: number;
  totalAskDepth: number;
  imbalance: number;
} {
  const book = getOrderBook(ticker);
  if (!book) {
    return { bids: [], asks: [], totalBidDepth: 0, totalAskDepth: 0, imbalance: 0 };
  }
  
  const bids = book.bids.slice(0, levels);
  const asks = book.asks.slice(0, levels);
  
  const totalBidDepth = bids.reduce((sum, l) => sum + l.quantity * l.price, 0);
  const totalAskDepth = asks.reduce((sum, l) => sum + l.quantity * l.price, 0);
  const total = totalBidDepth + totalAskDepth;
  const imbalance = total > 0 ? (totalBidDepth - totalAskDepth) / total : 0;
  
  return { bids, asks, totalBidDepth, totalAskDepth, imbalance };
}

export function queryByState(state: PriceConfidenceState): string[] {
  return Array.from(stateIndex.get(state) || []);
}

export function queryByGrade(grade: number): string[] {
  const gradeKey = `G${grade.toFixed(1)}`;
  return Array.from(gradeIndex.get(gradeKey) || []);
}

export function queryNewsstand(): string[] {
  return Array.from(newstandIndex);
}

export function queryByVariant(variantCode: string): string[] {
  return Array.from(variantIndex.get(variantCode) || []);
}

export function queryByShard(assetClass: AssetClass): string[] {
  const shard = orderBookShards.get(assetClass);
  if (!shard) return [];
  return Array.from(shard.keys());
}

export function getShardStats(assetClass: AssetClass): ShardStats | null {
  const shard = orderBookShards.get(assetClass);
  if (!shard) return null;
  
  let totalOrders = 0;
  let totalVolume = 0;
  
  for (const book of shard.values()) {
    totalOrders += book.bids.reduce((sum, l) => sum + l.orderCount, 0);
    totalOrders += book.asks.reduce((sum, l) => sum + l.orderCount, 0);
    totalVolume += book.volume24h;
  }
  
  return {
    assetClass,
    orderBookCount: shard.size,
    totalOrders,
    totalVolume,
  };
}

export function getAllShardStats(): ShardStats[] {
  const stats: ShardStats[] = [];
  
  for (const assetClass of Object.values(AssetClass)) {
    const shardStats = getShardStats(assetClass);
    if (shardStats) {
      stats.push(shardStats);
    }
  }
  
  return stats;
}

export function deleteOrderBook(ticker: string): boolean {
  const shardKey = getShardForTicker(ticker);
  if (!shardKey) return false;
  
  const shard = orderBookShards.get(shardKey);
  if (!shard) return false;
  
  if (!shard.has(ticker)) return false;
  
  const book = shard.get(ticker)!;
  stateIndex.get(book.state)?.delete(ticker);
  removeFromModifierIndexes(ticker);
  tickerToShard.delete(ticker);
  
  for (const [orderId, order] of orderRegistry.entries()) {
    if (order.ticker === ticker) {
      orderRegistry.delete(orderId);
    }
  }
  
  shard.delete(ticker);
  LiquidityDecayEngine.removeAsset(ticker);
  
  return true;
}

export function resetShard(assetClass: AssetClass): void {
  const shard = orderBookShards.get(assetClass);
  if (!shard) return;
  
  for (const ticker of shard.keys()) {
    stateIndex.get(shard.get(ticker)!.state)?.delete(ticker);
    removeFromModifierIndexes(ticker);
    tickerToShard.delete(ticker);
    LiquidityDecayEngine.removeAsset(ticker);
  }
  
  for (const [orderId, order] of orderRegistry.entries()) {
    const orderShard = getShardForTicker(order.ticker);
    if (orderShard === assetClass) {
      orderRegistry.delete(orderId);
    }
  }
  
  shard.clear();
}

export function resetAllShards(): void {
  for (const assetClass of Object.values(AssetClass)) {
    resetShard(assetClass);
  }
  
  orderRegistry.clear();
  tickerToShard.clear();
  gradeIndex.clear();
  newstandIndex.clear();
  variantIndex.clear();
  
  for (const state of stateIndex.keys()) {
    stateIndex.get(state)?.clear();
  }
  
  LiquidityDecayEngine.resetEngine();
}

export function validateCrossShardIsolation(): {
  valid: boolean;
  violations: string[];
} {
  const violations: string[] = [];
  
  for (const [assetClass, shard] of orderBookShards.entries()) {
    for (const [ticker, book] of shard.entries()) {
      if (book.assetClass !== assetClass) {
        violations.push(`Ticker ${ticker} in shard ${assetClass} but has class ${book.assetClass}`);
      }
    }
  }
  
  return {
    valid: violations.length === 0,
    violations,
  };
}

export const OrderBookShardingService = {
  getShardForTicker,
  getShardName,
  createOrderBook,
  getOrderBook,
  addOrder,
  removeOrder,
  executeTrade,
  getBestBidAsk,
  getMarketDepth,
  queryByState,
  queryByGrade,
  queryNewsstand,
  queryByVariant,
  queryByShard,
  getShardStats,
  getAllShardStats,
  deleteOrderBook,
  resetShard,
  resetAllShards,
  validateCrossShardIsolation,
  SHARD_NAMES,
};

export default OrderBookShardingService;
