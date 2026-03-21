/**
 * PANEL PROFITS — REIT LAYER ACCEPTANCE TESTS
 * 
 * Covers: Creation & IPO gating, Role enforcement, NAV calculation,
 * Yield distribution, Governance states, Consortium requirements,
 * Failure modes, Structural isolation
 */

import {
  resetREITRegistries,
  createREITCharter,
  approveREITCharter,
  createREIT,
  completeREITIPO,
  calculateAnnualCashFlow,
  calculateNAV,
  updateREITNAV,
  distributeQuarterlyYield,
  missYieldDistribution,
  triggerDistressEvent,
  declareREITFailure,
  getREIT,
  getREITAutopsy,
  getREITYieldHistory,
  getAllREITs,
  getAllFailedREITs,
  getREITsByGovernanceState,
  requiresConsortium,
  validateREITStructuralIsolation,
  canWriteDerivativesOnREIT,
  canUseREITAsCollateral,
  canLeverageREIT,
  canTradeREITIntraday,
  getREITCharter,
  REIT,
  REITGovernanceState
} from '../services/reitService';

import { clearLog, getLog } from '../services/observation/stenographer';

let passed = 0;
let failed = 0;
const failedTests: string[] = [];

function assert(condition: boolean, testName: string): void {
  if (condition) {
    console.log(`  ✓ ${testName}`);
    passed++;
  } else {
    console.log(`  ✗ ${testName}`);
    failed++;
    failedTests.push(testName);
  }
}

function group(name: string): void {
  console.log(`\n${name}`);
  console.log('─'.repeat(60));
}

function resetAll(): void {
  resetREITRegistries();
  clearLog();
}

function createTestREIT(overrides: Partial<REIT> = {}): { charterId: string; reitId: string; reit: REIT } {
  const charter = createREITCharter(
    'CPO-001',
    'cpo',
    {},
    { allowedIncomeModels: ['LEASE', 'ROYALTY'], maxCashFlow: 500000, requiredHouseAlignment: null },
    { requiredRoles: ['cpo'], vetoRoles: ['cgo'] }
  );
  
  approveREITCharter(charter.data!.id, 'cpo');
  
  const result = createREIT(charter.data!.id, 'MANDATE-001', {
    name: overrides.name || 'Batcave Operations',
    underlyingType: overrides.underlyingType || 'FACILITY',
    era: overrides.era || 'MODERN',
    canon: overrides.canon || 'CORE',
    owner: overrides.owner || 'DC Comics',
    ownerType: overrides.ownerType || 'PUBLISHER',
    incomeModel: overrides.incomeModel || 'LEASE',
    baseCashFlow: overrides.baseCashFlow || 100000,
    governanceState: overrides.governanceState || 'ACTIVE',
    houseAlignment: overrides.houseAlignment || 'DETECTIVE',
    houseAlignmentScore: overrides.houseAlignmentScore ?? 0.8
  });
  
  return { 
    charterId: charter.data!.id, 
    reitId: result.data!.id,
    reit: result.data!
  };
}

// ========================================
// GROUP 1 — CREATION & IPO GATING
// ========================================

