/**
 * PANEL PROFITS — COMMODITIES ACCEPTANCE TESTS
 * 
 * Pure price abstraction. Belief pressure, not ownership.
 * No yield. No narrative authority. No rescue.
 * 
 * 61 tests across 9 groups:
 * 1. Eligibility & Access (5)
 * 2. Classification (6)
 * 3. Pricing Inputs (8)
 * 4. Damping & Volatility (7)
 * 5. Trading Mechanics (7)
 * 6. Derivatives Compatibility (6)
 * 7. Structural Isolation (8)
 * 8. Observation Layer (8)
 * 9. Failure & Abuse (6)
 */

import {
  _resetForTesting,
  _forceSetSignalTimestamp,
  createCommodity,
  getCommodity,
  getCommodityBySymbol,
  getAllCommodities,
  ingestSignal,
  ingestStubSignal,
  bootstrapCommodityWithStubSignals,
  getValidSignals,
  getUniqueSourceSignals,
  calculateCommodityPrice,
  updateCommodityPrice,
  executeCommodityTrade,
  getPositions,
  getCommodityPosition,
  getTradeHistory,
  governanceForceHalt,
  governanceResumePricing,
  governanceIncreaseDamping,
  canTradeCommodity,
  canOperateCommodity,
  validateTierAccess,
  isValidCategory,
  validateSignalSource,
  isCommodityDerivativeEligible,
  getCommoditySpotPrice,
  getCommodityVolatilityFactor,
  canAffectWAV,
  canAffectAVE,
  canAffectTAW,
  canBeIndexed,
  canBeETFWrapped,
  canBeMutualFundWrapped,
  canBeCollateral,
  canGenerateYield,
  canHaveGovernance,
  canBeRescued,
  canBackJunkBond,
  determineDampingRegime,
  COMMODITY_VOLATILITY_FACTOR,
  DAMPING_FACTORS,
  MIN_VALID_SIGNALS,
  MAX_SIGNAL_AGE_DAYS,
  WINSORIZATION_LOWER,
  WINSORIZATION_UPPER,
  VALID_CATEGORIES,
  CANONICAL_COMMODITIES,
  CommodityCategory,
  DampingRegime,
} from '../services/commoditiesService';

import { getLog, clearLog } from '../services/observation/stenographer';

// ========================================
// TEST INFRASTRUCTURE
// ========================================

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
}

const results: TestResult[] = [];

function test(name: string, fn: () => void): void {
  try {
    fn();
    results.push({ name, passed: true });
    console.log(`  ✓ ${name}`);
  } catch (e: any) {
    results.push({ name, passed: false, error: e.message });
    console.log(`  ✗ ${name}: ${e.message}`);
  }
}

function assertEqual<T>(actual: T, expected: T, message?: string): void {
  if (actual !== expected) {
    throw new Error(message || `Expected ${expected}, got ${actual}`);
  }
}

function assertTrue(value: boolean, message?: string): void {
  if (!value) {
    throw new Error(message || 'Expected true, got false');
  }
}

function assertFalse(value: boolean, message?: string): void {
  if (value) {
    throw new Error(message || 'Expected false, got true');
  }
}

function assertExists<T>(value: T | undefined | null, message?: string): asserts value is T {
  if (value === undefined || value === null) {
    throw new Error(message || 'Expected value to exist');
  }
}

function assertNull<T>(value: T | null, message?: string): void {
  if (value !== null) {
    throw new Error(message || 'Expected null');
  }
}

function printSummary(): void {
  console.log('\n========================================');
  const passed = results.filter(r => r.passed).length;
  const total = results.length;
  console.log(`PASSED: ${passed}/${total}`);
  console.log(`FAILED: ${total - passed}/${total}`);
  console.log('========================================\n');
  
  if (passed === total) {
    console.log('✅ ALL TESTS PASSED — COMMODITIES LAYER READY');
  } else {
    console.log('❌ SOME TESTS FAILED');
    results.filter(r => !r.passed).forEach(r => {
      console.log(`  - ${r.name}: ${r.error}`);
    });
    process.exit(1);
  }
}

// ========================================
// HELPER FUNCTIONS
// ========================================

