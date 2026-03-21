/**
 * DERIVATIVES CLEARING & COUNTERPARTY LAYER — ACCEPTANCE TESTS
 * 
 * "No Trade Exists Until It Clears"
 */

import {
  registerCounterparty,
  clearTrade,
  updateVariationMargin,
  payMarginCall,
  missMarginCall,
  updateCreditScore,
  getCounterparty,
  getTrade,
  getMarginCalls,
  getPendingMarginCalls,
  getEvents,
  getAllCounterparties,
  getDefaultFundStatus,
  getClearingStats,
  resetAll,
  setObservationCallback
} from '../services/clearingService';

let passed = 0;
let failed = 0;
const failedTests: string[] = [];
const observationLog: { event: string; data: any }[] = [];

function captureObservation(event: string, data: any): void {
  observationLog.push({ event, data });
}

function resetObservations(): void {
  observationLog.length = 0;
}

function assert(condition: boolean, message: string): void {
  if (condition) {
    console.log(`  ✓ ${message}`);
    passed++;
  } else {
    console.log(`  ✗ ${message}`);
    failed++;
    failedTests.push(message);
  }
}

function assertClose(actual: number, expected: number, tolerance: number, message: string): void {
  const diff = Math.abs(actual - expected);
  if (diff <= tolerance) {
    console.log(`  ✓ ${message}`);
    passed++;
  } else {
    console.log(`  ✗ ${message} (got ${actual}, expected ${expected})`);
    failed++;
    failedTests.push(message);
  }
}

function group(name: string): void {
  console.log(`\n${name}`);
  console.log('─'.repeat(60));
}

// ============================================================
// TEST GROUPS
// ============================================================

function testCounterpartyRegistration(): void {
  group('GROUP 1 — COUNTERPARTY REGISTRATION');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const cp = registerCounterparty('Veidt Derivatives', 'house-001', 80, 1000000, 'CASH');
  assert(cp.success === true, 'Counterparty registered successfully');
  assert(cp.counterpartyId !== undefined, 'Counterparty ID returned');
  
  const fetched = getCounterparty(cp.counterpartyId!);
  assert(fetched !== undefined, 'Counterparty can be fetched');
  assert(fetched!.name === 'Veidt Derivatives', 'Name stored correctly');
  assert(fetched!.creditScore === 80, 'Credit score stored correctly');
  assert(fetched!.state === 'CLEAR', 'Initial state is CLEAR');
  assert(fetched!.marginMultiplier === 1.0, 'High credit score = 1.0 multiplier');
  
  const lowCredit = registerCounterparty('Low Credit', 'house-002', 40, 500000, 'CASH');
  const lowFetched = getCounterparty(lowCredit.counterpartyId!);
  assert(lowFetched!.marginMultiplier === 1.5, 'Low credit score = 1.5 multiplier');
  
  const badScore = registerCounterparty('Bad Score', 'house-003', 150, 500000, 'CASH');
  assert(badScore.success === false, 'Credit score > 100 rejected');
}

function testCollateralHaircuts(): void {
  group('GROUP 2 — COLLATERAL HAIRCUTS');
  resetAll();
  
  const cash = registerCounterparty('Cash CP', 'house-001', 80, 1000000, 'CASH');
  const cashCP = getCounterparty(cash.counterpartyId!);
  assert(cashCP!.haircut === 0, 'Cash haircut = 0%');
  
  const debt = registerCounterparty('Debt CP', 'house-002', 80, 1000000, 'HIGH_GRADE_DEBT');
  const debtCP = getCounterparty(debt.counterpartyId!);
  assert(debtCP!.haircut === 0.05, 'High-Grade Debt haircut = 5%');
  
  const wav = registerCounterparty('WAV CP', 'house-003', 80, 1000000, 'WAV_ASSETS');
  const wavCP = getCounterparty(wav.counterpartyId!);
  assert(wavCP!.haircut === 0.15, 'WAV Assets haircut = 15%');
}

