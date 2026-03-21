/**
 * ORDER BOOK SHARDING SERVICE - ACCEPTANCE TESTS
 * 
 * Tests for:
 * - 13 shards by asset class
 * - PPCTG-aware indexing
 * - Modifier-selective indexing (.G##, .N, .V*)
 * - Cross-shard isolation
 */

import {
  OrderBookShardingService,
  OrderBookRecord,
  Order,
} from '../../services/pricing/orderBookShardingService';
import { AssetClass } from '../../services/ticker/tickerGrammarService';

interface TestResult {
  id: string;
  name: string;
  passed: boolean;
  error?: string;
}

const results: TestResult[] = [];

function test(id: string, name: string, fn: () => void): void {
  try {
    fn();
    results.push({ id, name, passed: true });
  } catch (e) {
    results.push({ id, name, passed: false, error: String(e) });
  }
}

function assertEqual<T>(actual: T, expected: T, msg?: string): void {
  if (actual !== expected) {
    throw new Error(`${msg || 'Assertion failed'}: expected ${expected}, got ${actual}`);
  }
}

function assertTrue(condition: boolean, msg?: string): void {
  if (!condition) {
    throw new Error(msg || 'Expected true but got false');
  }
}

function assertNotNull<T>(value: T | null, msg?: string): asserts value is T {
  if (value === null) {
    throw new Error(msg || 'Expected non-null value');
  }
}

test('OB-001', 'EQ ticker routes to EQ shard', () => {
  OrderBookShardingService.resetAllShards();
  const shard = OrderBookShardingService.getShardForTicker('EQc:MRVL');
  assertEqual(shard, AssetClass.EQ);
});

test('OB-002', 'BD ticker routes to BD shard', () => {
  OrderBookShardingService.resetAllShards();
  const shard = OrderBookShardingService.getShardForTicker('BDt:TREAS');
  assertEqual(shard, AssetClass.BD);
});

test('OB-003', 'OP ticker routes to OP shard', () => {
  OrderBookShardingService.resetAllShards();
  const shard = OrderBookShardingService.getShardForTicker('OPc:MRVL.J25.150');
  assertEqual(shard, AssetClass.OP);
});

test('OB-004', 'NC (narrative) ticker routes to NC shard', () => {
  OrderBookShardingService.resetAllShards();
  const shard = OrderBookShardingService.getShardForTicker('NC:SPDRM');
  assertEqual(shard, AssetClass.NC);
});

test('OB-005', 'SP (structured) ticker routes to SP shard', () => {
  OrderBookShardingService.resetAllShards();
  const shard = OrderBookShardingService.getShardForTicker('SPa:MRVL.TA');
  assertEqual(shard, AssetClass.SP);
});

test('OB-006', 'Invalid ticker returns null shard', () => {
  OrderBookShardingService.resetAllShards();
  const shard = OrderBookShardingService.getShardForTicker('!!!INVALID!!!');
  assertEqual(shard, null);
});

test('OB-007', 'Shard names are correct', () => {
  assertEqual(OrderBookShardingService.getShardName(AssetClass.EQ), 'shard_eq');
  assertEqual(OrderBookShardingService.getShardName(AssetClass.BD), 'shard_bd');
  assertEqual(OrderBookShardingService.getShardName(AssetClass.NC), 'shard_nc');
});

test('OB-008', 'Create order book for valid ticker', () => {
  OrderBookShardingService.resetAllShards();
  const book = OrderBookShardingService.createOrderBook('EQc:MRVL');
  assertNotNull(book);
  assertEqual(book.ticker, 'EQc:MRVL');
  assertEqual(book.assetClass, AssetClass.EQ);
});

test('OB-009', 'Create order book returns null for invalid ticker', () => {
  OrderBookShardingService.resetAllShards();
  const book = OrderBookShardingService.createOrderBook('!!!###');
  assertEqual(book, null);
});

test('OB-010', 'Get order book returns existing book', () => {
  OrderBookShardingService.resetAllShards();
  OrderBookShardingService.createOrderBook('EQc:MRVL');
  const book = OrderBookShardingService.getOrderBook('EQc:MRVL');
  assertNotNull(book);
  assertEqual(book.ticker, 'EQc:MRVL');
});

test('OB-011', 'Add BID order creates level', () => {
  OrderBookShardingService.resetAllShards();
  const order = OrderBookShardingService.addOrder({
    ticker: 'EQc:MRVL',
    side: 'BID',
    price: 100.00,
    quantity: 50,
    brokerId: 'broker-1',
  });
  
  assertNotNull(order);
  assertEqual(order.side, 'BID');
  assertEqual(order.price, 100.00);
  
  const book = OrderBookShardingService.getOrderBook('EQc:MRVL');
  assertNotNull(book);
  assertEqual(book.bids.length, 1);
  assertEqual(book.bids[0].price, 100.00);
  assertEqual(book.bids[0].quantity, 50);
});