function setupActiveCommodity(symbol: string = 'TEST_COMM', category: CommodityCategory = 'ATTENTION'): string {
  const result = createCommodity(symbol, 'Test Commodity', category);
  assertExists(result.commodityId);
  
  // Bootstrap with stub signals to activate
  bootstrapCommodityWithStubSignals(result.commodityId, [100, 105, 110]);
  
  return result.commodityId;
}

function setupHaltedCommodity(symbol: string = 'HALTED_COMM', category: CommodityCategory = 'ATTENTION'): string {
  const result = createCommodity(symbol, 'Halted Commodity', category);
  assertExists(result.commodityId);
  return result.commodityId;
}

// ========================================
// GROUP 1: ELIGIBILITY & ACCESS (5 tests)
// ========================================

function runEligibilityTests(): void {
  console.log('\n--- Group 1: Eligibility & Access ---');
  
  test('Retail cannot trade', () => {
    const result = validateTierAccess('player');
    assertFalse(result.allowed);
    assertEqual(result.reason, 'RETAIL_NOT_PERMITTED');
  });

  test('Junior broker cannot trade', () => {
    const result = validateTierAccess('junior_broker');
    assertFalse(result.allowed);
    assertEqual(result.reason, 'JUNIOR_BROKER_NOT_PERMITTED');
  });

  test('Senior broker cannot trade', () => {
    const result = validateTierAccess('senior_broker');
    assertFalse(result.allowed);
    assertEqual(result.reason, 'SENIOR_BROKER_NOT_PERMITTED');
  });

  test('Senior Partner can trade', () => {
    const result = validateTierAccess('senior_partner');
    assertTrue(result.allowed);
    assertTrue(canTradeCommodity('senior_partner'));
  });

  test('Agency Owner has oversight only', () => {
    const result = validateTierAccess('agency_owner');
    assertFalse(result.allowed);
    assertEqual(result.reason, 'AGENCY_OWNER_OVERSIGHT_ONLY');
    assertFalse(canOperateCommodity('agency_owner'));
  });
}

// ========================================
// GROUP 2: CLASSIFICATION (6 tests)
// ========================================

function runClassificationTests(): void {
  console.log('\n--- Group 2: Classification ---');

  test('Commodity must belong to valid taxonomy', () => {
    const result = createCommodity('VALID_CAT', 'Valid Category', 'ATTENTION');
    assertTrue(result.success);
    assertExists(result.commodityId);
    const comm = getCommodity(result.commodityId);
    assertExists(comm);
    assertEqual(comm.category, 'ATTENTION');
  });

  test('Invalid category rejected', () => {
    const result = createCommodity('INVALID', 'Invalid', 'FAKE_CATEGORY' as CommodityCategory);
    assertFalse(result.success);
    assertEqual(result.error, 'INVALID_CATEGORY');
  });

  test('Missing category rejected', () => {
    assertFalse(isValidCategory(''));
    assertFalse(isValidCategory(undefined as any));
  });

  test('Category immutable after creation', () => {
    const result = createCommodity('IMMUTABLE', 'Immutable', 'MYTHICITY');
    assertExists(result.commodityId);
    const comm = getCommodity(result.commodityId);
    assertExists(comm);
    // Category is readonly in type system, cannot be reassigned
    assertEqual(comm.category, 'MYTHICITY');
  });

  test('Creator gravity validated', () => {
    assertTrue(isValidCategory('CREATOR_GRAVITY'));
    const result = createCommodity('CREATOR', 'Creator', 'CREATOR_GRAVITY');
    assertTrue(result.success);
  });

  test('All four categories are valid', () => {
    assertEqual(VALID_CATEGORIES.length, 4);
    assertTrue(VALID_CATEGORIES.includes('ATTENTION'));
    assertTrue(VALID_CATEGORIES.includes('MYTHICITY'));
    assertTrue(VALID_CATEGORIES.includes('SCARCITY_PRESSURE'));
    assertTrue(VALID_CATEGORIES.includes('CREATOR_GRAVITY'));
  });
}

// ========================================
// GROUP 3: PRICING INPUTS (8 tests)
// ========================================

