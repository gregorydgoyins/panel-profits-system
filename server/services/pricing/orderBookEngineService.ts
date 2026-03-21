/**
 * ORDER BOOK ENGINE SERVICE
 * 
 * Full order book implementation with matching engine.
 * Connects to Price Confidence Service for state determination.
 * 
 * Features:
 * - Limit order book with price-time priority
 * - Market order execution with price impact
 * - Depth and imbalance tracking
 * - Spread monitoring and liquidity scoring
 * - Time-decay for stale orders
 * - Trade tape with recent executions
 */

import { v4 as uuidv4 } from 'uuid';
import * as PriceConfidence from './priceConfidenceService.js';
import * as FirmCompetency from './firmCompetencyService.js';
import * as FirmBrokerAssignment from './firmBrokerAssignmentService.js';
import * as FirmMarketHours from './firmMarketHoursService.js';
import { AssetClass } from '../../data/canonicalFirms.js';

export type OrderSide = 'BUY' | 'SELL';
export type OrderType = 'LIMIT' | 'MARKET' | 'IOC' | 'FOK';
export type OrderStatus = 'OPEN' | 'PARTIAL' | 'FILLED' | 'CANCELLED' | 'EXPIRED';

export interface Order {
  id: string;
  assetId: string;
  brokerId: string;
  firmId?: string;
  side: OrderSide;
  type: OrderType;
  price: number;            // 0 for market orders
  quantity: number;
  filledQuantity: number;
  remainingQuantity: number;
  status: OrderStatus;
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date | null;
  fillPrice: number | null; // Average fill price
  fillPriority: number;     // Competency-based priority (-2 to +2)
  competencyFeeBps?: number;
  competencySpreadBps?: number;
}

export interface Trade {
  id: string;
  assetId: string;
  buyOrderId: string;
  sellOrderId: string;
  buyBrokerId: string;
  sellBrokerId: string;
  price: number;
  quantity: number;
  timestamp: Date;
  aggressorSide: OrderSide;
}

export interface OrderBookState {
  assetId: string;
  bids: Map<number, Order[]>;   // price -> orders at that price (sorted by time)
  asks: Map<number, Order[]>;   // price -> orders at that price (sorted by time)
  lastTrade: Trade | null;
  trades24h: Trade[];
}

export interface MatchResult {
  order: Order;
  trades: Trade[];
  remainingQuantity: number;
  averageFillPrice: number | null;
}

export interface MarketImpact {
  priceImpact: number;      // Percentage move caused
  averageFillPrice: number;
  worstFillPrice: number;
  liquidityConsumed: number;
}

const orderBooks: Map<string, OrderBookState> = new Map();
const allOrders: Map<string, Order> = new Map();
const allTrades: Map<string, Trade> = new Map();

function getOrCreateOrderBook(assetId: string): OrderBookState {
  let book = orderBooks.get(assetId);
  if (!book) {
    book = {
      assetId,
      bids: new Map(),
      asks: new Map(),
      lastTrade: null,
      trades24h: []
    };
    orderBooks.set(assetId, book);
    PriceConfidence.createOrderBook(assetId);
  }
  return book;
}

function cleanupOldTrades(book: OrderBookState): void {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  book.trades24h = book.trades24h.filter(t => t.timestamp > cutoff);
}

export interface SubmitOrderOptions {
  firmId?: string;
  fillPriority?: number;
  competencyFeeBps?: number;
  competencySpreadBps?: number;
}

const enforceCompetencyGate = true;

export function isCompetencyEnforced(): boolean {
  return enforceCompetencyGate;
}

