/**
 * PANEL PROFITS — EXOTICS v2 ACCEPTANCE TESTS
 * 
 * Price-based structured derivatives built on Options, Futures, and Commodities.
 * No narrative resolution. No prediction markets. No belief markets.
 * 
 * INSTRUMENTS:
 * - Option-on-Future (OOF)
 * - Correlation Spreads
 * - Calendar Structures
 * - Volatility Expressions
 * 
 * ~75 tests across 10 groups
 */

import {
  ExoticV2Error,
  clearAllRegistries,
  depositCash,
  getCashBalance,
  canExecuteExotic,
  canApproveExotic,
  validateTier,
  isForbiddenExoticType,
  guardForbiddenFeature,
  getAssetClass,
  validateAssetClassMatch,
  isValidExpirationBucket,
  validateSameBucket,
  canAffectWAV,
  canAffectAVE,
  canAffectTAW,
  canAffectEquityPricing,
  canAffectBondPricing,
  canAffectCommoditySignals,
  canBeIndexed,
  canBeWrapped,
  canBeCollateralized,
  canMintYield,
  canGenerateSignals,
  getOOFVolatility,
  calculateOOFMargin,
  calculateCorrelationMargin,
  calculateCalendarMargin,
  calculateVolatilityMargin,
  getTotalExposure,
  validateExposureCap,
  createOptionOnFuture,
  getOOF,
  getAllOOFs,
  createCorrelationSpread,
  getCorrelationSpread,
  getAllCorrelationSpreads,
  updateCorrelationPrices,
  createCalendarStructure,
  getCalendarStructure,
  getAllCalendarStructures,
  createVolatilityExpression,
  getVolatilityExpression,
  getAllVolatilityExpressions,
  liquidateStructure,
  liquidateLegCollapse,
  settleStructure,
  expireStructure,
  triggerMarginCall,
  resolveMarginCall,
  getAllStructures,
  getActiveStructureCount,
  EXPIRATION_BUCKETS,
  OOF_CONTRACT_SIZE,
  FORBIDDEN_EXOTIC_TYPES,
} from '../services/exoticsV2Service';

import { VOLATILITY_FACTORS } from '../services/futuresService';
import { MAX_EXPOSURE_PER_PARTNER } from '../services/optionsService';
import { getLog, clearLog } from '../services/observation/stenographer';

// ========================================
// TEST HARNESS
// ========================================

let passed = 0;
let failed = 0;
const failures: string[] = [];

function assert(condition: boolean, testName: string): void {
  if (condition) {
    passed++;
    console.log(`  ✓ ${testName}`);
  } else {
    failed++;
    failures.push(testName);
    console.log(`  ✗ ${testName}`);
  }
}

function assertApprox(actual: number, expected: number, tolerance: number, testName: string): void {
  const diff = Math.abs(actual - expected);
  assert(diff <= tolerance, `${testName} (got ${actual}, expected ${expected})`);
}

function group(name: string): void {
  console.log(`\n${name}`);
  console.log('─'.repeat(40));
}

// ========================================
// GROUP 1 — ELIGIBILITY & ROLE GATING (10 tests)
// ========================================

function testGroup1_Gating(): void {
  group('GROUP 1 — ELIGIBILITY & ROLE GATING');
  clearAllRegistries();
  clearLog();
  
  assert(canExecuteExotic('senior_partner') === true, 'Senior Partner can execute');
  assert(canExecuteExotic('agency_owner') === false, 'Agency Owner cannot execute (oversight only)');
  assert(canExecuteExotic('senior_broker') === false, 'Senior Broker cannot execute');
  assert(canExecuteExotic('junior_broker') === false, 'Junior Broker cannot execute');
  assert(canExecuteExotic('player') === false, 'Player cannot execute');
  
  assert(canApproveExotic('agency_owner') === true, 'Agency Owner can approve');
  assert(canApproveExotic('senior_partner') === false, 'Senior Partner cannot approve');
  
  const tierOk = validateTier('senior_partner');
  assert(tierOk.success === true, 'Senior Partner tier validates');
  
  const tierFail = validateTier('senior_broker');
  assert(tierFail.success === false, 'Senior Broker tier fails validation');
  assert(tierFail.error === ExoticV2Error.TIER_INSUFFICIENT, 'Correct error code for tier');
}

