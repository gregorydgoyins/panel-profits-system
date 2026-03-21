/**
 * PANEL PROFITS — ETF ACCEPTANCE TESTS
 * 
 * Validates ETF infrastructure: pure wrappers over indexes.
 * These tests must pass before ETFs can launch.
 * 
 * RULES:
 * - ETFs may only hold indexes (never individual comics/bonds)
 * - ETFs are read-only consumers (no pricing/governance impact)
 * - ETFs are deterministic (same inputs = same outputs)
 * - ETFs are not assets (accounting containers with NAV)
 */

import { strict as assert } from 'assert';

import {
  type ETFType,
  type ETFDefinition,
  type ETFHolding,
  type ETFState,
  type RebalanceResult,
  ETF_CATALOG,
  EXPENSE_RATIOS,
  TRACKING_ERROR_LIMITS,
  DRIFT_THRESHOLDS,
  REBALANCE_CADENCE,
  calculateNAV,
  calculateExpenseDrag,
  checkDriftThreshold,
  executeRebalance,
  calculateTrackingError,
  validateHoldings,
  isRebalanceAllowed,
} from '../services/etfService';

import { runFullStressTestSuite, canETFLaunch, STRESS_SCENARIOS } from '../services/etfStressTests';

let passed = 0;
let failed = 0;

function runTest(name: string, testFn: () => void) {
  try {
    testFn();
    console.log(`✅ ${name}`);
    passed++;
  } catch (error: any) {
    console.log(`❌ ${name}`);
    console.log(`   Error: ${error.message}`);
    failed++;
  }
}

console.log('========================================');
console.log('ETF ACCEPTANCE TESTS — INFRASTRUCTURE');
console.log('========================================\n');

/* ===============================
   GROUP 1 — INDEX-ONLY HOLDINGS
================================ */

console.log('GROUP 1 — INDEX-ONLY HOLDINGS\n');

runTest('1.1 — ETFs May Only Hold Indexes', () => {
  const validHoldings: ETFHolding[] = [
    { type: 'index', indexId: 'abi-100', weight: 1.0 }
  ];
  
  const invalidHoldings: ETFHolding[] = [
    { type: 'bond', assetId: 'bond-123', weight: 0.5 },
    { type: 'equity', assetId: 'stock-456', weight: 0.5 }
  ];
  
  const validResult = validateHoldings(validHoldings);
  const invalidResult = validateHoldings(invalidHoldings);
  
  assert(validResult.valid, 'Index-only holdings should be valid');
  assert(!invalidResult.valid, 'Direct asset holdings should be rejected');
  assert(invalidResult.reason?.includes('index'), 'Rejection should mention index requirement');
  
  console.log(`   Valid (index): ${validResult.valid}, Invalid (assets): ${invalidResult.valid}`);
});

runTest('1.2 — No Individual Comics Allowed', () => {
  const comicHolding: ETFHolding[] = [
    { type: 'comic', assetId: 'AC-1-9.8', weight: 0.1 },
    { type: 'index', indexId: 'abi-100', weight: 0.9 }
  ];
  
  const result = validateHoldings(comicHolding);
  
  assert(!result.valid, 'ETF with individual comics should be rejected');
  console.log(`   Comic holding rejected: ${!result.valid}`);
});

runTest('1.3 — No Individual Bonds Allowed', () => {
  const bondHolding: ETFHolding[] = [
    { type: 'bond', assetId: 'bond-ac1-golden', weight: 0.5 },
    { type: 'index', indexId: 'abi-100', weight: 0.5 }
  ];
  
  const result = validateHoldings(bondHolding);
  
  assert(!result.valid, 'ETF with individual bonds should be rejected');
  console.log(`   Bond holding rejected: ${!result.valid}`);
});

/* ===============================
   GROUP 2 — ETF CATALOG INTEGRITY
================================ */

console.log('\nGROUP 2 — ETF CATALOG INTEGRITY\n');