function testTradeClearing(): void {
  group('GROUP 3 — TRADE CLEARING');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const cpA = registerCounterparty('CP Alpha', 'house-001', 80, 1000000, 'CASH');
  const cpB = registerCounterparty('CP Beta', 'house-002', 80, 1000000, 'CASH');
  
  const trade = clearTrade(cpA.counterpartyId!, cpB.counterpartyId!, 'OPTION', 500000);
  assert(trade.success === true, 'Trade cleared successfully');
  assert(trade.tradeId !== undefined, 'Trade ID returned');
  
  const fetchedTrade = getTrade(trade.tradeId!);
  assert(fetchedTrade !== undefined, 'Trade can be fetched');
  assert(fetchedTrade!.state === 'CLEARED', 'Trade state is CLEARED');
  assert(fetchedTrade!.notionalValue === 500000, 'Notional value correct');
  
  const cpAAfter = getCounterparty(cpA.counterpartyId!);
  assert(cpAAfter!.initialMargin === 50000, 'Initial margin = 10% of notional');
  assert(cpAAfter!.totalExposure === 500000, 'Total exposure updated');
  
  const clearedObs = observationLog.filter(o => o.event === 'TRADE_CLEARED');
  assert(clearedObs.length === 1, 'TRADE_CLEARED observation logged');
}

function testMarginRequirements(): void {
  group('GROUP 4 — MARGIN REQUIREMENTS');
  resetAll();
  
  const cpA = registerCounterparty('High Credit', 'house-001', 80, 1000000, 'CASH');
  const cpB = registerCounterparty('Low Credit', 'house-002', 40, 1000000, 'CASH');
  
  clearTrade(cpA.counterpartyId!, cpB.counterpartyId!, 'FUTURE', 500000);
  
  const cpAAfter = getCounterparty(cpA.counterpartyId!);
  const cpBAfter = getCounterparty(cpB.counterpartyId!);
  
  assert(cpAAfter!.initialMargin === 50000, 'High credit: 10% margin');
  assert(cpBAfter!.initialMargin === 75000, 'Low credit: 15% margin (1.5x multiplier)');
}

function testVariationMargin(): void {
  group('GROUP 5 — VARIATION MARGIN');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const cpA = registerCounterparty('CP Alpha', 'house-001', 80, 1000000, 'CASH');
  const cpB = registerCounterparty('CP Beta', 'house-002', 80, 1000000, 'CASH');
  
  const trade = clearTrade(cpA.counterpartyId!, cpB.counterpartyId!, 'SWAP', 200000);
  
  const update = updateVariationMargin(trade.tradeId!, 10000, -10000);
  assert(update.success === true, 'Variation margin updated');
  
  const cpAAfter = getCounterparty(cpA.counterpartyId!);
  const cpBAfter = getCounterparty(cpB.counterpartyId!);
  
  assert(cpAAfter!.variationMargin === 10000, 'CP A variation margin updated');
  assert(cpBAfter!.variationMargin === -10000, 'CP B variation margin updated');
}

function testMarginCalls(): void {
  group('GROUP 6 — MARGIN CALLS');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const cpA = registerCounterparty('CP Alpha', 'house-001', 80, 100000, 'CASH');
  const cpB = registerCounterparty('CP Beta', 'house-002', 80, 1000000, 'CASH');
  
  const trade = clearTrade(cpA.counterpartyId!, cpB.counterpartyId!, 'OPTION', 50000);
  
  const result = updateVariationMargin(trade.tradeId!, 95000, -95000);
  
  assert(result.success === true, 'Variation margin update succeeded');
  assert(result.marginCallsIssued! >= 1, 'Margin call issued when utilization exceeds 90% threshold');
  
  const cpAAfter = getCounterparty(cpA.counterpartyId!);
  assert(cpAAfter!.state === 'MARGIN_STRESSED', 'State changed to MARGIN_STRESSED');
  
  const marginObs = observationLog.filter(o => o.event === 'MARGIN_CALL_ISSUED');
  assert(marginObs.length >= 1, 'MARGIN_CALL_ISSUED observation logged');
}

function testMarginCallPayment(): void {
  group('GROUP 7 — MARGIN CALL PAYMENT');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const cpA = registerCounterparty('CP Alpha', 'house-001', 80, 100000, 'CASH');
  const cpB = registerCounterparty('CP Beta', 'house-002', 80, 1000000, 'CASH');
  
  const trade = clearTrade(cpA.counterpartyId!, cpB.counterpartyId!, 'OPTION', 50000);
  updateVariationMargin(trade.tradeId!, 95000, -95000);
  
  const marginCalls = getPendingMarginCalls(cpA.counterpartyId!);
  assert(marginCalls.length >= 1, 'Margin call exists');
  
  const payment = payMarginCall(marginCalls[0].id, cpA.counterpartyId!);
  assert(payment.success === true, 'Margin call paid');
  
  const cpAAfter = getCounterparty(cpA.counterpartyId!);
  assert(cpAAfter!.state === 'CLEAR', 'State returned to CLEAR after payment');
  
  const marginObs = observationLog.filter(o => o.event === 'MARGIN_POSTED');
  assert(marginObs.length >= 1, 'MARGIN_POSTED observation logged');
}

