/**
 * PANEL PROFITS — INDEX FUND ACCEPTANCE TESTS
 * 
 * Validates the Index Fund system implementation.
 * 
 * Index funds are passive, NAV-only wrappers that track exactly one canonical index.
 * They rebalance ONLY when the underlying index rebalances (no independent cadence).
 * 
 * Expense Ratios (between ETF and MF):
 * - Bond: 0.30% (ETF 0.25%, MF 0.40%)
 * - Equity: 0.40% (ETF 0.35%, MF 0.55%)
 * - Blended: 0.35% (ETF 0.30%, MF 0.50%)
 * 
 * Tracking Error (between ETF and MF):
 * - Bond: ≤0.75% (ETF 0.50%, MF 1.0%)
 * - Equity: ≤1.00% (ETF 1.00%, MF 1.25%)
 * - Blended: ≤0.90% (ETF 0.75%, MF 1.1%)
 */

import {
  INDEX_FUND_CATALOG,
  IF_EXPENSE_RATIOS,
  IF_TRACKING_ERROR_LIMITS,
  IF_INITIAL_NAV,
  IF_INITIAL_AUM,
  IF_INITIAL_SHARES,
  initializeFundState,
  getFundState,
  getAllFundStates,
  calculateNAV,
  issueShares,
  redeemShares,
  checkIndexTriggeredRebalance,
  attemptIndependentRebalance,
  checkTrackingErrorLimit,
  runComplianceCheck,
  haltFund,
  resumeFund,
  getReadOnlySnapshot,
  verifyNoFeedbackLoops,
  verifySharesOutstandingInvariant,
  resetAllFundStates,
  getTrackingErrorTelemetry,
  publishIndexRebalanceEvent,
  type CanonicalIndex,
  type IndexRebalanceEvent,
} from '../services/indexFundService';

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string): void {
  if (condition) {
    console.log(`✅ ${message}`);
    passed++;
  } else {
    console.log(`❌ ${message}`);
    failed++;
  }
}

function assertApprox(actual: number, expected: number, tolerance: number, message: string): void {
  const diff = Math.abs(actual - expected);
  if (diff <= tolerance) {
    console.log(`✅ ${message}`);
    passed++;
  } else {
    console.log(`❌ ${message} (expected ${expected}, got ${actual}, diff ${diff})`);
    failed++;
  }
}

console.log('========================================');
console.log('INDEX FUND ACCEPTANCE TESTS');
console.log('========================================\n');

console.log('GROUP 1 — CATALOG & TYPE DEFINITIONS\n');

assert(
  Object.keys(INDEX_FUND_CATALOG).length === 4,
  '1.1 — Catalog has exactly 4 index funds (IBND, IMEQ, IIND, IBAL)'
);

assert(
  INDEX_FUND_CATALOG['IBND']?.tracksIndex === 'ABI-100',
  '1.2 — IBND tracks ABI-100 bond index'
);

assert(
  INDEX_FUND_CATALOG['IMEQ']?.tracksIndex === 'MAIN-EQ',
  '1.3 — IMEQ tracks MAIN-EQ equity index'
);

assert(
  INDEX_FUND_CATALOG['IIND']?.tracksIndex === 'INDIE-EQ',
  '1.4 — IIND tracks INDIE-EQ independent equity index'
);

assert(
  INDEX_FUND_CATALOG['IBAL']?.type === 'BLENDED_IF',
  '1.5 — IBAL is a blended index fund'
);

console.log('\nGROUP 2 — EXPENSE RATIOS (BETWEEN ETF AND MF)\n');

assert(
  IF_EXPENSE_RATIOS.BOND_IF === 0.0030,
  '2.1 — Bond expense ratio is 0.30%'
);

assert(
  IF_EXPENSE_RATIOS.EQUITY_IF === 0.0040,
  '2.2 — Equity expense ratio is 0.40%'
);

assert(
  IF_EXPENSE_RATIOS.BLENDED_IF === 0.0035,
  '2.3 — Blended expense ratio is 0.35%'
);

assert(
  IF_EXPENSE_RATIOS.BOND_IF > 0.0025 && IF_EXPENSE_RATIOS.BOND_IF < 0.0040,
  '2.4 — Bond expense between ETF (0.25%) and MF (0.40%)'
);

assert(
  IF_EXPENSE_RATIOS.EQUITY_IF > 0.0035 && IF_EXPENSE_RATIOS.EQUITY_IF < 0.0055,
  '2.5 — Equity expense between ETF (0.35%) and MF (0.55%)'
);

assert(
  IF_EXPENSE_RATIOS.BLENDED_IF > 0.0030 && IF_EXPENSE_RATIOS.BLENDED_IF < 0.0050,
  '2.6 — Blended expense between ETF (0.30%) and MF (0.50%)'
);

