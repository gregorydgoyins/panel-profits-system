/**
 * MUNICIPAL DEBT LAYER — ACCEPTANCE TESTS
 * 
 * "Trust Backed by Governance, Not Profit"
 * 
 * Tests validate:
 * - Treasury baseline integration
 * - Governance spread correctness
 * - House alignment math
 * - Tax advantage application
 * - Liquidity penalty application
 * - Role gating enforcement
 * - Coupon payment accuracy
 * - Governance failure transitions
 * - Default & recovery logic
 * - Autopsy issuance
 * - Structural isolation hard-fails
 * - Regression vs Corporate Debt
 * - Observation logging
 */

import {
  resetAll,
  registerIssuer,
  getIssuer,
  updateIssuerTrades,
  updateHouseAlignment,
  calculateMunicipalYield,
  calculateBondPrice,
  draftBondIssuance,
  approveBondIssuance,
  vetoBondIssuance,
  purchaseBond,
  sellBond,
  processCouponPayment,
  recordGovernanceFailure,
  applyRecovery,
  redeemAtMaturity,
  getBond,
  getHolderBonds,
  getAvailableBonds,
  getAllBonds,
  getCouponSchedule,
  getAutopsy,
  getAllAutopsies,
  validateStructuralIsolation,
  getMunicipalDebtStats,
  compareToCorporateDebt,
  attemptAffectWAV,
  attemptAffectAVE,
  attemptAffectTAW,
  attemptCollateralize,
  attemptMargin,
  attemptWrap,
  attemptStructure,
  attemptNarrativeLink,
  attemptDerivative,
  setObservationCallback,
  MunicipalDebtIntegrityViolation,
  CrossPlaneViolation,
  type MunicipalIssuer,
  type IssuerType,
  type HouseAlignment,
  type JurisdictionType
} from '../services/municipalDebtService';

import { getRiskFreeRate } from '../services/treasuryService';

let passed = 0;
let failed = 0;
const failedTests: string[] = [];
let observationLog: { event: string; data: any }[] = [];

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
    console.log(`  ✗ ${message} (actual: ${actual}, expected: ${expected}, diff: ${diff})`);
    failed++;
    failedTests.push(message);
  }
}

function group(name: string): void {
  console.log(`\n${name}`);
  console.log('─'.repeat(60));
}

function resetObservations(): void {
  observationLog = [];
}

function captureObservation(event: string, data: any): void {
  observationLog.push({ event, data });
}

function createTestIssuer(
  type: IssuerType,
  overrides?: Partial<MunicipalIssuer>
): MunicipalIssuer {
  return {
    id: `issuer-${type.toLowerCase()}-${Date.now()}-${Math.random()}`,
    name: `Test ${type}`,
    type,
    jurisdictionType: 'CORE_CANON_CITY',
    houseAlignment: 'NEUTRAL',
    supportingHouses: [],
    opposingHouses: [],
    priorStressEvents: 0,
    priorDefaults: 0,
    recoveredDefault: false,
    tradesLast30Days: 25,
    ...overrides
  };
}

// ============================================================
// TEST GROUPS
// ============================================================

function testTreasuryBaselineIntegration(): void {
  group('GROUP 1 — TREASURY BASELINE INTEGRATION');
  resetAll();
  
  const treasuryRate5y = getRiskFreeRate(5);
  assert(treasuryRate5y === 0.0240, 'Treasury 5y rate = 2.40%');
  
  const majorCity = createTestIssuer('MAJOR_CITY');
  registerIssuer(majorCity);
  
  const yieldComponents = calculateMunicipalYield(5, majorCity);
  assert(yieldComponents.treasuryYield === treasuryRate5y, 'Treasury yield component correct');
  
  const preTaxYield = yieldComponents.treasuryYield + yieldComponents.governanceSpread + 
                      yieldComponents.politicalRiskAdjustment + yieldComponents.liquidityPenalty;
  assert(preTaxYield > treasuryRate5y, 'Pre-tax municipal yield > Treasury');
  assert(yieldComponents.taxAdvantage > 0, 'Tax advantage applied');
}

function testGovernanceSpread(): void {
  group('GROUP 2 — GOVERNANCE SPREAD (BASE RISK)');
  resetAll();
  
  const majorCity = createTestIssuer('MAJOR_CITY');
  const region = createTestIssuer('REGION');
  const district = createTestIssuer('DISTRICT');
  const specialZone = createTestIssuer('SPECIAL_ZONE');
  
  registerIssuer(majorCity);
  registerIssuer(region);
  registerIssuer(district);
  registerIssuer(specialZone);
  
  const cityYield = calculateMunicipalYield(5, majorCity);
  assertClose(cityYield.governanceSpread, 0.0040, 0.0001, 'Major City spread = +0.40%');
  
  const regionYield = calculateMunicipalYield(5, region);
  assertClose(regionYield.governanceSpread, 0.0030, 0.0001, 'Region spread = +0.30%');
  
  const districtYield = calculateMunicipalYield(5, district);
  assertClose(districtYield.governanceSpread, 0.0085, 0.0001, 'District spread = +0.85%');
  
  const zoneYield = calculateMunicipalYield(5, specialZone);
  assertClose(zoneYield.governanceSpread, 0.0120, 0.0001, 'Special Zone spread = +1.20%');
}