function testGroup1_CreationAndIPOGating(): void {
  group('GROUP 1 — CREATION & IPO GATING');
  resetAll();
  
  // CPO can create charter
  const charter = createREITCharter(
    'CPO-001',
    'cpo',
    {},
    { allowedIncomeModels: ['LEASE'], maxCashFlow: 500000, requiredHouseAlignment: null },
    { requiredRoles: ['cpo'], vetoRoles: ['cgo'] }
  );
  assert(charter.success === true, 'CPO can create REIT charter');
  assert(charter.data !== undefined, 'Charter created with data');
  
  // Senior Partner cannot create charter (cross-plane)
  const spCharter = createREITCharter(
    'SP-001',
    'senior_partner',
    {},
    { allowedIncomeModels: ['LEASE'], maxCashFlow: 100000, requiredHouseAlignment: null },
    { requiredRoles: [], vetoRoles: [] }
  );
  assert(spCharter.success === false, 'Senior Partner cannot create charter');
  assert(spCharter.error?.includes('CROSS_PLANE_VIOLATION') === true, 'Correct cross-plane error');
  
  // CLO can create charter (Structure Plane)
  const cloCharter = createREITCharter(
    'CLO-001',
    'clo',
    {},
    { allowedIncomeModels: ['ROYALTY'], maxCashFlow: 200000, requiredHouseAlignment: null },
    { requiredRoles: ['clo'], vetoRoles: [] }
  );
  assert(cloCharter.success === true, 'CLO can create charter');
  
  // Approve charter
  const approval = approveREITCharter(charter.data!.id, 'cpo');
  assert(approval.success === true, 'Charter approved');
  
  // Create REIT from approved charter
  const reit = createREIT(charter.data!.id, 'MANDATE-001', {
    name: 'Avengers Tower',
    underlyingType: 'FACILITY',
    era: 'MODERN',
    canon: 'CORE',
    owner: 'Marvel',
    ownerType: 'PUBLISHER',
    incomeModel: 'LEASE',
    baseCashFlow: 250000,
    governanceState: 'ACTIVE',
    houseAlignment: 'HEROIC',
    houseAlignmentScore: 0.9
  });
  assert(reit.success === true, 'REIT created from charter');
  assert(reit.data!.ipoCompleted === false, 'REIT starts without IPO');
  
  // Cannot create REIT without charter
  const noCharter = createREIT('FAKE-CHARTER', 'MANDATE-002', {
    name: 'Illegal REIT',
    underlyingType: 'LOCATION',
    era: 'GOLDEN',
    canon: 'CORE',
    owner: 'Unknown',
    ownerType: 'PUBLISHER',
    incomeModel: 'USAGE',
    baseCashFlow: 50000,
    governanceState: 'ACTIVE',
    houseAlignment: 'NONE',
    houseAlignmentScore: 0.5
  });
  assert(noCharter.success === false, 'Cannot create REIT without charter');
  
  // Complete IPO
  const ipo = completeREITIPO(reit.data!.id, 'MANDATE-001');
  assert(ipo.success === true, 'IPO completed');
  
  const updatedREIT = getREIT(reit.data!.id);
  assert(updatedREIT!.ipoCompleted === true, 'REIT marked as IPO completed');
  
  // Cannot IPO twice
  const doubleIPO = completeREITIPO(reit.data!.id, 'MANDATE-002');
  assert(doubleIPO.success === false, 'Cannot complete IPO twice');
}

// ========================================
// GROUP 2 — ROLE ENFORCEMENT
// ========================================

function testGroup2_RoleEnforcement(): void {
  group('GROUP 2 — ROLE ENFORCEMENT');
  resetAll();
  
  // Setup REIT with completed IPO
  const { reitId } = createTestREIT();
  completeREITIPO(reitId, 'MANDATE-001');
  
  // Senior Partner can distribute yield (Execution Plane)
  const spYield = distributeQuarterlyYield(reitId, '2025-Q1', 'senior_partner');
  assert(spYield.success === true, 'Senior Partner can distribute yield');
  
  // CPO cannot distribute yield (Structure Plane, not Execution)
  resetAll();
  const { reitId: reitId2 } = createTestREIT();
  completeREITIPO(reitId2, 'MANDATE-002');
  const cpoYield = distributeQuarterlyYield(reitId2, '2025-Q1', 'cpo');
  assert(cpoYield.success === false, 'CPO cannot distribute yield');
  assert(cpoYield.error?.includes('CROSS_PLANE_VIOLATION') === true, 'CPO gets cross-plane error');
  
  // Agency Owner cannot distribute yield
  const aoYield = distributeQuarterlyYield(reitId2, '2025-Q1', 'agency_owner');
  assert(aoYield.success === false, 'Agency Owner cannot distribute yield');
  
  // CPO can trigger distress (Structure Plane)
  const distress = triggerDistressEvent(reitId2, 'Test distress', 'cpo');
  assert(distress.success === true, 'CPO can trigger distress');
  
  // Senior Partner cannot trigger distress
  const spDistress = triggerDistressEvent(reitId2, 'SP distress', 'senior_partner');
  assert(spDistress.success === false, 'Senior Partner cannot trigger distress');
  
  // CGO can declare failure (Structure Plane)
  const failure = declareREITFailure(
    reitId2,
    'Test failure',
    'TEST-AGENCY',
    ['HOUSE-CONFLICT'],
    3,
    50000,
    ['Reputation scar'],
    'cgo'
  );
  assert(failure.success === true, 'CGO can declare failure');
  
  // Senior Partner cannot declare failure
  resetAll();
  const { reitId: reitId3 } = createTestREIT();
  const spFailure = declareREITFailure(
    reitId3,
    'SP failure',
    'SP-AGENCY',
    [],
    0,
    10000,
    [],
    'senior_partner'
  );
  assert(spFailure.success === false, 'Senior Partner cannot declare failure');
}