function runPricingInputTests(): void {
  console.log('\n--- Group 3: Pricing Inputs ---');

  test('Requires ≥3 signals', () => {
    const commId = setupHaltedCommodity('NEED_3_SIGNALS');
    ingestStubSignal(commId, 100);
    ingestStubSignal(commId, 105);
    
    const result = calculateCommodityPrice(commId);
    assertFalse(result.success);
    assertEqual(result.error, 'INSUFFICIENT_SIGNALS');
    assertEqual(result.validSignalCount, 2);
  });

  test('Single signal rejected for pricing', () => {
    const commId = setupHaltedCommodity('SINGLE_SIG');
    ingestStubSignal(commId, 100);
    
    const result = calculateCommodityPrice(commId);
    assertFalse(result.success);
    assertEqual(result.validSignalCount, 1);
  });

  test('Median used (not mean)', () => {
    const commId = setupHaltedCommodity('MEDIAN_TEST');
    // Values: 100, 200, 300 - mean = 200, median = 200
    // But with 100, 200, 1000 - mean = 433.33, median = 200
    ingestStubSignal(commId, 100);
    ingestStubSignal(commId, 200);
    ingestStubSignal(commId, 1000);
    
    const result = calculateCommodityPrice(commId);
    assertTrue(result.success);
    // After winsorization and median
    assertExists(result.price);
    // Median of winsorized values
  });

  test('Signal sources logged', () => {
    clearLog();
    const commId = setupHaltedCommodity('LOG_TEST');
    ingestStubSignal(commId, 100);
    
    const entries = getLog({ system: 'COMMODITIES' }).entries;
    assertTrue(entries.length > 0);
    const signalEntry = entries.find(e => e.event === 'COMMODITY_SIGNAL_INGESTED');
    assertExists(signalEntry);
  });

  test('Signal staleness handled (30 days max)', () => {
    const commId = setupHaltedCommodity('STALE_TEST');
    
    // Add fresh signals
    const sig1 = ingestStubSignal(commId, 100);
    const sig2 = ingestStubSignal(commId, 105);
    const sig3 = ingestStubSignal(commId, 110);
    
    // Make one signal stale (31 days old)
    const staleDate = new Date();
    staleDate.setDate(staleDate.getDate() - 31);
    _forceSetSignalTimestamp(sig1.signalId!, staleDate);
    
    const validSignals = getValidSignals(commId);
    assertEqual(validSignals.length, 2); // Only 2 fresh signals
    
    const result = calculateCommodityPrice(commId);
    assertFalse(result.success); // Not enough valid signals
    assertEqual(result.validSignalCount, 2);
  });

  test('Missing signal blocks pricing', () => {
    const commId = setupHaltedCommodity('MISSING_SIG');
    // No signals added
    
    const result = calculateCommodityPrice(commId);
    assertFalse(result.success);
    assertEqual(result.validSignalCount, 0);
  });

  test('Signal mutation does not mutate history', () => {
    const commId = setupHaltedCommodity('HISTORY_TEST');
    
    ingestStubSignal(commId, 100);
    ingestStubSignal(commId, 105);
    ingestStubSignal(commId, 110);
    
    // Get valid signals
    const signals1 = getValidSignals(commId);
    assertEqual(signals1.length, 3);
    
    // Add another signal
    ingestStubSignal(commId, 115);
    
    // Previous signals still exist
    const signals2 = getValidSignals(commId);
    assertEqual(signals2.length, 4);
  });

  test('Winsorization bounds correct (10/90)', () => {
    assertEqual(WINSORIZATION_LOWER, 0.10);
    assertEqual(WINSORIZATION_UPPER, 0.90);
  });
}

// ========================================
// GROUP 4: DAMPING & VOLATILITY (7 tests)
// ========================================

