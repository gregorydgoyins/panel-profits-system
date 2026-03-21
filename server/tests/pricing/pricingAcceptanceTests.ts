/**
 * PRICING INFRASTRUCTURE ACCEPTANCE TESTS
 * 
 * Tests for:
 * - Price Confidence States (5 states, thresholds, metadata)
 * - Order Book Engine (matching, depth, spread, trades)
 * - Market Hours Service (sessions, holidays, transitions)
 * - Asset Pricing Service (unified pricing, WAV integration)
 */

import assert from 'assert';
import * as PriceConfidence from '../../services/pricing/priceConfidenceService.js';
import * as OrderBook from '../../services/pricing/orderBookEngineService.js';
import * as MarketHours from '../../services/pricing/marketHoursService.js';
import * as AssetPricing from '../../services/pricing/assetPricingService.js';

const passed: string[] = [];
const failed: { name: string; error: string }[] = [];

function test(name: string, fn: () => void): void {
  try {
    fn();
    passed.push(name);
    console.log(`  ✓ ${name}`);
  } catch (err: any) {
    failed.push({ name, error: err.message });
    console.log(`  ✗ ${name}: ${err.message}`);
  }
}

console.log('');
console.log('══════════════════════════════════════════════════════════════════════');
console.log('PRICING INFRASTRUCTURE — ACCEPTANCE TESTS');
console.log('══════════════════════════════════════════════════════════════════════');
console.log('');

// ═══════════════════════════════════════════════════════════════════════════
// PRICE CONFIDENCE STATE TESTS
// ═══════════════════════════════════════════════════════════════════════════

console.log('--- Price Confidence Service ---');

PriceConfidence.resetEngine();

test('PC-001: Create order book initializes empty state', () => {
  const book = PriceConfidence.createOrderBook('ASSET-001');
  assert.strictEqual(book.assetId, 'ASSET-001');
  assert.strictEqual(book.bids.length, 0);
  assert.strictEqual(book.asks.length, 0);
});

test('PC-002: Add orders creates bid/ask levels', () => {
  PriceConfidence.addOrder('ASSET-001', 'bid', 100, 500);
  PriceConfidence.addOrder('ASSET-001', 'ask', 101, 500);
  const book = PriceConfidence.getOrderBook('ASSET-001');
  assert.ok(book !== null);
  assert.strictEqual(book!.bids.length, 1);
  assert.strictEqual(book!.asks.length, 1);
});

test('PC-003: Record trade updates last trade info', () => {
  const book = PriceConfidence.recordTrade('ASSET-001', 100.50, 100);
  assert.ok(book.lastTradeAt !== null);
  assert.strictEqual(book.lastTradePrice, 100.50);
  assert.strictEqual(book.trades24h, 1);
});

test('PC-004: LIVE state with active order book', () => {
  PriceConfidence.resetEngine();
  const book = PriceConfidence.createOrderBook('ASSET-002');
  for (let i = 0; i < 15; i++) {
    PriceConfidence.addOrder('ASSET-002', 'bid', 100 - i * 0.1, 200);
    PriceConfidence.addOrder('ASSET-002', 'ask', 101 + i * 0.1, 200);
    PriceConfidence.recordTrade('ASSET-002', 100.50, 10);
  }
  const confidence = PriceConfidence.determineConfidenceState(
    PriceConfidence.getOrderBook('ASSET-002')!,
    true
  );
  assert.strictEqual(confidence.state, 'LIVE');
  assert.ok(confidence.confidence >= 90);
});

test('PC-005: THIN state with low depth', () => {
  PriceConfidence.resetEngine();
  PriceConfidence.createOrderBook('ASSET-003');
  PriceConfidence.addOrder('ASSET-003', 'bid', 100, 50);
  PriceConfidence.addOrder('ASSET-003', 'ask', 105, 50);
  PriceConfidence.recordTrade('ASSET-003', 102, 5);
  
  const confidence = PriceConfidence.determineConfidenceState(
    PriceConfidence.getOrderBook('ASSET-003')!,
    true
  );
  assert.ok(confidence.state === 'THIN' || confidence.state === 'INDICATIVE');
});