// ========================================
// GROUP 3 — NAV CALCULATION
// ========================================

function testGroup3_NAVCalculation(): void {
  group('GROUP 3 — NAV CALCULATION');
  resetAll();
  
  const { reit } = createTestREIT({ baseCashFlow: 100000, era: 'MODERN', canon: 'CORE', houseAlignmentScore: 1.0 });
  
  // NAV calculated on creation
  assert(reit.nav > 0, 'NAV calculated on creation');
  assert(typeof reit.nav === 'number', 'NAV is a number');
  
  // Annual cash flow calculation
  const annualCashFlow = calculateAnnualCashFlow(reit);
  assert(annualCashFlow > 0, 'Annual cash flow positive');
  
  // Era multiplier applied (MODERN = 1.05)
  const modernMultiplier = 1.05;
  const coreMultiplier = 1.10;
  const houseAlignment = 0.8 + (1.0 * 0.4); // 1.2
  const expected = 100000 * modernMultiplier * coreMultiplier * houseAlignment;
  assert(Math.abs(annualCashFlow - expected) < 0.01, 'Era/Canon/House multipliers applied correctly');
  
  // Golden Age dampens volatility
  resetAll();
  const { reit: goldenREIT } = createTestREIT({ era: 'GOLDEN', baseCashFlow: 100000, houseAlignmentScore: 1.0 });
  const goldenCashFlow = calculateAnnualCashFlow(goldenREIT);
  const goldenExpected = 100000 * 0.85 * 1.10 * 1.2;
  assert(Math.abs(goldenCashFlow - goldenExpected) < 0.01, 'Golden Age era dampens cash flow');
  
  // NAV update
  const navUpdate = updateREITNAV(goldenREIT.id);
  assert(navUpdate.success === true, 'NAV update succeeds');
  assert(navUpdate.nav! > 0, 'Updated NAV positive');
  
  // NAV never negative
  const updatedREIT = getREIT(goldenREIT.id);
  assert(updatedREIT!.nav >= 0, 'NAV never negative');
  
  // Failed REIT has NAV = 0
  resetAll();
  const { reitId: failedId } = createTestREIT();
  declareREITFailure(failedId, 'Test', 'AGENCY', [], 0, 0, [], 'cgo');
  const failedREIT = getREIT(failedId);
  assert(failedREIT!.nav === 0, 'Failed REIT has NAV = 0');
  
  // Cannot update NAV for failed REIT
  const failedUpdate = updateREITNAV(failedId);
  assert(failedUpdate.success === false, 'Cannot update NAV for failed REIT');
}

// ========================================
// GROUP 4 — YIELD DISTRIBUTION
// ========================================