// ========================================
// GROUP 2 — FORBIDDEN FEATURES (8 tests)
// ========================================

function testGroup2_ForbiddenFeatures(): void {
  group('GROUP 2 — FORBIDDEN FEATURES');
  clearAllRegistries();
  
  assert(isForbiddenExoticType('narrative') === true, 'Narrative type forbidden');
  assert(isForbiddenExoticType('prediction') === true, 'Prediction type forbidden');
  assert(isForbiddenExoticType('binary_outcome') === true, 'Binary outcome forbidden');
  assert(isForbiddenExoticType('event_resolution') === true, 'Event resolution forbidden');
  assert(isForbiddenExoticType('belief_market') === true, 'Belief market forbidden');
  
  assert(isForbiddenExoticType('option_on_future') === false, 'OOF is allowed');
  
  const guardResult = guardForbiddenFeature('prediction');
  assert(guardResult.success === false, 'Guard blocks prediction');
  assert(guardResult.error === ExoticV2Error.FEATURE_FORBIDDEN_BY_GOVERNANCE, 'Correct governance error');
}

// ========================================
// GROUP 3 — ASSET CLASS VALIDATION (8 tests)
// ========================================

function testGroup3_AssetClassValidation(): void {
  group('GROUP 3 — ASSET CLASS VALIDATION');
  clearAllRegistries();
  
  assert(getAssetClass('common_stock') === 'equity', 'Common stock is equity');
  assert(getAssetClass('variant_stock') === 'equity', 'Variant stock is equity');
  assert(getAssetClass('preferred_stock') === 'equity', 'Preferred stock is equity');
  assert(getAssetClass('equity_index') === 'index', 'Equity index is index');
  assert(getAssetClass('commodity') === 'commodity', 'Commodity recognized');
  
  const matchOk = validateAssetClassMatch('equity', 'equity');
  assert(matchOk.success === true, 'Same class match succeeds');
  
  const matchFail = validateAssetClassMatch('equity', 'commodity');
  assert(matchFail.success === false, 'Cross-class match fails');
  assert(matchFail.error === ExoticV2Error.CROSS_CLASS_FORBIDDEN, 'Correct error for cross-class');
}

// ========================================
// GROUP 4 — EXPIRATION BUCKET VALIDATION (6 tests)
// ========================================

function testGroup4_ExpirationBuckets(): void {
  group('GROUP 4 — EXPIRATION BUCKET VALIDATION');
  clearAllRegistries();
  
  assert(isValidExpirationBucket(30) === true, '30-day bucket valid');
  assert(isValidExpirationBucket(90) === true, '90-day bucket valid');
  assert(isValidExpirationBucket(180) === true, '180-day bucket valid');
  assert(isValidExpirationBucket(365) === true, '365-day bucket valid');
  assert(isValidExpirationBucket(45) === false, '45-day bucket invalid');
  
  const bucketMatch = validateSameBucket(90, 90);
  assert(bucketMatch.success === true, 'Same bucket match succeeds');
  
  const bucketFail = validateSameBucket(30, 90);
  assert(bucketFail.success === false, 'Cross-bucket fails');
  assert(bucketFail.error === ExoticV2Error.CROSS_BUCKET_FORBIDDEN, 'Correct error for cross-bucket');
}

// ========================================
// GROUP 5 — OPTION-ON-FUTURE (OOF) (12 tests)
// ========================================