function submitOrderInternal(
  assetId: string,
  brokerId: string,
  side: OrderSide,
  type: OrderType,
  quantity: number,
  price: number = 0,
  expiresInMinutes: number | null = null,
  options: SubmitOrderOptions = {}
): MatchResult {
  const book = getOrCreateOrderBook(assetId);
  cleanupOldTrades(book);
  
  const order: Order = {
    id: `ORD-${uuidv4().slice(0, 8)}`,
    assetId,
    brokerId,
    firmId: options.firmId,
    side,
    type,
    price,
    quantity,
    filledQuantity: 0,
    remainingQuantity: quantity,
    status: 'OPEN',
    createdAt: new Date(),
    updatedAt: new Date(),
    expiresAt: expiresInMinutes ? new Date(Date.now() + expiresInMinutes * 60000) : null,
    fillPrice: null,
    fillPriority: options.fillPriority ?? 0,
    competencyFeeBps: options.competencyFeeBps,
    competencySpreadBps: options.competencySpreadBps
  };
  
  allOrders.set(order.id, order);
  
  const trades: Trade[] = [];
  let remainingQty = quantity;
  let totalFillValue = 0;
  let totalFillQty = 0;
  
  if (type === 'MARKET' || type === 'IOC' || type === 'FOK') {
    const oppositeBook = side === 'BUY' ? book.asks : book.bids;
    const sortedPrices = Array.from(oppositeBook.keys()).sort((a, b) => 
      side === 'BUY' ? a - b : b - a
    );
    
    if (type === 'FOK') {
      let availableQty = 0;
      for (const levelPrice of sortedPrices) {
        const orders = oppositeBook.get(levelPrice) || [];
        for (const o of orders) {
          availableQty += o.remainingQuantity;
        }
      }
      if (availableQty < quantity) {
        order.status = 'CANCELLED';
        order.updatedAt = new Date();
        return { order, trades: [], remainingQuantity: quantity, averageFillPrice: null };
      }
    }
    
    for (const levelPrice of sortedPrices) {
      if (remainingQty <= 0) break;
      
      const ordersAtLevel = oppositeBook.get(levelPrice) || [];
      const sortedByPriority = [...ordersAtLevel].sort((a, b) => {
        if (b.fillPriority !== a.fillPriority) {
          return b.fillPriority - a.fillPriority;
        }
        return a.createdAt.getTime() - b.createdAt.getTime();
      });
      const ordersToRemove: string[] = [];
      
      for (const counterOrder of sortedByPriority) {
        if (remainingQty <= 0) break;
        
        const fillQty = Math.min(remainingQty, counterOrder.remainingQuantity);
        const fillPrice = counterOrder.price;
        
        const trade: Trade = {
          id: `TRD-${uuidv4().slice(0, 8)}`,
          assetId,
          buyOrderId: side === 'BUY' ? order.id : counterOrder.id,
          sellOrderId: side === 'SELL' ? order.id : counterOrder.id,
          buyBrokerId: side === 'BUY' ? brokerId : counterOrder.brokerId,
          sellBrokerId: side === 'SELL' ? brokerId : counterOrder.brokerId,
          price: fillPrice,
          quantity: fillQty,
          timestamp: new Date(),
          aggressorSide: side
        };
        
        trades.push(trade);
        allTrades.set(trade.id, trade);
        book.trades24h.push(trade);
        book.lastTrade = trade;
        
        PriceConfidence.recordTrade(assetId, fillPrice, fillQty);
        
        remainingQty -= fillQty;
        totalFillValue += fillPrice * fillQty;
        totalFillQty += fillQty;
        
        counterOrder.filledQuantity += fillQty;
        counterOrder.remainingQuantity -= fillQty;
        counterOrder.updatedAt = new Date();
        
        if (counterOrder.remainingQuantity <= 0) {
          counterOrder.status = 'FILLED';
          ordersToRemove.push(counterOrder.id);
        } else {
          counterOrder.status = 'PARTIAL';
        }
      }
      
      const remaining = ordersAtLevel.filter(o => !ordersToRemove.includes(o.id));
      if (remaining.length === 0) {
        oppositeBook.delete(levelPrice);
      } else {
        oppositeBook.set(levelPrice, remaining);
      }
    }
    
    order.filledQuantity = totalFillQty;
    order.remainingQuantity = remainingQty;
    order.fillPrice = totalFillQty > 0 ? totalFillValue / totalFillQty : null;
    order.updatedAt = new Date();
    
    if (remainingQty <= 0) {
      order.status = 'FILLED';
    } else if (totalFillQty > 0) {
      order.status = type === 'IOC' ? 'CANCELLED' : 'PARTIAL';
    } else {
      order.status = 'CANCELLED';
    }
  } else if (type === 'LIMIT') {
    const oppositeBook = side === 'BUY' ? book.asks : book.bids;
    const sameBook = side === 'BUY' ? book.bids : book.asks;
    
    const sortedPrices = Array.from(oppositeBook.keys()).sort((a, b) => 
      side === 'BUY' ? a - b : b - a
    );
    
    for (const levelPrice of sortedPrices) {
      if (remainingQty <= 0) break;
      if (side === 'BUY' && levelPrice > price) break;
      if (side === 'SELL' && levelPrice < price) break;
      
      const ordersAtLevel = oppositeBook.get(levelPrice) || [];
      const sortedByPriority = [...ordersAtLevel].sort((a, b) => {
        if (b.fillPriority !== a.fillPriority) {
          return b.fillPriority - a.fillPriority;
        }
        return a.createdAt.getTime() - b.createdAt.getTime();
      });
      const ordersToRemove: string[] = [];
      
      for (const counterOrder of sortedByPriority) {
        if (remainingQty <= 0) break;
        
        const fillQty = Math.min(remainingQty, counterOrder.remainingQuantity);
        const fillPrice = counterOrder.price;
        
        const trade: Trade = {
          id: `TRD-${uuidv4().slice(0, 8)}`,
          assetId,
          buyOrderId: side === 'BUY' ? order.id : counterOrder.id,
          sellOrderId: side === 'SELL' ? order.id : counterOrder.id,
          buyBrokerId: side === 'BUY' ? brokerId : counterOrder.brokerId,
          sellBrokerId: side === 'SELL' ? brokerId : counterOrder.brokerId,
          price: fillPrice,
          quantity: fillQty,
          timestamp: new Date(),
          aggressorSide: side
        };
        
        trades.push(trade);
        allTrades.set(trade.id, trade);
        book.trades24h.push(trade);
        book.lastTrade = trade;
        
        PriceConfidence.recordTrade(assetId, fillPrice, fillQty);
        
        remainingQty -= fillQty;
        totalFillValue += fillPrice * fillQty;
        totalFillQty += fillQty;
        
        counterOrder.filledQuantity += fillQty;
        counterOrder.remainingQuantity -= fillQty;
        counterOrder.updatedAt = new Date();
        
        if (counterOrder.remainingQuantity <= 0) {
          counterOrder.status = 'FILLED';
          ordersToRemove.push(counterOrder.id);
        } else {
          counterOrder.status = 'PARTIAL';
        }
      }
      
      const remaining = ordersAtLevel.filter(o => !ordersToRemove.includes(o.id));
      if (remaining.length === 0) {
        oppositeBook.delete(levelPrice);
      } else {
        oppositeBook.set(levelPrice, remaining);
      }
    }
    
    order.filledQuantity = totalFillQty;
    order.remainingQuantity = remainingQty;
    order.fillPrice = totalFillQty > 0 ? totalFillValue / totalFillQty : null;
    order.updatedAt = new Date();
    
    if (remainingQty <= 0) {
      order.status = 'FILLED';
    } else if (totalFillQty > 0) {
      order.status = 'PARTIAL';
      const ordersAtPrice = sameBook.get(price) || [];
      ordersAtPrice.push(order);
      sameBook.set(price, ordersAtPrice);
      PriceConfidence.addOrder(assetId, side === 'BUY' ? 'bid' : 'ask', price, remainingQty);
    } else {
      order.status = 'OPEN';
      const ordersAtPrice = sameBook.get(price) || [];
      ordersAtPrice.push(order);
      sameBook.set(price, ordersAtPrice);
      PriceConfidence.addOrder(assetId, side === 'BUY' ? 'bid' : 'ask', price, remainingQty);
    }
  }
  
  syncOrderBookToConfidence(assetId);
  
  return {
    order,
    trades,
    remainingQuantity: remainingQty,
    averageFillPrice: totalFillQty > 0 ? Math.round((totalFillValue / totalFillQty) * 100) / 100 : null
  };
}