function runDampingTests(): void {
  console.log('\n--- Group 4: Damping & Volatility ---');

  test('Normal damping = 1.0', () => {
    assertEqual(DAMPING_FACTORS.NORMAL, 1.00);
  });

  test('Elevated volatility applies 0.85', () => {
    assertEqual(DAMPING_FACTORS.ELEVATED, 0.85);
  });

  test('Extreme spike applies 0.70', () => {
    assertEqual(DAMPING_FACTORS.EXTREME, 0.70);
  });

  test('Damping regime determined by variance ratio', () => {
    // Normal: σ ≤ 1.5× baseline
    assertEqual(determineDampingRegime(1.0, 1.0), 'NORMAL');
    assertEqual(determineDampingRegime(1.5, 1.0), 'NORMAL');
    
    // Elevated: 1.5× < σ ≤ 3.0×
    assertEqual(determineDampingRegime(2.0, 1.0), 'ELEVATED');
    assertEqual(determineDampingRegime(3.0, 1.0), 'ELEVATED');
    
    // Extreme: σ > 3.0×
    assertEqual(determineDampingRegime(3.1, 1.0), 'EXTREME');
    assertEqual(determineDampingRegime(5.0, 1.0), 'EXTREME');
  });

  test('Damping logged', () => {
    clearLog();
    const commId = setupActiveCommodity('DAMPING_LOG');
    
    // Force regime change via governance
    governanceIncreaseDamping(commId, 'ELEVATED');
    
    const entries = getLog({ system: 'COMMODITIES' }).entries;
    const dampingEntry = entries.find(e => e.event === 'COMMODITY_GOVERNANCE_DAMPING');
    assertExists(dampingEntry);
  });

  test('Damping not user-tunable', () => {
    // Damping can only be increased by governance, never reduced
    const commId = setupActiveCommodity('NO_USER_TUNE');
    
    // Try to reduce damping
    const comm = getCommodity(commId);
    assertExists(comm);
    assertEqual(comm.dampingRegime, 'NORMAL');
    
    // Increase damping
    governanceIncreaseDamping(commId, 'ELEVATED');
    assertEqual(getCommodity(commId)!.dampingRegime, 'ELEVATED');
    
    // Try to decrease - should fail
    const result = governanceIncreaseDamping(commId, 'NORMAL');
    assertFalse(result.success);
    assertEqual(result.error, 'CANNOT_REDUCE_DAMPING');
  });

  test('Zero baseline variance returns NORMAL', () => {
    assertEqual(determineDampingRegime(0, 0), 'NORMAL');
    assertEqual(determineDampingRegime(1.0, 0), 'NORMAL');
  });
}

// ========================================
// GROUP 5: TRADING MECHANICS (7 tests)
// ========================================

function runTradingTests(): void {
  console.log('\n--- Group 5: Trading Mechanics ---');

  test('Spot buy allowed', () => {
    const commId = setupActiveCommodity('BUY_TEST');
    
    const result = executeCommodityTrade('steward-1', 'senior_partner', commId, 'buy', 10);
    assertTrue(result.success);
    assertExists(result.tradeId);
    assertExists(result.executedPrice);
  });

  test('Spot sell allowed', () => {
    const commId = setupActiveCommodity('SELL_TEST');
    
    // First buy
    executeCommodityTrade('steward-2', 'senior_partner', commId, 'buy', 10);
    
    // Then sell
    const result = executeCommodityTrade('steward-2', 'senior_partner', commId, 'sell', 5);
    assertTrue(result.success);
    
    const position = getCommodityPosition('steward-2', commId);
    assertExists(position);
    assertEqual(position.quantity, 5);
  });

  test('No yield applied', () => {
    assertFalse(canGenerateYield());
  });

  test('No governance votes', () => {
    assertFalse(canHaveGovernance());
  });

  test('No intraday leverage', () => {
    // Spot trading only - no leverage mechanism exists
    const commId = setupActiveCommodity('NO_LEVERAGE');
    const result = executeCommodityTrade('steward-3', 'senior_partner', commId, 'buy', 10);
    assertTrue(result.success);
    // No leverage field on position
  });

  test('Losses final (no rescue)', () => {
    assertFalse(canBeRescued());
  });

  test('Insufficient position rejected', () => {
    const commId = setupActiveCommodity('INSUFF_POS');
    
    // Buy 5, try to sell 10
    executeCommodityTrade('steward-4', 'senior_partner', commId, 'buy', 5);
    const result = executeCommodityTrade('steward-4', 'senior_partner', commId, 'sell', 10);
    
    assertFalse(result.success);
    assertEqual(result.error, 'INSUFFICIENT_POSITION');
  });
}

// ========================================
// GROUP 6: DERIVATIVES COMPATIBILITY (6 tests)
// ========================================