test('PC-006: CLOSED state when market closed', () => {
  PriceConfidence.resetEngine();
  PriceConfidence.createOrderBook('ASSET-004');
  PriceConfidence.addOrder('ASSET-004', 'bid', 100, 1000);
  PriceConfidence.addOrder('ASSET-004', 'ask', 101, 1000);
  
  const confidence = PriceConfidence.determineConfidenceState(
    PriceConfidence.getOrderBook('ASSET-004')!,
    false
  );
  assert.strictEqual(confidence.state, 'CLOSED');
  assert.strictEqual(confidence.confidence, 0);
});

test('PC-007: Spread calculated correctly', () => {
  PriceConfidence.resetEngine();
  PriceConfidence.createOrderBook('ASSET-005');
  PriceConfidence.addOrder('ASSET-005', 'bid', 99, 100);
  PriceConfidence.addOrder('ASSET-005', 'ask', 101, 100);
  
  const bidAsk = PriceConfidence.getBestBidAsk('ASSET-005');
  assert.strictEqual(bidAsk.bestBid, 99);
  assert.strictEqual(bidAsk.bestAsk, 101);
  assert.strictEqual(bidAsk.midPrice, 100);
  assert.ok(bidAsk.spreadBps > 0);
});

test('PC-008: Market depth aggregates correctly', () => {
  PriceConfidence.resetEngine();
  PriceConfidence.createOrderBook('ASSET-006');
  PriceConfidence.addOrder('ASSET-006', 'bid', 100, 500);
  PriceConfidence.addOrder('ASSET-006', 'bid', 99, 300);
  PriceConfidence.addOrder('ASSET-006', 'ask', 101, 400);
  
  const depth = PriceConfidence.getMarketDepth('ASSET-006');
  assert.strictEqual(depth.bids.length, 2);
  assert.strictEqual(depth.asks.length, 1);
  assert.ok(depth.totalBidDepth > 0);
});

test('PC-009: Remove order updates book', () => {
  PriceConfidence.resetEngine();
  PriceConfidence.createOrderBook('ASSET-007');
  PriceConfidence.addOrder('ASSET-007', 'bid', 100, 500);
  PriceConfidence.removeOrder('ASSET-007', 'bid', 100, 500);
  
  const book = PriceConfidence.getOrderBook('ASSET-007');
  assert.strictEqual(book!.bids.length, 0);
});

test('PC-010: Confidence stats calculated', () => {
  PriceConfidence.resetEngine();
  PriceConfidence.createOrderBook('ASSET-008');
  PriceConfidence.createOrderBook('ASSET-009');
  
  const stats = PriceConfidence.getConfidenceStats();
  assert.strictEqual(stats.total, 2);
});

// ═══════════════════════════════════════════════════════════════════════════
// ORDER BOOK ENGINE TESTS
// ═══════════════════════════════════════════════════════════════════════════

console.log('');
console.log('--- Order Book Engine Service ---');

OrderBook.resetEngine();

test('OB-001: Submit limit buy order creates bid', () => {
  const result = OrderBook.submitOrder('ASSET-OB-001', 'broker-001', 'BUY', 'LIMIT', 100, 50);
  assert.ok(result.order.id.startsWith('ORD-'));
  assert.strictEqual(result.order.status, 'OPEN');
  assert.strictEqual(result.order.remainingQuantity, 100);
});

test('OB-002: Submit limit sell order creates ask', () => {
  const result = OrderBook.submitOrder('ASSET-OB-001', 'broker-002', 'SELL', 'LIMIT', 100, 55);
  assert.strictEqual(result.order.status, 'OPEN');
});