export function submitOrder(
  assetId: string,
  brokerId: string,
  side: OrderSide,
  type: OrderType,
  quantity: number,
  price: number = 0,
  expiresInMinutes: number | null = null,
  options: SubmitOrderOptions = {}
): MatchResult {
  if (enforceCompetencyGate && options.firmId) {
    throw new Error(
      'COMPETENCY_GATE: Orders with firmId must use executeWithCompetency() from CompetencyExecution service. ' +
      'Use submitOrder() without firmId for legacy/testing paths only.'
    );
  }
  return submitOrderInternal(assetId, brokerId, side, type, quantity, price, expiresInMinutes, options);
}

export function cancelOrder(orderId: string): boolean {
  const order = allOrders.get(orderId);
  if (!order || order.status === 'FILLED' || order.status === 'CANCELLED') {
    return false;
  }
  
  const book = orderBooks.get(order.assetId);
  if (!book) return false;
  
  const sameBook = order.side === 'BUY' ? book.bids : book.asks;
  const ordersAtPrice = sameBook.get(order.price) || [];
  const filtered = ordersAtPrice.filter(o => o.id !== orderId);
  
  if (filtered.length === 0) {
    sameBook.delete(order.price);
  } else {
    sameBook.set(order.price, filtered);
  }
  
  PriceConfidence.removeOrder(
    order.assetId,
    order.side === 'BUY' ? 'bid' : 'ask',
    order.price,
    order.remainingQuantity
  );
  
  order.status = 'CANCELLED';
  order.updatedAt = new Date();
  
  syncOrderBookToConfidence(order.assetId);
  
  return true;
}