function testHouseAlignmentEffect(): void {
  group('GROUP 3 — HOUSE ALIGNMENT EFFECT');
  resetAll();
  
  const supportedIssuer = createTestIssuer('MAJOR_CITY', { houseAlignment: 'STRONG_SUPPORT' });
  registerIssuer(supportedIssuer);
  const supportedYield = calculateMunicipalYield(5, supportedIssuer);
  
  const neutralIssuer = createTestIssuer('MAJOR_CITY', { houseAlignment: 'NEUTRAL' });
  registerIssuer(neutralIssuer);
  const neutralYield = calculateMunicipalYield(5, neutralIssuer);
  
  const opposedIssuer = createTestIssuer('MAJOR_CITY', { houseAlignment: 'OPPOSITION' });
  registerIssuer(opposedIssuer);
  const opposedYield = calculateMunicipalYield(5, opposedIssuer);
  
  const conflictIssuer = createTestIssuer('MAJOR_CITY', { houseAlignment: 'CONFLICT' });
  registerIssuer(conflictIssuer);
  const conflictYield = calculateMunicipalYield(5, conflictIssuer);
  
  assert(supportedYield.total < neutralYield.total, 'Strong support yields less than neutral');
  assert(neutralYield.total < opposedYield.total, 'Neutral yields less than opposition');
  assert(opposedYield.total < conflictYield.total, 'Opposition yields less than conflict');
  
  const supportEffect = supportedYield.politicalRiskAdjustment - neutralYield.politicalRiskAdjustment;
  assertClose(supportEffect, -0.0030, 0.0001, 'Strong support = -0.30% vs neutral');
  
  const opposedEffect = opposedYield.politicalRiskAdjustment - neutralYield.politicalRiskAdjustment;
  assertClose(opposedEffect, 0.0060, 0.0001, 'Opposition = +0.60% vs neutral');
  
  const conflictEffect = conflictYield.politicalRiskAdjustment - neutralYield.politicalRiskAdjustment;
  assertClose(conflictEffect, 0.0100, 0.0001, 'Conflict = +1.00% vs neutral');
}

function testGovernanceCompetence(): void {
  group('GROUP 4 — GOVERNANCE COMPETENCE SCORE');
  resetAll();
  
  const cleanIssuer = createTestIssuer('MAJOR_CITY');
  registerIssuer(cleanIssuer);
  const cleanYield = calculateMunicipalYield(5, cleanIssuer);
  
  const stressedIssuer = createTestIssuer('MAJOR_CITY', { priorStressEvents: 1 });
  registerIssuer(stressedIssuer);
  const stressedYield = calculateMunicipalYield(5, stressedIssuer);
  
  const defaultedIssuer = createTestIssuer('MAJOR_CITY', { priorDefaults: 1 });
  registerIssuer(defaultedIssuer);
  const defaultedYield = calculateMunicipalYield(5, defaultedIssuer);
  
  const recoveredIssuer = createTestIssuer('MAJOR_CITY', { priorDefaults: 1, recoveredDefault: true });
  registerIssuer(recoveredIssuer);
  const recoveredYield = calculateMunicipalYield(5, recoveredIssuer);
  
  assert(cleanYield.total < stressedYield.total, 'Clean history yields less than stressed');
  assert(stressedYield.total < defaultedYield.total, 'Stressed yields less than defaulted');
  assert(recoveredYield.total < defaultedYield.total, 'Recovered yields less than defaulted');
}

function testTaxAdvantage(): void {
  group('GROUP 5 — TAX ADVANTAGE');
  resetAll();
  
  const coreCity = createTestIssuer('MAJOR_CITY', { jurisdictionType: 'CORE_CANON_CITY' });
  registerIssuer(coreCity);
  const coreYield = calculateMunicipalYield(5, coreCity);
  assertClose(coreYield.taxAdvantage, 0.0040, 0.0001, 'Core Canon City tax advantage = 0.40%');
  
  const region = createTestIssuer('MAJOR_CITY', { jurisdictionType: 'RECOGNIZED_REGION' });
  registerIssuer(region);
  const regionYield = calculateMunicipalYield(5, region);
  assertClose(regionYield.taxAdvantage, 0.0030, 0.0001, 'Recognized Region tax advantage = 0.30%');
  
  const district = createTestIssuer('MAJOR_CITY', { jurisdictionType: 'DISTRICT_ZONE' });
  registerIssuer(district);
  const districtYield = calculateMunicipalYield(5, district);
  assertClose(districtYield.taxAdvantage, 0.0015, 0.0001, 'District Zone tax advantage = 0.15%');
  
  const unrecognized = createTestIssuer('MAJOR_CITY', { jurisdictionType: 'UNRECOGNIZED' });
  registerIssuer(unrecognized);
  const unrecYield = calculateMunicipalYield(5, unrecognized);
  assertClose(unrecYield.taxAdvantage, 0.0000, 0.0001, 'Unrecognized = 0.00% tax advantage');
  
  assert(coreYield.total < unrecYield.total, 'Core Canon City yields less than unrecognized (tax benefit)');
}