console.log('\nGROUP 3 — TRACKING ERROR LIMITS (BETWEEN ETF AND MF)\n');

assert(
  IF_TRACKING_ERROR_LIMITS.BOND_IF === 0.0075,
  '3.1 — Bond tracking error limit is 0.75%'
);

assert(
  IF_TRACKING_ERROR_LIMITS.EQUITY_IF === 0.0100,
  '3.2 — Equity tracking error limit is 1.00%'
);

assert(
  IF_TRACKING_ERROR_LIMITS.BLENDED_IF === 0.0090,
  '3.3 — Blended tracking error limit is 0.90%'
);

assert(
  IF_TRACKING_ERROR_LIMITS.BOND_IF > 0.0050 && IF_TRACKING_ERROR_LIMITS.BOND_IF < 0.0100,
  '3.4 — Bond TE between ETF (0.50%) and MF (1.0%)'
);

assert(
  IF_TRACKING_ERROR_LIMITS.EQUITY_IF >= 0.0100 && IF_TRACKING_ERROR_LIMITS.EQUITY_IF < 0.0125,
  '3.5 — Equity TE between ETF (1.00%) and MF (1.25%)'
);

assert(
  IF_TRACKING_ERROR_LIMITS.BLENDED_IF > 0.0075 && IF_TRACKING_ERROR_LIMITS.BLENDED_IF < 0.0110,
  '3.6 — Blended TE between ETF (0.75%) and MF (1.1%)'
);

console.log('\nGROUP 4 — INITIAL STATE SEEDING\n');

resetAllFundStates();
const initialState = initializeFundState('IBND');

assert(
  initialState.nav === IF_INITIAL_NAV,
  `4.1 — Initial NAV is $${IF_INITIAL_NAV.toFixed(2)}`
);

assert(
  initialState.totalAssets === IF_INITIAL_AUM,
  `4.2 — Initial AUM is $${IF_INITIAL_AUM.toLocaleString()}`
);

assert(
  initialState.sharesOutstanding === IF_INITIAL_SHARES,
  `4.3 — Initial shares is ${IF_INITIAL_SHARES.toLocaleString()}`
);

assert(
  initialState.tracksIndex === 'ABI-100',
  '4.4 — Fund correctly bound to its tracked index'
);

assert(
  !initialState.isHalted,
  '4.5 — Fund starts in non-halted state'
);

console.log('\nGROUP 5 — NAV CALCULATION (DAILY ONLY)\n');

resetAllFundStates();
initializeFundState('IBND');

const indexValues: Record<CanonicalIndex, number> = {
  'ABI-100': 105,
  'MAIN-EQ': 110,
  'INDIE-EQ': 95,
};

const navResult = calculateNAV('IBND', indexValues);

assert(
  navResult.success,
  '5.1 — NAV calculation succeeds with valid index feed'
);

assert(
  navResult.expenseDragApplied > 0,
  '5.2 — Daily expense drag is applied'
);

const expectedDailyExpense = IF_INITIAL_NAV * (IF_EXPENSE_RATIOS.BOND_IF / 365);
assertApprox(
  navResult.expenseDragApplied,
  expectedDailyExpense,
  0.0001,
  '5.3 — Expense drag formula correct (NAV × AnnualExpense / 365)'
);

assert(
  navResult.calculatedAt instanceof Date,
  '5.4 — NAV has calculation timestamp'
);

const missingIndexValues: Record<CanonicalIndex, number> = {
  'ABI-100': NaN,
  'MAIN-EQ': 110,
  'INDIE-EQ': 95,
};

const failedNavResult = calculateNAV('IBND', missingIndexValues);
assert(
  !failedNavResult.success,
  '5.5 — NAV calculation fails on missing index feed'
);

const state = getFundState('IBND');
assert(
  state?.isHalted === true,
  '5.6 — Fund halts on index feed failure'
);

console.log('\nGROUP 6 — NAV × SHARES INVARIANT\n');

resetAllFundStates();
initializeFundState('IMEQ');
calculateNAV('IMEQ', indexValues);

assert(
  verifySharesOutstandingInvariant('IMEQ'),
  '6.1 — NAV × SharesOutstanding = TotalAssets invariant holds'
);

const issueTx = issueShares('IMEQ', 100000);
assert(
  issueTx !== null,
  '6.2 — Share issuance succeeds'
);

assert(
  verifySharesOutstandingInvariant('IMEQ'),
  '6.3 — Invariant holds after issuance'
);

const redeemTx = redeemShares('IMEQ', 5000);
assert(
  redeemTx !== null,
  '6.4 — Share redemption succeeds'
);

assert(
  verifySharesOutstandingInvariant('IMEQ'),
  '6.5 — Invariant holds after redemption'
);

console.log('\nGROUP 7 — INDEX-TRIGGERED REBALANCING ONLY\n');

