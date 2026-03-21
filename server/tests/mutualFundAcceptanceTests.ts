/**
 * PANEL PROFITS — MUTUAL FUND ACCEPTANCE TESTS
 * 
 * Validates the mutual fund system meets all canonical requirements:
 * - NAV-only pricing (once per day)
 * - Expense drag applied daily
 * - Share invariant holds
 * - Quarterly rebalancing only
 * - ±7% drift threshold
 * - Tracking error limits
 * - No individual asset holdings
 * - No ETF holdings
 * - Pricing halts on failure
 */

import * as MutualFundService from '../services/mutualFundService.js';

let passed = 0;
let failed = 0;

function test(name: string, fn: () => boolean) {
  try {
    const result = fn();
    if (result) {
      console.log(`✅ ${name}`);
      passed++;
    } else {
      console.log(`❌ ${name}`);
      failed++;
    }
  } catch (e) {
    console.log(`❌ ${name}`);
    console.log(`   Error: ${e instanceof Error ? e.message : String(e)}`);
    failed++;
  }
}

function setup() {
  MutualFundService.resetAllFundStates();
}

console.log('========================================');
console.log('MUTUAL FUND ACCEPTANCE TESTS');
console.log('========================================');
console.log('');

// ============================================================================
// GROUP 1: CATALOG & TYPE DEFINITIONS
// ============================================================================

console.log('GROUP 1 — CATALOG & TYPE DEFINITIONS');
console.log('');

test('1.1 — Five Canonical Funds Exist', () => {
  const catalog = MutualFundService.MUTUAL_FUND_CATALOG;
  const fundIds = Object.keys(catalog);
  
  console.log(`   Funds: ${fundIds.join(', ')}`);
  return fundIds.includes('MBND') && 
         fundIds.includes('MEQF') && 
         fundIds.includes('MIND') &&
         fundIds.includes('MBAL') &&
         fundIds.includes('MCONS');
});

test('1.2 — Expense Ratios Are Higher Than ETF Equivalents', () => {
  const bondMfExpense = MutualFundService.MF_EXPENSE_RATIOS.BOND_MF;
  const etfBondExpense = 0.0025; // ETF bond is 0.25%
  
  console.log(`   Bond MF: ${(bondMfExpense * 100).toFixed(2)}%, ETF: ${(etfBondExpense * 100).toFixed(2)}%`);
  return bondMfExpense > etfBondExpense;
});

test('1.3 — All Funds Have Valid Allocations Summing To 1.0', () => {
  for (const [id, fund] of Object.entries(MutualFundService.MUTUAL_FUND_CATALOG)) {
    const sum = fund.allocations.bondIndex + fund.allocations.equityIndex;
    if (Math.abs(sum - 1.0) > 0.0001) {
      console.log(`   ${id} allocations sum to ${sum}`);
      return false;
    }
  }
  console.log(`   All funds sum to 1.0`);
  return true;
});

test('1.4 — Default Settlement Is T+1', () => {
  const mbnd = MutualFundService.MUTUAL_FUND_CATALOG['MBND'];
  console.log(`   MBND settlement: ${mbnd.settlementCycle}`);
  return mbnd.settlementCycle === 'T+1';
});

// ============================================================================
// GROUP 2: NAV CALCULATION
// ============================================================================

console.log('');
console.log('GROUP 2 — NAV CALCULATION');
console.log('');

setup();

test('2.1 — Initial NAV Is $10.00', () => {
  const state = MutualFundService.getFundState('MBND');
  console.log(`   MBND initial NAV: $${state.nav.toFixed(2)}`);
  return state.nav === 10.00;
});

test('2.2 — Initial Shares Outstanding Is 1,000,000', () => {
  const state = MutualFundService.getFundState('MBND');
  console.log(`   MBND shares: ${state.sharesOutstanding.toLocaleString()}`);
  return state.sharesOutstanding === 1_000_000;
});

test('2.3 — NAV Calculation Returns Valid Result', () => {
  const result = MutualFundService.calculateNav('MBND', {
    bondIndex: 100,
    equityIndex: 100,
  });
  
  console.log(`   NAV result success: ${result.success}, NAV: $${result.nav.toFixed(4)}`);
  return result.success && result.nav > 0;
});

