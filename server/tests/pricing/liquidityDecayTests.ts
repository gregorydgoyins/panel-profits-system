/**
 * LIQUIDITY DECAY ENGINE - ACCEPTANCE TESTS
 * 
 * Tests for:
 * - Time decay curves with asset-class half-lives
 * - Stress decay multipliers
 * - Attention factor from news
 * - State derivation (LIVE/THIN/INDICATIVE/STALE/CLOSED)
 */

import {
  LiquidityDecayEngine,
  AssetLiquidity,
  PriceConfidenceState,
  GlobalStressState,
} from '../../services/pricing/liquidityDecayEngine';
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

function assertApproxEqual(actual: number, expected: number, tolerance: number = 0.01, msg?: string): void {
  if (Math.abs(actual - expected) > tolerance) {
    throw new Error(`${msg || 'Assertion failed'}: expected ~${expected}, got ${actual}`);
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

test('LD-001', 'Half-life for EQ should be 6 hours', () => {
  const halfLife = LiquidityDecayEngine.getHalfLifeHours(AssetClass.EQ);
  assertEqual(halfLife, 6);
});

test('LD-002', 'Half-life for OP should be 2 hours', () => {
  const halfLife = LiquidityDecayEngine.getHalfLifeHours(AssetClass.OP);
  assertEqual(halfLife, 2);
});

test('LD-003', 'Half-life for BD should be 8 hours', () => {
  const halfLife = LiquidityDecayEngine.getHalfLifeHours(AssetClass.BD);
  assertEqual(halfLife, 8);
});

test('LD-004', 'Half-life for SP should be 12 hours', () => {
  const halfLife = LiquidityDecayEngine.getHalfLifeHours(AssetClass.SP);
  assertEqual(halfLife, 12);
});

test('LD-005', 'Half-life for NC (narrative) should be 10 hours', () => {
  const halfLife = LiquidityDecayEngine.getHalfLifeHours(AssetClass.NC);
  assertEqual(halfLife, 10);
});

test('LD-006', 'Time decay at 0 hours should be 1.0', () => {
  const decay = LiquidityDecayEngine.calculateTimeDecay(0, AssetClass.EQ);
  assertEqual(decay, 1.0);
});

test('LD-007', 'Time decay at half-life should be 0.5', () => {
  const decay = LiquidityDecayEngine.calculateTimeDecay(6, AssetClass.EQ);
  assertApproxEqual(decay, 0.5, 0.001);
});

test('LD-008', 'Time decay at 2x half-life should be 0.25', () => {
  const decay = LiquidityDecayEngine.calculateTimeDecay(12, AssetClass.EQ);
  assertApproxEqual(decay, 0.25, 0.001);
});

test('LD-009', 'OP decays faster than EQ at same time', () => {
  const decayOP = LiquidityDecayEngine.calculateTimeDecay(4, AssetClass.OP);
  const decayEQ = LiquidityDecayEngine.calculateTimeDecay(4, AssetClass.EQ);
  assertTrue(decayOP < decayEQ, 'OP should decay faster');
});

test('LD-010', 'Stress decay NORMAL should be 1.0', () => {
  const decay = LiquidityDecayEngine.calculateStressDecay('NORMAL');
  assertEqual(decay, 1.0);
});

test('LD-011', 'Stress decay VOLATILITY_SHOCK should be 0.85', () => {
  const decay = LiquidityDecayEngine.calculateStressDecay('VOLATILITY_SHOCK');
  assertEqual(decay, 0.85);
});

test('LD-012', 'Stress decay LIQUIDITY_STRESS should be 0.60', () => {
  const decay = LiquidityDecayEngine.calculateStressDecay('LIQUIDITY_STRESS');
  assertEqual(decay, 0.60);
});

test('LD-013', 'Stress decay SYSTEMIC_EVENT should be 0.30', () => {
  const decay = LiquidityDecayEngine.calculateStressDecay('SYSTEMIC_EVENT');
  assertEqual(decay, 0.30);
});

test('LD-014', 'Stress decay SCARRED should be 0.75', () => {
  const decay = LiquidityDecayEngine.calculateStressDecay('SCARRED');
  assertEqual(decay, 0.75);
});

test('LD-015', 'Attention factor with no news should be 1.0', () => {
  const factor = LiquidityDecayEngine.calculateAttentionFactor([]);
  assertEqual(factor, 1.0);
});

test('LD-016', 'Attention factor with fresh news adds boost', () => {
  const now = new Date();
  const attentions = [{
    ticker: 'EQc:MRVL',
    weight: 0.5,
    appliedAt: now,
    expiresAt: new Date(now.getTime() + 180 * 60 * 1000),
  }];
  const factor = LiquidityDecayEngine.calculateAttentionFactor(attentions, now);
  assertApproxEqual(factor, 1.5, 0.01);
});

test('LD-017', 'Attention factor decays over time', () => {
  const baseTime = new Date();
  const attentions = [{
    ticker: 'EQc:MRVL',
    weight: 1.0,
    appliedAt: baseTime,
    expiresAt: new Date(baseTime.getTime() + 180 * 60 * 1000),
  }];
  
  const factorNow = LiquidityDecayEngine.calculateAttentionFactor(attentions, baseTime);
  const factor90Min = LiquidityDecayEngine.calculateAttentionFactor(
    attentions, 
    new Date(baseTime.getTime() + 90 * 60 * 1000)
  );
  
  assertTrue(factor90Min < factorNow, 'Attention should decay');
  assertApproxEqual(factor90Min, 1.5, 0.01); // Half-life is 90 min, so boost of 1.0 decays to 0.5
});

test('LD-018', 'Expired attention has no effect', () => {
  const baseTime = new Date();
  const expiredTime = new Date(baseTime.getTime() + 200 * 60 * 1000);
  const attentions = [{
    ticker: 'EQc:MRVL',
    weight: 1.0,
    appliedAt: baseTime,
    expiresAt: new Date(baseTime.getTime() + 180 * 60 * 1000),
  }];
  
  const factor = LiquidityDecayEngine.calculateAttentionFactor(attentions, expiredTime);
  assertEqual(factor, 1.0);
});

test('LD-019', 'Effective liquidity formula works correctly', () => {
  const effective = LiquidityDecayEngine.calculateEffectiveLiquidity(
    1.0,   // base
    0.5,   // time decay
    0.85,  // stress decay
    1.2    // attention
  );
  assertApproxEqual(effective, 0.51, 0.01); // 1.0 * 0.5 * 0.85 * 1.2 = 0.51
});

test('LD-020', 'State LIVE when liquidity >= 70%', () => {
  const state = LiquidityDecayEngine.deriveState(0.70, true);
  assertEqual(state, 'LIVE');
});

test('LD-021', 'State THIN when liquidity >= 40% < 70%', () => {
  const state = LiquidityDecayEngine.deriveState(0.45, true);
  assertEqual(state, 'THIN');
});

test('LD-022', 'State INDICATIVE when liquidity >= 20% < 40%', () => {
  const state = LiquidityDecayEngine.deriveState(0.25, true);
  assertEqual(state, 'INDICATIVE');
});

test('LD-023', 'State STALE when liquidity >= 5% < 20%', () => {
  const state = LiquidityDecayEngine.deriveState(0.10, true);
  assertEqual(state, 'STALE');
});

test('LD-024', 'State CLOSED when liquidity < 5%', () => {
  const state = LiquidityDecayEngine.deriveState(0.03, true);
  assertEqual(state, 'CLOSED');
});

test('LD-025', 'State CLOSED when market closed regardless of liquidity', () => {
  const state = LiquidityDecayEngine.deriveState(1.0, false);
  assertEqual(state, 'CLOSED');
});

test('LD-026', 'Initialize asset liquidity for valid ticker', () => {
  LiquidityDecayEngine.resetEngine();
  const liquidity = LiquidityDecayEngine.initializeAssetLiquidity('EQc:MRVL');
  assertNotNull(liquidity);
  assertEqual(liquidity.ticker, 'EQc:MRVL');
  assertEqual(liquidity.assetClass, AssetClass.EQ);
  assertEqual(liquidity.state, 'LIVE');
});

test('LD-027', 'Initialize returns null for completely malformed ticker', () => {
  LiquidityDecayEngine.resetEngine();
  const liquidity = LiquidityDecayEngine.initializeAssetLiquidity('!!!###');
  assertEqual(liquidity, null);
});

test('LD-028', 'Update liquidity decays over time', () => {
  LiquidityDecayEngine.resetEngine();
  const ticker = 'EQc:MRVL';
  LiquidityDecayEngine.initializeAssetLiquidity(ticker);
  
  const future = new Date(Date.now() + 6 * 60 * 60 * 1000); // 6 hours later
  const updated = LiquidityDecayEngine.updateAssetLiquidity(ticker, future);
  
  assertNotNull(updated);
  assertApproxEqual(updated.timeDecay, 0.5, 0.01);
});

test('LD-029', 'Record trade resets decay timer', () => {
  LiquidityDecayEngine.resetEngine();
  const ticker = 'EQc:MRVL';
  LiquidityDecayEngine.initializeAssetLiquidity(ticker);
  
  const liquidity = LiquidityDecayEngine.recordTrade(ticker);
  assertNotNull(liquidity);
  assertApproxEqual(liquidity.timeDecay, 1.0, 0.01);
});

test('LD-030', 'Apply news attention boosts liquidity', () => {
  LiquidityDecayEngine.resetEngine();
  const ticker = 'EQc:MRVL';
  LiquidityDecayEngine.initializeAssetLiquidity(ticker);
  
  LiquidityDecayEngine.applyNewsAttention(ticker, 0.3);
  const liquidity = LiquidityDecayEngine.getAssetLiquidity(ticker);
  
  assertNotNull(liquidity);
  assertTrue(liquidity.attentionFactor > 1.0, 'Attention should boost liquidity');
});

test('LD-031', 'Global stress state affects all assets', () => {
  LiquidityDecayEngine.resetEngine();
  LiquidityDecayEngine.initializeAssetLiquidity('EQc:MRVL');
  LiquidityDecayEngine.initializeAssetLiquidity('BDt:TREAS');
  
  LiquidityDecayEngine.setGlobalStressState('LIQUIDITY_STRESS');
  
  const eq = LiquidityDecayEngine.getAssetLiquidity('EQc:MRVL');
  const bd = LiquidityDecayEngine.getAssetLiquidity('BDt:TREAS');
  
  assertNotNull(eq);
  assertNotNull(bd);
  assertEqual(eq.stressDecay, 0.60);
  assertEqual(bd.stressDecay, 0.60);
});

test('LD-032', 'Market close sets state to CLOSED', () => {
  LiquidityDecayEngine.resetEngine();
  const ticker = 'EQc:MRVL';
  LiquidityDecayEngine.initializeAssetLiquidity(ticker);
  
  LiquidityDecayEngine.setMarketOpen(ticker, false);
  const liquidity = LiquidityDecayEngine.getAssetLiquidity(ticker);
  
  assertNotNull(liquidity);
  assertEqual(liquidity.state, 'CLOSED');
});

test('LD-033', 'Market open resets liquidity', () => {
  LiquidityDecayEngine.resetEngine();
  const ticker = 'EQc:MRVL';
  LiquidityDecayEngine.initializeAssetLiquidity(ticker);
  LiquidityDecayEngine.setMarketOpen(ticker, false);
  LiquidityDecayEngine.setMarketOpen(ticker, true);
  
  const liquidity = LiquidityDecayEngine.getAssetLiquidity(ticker);
  assertNotNull(liquidity);
  assertEqual(liquidity.state, 'LIVE');
});

test('LD-034', 'Get assets by state filters correctly', () => {
  LiquidityDecayEngine.resetEngine();
  LiquidityDecayEngine.initializeAssetLiquidity('EQc:MRVL');
  LiquidityDecayEngine.initializeAssetLiquidity('EQc:DC');
  
  const liveAssets = LiquidityDecayEngine.getAssetsByState('LIVE');
  assertEqual(liveAssets.length, 2);
});

test('LD-035', 'Cleanup removes expired attentions', () => {
  LiquidityDecayEngine.resetEngine();
  const ticker = 'EQc:MRVL';
  LiquidityDecayEngine.initializeAssetLiquidity(ticker);
  
  const now = new Date();
  LiquidityDecayEngine.applyNewsAttention(ticker, 0.5, 1); // 1 minute duration
  
  const future = new Date(now.getTime() + 2 * 60 * 1000); // 2 minutes later
  const cleaned = LiquidityDecayEngine.cleanupExpiredAttention(future);
  
  assertTrue(cleaned > 0, 'Should clean up expired attentions');
});

test('LD-036', 'Stats return correct counts', () => {
  LiquidityDecayEngine.resetEngine();
  LiquidityDecayEngine.setGlobalStressState('NORMAL');
  LiquidityDecayEngine.initializeAssetLiquidity('EQc:MRVL');
  LiquidityDecayEngine.initializeAssetLiquidity('OPc:MRVL.J25.150');
  
  const stats = LiquidityDecayEngine.getLiquidityStats();
  assertEqual(stats.total, 2);
  assertEqual(stats.byState.LIVE, 2);
  assertEqual(stats.stressState, 'NORMAL');
});

test('LD-037', 'Decay all assets updates everything', () => {
  LiquidityDecayEngine.resetEngine();
  LiquidityDecayEngine.initializeAssetLiquidity('EQc:MRVL');
  LiquidityDecayEngine.initializeAssetLiquidity('EQc:DC');
  
  const updated = LiquidityDecayEngine.decayAllAssets();
  assertEqual(updated, 2);
});

test('LD-038', 'Remove asset cleans up completely', () => {
  LiquidityDecayEngine.resetEngine();
  const ticker = 'EQc:MRVL';
  LiquidityDecayEngine.initializeAssetLiquidity(ticker);
  LiquidityDecayEngine.applyNewsAttention(ticker, 0.5);
  
  const removed = LiquidityDecayEngine.removeAsset(ticker);
  assertTrue(removed);
  
  const tickers = LiquidityDecayEngine.getRegisteredTickers();
  assertEqual(tickers.length, 0);
});

test('LD-039', 'Graded equity ticker works with decay', () => {
  LiquidityDecayEngine.resetEngine();
  const ticker = 'EQg:AF15.G98';
  const liquidity = LiquidityDecayEngine.initializeAssetLiquidity(ticker);
  
  assertNotNull(liquidity);
  assertEqual(liquidity.assetClass, AssetClass.EQ);
  assertEqual(liquidity.state, 'LIVE');
});

test('LD-040', 'Narrative asset has correct half-life', () => {
  LiquidityDecayEngine.resetEngine();
  const ticker = 'NC:SPDRM';
  LiquidityDecayEngine.initializeAssetLiquidity(ticker);
  
  const future = new Date(Date.now() + 10 * 60 * 60 * 1000); // 10 hours (half-life for NC)
  const liquidity = LiquidityDecayEngine.updateAssetLiquidity(ticker, future);
  
  assertNotNull(liquidity);
  assertApproxEqual(liquidity.timeDecay, 0.5, 0.01);
});

export function runLiquidityDecayTests(): { passed: number; failed: number; results: TestResult[] } {
  LiquidityDecayEngine.resetEngine();
  
  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  
  console.log(`\n=== LIQUIDITY DECAY ENGINE TESTS ===`);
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
  runLiquidityDecayTests();
}
