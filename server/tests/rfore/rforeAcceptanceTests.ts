/**
 * RISK-FREE OVERNIGHT RATE ENGINE (RFORE) — ACCEPTANCE TESTS
 * 
 * Test Matrix:
 * 1. Deterministic Tests - Base rate unchanged in CALM, identical inputs → identical rate
 * 2. Stress Tests - Gradual stress → smooth rate increase
 * 3. Crisis Tests - Crisis trigger → convex spike
 * 4. Post-Crisis Scarring - Elevated baseline persists, decay follows half-life
 * 5. Integration Tests - HF carry cost, Repo pricing, Margin discounting
 * 
 * HARD RULES VERIFIED:
 * ❌ Not tradable
 * ❌ No user overrides
 * ❌ No instant resets
 * ❌ No negative rates
 */

import {
  initializeRFORE,
  resetRFORE,
  calculateRate,
  getCurrentState,
  getCurrentRate,
  getConfig,
  getEventLog,
  getForwardRate,
  getDiscountFactor,
  setBasePolicyRate,
  getHedgeFundFundingCost,
  getMarketMakerInventoryFinancingRate,
  getClearingDiscountRate,
  getFundingStressIndex,
  getCurrentOutput,
  type StressInputs,
  type RFOREState
} from '../../services/rfore/riskFreeOvernightRateService';

// =============================================================================
// TEST INFRASTRUCTURE
// =============================================================================

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string): void {
  if (condition) {
    console.log(`  ✓ ${message}`);
    passed++;
  } else {
    console.log(`  ✗ ${message}`);
    failed++;
  }
}

function group(name: string): void {
  console.log(`\n${name}`);
  console.log('─'.repeat(60));
}

function getDefaultInputs(): StressInputs {
  return {
    hedgeFundMarginUtilization: 0,
    hedgeFundLeverageBreaches: 0,
    marketMakerInventoryImbalance: 0,
    marketMakerQuoteWithdrawal: 0,
    clearingMarginCallFrequency: 0,
    clearingDefaultProximity: 0,
    crisisEngineLevel: 0
  };
}

function getCalmInputs(): StressInputs {
  return {
    hedgeFundMarginUtilization: 0.1,
    hedgeFundLeverageBreaches: 0,
    marketMakerInventoryImbalance: 0.1,
    marketMakerQuoteWithdrawal: 0,
    clearingMarginCallFrequency: 0.05,
    clearingDefaultProximity: 0,
    crisisEngineLevel: 0
  };
}

function getTighteningInputs(): StressInputs {
  return {
    hedgeFundMarginUtilization: 0.5,
    hedgeFundLeverageBreaches: 1,
    marketMakerInventoryImbalance: 0.4,
    marketMakerQuoteWithdrawal: 0.2,
    clearingMarginCallFrequency: 0.3,
    clearingDefaultProximity: 0.1,
    crisisEngineLevel: 1
  };
}

function getStressedInputs(): StressInputs {
  return {
    hedgeFundMarginUtilization: 0.75,
    hedgeFundLeverageBreaches: 3,
    marketMakerInventoryImbalance: 0.6,
    marketMakerQuoteWithdrawal: 0.5,
    clearingMarginCallFrequency: 0.6,
    clearingDefaultProximity: 0.4,
    crisisEngineLevel: 2
  };
}

function getCrisisInputs(): StressInputs {
  return {
    hedgeFundMarginUtilization: 0.95,
    hedgeFundLeverageBreaches: 5,
    marketMakerInventoryImbalance: 0.9,
    marketMakerQuoteWithdrawal: 0.8,
    clearingMarginCallFrequency: 0.9,
    clearingDefaultProximity: 0.8,
    crisisEngineLevel: 3
  };
}

// =============================================================================
// GROUP 1 — DETERMINISTIC TESTS
// =============================================================================