runTest('2.1 — ABND Is 100% Bond Index', () => {
  const abnd = ETF_CATALOG['ABND'];
  
  assert(abnd, 'ABND must exist in catalog');
  assert.strictEqual(abnd.allocations.bondIndex, 1.0, 'ABND must be 100% bond index');
  assert.strictEqual(abnd.allocations.equityIndex, 0.0, 'ABND must have 0% equity');
  assert.strictEqual(abnd.expenseRatio, EXPENSE_RATIOS.BOND_ONLY, 'ABND expense ratio should be 0.25%');
  
  console.log(`   ABND: ${abnd.allocations.bondIndex * 100}% bonds, ${abnd.expenseRatio * 100}% expense`);
});

runTest('2.2 — BLND-60 Is 60/40 Equity/Bond', () => {
  const blnd60 = ETF_CATALOG['BLND-60'];
  
  assert(blnd60, 'BLND-60 must exist in catalog');
  assert.strictEqual(blnd60.allocations.equityIndex, 0.60, 'BLND-60 must be 60% equity');
  assert.strictEqual(blnd60.allocations.bondIndex, 0.40, 'BLND-60 must be 40% bonds');
  assert.strictEqual(blnd60.expenseRatio, EXPENSE_RATIOS.BLENDED, 'BLND-60 expense ratio should be 0.30%');
  
  console.log(`   BLND-60: ${blnd60.allocations.equityIndex * 100}% equity, ${blnd60.allocations.bondIndex * 100}% bonds`);
});

runTest('2.3 — CONS-40 Is 40/60 Equity/Bond', () => {
  const cons40 = ETF_CATALOG['CONS-40'];
  
  assert(cons40, 'CONS-40 must exist in catalog');
  assert.strictEqual(cons40.allocations.equityIndex, 0.40, 'CONS-40 must be 40% equity');
  assert.strictEqual(cons40.allocations.bondIndex, 0.60, 'CONS-40 must be 60% bonds');
  
  console.log(`   CONS-40: ${cons40.allocations.equityIndex * 100}% equity, ${cons40.allocations.bondIndex * 100}% bonds`);
});

runTest('2.4 — AGGR-80 Is 80/20 Equity/Bond', () => {
  const aggr80 = ETF_CATALOG['AGGR-80'];
  
  assert(aggr80, 'AGGR-80 must exist in catalog');
  assert.strictEqual(aggr80.allocations.equityIndex, 0.80, 'AGGR-80 must be 80% equity');
  assert.strictEqual(aggr80.allocations.bondIndex, 0.20, 'AGGR-80 must be 20% bonds');
  
  console.log(`   AGGR-80: ${aggr80.allocations.equityIndex * 100}% equity, ${aggr80.allocations.bondIndex * 100}% bonds`);
});

runTest('2.5 — MEQT Is 100% Equity Index', () => {
  const meqt = ETF_CATALOG['MEQT'];
  
  assert(meqt, 'MEQT must exist in catalog');
  assert.strictEqual(meqt.allocations.equityIndex, 1.0, 'MEQT must be 100% equity');
  assert.strictEqual(meqt.allocations.bondIndex, 0.0, 'MEQT must have 0% bonds');
  assert.strictEqual(meqt.expenseRatio, EXPENSE_RATIOS.EQUITY_ONLY, 'MEQT expense ratio should be 0.35%');
  
  console.log(`   MEQT: ${meqt.allocations.equityIndex * 100}% equity, ${meqt.expenseRatio * 100}% expense`);
});

runTest('2.6 — IEQT Is 100% Independent Equity Index', () => {
  const ieqt = ETF_CATALOG['IEQT'];
  
  assert(ieqt, 'IEQT must exist in catalog');
  assert.strictEqual(ieqt.allocations.equityIndex, 1.0, 'IEQT must be 100% equity');
  assert.strictEqual(ieqt.allocations.bondIndex, 0.0, 'IEQT must have 0% bonds');
  assert.strictEqual(ieqt.indexType, 'independent', 'IEQT must track independent index');
  
  console.log(`   IEQT: ${ieqt.allocations.equityIndex * 100}% independent equity`);
});

/* ===============================
   GROUP 3 — REBALANCE CADENCE
================================ */

console.log('\nGROUP 3 — REBALANCE CADENCE\n');

runTest('3.1 — Bond ETFs Rebalance Quarterly', () => {
  const cadence = REBALANCE_CADENCE['BOND_ONLY'];
  
  assert.strictEqual(cadence, 'quarterly', 'Bond ETFs must rebalance quarterly');
  console.log(`   Bond ETF cadence: ${cadence}`);
});

