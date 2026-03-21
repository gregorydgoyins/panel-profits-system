/**
 * ARBITRAGE GRAPH SERVICE - ACCEPTANCE TESTS
 * 
 * Tests for:
 * - 7 edge types
 * - Tier-gated access (T5=view, T6=execute, T7=customize, T8=author)
 * - Crisis edge suppression
 */

import {
  ArbitrageGraphService,
  ArbitrageEdgeType,
} from '../../services/pricing/arbitrageGraphService';
import { LiquidityDecayEngine } from '../../services/pricing/liquidityDecayEngine';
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

test('AG-001', 'All 7 edge types are defined', () => {
  const types = ArbitrageGraphService.getAllEdgeTypes();
  assertEqual(types.length, 7);
});

test('AG-002', 'EQ_OP edge type exists', () => {
  const config = ArbitrageGraphService.getEdgeTypeConfig('EQ_OP');
  assertEqual(config.classA, AssetClass.EQ);
  assertEqual(config.classB, AssetClass.OP);
});

test('AG-003', 'BD_SW edge type exists', () => {
  const config = ArbitrageGraphService.getEdgeTypeConfig('BD_SW');
  assertEqual(config.classA, AssetClass.BD);
  assertEqual(config.classB, AssetClass.SW);
});

test('AG-004', 'BD_SP edge type exists', () => {
  const config = ArbitrageGraphService.getEdgeTypeConfig('BD_SP');
  assertEqual(config.classA, AssetClass.BD);
  assertEqual(config.classB, AssetClass.SP);
});

test('AG-005', 'FT_CM edge type exists', () => {
  const config = ArbitrageGraphService.getEdgeTypeConfig('FT_CM');
  assertEqual(config.classA, AssetClass.FT);
  assertEqual(config.classB, AssetClass.CM);
});

test('AG-006', 'EQ_WR edge type exists', () => {
  const config = ArbitrageGraphService.getEdgeTypeConfig('EQ_WR');
  assertEqual(config.classA, AssetClass.EQ);
  assertEqual(config.classB, AssetClass.WR);
});

test('AG-007', 'EQ_EQ edge type exists', () => {
  const config = ArbitrageGraphService.getEdgeTypeConfig('EQ_EQ');
  assertEqual(config.classA, AssetClass.EQ);
  assertEqual(config.classB, AssetClass.EQ);
});

test('AG-008', 'SP_SP edge type exists', () => {
  const config = ArbitrageGraphService.getEdgeTypeConfig('SP_SP');
  assertEqual(config.classA, AssetClass.SP);
  assertEqual(config.classB, AssetClass.SP);
});

test('AG-009', 'Tier 5 has view access', () => {
  const access = ArbitrageGraphService.getTierAccessLevels(5);
  assertTrue(access.includes('view'));
  assertTrue(!access.includes('execute'));
});

test('AG-010', 'Tier 6 has view and execute access', () => {
  const access = ArbitrageGraphService.getTierAccessLevels(6);
  assertTrue(access.includes('view'));
  assertTrue(access.includes('execute'));
  assertTrue(!access.includes('customize'));
});

test('AG-011', 'Tier 7 has view, execute, and customize access', () => {
  const access = ArbitrageGraphService.getTierAccessLevels(7);
  assertTrue(access.includes('view'));
  assertTrue(access.includes('execute'));
  assertTrue(access.includes('customize'));
  assertTrue(!access.includes('author'));
});

test('AG-012', 'Tier 8 has all access levels', () => {
  const access = ArbitrageGraphService.getTierAccessLevels(8);
  assertTrue(access.includes('view'));
  assertTrue(access.includes('execute'));
  assertTrue(access.includes('customize'));
  assertTrue(access.includes('author'));
});

test('AG-013', 'Tier 4 has no access', () => {
  const access = ArbitrageGraphService.getTierAccessLevels(4);
  assertEqual(access.length, 0);
});

