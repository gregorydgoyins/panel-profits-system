/**
 * PRICE CONFIDENCE STATE SERVICE
 * 
 * Every price in Panel Profits carries metadata about its reliability.
 * No price shown to a broker may exist without an order-book context.
 * 
 * PRICE STATES:
 * - LIVE: Active order book with depth and recent trades
 * - THIN: Low depth, wide spread, limited liquidity
 * - INDICATIVE: No trades, price inferred from model or reference
 * - STALE: No activity for extended period, frozen
 * - CLOSED: Market closed, historical reference only
 * 
 * Visual rules:
 * - LIVE: Full color, animated
 * - THIN: Desaturated, caution indicator
 * - INDICATIVE: Dimmed, asterisk/tilde notation
 * - STALE: Grayed out, timestamp shown
 * - CLOSED: Locked icon, no interaction
 */

import { v4 as uuidv4 } from 'uuid';

export type PriceConfidenceState = 'LIVE' | 'THIN' | 'INDICATIVE' | 'STALE' | 'CLOSED';

export interface PriceConfidence {
  state: PriceConfidenceState;
  confidence: number;           // 0-100 score
  lastTradeAt: Date | null;
  lastQuoteAt: Date | null;
  bidDepth: number;             // Total bid volume
  askDepth: number;             // Total ask volume
  spread: number;               // Bid-ask spread as percentage
  spreadBps: number;            // Spread in basis points
  imbalance: number;            // -1 to 1 (negative = more asks)
  staleMinutes: number;         // Minutes since last activity
  reason: string;               // Human-readable explanation
}

export interface OrderBookSnapshot {
  assetId: string;
  timestamp: Date;
  bids: OrderBookLevel[];       // Sorted descending by price
  asks: OrderBookLevel[];       // Sorted ascending by price
  lastTradePrice: number | null;
  lastTradeAt: Date | null;
  trades24h: number;
  volume24h: number;
}

export interface OrderBookLevel {
  price: number;
  quantity: number;
  orderCount: number;
}

export interface PricedAsset {
  assetId: string;
  price: number;
  confidence: PriceConfidence;
  orderBook: OrderBookSnapshot;
  updatedAt: Date;
}

const THRESHOLDS = {
  LIVE: {
    minBidDepth: 1000,
    minAskDepth: 1000,
    maxSpreadBps: 100,          // 1%
    maxStaleMinutes: 5,
    minTrades24h: 10
  },
  THIN: {
    minBidDepth: 100,
    minAskDepth: 100,
    maxSpreadBps: 500,          // 5%
    maxStaleMinutes: 60,
    minTrades24h: 1
  },
  INDICATIVE: {
    maxStaleMinutes: 1440       // 24 hours
  },
  STALE: {
    maxStaleMinutes: 10080      // 7 days
  }
};

const orderBooks: Map<string, OrderBookSnapshot> = new Map();
const pricedAssets: Map<string, PricedAsset> = new Map();