function syncOrderBookToConfidence(assetId: string): void {
  const book = orderBooks.get(assetId);
  if (!book) return;
  
  const bids: PriceConfidence.OrderBookLevel[] = [];
  const asks: PriceConfidence.OrderBookLevel[] = [];
  
  for (const [price, orders] of book.bids.entries()) {
    const totalQty = orders.reduce((sum, o) => sum + o.remainingQuantity, 0);
    bids.push({ price, quantity: totalQty, orderCount: orders.length });
  }
  
  for (const [price, orders] of book.asks.entries()) {
    const totalQty = orders.reduce((sum, o) => sum + o.remainingQuantity, 0);
    asks.push({ price, quantity: totalQty, orderCount: orders.length });
  }
  
  PriceConfidence.updateOrderBook(assetId, bids, asks);
}

export function getOrder(orderId: string): Order | null {
  return allOrders.get(orderId) || null;
}

export function getOrdersByBroker(brokerId: string): Order[] {
  return Array.from(allOrders.values()).filter(o => o.brokerId === brokerId);
}

export function getOpenOrders(assetId: string): Order[] {
  const book = orderBooks.get(assetId);
  if (!book) return [];
  
  const orders: Order[] = [];
  
  for (const [, ordersAtPrice] of book.bids.entries()) {
    orders.push(...ordersAtPrice);
  }
  
  for (const [, ordersAtPrice] of book.asks.entries()) {
    orders.push(...ordersAtPrice);
  }
  
  return orders;
}

export function getTrades(assetId: string, limit: number = 100): Trade[] {
  const book = orderBooks.get(assetId);
  if (!book) return [];
  
  return book.trades24h.slice(-limit).reverse();
}

export function getSpread(assetId: string): {
  bestBid: number | null;
  bestAsk: number | null;
  spread: number;
  spreadBps: number;
  midPrice: number | null;
} {
  const book = orderBooks.get(assetId);
  if (!book) {
    return { bestBid: null, bestAsk: null, spread: 0, spreadBps: 0, midPrice: null };
  }
  
  const bidPrices = Array.from(book.bids.keys()).sort((a, b) => b - a);
  const askPrices = Array.from(book.asks.keys()).sort((a, b) => a - b);
  
  const bestBid = bidPrices[0] || null;
  const bestAsk = askPrices[0] || null;
  
  let spread = 0;
  let spreadBps = 0;
  let midPrice: number | null = null;
  
  if (bestBid !== null && bestAsk !== null) {
    midPrice = (bestBid + bestAsk) / 2;
    spread = (bestAsk - bestBid) / midPrice;
    spreadBps = spread * 10000;
  }
  
  return { bestBid, bestAsk, spread, spreadBps, midPrice };
}

export function estimateMarketImpact(
  assetId: string,
  side: OrderSide,
  quantity: number
): MarketImpact | null {
  const book = orderBooks.get(assetId);
  if (!book) return null;
  
  const oppositeBook = side === 'BUY' ? book.asks : book.bids;
  const sortedPrices = Array.from(oppositeBook.keys()).sort((a, b) =>
    side === 'BUY' ? a - b : b - a
  );
  
  if (sortedPrices.length === 0) return null;
  
  let remainingQty = quantity;
  let totalFillValue = 0;
  let totalFillQty = 0;
  let worstPrice = sortedPrices[0];
  const startPrice = sortedPrices[0];
  
  for (const price of sortedPrices) {
    if (remainingQty <= 0) break;
    
    const ordersAtLevel = oppositeBook.get(price) || [];
    const levelQty = ordersAtLevel.reduce((sum, o) => sum + o.remainingQuantity, 0);
    
    const fillQty = Math.min(remainingQty, levelQty);
    totalFillValue += price * fillQty;
    totalFillQty += fillQty;
    remainingQty -= fillQty;
    worstPrice = price;
  }
  
  if (totalFillQty === 0) return null;
  
  const averageFillPrice = totalFillValue / totalFillQty;
  const priceImpact = Math.abs(averageFillPrice - startPrice) / startPrice;
  
  return {
    priceImpact: Math.round(priceImpact * 10000) / 100,
    averageFillPrice: Math.round(averageFillPrice * 100) / 100,
    worstFillPrice: Math.round(worstPrice * 100) / 100,
    liquidityConsumed: Math.round((totalFillQty / quantity) * 100) / 100
  };
}

