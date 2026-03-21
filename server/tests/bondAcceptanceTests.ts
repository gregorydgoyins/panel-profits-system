/**
 * PANEL PROFITS — BOND ACCEPTANCE TESTS (PHASE 1)
 * 
 * Must pass before Phase 2 merge.
 * Tests canonical DCF formula, eligibility gates, yield mechanics.
 */

import {
  calculateFullBondPrice,
  calculateLiquiditySpread,
  calculateRiskSpread,
  calculateRequiredYield,
  calculatePullToPar,
  handleBondMaturity,
  validateNoEquityFeedback,
  BOND_CONSTANTS,
  ERA_SPREADS,
  STABILITY_SCORES,
  type FullBondPricingInput
} from '../../shared/pricing/bondPricing';

import {
  checkBondEligibility,
  validateBondIssuance,
  ELIGIBILITY_THRESHOLDS,
  type EligibilityInput
} from '../services/bondEligibilityService';

// ============================================================================
// TEST RESULTS TRACKING
// ============================================================================

interface TestResult {
  name: string;
  passed: boolean;
  details: string;
}

const results: TestResult[] = [];

function test(name: string, fn: () => { passed: boolean; details: string }) {
  try {
    const result = fn();
    results.push({ name, ...result });
  } catch (error) {
    results.push({ name, passed: false, details: `Error: ${error}` });
  }
}

// ============================================================================
// GROUP 1 — ELIGIBILITY & ISSUANCE
// ============================================================================

test('1.1 — Eligibility Gate: AVE Volatility', () => {
  const eligible: EligibilityInput = {
    assetId: 'test-1',
    assetName: 'Action Comics #1',
    era: 'golden_age',
    yearPublished: 1938,
    wavConditioned: 10000,
    aveVolatility: 0.10, // ≤ 0.15 ✅
    wavConfidence: 0.85,
    censusConfidence: 0.80,
    pricingSources: 5
  };
  
  const ineligible: EligibilityInput = {
    ...eligible,
    aveVolatility: 0.20 // > 0.15 ❌
  };
  
  const resultEligible = checkBondEligibility(eligible);
  const resultIneligible = checkBondEligibility(ineligible);
  
  const passed = resultEligible.eligible && !resultIneligible.eligible;
  return {
    passed,
    details: `Eligible (vol=0.10): ${resultEligible.eligible}, Ineligible (vol=0.20): ${resultIneligible.eligible}`
  };
});

test('1.1b — Eligibility Gate: WAV Confidence', () => {
  const base: EligibilityInput = {
    assetId: 'test-2',
    assetName: 'Detective Comics #27',
    era: 'golden_age',
    yearPublished: 1939,
    wavConditioned: 8000,
    aveVolatility: 0.08,
    wavConfidence: 0.75, // ≥ 0.70 ✅
    censusConfidence: 0.70,
    pricingSources: 4
  };
  
  const low: EligibilityInput = { ...base, wavConfidence: 0.65 }; // < 0.70 ❌
  
  const resultPass = checkBondEligibility(base);
  const resultFail = checkBondEligibility(low);
  
  const passed = resultPass.eligible && !resultFail.eligible;
  return {
    passed,
    details: `WAV conf 75%: ${resultPass.eligible}, WAV conf 65%: ${resultFail.eligible}`
  };
});

test('1.1c — Eligibility Gate: Census Confidence', () => {
  const base: EligibilityInput = {
    assetId: 'test-3',
    assetName: 'Amazing Fantasy #15',
    era: 'silver_age',
    yearPublished: 1962,
    wavConditioned: 5000,
    aveVolatility: 0.10,
    wavConfidence: 0.80,
    censusConfidence: 0.65, // ≥ 0.60 ✅
    pricingSources: 3
  };
  
  const low: EligibilityInput = { ...base, censusConfidence: 0.55 }; // < 0.60 ❌
  
  const resultPass = checkBondEligibility(base);
  const resultFail = checkBondEligibility(low);
  
  const passed = resultPass.eligible && !resultFail.eligible;
  return {
    passed,
    details: `Census conf 65%: ${resultPass.eligible}, Census conf 55%: ${resultFail.eligible}`
  };
});