export function determineConfidenceState(
  orderBook: OrderBookSnapshot,
  marketOpen: boolean = true
): PriceConfidence {
  if (!marketOpen) {
    return {
      state: 'CLOSED',
      confidence: 0,
      lastTradeAt: orderBook.lastTradeAt,
      lastQuoteAt: orderBook.timestamp,
      bidDepth: 0,
      askDepth: 0,
      spread: 0,
      spreadBps: 0,
      imbalance: 0,
      staleMinutes: 0,
      reason: 'Market closed - historical reference only'
    };
  }

  const now = new Date();
  const lastActivity = orderBook.lastTradeAt || orderBook.timestamp;
  const staleMinutes = Math.floor((now.getTime() - lastActivity.getTime()) / 60000);
  
  const bidDepth = orderBook.bids.reduce((sum, level) => sum + level.quantity * level.price, 0);
  const askDepth = orderBook.asks.reduce((sum, level) => sum + level.quantity * level.price, 0);
  
  const bestBid = orderBook.bids[0]?.price || 0;
  const bestAsk = orderBook.asks[0]?.price || 0;
  const midPrice = (bestBid + bestAsk) / 2 || orderBook.lastTradePrice || 0;
  
  const spread = midPrice > 0 ? (bestAsk - bestBid) / midPrice : 1;
  const spreadBps = spread * 10000;
  
  const totalDepth = bidDepth + askDepth;
  const imbalance = totalDepth > 0 ? (bidDepth - askDepth) / totalDepth : 0;
  
  let state: PriceConfidenceState;
  let confidence: number;
  let reason: string;
  
  if (
    bidDepth >= THRESHOLDS.LIVE.minBidDepth &&
    askDepth >= THRESHOLDS.LIVE.minAskDepth &&
    spreadBps <= THRESHOLDS.LIVE.maxSpreadBps &&
    staleMinutes <= THRESHOLDS.LIVE.maxStaleMinutes &&
    orderBook.trades24h >= THRESHOLDS.LIVE.minTrades24h
  ) {
    state = 'LIVE';
    confidence = 90 + Math.min(10, orderBook.trades24h / 10);
    reason = `Active trading with ${orderBook.trades24h} trades in 24h`;
  } else if (
    bidDepth >= THRESHOLDS.THIN.minBidDepth &&
    askDepth >= THRESHOLDS.THIN.minAskDepth &&
    spreadBps <= THRESHOLDS.THIN.maxSpreadBps &&
    staleMinutes <= THRESHOLDS.THIN.maxStaleMinutes
  ) {
    state = 'THIN';
    confidence = 50 + Math.min(30, bidDepth / 100);
    reason = `Limited liquidity - spread ${(spread * 100).toFixed(2)}%, depth $${Math.floor(totalDepth).toLocaleString()}`;
  } else if (staleMinutes <= THRESHOLDS.INDICATIVE.maxStaleMinutes) {
    state = 'INDICATIVE';
    confidence = 20 + Math.max(0, 30 - staleMinutes / 48);
    reason = `No recent trades - price inferred from model`;
  } else if (staleMinutes <= THRESHOLDS.STALE.maxStaleMinutes) {
    state = 'STALE';
    confidence = Math.max(5, 20 - staleMinutes / 720);
    reason = `Frozen for ${Math.floor(staleMinutes / 60)} hours - use with caution`;
  } else {
    state = 'STALE';
    confidence = 0;
    reason = `No activity for ${Math.floor(staleMinutes / 1440)} days - historical only`;
  }
  
  return {
    state,
    confidence: Math.round(confidence),
    lastTradeAt: orderBook.lastTradeAt,
    lastQuoteAt: orderBook.timestamp,
    bidDepth: Math.round(bidDepth),
    askDepth: Math.round(askDepth),
    spread: Math.round(spread * 10000) / 10000,
    spreadBps: Math.round(spreadBps),
    imbalance: Math.round(imbalance * 1000) / 1000,
    staleMinutes,
    reason
  };
}

export function createOrderBook(assetId: string): OrderBookSnapshot {
  const snapshot: OrderBookSnapshot = {
    assetId,
    timestamp: new Date(),
    bids: [],
    asks: [],
    lastTradePrice: null,
    lastTradeAt: null,
    trades24h: 0,
    volume24h: 0
  };
  orderBooks.set(assetId, snapshot);
  return snapshot;
}

export function getOrderBook(assetId: string): OrderBookSnapshot | null {
  return orderBooks.get(assetId) || null;
}

export function updateOrderBook(
  assetId: string,
  bids: OrderBookLevel[],
  asks: OrderBookLevel[]
): OrderBookSnapshot {
  let book = orderBooks.get(assetId);
  if (!book) {
    book = createOrderBook(assetId);
  }
  
  book.bids = bids.sort((a, b) => b.price - a.price);
  book.asks = asks.sort((a, b) => a.price - b.price);
  book.timestamp = new Date();
  
  orderBooks.set(assetId, book);
  return book;
}

export function recordTrade(
  assetId: string,
  price: number,
  quantity: number
): OrderBookSnapshot {
  let book = orderBooks.get(assetId);
  if (!book) {
    book = createOrderBook(assetId);
  }
  
  book.lastTradePrice = price;
  book.lastTradeAt = new Date();
  book.trades24h += 1;
  book.volume24h += price * quantity;
  book.timestamp = new Date();
  
  orderBooks.set(assetId, book);
  return book;
}