test('OB-003: Market buy crosses spread and executes', () => {
  const result = OrderBook.submitOrder('ASSET-OB-001', 'broker-003', 'BUY', 'MARKET', 50);
  assert.strictEqual(result.order.status, 'FILLED');
  assert.strictEqual(result.trades.length, 1);
  assert.strictEqual(result.trades[0].quantity, 50);
});

test('OB-004: Limit order matches existing', () => {
  OrderBook.resetEngine();
  OrderBook.submitOrder('ASSET-OB-002', 'broker-001', 'SELL', 'LIMIT', 100, 100);
  const result = OrderBook.submitOrder('ASSET-OB-002', 'broker-002', 'BUY', 'LIMIT', 50, 100);
  
  assert.strictEqual(result.order.status, 'FILLED');
  assert.strictEqual(result.trades.length, 1);
});

test('OB-005: Partial fill leaves remainder', () => {
  OrderBook.resetEngine();
  OrderBook.submitOrder('ASSET-OB-003', 'broker-001', 'SELL', 'LIMIT', 50, 100);
  const result = OrderBook.submitOrder('ASSET-OB-003', 'broker-002', 'BUY', 'LIMIT', 100, 100);
  
  assert.strictEqual(result.order.status, 'PARTIAL');
  assert.strictEqual(result.order.filledQuantity, 50);
  assert.strictEqual(result.order.remainingQuantity, 50);
});

test('OB-006: IOC cancels unfilled portion', () => {
  OrderBook.resetEngine();
  OrderBook.submitOrder('ASSET-OB-004', 'broker-001', 'SELL', 'LIMIT', 50, 100);
  const result = OrderBook.submitOrder('ASSET-OB-004', 'broker-002', 'BUY', 'IOC', 100, 100);
  
  assert.strictEqual(result.order.filledQuantity, 50);
  assert.strictEqual(result.order.status, 'CANCELLED');
});

test('OB-007: FOK rejects if not fully fillable', () => {
  OrderBook.resetEngine();
  OrderBook.submitOrder('ASSET-OB-005', 'broker-001', 'SELL', 'LIMIT', 50, 100);
  const result = OrderBook.submitOrder('ASSET-OB-005', 'broker-002', 'BUY', 'FOK', 100);
  
  assert.strictEqual(result.order.status, 'CANCELLED');
  assert.strictEqual(result.order.filledQuantity, 0);
});

test('OB-008: Cancel order removes from book', () => {
  OrderBook.resetEngine();
  const order = OrderBook.submitOrder('ASSET-OB-006', 'broker-001', 'BUY', 'LIMIT', 100, 50);
  const cancelled = OrderBook.cancelOrder(order.order.id);
  
  assert.strictEqual(cancelled, true);
  assert.strictEqual(OrderBook.getOrder(order.order.id)?.status, 'CANCELLED');
});

test('OB-009: Get spread returns best bid/ask', () => {
  OrderBook.resetEngine();
  OrderBook.submitOrder('ASSET-OB-007', 'broker-001', 'BUY', 'LIMIT', 100, 99);
  OrderBook.submitOrder('ASSET-OB-007', 'broker-002', 'SELL', 'LIMIT', 100, 101);
  
  const spread = OrderBook.getSpread('ASSET-OB-007');
  assert.strictEqual(spread.bestBid, 99);
  assert.strictEqual(spread.bestAsk, 101);
  assert.strictEqual(spread.midPrice, 100);
});

test('OB-010: Get depth returns order book levels', () => {
  OrderBook.resetEngine();
  OrderBook.submitOrder('ASSET-OB-008', 'broker-001', 'BUY', 'LIMIT', 100, 99);
  OrderBook.submitOrder('ASSET-OB-008', 'broker-001', 'BUY', 'LIMIT', 200, 98);
  OrderBook.submitOrder('ASSET-OB-008', 'broker-002', 'SELL', 'LIMIT', 100, 101);
  
  const depth = OrderBook.getDepth('ASSET-OB-008');
  assert.strictEqual(depth.bids.length, 2);
  assert.strictEqual(depth.asks.length, 1);
  assert.ok(depth.bids[0].cumulative > 0);
});