function testGroup4_YieldDistribution(): void {
  group('GROUP 4 — YIELD DISTRIBUTION');
  resetAll();
  
  const { reitId, reit } = createTestREIT({ baseCashFlow: 100000 });
  completeREITIPO(reitId, 'MANDATE-001');
  
  // Yield distributed quarterly
  const yield1 = distributeQuarterlyYield(reitId, '2025-Q1', 'senior_partner');
  assert(yield1.success === true, 'Q1 yield distributed');
  assert(yield1.data!.quarter === '2025-Q1', 'Quarter recorded');
  assert(yield1.data!.amount > 0, 'Yield amount positive');
  
  // Quarterly yield = annual / 4
  const annualCashFlow = calculateAnnualCashFlow(reit);
  const expectedQuarterly = annualCashFlow / 4;
  assert(Math.abs(yield1.data!.amount - Math.round(expectedQuarterly * 100) / 100) < 0.01, 'Yield = annual/4');
  
  // Yield history tracked
  const history = getREITYieldHistory(reitId);
  assert(history.length === 1, 'Yield history has 1 entry');
  
  // Multiple quarters
  distributeQuarterlyYield(reitId, '2025-Q2', 'senior_partner');
  distributeQuarterlyYield(reitId, '2025-Q3', 'senior_partner');
  const updatedHistory = getREITYieldHistory(reitId);
  assert(updatedHistory.length === 3, 'Yield history grows with distributions');
  
  // Cannot distribute before IPO
  resetAll();
  const { reitId: newId } = createTestREIT();
  const noIPOYield = distributeQuarterlyYield(newId, '2025-Q1', 'senior_partner');
  assert(noIPOYield.success === false, 'Cannot distribute yield before IPO');
  
  // Cannot distribute for failed REIT
  resetAll();
  const { reitId: failId } = createTestREIT();
  completeREITIPO(failId, 'MANDATE-002');
  declareREITFailure(failId, 'Test', 'AGENCY', [], 0, 0, [], 'cgo');
  const failedYield = distributeQuarterlyYield(failId, '2025-Q1', 'senior_partner');
  assert(failedYield.success === false, 'Cannot distribute yield for failed REIT');
  
  // Yield never exceeds cash flow
  const maxYield = yield1.data!.amount * 4;
  assert(maxYield <= annualCashFlow + 0.01, 'Yield never exceeds annual cash flow');
}

// ========================================
// GROUP 5 — GOVERNANCE STATE TRANSITIONS
// ========================================

function testGroup5_GovernanceStateTransitions(): void {
  group('GROUP 5 — GOVERNANCE STATE TRANSITIONS');
  resetAll();
  
  const { reitId } = createTestREIT();
  
  // Starts ACTIVE
  let reit = getREIT(reitId)!;
  assert(reit.governanceState === 'ACTIVE', 'REIT starts ACTIVE');
  
  // First miss → STRESSED
  missYieldDistribution(reitId);
  reit = getREIT(reitId)!;
  assert(reit.governanceState === 'STRESSED', 'First miss → STRESSED');
  assert(reit.missedYieldCount === 1, 'Missed yield count = 1');
  
  // Second miss → DISTRESSED
  missYieldDistribution(reitId);
  reit = getREIT(reitId)!;
  assert(reit.governanceState === 'DISTRESSED', 'Second miss → DISTRESSED');
  
  // Third miss → FAILED
  missYieldDistribution(reitId);
  reit = getREIT(reitId)!;
  assert(reit.governanceState === 'FAILED', 'Third miss → FAILED');
  assert(reit.nav === 0, 'NAV = 0 on failure');
  
  // Cannot miss yield for already failed
  const result = missYieldDistribution(reitId);
  assert(result.success === false, 'Cannot miss yield for failed REIT');
  
  // Governance modifiers affect cash flow
  resetAll();
  const { reitId: stressedId } = createTestREIT({ baseCashFlow: 100000 });
  const activeREIT = getREIT(stressedId)!;
  const activeCashFlow = calculateAnnualCashFlow(activeREIT);
  
  triggerDistressEvent(stressedId, 'Test stress', 'cpo');
  const stressedREIT = getREIT(stressedId)!;
  const stressedCashFlow = calculateAnnualCashFlow(stressedREIT);
  assert(stressedCashFlow === activeCashFlow * 0.75, 'STRESSED reduces cash flow by 25%');
  
  triggerDistressEvent(stressedId, 'Test distress', 'cpo');
  const distressedREIT = getREIT(stressedId)!;
  const distressedCashFlow = calculateAnnualCashFlow(distressedREIT);
  assert(distressedCashFlow === activeCashFlow * 0.50, 'DISTRESSED reduces cash flow by 50%');
}