export function getDepth(assetId: string, levels: number = 10): {
  bids: { price: number; quantity: number; cumulative: number }[];
  asks: { price: number; quantity: number; cumulative: number }[];
} {
  const book = orderBooks.get(assetId);
  if (!book) {
    return { bids: [], asks: [] };
  }
  
  const bidPrices = Array.from(book.bids.keys()).sort((a, b) => b - a).slice(0, levels);
  const askPrices = Array.from(book.asks.keys()).sort((a, b) => a - b).slice(0, levels);
  
  let bidCumulative = 0;
  const bids = bidPrices.map(price => {
    const orders = book.bids.get(price) || [];
    const quantity = orders.reduce((sum, o) => sum + o.remainingQuantity, 0);
    bidCumulative += quantity;
    return { price, quantity, cumulative: bidCumulative };
  });
  
  let askCumulative = 0;
  const asks = askPrices.map(price => {
    const orders = book.asks.get(price) || [];
    const quantity = orders.reduce((sum, o) => sum + o.remainingQuantity, 0);
    askCumulative += quantity;
    return { price, quantity, cumulative: askCumulative };
  });
  
  return { bids, asks };
}

export function expireOrders(): number {
  const now = new Date();
  let expiredCount = 0;
  
  for (const [orderId, order] of allOrders.entries()) {
    if (order.expiresAt && order.expiresAt < now && order.status === 'OPEN') {
      cancelOrder(orderId);
      order.status = 'EXPIRED';
      expiredCount++;
    }
  }
  
  return expiredCount;
}

export function getStatistics(): {
  totalBooks: number;
  totalOrders: number;
  totalTrades: number;
  avgSpreadBps: number;
} {
  let totalSpread = 0;
  let spreadCount = 0;
  
  for (const [assetId] of orderBooks.entries()) {
    const spread = getSpread(assetId);
    if (spread.spreadBps > 0) {
      totalSpread += spread.spreadBps;
      spreadCount++;
    }
  }
  
  return {
    totalBooks: orderBooks.size,
    totalOrders: allOrders.size,
    totalTrades: allTrades.size,
    avgSpreadBps: spreadCount > 0 ? Math.round(totalSpread / spreadCount) : 0
  };
}

export function resetEngine(): void {
  orderBooks.clear();
  allOrders.clear();
  allTrades.clear();
  PriceConfidence.resetEngine();
}

export function resetOrderBook(assetId: string): void {
  const book = orderBooks.get(assetId);
  if (book) {
    for (const [, orders] of book.bids.entries()) {
      for (const o of orders) {
        allOrders.delete(o.id);
      }
    }
    for (const [, orders] of book.asks.entries()) {
      for (const o of orders) {
        allOrders.delete(o.id);
      }
    }
    orderBooks.delete(assetId);
  }
  PriceConfidence.resetOrderBook(assetId);
}

export interface CompetencyExecutionRequest {
  assetId: string;
  assetClass: AssetClass;
  brokerId: string;
  firmId: string;
  side: OrderSide;
  type: OrderType;
  quantity: number;
  price?: number;
  expiresInMinutes?: number;
}

export interface CompetencyExecutionResult {
  success: boolean;
  matchResult: MatchResult | null;
  competencyModifiers: FirmCompetency.TradeModifiers | null;
  fees: {
    baseFee: number;
    adjustedFee: number;
    feeAmount: number;
    feeCurrency: string;
  };
  spread: {
    baseSpread: number;
    adjustedSpread: number;
    spreadImpact: number;
  };
  execution: {
    fillPriority: number;
    deskStressContribution: number;
    competencyLabel: string;
  };
  restrictions: {
    blocked: boolean;
    reason: string | null;
  };
  timing: {
    marketOpen: boolean;
    firmLocalTime: string;
    session: string;
  };
}

