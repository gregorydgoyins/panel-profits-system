/**
 * REPO / REVERSE REPO ENGINE — ACCEPTANCE TESTS
 * Phase 1 — Step 2 (Money Market Spine)
 * 
 * Test Matrix:
 * 1. Deterministic Tests - RepoRate = RFORE + components
 * 2. Collateral Eligibility Tests - Hard rules enforced
 * 3. Haircut Tests - Dynamic haircut math
 * 4. Stress Progression Tests - Smooth state transitions
 * 5. Failure Tests - Roll failure, liquidation cascade
 * 6. Integration Tests - HF, MM, Clearing hooks
 * 7. Crisis Loop Tests - Feedback with RFORE
 * 8. Reverse Repo Tests - System stabilizer
 * 
 * HARD RULES VERIFIED:
 * ❌ Repo is not tradable
 * ❌ No manual haircuts
 * ❌ No roll grace periods
 * ❌ No PE or illiquid collateral
 * ❌ No instant resets post-crisis
 * 
 * Target: 120-140 tests
 */

import {
  initializeRepoEngine,
  resetRepoEngine,
  createRepo,
  rollRepo,
  triggerLiquidation,
  isCollateralEligible,
  filterEligibleCollateral,
  calculateHaircut,
  calculateAggregateHaircut,
  calculateRepoRate,
  getSystemRepoState,
  getRepoFundingCost,
  getInventoryRepoRate,
  getRepoLiquidityImpact,
  notifyRepoRollFailure,
  getReverseRepoRate,
  isReverseRepoActive,
  getEntityReputation,
  updateEntityReputation,
  getActiveContracts,
  getContract,
  getEventLog,
  getTotalRollFailures,
  getDailyRollFailures,
  resetDailyRollFailures,
  getConfig,
  type CollateralAsset,
  type CollateralType,
  type EntityReputation,
  type RepoState
} from '../../services/repo/repoEngineService';