test('OB-011: Estimate market impact', () => {
  OrderBook.resetEngine();
  OrderBook.submitOrder('ASSET-OB-009', 'mm', 'SELL', 'LIMIT', 100, 100);
  OrderBook.submitOrder('ASSET-OB-009', 'mm', 'SELL', 'LIMIT', 100, 101);
  OrderBook.submitOrder('ASSET-OB-009', 'mm', 'SELL', 'LIMIT', 100, 102);
  
  const impact = OrderBook.estimateMarketImpact('ASSET-OB-009', 'BUY', 250);
  assert.ok(impact !== null);
  assert.ok(impact!.priceImpact > 0);
  assert.ok(impact!.averageFillPrice > 100);
});

test('OB-012: Get trades returns recent trades', () => {
  OrderBook.resetEngine();
  OrderBook.submitOrder('ASSET-OB-010', 'mm', 'SELL', 'LIMIT', 100, 100);
  OrderBook.submitOrder('ASSET-OB-010', 'buyer', 'BUY', 'MARKET', 50);
  
  const trades = OrderBook.getTrades('ASSET-OB-010');
  assert.strictEqual(trades.length, 1);
  assert.strictEqual(trades[0].quantity, 50);
});

test('OB-013: Get orders by broker', () => {
  OrderBook.resetEngine();
  OrderBook.submitOrder('ASSET-OB-011', 'broker-special', 'BUY', 'LIMIT', 100, 50);
  OrderBook.submitOrder('ASSET-OB-011', 'broker-special', 'SELL', 'LIMIT', 100, 55);
  
  const orders = OrderBook.getOrdersByBroker('broker-special');
  assert.strictEqual(orders.length, 2);
});

test('OB-014: Statistics are accurate', () => {
  const stats = OrderBook.getStatistics();
  assert.ok(stats.totalBooks > 0);
  assert.ok(stats.totalOrders > 0);
});

test('OB-015: Price-time priority maintained', () => {
  OrderBook.resetEngine();
  const first = OrderBook.submitOrder('ASSET-OB-012', 'broker-1', 'SELL', 'LIMIT', 50, 100);
  const second = OrderBook.submitOrder('ASSET-OB-012', 'broker-2', 'SELL', 'LIMIT', 50, 100);
  
  const result = OrderBook.submitOrder('ASSET-OB-012', 'buyer', 'BUY', 'MARKET', 50);
  
  assert.strictEqual(result.trades[0].sellOrderId, first.order.id);
});

// ═══════════════════════════════════════════════════════════════════════════
// MARKET HOURS TESTS
// ═══════════════════════════════════════════════════════════════════════════

console.log('');
console.log('--- Market Hours Service ---');

MarketHours.resetSchedule();

test('MH-001: Get current session works', () => {
  const session = MarketHours.getCurrentSession();
  assert.ok(['PRE_MARKET', 'REGULAR', 'AFTER_HOURS', 'CLOSED'].includes(session));
});

test('MH-002: Get market state returns full object', () => {
  const state = MarketHours.getMarketState();
  assert.ok('session' in state);
  assert.ok('isOpen' in state);
  assert.ok('canTrade' in state);
  assert.ok('liquidityMultiplier' in state);
});

test('MH-003: Force session override works', () => {
  MarketHours.forceMarketSession('REGULAR');
  const session = MarketHours.getCurrentSession();
  assert.strictEqual(session, 'REGULAR');
  MarketHours.forceMarketSession(null);
});

test('MH-004: Regular session has full liquidity', () => {
  MarketHours.forceMarketSession('REGULAR');
  const state = MarketHours.getMarketState();
  assert.strictEqual(state.liquidityMultiplier, 1.0);
  assert.strictEqual(state.spreadMultiplier, 1.0);
  MarketHours.forceMarketSession(null);
});