function testGroup5_OOF(): void {
  group('GROUP 5 — OPTION-ON-FUTURE (OOF)');
  clearAllRegistries();
  
  const volatility = getOOFVolatility('common_stock');
  assert(volatility === VOLATILITY_FACTORS.common_stock, 'OOF volatility inherited from futures (common)');
  
  const volCommodity = getOOFVolatility('commodity');
  assert(volCommodity === 0.25, 'OOF volatility for commodity is 0.25');
  
  depositCash('partner-oof-001', 50000);
  
  const oofResult = createOptionOnFuture({
    tier: 'senior_partner',
    futuresContractId: 'FUT-001',
    futuresUnderlyingType: 'common_stock',
    futuresCurrentPrice: 100,
    futuresExpirationDays: 90,
    optionType: 'call',
    strikePrice: 105,
    stewardId: 'partner-oof-001',
  });
  
  assert(oofResult.success === true, 'OOF created successfully');
  assert(oofResult.data?.type === 'option_on_future', 'OOF type correct');
  assert(oofResult.data?.volatility === 0.20, 'OOF inherited volatility 0.20');
  assert(oofResult.data?.expirationDays === 90, 'OOF expiration bucket correct');
  assert(oofResult.data?.optionType === 'call', 'OOF option type correct');
  assert(oofResult.data?.notionalValue === 100 * OOF_CONTRACT_SIZE, 'OOF notional calculated');
  
  const retrieved = getOOF(oofResult.data!.id);
  assert(retrieved !== undefined, 'OOF retrievable');
  
  const allOOFs = getAllOOFs();
  assert(allOOFs.length === 1, 'Registry has 1 OOF');
  
  const oofFailTier = createOptionOnFuture({
    tier: 'senior_broker',
    futuresContractId: 'FUT-002',
    futuresUnderlyingType: 'common_stock',
    futuresCurrentPrice: 100,
    futuresExpirationDays: 90,
    optionType: 'put',
    strikePrice: 95,
    stewardId: 'broker-001',
  });
  assert(oofFailTier.success === false, 'OOF fails for non-Senior Partner');
  assert(oofFailTier.error === ExoticV2Error.TIER_INSUFFICIENT, 'Correct tier error');
}

// ========================================
// GROUP 6 — CORRELATION SPREADS (10 tests)
// ========================================

function testGroup6_CorrelationSpreads(): void {
  group('GROUP 6 — CORRELATION SPREADS');
  clearAllRegistries();
  
  depositCash('partner-corr-001', 50000);
  
  const spreadResult = createCorrelationSpread({
    tier: 'senior_partner',
    legA: {
      assetId: 'STOCK-A',
      assetClass: 'equity',
      entryPrice: 100,
      direction: 'long',
    },
    legB: {
      assetId: 'STOCK-B',
      assetClass: 'equity',
      entryPrice: 80,
      direction: 'short',
    },
    expirationDays: 90,
    stewardId: 'partner-corr-001',
  });
  
  assert(spreadResult.success === true, 'Correlation spread created');
  assert(spreadResult.data?.type === 'correlation_spread', 'Spread type correct');
  assert(spreadResult.data?.assetClass === 'equity', 'Asset class captured');
  assert(spreadResult.data?.cumulativePnL === 0, 'Initial PnL is zero');
  
  const updateResult = updateCorrelationPrices(
    spreadResult.data!.id,
    110,
    75
  );
  assert(updateResult.success === true, 'Price update succeeded');
  
  const pnl = updateResult.data!.cumulativePnL;
  const expectedPnl = ((110 - 100) * 1 - (75 - 80) * -1) * OOF_CONTRACT_SIZE;
  assertApprox(pnl, expectedPnl, 0.01, 'PnL calculation correct (ΔA - ΔB)');
  
  const crossClassFail = createCorrelationSpread({
    tier: 'senior_partner',
    legA: { assetId: 'EQ-1', assetClass: 'equity', entryPrice: 50, direction: 'long' },
    legB: { assetId: 'COMM-1', assetClass: 'commodity', entryPrice: 50, direction: 'short' },
    expirationDays: 90,
    stewardId: 'partner-corr-001',
  });
  assert(crossClassFail.success === false, 'Cross-class spread rejected');
  assert(crossClassFail.error === ExoticV2Error.CROSS_CLASS_FORBIDDEN, 'Correct cross-class error');
  
  const allSpreads = getAllCorrelationSpreads();
  assert(allSpreads.length === 1, 'Registry has 1 spread');
}

// ========================================
// GROUP 7 — CALENDAR STRUCTURES (10 tests)
// ========================================