test('OB-012', 'Add ASK order creates level', () => {
  OrderBookShardingService.resetAllShards();
  const order = OrderBookShardingService.addOrder({
    ticker: 'EQc:MRVL',
    side: 'ASK',
    price: 101.00,
    quantity: 25,
    brokerId: 'broker-2',
  });
  
  assertNotNull(order);
  assertEqual(order.side, 'ASK');
  
  const book = OrderBookShardingService.getOrderBook('EQc:MRVL');
  assertNotNull(book);
  assertEqual(book.asks.length, 1);
  assertEqual(book.asks[0].price, 101.00);
});

test('OB-013', 'Multiple orders at same price aggregate', () => {
  OrderBookShardingService.resetAllShards();
  
  OrderBookShardingService.addOrder({
    ticker: 'EQc:MRVL',
    side: 'BID',
    price: 100.00,
    quantity: 50,
    brokerId: 'broker-1',
  });
  
  OrderBookShardingService.addOrder({
    ticker: 'EQc:MRVL',
    side: 'BID',
    price: 100.00,
    quantity: 30,
    brokerId: 'broker-2',
  });
  
  const book = OrderBookShardingService.getOrderBook('EQc:MRVL');
  assertNotNull(book);
  assertEqual(book.bids.length, 1);
  assertEqual(book.bids[0].quantity, 80);
  assertEqual(book.bids[0].orderCount, 2);
});

test('OB-014', 'Bids sorted descending by price', () => {
  OrderBookShardingService.resetAllShards();
  
  OrderBookShardingService.addOrder({ ticker: 'EQc:MRVL', side: 'BID', price: 99.00, quantity: 10, brokerId: 'b1' });
  OrderBookShardingService.addOrder({ ticker: 'EQc:MRVL', side: 'BID', price: 101.00, quantity: 10, brokerId: 'b2' });
  OrderBookShardingService.addOrder({ ticker: 'EQc:MRVL', side: 'BID', price: 100.00, quantity: 10, brokerId: 'b3' });
  
  const book = OrderBookShardingService.getOrderBook('EQc:MRVL');
  assertNotNull(book);
  assertEqual(book.bids[0].price, 101.00);
  assertEqual(book.bids[1].price, 100.00);
  assertEqual(book.bids[2].price, 99.00);
});

test('OB-015', 'Asks sorted ascending by price', () => {
  OrderBookShardingService.resetAllShards();
  
  OrderBookShardingService.addOrder({ ticker: 'EQc:MRVL', side: 'ASK', price: 103.00, quantity: 10, brokerId: 'b1' });
  OrderBookShardingService.addOrder({ ticker: 'EQc:MRVL', side: 'ASK', price: 101.00, quantity: 10, brokerId: 'b2' });
  OrderBookShardingService.addOrder({ ticker: 'EQc:MRVL', side: 'ASK', price: 102.00, quantity: 10, brokerId: 'b3' });
  
  const book = OrderBookShardingService.getOrderBook('EQc:MRVL');
  assertNotNull(book);
  assertEqual(book.asks[0].price, 101.00);
  assertEqual(book.asks[1].price, 102.00);
  assertEqual(book.asks[2].price, 103.00);
});

test('OB-016', 'Remove order decreases quantity', () => {
  OrderBookShardingService.resetAllShards();
  
  const order = OrderBookShardingService.addOrder({
    ticker: 'EQc:MRVL',
    side: 'BID',
    price: 100.00,
    quantity: 50,
    brokerId: 'broker-1',
  });
  
  assertNotNull(order);
  const removed = OrderBookShardingService.removeOrder(order.id);
  assertTrue(removed);
  
  const book = OrderBookShardingService.getOrderBook('EQc:MRVL');
  assertNotNull(book);
  assertEqual(book.bids.length, 0);
});

test('OB-017', 'Execute trade updates book', () => {
  OrderBookShardingService.resetAllShards();
  
  const result = OrderBookShardingService.executeTrade('EQc:MRVL', 100.50, 25);
  assertTrue(result.success);
  assertNotNull(result.book);
  assertEqual(result.book.lastTradePrice, 100.50);
  assertEqual(result.book.trades24h, 1);
});