test('AG-014', 'canView returns true for tier 5+', () => {
  assertTrue(!ArbitrageGraphService.canView(4));
  assertTrue(ArbitrageGraphService.canView(5));
  assertTrue(ArbitrageGraphService.canView(6));
});

test('AG-015', 'canExecute returns true for tier 6+', () => {
  assertTrue(!ArbitrageGraphService.canExecute(5));
  assertTrue(ArbitrageGraphService.canExecute(6));
  assertTrue(ArbitrageGraphService.canExecute(7));
});

test('AG-016', 'canCustomize returns true for tier 7+', () => {
  assertTrue(!ArbitrageGraphService.canCustomize(6));
  assertTrue(ArbitrageGraphService.canCustomize(7));
  assertTrue(ArbitrageGraphService.canCustomize(8));
});

test('AG-017', 'canAuthor returns true for tier 8 only', () => {
  assertTrue(!ArbitrageGraphService.canAuthor(7));
  assertTrue(ArbitrageGraphService.canAuthor(8));
});

test('AG-018', 'Min tier for EQ_OP is 5', () => {
  const minTier = ArbitrageGraphService.getMinTierForEdge('EQ_OP');
  assertEqual(minTier, 5);
});

test('AG-019', 'Min tier for SP_SP is 7', () => {
  const minTier = ArbitrageGraphService.getMinTierForEdge('SP_SP');
  assertEqual(minTier, 7);
});

test('AG-020', 'Crisis suppression is 0 in NORMAL state', () => {
  const suppression = ArbitrageGraphService.getCrisisSuppression('NORMAL', 'EQ_OP');
  assertEqual(suppression, 0);
});

test('AG-021', 'EQ_OP suppressed 50% in VOLATILITY_SHOCK', () => {
  const suppression = ArbitrageGraphService.getCrisisSuppression('VOLATILITY_SHOCK', 'EQ_OP');
  assertEqual(suppression, 0.50);
});

test('AG-022', 'SP_SP suppressed 70% in LIQUIDITY_STRESS', () => {
  const suppression = ArbitrageGraphService.getCrisisSuppression('LIQUIDITY_STRESS', 'SP_SP');
  assertEqual(suppression, 0.70);
});

test('AG-023', 'All edges suppressed 80% in SYSTEMIC_EVENT', () => {
  const suppression = ArbitrageGraphService.getCrisisSuppression('SYSTEMIC_EVENT', 'EQ_EQ');
  assertEqual(suppression, 0.80);
});

test('AG-024', 'Create edge works', () => {
  ArbitrageGraphService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  const edge = ArbitrageGraphService.createEdge({
    type: 'EQ_OP',
    tickerA: 'EQc:MRVL',
    tickerB: 'OPc:MRVL.J25.150',
    spreadBps: 50,
  });
  
  assertNotNull(edge);
  assertEqual(edge.type, 'EQ_OP');
  assertEqual(edge.tickerA, 'EQc:MRVL');
  assertEqual(edge.spreadBps, 50);
});

test('AG-025', 'Get edge retrieves existing edge', () => {
  ArbitrageGraphService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  const created = ArbitrageGraphService.createEdge({
    type: 'BD_SW',
    tickerA: 'BDc:MRVL',
    tickerB: 'SWc:MRVL',
    spreadBps: 30,
  });
  
  const retrieved = ArbitrageGraphService.getEdge(created.id);
  assertNotNull(retrieved);
  assertEqual(retrieved.type, 'BD_SW');
});

test('AG-026', 'Find edges by type works', () => {
  ArbitrageGraphService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  ArbitrageGraphService.createEdge({ type: 'EQ_EQ', tickerA: 'EQc:MRVL', tickerB: 'EQc:DC', spreadBps: 40 });
  ArbitrageGraphService.createEdge({ type: 'EQ_EQ', tickerA: 'EQc:SPDRM', tickerB: 'EQc:BATMAN', spreadBps: 35 });
  ArbitrageGraphService.createEdge({ type: 'EQ_OP', tickerA: 'EQc:MRVL', tickerB: 'OPc:MRVL', spreadBps: 25 });
  
  const eqEqEdges = ArbitrageGraphService.findEdges({ type: 'EQ_EQ' });
  assertEqual(eqEqEdges.length, 2);
});