// ========================================
// GROUP 6 — CONSORTIUM REQUIREMENTS
// ========================================

function testGroup6_ConsortiumRequirements(): void {
  group('GROUP 6 — CONSORTIUM REQUIREMENTS');
  resetAll();
  
  // Golden Age requires consortium
  const { reit: goldenREIT } = createTestREIT({ era: 'GOLDEN' });
  assert(requiresConsortium(goldenREIT) === true, 'Golden Age requires consortium');
  
  // DISTRICT type requires consortium
  resetAll();
  const { reit: districtREIT } = createTestREIT({ underlyingType: 'DISTRICT', era: 'MODERN' });
  assert(requiresConsortium(districtREIT) === true, 'DISTRICT requires consortium');
  
  // High cash flow requires consortium
  resetAll();
  const { reit: bigREIT } = createTestREIT({ baseCashFlow: 2000000, era: 'MODERN', underlyingType: 'FACILITY' });
  assert(requiresConsortium(bigREIT) === true, 'High cash flow requires consortium');
  
  // Normal REIT does not require consortium
  resetAll();
  const { reit: normalREIT } = createTestREIT({ era: 'MODERN', underlyingType: 'FACILITY', baseCashFlow: 100000 });
  assert(requiresConsortium(normalREIT) === false, 'Normal REIT does not require consortium');
  
  // LOCATION does not require consortium by default
  resetAll();
  const { reit: locationREIT } = createTestREIT({ underlyingType: 'LOCATION', era: 'SILVER', baseCashFlow: 50000 });
  assert(requiresConsortium(locationREIT) === false, 'LOCATION does not require consortium');
  
  // STRONGHOLD does not require consortium by default
  resetAll();
  const { reit: strongholdREIT } = createTestREIT({ underlyingType: 'STRONGHOLD', era: 'BRONZE', baseCashFlow: 75000 });
  assert(requiresConsortium(strongholdREIT) === false, 'STRONGHOLD does not require consortium');
}

// ========================================
// GROUP 7 — FAILURE MODES & AUTOPSIES
// ========================================

function testGroup7_FailureModesAndAutopsies(): void {
  group('GROUP 7 — FAILURE MODES & AUTOPSIES');
  resetAll();
  
  const { reitId } = createTestREIT();
  
  // Declare failure creates autopsy
  const failure = declareREITFailure(
    reitId,
    'House hostility escalation',
    'AGENCY-001',
    ['DETECTIVE', 'COSMIC'],
    5,
    250000,
    ['Cannot bid on DETECTIVE assets for 4 quarters'],
    'cgo'
  );
  
  assert(failure.success === true, 'Failure declared');
  assert(failure.data !== undefined, 'Autopsy created');
  assert(failure.data!.causeOfFailure === 'House hostility escalation', 'Cause recorded');
  assert(failure.data!.responsibleAgency === 'AGENCY-001', 'Agency recorded');
  assert(failure.data!.houseConflicts.length === 2, 'House conflicts recorded');
  assert(failure.data!.governanceWarningsIgnored === 5, 'Warnings recorded');
  assert(failure.data!.capitalLost === 250000, 'Capital lost recorded');
  assert(failure.data!.permanentReputationEffects.length === 1, 'Reputation effects recorded');
  assert(failure.data!.immutable === true, 'Autopsy is immutable');
  
  // REIT marked as failed
  const failedREIT = getREIT(reitId)!;
  assert(failedREIT.governanceState === 'FAILED', 'REIT state is FAILED');
  assert(failedREIT.autopsyId === failure.data!.id, 'Autopsy ID linked');
  
  // Autopsy retrievable
  const autopsy = getREITAutopsy(failure.data!.id);
  assert(autopsy !== undefined, 'Autopsy retrievable');
  assert(autopsy!.id === failure.data!.id, 'Autopsy ID matches');
  
  // All failed REITs queryable
  const allFailed = getAllFailedREITs();
  assert(allFailed.length === 1, 'Failed REIT in failed list');
  assert(allFailed[0].id === reitId, 'Correct REIT in failed list');
  
  // Failures are permanent
  assert(failedREIT.failureReason !== null, 'Failure reason recorded');
}