function testLiquidityPenalty(): void {
  group('GROUP 6 — LIQUIDITY PENALTY');
  resetAll();
  
  const liquidIssuer = createTestIssuer('MAJOR_CITY', { tradesLast30Days: 25 });
  registerIssuer(liquidIssuer);
  const liquidYield = calculateMunicipalYield(5, liquidIssuer);
  assertClose(liquidYield.liquidityPenalty, 0.0000, 0.0001, '≥20 trades = no penalty');
  
  const mediumIssuer = createTestIssuer('MAJOR_CITY', { tradesLast30Days: 15 });
  registerIssuer(mediumIssuer);
  const mediumYield = calculateMunicipalYield(5, mediumIssuer);
  assertClose(mediumYield.liquidityPenalty, 0.0030, 0.0001, '10-19 trades = +0.30%');
  
  const illiquidIssuer = createTestIssuer('MAJOR_CITY', { tradesLast30Days: 5 });
  registerIssuer(illiquidIssuer);
  const illiquidYield = calculateMunicipalYield(5, illiquidIssuer);
  assertClose(illiquidYield.liquidityPenalty, 0.0075, 0.0001, '<10 trades = +0.75%');
}

function testYieldFormula(): void {
  group('GROUP 7 — YIELD FORMULA VERIFICATION');
  resetAll();
  
  const issuer = createTestIssuer('MAJOR_CITY', {
    jurisdictionType: 'CORE_CANON_CITY',
    houseAlignment: 'NEUTRAL',
    tradesLast30Days: 25
  });
  registerIssuer(issuer);
  
  const yieldComponents = calculateMunicipalYield(5, issuer);
  const expectedTotal = yieldComponents.treasuryYield + yieldComponents.governanceSpread +
                        yieldComponents.politicalRiskAdjustment + yieldComponents.liquidityPenalty -
                        yieldComponents.taxAdvantage;
  
  assertClose(yieldComponents.total, expectedTotal, 0.0001, 'Total = Treasury + Governance + Political + Liquidity - Tax');
}

function testRoleGatingDraft(): void {
  group('GROUP 8 — ROLE GATING (DRAFT)');
  resetAll();
  
  const issuer = createTestIssuer('MAJOR_CITY');
  registerIssuer(issuer);
  
  const cpoResult = draftBondIssuance(issuer.id, 'GENERAL_OBLIGATION', 10000, 5, 'CPO', 'cpo-001');
  assert(cpoResult.success === true, 'CPO can draft');
  
  const croResult = draftBondIssuance(issuer.id, 'REVENUE_BOND', 10000, 5, 'CRO', 'cro-001');
  assert(croResult.success === true, 'CRO can draft');
  
  const cloResult = draftBondIssuance(issuer.id, 'GENERAL_OBLIGATION', 10000, 5, 'CLO', 'clo-001');
  assert(cloResult.success === true, 'CLO can draft');
  
  const cgoResult = draftBondIssuance(issuer.id, 'REVENUE_BOND', 10000, 5, 'CGO', 'cgo-001');
  assert(cgoResult.success === true, 'CGO can draft');
  
  const ceoResult = draftBondIssuance(issuer.id, 'SPECIAL_DISTRICT_NOTE', 10000, 5, 'CEO', 'ceo-001');
  assert(ceoResult.success === true, 'CEO can draft');
  
  let playerThrew = false;
  try {
    draftBondIssuance(issuer.id, 'GENERAL_OBLIGATION', 10000, 5, 'PLAYER', 'player-001');
  } catch (e) {
    if (e instanceof CrossPlaneViolation) playerThrew = true;
  }
  assert(playerThrew, 'Player cannot draft (CrossPlaneViolation)');
  
  let partnerThrew = false;
  try {
    draftBondIssuance(issuer.id, 'GENERAL_OBLIGATION', 10000, 5, 'SENIOR_PARTNER', 'sp-001');
  } catch (e) {
    if (e instanceof CrossPlaneViolation) partnerThrew = true;
  }
  assert(partnerThrew, 'Senior Partner cannot draft (CrossPlaneViolation)');
}