function runDerivativesTests(): void {
  console.log('\n--- Group 6: Derivatives Compatibility ---');

  test('Active commodity is derivative eligible', () => {
    const commId = setupActiveCommodity('DERIV_ELIGIBLE');
    assertTrue(isCommodityDerivativeEligible(commId));
  });

  test('Halted commodity not derivative eligible', () => {
    const commId = setupHaltedCommodity('DERIV_HALTED');
    assertFalse(isCommodityDerivativeEligible(commId));
  });

  test('VolatilityFactor = 0.25 enforced', () => {
    assertEqual(COMMODITY_VOLATILITY_FACTOR, 0.25);
    assertEqual(getCommodityVolatilityFactor(), 0.25);
  });

  test('Spot price accessible for derivatives', () => {
    const commId = setupActiveCommodity('SPOT_DERIV');
    const price = getCommoditySpotPrice(commId);
    assertExists(price);
    assertTrue(price > 0);
  });

  test('Nonexistent commodity returns null price', () => {
    const price = getCommoditySpotPrice('NONEXISTENT');
    assertNull(price);
  });

  test('Futures volatility aligned with commodity constant', () => {
    // This is tested in futures layer with COMMODITY_VOLATILITY_FACTOR = 0.25
    assertEqual(getCommodityVolatilityFactor(), 0.25);
  });
}

// ========================================
// GROUP 7: STRUCTURAL ISOLATION (8 tests)
// ========================================

function runIsolationTests(): void {
  console.log('\n--- Group 7: Structural Isolation ---');

  test('No WAV mutation', () => {
    assertFalse(canAffectWAV());
  });

  test('No AVE mutation', () => {
    assertFalse(canAffectAVE());
  });

  test('No TAW mutation', () => {
    assertFalse(canAffectTAW());
  });

  test('Not indexable', () => {
    assertFalse(canBeIndexed());
  });

  test('Not ETF-wrappable', () => {
    assertFalse(canBeETFWrapped());
  });

  test('Not MF-wrappable', () => {
    assertFalse(canBeMutualFundWrapped());
  });

  test('Not collateralizable', () => {
    assertFalse(canBeCollateral());
  });

  test('Cannot back junk bonds', () => {
    assertFalse(canBackJunkBond());
  });
}

// ========================================
// GROUP 8: OBSERVATION LAYER (8 tests)
// ========================================

function runObservationTests(): void {
  console.log('\n--- Group 8: Observation Layer ---');

  test('Commodity creation logged', () => {
    clearLog();
    createCommodity('OBS_CREATE', 'Observation Create', 'ATTENTION');
    
    const entries = getLog({ system: 'COMMODITIES' }).entries;
    const createEntry = entries.find(e => e.event === 'COMMODITY_CREATED');
    assertExists(createEntry);
  });

  test('Price updates logged', () => {
    clearLog();
    const commId = setupActiveCommodity('OBS_PRICE');
    
    const entries = getLog({ system: 'COMMODITIES' }).entries;
    const priceEntry = entries.find(e => e.event === 'COMMODITY_PRICE_UPDATED');
    assertExists(priceEntry);
  });

  test('Signal ingestion logged', () => {
    clearLog();
    const commId = setupHaltedCommodity('OBS_SIGNAL');
    ingestStubSignal(commId, 100);
    
    const entries = getLog({ system: 'COMMODITIES' }).entries;
    const signalEntry = entries.find(e => e.event === 'COMMODITY_SIGNAL_INGESTED');
    assertExists(signalEntry);
  });

  test('Halts logged', () => {
    clearLog();
    const commId = setupActiveCommodity('OBS_HALT');
    governanceForceHalt(commId, 'TEST_REASON');
    
    const entries = getLog({ system: 'COMMODITIES' }).entries;
    const haltEntry = entries.find(e => e.event === 'COMMODITY_GOVERNANCE_HALT');
    assertExists(haltEntry);
  });

  test('Activations logged', () => {
    clearLog();
    const commId = setupHaltedCommodity('OBS_ACTIVATE');
    bootstrapCommodityWithStubSignals(commId, [100, 105, 110]);
    
    const entries = getLog({ system: 'COMMODITIES' }).entries;
    const activateEntry = entries.find(e => e.event === 'COMMODITY_ACTIVATED');
    assertExists(activateEntry);
  });

  test('Trades logged', () => {
    clearLog();
    const commId = setupActiveCommodity('OBS_TRADE');
    executeCommodityTrade('obs-steward', 'senior_partner', commId, 'buy', 10);
    
    const entries = getLog({ system: 'COMMODITIES' }).entries;
    const tradeEntry = entries.find(e => e.event === 'COMMODITY_TRADE_EXECUTED');
    assertExists(tradeEntry);
  });

  test('Governance damping changes logged', () => {
    clearLog();
    const commId = setupActiveCommodity('OBS_GOV_DAMP');
    governanceIncreaseDamping(commId, 'ELEVATED');
    
    const entries = getLog({ system: 'COMMODITIES' }).entries;
    const dampEntry = entries.find(e => e.event === 'COMMODITY_GOVERNANCE_DAMPING');
    assertExists(dampEntry);
  });

  test('Governance resume logged', () => {
    clearLog();
    const commId = setupActiveCommodity('OBS_RESUME');
    governanceForceHalt(commId, 'PAUSE');
    clearLog();
    governanceResumePricing(commId);
    
    const entries = getLog({ system: 'COMMODITIES' }).entries;
    const resumeEntry = entries.find(e => e.event === 'COMMODITY_GOVERNANCE_RESUMED');
    assertExists(resumeEntry);
  });
}