function testGroup7_CalendarStructures(): void {
  group('GROUP 7 — CALENDAR STRUCTURES');
  clearAllRegistries();
  
  depositCash('partner-cal-001', 50000);
  
  const calendarResult = createCalendarStructure({
    tier: 'senior_partner',
    underlyingId: 'STOCK-A',
    underlyingType: 'option',
    legs: [
      { strikePrice: 100, expirationDays: 90, premium: 5, direction: 'long' },
      { strikePrice: 105, expirationDays: 90, premium: 3, direction: 'short' },
    ],
    stewardId: 'partner-cal-001',
  });
  
  assert(calendarResult.success === true, 'Calendar structure created');
  assert(calendarResult.data?.type === 'calendar_structure', 'Calendar type correct');
  assert(calendarResult.data?.expirationBucket === 90, 'Expiration bucket captured');
  assert(calendarResult.data?.legs.length === 2, 'Two legs recorded');
  
  const crossBucketFail = createCalendarStructure({
    tier: 'senior_partner',
    underlyingId: 'STOCK-B',
    underlyingType: 'option',
    legs: [
      { strikePrice: 100, expirationDays: 30, premium: 5, direction: 'long' },
      { strikePrice: 100, expirationDays: 90, premium: 3, direction: 'short' },
    ],
    stewardId: 'partner-cal-001',
  });
  
  assert(crossBucketFail.success === false, 'Cross-bucket calendar rejected');
  assert(crossBucketFail.error === ExoticV2Error.CROSS_BUCKET_FORBIDDEN, 'Correct cross-bucket error');
  
  const singleLegFail = createCalendarStructure({
    tier: 'senior_partner',
    underlyingId: 'STOCK-C',
    underlyingType: 'option',
    legs: [
      { strikePrice: 100, expirationDays: 90, premium: 5, direction: 'long' },
    ],
    stewardId: 'partner-cal-001',
  });
  
  assert(singleLegFail.success === false, 'Single-leg calendar rejected');
  assert(singleLegFail.error === ExoticV2Error.INVALID_CALENDAR_STRUCTURE, 'Correct structure error');
  
  const allCalendars = getAllCalendarStructures();
  assert(allCalendars.length === 1, 'Registry has 1 calendar');
  
  const retrieved = getCalendarStructure(calendarResult.data!.id);
  assert(retrieved !== undefined, 'Calendar retrievable');
}

// ========================================
// GROUP 8 — VOLATILITY EXPRESSIONS (10 tests)
// ========================================

function testGroup8_VolatilityExpressions(): void {
  group('GROUP 8 — VOLATILITY EXPRESSIONS');
  clearAllRegistries();
  
  depositCash('partner-vol-001', 50000);
  
  const straddleResult = createVolatilityExpression({
    tier: 'senior_partner',
    expressionType: 'straddle',
    underlyingId: 'STOCK-A',
    legOptionIds: ['OPT-1', 'OPT-2'],
    totalPremium: 10,
    expirationDays: 90,
    stewardId: 'partner-vol-001',
  });
  
  assert(straddleResult.success === true, 'Straddle created');
  assert(straddleResult.data?.expressionType === 'straddle', 'Expression type correct');
  assert(straddleResult.data?.legOptionIds.length === 2, 'Two option legs referenced');
  
  const butterflyResult = createVolatilityExpression({
    tier: 'senior_partner',
    expressionType: 'butterfly',
    underlyingId: 'STOCK-B',
    legOptionIds: ['OPT-3', 'OPT-4', 'OPT-5'],
    totalPremium: 15,
    expirationDays: 180,
    stewardId: 'partner-vol-001',
  });
  
  assert(butterflyResult.success === true, 'Butterfly created (3 legs)');
  
  const condorResult = createVolatilityExpression({
    tier: 'senior_partner',
    expressionType: 'condor',
    underlyingId: 'STOCK-C',
    legOptionIds: ['OPT-6', 'OPT-7', 'OPT-8', 'OPT-9'],
    totalPremium: 20,
    expirationDays: 365,
    stewardId: 'partner-vol-001',
  });
  
  assert(condorResult.success === true, 'Condor created (4 legs)');
  
  const insufficientLegsFail = createVolatilityExpression({
    tier: 'senior_partner',
    expressionType: 'butterfly',
    underlyingId: 'STOCK-D',
    legOptionIds: ['OPT-10', 'OPT-11'],
    totalPremium: 10,
    expirationDays: 90,
    stewardId: 'partner-vol-001',
  });
  
  assert(insufficientLegsFail.success === false, 'Butterfly with 2 legs rejected');
  assert(insufficientLegsFail.error === ExoticV2Error.INVALID_VOLATILITY_EXPRESSION, 'Correct error');
  
  const allVols = getAllVolatilityExpressions();
  assert(allVols.length === 3, 'Registry has 3 expressions');
  
  const retrieved = getVolatilityExpression(straddleResult.data!.id);
  assert(retrieved !== undefined, 'Straddle retrievable');
}