test('MH-005: Pre-market has reduced liquidity', () => {
  MarketHours.forceMarketSession('PRE_MARKET');
  const state = MarketHours.getMarketState();
  assert.ok(state.liquidityMultiplier < 1.0);
  assert.ok(state.spreadMultiplier > 1.0);
  MarketHours.forceMarketSession(null);
});

test('MH-006: After-hours has reduced liquidity', () => {
  MarketHours.forceMarketSession('AFTER_HOURS');
  const state = MarketHours.getMarketState();
  assert.ok(state.liquidityMultiplier < 1.0);
  assert.ok(state.spreadMultiplier > 1.0);
  MarketHours.forceMarketSession(null);
});

test('MH-007: Closed market cannot trade', () => {
  MarketHours.forceMarketSession('CLOSED');
  const state = MarketHours.getMarketState();
  assert.strictEqual(state.canTrade, false);
  assert.strictEqual(state.isOpen, false);
  MarketHours.forceMarketSession(null);
});

test('MH-008: Get holidays returns list', () => {
  const holidays = MarketHours.getHolidays(2025);
  assert.ok(holidays.length > 0);
  assert.ok(holidays.some(h => h.name.includes('Christmas')));
});

test('MH-009: Is holiday check works', () => {
  const christmas = new Date('2025-12-25');
  const result = MarketHours.isHoliday(christmas);
  assert.strictEqual(result.isHoliday, true);
  assert.strictEqual(result.holiday?.name, 'Christmas Day');
});

test('MH-010: Get schedule returns config', () => {
  const schedule = MarketHours.getSchedule();
  assert.ok(schedule.preMarketStart < schedule.regularStart);
  assert.ok(schedule.regularEnd < schedule.afterHoursEnd);
});

test('MH-011: Weekend detection works', () => {
  const saturday = new Date('2025-01-04');
  MarketHours.forceMarketSession(null);
  const session = MarketHours.getCurrentSession(saturday);
  assert.strictEqual(session, 'CLOSED');
});

test('MH-012: Time until open calculated', () => {
  MarketHours.forceMarketSession('CLOSED');
  const timeUntil = MarketHours.getTimeUntilOpen();
  assert.ok(timeUntil >= 0);
  MarketHours.forceMarketSession(null);
});

// ═══════════════════════════════════════════════════════════════════════════
// ASSET PRICING SERVICE TESTS
// ═══════════════════════════════════════════════════════════════════════════

console.log('');
console.log('--- Asset Pricing Service ---');

AssetPricing.resetEngine();
MarketHours.forceMarketSession('REGULAR');

test('AP-001: Register asset creates record', () => {
  const record = AssetPricing.registerAsset('ASSET-AP-001', 'EQUITY', 'Test Asset', 100);
  assert.strictEqual(record.assetId, 'ASSET-AP-001');
  assert.strictEqual(record.modelPrice, 100);
});

test('AP-002: Get asset retrieves record', () => {
  const record = AssetPricing.getAsset('ASSET-AP-001');
  assert.ok(record !== null);
  assert.strictEqual(record!.name, 'Test Asset');
});

test('AP-003: Update model price works', () => {
  AssetPricing.updateModelPrice('ASSET-AP-001', 110);
  const record = AssetPricing.getAsset('ASSET-AP-001');
  assert.strictEqual(record!.modelPrice, 110);
});

test('AP-004: Get price returns full data', () => {
  const price = AssetPricing.getPrice({ assetId: 'ASSET-AP-001', category: 'EQUITY' });
  assert.ok(price.price > 0);
  assert.ok(price.displayPrice.startsWith('$'));
  assert.ok(price.confidence !== null);
  assert.ok(price.marketState !== null);
});