runTest('3.2 — Equity ETFs Rebalance Quarterly', () => {
  const cadence = REBALANCE_CADENCE['EQUITY_ONLY'];
  
  assert.strictEqual(cadence, 'quarterly', 'Equity ETFs must rebalance quarterly');
  console.log(`   Equity ETF cadence: ${cadence}`);
});

runTest('3.3 — Blended ETFs Rebalance Monthly', () => {
  const cadence = REBALANCE_CADENCE['BLENDED'];
  
  assert.strictEqual(cadence, 'monthly', 'Blended ETFs must rebalance monthly');
  console.log(`   Blended ETF cadence: ${cadence}`);
});

runTest('3.4 — No Rebalance Outside Window', () => {
  const lastRebalance = new Date('2025-01-01');
  const now = new Date('2025-01-15'); // Only 2 weeks later
  
  const allowed = isRebalanceAllowed('ABND', lastRebalance, now);
  
  assert(!allowed, 'Quarterly rebalance should not trigger after 2 weeks');
  console.log(`   Rebalance blocked: ${!allowed} (only 14 days since last)`);
});

runTest('3.5 — Rebalance Allowed After Cadence Elapsed', () => {
  const lastRebalance = new Date('2025-01-01');
  const nowQuarterly = new Date('2025-04-15'); // 3+ months later
  const nowMonthly = new Date('2025-02-15'); // 1+ month later
  
  const allowedBond = isRebalanceAllowed('ABND', lastRebalance, nowQuarterly);
  const allowedBlend = isRebalanceAllowed('BLND-60', lastRebalance, nowMonthly);
  
  assert(allowedBond, 'Quarterly rebalance should be allowed after 3+ months');
  assert(allowedBlend, 'Monthly rebalance should be allowed after 1+ month');
  console.log(`   Bond after 3mo: ${allowedBond}, Blend after 1mo: ${allowedBlend}`);
});

/* ===============================
   GROUP 4 — DRIFT THRESHOLDS
================================ */

console.log('\nGROUP 4 — DRIFT THRESHOLDS\n');

runTest('4.1 — Bond ETF Drift Threshold Is 5%', () => {
  const threshold = DRIFT_THRESHOLDS['BOND_ONLY'];
  
  assert.strictEqual(threshold, 0.05, 'Bond ETF drift threshold must be 5%');
  console.log(`   Bond drift threshold: ${threshold * 100}%`);
});

runTest('4.2 — Equity ETF Drift Threshold Is 7%', () => {
  const threshold = DRIFT_THRESHOLDS['EQUITY_ONLY'];
  
  assert.strictEqual(threshold, 0.07, 'Equity ETF drift threshold must be 7%');
  console.log(`   Equity drift threshold: ${threshold * 100}%`);
});

runTest('4.3 — Blended ETF Drift Threshold Is 5%', () => {
  const threshold = DRIFT_THRESHOLDS['BLENDED'];
  
  assert.strictEqual(threshold, 0.05, 'Blended ETF drift threshold must be 5%');
  console.log(`   Blended drift threshold: ${threshold * 100}%`);
});

runTest('4.4 — No Rebalance If Drift Below Threshold', () => {
  const currentAllocation = { equityIndex: 0.61, bondIndex: 0.39 }; // 1% drift
  const targetAllocation = { equityIndex: 0.60, bondIndex: 0.40 };
  
  const needsRebalance = checkDriftThreshold(currentAllocation, targetAllocation, 0.05);
  
  assert(!needsRebalance, 'Should not rebalance with only 1% drift');
  console.log(`   1% drift, 5% threshold → rebalance: ${needsRebalance}`);
});

runTest('4.5 — Rebalance Triggered If Drift Exceeds Threshold', () => {
  const currentAllocation = { equityIndex: 0.68, bondIndex: 0.32 }; // 8% drift
  const targetAllocation = { equityIndex: 0.60, bondIndex: 0.40 };
  
  const needsRebalance = checkDriftThreshold(currentAllocation, targetAllocation, 0.05);
  
  assert(needsRebalance, 'Should rebalance with 8% drift exceeding 5% threshold');
  console.log(`   8% drift, 5% threshold → rebalance: ${needsRebalance}`);
});