// ========================================
// GROUP 8 — STRUCTURAL ISOLATION
// ========================================

function testGroup8_StructuralIsolation(): void {
  group('GROUP 8 — STRUCTURAL ISOLATION');
  resetAll();
  
  // REIT cannot access pricing layers
  const isolation = validateREITStructuralIsolation();
  assert(isolation.canAccessPricing === false, 'Cannot access pricing');
  assert(isolation.canAccessWAV === false, 'Cannot access WAV');
  assert(isolation.canAccessAVE === false, 'Cannot access AVE');
  assert(isolation.canAccessTAW === false, 'Cannot access TAW');
  
  // No derivatives on REITs
  assert(canWriteDerivativesOnREIT() === false, 'No derivatives on REITs');
  
  // REITs cannot be collateral
  assert(canUseREITAsCollateral() === false, 'REITs cannot be collateral');
  
  // No leverage
  assert(canLeverageREIT() === false, 'No leverage on REITs');
  
  // No intraday trading
  assert(canTradeREITIntraday() === false, 'No intraday trading');
  
  // Volatility factor is fixed
  const { reit } = createTestREIT();
  assert(reit.volatilityFactor === 0.12, 'Volatility factor fixed at 0.12');
}

// ========================================
// GROUP 9 — ERA & CANON MECHANICS
// ========================================

function testGroup9_EraAndCanonMechanics(): void {
  group('GROUP 9 — ERA & CANON MECHANICS');
  resetAll();
  
  const baseCashFlow = 100000;
  const baseHouseScore = 0.5; // Results in 1.0 multiplier
  
  // Era multipliers
  const { reit: goldenREIT } = createTestREIT({ era: 'GOLDEN', baseCashFlow, houseAlignmentScore: baseHouseScore });
  const { reit: silverREIT } = createTestREIT({ era: 'SILVER', baseCashFlow, houseAlignmentScore: baseHouseScore });
  const { reit: bronzeREIT } = createTestREIT({ era: 'BRONZE', baseCashFlow, houseAlignmentScore: baseHouseScore });
  const { reit: copperREIT } = createTestREIT({ era: 'COPPER', baseCashFlow, houseAlignmentScore: baseHouseScore });
  const { reit: modernREIT } = createTestREIT({ era: 'MODERN', baseCashFlow, houseAlignmentScore: baseHouseScore });
  
  const goldenCF = calculateAnnualCashFlow(goldenREIT);
  const silverCF = calculateAnnualCashFlow(silverREIT);
  const bronzeCF = calculateAnnualCashFlow(bronzeREIT);
  const copperCF = calculateAnnualCashFlow(copperREIT);
  const modernCF = calculateAnnualCashFlow(modernREIT);
  
  assert(goldenCF < silverCF, 'Golden < Silver (more dampening)');
  assert(silverCF < bronzeCF, 'Silver < Bronze');
  assert(bronzeCF < copperCF, 'Bronze < Copper');
  assert(copperCF < modernCF, 'Copper < Modern');
  
  // Canon multipliers
  resetAll();
  const { reit: coreREIT } = createTestREIT({ canon: 'CORE', baseCashFlow, houseAlignmentScore: baseHouseScore });
  const { reit: secondaryREIT } = createTestREIT({ canon: 'SECONDARY', baseCashFlow, houseAlignmentScore: baseHouseScore });
  const { reit: alternateREIT } = createTestREIT({ canon: 'ALTERNATE', baseCashFlow, houseAlignmentScore: baseHouseScore });
  const { reit: elseworldsREIT } = createTestREIT({ canon: 'ELSEWORLDS', baseCashFlow, houseAlignmentScore: baseHouseScore });
  
  const coreCF = calculateAnnualCashFlow(coreREIT);
  const secondaryCF = calculateAnnualCashFlow(secondaryREIT);
  const alternateCF = calculateAnnualCashFlow(alternateREIT);
  const elseworldsCF = calculateAnnualCashFlow(elseworldsREIT);
  
  assert(coreCF > secondaryCF, 'CORE > SECONDARY');
  assert(secondaryCF > alternateCF, 'SECONDARY > ALTERNATE');
  assert(alternateCF > elseworldsCF, 'ALTERNATE > ELSEWORLDS');
}