function testRoleGatingApproval(): void {
  group('GROUP 9 — ROLE GATING (APPROVAL)');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const issuer = createTestIssuer('MAJOR_CITY');
  registerIssuer(issuer);
  const draft = draftBondIssuance(issuer.id, 'GENERAL_OBLIGATION', 10000, 5, 'CPO', 'cpo-001');
  
  const ownerResult = approveBondIssuance(draft.bondId!, 'AGENCY_OWNER', 'owner-001');
  assert(ownerResult.success === true, 'Agency Owner can approve');
  
  const issuedObs = observationLog.find(o => o.event === 'MUNICIPAL_DEBT_ISSUED');
  assert(issuedObs !== undefined, 'MUNICIPAL_DEBT_ISSUED logged on approval');
  
  const draft2 = draftBondIssuance(issuer.id, 'REVENUE_BOND', 10000, 5, 'CPO', 'cpo-001');
  
  let cpoThrew = false;
  try {
    approveBondIssuance(draft2.bondId!, 'CPO', 'cpo-001');
  } catch (e) {
    if (e instanceof CrossPlaneViolation) cpoThrew = true;
  }
  assert(cpoThrew, 'CPO cannot approve (CrossPlaneViolation)');
}

function testRoleGatingExecution(): void {
  group('GROUP 10 — ROLE GATING (EXECUTION)');
  resetAll();
  
  const issuer = createTestIssuer('MAJOR_CITY');
  registerIssuer(issuer);
  const draft = draftBondIssuance(issuer.id, 'GENERAL_OBLIGATION', 10000, 5, 'CPO', 'cpo-001');
  approveBondIssuance(draft.bondId!, 'AGENCY_OWNER', 'owner-001');
  
  const spResult = purchaseBond(draft.bondId!, 'player-001', 'PLAYER', 'SENIOR_PARTNER');
  assert(spResult.success === true, 'Senior Partner can execute purchase');
  assert(spResult.price !== undefined, 'Price returned');
  
  const issuer2 = createTestIssuer('REGION');
  registerIssuer(issuer2);
  const draft2 = draftBondIssuance(issuer2.id, 'REVENUE_BOND', 10000, 5, 'CPO', 'cpo-001');
  approveBondIssuance(draft2.bondId!, 'AGENCY_OWNER', 'owner-001');
  
  let playerThrew = false;
  try {
    purchaseBond(draft2.bondId!, 'player-001', 'PLAYER', 'PLAYER');
  } catch (e) {
    if (e instanceof CrossPlaneViolation) playerThrew = true;
  }
  assert(playerThrew, 'Player cannot execute (CrossPlaneViolation)');
}

function testInstrumentTypes(): void {
  group('GROUP 11 — INSTRUMENT TYPES');
  resetAll();
  
  const issuer = createTestIssuer('MAJOR_CITY');
  registerIssuer(issuer);
  
  const goBond = draftBondIssuance(issuer.id, 'GENERAL_OBLIGATION', 10000, 10, 'CPO', 'cpo-001');
  assert(goBond.success === true, 'General Obligation bond created');
  
  const revBond = draftBondIssuance(issuer.id, 'REVENUE_BOND', 10000, 15, 'CPO', 'cpo-001');
  assert(revBond.success === true, 'Revenue Bond created');
  
  const distNote = draftBondIssuance(issuer.id, 'SPECIAL_DISTRICT_NOTE', 10000, 5, 'CPO', 'cpo-001');
  assert(distNote.success === true, 'Special District Note created');
  
  const invalidTenor = draftBondIssuance(issuer.id, 'GENERAL_OBLIGATION', 10000, 35, 'CPO', 'cpo-001');
  assert(invalidTenor.success === false, '35-year tenor rejected');
}

function testCouponSchedule(): void {
  group('GROUP 12 — COUPON SCHEDULE');
  resetAll();
  
  const issuer = createTestIssuer('MAJOR_CITY');
  registerIssuer(issuer);
  
  const bond5y = draftBondIssuance(issuer.id, 'GENERAL_OBLIGATION', 10000, 5, 'CPO', 'cpo-001');
  let schedule = getCouponSchedule(bond5y.bondId!);
  assert(schedule.length === 10, '5-year bond = 10 semi-annual payments');
  
  const bond10y = draftBondIssuance(issuer.id, 'REVENUE_BOND', 10000, 10, 'CPO', 'cpo-001');
  schedule = getCouponSchedule(bond10y.bondId!);
  assert(schedule.length === 20, '10-year bond = 20 semi-annual payments');
}

function testCouponPayments(): void {
  group('GROUP 13 — COUPON PAYMENTS');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const issuer = createTestIssuer('MAJOR_CITY');
  registerIssuer(issuer);
  
  const draft = draftBondIssuance(issuer.id, 'GENERAL_OBLIGATION', 10000, 5, 'CPO', 'cpo-001');
  approveBondIssuance(draft.bondId!, 'AGENCY_OWNER', 'owner-001');
  purchaseBond(draft.bondId!, 'player-001', 'PLAYER', 'SENIOR_PARTNER');
  
  const payment = processCouponPayment(draft.bondId!, 1);
  assert(payment.success === true, 'Coupon payment processed');
  assert(payment.amount! > 0, 'Coupon amount > 0');
  
  const couponObs = observationLog.find(o => o.event === 'MUNICIPAL_COUPON_PAID');
  assert(couponObs !== undefined, 'MUNICIPAL_COUPON_PAID logged');
  
  const schedule = getCouponSchedule(draft.bondId!);
  const scheduledAmount = schedule[0].scheduledAmount;
  assertClose(payment.amount!, scheduledAmount, 0.01, 'Full coupon paid when ACTIVE');
}