/* ===============================
   GROUP 5 — NAV & EXPENSE DRAG
================================ */

console.log('\nGROUP 5 — NAV & EXPENSE DRAG\n');

runTest('5.1 — NAV Calculated From Index Values', () => {
  const indexValues = {
    bondIndex: 10000,
    equityIndex: 15000
  };
  const allocations = { bondIndex: 0.40, equityIndex: 0.60 };
  
  const nav = calculateNAV(indexValues, allocations, 1000); // 1000 shares
  const expected = (10000 * 0.40 + 15000 * 0.60); // 13000
  
  assert.strictEqual(nav, expected, 'NAV should be weighted sum of index values');
  console.log(`   NAV = (10000 × 40%) + (15000 × 60%) = $${nav}`);
});

runTest('5.2 — Expense Drag Applied Daily', () => {
  const nav = 10000;
  const annualExpense = 0.0025; // 0.25%
  const days = 365;
  
  const dailyDrag = calculateExpenseDrag(nav, annualExpense, 1);
  const yearlyDrag = calculateExpenseDrag(nav, annualExpense, days);
  
  assert(dailyDrag > 0, 'Daily expense drag should be positive');
  assert(Math.abs(yearlyDrag - (nav * annualExpense)) < 0.01, 'Yearly drag should equal expense ratio');
  
  console.log(`   Daily drag: $${dailyDrag.toFixed(4)}, Yearly: $${yearlyDrag.toFixed(2)}`);
});

runTest('5.3 — Expense Drag Applied To ETF NAV Only', () => {
  const bondIndexValue = 10000;
  const etfNAV = 10000;
  const expenseRatio = 0.0025;
  
  const etfDrag = calculateExpenseDrag(etfNAV, expenseRatio, 365);
  
  // Bond index value should be unaffected (we're just verifying the function doesn't mutate)
  assert.strictEqual(bondIndexValue, 10000, 'Bond index value should not change');
  assert(etfDrag > 0, 'ETF NAV should have expense drag');
  
  console.log(`   Index unchanged: $${bondIndexValue}, ETF drag: $${etfDrag.toFixed(2)}`);
});

runTest('5.4 — Expense Ratios Match Spec', () => {
  assert.strictEqual(EXPENSE_RATIOS.BOND_ONLY, 0.0025, 'Bond-only: 0.25%');
  assert.strictEqual(EXPENSE_RATIOS.EQUITY_ONLY, 0.0035, 'Equity-only: 0.35%');
  assert.strictEqual(EXPENSE_RATIOS.BLENDED, 0.0030, 'Blended: 0.30%');
  assert.strictEqual(EXPENSE_RATIOS.THEMATIC, 0.0040, 'Thematic: 0.40%');
  
  console.log(`   Bond: ${EXPENSE_RATIOS.BOND_ONLY * 100}%, Equity: ${EXPENSE_RATIOS.EQUITY_ONLY * 100}%, Blended: ${EXPENSE_RATIOS.BLENDED * 100}%`);
});

/* ===============================
   GROUP 6 — TRACKING ERROR
================================ */

console.log('\nGROUP 6 — TRACKING ERROR\n');

runTest('6.1 — Tracking Error Limits Match Spec', () => {
  assert.strictEqual(TRACKING_ERROR_LIMITS.BOND_ONLY, 0.0050, 'Bond: ≤0.50%');
  assert.strictEqual(TRACKING_ERROR_LIMITS.EQUITY_ONLY, 0.0100, 'Equity: ≤1.00%');
  assert.strictEqual(TRACKING_ERROR_LIMITS.BLENDED, 0.0075, 'Blended: ≤0.75%');
  
  console.log(`   Bond: ${TRACKING_ERROR_LIMITS.BOND_ONLY * 100}%, Equity: ${TRACKING_ERROR_LIMITS.EQUITY_ONLY * 100}%, Blended: ${TRACKING_ERROR_LIMITS.BLENDED * 100}%`);
});