// ========================================
// GROUP 10 — HOUSE ALIGNMENT
// ========================================

function testGroup10_HouseAlignment(): void {
  group('GROUP 10 — HOUSE ALIGNMENT');
  resetAll();
  
  const baseCashFlow = 100000;
  
  // Low alignment reduces yield
  const { reit: lowAlignment } = createTestREIT({ baseCashFlow, houseAlignmentScore: 0.0 });
  const lowCF = calculateAnnualCashFlow(lowAlignment);
  
  // High alignment boosts yield
  resetAll();
  const { reit: highAlignment } = createTestREIT({ baseCashFlow, houseAlignmentScore: 1.0 });
  const highCF = calculateAnnualCashFlow(highAlignment);
  
  assert(highCF > lowCF, 'High alignment > low alignment');
  
  // Mid alignment is in between
  resetAll();
  const { reit: midAlignment } = createTestREIT({ baseCashFlow, houseAlignmentScore: 0.5 });
  const midCF = calculateAnnualCashFlow(midAlignment);
  
  assert(midCF > lowCF, 'Mid > Low alignment');
  assert(midCF < highCF, 'Mid < High alignment');
  
  // Alignment affects NAV
  assert(lowAlignment.nav < midAlignment.nav || lowAlignment.nav < highAlignment.nav, 'Low alignment has lower NAV');
}

// ========================================
// GROUP 11 — OBSERVATION LAYER (STENOGRAPHER)
// ========================================

function testGroup11_ObservationLayer(): void {
  group('GROUP 11 — OBSERVATION LAYER (STENOGRAPHER)');
  resetAll();
  
  // Charter creation logged
  const charter = createREITCharter(
    'CPO-001',
    'cpo',
    {},
    { allowedIncomeModels: ['LEASE'], maxCashFlow: 100000, requiredHouseAlignment: null },
    { requiredRoles: [], vetoRoles: [] }
  );
  
  let log = getLog({ system: 'REIT' });
  assert(log.entries.some(e => e.event === 'REIT_IPO_PROPOSED'), 'REIT_IPO_PROPOSED logged');
  
  // Mandate awarded logged
  approveREITCharter(charter.data!.id, 'cpo');
  createREIT(charter.data!.id, 'MANDATE-001', {
    name: 'Test REIT',
    underlyingType: 'FACILITY',
    era: 'MODERN',
    canon: 'CORE',
    owner: 'Publisher',
    ownerType: 'PUBLISHER',
    incomeModel: 'LEASE',
    baseCashFlow: 100000,
    governanceState: 'ACTIVE',
    houseAlignment: 'TEST',
    houseAlignmentScore: 0.8
  });
  completeREITIPO(charter.data!.reitId, 'MANDATE-001');
  
  log = getLog({ system: 'REIT' });
  assert(log.entries.some(e => e.event === 'REIT_MANDATE_AWARDED'), 'REIT_MANDATE_AWARDED logged');
  
  // Yield distributed logged
  distributeQuarterlyYield(charter.data!.reitId, '2025-Q1', 'senior_partner');
  log = getLog({ system: 'REIT' });
  assert(log.entries.some(e => e.event === 'REIT_YIELD_DISTRIBUTED'), 'REIT_YIELD_DISTRIBUTED logged');
  
  // Governance downgrade logged
  triggerDistressEvent(charter.data!.reitId, 'Test', 'cpo');
  log = getLog({ system: 'REIT' });
  assert(log.entries.some(e => e.event === 'REIT_GOVERNANCE_DOWNGRADE'), 'REIT_GOVERNANCE_DOWNGRADE logged');
  
  // Distress event logged on any distress trigger
  assert(log.entries.some(e => e.event === 'REIT_DISTRESS_EVENT'), 'REIT_DISTRESS_EVENT logged');
  
  // Failure declared logged
  resetAll();
  const { reitId } = createTestREIT();
  declareREITFailure(reitId, 'Test', 'AGENCY', [], 0, 0, [], 'cgo');
  log = getLog({ system: 'REIT' });
  assert(log.entries.some(e => e.event === 'REIT_FAILURE_DECLARED'), 'REIT_FAILURE_DECLARED logged');
  assert(log.entries.some(e => e.event === 'REIT_AUTOPSY_PUBLISHED'), 'REIT_AUTOPSY_PUBLISHED logged');
}