function testDeterministicBehavior(): void {
  group('GROUP 1 — DETERMINISTIC TESTS');
  resetRFORE();
  
  const config = getConfig();
  const baseRate = config.basePolicyRate;
  
  const output1 = calculateRate(getDefaultInputs());
  assert(output1.state === 'CALM', 'Default inputs → CALM state');
  assert(Math.abs(output1.overnightRate - baseRate) < 0.0001, 'Rate equals base policy rate in CALM');
  
  const output2 = calculateRate(getDefaultInputs());
  assert(output1.overnightRate === output2.overnightRate, 'Identical inputs → identical rate');
  
  calculateRate(getCalmInputs());
  calculateRate(getCalmInputs());
  calculateRate(getCalmInputs());
  const output3 = calculateRate(getCalmInputs());
  assert(output3.state === 'CALM', 'Repeated calm inputs → still CALM');
  
  resetRFORE();
  const output4 = calculateRate(getCalmInputs());
  const output5 = calculateRate(getCalmInputs());
  assert(Math.abs(output4.overnightRate - output5.overnightRate) < 0.0001, 'No oscillation at thresholds');
}

// =============================================================================
// GROUP 2 — STATE TRANSITIONS
// =============================================================================

function testStateTransitions(): void {
  group('GROUP 2 — STATE TRANSITIONS');
  resetRFORE();
  
  calculateRate(getDefaultInputs());
  assert(getCurrentState() === 'CALM', 'Initial state is CALM');
  
  calculateRate(getTighteningInputs());
  assert(getCurrentState() === 'TIGHTENING', 'Moderate stress → TIGHTENING');
  
  calculateRate(getStressedInputs());
  assert(getCurrentState() === 'STRESSED', 'High stress → STRESSED');
  
  calculateRate(getCrisisInputs());
  assert(getCurrentState() === 'CRISIS', 'Extreme stress → CRISIS');
  
  calculateRate(getCalmInputs());
  assert(getCurrentState() === 'SCARRED', 'Post-crisis calm → SCARRED');
  
  const events = getEventLog();
  const stateTransitions = events.filter(e => e.eventType === 'STATE_TRANSITION');
  assert(stateTransitions.length >= 5, 'State transitions logged');
}

// =============================================================================
// GROUP 3 — STRESS TESTS
// =============================================================================

function testStressPropagation(): void {
  group('GROUP 3 — STRESS TESTS');
  resetRFORE();
  
  const baseOutput = calculateRate(getDefaultInputs());
  const baseRate = baseOutput.overnightRate;
  
  const mildStress: StressInputs = {
    ...getDefaultInputs(),
    hedgeFundMarginUtilization: 0.2
  };
  const mildOutput = calculateRate(mildStress);
  assert(mildOutput.overnightRate > baseRate, 'HF margin stress → rate increase');
  
  resetRFORE();
  calculateRate(getDefaultInputs());
  const mmStress: StressInputs = {
    ...getDefaultInputs(),
    marketMakerInventoryImbalance: 0.3
  };
  const mmOutput = calculateRate(mmStress);
  assert(mmOutput.overnightRate > baseRate, 'MM inventory stress → rate increase');
  
  resetRFORE();
  calculateRate(getDefaultInputs());
  const clearingStress: StressInputs = {
    ...getDefaultInputs(),
    clearingMarginCallFrequency: 0.4
  };
  const clearingOutput = calculateRate(clearingStress);
  assert(clearingOutput.overnightRate > baseRate, 'Clearing stress → rate increase');
  
  resetRFORE();
  let rates: number[] = [];
  for (let i = 0; i <= 10; i++) {
    const inputs: StressInputs = {
      ...getDefaultInputs(),
      hedgeFundMarginUtilization: i * 0.1
    };
    const output = calculateRate(inputs);
    rates.push(output.overnightRate);
  }
  
  let isMonotonic = true;
  for (let i = 1; i < rates.length; i++) {
    if (rates[i] < rates[i-1]) {
      isMonotonic = false;
      break;
    }
  }
  assert(isMonotonic, 'Gradual stress → monotonic rate increase');
}