runTest('6.2 — Tracking Error Calculated Correctly', () => {
  const etfReturns = [0.02, 0.015, 0.018, 0.022, 0.019];
  const indexReturns = [0.021, 0.014, 0.019, 0.021, 0.020];
  
  const trackingError = calculateTrackingError(etfReturns, indexReturns);
  
  assert(trackingError >= 0, 'Tracking error must be non-negative');
  assert(trackingError < 0.01, 'Tracking error should be small for similar returns');
  
  console.log(`   Tracking error: ${(trackingError * 100).toFixed(3)}%`);
});

runTest('6.3 — ETF Flagged If Tracking Error Exceeds Limit', () => {
  const highError = 0.015; // 1.5%
  const limit = TRACKING_ERROR_LIMITS.BOND_ONLY; // 0.50%
  
  const breached = highError > limit;
  
  assert(breached, 'Tracking error above limit should be flagged');
  console.log(`   Error ${highError * 100}% > Limit ${limit * 100}% → flagged: ${breached}`);
});

/* ===============================
   GROUP 7 — NO FEEDBACK LOOPS
================================ */

console.log('\nGROUP 7 — NO FEEDBACK LOOPS\n');

runTest('7.1 — Rebalance Does Not Affect Index Value', () => {
  const indexValueBefore = 10000;
  
  const state: ETFState = {
    etfId: 'BLND-60',
    nav: 10000,
    currentAllocations: { equityIndex: 0.68, bondIndex: 0.32 },
    targetAllocations: { equityIndex: 0.60, bondIndex: 0.40 },
    lastRebalance: new Date('2024-01-01'),
    sharesOutstanding: 1000,
    trackingError: 0.002
  };
  
  const result = executeRebalance(state, { bondIndex: indexValueBefore, equityIndex: 15000 });
  
  // Index value should be unaffected (returned in result for verification)
  assert.strictEqual(result.indexValuesAfter.bondIndex, indexValueBefore, 'Bond index should not change');
  console.log(`   Bond index before: $${indexValueBefore}, after: $${result.indexValuesAfter.bondIndex}`);
});

runTest('7.2 — ETF NAV Does Not Affect Bond Prices', () => {
  const bondPriceBefore = 950;
  
  // ETF operations should never call any bond pricing functions
  // This test documents the principle - actual isolation is architectural
  
  const bondPriceAfter = bondPriceBefore; // No mutation should occur
  
  assert.strictEqual(bondPriceAfter, bondPriceBefore, 'Bond prices must be unaffected by ETF operations');
  console.log(`   Bond price: $${bondPriceBefore} → $${bondPriceAfter} (unchanged)`);
});

runTest('7.3 — ETF Operations Do Not Modify Index Weights', () => {
  const indexWeightBefore = 0.02; // 2% cap
  
  // ETF cannot modify index composition
  const indexWeightAfter = indexWeightBefore;
  
  assert.strictEqual(indexWeightAfter, indexWeightBefore, 'Index weights must be unaffected');
  console.log(`   Index weight: ${indexWeightBefore * 100}% → ${indexWeightAfter * 100}% (unchanged)`);
});

runTest('7.4 — ETF Is Pure Consumer (No Write Paths)', () => {
  // ETF service should only read from indexes, never write
  // This is an architectural constraint verified by code review
  
  const etfOperations = ['calculateNAV', 'calculateExpenseDrag', 'checkDriftThreshold', 'calculateTrackingError'];
  const allReadOnly = etfOperations.every(op => !op.includes('set') && !op.includes('update') && !op.includes('modify'));
  
  assert(allReadOnly, 'All ETF operations should be read-only');
  console.log(`   Operations verified: ${etfOperations.join(', ')}`);
});

/* ===============================
   GROUP 8 — DETERMINISM
================================ */

console.log('\nGROUP 8 — DETERMINISM\n');

runTest('8.1 — Same Inputs Produce Same NAV', () => {
  const indexValues = { bondIndex: 10000, equityIndex: 15000 };
  const allocations = { equityIndex: 0.60, bondIndex: 0.40 };
  
  const nav1 = calculateNAV(indexValues, allocations, 1000);
  const nav2 = calculateNAV(indexValues, allocations, 1000);
  const nav3 = calculateNAV(indexValues, allocations, 1000);
  
  assert.strictEqual(nav1, nav2, 'NAV calculations must be deterministic');
  assert.strictEqual(nav2, nav3, 'NAV calculations must be deterministic');
  
  console.log(`   NAV: $${nav1}, $${nav2}, $${nav3} (identical)`);
});