function testGovernanceFailureTransitions(): void {
  group('GROUP 14 — GOVERNANCE FAILURE TRANSITIONS');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const issuer = createTestIssuer('MAJOR_CITY');
  registerIssuer(issuer);
  
  const draft = draftBondIssuance(issuer.id, 'GENERAL_OBLIGATION', 10000, 5, 'CPO', 'cpo-001');
  approveBondIssuance(draft.bondId!, 'AGENCY_OWNER', 'owner-001');
  
  let bond = getBond(draft.bondId!);
  assert(bond!.state === 'ACTIVE', 'Initial state = ACTIVE');
  
  recordGovernanceFailure(draft.bondId!, 'House withdrawal');
  bond = getBond(draft.bondId!);
  assert(bond!.state === 'STRESSED', 'After 1 failure = STRESSED');
  
  const schedule = getCouponSchedule(draft.bondId!);
  processCouponPayment(draft.bondId!, 1);
  const paidSchedule = getCouponSchedule(draft.bondId!);
  const stressedPayment = paidSchedule.find(p => p.periodNumber === 1);
  assertClose(stressedPayment!.actualAmount, stressedPayment!.scheduledAmount * 0.80, 0.01, 'STRESSED = 80% coupon');
  
  recordGovernanceFailure(draft.bondId!, 'Charter violation');
  bond = getBond(draft.bondId!);
  assert(bond!.state === 'DISTRESSED', 'After 2 failures = DISTRESSED');
  
  processCouponPayment(draft.bondId!, 2);
  const distressedSchedule = getCouponSchedule(draft.bondId!);
  const distressedPayment = distressedSchedule.find(p => p.periodNumber === 2);
  assertClose(distressedPayment!.actualAmount, distressedPayment!.scheduledAmount * 0.60, 0.01, 'DISTRESSED = 60% coupon');
  
  recordGovernanceFailure(draft.bondId!, 'Legitimacy collapse');
  bond = getBond(draft.bondId!);
  assert(bond!.state === 'DEFAULTED', 'After 3 failures = DEFAULTED');
  
  const defaultObs = observationLog.find(o => o.event === 'MUNICIPAL_DEFAULT_DECLARED');
  assert(defaultObs !== undefined, 'MUNICIPAL_DEFAULT_DECLARED logged');
}

function testRecoveryMechanics(): void {
  group('GROUP 15 — RECOVERY MECHANICS');
  resetAll();
  
  const majorCity = createTestIssuer('MAJOR_CITY');
  registerIssuer(majorCity);
  const cityDraft = draftBondIssuance(majorCity.id, 'GENERAL_OBLIGATION', 10000, 5, 'CPO', 'cpo-001');
  approveBondIssuance(cityDraft.bondId!, 'AGENCY_OWNER', 'owner-001');
  recordGovernanceFailure(cityDraft.bondId!, 'f1');
  recordGovernanceFailure(cityDraft.bondId!, 'f2');
  recordGovernanceFailure(cityDraft.bondId!, 'f3');
  const cityRecovery = applyRecovery(cityDraft.bondId!, ['exec-001'], ['failure'], ['instability']);
  assertClose(cityRecovery.recoveryAmount!, 7000, 0.01, 'Major City recovery = 70%');
  
  const region = createTestIssuer('REGION');
  registerIssuer(region);
  const regionDraft = draftBondIssuance(region.id, 'REVENUE_BOND', 10000, 5, 'CPO', 'cpo-001');
  approveBondIssuance(regionDraft.bondId!, 'AGENCY_OWNER', 'owner-001');
  recordGovernanceFailure(regionDraft.bondId!, 'f1');
  recordGovernanceFailure(regionDraft.bondId!, 'f2');
  recordGovernanceFailure(regionDraft.bondId!, 'f3');
  const regionRecovery = applyRecovery(regionDraft.bondId!, ['exec-002'], ['failure'], ['instability']);
  assertClose(regionRecovery.recoveryAmount!, 6500, 0.01, 'Region recovery = 65%');
  
  const district = createTestIssuer('DISTRICT');
  registerIssuer(district);
  const districtDraft = draftBondIssuance(district.id, 'SPECIAL_DISTRICT_NOTE', 10000, 5, 'CPO', 'cpo-001');
  approveBondIssuance(districtDraft.bondId!, 'AGENCY_OWNER', 'owner-001');
  recordGovernanceFailure(districtDraft.bondId!, 'f1');
  recordGovernanceFailure(districtDraft.bondId!, 'f2');
  recordGovernanceFailure(districtDraft.bondId!, 'f3');
  const districtRecovery = applyRecovery(districtDraft.bondId!, ['exec-003'], ['failure'], ['instability']);
  assertClose(districtRecovery.recoveryAmount!, 4000, 0.01, 'District recovery = 40%');
  
  const specialZone = createTestIssuer('SPECIAL_ZONE');
  registerIssuer(specialZone);
  const zoneDraft = draftBondIssuance(specialZone.id, 'SPECIAL_DISTRICT_NOTE', 10000, 5, 'CPO', 'cpo-001');
  approveBondIssuance(zoneDraft.bondId!, 'AGENCY_OWNER', 'owner-001');
  recordGovernanceFailure(zoneDraft.bondId!, 'f1');
  recordGovernanceFailure(zoneDraft.bondId!, 'f2');
  recordGovernanceFailure(zoneDraft.bondId!, 'f3');
  const zoneRecovery = applyRecovery(zoneDraft.bondId!, ['exec-004'], ['failure'], ['instability']);
  assertClose(zoneRecovery.recoveryAmount!, 2500, 0.01, 'Special Zone recovery = 25%');
}

