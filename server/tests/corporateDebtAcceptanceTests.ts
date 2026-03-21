/**
 * CORPORATE DEBT LAYER — ACCEPTANCE TESTS
 * 
 * "Risk Over Time, Earned or Lost"
 * 
 * Tests validate:
 * - Treasury baseline integration
 * - Credit spread math correctness
 * - Role gating enforcement
 * - Coupon payment accuracy
 * - Liquidity penalty application
 * - Reputation adjustment correctness
 * - Failure state transitions
 * - Recovery payout correctness
 * - Autopsy issuance
 * - Structural isolation hard-fails
 * - Observation logging
 */

import {
  resetAll,
  registerIssuer,
  getIssuer,
  updateIssuerTrades,
  calculateCreditSpread,
  calculateCorporateYield,
  calculateBondPrice,
  draftBondIssuance,
  approveBondIssuance,
  vetoBondIssuance,
  purchaseBond,
  sellBond,
  processCouponPayment,
  recordMissedPayment,
  applyRecovery,
  redeemAtMaturity,
  getSectorStress,
  setSectorStress,
  getBond,
  getHolderBonds,
  getAvailableBonds,
  getAllBonds,
  getCouponSchedule,
  getAutopsy,
  getAllAutopsies,
  validateStructuralIsolation,
  getCorporateDebtStats,
  attemptAffectWAV,
  attemptAffectAVE,
  attemptAffectTAW,
  attemptCollateralize,
  attemptMargin,
  attemptWrap,
  attemptIndex,
  attemptStructure,
  attemptNarrativeLink,
  attemptDerivative,
  setObservationCallback,
  CorporateDebtIntegrityViolation,
  CrossPlaneViolation,
  type Issuer
} from '../services/corporateDebtService';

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