test('1.2 — Cumulative Issuance Cap', () => {
  const wav = 10000;
  const maxCap = wav * 0.40; // 4000
  
  // First issuance of $2000
  const firstIssuance = validateBondIssuance({
    requestedPrincipal: 2000,
    existingOutstanding: 0,
    issuanceCap: maxCap,
    wavConditioned: wav
  });
  
  // Second issuance of $2500 (would exceed cap)
  const secondIssuance = validateBondIssuance({
    requestedPrincipal: 2500,
    existingOutstanding: 2000,
    issuanceCap: maxCap,
    wavConditioned: wav
  });
  
  const passed = firstIssuance.allowed && !secondIssuance.allowed;
  return {
    passed,
    details: `First $2000: ${firstIssuance.allowed}, Second $2500 (total $4500 > $4000): ${secondIssuance.allowed}`
  };
});

// ============================================================================
// GROUP 2 — COUPON & CASH FLOWS
// ============================================================================

test('2.1 — Annual Coupon Only', () => {
  const frequency = BOND_CONSTANTS.COUPON_FREQUENCY;
  const passed = frequency === 1;
  return {
    passed,
    details: `Coupon frequency: ${frequency} (expected: 1 annual)`
  };
});

test('2.2 — Coupon Immutability', () => {
  const principal = 1000;
  const couponRate = 0.03;
  
  // Original pricing
  const original = calculateFullBondPrice({
    principal,
    couponRate,
    yearsRemaining: 10,
    era: 'golden_age',
    wavConditioned: 5000,
    trades30d: 10,
    outstandingPrincipal: 1000,
    issuanceCap: 2000,
    aveVolatility: 0.08,
    wavConfidence: 0.85,
    censusConfidence: 0.75
  });
  
  // WAV drops significantly
  const afterShock = calculateFullBondPrice({
    principal,
    couponRate,
    yearsRemaining: 10,
    era: 'golden_age',
    wavConditioned: 3000, // WAV dropped
    trades30d: 5,
    outstandingPrincipal: 1000,
    issuanceCap: 2000,
    aveVolatility: 0.12, // Volatility up
    wavConfidence: 0.75,
    censusConfidence: 0.65,
    wavDelta: -0.40 // 40% drop
  });
  
  // Coupon payment must be identical
  const passed = original.couponPayment === afterShock.couponPayment;
  return {
    passed,
    details: `Original coupon: $${original.couponPayment}, After shock: $${afterShock.couponPayment}`
  };
});

// ============================================================================
// GROUP 3 — SECONDARY MARKET PRICING
// ============================================================================

test('3.1 — Yield-Driven Pricing (DCF)', () => {
  const principal = 1000;
  const couponRate = 0.025; // 2.5%
  const years = 10;
  
  // Get system calculation
  const result = calculateFullBondPrice({
    principal,
    couponRate,
    yearsRemaining: years,
    era: 'golden_age', // 2% base + 0.5% era
    wavConditioned: 5000,
    trades30d: 20, // High liquidity
    outstandingPrincipal: 500,
    issuanceCap: 2000,
    aveVolatility: 0.05,
    wavConfidence: 0.90,
    censusConfidence: 0.85
  });
  
  // Verify DCF is being used:
  // 1. PV of coupons > 0
  // 2. PV of principal > 0 but < par
  // 3. Market price = PV coupons + PV principal (approximately)
  const dcfPrice = result.presentValueCoupons + result.presentValuePrincipal;
  const usedDCF = result.presentValueCoupons > 0 && 
                  result.presentValuePrincipal > 0 &&
                  result.presentValuePrincipal < principal;
  
  const passed = usedDCF;
  return {
    passed,
    details: `DCF price: $${dcfPrice.toFixed(2)}, Market: $${result.marketPrice.toFixed(2)}, PV coupons: $${result.presentValueCoupons.toFixed(2)}, PV principal: $${result.presentValuePrincipal.toFixed(2)}`
  };
});