function testAutopsySystem(): void {
  group('GROUP 16 — AUTOPSY SYSTEM');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const issuer = createTestIssuer('MAJOR_CITY', { opposingHouses: ['HOUSE_VEIDT'] });
  registerIssuer(issuer);
  const draft = draftBondIssuance(issuer.id, 'GENERAL_OBLIGATION', 10000, 5, 'CPO', 'cpo-001');
  approveBondIssuance(draft.bondId!, 'AGENCY_OWNER', 'owner-001');
  recordGovernanceFailure(draft.bondId!, 'House withdrawal');
  recordGovernanceFailure(draft.bondId!, 'Charter violation');
  recordGovernanceFailure(draft.bondId!, 'Legitimacy collapse');
  
  const recovery = applyRecovery(
    draft.bondId!, 
    ['exec-001', 'exec-002'], 
    ['House withdrawal', 'Charter violation', 'Legitimacy collapse'],
    ['Political unrest', 'Fiscal crisis']
  );
  
  assert(recovery.autopsy !== undefined, 'Autopsy created');
  assert(recovery.autopsy!.governanceFailures.length === 3, 'Governance failures recorded');
  assert(recovery.autopsy!.responsibleExecutives.length === 2, 'Executives recorded');
  assert(recovery.autopsy!.agencyExposure === 10000, 'Exposure recorded');
  assert(recovery.autopsy!.houseConflicts.includes('HOUSE_VEIDT'), 'House conflict recorded');
  assert(recovery.autopsy!.politicalInstabilityMarkers.length === 2, 'Instability markers recorded');
  assert(recovery.autopsy!.totalGovernanceFailures === 3, 'Total failures recorded');
  
  const autopsyObs = observationLog.find(o => o.event === 'MUNICIPAL_AUTOPSY_PUBLISHED');
  assert(autopsyObs !== undefined, 'MUNICIPAL_AUTOPSY_PUBLISHED logged');
  
  const savedAutopsy = getAutopsy(draft.bondId!);
  assert(savedAutopsy !== undefined, 'Autopsy persisted');
  
  const updatedIssuer = getIssuer(issuer.id);
  assert(updatedIssuer!.priorDefaults === 1, 'Issuer prior defaults incremented');
}

function testStructuralIsolation(): void {
  group('GROUP 17 — STRUCTURAL ISOLATION');
  resetAll();
  
  const issuer = createTestIssuer('MAJOR_CITY');
  registerIssuer(issuer);
  const draft = draftBondIssuance(issuer.id, 'GENERAL_OBLIGATION', 10000, 5, 'CPO', 'cpo-001');
  const id = draft.bondId!;
  
  let wavThrew = false;
  try { attemptAffectWAV(id); } catch (e) { if (e instanceof MunicipalDebtIntegrityViolation) wavThrew = true; }
  assert(wavThrew, 'attemptAffectWAV throws');
  
  let aveThrew = false;
  try { attemptAffectAVE(id); } catch (e) { if (e instanceof MunicipalDebtIntegrityViolation) aveThrew = true; }
  assert(aveThrew, 'attemptAffectAVE throws');
  
  let tawThrew = false;
  try { attemptAffectTAW(id); } catch (e) { if (e instanceof MunicipalDebtIntegrityViolation) tawThrew = true; }
  assert(tawThrew, 'attemptAffectTAW throws');
  
  let collateralThrew = false;
  try { attemptCollateralize(id); } catch (e) { if (e instanceof MunicipalDebtIntegrityViolation) collateralThrew = true; }
  assert(collateralThrew, 'attemptCollateralize throws');
  
  let marginThrew = false;
  try { attemptMargin(id); } catch (e) { if (e instanceof MunicipalDebtIntegrityViolation) marginThrew = true; }
  assert(marginThrew, 'attemptMargin throws');
  
  let wrapThrew = false;
  try { attemptWrap(id); } catch (e) { if (e instanceof MunicipalDebtIntegrityViolation) wrapThrew = true; }
  assert(wrapThrew, 'attemptWrap throws');
  
  let structureThrew = false;
  try { attemptStructure(id); } catch (e) { if (e instanceof MunicipalDebtIntegrityViolation) structureThrew = true; }
  assert(structureThrew, 'attemptStructure throws');
  
  let narrativeThrew = false;
  try { attemptNarrativeLink(id); } catch (e) { if (e instanceof MunicipalDebtIntegrityViolation) narrativeThrew = true; }
  assert(narrativeThrew, 'attemptNarrativeLink throws');
  
  let derivativeThrew = false;
  try { attemptDerivative(id); } catch (e) { if (e instanceof MunicipalDebtIntegrityViolation) derivativeThrew = true; }
  assert(derivativeThrew, 'attemptDerivative throws');
}