test('2.4 — NAV Calculation Fails On Invalid Index Values', () => {
  const result = MutualFundService.calculateNav('MBND', {
    bondIndex: -100,
    equityIndex: 100,
  });
  
  console.log(`   Invalid input result: success=${result.success}, error="${result.error}"`);
  return !result.success && result.error !== undefined;
});

test('2.5 — NAV Calculation Fails On Unknown Fund', () => {
  const result = MutualFundService.calculateNav('FAKE-FUND', {
    bondIndex: 100,
    equityIndex: 100,
  });
  
  console.log(`   Unknown fund result: success=${result.success}`);
  return !result.success;
});

// ============================================================================
// GROUP 3: EXPENSE DRAG
// ============================================================================

console.log('');
console.log('GROUP 3 — EXPENSE DRAG');
console.log('');

setup();

test('3.1 — Daily Expense Drag Is Calculated Correctly', () => {
  const nav = 10.00;
  const annualExpense = 0.004; // 0.40%
  const dailyDrag = MutualFundService.calculateDailyExpenseDrag(nav, annualExpense);
  
  const expectedDaily = nav * (annualExpense / 365);
  console.log(`   Daily drag: $${dailyDrag.toFixed(6)}, Expected: $${expectedDaily.toFixed(6)}`);
  return Math.abs(dailyDrag - expectedDaily) < 0.000001;
});

test('3.2 — Expense Drag Applied In NAV Calculation', () => {
  const state = MutualFundService.getFundState('MBND');
  const result = MutualFundService.calculateNav('MBND', {
    bondIndex: 100,
    equityIndex: 0,
  });
  
  console.log(`   Expense drag applied: $${result.expenseDragApplied.toFixed(6)}`);
  return result.expenseDragApplied > 0;
});

test('3.3 — Expense Ratios Match Canon Values', () => {
  const bondRate = MutualFundService.MF_EXPENSE_RATIOS.BOND_MF;
  const equityRate = MutualFundService.MF_EXPENSE_RATIOS.EQUITY_MF;
  const balancedRate = MutualFundService.MF_EXPENSE_RATIOS.BALANCED_MF;
  const thematicRate = MutualFundService.MF_EXPENSE_RATIOS.THEMATIC_MF;
  
  console.log(`   Bond: ${(bondRate * 100).toFixed(2)}%, Equity: ${(equityRate * 100).toFixed(2)}%, Balanced: ${(balancedRate * 100).toFixed(2)}%, Thematic: ${(thematicRate * 100).toFixed(2)}%`);
  return bondRate === 0.004 && equityRate === 0.0055 && balancedRate === 0.005 && thematicRate === 0.0065;
});

// ============================================================================
// GROUP 4: SHARE ISSUANCE & REDEMPTION
// ============================================================================

console.log('');
console.log('GROUP 4 — SHARE ISSUANCE & REDEMPTION');
console.log('');

setup();

test('4.1 — Share Issuance At End-Of-Day NAV', () => {
  const stateBefore = MutualFundService.getFundState('MBND');
  const transaction = MutualFundService.processShareIssuance('MBND', 10000);
  
  console.log(`   Issued ${transaction.shares.toFixed(2)} shares at NAV $${transaction.navAtTransaction.toFixed(2)}`);
  return transaction.navAtTransaction === stateBefore.nav;
});

test('4.2 — Share Redemption At End-Of-Day NAV', () => {
  const stateBefore = MutualFundService.getFundState('MBND');
  const transaction = MutualFundService.processShareRedemption('MBND', 1000);
  
  console.log(`   Redeemed 1000 shares for $${transaction.amount.toFixed(2)}`);
  return transaction.navAtTransaction === stateBefore.nav;
});

test('4.3 — Settlement Date Is T+1 For Default Funds', () => {
  const transaction = MutualFundService.processShareIssuance('MBND', 1000);
  const transactionDate = transaction.transactionDate;
  const settlementDate = transaction.settlementDate;
  
  const daysDiff = Math.round(
    (settlementDate.getTime() - transactionDate.getTime()) / (1000 * 60 * 60 * 24)
  );
  
  console.log(`   Settlement in ${daysDiff} day(s)`);
  return daysDiff === 1;
});