test('OB-018', 'Best bid/ask calculation works', () => {
  OrderBookShardingService.resetAllShards();
  
  OrderBookShardingService.addOrder({ ticker: 'EQc:MRVL', side: 'BID', price: 100.00, quantity: 50, brokerId: 'b1' });
  OrderBookShardingService.addOrder({ ticker: 'EQc:MRVL', side: 'ASK', price: 101.00, quantity: 50, brokerId: 'b2' });
  
  const bba = OrderBookShardingService.getBestBidAsk('EQc:MRVL');
  assertEqual(bba.bestBid, 100.00);
  assertEqual(bba.bestAsk, 101.00);
  assertEqual(bba.midPrice, 100.50);
  assertTrue(bba.spreadBps > 0);
});

test('OB-019', 'Market depth calculation works', () => {
  OrderBookShardingService.resetAllShards();
  
  OrderBookShardingService.addOrder({ ticker: 'EQc:MRVL', side: 'BID', price: 100.00, quantity: 50, brokerId: 'b1' });
  OrderBookShardingService.addOrder({ ticker: 'EQc:MRVL', side: 'BID', price: 99.00, quantity: 30, brokerId: 'b2' });
  OrderBookShardingService.addOrder({ ticker: 'EQc:MRVL', side: 'ASK', price: 101.00, quantity: 40, brokerId: 'b3' });
  
  const depth = OrderBookShardingService.getMarketDepth('EQc:MRVL');
  assertEqual(depth.bids.length, 2);
  assertEqual(depth.asks.length, 1);
  assertTrue(depth.totalBidDepth > 0);
  assertTrue(depth.totalAskDepth > 0);
});

test('OB-020', 'Query by state returns matching tickers', () => {
  OrderBookShardingService.resetAllShards();
  
  OrderBookShardingService.createOrderBook('EQc:MRVL');
  OrderBookShardingService.createOrderBook('EQc:DC');
  
  const indicative = OrderBookShardingService.queryByState('INDICATIVE');
  assertTrue(indicative.length >= 2);
});

test('OB-021', 'Query by shard returns correct tickers', () => {
  OrderBookShardingService.resetAllShards();
  
  OrderBookShardingService.createOrderBook('EQc:MRVL');
  OrderBookShardingService.createOrderBook('EQc:DC');
  OrderBookShardingService.createOrderBook('BDt:TREAS');
  
  const eqTickers = OrderBookShardingService.queryByShard(AssetClass.EQ);
  const bdTickers = OrderBookShardingService.queryByShard(AssetClass.BD);
  
  assertEqual(eqTickers.length, 2);
  assertEqual(bdTickers.length, 1);
});

test('OB-022', 'Query by grade returns graded tickers', () => {
  OrderBookShardingService.resetAllShards();
  
  OrderBookShardingService.createOrderBook('EQg:AF15.G98');
  OrderBookShardingService.createOrderBook('EQg:ASM300.G98');
  OrderBookShardingService.createOrderBook('EQg:XM1.G95');
  
  const grade98 = OrderBookShardingService.queryByGrade(9.8);
  assertEqual(grade98.length, 2);
  assertTrue(grade98.includes('EQg:AF15.G98'));
  assertTrue(grade98.includes('EQg:ASM300.G98'));
});

test('OB-023', 'Query newsstand returns newsstand tickers', () => {
  OrderBookShardingService.resetAllShards();
  
  OrderBookShardingService.createOrderBook('EQc:ASM129.N');
  OrderBookShardingService.createOrderBook('EQc:XM94.N');
  OrderBookShardingService.createOrderBook('EQc:MRVL');
  
  const newsstand = OrderBookShardingService.queryNewsstand();
  assertEqual(newsstand.length, 2);
  assertTrue(newsstand.includes('EQc:ASM129.N'));
});

test('OB-024', 'Query by variant returns variant tickers', () => {
  OrderBookShardingService.resetAllShards();
  
  OrderBookShardingService.createOrderBook('EQg:SW1.G92.VA');
  OrderBookShardingService.createOrderBook('EQg:ASM300.G98.VA');
  OrderBookShardingService.createOrderBook('EQg:XM1.G95.VB');
  
  const variantA = OrderBookShardingService.queryByVariant('VA');
  assertEqual(variantA.length, 2);
});

test('OB-025', 'Shard stats are accurate', () => {
  OrderBookShardingService.resetAllShards();
  
  OrderBookShardingService.createOrderBook('EQc:MRVL');
  OrderBookShardingService.createOrderBook('EQc:DC');
  OrderBookShardingService.addOrder({ ticker: 'EQc:MRVL', side: 'BID', price: 100, quantity: 50, brokerId: 'b1' });
  
  const stats = OrderBookShardingService.getShardStats(AssetClass.EQ);
  assertNotNull(stats);
  assertEqual(stats.orderBookCount, 2);
  assertEqual(stats.totalOrders, 1);
});