function testIsolationValidation(): void {
  group('GROUP 18 — ISOLATION VALIDATION');
  resetAll();
  
  const isolation = validateStructuralIsolation();
  
  assert(isolation.canAffectWAV === false, 'canAffectWAV = false');
  assert(isolation.canAffectAVE === false, 'canAffectAVE = false');
  assert(isolation.canAffectTAW === false, 'canAffectTAW = false');
  assert(isolation.canCollateralize === false, 'canCollateralize = false');
  assert(isolation.canMargin === false, 'canMargin = false');
  assert(isolation.canWrap === false, 'canWrap = false');
  assert(isolation.canStructure === false, 'canStructure = false');
  assert(isolation.canNarrativeLink === false, 'canNarrativeLink = false');
  assert(isolation.canDerivative === false, 'canDerivative = false');
}

function testPricingMath(): void {
  group('GROUP 19 — PRICING MATH');
  resetAll();
  
  const parAtYield = calculateBondPrice(1000, 0.05, 0.05, 5, 2);
  assertClose(parAtYield, 1000, 1, 'At-par when coupon = yield');
  
  const premium = calculateBondPrice(1000, 0.06, 0.05, 5, 2);
  assert(premium > 1000, 'Premium when coupon > yield');
  
  const discount = calculateBondPrice(1000, 0.04, 0.05, 5, 2);
  assert(discount < 1000, 'Discount when coupon < yield');
}

function testVeto(): void {
  group('GROUP 20 — CGO VETO');
  resetAll();
  
  const issuer = createTestIssuer('MAJOR_CITY');
  registerIssuer(issuer);
  const draft = draftBondIssuance(issuer.id, 'GENERAL_OBLIGATION', 10000, 5, 'CPO', 'cpo-001');
  
  let cpoThrew = false;
  try {
    vetoBondIssuance(draft.bondId!, 'CPO');
  } catch (e) {
    if (e instanceof CrossPlaneViolation) cpoThrew = true;
  }
  assert(cpoThrew, 'CPO cannot veto');
  
  const cgoVeto = vetoBondIssuance(draft.bondId!, 'CGO');
  assert(cgoVeto.success === true, 'CGO can veto');
  
  const vetoedBond = getBond(draft.bondId!);
  assert(vetoedBond === undefined, 'Vetoed bond removed');
}

function testMaturityRedemption(): void {
  group('GROUP 21 — MATURITY REDEMPTION');
  resetAll();
  
  const issuer = createTestIssuer('MAJOR_CITY');
  registerIssuer(issuer);
  const draft = draftBondIssuance(issuer.id, 'GENERAL_OBLIGATION', 10000, 5, 'CPO', 'cpo-001');
  approveBondIssuance(draft.bondId!, 'AGENCY_OWNER', 'owner-001');
  purchaseBond(draft.bondId!, 'player-001', 'PLAYER', 'SENIOR_PARTNER');
  
  const earlyRedeem = redeemAtMaturity(draft.bondId!);
  assert(earlyRedeem.success === false, 'Cannot redeem before maturity');
  
  const bond = getBond(draft.bondId!);
  (bond as any).maturityDate = new Date(Date.now() - 1000).toISOString();
  
  const matureRedeem = redeemAtMaturity(draft.bondId!);
  assert(matureRedeem.success === true, 'Can redeem after maturity');
  assert(matureRedeem.redemptionValue === 10000, 'Redeemed at par value');
}

function testHouseAlignmentChange(): void {
  group('GROUP 22 — HOUSE ALIGNMENT CHANGE');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const issuer = createTestIssuer('MAJOR_CITY', { houseAlignment: 'NEUTRAL' });
  registerIssuer(issuer);
  
  const result = updateHouseAlignment(issuer.id, 'OPPOSITION', [], ['HOUSE_MANHATTAN']);
  assert(result.success === true, 'House alignment updated');
  
  const updated = getIssuer(issuer.id);
  assert(updated!.houseAlignment === 'OPPOSITION', 'Alignment changed to OPPOSITION');
  assert(updated!.opposingHouses.includes('HOUSE_MANHATTAN'), 'Opposing house recorded');
  
  const alignmentObs = observationLog.find(o => o.event === 'HOUSE_ALIGNMENT_CHANGED');
  assert(alignmentObs !== undefined, 'HOUSE_ALIGNMENT_CHANGED logged');
}