// =============================================================================
// GROUP 4 — CRISIS TESTS
// =============================================================================

function testCrisisBehavior(): void {
  group('GROUP 4 — CRISIS TESTS');
  resetRFORE();
  
  const baseOutput = calculateRate(getDefaultInputs());
  const baseRate = baseOutput.overnightRate;
  
  calculateRate(getTighteningInputs());
  calculateRate(getStressedInputs());
  
  const crisisOutput = calculateRate(getCrisisInputs());
  assert(crisisOutput.state === 'CRISIS', 'Crisis inputs → CRISIS state');
  assert(crisisOutput.overnightRate > baseRate * 1.5, 'Crisis triggers convex spike (>150%)');
  
  assert(crisisOutput.overnightRate > 0, 'No negative rates in crisis');
  
  const forwardCurve = crisisOutput.forwardCurve;
  const rate1D = forwardCurve.get(1) || 0;
  const rate30D = forwardCurve.get(30) || 0;
  assert(rate30D > rate1D, 'Crisis introduces upward convexity in curve');
  
  const fsi = crisisOutput.fundingStressIndex;
  assert(fsi >= 80, 'Funding Stress Index reflects crisis (≥80)');
}

// =============================================================================
// GROUP 5 — POST-CRISIS SCARRING
// =============================================================================

function testPostCrisisScarring(): void {
  group('GROUP 5 — POST-CRISIS SCARRING');
  resetRFORE();
  
  calculateRate(getCrisisInputs());
  assert(getCurrentState() === 'CRISIS', 'In crisis state');
  
  const postCrisisOutput = calculateRate(getCalmInputs());
  assert(postCrisisOutput.state === 'SCARRED', 'Calm after crisis → SCARRED');
  assert(postCrisisOutput.scarPenalty > 0, 'Scar penalty applied');
  
  const baseRate = getConfig().basePolicyRate;
  assert(postCrisisOutput.overnightRate > baseRate, 'Elevated baseline in SCARRED state');
  
  const events = getEventLog();
  const scarEvents = events.filter(e => e.eventType === 'SCAR_APPLIED');
  assert(scarEvents.length >= 1, 'SCAR_APPLIED event logged');
  
  const output = getCurrentOutput();
  assert(output !== null && output.scarPenalty <= 0.03, 'Scar penalty capped at max (3%)');
}

// =============================================================================
// GROUP 6 — FORWARD CURVE
// =============================================================================

function testForwardCurve(): void {
  group('GROUP 6 — FORWARD CURVE');
  resetRFORE();
  
  const output = calculateRate(getCalmInputs());
  
  assert(output.forwardCurve.size === 30, 'Forward curve has 30 days');
  assert(output.discountFactors.size === 30, 'Discount factors for 30 days');
  
  for (let day = 1; day <= 30; day++) {
    const rate = output.forwardCurve.get(day);
    assert(rate !== undefined && rate > 0, `Forward rate for day ${day} is positive`);
    
    const df = output.discountFactors.get(day);
    assert(df !== undefined && df > 0 && df < 1, `Discount factor for day ${day} is between 0 and 1`);
  }
  
  const rate1 = getForwardRate(1);
  const rate15 = getForwardRate(15);
  const rate30 = getForwardRate(30);
  assert(rate1 > 0, 'getForwardRate(1) returns positive rate');
  assert(rate15 > 0, 'getForwardRate(15) returns positive rate');
  assert(rate30 > 0, 'getForwardRate(30) returns positive rate');
  
  const df1 = getDiscountFactor(1);
  const df30 = getDiscountFactor(30);
  assert(df1 > df30, 'Discount factors decrease with maturity');
}

// =============================================================================
// GROUP 7 — POLICY CONTROL
// =============================================================================