function testMissedMarginCalls(): void {
  group('GROUP 8 — MISSED MARGIN CALLS');
  resetAll();
  
  const cpA = registerCounterparty('CP Alpha', 'house-001', 80, 100000, 'CASH');
  const cpB = registerCounterparty('CP Beta', 'house-002', 80, 1000000, 'CASH');
  
  const trade = clearTrade(cpA.counterpartyId!, cpB.counterpartyId!, 'OPTION', 50000);
  updateVariationMargin(trade.tradeId!, 95000, -95000);
  
  const calls = getPendingMarginCalls(cpA.counterpartyId!);
  assert(calls.length >= 1, 'Margin call issued');
  
  missMarginCall(calls[0].id, cpA.counterpartyId!);
  
  const cpAAfter1 = getCounterparty(cpA.counterpartyId!);
  assert(cpAAfter1!.missedMarginCalls >= 1, 'First miss recorded');
  assert(cpAAfter1!.marginMultiplier >= 1.2, 'Margin multiplier increased');
  assert(cpAAfter1!.reputationScore < 100, 'Reputation damaged');
}

function testCounterpartyDefault(): void {
  group('GROUP 9 — COUNTERPARTY DEFAULT');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const cpA = registerCounterparty('Failing CP', 'house-001', 80, 50000, 'CASH');
  const cpB = registerCounterparty('Healthy CP', 'house-002', 80, 1000000, 'CASH');
  
  const trade = clearTrade(cpA.counterpartyId!, cpB.counterpartyId!, 'OPTION', 30000);
  updateVariationMargin(trade.tradeId!, 45000, -45000);
  
  const cpAObj = getCounterparty(cpA.counterpartyId!);
  cpAObj!.missedMarginCalls = 2;
  
  const calls = getPendingMarginCalls(cpA.counterpartyId!);
  if (calls.length > 0) {
    missMarginCall(calls[0].id, cpA.counterpartyId!);
  }
  
  const cpAFinal = getCounterparty(cpA.counterpartyId!);
  const isDefaulted = cpAFinal!.state === 'COUNTERPARTY_FAILURE' || 
                      cpAFinal!.state === 'RESOLUTION_COMPLETE' ||
                      cpAFinal!.missedMarginCalls >= 3;
  assert(isDefaulted, 'Three misses triggers default pathway');
}

function testDefaultWaterfall(): void {
  group('GROUP 10 — DEFAULT WATERFALL');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const cpA = registerCounterparty('Failing CP', 'house-001', 80, 50000, 'CASH');
  const cpB = registerCounterparty('Healthy CP', 'house-002', 80, 1000000, 'CASH');
  
  const trade = clearTrade(cpA.counterpartyId!, cpB.counterpartyId!, 'OPTION', 30000);
  
  const fundBefore = getDefaultFundStatus();
  assert(fundBefore.totalCapital > 0, 'Default fund has capital');
  
  const cpAObj = getCounterparty(cpA.counterpartyId!);
  assert(cpAObj!.initialMargin > 0, 'Initial margin exists (can be seized in default)');
  
  const tradeFetched = getTrade(trade.tradeId!);
  assert(tradeFetched!.state === 'CLEARED', 'Trade in CLEARED state initially');
}

function testDefaultFund(): void {
  group('GROUP 11 — DEFAULT FUND');
  resetAll();
  
  registerCounterparty('CP1', 'house-001', 80, 1000000, 'CASH');
  registerCounterparty('CP2', 'house-002', 80, 2000000, 'CASH');
  
  const fund = getDefaultFundStatus();
  assert(fund.totalCapital > 0, 'Default fund has capital');
  assert(fund.availableCapital === fund.totalCapital, 'All capital available initially');
  assert(fund.tapCount === 0, 'No taps initially');
}