function createTestIssuer(type: 'PUBLISHER' | 'FRANCHISE' | 'IMPRINT' | 'INDEPENDENT', overrides?: Partial<Issuer>): Issuer {
  return {
    id: `issuer-${type.toLowerCase()}-${Date.now()}`,
    name: `Test ${type}`,
    type,
    priorFailures: 0,
    autopsyResponsibility: false,
    recoveryLegend: false,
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
  
  const publisher = createTestIssuer('PUBLISHER');
  registerIssuer(publisher);
  
  const corpYield = calculateCorporateYield(5, publisher);
  const expectedYield = treasuryRate5y + 0.0050; // Publisher base risk
  assertClose(corpYield, expectedYield, 0.0001, 'Corporate yield = Treasury + spread');
  
  assert(corpYield > treasuryRate5y, 'Corporate yield > Treasury yield');
}

function testBaseIssuerRisk(): void {
  group('GROUP 2 — BASE ISSUER RISK');
  resetAll();
  
  const publisher = createTestIssuer('PUBLISHER');
  const franchise = createTestIssuer('FRANCHISE');
  const imprint = createTestIssuer('IMPRINT');
  const independent = createTestIssuer('INDEPENDENT');
  
  registerIssuer(publisher);
  registerIssuer(franchise);
  registerIssuer(imprint);
  registerIssuer(independent);
  
  const pubSpread = calculateCreditSpread(publisher);
  assert(pubSpread.baseIssuerRisk === 0.0050, 'Publisher base risk = +0.50%');
  
  const franSpread = calculateCreditSpread(franchise);
  assert(franSpread.baseIssuerRisk === 0.0090, 'Franchise base risk = +0.90%');
  
  const impSpread = calculateCreditSpread(imprint);
  assert(impSpread.baseIssuerRisk === 0.0140, 'Imprint base risk = +1.40%');
  
  const indSpread = calculateCreditSpread(independent);
  assert(indSpread.baseIssuerRisk === 0.0225, 'Independent base risk = +2.25%');
}

function testReputationAdjustment(): void {
  group('GROUP 3 — REPUTATION ADJUSTMENT');
  resetAll();
  
  const cleanIssuer = createTestIssuer('PUBLISHER');
  registerIssuer(cleanIssuer);
  const cleanSpread = calculateCreditSpread(cleanIssuer);
  assert(cleanSpread.reputationAdjustment === 0, 'Clean issuer = no reputation adjustment');
  
  const failedIssuer = createTestIssuer('PUBLISHER', { priorFailures: 1 });
  registerIssuer(failedIssuer);
  const failedSpread = calculateCreditSpread(failedIssuer);
  assert(failedSpread.reputationAdjustment === 0.0075, 'Prior failure = +0.75%');
  
  const autopsyIssuer = createTestIssuer('PUBLISHER', { autopsyResponsibility: true });
  registerIssuer(autopsyIssuer);
  const autopsySpread = calculateCreditSpread(autopsyIssuer);
  assert(autopsySpread.reputationAdjustment === 0.0125, 'Autopsy responsibility = +1.25%');
  
  const legendIssuer = createTestIssuer('PUBLISHER', { recoveryLegend: true });
  registerIssuer(legendIssuer);
  const legendSpread = calculateCreditSpread(legendIssuer);
  assert(legendSpread.reputationAdjustment === -0.0050, 'Recovery legend = -0.50%');
  
  const mixedIssuer = createTestIssuer('PUBLISHER', { 
    priorFailures: 1, 
    autopsyResponsibility: true, 
    recoveryLegend: true 
  });
  registerIssuer(mixedIssuer);
  const mixedSpread = calculateCreditSpread(mixedIssuer);
  assertClose(mixedSpread.reputationAdjustment, 0.0150, 0.0001, 'Mixed reputation = +0.75 +1.25 -0.50 = +1.50%');
}

function testSectorStressAdjustment(): void {
  group('GROUP 4 — SECTOR STRESS ADJUSTMENT');
  resetAll();
  
  const issuer = createTestIssuer('PUBLISHER');
  registerIssuer(issuer);
  
  assert(getSectorStress() === 'NORMAL', 'Initial stress = NORMAL');
  let spread = calculateCreditSpread(issuer);
  assert(spread.sectorStressAdjustment === 0, 'Normal stress = +0.00%');
  
  setSectorStress('ELEVATED', 'GOVERNANCE');
  spread = calculateCreditSpread(issuer);
  assert(spread.sectorStressAdjustment === 0.0050, 'Elevated stress = +0.50%');
  
  setSectorStress('CRISIS', 'GOVERNANCE');
  spread = calculateCreditSpread(issuer);
  assert(spread.sectorStressAdjustment === 0.0150, 'Crisis stress = +1.50%');
  
  const decreaseResult = setSectorStress('NORMAL', 'GOVERNANCE');
  assert(decreaseResult.success === false, 'Cannot decrease sector stress');
  
  const nonGovResult = setSectorStress('CRISIS', 'PLAYER');
  assert(nonGovResult.success === false, 'Non-governance cannot set stress');
}

function testLiquidityPenalty(): void {
  group('GROUP 5 — LIQUIDITY PENALTY');
  resetAll();
  
  const liquidIssuer = createTestIssuer('PUBLISHER', { tradesLast30Days: 25 });
  registerIssuer(liquidIssuer);
  let spread = calculateCreditSpread(liquidIssuer);
  assert(spread.liquidityPenalty === 0, '≥20 trades = no penalty');
  
  const mediumIssuer = createTestIssuer('PUBLISHER', { tradesLast30Days: 15 });
  registerIssuer(mediumIssuer);
  spread = calculateCreditSpread(mediumIssuer);
  assert(spread.liquidityPenalty === 0.0030, '10-19 trades = +0.30%');
  
  const illiquidIssuer = createTestIssuer('PUBLISHER', { tradesLast30Days: 5 });
  registerIssuer(illiquidIssuer);
  spread = calculateCreditSpread(illiquidIssuer);
  assert(spread.liquidityPenalty === 0.0075, '<10 trades = +0.75%');
}

function testCreditSpreadTotal(): void {
  group('GROUP 6 — CREDIT SPREAD TOTAL');
  resetAll();
  setSectorStress('ELEVATED', 'GOVERNANCE');
  
  const worstCase = createTestIssuer('INDEPENDENT', {
    priorFailures: 1,
    autopsyResponsibility: true,
    tradesLast30Days: 5
  });
  registerIssuer(worstCase);
  
  const spread = calculateCreditSpread(worstCase);
  const expected = 0.0225 + 0.0075 + 0.0125 + 0.0050 + 0.0075;
  assertClose(spread.total, expected, 0.0001, 'Total spread is additive');
  
  assert(
    spread.total === spread.baseIssuerRisk + spread.reputationAdjustment + 
                     spread.sectorStressAdjustment + spread.liquidityPenalty,
    'Total = sum of components'
  );
}

function testRoleGatingDraft(): void {
  group('GROUP 7 — ROLE GATING (DRAFT)');
  resetAll();
  
  const issuer = createTestIssuer('PUBLISHER');
  registerIssuer(issuer);
  
  const cpoResult = draftBondIssuance(issuer.id, 'MEDIUM_TERM_NOTE', 10000, 5, 'CPO', 'cpo-001');
  assert(cpoResult.success === true, 'CPO can draft');
  
  const croResult = draftBondIssuance(issuer.id, 'MEDIUM_TERM_NOTE', 10000, 5, 'CRO', 'cro-001');
  assert(croResult.success === true, 'CRO can draft');
  
  const cloResult = draftBondIssuance(issuer.id, 'MEDIUM_TERM_NOTE', 10000, 5, 'CLO', 'clo-001');
  assert(cloResult.success === true, 'CLO can draft');
  
  const cgoResult = draftBondIssuance(issuer.id, 'MEDIUM_TERM_NOTE', 10000, 5, 'CGO', 'cgo-001');
  assert(cgoResult.success === true, 'CGO can draft');
  
  const ceoResult = draftBondIssuance(issuer.id, 'MEDIUM_TERM_NOTE', 10000, 5, 'CEO', 'ceo-001');
  assert(ceoResult.success === true, 'CEO can draft');
  
  let playerThrew = false;
  try {
    draftBondIssuance(issuer.id, 'MEDIUM_TERM_NOTE', 10000, 5, 'PLAYER', 'player-001');
  } catch (e) {
    if (e instanceof CrossPlaneViolation) playerThrew = true;
  }
  assert(playerThrew, 'Player cannot draft (CrossPlaneViolation)');
  
  let partnerThrew = false;
  try {
    draftBondIssuance(issuer.id, 'MEDIUM_TERM_NOTE', 10000, 5, 'SENIOR_PARTNER', 'sp-001');
  } catch (e) {
    if (e instanceof CrossPlaneViolation) partnerThrew = true;
  }
  assert(partnerThrew, 'Senior Partner cannot draft (CrossPlaneViolation)');
}

function testRoleGatingApproval(): void {
  group('GROUP 8 — ROLE GATING (APPROVAL)');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const issuer = createTestIssuer('PUBLISHER');
  registerIssuer(issuer);
  const draft = draftBondIssuance(issuer.id, 'MEDIUM_TERM_NOTE', 10000, 5, 'CPO', 'cpo-001');
  
  const ownerResult = approveBondIssuance(draft.bondId!, 'AGENCY_OWNER', 'owner-001');
  assert(ownerResult.success === true, 'Agency Owner can approve');
  
  const issuedObs = observationLog.find(o => o.event === 'CORPORATE_DEBT_ISSUED');
  assert(issuedObs !== undefined, 'CORPORATE_DEBT_ISSUED logged on approval');
  
  const draft2 = draftBondIssuance(issuer.id, 'MEDIUM_TERM_NOTE', 10000, 5, 'CPO', 'cpo-001');
  
  let cpoThrew = false;
  try {
    approveBondIssuance(draft2.bondId!, 'CPO', 'cpo-001');
  } catch (e) {
    if (e instanceof CrossPlaneViolation) cpoThrew = true;
  }
  assert(cpoThrew, 'CPO cannot approve (CrossPlaneViolation)');
}

function testRoleGatingExecution(): void {
  group('GROUP 9 — ROLE GATING (EXECUTION)');
  resetAll();
  
  const issuer = createTestIssuer('PUBLISHER');
  registerIssuer(issuer);
  const draft = draftBondIssuance(issuer.id, 'MEDIUM_TERM_NOTE', 10000, 5, 'CPO', 'cpo-001');
  approveBondIssuance(draft.bondId!, 'AGENCY_OWNER', 'owner-001');
  
  const spResult = purchaseBond(draft.bondId!, 'player-001', 'PLAYER', 'SENIOR_PARTNER');
  assert(spResult.success === true, 'Senior Partner can execute purchase');
  assert(spResult.price !== undefined, 'Price returned');
  
  const issuer2 = createTestIssuer('FRANCHISE');
  registerIssuer(issuer2);
  const draft2 = draftBondIssuance(issuer2.id, 'MEDIUM_TERM_NOTE', 10000, 5, 'CPO', 'cpo-001');
  approveBondIssuance(draft2.bondId!, 'AGENCY_OWNER', 'owner-001');
  
  let playerThrew = false;
  try {
    purchaseBond(draft2.bondId!, 'player-001', 'PLAYER', 'PLAYER');
  } catch (e) {
    if (e instanceof CrossPlaneViolation) playerThrew = true;
  }
  assert(playerThrew, 'Player cannot execute (CrossPlaneViolation)');
  
  let ownerThrew = false;
  try {
    purchaseBond(draft2.bondId!, 'player-001', 'PLAYER', 'AGENCY_OWNER');
  } catch (e) {
    if (e instanceof CrossPlaneViolation) ownerThrew = true;
  }
  assert(ownerThrew, 'Agency Owner cannot execute (CrossPlaneViolation)');
}

function testInstrumentTypes(): void {
  group('GROUP 10 — INSTRUMENT TYPES');
  resetAll();
  
  const issuer = createTestIssuer('PUBLISHER');
  registerIssuer(issuer);
  
  const shortTerm = draftBondIssuance(issuer.id, 'SHORT_TERM_NOTE', 10000, 2, 'CPO', 'cpo-001');
  assert(shortTerm.success === true, 'Short-term note (2y) created');
  
  const invalidShort = draftBondIssuance(issuer.id, 'SHORT_TERM_NOTE', 10000, 5, 'CPO', 'cpo-001');
  assert(invalidShort.success === false, 'Short-term 5y rejected');
  
  const mediumTerm = draftBondIssuance(issuer.id, 'MEDIUM_TERM_NOTE', 10000, 5, 'CPO', 'cpo-001');
  assert(mediumTerm.success === true, 'Medium-term note (5y) created');
  
  const invalidMedium = draftBondIssuance(issuer.id, 'MEDIUM_TERM_NOTE', 10000, 3, 'CPO', 'cpo-001');
  assert(invalidMedium.success === false, 'Medium-term 3y rejected');
  
  const longTerm = draftBondIssuance(issuer.id, 'LONG_TERM_BOND', 10000, 20, 'CPO', 'cpo-001');
  assert(longTerm.success === true, 'Long-term bond (20y) created');
  
  const invalidLong = draftBondIssuance(issuer.id, 'LONG_TERM_BOND', 10000, 5, 'CPO', 'cpo-001');
  assert(invalidLong.success === false, 'Long-term 5y rejected');
  
  const zeroCoupon = draftBondIssuance(issuer.id, 'ZERO_COUPON_NOTE', 10000, 5, 'CPO', 'cpo-001');
  assert(zeroCoupon.success === true, 'Zero-coupon note (5y) created');
  const zcBond = getBond(zeroCoupon.bondId!);
  assert(zcBond!.couponRate === 0, 'Zero-coupon has 0% coupon rate');
  assert(zcBond!.purchasePrice < zcBond!.parValue, 'Zero-coupon issued at discount');
}

function testCouponSchedule(): void {
  group('GROUP 11 — COUPON SCHEDULE');
  resetAll();
  
  const issuer = createTestIssuer('PUBLISHER');
  registerIssuer(issuer);
  
  const shortTerm = draftBondIssuance(issuer.id, 'SHORT_TERM_NOTE', 10000, 3, 'CPO', 'cpo-001');
  let schedule = getCouponSchedule(shortTerm.bondId!);
  assert(schedule.length === 3, 'Short-term 3y = 3 annual payments');
  
  const mediumTerm = draftBondIssuance(issuer.id, 'MEDIUM_TERM_NOTE', 10000, 5, 'CPO', 'cpo-001');
  schedule = getCouponSchedule(mediumTerm.bondId!);
  assert(schedule.length === 10, 'Medium-term 5y = 10 semi-annual payments');
  
  const longTerm = draftBondIssuance(issuer.id, 'LONG_TERM_BOND', 10000, 10, 'CPO', 'cpo-001');
  schedule = getCouponSchedule(longTerm.bondId!);
  assert(schedule.length === 20, 'Long-term 10y = 20 semi-annual payments');
  
  const zeroCoupon = draftBondIssuance(issuer.id, 'ZERO_COUPON_NOTE', 10000, 5, 'CPO', 'cpo-001');
  schedule = getCouponSchedule(zeroCoupon.bondId!);
  assert(schedule.length === 0, 'Zero-coupon has no coupon schedule');
}

function testCouponPayments(): void {
  group('GROUP 12 — COUPON PAYMENTS');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const issuer = createTestIssuer('PUBLISHER');
  registerIssuer(issuer);
  
  const draft = draftBondIssuance(issuer.id, 'SHORT_TERM_NOTE', 10000, 2, 'CPO', 'cpo-001');
  approveBondIssuance(draft.bondId!, 'AGENCY_OWNER', 'owner-001');
  purchaseBond(draft.bondId!, 'player-001', 'PLAYER', 'SENIOR_PARTNER');
  
  const payment = processCouponPayment(draft.bondId!, 1);
  assert(payment.success === true, 'Coupon payment processed');
  assert(payment.amount! > 0, 'Coupon amount > 0');
  
  const couponObs = observationLog.find(o => o.event === 'COUPON_PAID');
  assert(couponObs !== undefined, 'COUPON_PAID logged');
  
  const bond = getBond(draft.bondId!);
  const schedule = getCouponSchedule(draft.bondId!);
  const scheduledAmount = schedule[0].scheduledAmount;
  assertClose(payment.amount!, scheduledAmount, 0.01, 'Full coupon paid when ACTIVE');
}

function testFailureStateTransitions(): void {
  group('GROUP 13 — FAILURE STATE TRANSITIONS');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const issuer = createTestIssuer('PUBLISHER');
  registerIssuer(issuer);
  
  const draft = draftBondIssuance(issuer.id, 'SHORT_TERM_NOTE', 10000, 3, 'CPO', 'cpo-001');
  approveBondIssuance(draft.bondId!, 'AGENCY_OWNER', 'owner-001');
  
  let bond = getBond(draft.bondId!);
  assert(bond!.state === 'ACTIVE', 'Initial state = ACTIVE');
  
  recordMissedPayment(draft.bondId!, 1);
  bond = getBond(draft.bondId!);
  assert(bond!.state === 'STRESSED', 'After 1 miss = STRESSED');
  
  const schedule = getCouponSchedule(draft.bondId!);
  processCouponPayment(draft.bondId!, 2);
  const paidSchedule = getCouponSchedule(draft.bondId!);
  const stressedPayment = paidSchedule.find(p => p.periodNumber === 2);
  assertClose(stressedPayment!.actualAmount, stressedPayment!.scheduledAmount * 0.75, 0.01, 'STRESSED = 75% coupon');
  
  recordMissedPayment(draft.bondId!, 2);
  bond = getBond(draft.bondId!);
  assert(bond!.state === 'DISTRESSED', 'After 2 misses = DISTRESSED');
  
  processCouponPayment(draft.bondId!, 3);
  const distressedSchedule = getCouponSchedule(draft.bondId!);
  const distressedPayment = distressedSchedule.find(p => p.periodNumber === 3);
  assertClose(distressedPayment!.actualAmount, distressedPayment!.scheduledAmount * 0.50, 0.01, 'DISTRESSED = 50% coupon');
  
  recordMissedPayment(draft.bondId!, 3);
  bond = getBond(draft.bondId!);
  assert(bond!.state === 'DEFAULTED', 'After 3 misses = DEFAULTED');
  
  const defaultObs = observationLog.find(o => o.event === 'DEFAULT_DECLARED');
  assert(defaultObs !== undefined, 'DEFAULT_DECLARED logged');
}

function testRecoveryMechanics(): void {
  group('GROUP 14 — RECOVERY MECHANICS');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const publisher = createTestIssuer('PUBLISHER');
  registerIssuer(publisher);
  const pubDraft = draftBondIssuance(publisher.id, 'SHORT_TERM_NOTE', 10000, 3, 'CPO', 'cpo-001');
  approveBondIssuance(pubDraft.bondId!, 'AGENCY_OWNER', 'owner-001');
  recordMissedPayment(pubDraft.bondId!, 1);
  recordMissedPayment(pubDraft.bondId!, 2);
  recordMissedPayment(pubDraft.bondId!, 3);
  
  const pubRecovery = applyRecovery(pubDraft.bondId!, ['exec-001'], 'Market conditions');
  assert(pubRecovery.success === true, 'Recovery applied');
  assertClose(pubRecovery.recoveryAmount!, 6000, 0.01, 'Publisher recovery = 60%');
  
  const franchise = createTestIssuer('FRANCHISE');
  registerIssuer(franchise);
  const franDraft = draftBondIssuance(franchise.id, 'SHORT_TERM_NOTE', 10000, 3, 'CPO', 'cpo-001');
  approveBondIssuance(franDraft.bondId!, 'AGENCY_OWNER', 'owner-001');
  recordMissedPayment(franDraft.bondId!, 1);
  recordMissedPayment(franDraft.bondId!, 2);
  recordMissedPayment(franDraft.bondId!, 3);
  const franRecovery = applyRecovery(franDraft.bondId!, ['exec-002'], 'IP dispute');
  assertClose(franRecovery.recoveryAmount!, 4500, 0.01, 'Franchise recovery = 45%');
  
  const imprint = createTestIssuer('IMPRINT');
  registerIssuer(imprint);
  const impDraft = draftBondIssuance(imprint.id, 'SHORT_TERM_NOTE', 10000, 3, 'CPO', 'cpo-001');
  approveBondIssuance(impDraft.bondId!, 'AGENCY_OWNER', 'owner-001');
  recordMissedPayment(impDraft.bondId!, 1);
  recordMissedPayment(impDraft.bondId!, 2);
  recordMissedPayment(impDraft.bondId!, 3);
  const impRecovery = applyRecovery(impDraft.bondId!, ['exec-003'], 'Mismanagement');
  assertClose(impRecovery.recoveryAmount!, 3000, 0.01, 'Imprint recovery = 30%');
  
  const independent = createTestIssuer('INDEPENDENT');
  registerIssuer(independent);
  const indDraft = draftBondIssuance(independent.id, 'SHORT_TERM_NOTE', 10000, 3, 'CPO', 'cpo-001');
  approveBondIssuance(indDraft.bondId!, 'AGENCY_OWNER', 'owner-001');
  recordMissedPayment(indDraft.bondId!, 1);
  recordMissedPayment(indDraft.bondId!, 2);
  recordMissedPayment(indDraft.bondId!, 3);
  const indRecovery = applyRecovery(indDraft.bondId!, ['exec-004'], 'Undercapitalized');
  assertClose(indRecovery.recoveryAmount!, 1500, 0.01, 'Independent recovery = 15%');
}

function testAutopsySystem(): void {
  group('GROUP 15 — AUTOPSY SYSTEM');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const issuer = createTestIssuer('PUBLISHER');
  registerIssuer(issuer);
  const draft = draftBondIssuance(issuer.id, 'SHORT_TERM_NOTE', 10000, 3, 'CPO', 'cpo-001', 'HOUSE_VEIDT');
  approveBondIssuance(draft.bondId!, 'AGENCY_OWNER', 'owner-001');
  recordMissedPayment(draft.bondId!, 1);
  recordMissedPayment(draft.bondId!, 2);
  recordMissedPayment(draft.bondId!, 3);
  
  const recovery = applyRecovery(draft.bondId!, ['exec-001', 'exec-002'], 'Strategic miscalculation');
  
  assert(recovery.autopsy !== undefined, 'Autopsy created');
  assert(recovery.autopsy!.causeOfFailure === 'Strategic miscalculation', 'Cause recorded');
  assert(recovery.autopsy!.responsibleExecutives.length === 2, 'Executives recorded');
  assert(recovery.autopsy!.agencyExposure === 10000, 'Exposure recorded');
  assert(recovery.autopsy!.houseConflicts.includes('HOUSE_VEIDT'), 'House conflict recorded');
  assert(recovery.autopsy!.totalMissedPayments === 3, 'Missed payments recorded');
  
  const autopsyObs = observationLog.find(o => o.event === 'AUTOPSY_PUBLISHED');
  assert(autopsyObs !== undefined, 'AUTOPSY_PUBLISHED logged');
  
  const savedAutopsy = getAutopsy(draft.bondId!);
  assert(savedAutopsy !== undefined, 'Autopsy persisted');
  
  const updatedIssuer = getIssuer(issuer.id);
  assert(updatedIssuer!.autopsyResponsibility === true, 'Issuer marked with autopsy responsibility');
  assert(updatedIssuer!.priorFailures === 1, 'Issuer prior failures incremented');
}

function testStructuralIsolation(): void {
  group('GROUP 16 — STRUCTURAL ISOLATION');
  resetAll();
  
  const issuer = createTestIssuer('PUBLISHER');
  registerIssuer(issuer);
  const draft = draftBondIssuance(issuer.id, 'MEDIUM_TERM_NOTE', 10000, 5, 'CPO', 'cpo-001');
  const id = draft.bondId!;
  
  let wavThrew = false;
  try { attemptAffectWAV(id); } catch (e) { if (e instanceof CorporateDebtIntegrityViolation) wavThrew = true; }
  assert(wavThrew, 'attemptAffectWAV throws');
  
  let aveThrew = false;
  try { attemptAffectAVE(id); } catch (e) { if (e instanceof CorporateDebtIntegrityViolation) aveThrew = true; }
  assert(aveThrew, 'attemptAffectAVE throws');
  
  let tawThrew = false;
  try { attemptAffectTAW(id); } catch (e) { if (e instanceof CorporateDebtIntegrityViolation) tawThrew = true; }
  assert(tawThrew, 'attemptAffectTAW throws');
  
  let collateralThrew = false;
  try { attemptCollateralize(id); } catch (e) { if (e instanceof CorporateDebtIntegrityViolation) collateralThrew = true; }
  assert(collateralThrew, 'attemptCollateralize throws');
  
  let marginThrew = false;
  try { attemptMargin(id); } catch (e) { if (e instanceof CorporateDebtIntegrityViolation) marginThrew = true; }
  assert(marginThrew, 'attemptMargin throws');
  
  let wrapThrew = false;
  try { attemptWrap(id); } catch (e) { if (e instanceof CorporateDebtIntegrityViolation) wrapThrew = true; }
  assert(wrapThrew, 'attemptWrap throws');
  
  let indexThrew = false;
  try { attemptIndex(id); } catch (e) { if (e instanceof CorporateDebtIntegrityViolation) indexThrew = true; }
  assert(indexThrew, 'attemptIndex throws');
  
  let structureThrew = false;
  try { attemptStructure(id); } catch (e) { if (e instanceof CorporateDebtIntegrityViolation) structureThrew = true; }
  assert(structureThrew, 'attemptStructure throws');
  
  let narrativeThrew = false;
  try { attemptNarrativeLink(id); } catch (e) { if (e instanceof CorporateDebtIntegrityViolation) narrativeThrew = true; }
  assert(narrativeThrew, 'attemptNarrativeLink throws');
  
  let derivativeThrew = false;
  try { attemptDerivative(id); } catch (e) { if (e instanceof CorporateDebtIntegrityViolation) derivativeThrew = true; }
  assert(derivativeThrew, 'attemptDerivative throws');
}

function testIsolationValidation(): void {
  group('GROUP 17 — ISOLATION VALIDATION');
  resetAll();
  
  const isolation = validateStructuralIsolation();
  
  assert(isolation.canAffectWAV === false, 'canAffectWAV = false');
  assert(isolation.canAffectAVE === false, 'canAffectAVE = false');
  assert(isolation.canAffectTAW === false, 'canAffectTAW = false');
  assert(isolation.canCollateralize === false, 'canCollateralize = false');
  assert(isolation.canMargin === false, 'canMargin = false');
  assert(isolation.canWrap === false, 'canWrap = false');
  assert(isolation.canIndex === false, 'canIndex = false');
  assert(isolation.canStructure === false, 'canStructure = false');
  assert(isolation.canNarrativeLink === false, 'canNarrativeLink = false');
  assert(isolation.canDerivative === false, 'canDerivative = false');
}

function testPricingMath(): void {
  group('GROUP 18 — PRICING MATH');
  resetAll();
  
  const parAtYield = calculateBondPrice(1000, 0.05, 0.05, 5, 2);
  assertClose(parAtYield, 1000, 1, 'At-par when coupon = yield');
  
  const premium = calculateBondPrice(1000, 0.06, 0.05, 5, 2);
  assert(premium > 1000, 'Premium when coupon > yield');
  
  const discount = calculateBondPrice(1000, 0.04, 0.05, 5, 2);
  assert(discount < 1000, 'Discount when coupon < yield');
  
  const zeroCoupon = calculateBondPrice(1000, 0, 0.05, 5, 2);
  const expectedZC = 1000 / Math.pow(1.05, 5);
  assertClose(zeroCoupon, expectedZC, 0.01, 'Zero-coupon PV formula correct');
}

function testVeto(): void {
  group('GROUP 19 — CGO VETO');
  resetAll();
  
  const issuer = createTestIssuer('PUBLISHER');
  registerIssuer(issuer);
  const draft = draftBondIssuance(issuer.id, 'MEDIUM_TERM_NOTE', 10000, 5, 'CPO', 'cpo-001');
  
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
  group('GROUP 20 — MATURITY REDEMPTION');
  resetAll();
  
  const issuer = createTestIssuer('PUBLISHER');
  registerIssuer(issuer);
  const draft = draftBondIssuance(issuer.id, 'MEDIUM_TERM_NOTE', 10000, 5, 'CPO', 'cpo-001');
  approveBondIssuance(draft.bondId!, 'AGENCY_OWNER', 'owner-001');
  purchaseBond(draft.bondId!, 'player-001', 'PLAYER', 'SENIOR_PARTNER');
  
  const earlyRedeem = redeemAtMaturity(draft.bondId!);
  assert(earlyRedeem.success === false, 'Cannot redeem before maturity');
  
  const bond = getBond(draft.bondId!);
  const originalMaturity = bond!.maturityDate;
  (bond as any).maturityDate = new Date(Date.now() - 1000).toISOString();
  
  const matureRedeem = redeemAtMaturity(draft.bondId!);
  assert(matureRedeem.success === true, 'Can redeem after maturity');
  assert(matureRedeem.redemptionValue === 10000, 'Redeemed at par value');
}

function testStats(): void {
  group('GROUP 21 — STATISTICS');
  resetAll();
  
  const publisher = createTestIssuer('PUBLISHER');
  registerIssuer(publisher);
  
  draftBondIssuance(publisher.id, 'SHORT_TERM_NOTE', 10000, 2, 'CPO', 'cpo-001');
  draftBondIssuance(publisher.id, 'MEDIUM_TERM_NOTE', 20000, 5, 'CPO', 'cpo-001');
  
  const stats = getCorporateDebtStats();
  
  assert(stats.totalIssued === 2, 'Total issued = 2');
  assert(stats.totalActive === 2, 'Total active = 2');
  assert(stats.totalParValue === 30000, 'Total par value = 30000');
  assert(stats.averageCreditSpread > 0, 'Average spread calculated');
}

function runInvariantTests(): void {
  group('INVARIANT TESTS');
  resetAll();
  
  const issuer = createTestIssuer('FRANCHISE');
  registerIssuer(issuer);
  
  const draft = draftBondIssuance(issuer.id, 'MEDIUM_TERM_NOTE', 10000, 5, 'CPO', 'cpo-001');
  
  const bond = getBond(draft.bondId!);
  const corporateYield = calculateCorporateYield(5, issuer);
  const treasuryYield = getRiskFreeRate(5);
  const spread = calculateCreditSpread(issuer);
  
  assertClose(corporateYield, treasuryYield + spread.total, 0.0001, 'CorporateYield = Treasury + Spread (invariant)');
  
  const isolation = validateStructuralIsolation();
  const fullyIsolated = !isolation.canAffectWAV && !isolation.canAffectAVE && 
                        !isolation.canAffectTAW && !isolation.canCollateralize &&
                        !isolation.canMargin && !isolation.canWrap &&
                        !isolation.canIndex && !isolation.canStructure &&
                        !isolation.canNarrativeLink && !isolation.canDerivative;
  assert(fullyIsolated, 'Full structural isolation maintained');
  
  const spreadComponents = spread.baseIssuerRisk + spread.reputationAdjustment +
                          spread.sectorStressAdjustment + spread.liquidityPenalty;
  assertClose(spread.total, spreadComponents, 0.0001, 'Spread is purely additive');
}

// ============================================================
// RUN ALL TESTS
// ============================================================

console.log('========================================');
console.log('CORPORATE DEBT LAYER ACCEPTANCE TESTS');
console.log('========================================');

testTreasuryBaselineIntegration();
testBaseIssuerRisk();
testReputationAdjustment();
testSectorStressAdjustment();
testLiquidityPenalty();
testCreditSpreadTotal();
testRoleGatingDraft();
testRoleGatingApproval();
testRoleGatingExecution();
testInstrumentTypes();
testCouponSchedule();
testCouponPayments();
testFailureStateTransitions();
testRecoveryMechanics();
testAutopsySystem();
testStructuralIsolation();
testIsolationValidation();
testPricingMath();
testVeto();
testMaturityRedemption();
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
  console.log('\n✅ ALL TESTS PASSED — CORPORATE DEBT LAYER READY');
  console.log('"Risk Over Time, Earned or Lost"');
  process.exit(0);
}