// ========================================
// GROUP 9 — MARGIN & EXPOSURE (10 tests)
// ========================================

function testGroup9_MarginExposure(): void {
  group('GROUP 9 — MARGIN & EXPOSURE');
  clearAllRegistries();
  
  const oofMargin = calculateOOFMargin(10, 10000, 0.20);
  assert(oofMargin.initial > 0, 'OOF initial margin calculated');
  assert(oofMargin.maintenance < oofMargin.initial, 'Maintenance less than initial');
  
  const corrMargin = calculateCorrelationMargin(20000);
  assert(corrMargin.initial === 2000, 'Correlation margin 10% of notional');
  
  depositCash('partner-margin-001', 1000);
  
  const insufficientMargin = createOptionOnFuture({
    tier: 'senior_partner',
    futuresContractId: 'FUT-100',
    futuresUnderlyingType: 'common_stock',
    futuresCurrentPrice: 1000,
    futuresExpirationDays: 90,
    optionType: 'call',
    strikePrice: 1050,
    stewardId: 'partner-margin-001',
  });
  
  assert(insufficientMargin.success === false, 'Creation fails with insufficient margin');
  assert(insufficientMargin.error === ExoticV2Error.MARGIN_INSUFFICIENT, 'Correct margin error');
  
  depositCash('partner-exposure-001', 100000);
  
  for (let i = 0; i < 4; i++) {
    createOptionOnFuture({
      tier: 'senior_partner',
      futuresContractId: `FUT-EXP-${i}`,
      futuresUnderlyingType: 'common_stock',
      futuresCurrentPrice: 1000,
      futuresExpirationDays: 90,
      optionType: 'call',
      strikePrice: 1050,
      stewardId: 'partner-exposure-001',
    });
  }
  
  const currentExposure = getTotalExposure('partner-exposure-001');
  assert(currentExposure > 0, 'Exposure tracked');
  
  const capCheck = validateExposureCap('partner-exposure-001', MAX_EXPOSURE_PER_PARTNER);
  assert(capCheck.success === false, 'Exposure cap would be exceeded');
  assert(capCheck.error === ExoticV2Error.EXPOSURE_CAP_EXCEEDED, 'Correct exposure error');
}

// ========================================
// GROUP 10 — LIQUIDATION & SETTLEMENT (8 tests)
// ========================================