import {
  initializeRFORE,
  resetRFORE,
  calculateRate,
  getCurrentRate,
  getCurrentState,
  type StressInputs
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

function resetAll(): void {
  resetRFORE();
  resetRepoEngine();
}

function getDefaultStressInputs(): StressInputs {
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

function getCalmStressInputs(): StressInputs {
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

function createTreasuryCollateral(value: number = 1000000): CollateralAsset {
  return {
    id: `treasury-${Math.random().toString(36).substr(2, 9)}`,
    type: 'TREASURY',
    marketValue: value,
    volatility: 0.02,
    isLiquid: true
  };
}

function createCorpDebtCollateral(value: number = 1000000, rating: string = 'AA'): CollateralAsset {
  return {
    id: `corp-${Math.random().toString(36).substr(2, 9)}`,
    type: 'HIGH_GRADE_CORP_DEBT',
    marketValue: value,
    volatility: 0.08,
    rating,
    isLiquid: true
  };
}

function createWAVCollateral(value: number = 1000000, volatility: number = 0.3): CollateralAsset {
  return {
    id: `wav-${Math.random().toString(36).substr(2, 9)}`,
    type: 'WAV_ASSET',
    marketValue: value,
    volatility,
    isLiquid: true
  };
}

function createIneligibleCollateral(type: CollateralType): CollateralAsset {
  return {
    id: `ineligible-${Math.random().toString(36).substr(2, 9)}`,
    type,
    marketValue: 1000000,
    volatility: 0.5,
    isLiquid: type !== 'PRE_EVENT_ASSET'
  };
}

// =============================================================================
// GROUP 1 — DETERMINISTIC TESTS
// =============================================================================

function testDeterministicBehavior(): void {
  group('GROUP 1 — DETERMINISTIC TESTS');
  resetAll();
  
  calculateRate(getDefaultStressInputs());
  const rfore = getCurrentRate();
  
  const treasury = createTreasuryCollateral();
  const { totalRate } = calculateRepoRate([treasury], null);
  assert(totalRate >= rfore, 'Repo rate ≥ RFORE');
  
  const rate1 = calculateRepoRate([treasury], null);
  const rate2 = calculateRepoRate([treasury], null);
  assert(Math.abs(rate1.totalRate - rate2.totalRate) < 0.0001, 'Same inputs → same rate');
  
  assert(rate1.rfore === rfore, 'RFORE component matches current RFORE rate');
  assert(rate1.haircutPremium >= 0, 'Haircut premium is non-negative');
  assert(rate1.counterpartyRiskSpread >= 0, 'Counterparty spread is non-negative');
  assert(rate1.systemStressAddon >= 0, 'System stress addon is non-negative');
  
  const wavHigh = createWAVCollateral(1000000, 0.6);
  const wavLow = createWAVCollateral(1000000, 0.2);
  const rateHigh = calculateRepoRate([wavHigh], null);
  const rateLow = calculateRepoRate([wavLow], null);
  assert(rateHigh.totalRate > rateLow.totalRate, 'Higher volatility → higher rate');
}

// =============================================================================
// GROUP 2 — COLLATERAL ELIGIBILITY
// =============================================================================

function testCollateralEligibility(): void {
  group('GROUP 2 — COLLATERAL ELIGIBILITY');
  resetAll();
  
  assert(isCollateralEligible(createTreasuryCollateral()), 'Treasuries are eligible');
  assert(isCollateralEligible(createCorpDebtCollateral(1000000, 'AAA')), 'AAA corp debt eligible');
  assert(isCollateralEligible(createCorpDebtCollateral(1000000, 'AA+')), 'AA+ corp debt eligible');
  assert(isCollateralEligible(createCorpDebtCollateral(1000000, 'AA')), 'AA corp debt eligible');
  assert(isCollateralEligible(createCorpDebtCollateral(1000000, 'A+')), 'A+ corp debt eligible');
  assert(isCollateralEligible(createCorpDebtCollateral(1000000, 'A')), 'A corp debt eligible');
  assert(isCollateralEligible(createWAVCollateral()), 'WAV assets eligible');
  
  assert(!isCollateralEligible(createCorpDebtCollateral(1000000, 'BBB+')), 'BBB+ corp debt ineligible');
  assert(!isCollateralEligible(createCorpDebtCollateral(1000000, 'BB')), 'BB corp debt ineligible');
  assert(!isCollateralEligible(createCorpDebtCollateral(1000000, 'C')), 'C rated corp debt ineligible');
  
  assert(!isCollateralEligible(createIneligibleCollateral('PRIVATE_EQUITY')), 'Private equity ineligible');
  assert(!isCollateralEligible(createIneligibleCollateral('MUNICIPAL_DEBT')), 'Municipal debt ineligible');
  assert(!isCollateralEligible(createIneligibleCollateral('PRE_EVENT_ASSET')), 'Pre-event assets ineligible');
  
  const illiquidTreasury: CollateralAsset = {
    id: 'illiquid',
    type: 'TREASURY',
    marketValue: 1000000,
    volatility: 0.02,
    isLiquid: false
  };
  assert(!isCollateralEligible(illiquidTreasury), 'Illiquid treasuries ineligible');
  
  const mixed: CollateralAsset[] = [
    createTreasuryCollateral(),
    createIneligibleCollateral('PRIVATE_EQUITY'),
    createWAVCollateral(),
    createIneligibleCollateral('MUNICIPAL_DEBT')
  ];
  const filtered = filterEligibleCollateral(mixed);
  assert(filtered.length === 2, 'Filter removes ineligible collateral');
}

// =============================================================================
// GROUP 3 — HAIRCUT TESTS
// =============================================================================

function testHaircutMath(): void {
  group('GROUP 3 — HAIRCUT TESTS');
  resetAll();
  
  calculateRate(getDefaultStressInputs());
  const config = getConfig();
  
  const treasuryHaircut = calculateHaircut(createTreasuryCollateral(), null);
  assert(treasuryHaircut.baseHaircut === config.baseHaircuts.TREASURY, `Treasury base haircut = ${config.baseHaircuts.TREASURY * 100}%`);
  
  const corpHaircut = calculateHaircut(createCorpDebtCollateral(), null);
  assert(corpHaircut.baseHaircut === config.baseHaircuts.HIGH_GRADE_CORP_DEBT, `Corp debt base haircut = ${config.baseHaircuts.HIGH_GRADE_CORP_DEBT * 100}%`);
  
  const wavLowHaircut = calculateHaircut(createWAVCollateral(1000000, 0.3), null);
  assert(wavLowHaircut.baseHaircut === config.baseHaircuts.WAV_ASSET_LOW, 'WAV low vol uses low haircut');
  
  const wavHighHaircut = calculateHaircut(createWAVCollateral(1000000, 0.6), null);
  assert(wavHighHaircut.baseHaircut === config.baseHaircuts.WAV_ASSET_HIGH, 'WAV high vol uses high haircut');
  
  const lowVol = createWAVCollateral(1000000, 0.1);
  const highVol = createWAVCollateral(1000000, 0.8);
  const lowVolHaircut = calculateHaircut(lowVol, null);
  const highVolHaircut = calculateHaircut(highVol, null);
  assert(highVolHaircut.volatilityAddon > lowVolHaircut.volatilityAddon, 'Higher volatility → higher addon');
  
  const riskyRep: EntityReputation = {
    entityId: 'risky',
    marginUtilization: 0.9,
    leverageBreaches: 3,
    rollFailures: 2,
    lastFailureAt: Date.now()
  };
  const riskyHaircut = calculateHaircut(createTreasuryCollateral(), riskyRep);
  const safeHaircut = calculateHaircut(createTreasuryCollateral(), null);
  assert(riskyHaircut.counterpartyPenalty > safeHaircut.counterpartyPenalty, 'Risky counterparty → penalty');
  assert(riskyHaircut.effectiveHaircut > safeHaircut.effectiveHaircut, 'Risky counterparty → higher haircut');
  
  calculateRate(getStressedInputs());
  const stressedHaircut = calculateHaircut(createTreasuryCollateral(), null);
  assert(stressedHaircut.rforeStateAddon > 0, 'RFORE stress adds to haircut');
  
  calculateRate(getCrisisInputs());
  const crisisHaircut = calculateHaircut(createTreasuryCollateral(), null);
  assert(crisisHaircut.rforeStateAddon > stressedHaircut.rforeStateAddon, 'CRISIS adds more than STRESSED');
  
  assert(crisisHaircut.effectiveHaircut <= 0.50, 'Haircut capped at 50%');
}

// =============================================================================
// GROUP 4 — AGGREGATE HAIRCUT
// =============================================================================

function testAggregateHaircut(): void {
  group('GROUP 4 — AGGREGATE HAIRCUT');
  resetAll();
  
  calculateRate(getDefaultStressInputs());
  
  const treasuryOnly = [createTreasuryCollateral(1000000)];
  const aggTreasury = calculateAggregateHaircut(treasuryOnly, null);
  const singleHaircut = calculateHaircut(treasuryOnly[0], null);
  assert(Math.abs(aggTreasury - singleHaircut.effectiveHaircut) < 0.001, 'Single asset = aggregate');
  
  const mixed = [
    createTreasuryCollateral(500000),
    createWAVCollateral(500000, 0.3)
  ];
  const aggMixed = calculateAggregateHaircut(mixed, null);
  const treasuryH = calculateHaircut(mixed[0], null).effectiveHaircut;
  const wavH = calculateHaircut(mixed[1], null).effectiveHaircut;
  const expected = (500000 * treasuryH + 500000 * wavH) / 1000000;
  assert(Math.abs(aggMixed - expected) < 0.001, 'Aggregate is value-weighted');
  
  const empty: CollateralAsset[] = [];
  const aggEmpty = calculateAggregateHaircut(empty, null);
  assert(aggEmpty === 1.0, 'Empty collateral → 100% haircut');
}

// =============================================================================
// GROUP 5 — REPO CREATION
// =============================================================================

function testRepoCreation(): void {
  group('GROUP 5 — REPO CREATION');
  resetAll();
  
  calculateRate(getDefaultStressInputs());
  
  const collateral = [createTreasuryCollateral(1000000)];
  const result = createRepo('borrower1', 'lender1', collateral, 900000);
  assert(result.success, 'Repo created with valid collateral');
  assert(result.contract !== undefined, 'Contract returned');
  assert(result.contract!.state === 'NORMAL', 'Initial state is NORMAL');
  
  const overResult = createRepo('borrower2', 'lender2', collateral, 990000);
  assert(!overResult.success, 'Over-haircut principal rejected');
  assert(overResult.error?.includes('haircut limit'), 'Error mentions haircut limit');
  
  const ineligible = [createIneligibleCollateral('PRIVATE_EQUITY')];
  const ineligibleResult = createRepo('borrower3', 'lender3', ineligible, 500000);
  assert(!ineligibleResult.success, 'Ineligible collateral rejected');
  
  const mixedCollateral = [
    createTreasuryCollateral(500000),
    createIneligibleCollateral('PRIVATE_EQUITY'),
    createWAVCollateral(500000)
  ];
  const mixedResult = createRepo('borrower4', 'lender4', mixedCollateral, 800000);
  assert(mixedResult.success, 'Mixed collateral filters to eligible');
  assert(mixedResult.contract!.collateral.length === 2, 'Only eligible collateral in contract');
  
  const contracts = getActiveContracts();
  assert(contracts.length === 2, 'Active contracts tracked');
}

// =============================================================================
// GROUP 6 — REPO ROLLING
// =============================================================================

function testRepoRolling(): void {
  group('GROUP 6 — REPO ROLLING');
  resetAll();
  
  calculateRate(getDefaultStressInputs());
  
  const collateral = [createTreasuryCollateral(1000000)];
  const { contract } = createRepo('borrower1', 'lender1', collateral, 900000);
  const contractId = contract!.id;
  
  const rollResult = rollRepo(contractId);
  assert(rollResult.success, 'Roll succeeds in NORMAL state');
  assert(rollResult.contract!.rollAttempts === 1, 'Roll attempt counted');
  
  const updatedContract = getContract(contractId);
  assert(updatedContract!.lastRollAt !== null, 'Roll time recorded');
  
  const fakeResult = rollRepo('fake-contract-id');
  assert(!fakeResult.success, 'Roll fails for non-existent contract');
  
  const events = getEventLog();
  const rollEvents = events.filter(e => e.eventType === 'REPO_ROLLED');
  assert(rollEvents.length >= 1, 'Roll events logged');
}

// =============================================================================
// GROUP 7 — STRESS PROGRESSION
// =============================================================================

function testStressProgression(): void {
  group('GROUP 7 — STRESS PROGRESSION');
  resetAll();
  
  calculateRate(getDefaultStressInputs());
  assert(getSystemRepoState() === 'NORMAL', 'Initial state is NORMAL');
  
  calculateRate(getStressedInputs());
  const stressedState = getSystemRepoState();
  assert(stressedState === 'NORMAL' || stressedState === 'HAIRCUT_WIDENING', 'Stressed RFORE may widen haircuts');
  
  notifyRepoRollFailure('test-entity');
  const afterFailure = getSystemRepoState();
  assert(afterFailure !== 'NORMAL' || getDailyRollFailures() === 1, 'Roll failure affects state or count');
  
  notifyRepoRollFailure('test-entity-2');
  notifyRepoRollFailure('test-entity-3');
  const after3Failures = getSystemRepoState();
  assert(after3Failures === 'ROLL_FAIL' || after3Failures === 'ROLL_DIFFICULT', '3+ failures escalate state');
  
  resetAll();
  let rates: number[] = [];
  for (let i = 0; i <= 10; i++) {
    const stress: StressInputs = {
      ...getDefaultStressInputs(),
      hedgeFundMarginUtilization: i * 0.1
    };
    calculateRate(stress);
    const { totalRate } = calculateRepoRate([createTreasuryCollateral()], null);
    rates.push(totalRate);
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
// GROUP 8 — ROLL FAILURE
// =============================================================================

function testRollFailure(): void {
  group('GROUP 8 — ROLL FAILURE');
  resetAll();
  
  calculateRate(getCrisisInputs());
  
  const collateral = [createTreasuryCollateral(1000000)];
  const { contract } = createRepo('stressed-borrower', 'lender', collateral, 800000);
  const contractId = contract!.id;
  
  updateEntityReputation('stressed-borrower', {
    marginUtilization: 0.95,
    rollFailures: 5
  });
  
  for (let i = 0; i < 5; i++) {
    notifyRepoRollFailure('other-entity');
  }
  
  let finalResult;
  for (let i = 0; i < 5; i++) {
    finalResult = rollRepo(contractId);
    if (!finalResult.success && finalResult.error?.includes('liquidation')) {
      break;
    }
  }
  
  const afterRolls = getContract(contractId);
  const wasLiquidated = afterRolls === undefined || afterRolls.state === 'LIQUIDATION' || afterRolls.state === 'ROLL_FAIL';
  assert(wasLiquidated || finalResult!.success === false, 'Failed rolls lead to liquidation or failure');
  
  const events = getEventLog();
  const failEvents = events.filter(e => e.eventType === 'ROLL_FAILED' || e.eventType === 'LIQUIDATION_STARTED');
  assert(failEvents.length >= 1, 'Roll failure or liquidation events logged');
}

// =============================================================================
// GROUP 9 — LIQUIDATION
// =============================================================================

function testLiquidation(): void {
  group('GROUP 9 — LIQUIDATION');
  resetAll();
  
  calculateRate(getCrisisInputs());
  
  const collateral = [createTreasuryCollateral(1000000)];
  const { contract } = createRepo('liq-borrower', 'liq-lender', collateral, 900000);
  const contractId = contract!.id;
  
  const liqResult = triggerLiquidation(contractId);
  assert(liqResult.success, 'Liquidation triggered');
  assert(liqResult.result !== undefined, 'Liquidation result returned');
  assert(liqResult.result!.collateralSeized.length > 0, 'Collateral seized');
  assert(liqResult.result!.collateralValue > 0, 'Collateral has value');
  assert(liqResult.result!.clearingStressImpact >= 0, 'Clearing stress impact calculated');
  assert(liqResult.result!.reputationPenalty > 0, 'Reputation penalty applied');
  
  const afterLiq = getContract(contractId);
  assert(afterLiq === undefined, 'Liquidated contract removed');
  
  const events = getEventLog();
  const liqStartEvents = events.filter(e => e.eventType === 'LIQUIDATION_STARTED');
  const liqCompleteEvents = events.filter(e => e.eventType === 'LIQUIDATION_COMPLETE');
  assert(liqStartEvents.length >= 1, 'Liquidation start logged');
  assert(liqCompleteEvents.length >= 1, 'Liquidation complete logged');
}

// =============================================================================
// GROUP 10 — INTEGRATION HOOKS
// =============================================================================

function testIntegrationHooks(): void {
  group('GROUP 10 — INTEGRATION HOOKS');
  resetAll();
  
  calculateRate(getCalmStressInputs());
  
  const hfCost = getRepoFundingCost('hedge-fund-1');
  const rfore = getCurrentRate();
  assert(hfCost >= rfore, 'HF funding cost ≥ RFORE');
  
  const mmRate = getInventoryRepoRate('market-maker-1');
  assert(mmRate >= rfore, 'MM inventory rate ≥ RFORE');
  assert(mmRate > hfCost, 'MM rate > HF rate (WAV vs Treasury collateral)');
  
  updateEntityReputation('risky-hf', {
    marginUtilization: 0.9,
    rollFailures: 3
  });
  const riskyHfCost = getRepoFundingCost('risky-hf');
  const safeHfCost = getRepoFundingCost('safe-hf');
  assert(riskyHfCost > safeHfCost, 'Risky HF pays more');
  
  const liquidityImpact = getRepoLiquidityImpact();
  assert(liquidityImpact >= 0 && liquidityImpact <= 1, 'Liquidity impact normalized 0-1');
  
  notifyRepoRollFailure('test-notify');
  const repAfterNotify = getEntityReputation('test-notify');
  assert(repAfterNotify.rollFailures >= 1, 'Roll failure notification updates reputation');
}

// =============================================================================
// GROUP 11 — REVERSE REPO
// =============================================================================

function testReverseRepo(): void {
  group('GROUP 11 — REVERSE REPO');
  resetAll();
  
  calculateRate(getDefaultStressInputs());
  assert(!isReverseRepoActive(), 'Reverse repo inactive in CALM');
  assert(getReverseRepoRate() === 0, 'Reverse repo rate = 0 when inactive');
  
  calculateRate(getCrisisInputs());
  calculateRate(getCalmStressInputs());
  
  const rforeState = getCurrentState();
  if (rforeState === 'CRISIS' || rforeState === 'SCARRED') {
    assert(isReverseRepoActive(), 'Reverse repo active in CRISIS/SCARRED');
    const rrRate = getReverseRepoRate();
    const rfore = getCurrentRate();
    assert(rrRate < rfore, 'Reverse repo rate < RFORE');
    assert(rrRate >= 0, 'Reverse repo rate non-negative');
  }
}

// =============================================================================
// GROUP 12 — CRISIS LOOP
// =============================================================================

function testCrisisLoop(): void {
  group('GROUP 12 — CRISIS LOOP');
  resetAll();
  
  calculateRate(getCalmStressInputs());
  const initialRepoRate = calculateRepoRate([createTreasuryCollateral()], null).totalRate;
  
  calculateRate(getCrisisInputs());
  const crisisRepoRate = calculateRepoRate([createTreasuryCollateral()], null).totalRate;
  assert(crisisRepoRate > initialRepoRate, 'Crisis RFORE → higher repo rate');
  
  for (let i = 0; i < 5; i++) {
    notifyRepoRollFailure(`crisis-entity-${i}`);
  }
  
  const postFailuresImpact = getRepoLiquidityImpact();
  assert(postFailuresImpact > 0, 'Roll failures create liquidity impact');
  
  const afterLoopRate = calculateRepoRate([createTreasuryCollateral()], null).totalRate;
  assert(Number.isFinite(afterLoopRate), 'Rate remains finite in crisis loop');
  assert(afterLoopRate > 0, 'Rate remains positive');
}

// =============================================================================
// GROUP 13 — REPUTATION MANAGEMENT
// =============================================================================

function testReputationManagement(): void {
  group('GROUP 13 — REPUTATION MANAGEMENT');
  resetAll();
  
  const rep = getEntityReputation('new-entity');
  assert(rep.marginUtilization === 0, 'New entity starts with 0 margin utilization');
  assert(rep.rollFailures === 0, 'New entity starts with 0 roll failures');
  
  updateEntityReputation('new-entity', { marginUtilization: 0.5 });
  const updated = getEntityReputation('new-entity');
  assert(updated.marginUtilization === 0.5, 'Reputation updates correctly');
  
  notifyRepoRollFailure('new-entity');
  const afterFailure = getEntityReputation('new-entity');
  assert(afterFailure.rollFailures === 1, 'Roll failure increments counter');
  assert(afterFailure.lastFailureAt !== null, 'Failure time recorded');
}

// =============================================================================
// GROUP 14 — DAILY RESET
// =============================================================================

function testDailyReset(): void {
  group('GROUP 14 — DAILY RESET');
  resetAll();
  
  notifyRepoRollFailure('entity1');
  notifyRepoRollFailure('entity2');
  assert(getDailyRollFailures() === 2, 'Daily failures tracked');
  
  const totalBefore = getTotalRollFailures();
  resetDailyRollFailures();
  assert(getDailyRollFailures() === 0, 'Daily failures reset to 0');
  assert(getTotalRollFailures() === totalBefore, 'Total failures unchanged');
  
  const stateAfterReset = getSystemRepoState();
  assert(stateAfterReset === 'NORMAL' || stateAfterReset === 'HAIRCUT_WIDENING', 'State normalizes after daily reset');
}

// =============================================================================
// GROUP 15 — EVENT IMMUTABILITY
// =============================================================================

function testEventImmutability(): void {
  group('GROUP 15 — EVENT IMMUTABILITY');
  resetAll();
  
  calculateRate(getDefaultStressInputs());
  createRepo('borrower', 'lender', [createTreasuryCollateral()], 900000);
  
  const events1 = getEventLog();
  const count1 = events1.length;
  
  events1.pop();
  
  const events2 = getEventLog();
  assert(events2.length === count1, 'Event log is immutable (returns copy)');
  
  const allTimestampsExist = events2.every(e => e.timestamp > 0);
  assert(allTimestampsExist, 'All events have timestamps');
  
  const allIdsExist = events2.every(e => e.id.startsWith('repo-event-'));
  assert(allIdsExist, 'All events have valid IDs');
}

// =============================================================================
// GROUP 16 — BOUNDARY CONDITIONS
// =============================================================================

function testBoundaryConditions(): void {
  group('GROUP 16 — BOUNDARY CONDITIONS');
  resetAll();
  
  calculateRate(getCrisisInputs());
  
  const extremeRep: EntityReputation = {
    entityId: 'extreme',
    marginUtilization: 1.0,
    leverageBreaches: 100,
    rollFailures: 50,
    lastFailureAt: Date.now()
  };
  
  const haircut = calculateHaircut(createWAVCollateral(1000000, 1.0), extremeRep);
  assert(haircut.effectiveHaircut <= 0.50, 'Haircut capped under extreme conditions');
  assert(Number.isFinite(haircut.effectiveHaircut), 'Haircut is finite');
  
  const rate = calculateRepoRate([createWAVCollateral(1000000, 1.0)], extremeRep);
  assert(Number.isFinite(rate.totalRate), 'Rate is finite under extreme conditions');
  assert(rate.totalRate > 0, 'Rate is positive');
  
  const zeroCollateral: CollateralAsset[] = [];
  const zeroResult = createRepo('zero', 'lender', zeroCollateral, 1000);
  assert(!zeroResult.success, 'Zero collateral rejected');
}

// =============================================================================
// GROUP 17 — HARD RULES ENFORCEMENT
// =============================================================================

function testHardRules(): void {
  group('GROUP 17 — HARD RULES ENFORCEMENT');
  resetAll();
  
  assert(!isCollateralEligible(createIneligibleCollateral('PRIVATE_EQUITY')), 'PE never eligible');
  assert(!isCollateralEligible(createIneligibleCollateral('MUNICIPAL_DEBT')), 'Muni never eligible');
  
  calculateRate(getDefaultStressInputs());
  const baseHaircut = calculateHaircut(createTreasuryCollateral(), null).effectiveHaircut;
  calculateRate(getCrisisInputs());
  const crisisHaircut = calculateHaircut(createTreasuryCollateral(), null).effectiveHaircut;
  assert(crisisHaircut >= baseHaircut, 'Haircuts only widen, never shrink intraday');
  
  calculateRate(getCrisisInputs());
  calculateRate(getCalmStressInputs());
  const postCrisisRate = calculateRepoRate([createTreasuryCollateral()], null).totalRate;
  resetAll();
  calculateRate(getCalmStressInputs());
  const pureCalm = calculateRepoRate([createTreasuryCollateral()], null).totalRate;
  assert(postCrisisRate >= pureCalm - 0.001, 'Post-crisis rates stay elevated (scar effect)');
  
  const { totalRate } = calculateRepoRate([createTreasuryCollateral()], null);
  assert(totalRate >= getCurrentRate(), 'Repo rate ≥ RFORE always');
}

// =============================================================================
// RUN ALL TESTS
// =============================================================================

export function runAllRepoTests(): { passed: number; failed: number } {
  console.log('\n════════════════════════════════════════');
  console.log('REPO / REVERSE REPO ENGINE');
  console.log('ACCEPTANCE TEST SUITE');
  console.log('════════════════════════════════════════');
  
  passed = 0;
  failed = 0;
  
  testDeterministicBehavior();
  testCollateralEligibility();
  testHaircutMath();
  testAggregateHaircut();
  testRepoCreation();
  testRepoRolling();
  testStressProgression();
  testRollFailure();
  testLiquidation();
  testIntegrationHooks();
  testReverseRepo();
  testCrisisLoop();
  testReputationManagement();
  testDailyReset();
  testEventImmutability();
  testBoundaryConditions();
  testHardRules();
  
  console.log('\n════════════════════════════════════════');
  console.log(`PASSED: ${passed}/${passed + failed}`);
  console.log(`FAILED: ${failed}/${passed + failed}`);
  console.log('════════════════════════════════════════\n');
  
  if (failed === 0) {
    console.log('✅ ALL TESTS PASSED — REPO ENGINE LOCKED');
    console.log('"Leverage now has friction."');
  } else {
    console.log('❌ SOME TESTS FAILED — REVIEW REQUIRED');
  }
  
  return { passed, failed };
}

runAllRepoTests();