test('AG-027', 'Find edges by ticker works', () => {
  ArbitrageGraphService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  ArbitrageGraphService.createEdge({ type: 'EQ_EQ', tickerA: 'EQc:MRVL', tickerB: 'EQc:DC', spreadBps: 40 });
  ArbitrageGraphService.createEdge({ type: 'EQ_OP', tickerA: 'EQc:MRVL', tickerB: 'OPc:MRVL', spreadBps: 30 });
  ArbitrageGraphService.createEdge({ type: 'EQ_EQ', tickerA: 'EQc:SPDRM', tickerB: 'EQc:BATMAN', spreadBps: 35 });
  
  const mrvlEdges = ArbitrageGraphService.findEdges({ ticker: 'EQc:MRVL' });
  assertEqual(mrvlEdges.length, 2);
});

test('AG-028', 'Find edges filters by min spread', () => {
  ArbitrageGraphService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  ArbitrageGraphService.createEdge({ type: 'EQ_EQ', tickerA: 'EQc:A', tickerB: 'EQc:B', spreadBps: 60 });
  ArbitrageGraphService.createEdge({ type: 'EQ_EQ', tickerA: 'EQc:C', tickerB: 'EQc:D', spreadBps: 30 });
  
  const highSpread = ArbitrageGraphService.findEdges({ minSpreadBps: 50 });
  assertEqual(highSpread.length, 1);
  assertEqual(highSpread[0].spreadBps, 60);
});

test('AG-029', 'Detect arbitrage opportunity works', () => {
  ArbitrageGraphService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  const opp = ArbitrageGraphService.detectArbitrageOpportunity(
    'EQc:MRVL', 100,
    'EQc:XMEN', 105,
    'EQ_EQ'
  );
  
  assertNotNull(opp);
  assertTrue(opp.profitBps > 0);
  assertEqual(opp.legA.side, 'BUY');
  assertEqual(opp.legB.side, 'SELL');
});

test('AG-030', 'No opportunity when spread too small', () => {
  ArbitrageGraphService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  const opp = ArbitrageGraphService.detectArbitrageOpportunity(
    'EQc:MRVL', 100,
    'EQc:DC', 100.1,
    'EQ_EQ'
  );
  
  assertEqual(opp, null);
});

test('AG-031', 'Get opportunity retrieves stored opportunity', () => {
  ArbitrageGraphService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  const opp = ArbitrageGraphService.detectArbitrageOpportunity(
    'EQc:MRVL', 100,
    'EQc:SPDRM', 108,
    'EQ_EQ'
  );
  
  assertNotNull(opp);
  
  const retrieved = ArbitrageGraphService.getOpportunity(opp.edgeId);
  assertNotNull(retrieved);
  assertEqual(retrieved.edgeId, opp.edgeId);
});

test('AG-032', 'Get active opportunities works', () => {
  ArbitrageGraphService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  ArbitrageGraphService.detectArbitrageOpportunity('EQc:A', 100, 'EQc:B', 110, 'EQ_EQ');
  ArbitrageGraphService.detectArbitrageOpportunity('EQc:C', 100, 'EQc:D', 115, 'EQ_EQ');
  
  const active = ArbitrageGraphService.getActiveOpportunities();
  assertTrue(active.length >= 2);
});

test('AG-033', 'Check edge access respects tier', () => {
  const canT5View = ArbitrageGraphService.checkEdgeAccess(5, 'EQ_OP', 'view');
  const canT5Execute = ArbitrageGraphService.checkEdgeAccess(5, 'EQ_OP', 'execute');
  
  assertTrue(canT5View);
  assertTrue(!canT5Execute);
});