function testGroup10_Liquidation(): void {
  group('GROUP 10 — LIQUIDATION & SETTLEMENT');
  clearAllRegistries();
  
  depositCash('partner-liq-001', 50000);
  
  const oofResult = createOptionOnFuture({
    tier: 'senior_partner',
    futuresContractId: 'FUT-LIQ-001',
    futuresUnderlyingType: 'common_stock',
    futuresCurrentPrice: 100,
    futuresExpirationDays: 90,
    optionType: 'call',
    strikePrice: 105,
    stewardId: 'partner-liq-001',
  });
  
  const liqResult = liquidateStructure(oofResult.data!.id, 'MARGIN_CALL');
  assert(liqResult.success === true, 'Liquidation succeeded');
  
  const afterLiq = getOOF(oofResult.data!.id);
  assert(afterLiq?.status === 'liquidated', 'Status updated to liquidated');
  
  const spreadResult = createCorrelationSpread({
    tier: 'senior_partner',
    legA: { assetId: 'STOCK-LIQ-A', assetClass: 'equity', entryPrice: 100, direction: 'long' },
    legB: { assetId: 'STOCK-LIQ-B', assetClass: 'equity', entryPrice: 80, direction: 'short' },
    expirationDays: 90,
    stewardId: 'partner-liq-001',
  });
  
  const legCollapseResult = liquidateLegCollapse(spreadResult.data!.id);
  assert(legCollapseResult.success === true, 'Leg collapse liquidation succeeded');
  
  depositCash('partner-settle-001', 50000);
  
  const settleOOF = createOptionOnFuture({
    tier: 'senior_partner',
    futuresContractId: 'FUT-SETTLE-001',
    futuresUnderlyingType: 'common_stock',
    futuresCurrentPrice: 100,
    futuresExpirationDays: 30,
    optionType: 'call',
    strikePrice: 95,
    stewardId: 'partner-settle-001',
  });
  
  const settlementAmount = 500;
  const settleResult = settleStructure(settleOOF.data!.id, settlementAmount);
  assert(settleResult.success === true, 'Settlement succeeded');
  
  const afterSettle = getOOF(settleOOF.data!.id);
  assert(afterSettle?.status === 'settled', 'Status updated to settled');
  assert(afterSettle?.settlementAmount === settlementAmount, 'Settlement amount recorded');
}

// ========================================
// GROUP 11 — STRUCTURAL ISOLATION (12 tests)
// ========================================

function testGroup11_StructuralIsolation(): void {
  group('GROUP 11 — STRUCTURAL ISOLATION');
  clearAllRegistries();
  
  assert(canAffectWAV() === false, 'Cannot affect WAV');
  assert(canAffectAVE() === false, 'Cannot affect AVE');
  assert(canAffectTAW() === false, 'Cannot affect TAW');
  assert(canAffectEquityPricing() === false, 'Cannot affect equity pricing');
  assert(canAffectBondPricing() === false, 'Cannot affect bond pricing');
  assert(canAffectCommoditySignals() === false, 'Cannot affect commodity signals');
  assert(canBeIndexed() === false, 'Cannot be indexed');
  assert(canBeWrapped() === false, 'Cannot be wrapped');
  assert(canBeCollateralized() === false, 'Cannot be collateralized');
  assert(canMintYield() === false, 'Cannot mint yield');
  assert(canGenerateSignals() === false, 'Cannot generate signals');
  
  assert(FORBIDDEN_EXOTIC_TYPES.length === 5, 'Five forbidden types defined');
}

// ========================================
// GROUP 12 — OBSERVATION LAYER (8 tests)
// ========================================

function testGroup12_Observation(): void {
  group('GROUP 12 — OBSERVATION LAYER');
  clearAllRegistries();
  clearLog();
  
  depositCash('partner-obs-001', 50000);
  
  createOptionOnFuture({
    tier: 'senior_partner',
    futuresContractId: 'FUT-OBS-001',
    futuresUnderlyingType: 'common_stock',
    futuresCurrentPrice: 100,
    futuresExpirationDays: 90,
    optionType: 'call',
    strikePrice: 105,
    stewardId: 'partner-obs-001',
  });
  
  const log = getLog({ system: 'EXOTICS_V2' });
  assert(log.entryCount >= 1, 'Log entries recorded');
  
  const createdEvents = log.entries.filter(e => e.event === 'EXOTIC_CREATED');
  assert(createdEvents.length >= 1, 'EXOTIC_CREATED logged');
  
  const spreadResult = createCorrelationSpread({
    tier: 'senior_partner',
    legA: { assetId: 'STOCK-OBS-A', assetClass: 'equity', entryPrice: 100, direction: 'long' },
    legB: { assetId: 'STOCK-OBS-B', assetClass: 'equity', entryPrice: 80, direction: 'short' },
    expirationDays: 90,
    stewardId: 'partner-obs-001',
  });
  
  updateCorrelationPrices(spreadResult.data!.id, 110, 75);
  
  const log2 = getLog({ system: 'EXOTICS_V2' });
  const valuedEvents = log2.entries.filter(e => e.event === 'EXOTIC_VALUED');
  assert(valuedEvents.length >= 1, 'EXOTIC_VALUED logged');
  
  liquidateStructure(spreadResult.data!.id, 'TEST');
  
  const log3 = getLog({ system: 'EXOTICS_V2' });
  const liqEvents = log3.entries.filter(e => e.event === 'EXOTIC_LIQUIDATED');
  assert(liqEvents.length >= 1, 'EXOTIC_LIQUIDATED logged');
  
  triggerMarginCall('partner-obs-001', 1000);
  
  const log4 = getLog({ system: 'EXOTICS_V2' });
  const marginEvents = log4.entries.filter(e => e.event === 'EXOTIC_MARGIN_CALL');
  assert(marginEvents.length >= 1, 'EXOTIC_MARGIN_CALL logged');
}