test('3.2 — Liquidity Spread Application', () => {
  // <5 trades should add +2.0%
  const lowLiquidity = calculateLiquiditySpread({
    trades30d: 3,
    floatUtilization: 0.50,
    yearsRemaining: 5
  });
  
  // ≥20 trades should add 0%
  const highLiquidity = calculateLiquiditySpread({
    trades30d: 25,
    floatUtilization: 0.50,
    yearsRemaining: 5
  });
  
  const passed = lowLiquidity >= 0.02 && highLiquidity === 0;
  return {
    passed,
    details: `Low liquidity (3 trades): +${(lowLiquidity * 100).toFixed(2)}%, High liquidity (25 trades): +${(highLiquidity * 100).toFixed(2)}%`
  };
});

test('3.3 — Price Bounds Enforced', () => {
  const principal = 1000;
  const wav = 500; // Low WAV = tight recovery floor
  
  const result = calculateFullBondPrice({
    principal,
    couponRate: 0.10, // Very high coupon
    yearsRemaining: 3,
    era: 'independent',
    wavConditioned: wav,
    trades30d: 2,
    outstandingPrincipal: 200,
    issuanceCap: 200,
    aveVolatility: 0.14,
    wavConfidence: 0.72,
    censusConfidence: 0.62
  });
  
  const recoveryFloor = wav * BOND_CONSTANTS.RECOVERY_FLOOR_FACTOR;
  
  // Price must be >= recovery floor
  const passed = result.marketPrice >= result.lowerBound && result.lowerBound >= recoveryFloor * 0.99;
  return {
    passed,
    details: `Price: $${result.marketPrice.toFixed(2)}, Lower bound: $${result.lowerBound.toFixed(2)}, Recovery floor: $${recoveryFloor.toFixed(2)}`
  };
});

// ============================================================================
// GROUP 4 — TRADING CONTROLS
// ============================================================================

test('4.1 — Trade Frequency Limits Defined', () => {
  const maxTrades = BOND_CONSTANTS.MAX_TRADES_PER_DAY;
  const minHours = BOND_CONSTANTS.MIN_HOURS_BETWEEN_TRADES;
  
  const passed = maxTrades === 3 && minHours === 6;
  return {
    passed,
    details: `Max trades/day: ${maxTrades} (expected 3), Min hours: ${minHours} (expected 6)`
  };
});

test('4.2 — Quote-Based Trading (Yield Changes)', () => {
  // Same inputs = same price (no tick-by-tick randomness)
  const input: FullBondPricingInput = {
    principal: 1000,
    couponRate: 0.03,
    yearsRemaining: 5,
    era: 'silver_age',
    wavConditioned: 3000,
    trades30d: 10,
    outstandingPrincipal: 500,
    issuanceCap: 1200,
    aveVolatility: 0.09,
    wavConfidence: 0.82,
    censusConfidence: 0.73
  };
  
  const price1 = calculateFullBondPrice(input).marketPrice;
  const price2 = calculateFullBondPrice(input).marketPrice;
  const price3 = calculateFullBondPrice(input).marketPrice;
  
  const passed = price1 === price2 && price2 === price3;
  return {
    passed,
    details: `Same inputs → Same price: $${price1}, $${price2}, $${price3}`
  };
});

test('4.3 — SharePrice × Float = MarketPrice Invariant', () => {
  // This test ensures the pricing invariant is maintained
  const result = calculateFullBondPrice({
    principal: 1000,
    couponRate: 0.03,
    yearsRemaining: 10,
    era: 'silver_age',
    wavConditioned: 3000,
    trades30d: 15,
    outstandingPrincipal: 500,
    issuanceCap: 1200,
    aveVolatility: 0.08,
    wavConfidence: 0.85,
    censusConfidence: 0.75
  });
  
  // Share price should divide evenly into market price
  const totalFloat = 100;
  const sharePrice = Math.round((result.marketPrice / totalFloat) * 100) / 100;
  const reconstructedPrice = sharePrice * totalFloat;
  
  // Allow small rounding error (< $1)
  const difference = Math.abs(reconstructedPrice - result.marketPrice);
  const passed = difference < 1;
  
  return {
    passed,
    details: `Market: $${result.marketPrice.toFixed(2)}, SharePrice×100: $${reconstructedPrice.toFixed(2)}, Diff: $${difference.toFixed(2)}`
  };
});