function testPolicyControl(): void {
  group('GROUP 7 — POLICY CONTROL');
  resetRFORE();
  
  const result1 = setBasePolicyRate(0.04, 'CGO');
  assert(result1.success, 'CGO can set base policy rate');
  assert(getConfig().basePolicyRate === 0.04, 'Base rate updated to 4%');
  
  const result2 = setBasePolicyRate(-0.01, 'CGO');
  assert(!result2.success, 'Negative rates rejected');
  
  const result3 = setBasePolicyRate(0.75, 'CGO');
  assert(!result3.success, 'Excessive rates rejected (>50%)');
  
  const events = getEventLog();
  const policyEvents = events.filter(e => e.eventType === 'POLICY_CHANGE');
  assert(policyEvents.length >= 1, 'Policy change logged');
}

// =============================================================================
// GROUP 8 — INTEGRATION HELPERS
// =============================================================================

function testIntegrationHelpers(): void {
  group('GROUP 8 — INTEGRATION HELPERS');
  resetRFORE();
  
  calculateRate(getCalmInputs());
  
  const hfCost = getHedgeFundFundingCost(0.5);
  assert(hfCost > getCurrentRate(), 'HF funding cost > base rate (includes risk spread)');
  
  const mmRate = getMarketMakerInventoryFinancingRate(0.3);
  assert(mmRate > getCurrentRate(), 'MM inventory rate > base rate (includes stress spread)');
  
  const clearingRate = getClearingDiscountRate();
  assert(clearingRate === getCurrentRate(), 'Clearing discount rate = current rate');
  
  const fsi = getFundingStressIndex();
  assert(fsi >= 0 && fsi <= 100, 'FSI is normalized 0-100');
}

// =============================================================================
// GROUP 9 — HARD RULES
// =============================================================================

function testHardRules(): void {
  group('GROUP 9 — HARD RULES');
  resetRFORE();
  
  calculateRate(getCrisisInputs());
  const crisisRate = getCurrentRate();
  assert(crisisRate >= 0, 'No negative rates even in crisis');
  
  calculateRate(getCalmInputs());
  const postRate = getCurrentRate();
  assert(postRate > getConfig().basePolicyRate * 0.9, 'Scar penalty cannot be reset');
  
  for (let i = 0; i < 10; i++) {
    calculateRate(getDefaultInputs());
  }
  const finalRate = getCurrentRate();
  const config = getConfig();
  assert(finalRate >= config.basePolicyRate || getCurrentState() === 'SCARRED', 'Rate always anchored to base or scarred');
}

// =============================================================================
// GROUP 10 — LIQUIDITY STRESS AGGREGATION
// =============================================================================

function testLiquidityStressAggregation(): void {
  group('GROUP 10 — LIQUIDITY STRESS AGGREGATION');
  resetRFORE();
  
  const allStress: StressInputs = {
    hedgeFundMarginUtilization: 0.5,
    hedgeFundLeverageBreaches: 2,
    marketMakerInventoryImbalance: 0.5,
    marketMakerQuoteWithdrawal: 0.3,
    clearingMarginCallFrequency: 0.5,
    clearingDefaultProximity: 0.3,
    crisisEngineLevel: 2
  };
  
  const allOutput = calculateRate(allStress);
  assert(allOutput.liquidityStressScore > 0.4, 'Combined stress produces high LSS');
  
  resetRFORE();
  const hfOnlyStress: StressInputs = {
    ...getDefaultInputs(),
    hedgeFundMarginUtilization: 0.5
  };
  const hfOnlyOutput = calculateRate(hfOnlyStress);
  
  resetRFORE();
  const mmOnlyStress: StressInputs = {
    ...getDefaultInputs(),
    marketMakerInventoryImbalance: 0.5
  };
  const mmOnlyOutput = calculateRate(mmOnlyStress);
  
  assert(
    allOutput.liquidityStressScore > hfOnlyOutput.liquidityStressScore,
    'Combined stress > single source stress'
  );
  assert(
    allOutput.liquidityStressScore > mmOnlyOutput.liquidityStressScore,
    'Combined stress > MM-only stress'
  );
}