resetAllFundStates();
initializeFundState('IBND');

const noEventResult = checkIndexTriggeredRebalance('IBND', null);
assert(
  !noEventResult.executed,
  '7.1 — No rebalance without index event'
);

assert(
  noEventResult.reason.includes('only rebalance when index rebalances'),
  '7.2 — Reason explicitly states index-triggered requirement'
);

const independentResult = attemptIndependentRebalance('IBND');
assert(
  !independentResult.executed,
  '7.3 — Independent rebalance is PROHIBITED'
);

assert(
  independentResult.reason.includes('PROHIBITED'),
  '7.4 — Prohibition is explicit in response'
);

const indexEvent: IndexRebalanceEvent = {
  indexId: 'ABI-100',
  timestamp: new Date(),
  previousConstituents: 100,
  newConstituents: 102,
  reason: 'Quarterly reconstitution',
};

const triggeredResult = checkIndexTriggeredRebalance('IBND', indexEvent);
assert(
  triggeredResult.executed,
  '7.5 — Rebalance executes when index rebalances'
);

assert(
  triggeredResult.triggeredBy === indexEvent,
  '7.6 — Rebalance correctly references triggering event'
);

const irrelevantEvent: IndexRebalanceEvent = {
  indexId: 'MAIN-EQ',
  timestamp: new Date(),
  previousConstituents: 50,
  newConstituents: 52,
  reason: 'Quarterly reconstitution',
};

const irrelevantResult = checkIndexTriggeredRebalance('IBND', irrelevantEvent);
assert(
  !irrelevantResult.executed,
  '7.7 — Ignores rebalance events from unrelated indexes'
);

console.log('\nGROUP 8 — SHARE ISSUANCE & REDEMPTION\n');

resetAllFundStates();
initializeFundState('IIND');
calculateNAV('IIND', indexValues);

const fundState = getFundState('IIND')!;
const navBefore = fundState.nav;

const issuance = issueShares('IIND', 50000);
assert(
  issuance !== null && issuance.type === 'issuance',
  '8.1 — Shares issued at end-of-day NAV'
);

assert(
  issuance!.navAtTransaction === navBefore,
  '8.2 — Transaction records NAV at time of issuance'
);

const expectedShares = 50000 / navBefore;
assertApprox(
  issuance!.shares,
  expectedShares,
  0.01,
  '8.3 — Correct number of shares issued'
);

const settlementDays = 1;
const expectedSettlement = new Date(issuance!.transactionDate);
expectedSettlement.setDate(expectedSettlement.getDate() + settlementDays);
assert(
  issuance!.settlementDate.getDate() === expectedSettlement.getDate(),
  '8.4 — Settlement is T+1 by default'
);

const redemption = redeemShares('IIND', 1000);
assert(
  redemption !== null && redemption.type === 'redemption',
  '8.5 — Shares redeemed at end-of-day NAV'
);

const redemptionAmount = 1000 * getFundState('IIND')!.nav;
assertApprox(
  redemption!.amount,
  redemptionAmount,
  0.01,
  '8.6 — Redemption amount = shares × NAV'
);

console.log('\nGROUP 9 — TRACKING ERROR MONITORING\n');

resetAllFundStates();
initializeFundState('IBND');
calculateNAV('IBND', indexValues);

const teResult = checkTrackingErrorLimit('IBND');
assert(
  teResult.limit === IF_TRACKING_ERROR_LIMITS.BOND_IF,
  '9.1 — Correct tracking error limit for fund type'
);

assert(
  typeof teResult.withinLimit === 'boolean',
  '9.2 — Tracking error limit check returns boolean'
);

const telemetry = getTrackingErrorTelemetry('IBND');
assert(
  telemetry !== null,
  '9.3 — Tracking error telemetry available'
);

assert(
  telemetry!.rolling7Day >= 0,
  '9.4 — Rolling 7-day tracking error calculated'
);

assert(
  telemetry!.rolling30Day >= 0,
  '9.5 — Rolling 30-day tracking error calculated'
);

assert(
  ['rising', 'stable', 'falling'].includes(telemetry!.trend),
  '9.6 — Tracking error trend direction provided'
);

assert(
  typeof telemetry!.approachingLimit === 'boolean',
  '9.7 — Approaching limit flag is boolean'
);

assert(
  typeof telemetry!.breached === 'boolean',
  '9.8 — Breached flag is boolean'
);

console.log('\nGROUP 10 — COMPLIANCE CHECKS\n');

resetAllFundStates();
initializeFundState('IBAL');

const compliance = runComplianceCheck('IBAL');
assert(
  compliance.passed,
  '10.1 — Compliance check passes for valid fund'
);

assert(
  compliance.checks.singleIndexOnly,
  '10.2 — Single index only check passes'
);