test('AP-005: Price includes confidence state', () => {
  const price = AssetPricing.getPrice({ assetId: 'ASSET-AP-001', category: 'EQUITY' });
  assert.ok(['LIVE', 'THIN', 'INDICATIVE', 'STALE', 'CLOSED'].includes(price.confidence.state));
});

test('AP-006: Seed order book creates liquidity', () => {
  AssetPricing.registerAsset('ASSET-AP-002', 'EQUITY', 'Liquid Asset', 100);
  AssetPricing.seedOrderBook('ASSET-AP-002', 100, { bidLevels: 5, askLevels: 5, depthPerLevel: 500 });
  
  const price = AssetPricing.getPrice({ assetId: 'ASSET-AP-002', category: 'EQUITY' });
  assert.ok(price.bestBid !== null);
  assert.ok(price.bestAsk !== null);
});

test('AP-007: Live book becomes price source', () => {
  AssetPricing.registerAsset('ASSET-AP-003', 'EQUITY', 'Active Asset', 100);
  AssetPricing.seedOrderBook('ASSET-AP-003', 100, { bidLevels: 10, askLevels: 10, depthPerLevel: 500 });
  
  for (let i = 0; i < 15; i++) {
    AssetPricing.simulateTrade('ASSET-AP-003', 'BUY', 10);
  }
  
  const price = AssetPricing.getPrice({ assetId: 'ASSET-AP-003', category: 'EQUITY' });
  assert.strictEqual(price.source, 'ORDER_BOOK');
});

test('AP-008: Include depth returns order book levels', () => {
  const price = AssetPricing.getPrice({ 
    assetId: 'ASSET-AP-003', 
    category: 'EQUITY',
    includeDepth: true 
  });
  assert.ok(price.depth !== undefined);
  assert.ok(price.depth!.bids.length > 0);
});

test('AP-009: Include impact returns market impact', () => {
  const price = AssetPricing.getPrice({ 
    assetId: 'ASSET-AP-003', 
    category: 'EQUITY',
    includeImpact: true,
    impactQuantity: 100
  });
  assert.ok(price.impact !== undefined);
});

test('AP-010: Get price summary returns actionability', () => {
  const summary = AssetPricing.getPriceSummary('ASSET-AP-003');
  assert.ok('isActionable' in summary);
  assert.ok('confidenceState' in summary);
  assert.ok('marketSession' in summary);
});

test('AP-011: Bond category pricing works', () => {
  AssetPricing.registerAsset('BOND-001', 'BOND', 'Corporate Bond', 98.5, { subType: 'CORPORATE' });
  const price = AssetPricing.getPrice({ assetId: 'BOND-001', category: 'BOND' });
  assert.strictEqual(price.category, 'BOND');
});

test('AP-012: Fund category pricing works', () => {
  AssetPricing.registerAsset('ETF-001', 'FUND', 'Index ETF', 250, { subType: 'ETF' });
  const price = AssetPricing.getPrice({ assetId: 'ETF-001', category: 'FUND' });
  assert.strictEqual(price.category, 'FUND');
});

test('AP-013: WAV-conditioned pricing takes priority', () => {
  AssetPricing.registerAsset('ASSET-AP-004', 'EQUITY', 'WAV Asset', 100, { wavConditioned: 15000 });
  const price = AssetPricing.getPrice({ assetId: 'ASSET-AP-004', category: 'EQUITY' });
  assert.strictEqual(price.price, 150);
  assert.strictEqual(price.source, 'WAV');
});

test('AP-014: Get assets by category filters correctly', () => {
  const equities = AssetPricing.getAssetsByCategory('EQUITY');
  assert.ok(equities.every(a => a.category === 'EQUITY'));
});

test('AP-015: Statistics include all systems', () => {
  const stats = AssetPricing.getStatistics();
  assert.ok(stats.totalAssets > 0);
  assert.ok('byCategory' in stats);
  assert.ok('orderBookStats' in stats);
  assert.ok('confidenceStats' in stats);
  assert.ok('marketState' in stats);
});