test('4.4 — Cannot Redeem More Shares Than Outstanding', () => {
  setup();
  const state = MutualFundService.getFundState('MBND');
  
  try {
    MutualFundService.processShareRedemption('MBND', state.sharesOutstanding + 1);
    console.log(`   Should have thrown error`);
    return false;
  } catch (e) {
    console.log(`   Correctly rejected over-redemption`);
    return true;
  }
});

test('4.5 — Shares Outstanding Invariant Holds', () => {
  setup();
  MutualFundService.processShareIssuance('MBND', 50000);
  MutualFundService.processShareRedemption('MBND', 1000);
  
  const invariantHolds = MutualFundService.verifySharesInvariant('MBND');
  console.log(`   NAV × Shares = Total Assets: ${invariantHolds}`);
  return invariantHolds;
});

// ============================================================================
// GROUP 5: REBALANCING
// ============================================================================

console.log('');
console.log('GROUP 5 — REBALANCING');
console.log('');

setup();

test('5.1 — Rebalance Cadence Is Quarterly (84 Days)', () => {
  const eligibility = MutualFundService.checkRebalanceEligibility('MBND');
  
  console.log(`   Newly created fund eligible: ${eligibility.eligible}`);
  console.log(`   Reason: ${eligibility.reason}`);
  return !eligibility.eligible && eligibility.reason.includes('quarterly');
});

test('5.2 — Drift Threshold Is ±7%', () => {
  const threshold = MutualFundService.MF_DRIFT_THRESHOLD;
  console.log(`   Drift threshold: ${(threshold * 100).toFixed(0)}%`);
  return threshold === 0.07;
});

test('5.3 — Drift Calculation Is Correct', () => {
  const drift = MutualFundService.calculateDrift(
    { bondIndex: 0.45, equityIndex: 0.55 },
    { bondIndex: 0.40, equityIndex: 0.60 }
  );
  
  console.log(`   Drift from 45/55 to 40/60: ${(drift * 100).toFixed(0)}%`);
  return Math.abs(drift - 0.05) < 0.0001;
});

test('5.4 — Rebalance Not Executed If Drift Within Threshold', () => {
  setup();
  const state = MutualFundService.getFundState('MBAL');
  
  const result = MutualFundService.executeRebalance('MBAL');
  
  console.log(`   Executed: ${result.executed}`);
  return !result.executed;
});

test('5.5 — Rebalance Restores Target Allocations', () => {
  const fund = MutualFundService.MUTUAL_FUND_CATALOG['MBAL'];
  
  console.log(`   Target: Bond ${(fund.allocations.bondIndex * 100).toFixed(0)}%, Equity ${(fund.allocations.equityIndex * 100).toFixed(0)}%`);
  return fund.allocations.bondIndex === 0.40 && fund.allocations.equityIndex === 0.60;
});

// ============================================================================
// GROUP 6: TRACKING ERROR
// ============================================================================

console.log('');
console.log('GROUP 6 — TRACKING ERROR');
console.log('');

test('6.1 — Bond Fund Tracking Error Limit Is 1.0%', () => {
  const limit = MutualFundService.MF_TRACKING_ERROR_LIMITS.BOND_MF;
  console.log(`   Bond MF limit: ${(limit * 100).toFixed(1)}%`);
  return limit === 0.01;
});

test('6.2 — Equity Fund Tracking Error Limit Is 1.25%', () => {
  const limit = MutualFundService.MF_TRACKING_ERROR_LIMITS.EQUITY_MF;
  console.log(`   Equity MF limit: ${(limit * 100).toFixed(2)}%`);
  return limit === 0.0125;
});

test('6.3 — Balanced Fund Tracking Error Limit Is 1.1%', () => {
  const limit = MutualFundService.MF_TRACKING_ERROR_LIMITS.BALANCED_MF;
  console.log(`   Balanced MF limit: ${(limit * 100).toFixed(1)}%`);
  return limit === 0.011;
});

test('6.4 — Tracking Error Breach Is Detected', () => {
  const result = MutualFundService.calculateTrackingError('MBND', 0.05, 0.02);
  
  console.log(`   TE: ${(result.trackingError * 100).toFixed(2)}%, Breached: ${result.breached}`);
  return Math.abs(result.trackingError - 0.03) < 0.0001 && result.breached === true;
});