assert(
  compliance.checks.noEtfHoldings,
  '10.3 — No ETF holdings check passes'
);

assert(
  compliance.checks.noMutualFundHoldings,
  '10.4 — No mutual fund holdings check passes'
);

assert(
  compliance.checks.noIndividualAssets,
  '10.5 — No individual assets check passes'
);

console.log('\nGROUP 11 — HALT & RESUME BEHAVIOR\n');

resetAllFundStates();
initializeFundState('IMEQ');

haltFund('IMEQ', 'Index feed timeout');
const haltedState = getFundState('IMEQ');
assert(
  haltedState?.isHalted === true,
  '11.1 — Fund can be halted'
);

assert(
  haltedState?.haltReason === 'Index feed timeout',
  '11.2 — Halt reason is recorded'
);

const haltedIssue = issueShares('IMEQ', 10000);
assert(
  haltedIssue === null,
  '11.3 — No issuance while halted'
);

const haltedRedeem = redeemShares('IMEQ', 1000);
assert(
  haltedRedeem === null,
  '11.4 — No redemption while halted'
);

const resumed = resumeFund('IMEQ');
assert(
  resumed === true,
  '11.5 — Fund can be resumed'
);

const resumedState = getFundState('IMEQ');
assert(
  resumedState?.isHalted === false,
  '11.6 — Fund is no longer halted after resume'
);

console.log('\nGROUP 12 — NO FEEDBACK LOOPS\n');

assert(
  verifyNoFeedbackLoops(),
  '12.1 — Index funds have no feedback into index pricing'
);

const snapshot = getReadOnlySnapshot('IMEQ');
assert(
  snapshot !== null && Object.isFrozen(snapshot),
  '12.2 — Read-only snapshots are frozen'
);

assert(
  snapshot?.fundId === 'IMEQ',
  '12.3 — Snapshot contains correct fund data'
);

console.log('\nGROUP 13 — BLENDED INDEX FUND (IBAL)\n');

resetAllFundStates();
initializeFundState('IBAL');

const blendedResult = calculateNAV('IBAL', indexValues);
assert(
  blendedResult.success,
  '13.1 — Blended fund NAV calculates successfully'
);

const expectedBlendedIndex = indexValues['MAIN-EQ'] * 0.60 + indexValues['ABI-100'] * 0.40;
assertApprox(
  blendedResult.indexValue,
  expectedBlendedIndex,
  0.01,
  '13.2 — Blended index value = 60% MAIN-EQ + 40% ABI-100'
);

const mainEqEvent: IndexRebalanceEvent = {
  indexId: 'MAIN-EQ',
  timestamp: new Date(),
  previousConstituents: 50,
  newConstituents: 52,
  reason: 'Quarterly reconstitution',
};

const blendedRebalance = checkIndexTriggeredRebalance('IBAL', mainEqEvent);
assert(
  blendedRebalance.executed,
  '13.3 — IBAL rebalances when MAIN-EQ rebalances'
);

const abi100Event: IndexRebalanceEvent = {
  indexId: 'ABI-100',
  timestamp: new Date(),
  previousConstituents: 100,
  newConstituents: 102,
  reason: 'Quarterly reconstitution',
};

const blendedRebalance2 = checkIndexTriggeredRebalance('IBAL', abi100Event);
assert(
  blendedRebalance2.executed,
  '13.4 — IBAL also rebalances when ABI-100 rebalances'
);

console.log('\nGROUP 14 — VIGIL STATE INTEGRATION\n');

import { getVigilState, getAllVigilStates } from '../services/indexFundService';

resetAllFundStates();
initializeFundState('IBND');
initializeFundState('IMEQ');

const vigilState = getVigilState('IBND');
assert(
  vigilState !== null,
  '14.1 — Vigil state available for index fund'
);

assert(
  vigilState!.fundId === 'IBND',
  '14.2 — Vigil state has correct fund ID'
);

assert(
  typeof vigilState!.nav === 'number',
  '14.3 — Vigil state includes NAV'
);

assert(
  typeof vigilState!.trackingError === 'number',
  '14.4 — Vigil state includes tracking error'
);

assert(
  typeof vigilState!.trackingErrorLimit === 'number',
  '14.5 — Vigil state includes tracking error limit'
);

const allVigilStates = getAllVigilStates();
assert(
  allVigilStates.length === 2,
  '14.6 — All initialized funds have Vigil states'
);

console.log('\n========================================');
console.log(`PASSED: ${passed}/${passed + failed}`);
console.log(`FAILED: ${failed}/${passed + failed}`);
console.log('========================================\n');

if (failed === 0) {
  console.log('✅ ALL TESTS PASSED — INDEX FUND SYSTEM READY');
} else {
  console.log('❌ SOME TESTS FAILED — REVIEW REQUIRED');
  process.exit(1);
}