test('AP-016: Closed market sets CLOSED confidence', () => {
  MarketHours.forceMarketSession('CLOSED');
  const price = AssetPricing.getPrice({ assetId: 'ASSET-AP-001', category: 'EQUITY' });
  assert.strictEqual(price.confidence.state, 'CLOSED');
  assert.strictEqual(price.source, 'REFERENCE');
  MarketHours.forceMarketSession('REGULAR');
});

test('AP-017: Display price shows decimals correctly', () => {
  AssetPricing.registerAsset('ASSET-AP-005', 'EQUITY', 'Decimal Test', 121.50);
  const price = AssetPricing.getPrice({ assetId: 'ASSET-AP-005', category: 'EQUITY' });
  assert.ok(price.displayPrice.includes('.50') || price.displayPrice.includes('.5'));
});

test('AP-018: Simulate trade updates order book', () => {
  AssetPricing.registerAsset('ASSET-AP-006', 'EQUITY', 'Trade Test', 100);
  AssetPricing.seedOrderBook('ASSET-AP-006', 100);
  
  const result = AssetPricing.simulateTrade('ASSET-AP-006', 'BUY', 50);
  assert.ok(result.trades.length > 0);
});

test('AP-019: Get all assets returns full list', () => {
  const all = AssetPricing.getAllAssets();
  assert.ok(all.length > 0);
});

test('AP-020: Spread calculated from order book', () => {
  const price = AssetPricing.getPrice({ assetId: 'ASSET-AP-003', category: 'EQUITY' });
  assert.ok(price.spreadBps >= 0);
});

test('AP-021: requireLiveBook blocks non-LIVE prices', () => {
  AssetPricing.registerAsset('ASSET-AP-LIVE', 'EQUITY', 'Live Required Test', 100);
  const price = AssetPricing.getPrice({ 
    assetId: 'ASSET-AP-LIVE', 
    category: 'EQUITY',
    requireLiveBook: true 
  });
  assert.strictEqual(price.price, 0);
  assert.strictEqual(price.isActionable, false);
});

test('AP-022: isActionable true for LIVE book', () => {
  AssetPricing.registerAsset('ASSET-AP-ACTV', 'EQUITY', 'Actionable Test', 100);
  AssetPricing.seedOrderBook('ASSET-AP-ACTV', 100, { bidLevels: 10, askLevels: 10, depthPerLevel: 500 });
  for (let i = 0; i < 15; i++) {
    AssetPricing.simulateTrade('ASSET-AP-ACTV', 'BUY', 10);
  }
  const price = AssetPricing.getPrice({ assetId: 'ASSET-AP-ACTV', category: 'EQUITY' });
  assert.strictEqual(price.isActionable, true);
  assert.strictEqual(price.confidence.state, 'LIVE');
});

// ═══════════════════════════════════════════════════════════════════════════
// INTEGRATION TESTS
// ═══════════════════════════════════════════════════════════════════════════

console.log('');
console.log('--- Integration Tests ---');

AssetPricing.resetEngine();
MarketHours.forceMarketSession('REGULAR');

test('INT-001: Full workflow: register → seed → trade → price', () => {
  AssetPricing.registerAsset('INT-ASSET-001', 'EQUITY', 'Integration Test', 100);
  AssetPricing.seedOrderBook('INT-ASSET-001', 100, { bidLevels: 10, askLevels: 10, depthPerLevel: 1000 });
  
  for (let i = 0; i < 20; i++) {
    AssetPricing.simulateTrade('INT-ASSET-001', i % 2 === 0 ? 'BUY' : 'SELL', 10);
  }
  
  const price = AssetPricing.getPrice({ 
    assetId: 'INT-ASSET-001', 
    category: 'EQUITY',
    includeDepth: true,
    includeImpact: true,
    impactQuantity: 100
  });
  
  assert.strictEqual(price.source, 'ORDER_BOOK');
  assert.strictEqual(price.confidence.state, 'LIVE');
  assert.ok(price.depth !== undefined);
  assert.ok(price.impact !== undefined);
});