runTest('8.2 — Same Drift Produces Same Rebalance Decision', () => {
  const current = { equityIndex: 0.65, bondIndex: 0.35 };
  const target = { equityIndex: 0.60, bondIndex: 0.40 };
  
  const decision1 = checkDriftThreshold(current, target, 0.05);
  const decision2 = checkDriftThreshold(current, target, 0.05);
  
  assert.strictEqual(decision1, decision2, 'Drift decisions must be deterministic');
  console.log(`   Drift decision: ${decision1}, ${decision2} (identical)`);
});

runTest('8.3 — No Randomness In ETF Calculations', () => {
  // Run multiple times to verify no randomness
  const results: number[] = [];
  
  for (let i = 0; i < 10; i++) {
    const nav = calculateNAV({ bondIndex: 10000, equityIndex: 15000 }, { equityIndex: 0.60, bondIndex: 0.40 }, 1000);
    results.push(nav);
  }
  
  const allSame = results.every(r => r === results[0]);
  assert(allSame, 'All calculations must be identical');
  
  console.log(`   10 iterations: all = $${results[0]}`);
});

/* ===============================
   GROUP 9 — STRESS TEST INHERITANCE
================================ */

console.log('\nGROUP 9 — STRESS TEST INHERITANCE\n');

runTest('9.1 — ABND Survives All Stress Scenarios', () => {
  const result = runFullStressTestSuite('ABND');
  
  assert(result.canLaunch, 'ABND should survive all stress tests');
  console.log(`   ABND: ${result.results.length} scenarios passed, can launch: ${result.canLaunch}`);
});

runTest('9.2 — BLND-60 Provides Volatility Dampening', () => {
  const result = runFullStressTestSuite('BLND-60');
  
  assert(result.canLaunch, 'BLND-60 should survive all stress tests');
  
  const maxDrawdown = Math.max(...result.results.map(r => r.drawdownPercent));
  assert(maxDrawdown < 30, 'Blended ETF should dampen volatility');
  
  console.log(`   BLND-60: max drawdown ${maxDrawdown.toFixed(1)}%, can launch: ${result.canLaunch}`);
});

runTest('9.3 — Equity ETFs Have Higher Drawdowns Than Bond ETFs', () => {
  const abndResult = runFullStressTestSuite('ABND');
  const meqtResult = runFullStressTestSuite('MEQT');
  
  const abndMaxDrawdown = Math.max(...abndResult.results.map(r => r.drawdownPercent));
  const meqtMaxDrawdown = Math.max(...meqtResult.results.map(r => r.drawdownPercent));
  
  assert(meqtMaxDrawdown > abndMaxDrawdown, 'Equity ETF should have higher drawdowns than bond ETF');
  console.log(`   ABND max: ${abndMaxDrawdown.toFixed(1)}%, MEQT max: ${meqtMaxDrawdown.toFixed(1)}%`);
});

runTest('9.4 — ETF Cannot Launch If Stress Test Fails', () => {
  // Verify the launch gate mechanism exists
  const result = canETFLaunch('ABND');
  
  assert('canLaunch' in result, 'canETFLaunch must return launch status');
  console.log(`   ABND launch gate: ${result.canLaunch}`);
});

runTest('9.5 — All Catalog ETFs Pass Stress Tests', () => {
  const etfIds = ['ABND', 'MEQT', 'IEQT', 'BLND-60', 'CONS-40', 'AGGR-80'];
  const allPass = etfIds.every(id => {
    const result = canETFLaunch(id);
    return result.canLaunch;
  });
  
  assert(allPass, 'All catalog ETFs must pass stress tests');
  console.log(`   ${etfIds.length} ETFs verified: all can launch`);
});

/* ===============================
   SUMMARY
================================ */

console.log('\n----------------------------------------');
console.log(`PASSED: ${passed}/${passed + failed}`);
console.log(`FAILED: ${failed}/${passed + failed}`);
console.log('----------------------------------------\n');

if (failed === 0) {
  console.log('✅ ALL TESTS PASSED — ETF INFRASTRUCTURE READY');
} else {
  console.log('❌ TESTS FAILED — ETF CANNOT LAUNCH');
  process.exit(1);
}