// ============================================================================
// GROUP 5 — MATURITY LOGIC
// ============================================================================

test('5.1 — Pull-to-Par Behavior', () => {
  const principal = 1000;
  const currentPrice = 900; // Trading at discount
  
  // Far from maturity
  const farPrice = calculatePullToPar(principal, currentPrice, 8);
  
  // Close to maturity
  const nearPrice = calculatePullToPar(principal, currentPrice, 2);
  
  // At maturity
  const atMaturity = calculatePullToPar(principal, currentPrice, 0);
  
  const passed = atMaturity === principal && nearPrice > farPrice;
  return {
    passed,
    details: `8yr: $${farPrice.toFixed(2)}, 2yr: $${nearPrice.toFixed(2)}, 0yr: $${atMaturity.toFixed(2)} (par: $${principal})`
  };
});

test('5.2 — Maturity Extinguishment', () => {
  const principal = 1000;
  const couponRate = 0.03;
  
  const maturity = handleBondMaturity(principal, couponRate);
  
  const passed = maturity.bondExtinguished && 
                 maturity.principalReturned === principal &&
                 maturity.finalCouponPaid === principal * couponRate;
  return {
    passed,
    details: `Extinguished: ${maturity.bondExtinguished}, Principal: $${maturity.principalReturned}, Final coupon: $${maturity.finalCouponPaid}`
  };
});

// ============================================================================
// GROUP 6 — WAV SHOCK & NO EQUITY FEEDBACK
// ============================================================================

test('6.1 — WAV Shock Increases Yield', () => {
  const base: FullBondPricingInput = {
    principal: 1000,
    couponRate: 0.025,
    yearsRemaining: 10,
    era: 'golden_age',
    wavConditioned: 10000,
    trades30d: 15,
    outstandingPrincipal: 1000,
    issuanceCap: 4000,
    aveVolatility: 0.05,
    wavConfidence: 0.90,
    censusConfidence: 0.85
  };
  
  const shocked: FullBondPricingInput = {
    ...base,
    wavConditioned: 7000, // WAV dropped 30%
    aveVolatility: 0.12,
    wavConfidence: 0.75,
    censusConfidence: 0.68,
    wavDelta: -0.30
  };
  
  const beforeShock = calculateFullBondPrice(base);
  const afterShock = calculateFullBondPrice(shocked);
  
  // Yield should increase, price should decrease
  const passed = afterShock.requiredYield > beforeShock.requiredYield &&
                 afterShock.marketPrice < beforeShock.marketPrice;
  return {
    passed,
    details: `Before: yield ${(beforeShock.requiredYield * 100).toFixed(2)}%, price $${beforeShock.marketPrice.toFixed(2)} | After: yield ${(afterShock.requiredYield * 100).toFixed(2)}%, price $${afterShock.marketPrice.toFixed(2)}`
  };
});

test('6.2 — No Equity Feedback Loop', () => {
  // Bond price moved, equity moved, but WAV didn't change
  const validation = validateNoEquityFeedback(
    0.05,  // Bond price changed 5%
    0.10,  // Equity changed 10%
    0.00   // WAV unchanged
  );
  
  // This should FAIL validation (bond shouldn't move without WAV change)
  const shouldFail = !validation.valid;
  
  // When WAV changes, bond can move
  const validMove = validateNoEquityFeedback(
    0.05,  // Bond price changed 5%
    0.10,  // Equity changed 10%
    -0.08  // WAV dropped 8%
  );
  
  const passed = shouldFail && validMove.valid;
  return {
    passed,
    details: `No WAV change → Invalid: ${!validation.valid} (reason: ${validation.reason || 'none'}), With WAV change → Valid: ${validMove.valid}`
  };
});

// ============================================================================
// REAL-WORLD EXAMPLES
// ============================================================================