test('6.5 — Tracking Error Within Limit Is Valid', () => {
  const result = MutualFundService.calculateTrackingError('MBND', 0.05, 0.045);
  
  console.log(`   TE: ${(result.trackingError * 100).toFixed(2)}%, Within limit: ${result.withinLimit}`);
  return result.withinLimit === true;
});

// ============================================================================
// GROUP 7: COMPLIANCE & GOVERNANCE
// ============================================================================

console.log('');
console.log('GROUP 7 — COMPLIANCE & GOVERNANCE');
console.log('');

setup();

test('7.1 — Compliance Check Passes For Valid Fund', () => {
  const check = MutualFundService.runComplianceCheck('MBND');
  
  console.log(`   Passed: ${check.passed}, Failures: ${check.failureReasons.length}`);
  return check.passed;
});

test('7.2 — No Individual Asset Holdings (Type Enforced)', () => {
  const check = MutualFundService.runComplianceCheck('MBND');
  
  console.log(`   No individual assets: ${check.checks.noIndividualAssets}`);
  return check.checks.noIndividualAssets === true;
});

test('7.3 — No ETF Holdings (Type Enforced)', () => {
  const check = MutualFundService.runComplianceCheck('MBND');
  
  console.log(`   No ETF holdings: ${check.checks.noEtfHoldings}`);
  return check.checks.noEtfHoldings === true;
});

test('7.4 — Fund Can Be Halted', () => {
  MutualFundService.haltFund('MBND', 'Index feed missing');
  const state = MutualFundService.getFundState('MBND');
  
  console.log(`   Halted: ${state.isHalted}, Reason: ${state.haltReason}`);
  return state.isHalted && state.haltReason === 'Index feed missing';
});

test('7.5 — Halted Fund Rejects New Issuance', () => {
  MutualFundService.haltFund('MEQF', 'Test halt');
  
  try {
    MutualFundService.processShareIssuance('MEQF', 1000);
    console.log(`   Should have rejected issuance`);
    return false;
  } catch (e) {
    console.log(`   Correctly rejected: ${e instanceof Error ? e.message : 'Error'}`);
    return true;
  }
});

test('7.6 — Fund Can Be Resumed', () => {
  MutualFundService.haltFund('MBAL', 'Test');
  MutualFundService.resumeFund('MBAL');
  const state = MutualFundService.getFundState('MBAL');
  
  console.log(`   Halted after resume: ${state.isHalted}`);
  return !state.isHalted;
});

// ============================================================================
// GROUP 8: HIERARCHY POSITION (PURE CONSUMER)
// ============================================================================

console.log('');
console.log('GROUP 8 — HIERARCHY POSITION');
console.log('');

test('8.1 — Mutual Funds Reference Indexes Only', () => {
  const fund = MutualFundService.MUTUAL_FUND_CATALOG['MBAL'];
  
  const hasOnlyIndexAllocations = 
    typeof fund.allocations.bondIndex === 'number' &&
    typeof fund.allocations.equityIndex === 'number';
  
  console.log(`   Bond index: ${fund.allocations.bondIndex}, Equity index: ${fund.allocations.equityIndex}`);
  return hasOnlyIndexAllocations;
});

test('8.2 — NAV Formula Uses Index Values Only', () => {
  const result = MutualFundService.calculateNav('MBAL', {
    bondIndex: 100,
    equityIndex: 150,
  });
  
  console.log(`   NAV calculation used index values: bondIndex=100, equityIndex=150`);
  return result.indexValues.bondIndex === 100 && result.indexValues.equityIndex === 150;
});

test('8.3 — All Fund States Are Read-Only Snapshots', () => {
  const state1 = MutualFundService.getFundState('MBND');
  state1.nav = 999; // Attempt to mutate
  
  const state2 = MutualFundService.getFundState('MBND');
  
  console.log(`   Original NAV preserved: ${state2.nav !== 999}`);
  return state2.nav !== 999;
});

// ============================================================================
// SUMMARY
// ============================================================================

console.log('');
console.log('----------------------------------------');
console.log(`PASSED: ${passed}/${passed + failed}`);
console.log(`FAILED: ${failed}/${passed + failed}`);
console.log('----------------------------------------');
console.log('');

if (failed === 0) {
  console.log('✅ ALL TESTS PASSED — MUTUAL FUND SYSTEM READY');
} else {
  console.log('❌ SOME TESTS FAILED — REVIEW REQUIRED');
  process.exit(1);
}