export interface ExecutionFeeBreakdown {
  baseFeeBps: number;
  competencyMultiplier: number;
  tierDiscount: number;
  finalFeeBps: number;
  feeAmount: number;
  grossAmount: number;
  netAmount: number;
}

export async function executeWithCompetency(
  request: CompetencyExecutionRequest
): Promise<CompetencyExecutionResult> {
  const { assetId, assetClass, brokerId, firmId, side, type, quantity, price, expiresInMinutes } = request;
  
  const marketStatus = FirmMarketHours.canFirmTradeNow(firmId);
  const firmHours = FirmMarketHours.getFirmMarketHours(firmId);
  
  const timing = {
    marketOpen: marketStatus.canTrade,
    firmLocalTime: FirmMarketHours.formatFirmTime(firmId),
    session: firmHours?.session ?? 'UNKNOWN'
  };
  
  const broker = FirmBrokerAssignment.getBrokerProfile(brokerId);
  const brokerTier = broker?.tier;
  
  const modifiers = FirmCompetency.getTradeModifiers(firmId, assetClass, brokerTier);
  
  if (!modifiers) {
    return {
      success: false,
      matchResult: null,
      competencyModifiers: null,
      fees: { baseFee: 0, adjustedFee: 0, feeAmount: 0, feeCurrency: 'USD' },
      spread: { baseSpread: 0, adjustedSpread: 0, spreadImpact: 0 },
      execution: { fillPriority: 0, deskStressContribution: 0, competencyLabel: 'Unknown' },
      restrictions: { blocked: true, reason: 'Firm or asset class not found' },
      timing
    };
  }
  
  if (modifiers.isRestricted) {
    return {
      success: false,
      matchResult: null,
      competencyModifiers: modifiers,
      fees: { baseFee: 0, adjustedFee: 0, feeAmount: 0, feeCurrency: 'USD' },
      spread: { baseSpread: 0, adjustedSpread: 0, spreadImpact: 0 },
      execution: { 
        fillPriority: modifiers.modifiers.fillPriority,
        deskStressContribution: modifiers.modifiers.deskStressContribution,
        competencyLabel: modifiers.modifiers.displayLabel
      },
      restrictions: { blocked: true, reason: modifiers.restrictionReason },
      timing
    };
  }
  
  let adjustedPrice = price ?? 0;
  const spreadAdjustment = modifiers.effectiveSpreadBps / 10000;
  
  if (side === 'BUY' && price) {
    adjustedPrice = price * (1 + spreadAdjustment / 2);
  } else if (side === 'SELL' && price) {
    adjustedPrice = price * (1 - spreadAdjustment / 2);
  }
  
  const orderOptions: SubmitOrderOptions = {
    firmId,
    fillPriority: modifiers.modifiers.fillPriority,
    competencyFeeBps: modifiers.effectiveFeeBps,
    competencySpreadBps: modifiers.effectiveSpreadBps
  };
  
  const matchResult = submitOrderInternal(
    assetId,
    brokerId,
    side,
    type,
    quantity,
    adjustedPrice,
    expiresInMinutes ?? null,
    orderOptions
  );
  
  const fillValue = matchResult.averageFillPrice 
    ? matchResult.averageFillPrice * (quantity - matchResult.remainingQuantity)
    : 0;
  
  const feeAmount = fillValue * (modifiers.effectiveFeeBps / 10000);
  
  if (broker && matchResult.trades.length > 0) {
    FirmBrokerAssignment.recordBrokerTrade(brokerId);
    FirmBrokerAssignment.updateBrokerStress(brokerId, modifiers.modifiers.deskStressContribution);
  }
  
  return {
    success: matchResult.order.status === 'FILLED' || matchResult.order.status === 'PARTIAL',
    matchResult,
    competencyModifiers: modifiers,
    fees: {
      baseFee: FirmCompetency.BASE_FEE_BPS,
      adjustedFee: modifiers.effectiveFeeBps,
      feeAmount,
      feeCurrency: 'USD'
    },
    spread: {
      baseSpread: FirmCompetency.BASE_SPREAD_BPS,
      adjustedSpread: modifiers.effectiveSpreadBps,
      spreadImpact: spreadAdjustment * 100
    },
    execution: {
      fillPriority: modifiers.modifiers.fillPriority,
      deskStressContribution: modifiers.modifiers.deskStressContribution,
      competencyLabel: modifiers.modifiers.displayLabel
    },
    restrictions: { blocked: false, reason: null },
    timing
  };
}