export function addOrder(
  assetId: string,
  side: 'bid' | 'ask',
  price: number,
  quantity: number
): OrderBookSnapshot {
  let book = orderBooks.get(assetId);
  if (!book) {
    book = createOrderBook(assetId);
  }
  
  const levels = side === 'bid' ? book.bids : book.asks;
  const existingLevel = levels.find(l => l.price === price);
  
  if (existingLevel) {
    existingLevel.quantity += quantity;
    existingLevel.orderCount += 1;
  } else {
    levels.push({ price, quantity, orderCount: 1 });
    if (side === 'bid') {
      book.bids.sort((a, b) => b.price - a.price);
    } else {
      book.asks.sort((a, b) => a.price - b.price);
    }
  }
  
  book.timestamp = new Date();
  orderBooks.set(assetId, book);
  return book;
}

export function removeOrder(
  assetId: string,
  side: 'bid' | 'ask',
  price: number,
  quantity: number
): OrderBookSnapshot | null {
  const book = orderBooks.get(assetId);
  if (!book) return null;
  
  const levels = side === 'bid' ? book.bids : book.asks;
  const levelIndex = levels.findIndex(l => l.price === price);
  
  if (levelIndex >= 0) {
    levels[levelIndex].quantity -= quantity;
    levels[levelIndex].orderCount = Math.max(0, levels[levelIndex].orderCount - 1);
    
    if (levels[levelIndex].quantity <= 0) {
      levels.splice(levelIndex, 1);
    }
  }
  
  book.timestamp = new Date();
  orderBooks.set(assetId, book);
  return book;
}

export function getPricedAsset(
  assetId: string,
  marketOpen: boolean = true
): PricedAsset | null {
  const book = orderBooks.get(assetId);
  if (!book) return null;
  
  const confidence = determineConfidenceState(book, marketOpen);
  
  let price: number;
  if (book.bids.length > 0 && book.asks.length > 0) {
    price = (book.bids[0].price + book.asks[0].price) / 2;
  } else if (book.lastTradePrice) {
    price = book.lastTradePrice;
  } else {
    price = 0;
  }
  
  const pricedAsset: PricedAsset = {
    assetId,
    price: Math.round(price * 100) / 100,
    confidence,
    orderBook: book,
    updatedAt: new Date()
  };
  
  pricedAssets.set(assetId, pricedAsset);
  return pricedAsset;
}

export function getBestBidAsk(assetId: string): {
  bestBid: number | null;
  bestAsk: number | null;
  midPrice: number | null;
  spread: number;
  spreadBps: number;
} {
  const book = orderBooks.get(assetId);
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

export function getMarketDepth(assetId: string, levels: number = 10): {
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
  totalBidDepth: number;
  totalAskDepth: number;
  imbalance: number;
} {
  const book = orderBooks.get(assetId);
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

export function decayOrderBooks(decayMinutes: number = 60): void {
  const cutoff = new Date(Date.now() - decayMinutes * 60000);
  
  for (const [assetId, book] of orderBooks.entries()) {
    if (book.timestamp < cutoff) {
      book.bids = book.bids.map(level => ({
        ...level,
        quantity: Math.floor(level.quantity * 0.9)
      })).filter(level => level.quantity > 0);
      
      book.asks = book.asks.map(level => ({
        ...level,
        quantity: Math.floor(level.quantity * 0.9)
      })).filter(level => level.quantity > 0);
    }
  }
}

export function resetOrderBook(assetId: string): void {
  orderBooks.delete(assetId);
  pricedAssets.delete(assetId);
}

export function getConfidenceStats(): {
  total: number;
  byState: Record<PriceConfidenceState, number>;
  averageConfidence: number;
} {
  const byState: Record<PriceConfidenceState, number> = {
    LIVE: 0,
    THIN: 0,
    INDICATIVE: 0,
    STALE: 0,
    CLOSED: 0
  };
  
  let totalConfidence = 0;
  
  for (const [assetId, book] of orderBooks.entries()) {
    const confidence = determineConfidenceState(book);
    byState[confidence.state]++;
    totalConfidence += confidence.confidence;
  }
  
  return {
    total: orderBooks.size,
    byState,
    averageConfidence: orderBooks.size > 0 ? Math.round(totalConfidence / orderBooks.size) : 0
  };
}

export function resetEngine(): void {
  orderBooks.clear();
  pricedAssets.clear();
}