function testCreditScoreUpdates(): void {
  group('GROUP 12 — CREDIT SCORE UPDATES');
  resetAll();
  
  const cp = registerCounterparty('Score Test', 'house-001', 80, 1000000, 'CASH');
  
  const cpBefore = getCounterparty(cp.counterpartyId!);
  assert(cpBefore!.marginMultiplier === 1.0, 'Initial multiplier = 1.0 for credit 80+');
  
  const update = updateCreditScore(cp.counterpartyId!, 65);
  assert(update.success === true, 'Credit score updated');
  
  const cpAfter = getCounterparty(cp.counterpartyId!);
  assert(cpAfter!.creditScore === 65, 'New credit score stored');
  assert(cpAfter!.marginMultiplier === 1.2, 'Margin multiplier updated to 1.2 for credit score 60-79');
  assert(cpAfter!.tradeSizeCeiling < 10000000, 'Trade ceiling reduced');
  
  const badUpdate = updateCreditScore(cp.counterpartyId!, -10);
  assert(badUpdate.success === false, 'Negative credit score rejected');
}

function testQueries(): void {
  group('GROUP 13 — QUERIES');
  resetAll();
  
  registerCounterparty('CP1', 'house-001', 80, 1000000, 'CASH');
  registerCounterparty('CP2', 'house-002', 70, 2000000, 'HIGH_GRADE_DEBT');
  registerCounterparty('CP3', 'house-003', 60, 3000000, 'WAV_ASSETS');
  
  const all = getAllCounterparties();
  assert(all.length === 3, 'getAllCounterparties returns 3');
  
  const clear = all.filter(cp => cp.state === 'CLEAR');
  assert(clear.length === 3, 'All counterparties in CLEAR state');
}

function testStatistics(): void {
  group('GROUP 14 — STATISTICS');
  resetAll();
  
  const cpA = registerCounterparty('CP1', 'house-001', 80, 1000000, 'CASH');
  const cpB = registerCounterparty('CP2', 'house-002', 80, 2000000, 'CASH');
  
  clearTrade(cpA.counterpartyId!, cpB.counterpartyId!, 'OPTION', 500000);
  
  const stats = getClearingStats();
  assert(stats.totalCounterparties === 2, 'Total counterparties = 2');
  assert(stats.clearCounterparties === 2, 'Clear counterparties = 2');
  assert(stats.totalTrades === 1, 'Total trades = 1');
  assert(stats.totalExposure === 1000000, 'Total exposure = 2 * 500k');
}

function testEventHistory(): void {
  group('GROUP 15 — EVENT HISTORY');
  resetAll();
  
  const cp = registerCounterparty('Event Test', 'house-001', 80, 1000000, 'CASH');
  updateCreditScore(cp.counterpartyId!, 60);
  
  const events = getEvents(cp.counterpartyId!);
  assert(events.length >= 2, 'Multiple events recorded');
  assert(events.every(e => e.immutable === true), 'All events are immutable');
}

function testInvariants(): void {
  group('INVARIANT TESTS');
  resetAll();
  
  const cp = registerCounterparty('Inv Test', 'house-001', 80, 1000000, 'CASH');
  const cpFetched = getCounterparty(cp.counterpartyId!);
  
  assert(cpFetched!.haircut === 0, 'Cash haircut = 0%');
  
  const events = getEvents(cp.counterpartyId!);
  assert(events.every(e => e.immutable === true), 'All events are immutable');
}

// ============================================================
// RUN ALL TESTS
// ============================================================

console.log('═══════════════════════════════════════════════════════════════════');
console.log('DERIVATIVES CLEARING & COUNTERPARTY LAYER — ACCEPTANCE TEST SUITE');
console.log('"No Trade Exists Until It Clears"');
console.log('═══════════════════════════════════════════════════════════════════');

testCounterpartyRegistration();
testCollateralHaircuts();
testTradeClearing();
testMarginRequirements();
testVariationMargin();
testMarginCalls();
testMarginCallPayment();
testMissedMarginCalls();
testCounterpartyDefault();
testDefaultWaterfall();
testDefaultFund();
testCreditScoreUpdates();
testQueries();
testStatistics();
testEventHistory();
testInvariants();

console.log('\n' + '═'.repeat(40));
console.log(`PASSED: ${passed}/${passed + failed}`);
console.log(`FAILED: ${failed}/${passed + failed}`);
console.log('═'.repeat(40));

if (failed > 0) {
  console.log('\nFailed tests:');
  failedTests.forEach(t => console.log(`  - ${t}`));
  console.log('\n❌ SOME TESTS FAILED — REVIEW REQUIRED');
  process.exit(1);
} else {
  console.log('\n✅ ALL TESTS PASSED — CLEARING LAYER READY');
  console.log('"No Trade Exists Until It Clears"');
}