function testCorporateDebtComparison(): void {
  group('GROUP 23 — REGRESSION VS CORPORATE DEBT');
  resetAll();
  
  const issuer = createTestIssuer('MAJOR_CITY', {
    jurisdictionType: 'CORE_CANON_CITY',
    houseAlignment: 'NEUTRAL'
  });
  registerIssuer(issuer);
  
  const comparison = compareToCorporateDebt(5, issuer);
  
  assert(comparison.isSaferThanCorporate === true, 'Municipal safer than corporate (franchise-level)');
  assert(comparison.difference > 0, 'Corporate yield > Municipal yield');
}

function testStats(): void {
  group('GROUP 24 — STATISTICS');
  resetAll();
  
  const majorCity = createTestIssuer('MAJOR_CITY');
  registerIssuer(majorCity);
  
  const region = createTestIssuer('REGION');
  registerIssuer(region);
  
  draftBondIssuance(majorCity.id, 'GENERAL_OBLIGATION', 10000, 5, 'CPO', 'cpo-001');
  draftBondIssuance(majorCity.id, 'REVENUE_BOND', 20000, 10, 'CPO', 'cpo-001');
  draftBondIssuance(region.id, 'SPECIAL_DISTRICT_NOTE', 5000, 3, 'CPO', 'cpo-001');
  
  const stats = getMunicipalDebtStats();
  
  assert(stats.totalIssued === 3, 'Total issued = 3');
  assert(stats.totalActive === 3, 'Total active = 3');
  assert(stats.totalParValue === 35000, 'Total par value = 35000');
  assert(stats.byIssuerType.MAJOR_CITY === 2, '2 bonds from Major City');
  assert(stats.byIssuerType.REGION === 1, '1 bond from Region');
  assert(stats.byInstrumentType.GENERAL_OBLIGATION === 1, '1 GO bond');
  assert(stats.byInstrumentType.REVENUE_BOND === 1, '1 Revenue bond');
  assert(stats.byInstrumentType.SPECIAL_DISTRICT_NOTE === 1, '1 Special District Note');
}

function runInvariantTests(): void {
  group('INVARIANT TESTS');
  resetAll();
  
  const issuer = createTestIssuer('REGION', {
    jurisdictionType: 'RECOGNIZED_REGION',
    houseAlignment: 'NEUTRAL'
  });
  registerIssuer(issuer);
  
  const yieldComponents = calculateMunicipalYield(5, issuer);
  const treasuryYield = getRiskFreeRate(5);
  
  const calculatedTotal = yieldComponents.treasuryYield + yieldComponents.governanceSpread +
                          yieldComponents.politicalRiskAdjustment + yieldComponents.liquidityPenalty -
                          yieldComponents.taxAdvantage;
  
  assertClose(yieldComponents.total, calculatedTotal, 0.0001, 'Yield = Treasury + Governance + Political + Liquidity - Tax (invariant)');
  
  assert(yieldComponents.treasuryYield === treasuryYield, 'Treasury component matches getRiskFreeRate');
  
  const isolation = validateStructuralIsolation();
  const fullyIsolated = !isolation.canAffectWAV && !isolation.canAffectAVE && 
                        !isolation.canAffectTAW && !isolation.canCollateralize &&
                        !isolation.canMargin && !isolation.canWrap &&
                        !isolation.canStructure && !isolation.canNarrativeLink &&
                        !isolation.canDerivative;
  assert(fullyIsolated, 'Full structural isolation maintained');
  
  const comparison = compareToCorporateDebt(5, issuer);
  assert(comparison.municipalYield < comparison.expectedCorporateYield, 'Municipal < Corporate (invariant)');
}

// ============================================================
// RUN ALL TESTS
// ============================================================

console.log('========================================');
console.log('MUNICIPAL DEBT LAYER ACCEPTANCE TESTS');
console.log('========================================');

testTreasuryBaselineIntegration();
testGovernanceSpread();
testHouseAlignmentEffect();
testGovernanceCompetence();
testTaxAdvantage();
testLiquidityPenalty();
testYieldFormula();
testRoleGatingDraft();
testRoleGatingApproval();
testRoleGatingExecution();
testInstrumentTypes();
testCouponSchedule();
testCouponPayments();
testGovernanceFailureTransitions();
testRecoveryMechanics();
testAutopsySystem();
testStructuralIsolation();
testIsolationValidation();
testPricingMath();
testVeto();
testMaturityRedemption();
testHouseAlignmentChange();
testCorporateDebtComparison();
testStats();
runInvariantTests();

console.log('\n========================================');
console.log(`PASSED: ${passed}/${passed + failed}`);
console.log(`FAILED: ${failed}/${passed + failed}`);
console.log('========================================');

if (failed > 0) {
  console.log('\nFailed tests:');
  failedTests.forEach(t => console.log(`  - ${t}`));
  console.log('\n❌ SOME TESTS FAILED — REVIEW REQUIRED');
  process.exit(1);
} else {
  console.log('\n✅ ALL TESTS PASSED — MUNICIPAL DEBT LAYER READY');
  console.log('"Trust Backed by Governance, Not Profit"');
  process.exit(0);
}