export function calculateExecutionFees(
  firmId: string,
  assetClass: AssetClass,
  quantity: number,
  price: number,
  brokerTier?: number
): ExecutionFeeBreakdown | null {
  const modifiers = FirmCompetency.getTradeModifiers(firmId, assetClass, brokerTier);
  if (!modifiers) return null;
  
  const grossAmount = quantity * price;
  const feeAmount = grossAmount * (modifiers.effectiveFeeBps / 10000);
  
  return {
    baseFeeBps: FirmCompetency.BASE_FEE_BPS,
    competencyMultiplier: modifiers.modifiers.feeMultiplier,
    tierDiscount: brokerTier ? Math.max(0.85, 1 - (brokerTier * 0.015)) : 1,
    finalFeeBps: modifiers.effectiveFeeBps,
    feeAmount,
    grossAmount,
    netAmount: grossAmount - feeAmount
  };
}

export function previewExecution(
  firmId: string,
  assetClass: AssetClass,
  side: OrderSide,
  quantity: number,
  estimatedPrice: number,
  brokerTier?: number
): {
  estimatedFees: number;
  estimatedSpreadCost: number;
  effectivePrice: number;
  competency: string;
  warnings: string[];
} | null {
  const modifiers = FirmCompetency.getTradeModifiers(firmId, assetClass, brokerTier);
  if (!modifiers) return null;
  
  const grossAmount = quantity * estimatedPrice;
  const estimatedFees = grossAmount * (modifiers.effectiveFeeBps / 10000);
  const spreadPercent = modifiers.effectiveSpreadBps / 10000;
  const estimatedSpreadCost = grossAmount * (spreadPercent / 2);
  
  let effectivePrice = estimatedPrice;
  if (side === 'BUY') {
    effectivePrice = estimatedPrice * (1 + spreadPercent / 2);
  } else {
    effectivePrice = estimatedPrice * (1 - spreadPercent / 2);
  }
  
  const warnings: string[] = [];
  if (modifiers.competency === 'WEAK') {
    warnings.push('This asset class has WEAK competency at your firm. Consider an alternative.');
  }
  if (modifiers.competency === 'AVOID') {
    warnings.push('AVOID rating: High fees and spreads. Senior approval may be required.');
  }
  
  return {
    estimatedFees,
    estimatedSpreadCost,
    effectivePrice,
    competency: modifiers.modifiers.displayLabel,
    warnings
  };
}

export function getCompetencyComparisonForTrade(
  assetClass: AssetClass,
  quantity: number,
  price: number
): Array<{
  firmId: string;
  firmName: string;
  competency: string;
  totalCost: number;
  feeCost: number;
  spreadCost: number;
  savings: number;
}> {
  const firms = FirmCompetency.getBestFirmForAsset(assetClass);
  const results: Array<{
    firmId: string;
    firmName: string;
    competency: string;
    totalCost: number;
    feeCost: number;
    spreadCost: number;
    savings: number;
  }> = [];
  
  const grossAmount = quantity * price;
  let lowestCost = Infinity;
  
  for (const firm of firms.slice(0, 5)) {
    const modifiers = FirmCompetency.getTradeModifiers(firm.id, assetClass);
    if (!modifiers) continue;
    
    const feeCost = grossAmount * (modifiers.effectiveFeeBps / 10000);
    const spreadCost = grossAmount * (modifiers.effectiveSpreadBps / 10000 / 2);
    const totalCost = feeCost + spreadCost;
    
    if (totalCost < lowestCost) {
      lowestCost = totalCost;
    }
    
    results.push({
      firmId: firm.id,
      firmName: firm.name,
      competency: modifiers.modifiers.displayLabel,
      totalCost,
      feeCost,
      spreadCost,
      savings: 0
    });
  }
  
  for (const result of results) {
    result.savings = result.totalCost - lowestCost;
  }
  
  return results.sort((a, b) => a.totalCost - b.totalCost);
}

export { FirmCompetency, FirmBrokerAssignment, FirmMarketHours };