test('INT-002: Price transitions with market state', () => {
  AssetPricing.registerAsset('INT-ASSET-002', 'EQUITY', 'State Test', 100);
  AssetPricing.seedOrderBook('INT-ASSET-002', 100);
  
  MarketHours.forceMarketSession('REGULAR');
  const regularPrice = AssetPricing.getPrice({ assetId: 'INT-ASSET-002', category: 'EQUITY' });
  assert.ok(regularPrice.marketState.isOpen);
  
  MarketHours.forceMarketSession('CLOSED');
  const closedPrice = AssetPricing.getPrice({ assetId: 'INT-ASSET-002', category: 'EQUITY' });
  assert.strictEqual(closedPrice.confidence.state, 'CLOSED');
  
  MarketHours.forceMarketSession('REGULAR');
});

test('INT-003: Multiple asset categories priced together', () => {
  AssetPricing.registerAsset('INT-EQ-001', 'EQUITY', 'Equity', 100);
  AssetPricing.registerAsset('INT-BD-001', 'BOND', 'Bond', 98);
  AssetPricing.registerAsset('INT-FD-001', 'FUND', 'Fund', 250);
  
  const prices = AssetPricing.getPrices([
    { assetId: 'INT-EQ-001', category: 'EQUITY' },
    { assetId: 'INT-BD-001', category: 'BOND' },
    { assetId: 'INT-FD-001', category: 'FUND' }
  ]);
  
  assert.strictEqual(prices.length, 3);
  assert.ok(prices.every(p => p.price > 0));
});

test('INT-004: Order book drives confidence state progression', () => {
  AssetPricing.registerAsset('INT-ASSET-003', 'EQUITY', 'Confidence Test', 100);
  
  let price = AssetPricing.getPrice({ assetId: 'INT-ASSET-003', category: 'EQUITY' });
  assert.strictEqual(price.confidence.state, 'INDICATIVE');
  
  AssetPricing.seedOrderBook('INT-ASSET-003', 100, { bidLevels: 10, askLevels: 10, depthPerLevel: 500 });
  for (let i = 0; i < 15; i++) {
    AssetPricing.simulateTrade('INT-ASSET-003', 'BUY', 10);
  }
  
  price = AssetPricing.getPrice({ assetId: 'INT-ASSET-003', category: 'EQUITY' });
  assert.strictEqual(price.confidence.state, 'LIVE');
});

test('INT-005: Statistics aggregate all services', () => {
  const stats = AssetPricing.getStatistics();
  
  assert.ok(stats.totalAssets > 0);
  assert.ok(stats.orderBookStats.totalBooks > 0);
  assert.ok(stats.marketState.session === 'REGULAR');
});

// ═══════════════════════════════════════════════════════════════════════════
// CLEANUP
// ═══════════════════════════════════════════════════════════════════════════

MarketHours.forceMarketSession(null);

// ═══════════════════════════════════════════════════════════════════════════
// RESULTS
// ═══════════════════════════════════════════════════════════════════════════

console.log('');
console.log('══════════════════════════════════════════════════════════════════════');
console.log('PRICING INFRASTRUCTURE — TEST RESULTS');
console.log('══════════════════════════════════════════════════════════════════════');
console.log('');
console.log(`Total: ${passed.length + failed.length} | Passed: ${passed.length} | Failed: ${failed.length}`);
console.log(`Pass Rate: ${((passed.length / (passed.length + failed.length)) * 100).toFixed(1)}%`);

if (failed.length > 0) {
  console.log('');
  console.log('Failures:');
  for (const f of failed) {
    console.log(`  - ${f.name}: ${f.error}`);
  }
}

console.log('');
console.log('══════════════════════════════════════════════════════════════════════');