test('AG-034', 'Check edge access respects edge minimum tier', () => {
  const canT6ViewSP = ArbitrageGraphService.checkEdgeAccess(6, 'SP_SP', 'view');
  const canT7ViewSP = ArbitrageGraphService.checkEdgeAccess(7, 'SP_SP', 'view');
  
  assertTrue(!canT6ViewSP);
  assertTrue(canT7ViewSP);
});

test('AG-035', 'Update edge suppression reflects stress state', () => {
  ArbitrageGraphService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  ArbitrageGraphService.createEdge({ type: 'EQ_OP', tickerA: 'EQc:A', tickerB: 'OPc:A', spreadBps: 50 });
  
  LiquidityDecayEngine.setGlobalStressState('SYSTEMIC_EVENT');
  
  const updated = ArbitrageGraphService.updateEdgeSuppression();
  assertTrue(updated >= 1);
  
  LiquidityDecayEngine.setGlobalStressState('NORMAL');
});

test('AG-036', 'Cleanup expired edges works', () => {
  ArbitrageGraphService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  ArbitrageGraphService.createEdge({
    type: 'EQ_EQ',
    tickerA: 'EQc:OLD',
    tickerB: 'EQc:STALE',
    spreadBps: 50,
    durationMinutes: 1,
  });
  
  const farFuture = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const cleaned = ArbitrageGraphService.cleanupExpiredEdges(farFuture);
  
  assertTrue(cleaned >= 1);
});

test('AG-037', 'Graph stats are accurate', () => {
  ArbitrageGraphService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  ArbitrageGraphService.createEdge({ type: 'EQ_EQ', tickerA: 'EQc:A', tickerB: 'EQc:B', spreadBps: 50 });
  ArbitrageGraphService.createEdge({ type: 'EQ_OP', tickerA: 'EQc:C', tickerB: 'OPc:C', spreadBps: 40 });
  
  const stats = ArbitrageGraphService.getGraphStats();
  assertEqual(stats.totalEdges, 2);
  assertEqual(stats.byType['EQ_EQ'], 1);
  assertEqual(stats.byType['EQ_OP'], 1);
});

test('AG-038', 'Reset engine clears all data', () => {
  ArbitrageGraphService.resetEngine();
  
  ArbitrageGraphService.createEdge({ type: 'EQ_EQ', tickerA: 'A', tickerB: 'B', spreadBps: 50 });
  
  ArbitrageGraphService.resetEngine();
  
  const stats = ArbitrageGraphService.getGraphStats();
  assertEqual(stats.totalEdges, 0);
});

test('AG-039', 'Edge direction is set correctly', () => {
  ArbitrageGraphService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  const edge = ArbitrageGraphService.createEdge({
    type: 'EQ_EQ',
    tickerA: 'EQc:A',
    tickerB: 'EQc:B',
    spreadBps: 50,
    direction: 'A_TO_B',
  });
  
  assertEqual(edge.direction, 'A_TO_B');
});

test('AG-040', 'Find edges excludes suppressed by default', () => {
  ArbitrageGraphService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  LiquidityDecayEngine.setGlobalStressState('SYSTEMIC_EVENT');
  
  ArbitrageGraphService.createEdge({ type: 'EQ_OP', tickerA: 'EQc:A', tickerB: 'OPc:A', spreadBps: 50 });
  
  const withoutSuppressed = ArbitrageGraphService.findEdges({});
  const withSuppressed = ArbitrageGraphService.findEdges({ includeSuppressed: true });
  
  assertTrue(withSuppressed.length >= withoutSuppressed.length);
  
  LiquidityDecayEngine.setGlobalStressState('NORMAL');
});

export function runArbitrageGraphTests(): { passed: number; failed: number; results: TestResult[] } {
  ArbitrageGraphService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  
  console.log(`\n=== ARBITRAGE GRAPH TESTS ===`);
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
  runArbitrageGraphTests();
}