test('OB-026', 'All shard stats returns 13 shards', () => {
  OrderBookShardingService.resetAllShards();
  const allStats = OrderBookShardingService.getAllShardStats();
  assertEqual(allStats.length, 13);
});

test('OB-027', 'Delete order book removes from shard', () => {
  OrderBookShardingService.resetAllShards();
  
  OrderBookShardingService.createOrderBook('EQc:MRVL');
  const deleted = OrderBookShardingService.deleteOrderBook('EQc:MRVL');
  
  assertTrue(deleted);
  
  const book = OrderBookShardingService.getOrderBook('EQc:MRVL');
  assertEqual(book, null);
});

test('OB-028', 'Reset shard clears only that shard', () => {
  OrderBookShardingService.resetAllShards();
  
  OrderBookShardingService.createOrderBook('EQc:MRVL');
  OrderBookShardingService.createOrderBook('BDt:TREAS');
  
  OrderBookShardingService.resetShard(AssetClass.EQ);
  
  const eq = OrderBookShardingService.queryByShard(AssetClass.EQ);
  const bd = OrderBookShardingService.queryByShard(AssetClass.BD);
  
  assertEqual(eq.length, 0);
  assertEqual(bd.length, 1);
});

test('OB-029', 'Cross-shard isolation validates correctly', () => {
  OrderBookShardingService.resetAllShards();
  
  OrderBookShardingService.createOrderBook('EQc:MRVL');
  OrderBookShardingService.createOrderBook('BDt:TREAS');
  OrderBookShardingService.createOrderBook('NC:SPDRM');
  
  const validation = OrderBookShardingService.validateCrossShardIsolation();
  assertTrue(validation.valid);
  assertEqual(validation.violations.length, 0);
});

test('OB-030', 'Graded equity creates order book correctly', () => {
  OrderBookShardingService.resetAllShards();
  
  const book = OrderBookShardingService.createOrderBook('EQg:AF15.G98.CB.SS');
  assertNotNull(book);
  assertEqual(book.assetClass, AssetClass.EQ);
});

test('OB-031', 'Derivative creates order book in correct shard', () => {
  OrderBookShardingService.resetAllShards();
  
  const book = OrderBookShardingService.createOrderBook('OPc:MRVL.J25.150');
  assertNotNull(book);
  assertEqual(book.assetClass, AssetClass.OP);
  
  const opTickers = OrderBookShardingService.queryByShard(AssetClass.OP);
  assertEqual(opTickers.length, 1);
});

test('OB-032', 'Structured product in SP shard', () => {
  OrderBookShardingService.resetAllShards();
  
  const book = OrderBookShardingService.createOrderBook('SPa:COMIX.TA');
  assertNotNull(book);
  assertEqual(book.assetClass, AssetClass.SP);
});

test('OB-033', 'Swap in SW shard', () => {
  OrderBookShardingService.resetAllShards();
  
  const book = OrderBookShardingService.createOrderBook('SWc:MRVL');
  assertNotNull(book);
  assertEqual(book.assetClass, AssetClass.SW);
});

test('OB-034', 'Wrapper in WR shard', () => {
  OrderBookShardingService.resetAllShards();
  
  const book = OrderBookShardingService.createOrderBook('WRe:COMIX');
  assertNotNull(book);
  assertEqual(book.assetClass, AssetClass.WR);
});

test('OB-035', 'Fund in FD shard', () => {
  OrderBookShardingService.resetAllShards();
  
  const book = OrderBookShardingService.createOrderBook('FDe:MARVEL');
  assertNotNull(book);
  assertEqual(book.assetClass, AssetClass.FD);
});

export function runOrderBookShardingTests(): { passed: number; failed: number; results: TestResult[] } {
  OrderBookShardingService.resetAllShards();
  
  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  
  console.log(`\n=== ORDER BOOK SHARDING TESTS ===`);
  console.log(`Passed: ${passed}/${results.length}`);
  console.log(`Failed: ${failed}/${results.length}`);
  
  if (failed > 0) {
    console.log('\nFailed tests:');
    results.filter(r => !r.passed).forEach(r => {
      console.log(`  ${r.id}: ${r.name}`);
      console.log(`    Error: ${r.error}`);
    });
  }
  
  return { passed, failed, results };
}

if (require.main === module) {
  runOrderBookShardingTests();
}