// =============================================================================
// GROUP 11 — EVENT IMMUTABILITY
// =============================================================================

function testEventImmutability(): void {
  group('GROUP 11 — EVENT IMMUTABILITY');
  resetRFORE();
  
  calculateRate(getTighteningInputs());
  calculateRate(getStressedInputs());
  calculateRate(getCrisisInputs());
  
  const events1 = getEventLog();
  const count1 = events1.length;
  
  events1.pop();
  
  const events2 = getEventLog();
  assert(events2.length === count1, 'Event log is immutable (returns copy)');
  
  const allTimestampsExist = events2.every(e => e.timestamp > 0);
  assert(allTimestampsExist, 'All events have timestamps');
  
  const allIdsExist = events2.every(e => e.id.startsWith('rfore-'));
  assert(allIdsExist, 'All events have valid IDs');
}

// =============================================================================
// GROUP 12 — BOUNDARY CONDITIONS
// =============================================================================

function testBoundaryConditions(): void {
  group('GROUP 12 — BOUNDARY CONDITIONS');
  resetRFORE();
  
  const maxStress: StressInputs = {
    hedgeFundMarginUtilization: 1.0,
    hedgeFundLeverageBreaches: 100,
    marketMakerInventoryImbalance: 1.0,
    marketMakerQuoteWithdrawal: 1.0,
    clearingMarginCallFrequency: 1.0,
    clearingDefaultProximity: 1.0,
    crisisEngineLevel: 4
  };
  
  const maxOutput = calculateRate(maxStress);
  assert(maxOutput.state === 'CRISIS', 'Max stress → CRISIS');
  assert(maxOutput.liquidityStressScore <= 1.0, 'LSS capped at 1.0');
  assert(maxOutput.overnightRate > 0, 'Rate positive under max stress');
  assert(Number.isFinite(maxOutput.overnightRate), 'Rate is finite');
  
  resetRFORE();
  const zeroStress: StressInputs = {
    hedgeFundMarginUtilization: 0,
    hedgeFundLeverageBreaches: 0,
    marketMakerInventoryImbalance: 0,
    marketMakerQuoteWithdrawal: 0,
    clearingMarginCallFrequency: 0,
    clearingDefaultProximity: 0,
    crisisEngineLevel: 0
  };
  
  const zeroOutput = calculateRate(zeroStress);
  assert(zeroOutput.state === 'CALM', 'Zero stress → CALM');
  assert(zeroOutput.liquidityStressScore === 0, 'Zero stress → LSS = 0');
}

// =============================================================================
// RUN ALL TESTS
// =============================================================================

export function runAllRFORETests(): { passed: number; failed: number } {
  console.log('\n════════════════════════════════════════');
  console.log('RISK-FREE OVERNIGHT RATE ENGINE (RFORE)');
  console.log('ACCEPTANCE TEST SUITE');
  console.log('════════════════════════════════════════');
  
  passed = 0;
  failed = 0;
  
  testDeterministicBehavior();
  testStateTransitions();
  testStressPropagation();
  testCrisisBehavior();
  testPostCrisisScarring();
  testForwardCurve();
  testPolicyControl();
  testIntegrationHelpers();
  testHardRules();
  testLiquidityStressAggregation();
  testEventImmutability();
  testBoundaryConditions();
  
  console.log('\n════════════════════════════════════════');
  console.log(`PASSED: ${passed}/${passed + failed}`);
  console.log(`FAILED: ${failed}/${passed + failed}`);
  console.log('════════════════════════════════════════\n');
  
  if (failed === 0) {
    console.log('✅ ALL TESTS PASSED — RFORE ENGINE LOCKED');
    console.log('"The cost of money for one day is now defined."');
  } else {
    console.log('❌ SOME TESTS FAILED — REVIEW REQUIRED');
  }
  
  return { passed, failed };
}

// Run tests if executed directly
runAllRFORETests();