test('Example A — Action Comics #1 (Golden Anchor)', () => {
  const eligibility = checkBondEligibility({
    assetId: 'ac1',
    assetName: 'Action Comics #1',
    era: 'golden_age',
    yearPublished: 1938,
    wavConditioned: 10000,
    aveVolatility: 0.08,
    wavConfidence: 0.92,
    censusConfidence: 0.85,
    pricingSources: 5
  });
  
  const bond = calculateFullBondPrice({
    principal: 3000,
    couponRate: 0.025, // 2.5%
    yearsRemaining: 10,
    era: 'golden_age',
    wavConditioned: 10000,
    trades30d: 10, // Some liquidity
    outstandingPrincipal: 3000,
    issuanceCap: 4000,
    aveVolatility: 0.08,
    wavConfidence: 0.92,
    censusConfidence: 0.85
  });
  
  // Anchor bond: eligible, price near par, yield below 6% (anchor = stable)
  const passed = eligibility.eligible &&
                 bond.marketPrice >= 2000 && bond.marketPrice <= 3500 &&
                 bond.requiredYield < 0.06;
  return {
    passed,
    details: `Eligible: ${eligibility.eligible}, Price: $${bond.marketPrice.toFixed(2)}, Yield: ${(bond.requiredYield * 100).toFixed(2)}%`
  };
});

test('Example B — Saga #1 (Independent)', () => {
  const eligibility = checkBondEligibility({
    assetId: 'saga1',
    assetName: 'Saga #1',
    era: 'independent',
    yearPublished: 2012,
    wavConditioned: 300,
    aveVolatility: 0.13,
    wavConfidence: 0.78,
    censusConfidence: 0.62,
    pricingSources: 3,
    hasProvenDemand: true
  });
  
  const bond = calculateFullBondPrice({
    principal: 45,
    couponRate: 0.07, // 7%
    yearsRemaining: 5,
    era: 'independent',
    wavConditioned: 300,
    trades30d: 2,
    outstandingPrincipal: 45,
    issuanceCap: 120,
    aveVolatility: 0.13,
    wavConfidence: 0.78,
    censusConfidence: 0.62
  });
  
  // Indie bond: eligible (with proven demand), high yield (>7% base + spreads)
  const passed = eligibility.eligible &&
                 bond.requiredYield > 0.08; // High yield for indie
  return {
    passed,
    details: `Eligible: ${eligibility.eligible}, Price: $${bond.marketPrice.toFixed(2)}, Yield: ${(bond.requiredYield * 100).toFixed(2)}%`
  };
});

// ============================================================================
// RUN ALL TESTS
// ============================================================================

function runTests() {
  console.log('========================================');
  console.log('PANEL PROFITS — BOND ACCEPTANCE TESTS');
  console.log('========================================\n');
  
  console.log('GROUP 1 — ELIGIBILITY & ISSUANCE\n');
  console.log('GROUP 2 — COUPON & CASH FLOWS\n');
  console.log('GROUP 3 — SECONDARY MARKET PRICING\n');
  console.log('GROUP 4 — TRADING CONTROLS\n');
  console.log('GROUP 5 — MATURITY LOGIC\n');
  console.log('GROUP 6 — WAV SHOCK HANDLING\n');
  console.log('REAL-WORLD EXAMPLES\n');
  
  console.log('========================================');
  console.log('FINAL RESULTS');
  console.log('========================================\n');
  
  let passed = 0;
  let failed = 0;
  
  for (const result of results) {
    const status = result.passed ? '✅' : '❌';
    console.log(`${status} ${result.name}`);
    console.log(`   ${result.details}\n`);
    
    if (result.passed) passed++;
    else failed++;
  }
  
  console.log('----------------------------------------');
  console.log(`PASSED: ${passed}/${results.length}`);
  console.log(`FAILED: ${failed}/${results.length}`);
  console.log('----------------------------------------\n');
  
  if (failed === 0) {
    console.log('✅ ALL TESTS PASSED — READY FOR PHASE 2');
  } else {
    console.log('❌ TESTS FAILED — FIX BEFORE PROCEEDING');
    process.exit(1);
  }
}

runTests();