// ========================================
// INVARIANT TESTS
// ========================================

function testInvariants(): void {
  group('INVARIANT TESTS');
  resetAll();
  
  // NAV never negative
  const { reit } = createTestREIT({ baseCashFlow: 1 });
  assert(reit.nav >= 0, 'NAV never negative (low cash flow)');
  
  // Failed REIT NAV = 0
  const { reitId } = createTestREIT();
  declareREITFailure(reitId, 'Test', 'AGENCY', [], 0, 0, [], 'cgo');
  const failed = getREIT(reitId)!;
  assert(failed.nav === 0, 'Failed REIT NAV = 0');
  
  // Yield never exceeds cash flow
  resetAll();
  const { reitId: yieldId, reit: yieldReit } = createTestREIT({ baseCashFlow: 100000 });
  completeREITIPO(yieldId, 'MANDATE-001');
  const yieldResult = distributeQuarterlyYield(yieldId, '2025-Q1', 'senior_partner');
  const annualCashFlow = calculateAnnualCashFlow(yieldReit);
  assert(yieldResult.data!.amount <= annualCashFlow / 4 + 0.01, 'Quarterly yield ≤ annual/4');
  
  // Volatility factor always 0.12
  const { reit: volatilityReit } = createTestREIT();
  assert(volatilityReit.volatilityFactor === 0.12, 'Volatility factor = 0.12');
  
  // REIT failure does not affect pricing layers (structural isolation)
  const isolation = validateREITStructuralIsolation();
  assert(isolation.canAccessPricing === false, 'Failure does not unlock pricing access');
  assert(isolation.canAccessWAV === false, 'Failure does not unlock WAV access');
}

// ========================================
// RUN ALL TESTS
// ========================================

function runAllTests(): void {
  console.log('========================================');
  console.log('REIT LAYER ACCEPTANCE TESTS');
  console.log('========================================');
  
  testGroup1_CreationAndIPOGating();
  testGroup2_RoleEnforcement();
  testGroup3_NAVCalculation();
  testGroup4_YieldDistribution();
  testGroup5_GovernanceStateTransitions();
  testGroup6_ConsortiumRequirements();
  testGroup7_FailureModesAndAutopsies();
  testGroup8_StructuralIsolation();
  testGroup9_EraAndCanonMechanics();
  testGroup10_HouseAlignment();
  testGroup11_ObservationLayer();
  testInvariants();
  
  console.log('\n========================================');
  console.log(`PASSED: ${passed}/${passed + failed}`);
  console.log(`FAILED: ${failed}/${passed + failed}`);
  console.log('========================================');
  
  if (failedTests.length > 0) {
    console.log('\nFailed tests:');
    failedTests.forEach(t => console.log(`  - ${t}`));
    console.log('\n❌ SOME TESTS FAILED — REVIEW REQUIRED');
  } else {
    console.log('\n✅ ALL TESTS PASSED — REIT LAYER READY');
  }
}

runAllTests();