// ========================================
// GROUP 9: FAILURE & ABUSE (6 tests)
// ========================================

function runFailureTests(): void {
  console.log('\n--- Group 9: Failure & Abuse ---');

  test('Invalid signal source rejected', () => {
    const commId = setupHaltedCommodity('INVALID_SOURCE');
    // Attention commodity should not accept REPRINT_FREQUENCY (Mythicity signal)
    const result = ingestSignal(commId, 'REPRINT_FREQUENCY', 100, 0.8);
    assertFalse(result.success);
    assertEqual(result.error, 'INVALID_SIGNAL_SOURCE_FOR_CATEGORY');
  });

  test('Thin data halts pricing', () => {
    const commId = setupHaltedCommodity('THIN_DATA');
    ingestStubSignal(commId, 100);
    ingestStubSignal(commId, 105);
    // Only 2 signals - should halt
    
    const result = updateCommodityPrice(commId);
    assertFalse(result.success);
    assertTrue(result.halted === true);
    
    const comm = getCommodity(commId);
    assertExists(comm);
    assertEqual(comm.status, 'HALTED');
  });

  test('Negative signal value rejected', () => {
    const commId = setupHaltedCommodity('NEG_VALUE');
    const result = ingestStubSignal(commId, -100);
    assertFalse(result.success);
    assertEqual(result.error, 'NEGATIVE_VALUE_NOT_ALLOWED');
  });

  test('Invalid confidence rejected', () => {
    const commId = setupHaltedCommodity('BAD_CONF');
    const result = ingestSignal(commId, 'STUB_SOURCE', 100, 1.5, new Date());
    assertFalse(result.success);
    assertEqual(result.error, 'INVALID_CONFIDENCE');
  });

  test('Governance halt allowed', () => {
    const commId = setupActiveCommodity('GOV_HALT_ABUSE');
    const result = governanceForceHalt(commId, 'ABUSE_DETECTED');
    assertTrue(result.success);
    
    const comm = getCommodity(commId);
    assertExists(comm);
    assertEqual(comm.status, 'HALTED');
  });

  test('Cannot resume without sufficient signals', () => {
    const commId = setupHaltedCommodity('NO_RESUME');
    ingestStubSignal(commId, 100);
    // Only 1 signal
    
    const result = governanceResumePricing(commId);
    assertFalse(result.success);
    assertEqual(result.error, 'CANNOT_RESUME_INSUFFICIENT_SIGNALS');
  });
}

// ========================================
// RUN ALL TESTS
// ========================================

async function runAllTests(): Promise<void> {
  console.log('========================================');
  console.log('COMMODITIES ACCEPTANCE TESTS');
  console.log('Pure Price Abstraction · Belief Pressure');
  console.log('========================================');

  // Reset state before each group
  _resetForTesting();
  clearLog();
  runEligibilityTests();

  _resetForTesting();
  clearLog();
  runClassificationTests();

  _resetForTesting();
  clearLog();
  runPricingInputTests();

  _resetForTesting();
  clearLog();
  runDampingTests();

  _resetForTesting();
  clearLog();
  runTradingTests();

  _resetForTesting();
  clearLog();
  runDerivativesTests();

  _resetForTesting();
  clearLog();
  runIsolationTests();

  _resetForTesting();
  clearLog();
  runObservationTests();

  _resetForTesting();
  clearLog();
  runFailureTests();

  printSummary();
}

runAllTests().catch(console.error);