// ========================================
// GROUP 13 — AGGREGATE QUERIES (5 tests)
// ========================================

function testGroup13_Aggregates(): void {
  group('GROUP 13 — AGGREGATE QUERIES');
  clearAllRegistries();
  
  depositCash('partner-agg-001', 100000);
  
  createOptionOnFuture({
    tier: 'senior_partner',
    futuresContractId: 'FUT-AGG-001',
    futuresUnderlyingType: 'common_stock',
    futuresCurrentPrice: 50,
    futuresExpirationDays: 90,
    optionType: 'call',
    strikePrice: 55,
    stewardId: 'partner-agg-001',
  });
  
  createCorrelationSpread({
    tier: 'senior_partner',
    legA: { assetId: 'STOCK-AGG-A', assetClass: 'equity', entryPrice: 50, direction: 'long' },
    legB: { assetId: 'STOCK-AGG-B', assetClass: 'equity', entryPrice: 40, direction: 'short' },
    expirationDays: 90,
    stewardId: 'partner-agg-001',
  });
  
  createCalendarStructure({
    tier: 'senior_partner',
    underlyingId: 'STOCK-AGG-C',
    underlyingType: 'option',
    legs: [
      { strikePrice: 50, expirationDays: 90, premium: 3, direction: 'long' },
      { strikePrice: 55, expirationDays: 90, premium: 2, direction: 'short' },
    ],
    stewardId: 'partner-agg-001',
  });
  
  const allStructures = getAllStructures('partner-agg-001');
  assert(allStructures.length === 3, 'All 3 structures returned');
  
  const activeCount = getActiveStructureCount('partner-agg-001');
  assert(activeCount === 3, '3 active structures');
  
  const totalExposure = getTotalExposure('partner-agg-001');
  assert(totalExposure > 0, 'Total exposure calculated');
  
  const emptyStructures = getAllStructures('partner-none');
  assert(emptyStructures.length === 0, 'Empty result for unknown steward');
}

// ========================================
// RUN ALL TESTS
// ========================================

console.log('========================================');
console.log('EXOTICS v2 ACCEPTANCE TESTS');
console.log('========================================');

testGroup1_Gating();
testGroup2_ForbiddenFeatures();
testGroup3_AssetClassValidation();
testGroup4_ExpirationBuckets();
testGroup5_OOF();
testGroup6_CorrelationSpreads();
testGroup7_CalendarStructures();
testGroup8_VolatilityExpressions();
testGroup9_MarginExposure();
testGroup10_Liquidation();
testGroup11_StructuralIsolation();
testGroup12_Observation();
testGroup13_Aggregates();

console.log('\n========================================');
console.log(`PASSED: ${passed}/${passed + failed}`);
console.log(`FAILED: ${failed}/${passed + failed}`);
console.log('========================================');

if (failed > 0) {
  console.log('\nFailed tests:');
  failures.forEach(f => console.log(`  - ${f}`));
  console.log('\n❌ SOME TESTS FAILED — REVIEW REQUIRED');
} else {
  console.log('\n✅ ALL TESTS PASSED — EXOTICS v2 LAYER READY');
}
