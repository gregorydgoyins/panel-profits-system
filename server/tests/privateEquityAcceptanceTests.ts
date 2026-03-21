/**
 * PRIVATE EQUITY LAYER — ACCEPTANCE TESTS
 * 
 * "Illiquidity, Control, and the Price of Time"
 * 
 * Tests validate:
 * - Instrument types (Buyout, Growth, Venture, Distressed)
 * - Capital commitment model (lock-ups, calls, dilution)
 * - Event-based returns (no daily pricing)
 * - Control bands and governance premiums
 * - Failure state machine
 * - Role gating enforcement
 * - IPO conversion mechanics
 * - Acquisition resolution
 * - Reputation contagion
 * - Stress tests
 * - Historical replay
 * - Structural isolation
 * - Observation logging
 */

import {
  resetAll,
  draftDeal,
  approveDeal,
  vetoDeal,
  activateDeal,
  issueCapitalCall,
  payCapitalCall,
  missCapitalCall,
  recordStressEvent,
  updateValuation,
  attemptEarlyExit,
  checkIPOEligibility,
  initiateIPO,
  executeAcquisition,
  calculateControlBand,
  calculateNetReturn,
  recordProfitablePeriod,
  setLegalActions,
  setCGOFlags,
  setAuditorObjections,
  updateGovernanceCompetence,
  initializeHouseReputation,
  setHouseAffiliations,
  triggerReputationContagion,
  recoverReputation,
  getHouseReputation,
  runStressTest,
  runAllStressTests,
  accessReplay,
  completeReplay,
  getDeal,
  getCapitalCalls,
  getEvents,
  getAllDeals,
  getDealsByHouse,
  getActiveDeals,
  validateStructuralIsolation,
  getPEStats,
  attemptAffectWAV,
  attemptAffectAVE,
  attemptAffectTAW,
  attemptSecondaryTrade,
  attemptMarkToMarket,
  attemptArbitrage,
  setObservationCallback,
  PrivateEquityIntegrityViolation,
  CrossPlaneViolation,
  LockUpViolation,
  type InstrumentType,
  type DealState,
  type GovernanceCompetence,
  type StressScenario
} from '../services/privateEquityService';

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
    console.log(`  ✗ ${message} (actual: ${actual}, expected: ${expected})`);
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

// ============================================================
// TEST GROUPS
// ============================================================

function testInstrumentTypes(): void {
  group('GROUP 1 — INSTRUMENT TYPES');
  resetAll();
  
  const buyout = draftDeal('Mature Corp', 'BUYOUT', 55, 100000, 5, 'house-001', 'CPO', 'cpo-001');
  assert(buyout.success === true, 'Buyout deal created');
  assert(getDeal(buyout.dealId!)!.instrumentType === 'BUYOUT', 'Buyout type correct');
  
  const growth = draftDeal('Scaling Inc', 'GROWTH', 30, 50000, 6, 'house-001', 'CPO', 'cpo-001');
  assert(growth.success === true, 'Growth deal created');
  assert(getDeal(growth.dealId!)!.instrumentType === 'GROWTH', 'Growth type correct');
  
  const venture = draftDeal('Startup LLC', 'VENTURE', 15, 20000, 8, 'house-001', 'CPO', 'cpo-001');
  assert(venture.success === true, 'Venture deal created');
  assert(getDeal(venture.dealId!)!.instrumentType === 'VENTURE', 'Venture type correct');
  
  const distressed = draftDeal('Troubled Co', 'DISTRESSED', 40, 30000, 3, 'house-001', 'CPO', 'cpo-001');
  assert(distressed.success === true, 'Distressed deal created');
  assert(getDeal(distressed.dealId!)!.instrumentType === 'DISTRESSED', 'Distressed type correct');
}

function testLockUpPeriods(): void {
  group('GROUP 2 — LOCK-UP PERIODS');
  resetAll();
  
  const invalidVenture = draftDeal('Bad Venture', 'VENTURE', 10, 10000, 5, 'house-001', 'CPO', 'cpo-001');
  assert(invalidVenture.success === false, 'Venture with 5y lock-up rejected (min 7)');
  
  const validVenture = draftDeal('Good Venture', 'VENTURE', 10, 10000, 8, 'house-001', 'CPO', 'cpo-001');
  assert(validVenture.success === true, 'Venture with 8y lock-up accepted');
  
  const invalidBuyout = draftDeal('Bad Buyout', 'BUYOUT', 60, 100000, 8, 'house-001', 'CPO', 'cpo-001');
  assert(invalidBuyout.success === false, 'Buyout with 8y lock-up rejected (max 6)');
  
  const validBuyout = draftDeal('Good Buyout', 'BUYOUT', 60, 100000, 5, 'house-001', 'CPO', 'cpo-001');
  assert(validBuyout.success === true, 'Buyout with 5y lock-up accepted');
  
  const validDistressed = draftDeal('Turnaround', 'DISTRESSED', 45, 50000, 3, 'house-001', 'CPO', 'cpo-001');
  assert(validDistressed.success === true, 'Distressed with 3y lock-up accepted');
}

function testControlBands(): void {
  group('GROUP 3 — CONTROL BANDS');
  resetAll();
  
  assert(calculateControlBand(10) === 'OBSERVER', '10% ownership = OBSERVER');
  assert(calculateControlBand(19.99) === 'OBSERVER', '19.99% ownership = OBSERVER');
  assert(calculateControlBand(20) === 'INFLUENCE', '20% ownership = INFLUENCE');
  assert(calculateControlBand(50) === 'INFLUENCE', '50% ownership = INFLUENCE');
  assert(calculateControlBand(51) === 'CONTROL', '51% ownership = CONTROL');
  assert(calculateControlBand(100) === 'CONTROL', '100% ownership = CONTROL');
  
  const observerDeal = draftDeal('Small Stake', 'GROWTH', 15, 10000, 5, 'house-001', 'CPO', 'cpo-001');
  assert(getDeal(observerDeal.dealId!)!.controlBand === 'OBSERVER', 'Deal with 15% = OBSERVER band');
  
  const controlDeal = draftDeal('Majority Stake', 'BUYOUT', 60, 100000, 5, 'house-001', 'CPO', 'cpo-001');
  assert(getDeal(controlDeal.dealId!)!.controlBand === 'CONTROL', 'Deal with 60% = CONTROL band');
}

function testRoleGatingDraft(): void {
  group('GROUP 4 — ROLE GATING (DRAFT)');
  resetAll();
  
  const cpoResult = draftDeal('Entity A', 'BUYOUT', 55, 100000, 5, 'house-001', 'CPO', 'cpo-001');
  assert(cpoResult.success === true, 'CPO can draft');
  
  const croResult = draftDeal('Entity B', 'GROWTH', 30, 50000, 5, 'house-001', 'CRO', 'cro-001');
  assert(croResult.success === true, 'CRO can draft');
  
  const ceoResult = draftDeal('Entity C', 'VENTURE', 20, 30000, 8, 'house-001', 'CEO', 'ceo-001');
  assert(ceoResult.success === true, 'CEO can draft');
  
  let playerThrew = false;
  try {
    draftDeal('Entity D', 'BUYOUT', 55, 100000, 5, 'house-001', 'PLAYER', 'player-001');
  } catch (e) {
    if (e instanceof CrossPlaneViolation) playerThrew = true;
  }
  assert(playerThrew, 'Player cannot draft (CrossPlaneViolation)');
  
  let analystThrew = false;
  try {
    draftDeal('Entity E', 'BUYOUT', 55, 100000, 5, 'house-001', 'ANALYST', 'analyst-001');
  } catch (e) {
    if (e instanceof CrossPlaneViolation) analystThrew = true;
  }
  assert(analystThrew, 'Analyst cannot draft (CrossPlaneViolation)');
}

function testRoleGatingApproval(): void {
  group('GROUP 5 — ROLE GATING (APPROVAL)');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const draft = draftDeal('Entity A', 'BUYOUT', 55, 100000, 5, 'house-001', 'CPO', 'cpo-001');
  
  const ownerResult = approveDeal(draft.dealId!, 'AGENCY_OWNER', 'owner-001');
  assert(ownerResult.success === true, 'Agency Owner can approve');
  assert(getDeal(draft.dealId!)!.state === 'APPROVED', 'Deal state = APPROVED');
  
  const approvedObs = observationLog.find(o => o.event === 'PE_DEAL_APPROVED');
  assert(approvedObs !== undefined, 'PE_DEAL_APPROVED logged');
  
  const draft2 = draftDeal('Entity B', 'GROWTH', 30, 50000, 5, 'house-001', 'CPO', 'cpo-001');
  
  let cpoThrew = false;
  try {
    approveDeal(draft2.dealId!, 'CPO', 'cpo-001');
  } catch (e) {
    if (e instanceof CrossPlaneViolation) cpoThrew = true;
  }
  assert(cpoThrew, 'CPO cannot approve (CrossPlaneViolation)');
}

function testRoleGatingExecution(): void {
  group('GROUP 6 — ROLE GATING (EXECUTION)');
  resetAll();
  
  const draft = draftDeal('Entity A', 'BUYOUT', 55, 100000, 5, 'house-001', 'CPO', 'cpo-001');
  approveDeal(draft.dealId!, 'AGENCY_OWNER', 'owner-001');
  
  const spResult = activateDeal(draft.dealId!, 'SENIOR_PARTNER');
  assert(spResult.success === true, 'Senior Partner can activate');
  assert(getDeal(draft.dealId!)!.state === 'ACTIVE', 'Deal state = ACTIVE');
  
  const draft2 = draftDeal('Entity B', 'GROWTH', 30, 50000, 5, 'house-001', 'CPO', 'cpo-001');
  approveDeal(draft2.dealId!, 'AGENCY_OWNER', 'owner-001');
  
  let playerThrew = false;
  try {
    activateDeal(draft2.dealId!, 'PLAYER');
  } catch (e) {
    if (e instanceof CrossPlaneViolation) playerThrew = true;
  }
  assert(playerThrew, 'Player cannot activate (CrossPlaneViolation)');
}

function testCGOVeto(): void {
  group('GROUP 7 — CGO VETO');
  resetAll();
  
  const draft = draftDeal('Entity A', 'BUYOUT', 55, 100000, 5, 'house-001', 'CPO', 'cpo-001');
  
  let cpoThrew = false;
  try {
    vetoDeal(draft.dealId!, 'CPO', 'Risk too high');
  } catch (e) {
    if (e instanceof CrossPlaneViolation) cpoThrew = true;
  }
  assert(cpoThrew, 'CPO cannot veto');
  
  const cgoVeto = vetoDeal(draft.dealId!, 'CGO', 'Ethical concerns');
  assert(cgoVeto.success === true, 'CGO can veto');
  assert(getDeal(draft.dealId!) === undefined, 'Vetoed deal removed');
}

function testCapitalCalls(): void {
  group('GROUP 8 — CAPITAL CALLS');
  resetAll();
  
  const draft = draftDeal('Entity A', 'BUYOUT', 55, 100000, 5, 'house-001', 'CPO', 'cpo-001');
  approveDeal(draft.dealId!, 'AGENCY_OWNER', 'owner-001');
  activateDeal(draft.dealId!, 'SENIOR_PARTNER');
  
  const call1 = issueCapitalCall(draft.dealId!, 20000, '2026-03-01', 'SENIOR_PARTNER');
  assert(call1.success === true, 'Capital call issued');
  
  const calls = getCapitalCalls(draft.dealId!);
  assert(calls.length === 1, 'One call in schedule');
  assert(calls[0].amount === 20000, 'Call amount correct');
  
  const pay = payCapitalCall(call1.callId!, draft.dealId!);
  assert(pay.success === true, 'Capital call paid');
  
  const deal = getDeal(draft.dealId!);
  assert(deal!.capitalCalled === 20000, 'Capital called updated');
  assert(deal!.capitalRemaining === 80000, 'Capital remaining updated');
}

function testMissedCapitalCalls(): void {
  group('GROUP 9 — MISSED CAPITAL CALLS & DILUTION');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const draft = draftDeal('Entity A', 'BUYOUT', 60, 100000, 5, 'house-001', 'CPO', 'cpo-001');
  approveDeal(draft.dealId!, 'AGENCY_OWNER', 'owner-001');
  activateDeal(draft.dealId!, 'SENIOR_PARTNER');
  
  const initialOwnership = getDeal(draft.dealId!)!.ownershipPercent;
  
  const call1 = issueCapitalCall(draft.dealId!, 20000, '2026-03-01', 'SENIOR_PARTNER');
  const miss1 = missCapitalCall(call1.callId!, draft.dealId!);
  assert(miss1.success === true, 'First miss recorded');
  assert(miss1.dilutionApplied === 0.05, 'First miss = 5% dilution');
  
  const dilutedObs = observationLog.find(o => o.event === 'PE_OWNERSHIP_DILUTED');
  assert(dilutedObs !== undefined, 'PE_OWNERSHIP_DILUTED logged');
  
  const deal = getDeal(draft.dealId!);
  assert(deal!.ownershipPercent < initialOwnership, 'Ownership reduced');
  
  const call2 = issueCapitalCall(draft.dealId!, 15000, '2026-04-01', 'SENIOR_PARTNER');
  missCapitalCall(call2.callId!, draft.dealId!);
  
  const call3 = issueCapitalCall(draft.dealId!, 10000, '2026-05-01', 'SENIOR_PARTNER');
  missCapitalCall(call3.callId!, draft.dealId!);
  
  const deal3 = getDeal(draft.dealId!);
  assert(deal3!.stressEvents >= 1, 'Stress events recorded after 3 misses');
}

function testStateTransitions(): void {
  group('GROUP 10 — STATE MACHINE TRANSITIONS');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const draft = draftDeal('Entity A', 'GROWTH', 40, 50000, 5, 'house-001', 'CPO', 'cpo-001');
  approveDeal(draft.dealId!, 'AGENCY_OWNER', 'owner-001');
  activateDeal(draft.dealId!, 'SENIOR_PARTNER');
  
  assert(getDeal(draft.dealId!)!.state === 'ACTIVE', 'Initial state = ACTIVE');
  
  recordStressEvent(draft.dealId!, 'Market downturn');
  assert(getDeal(draft.dealId!)!.state === 'STRESSED', 'After 1 stress = STRESSED');
  
  recordStressEvent(draft.dealId!, 'Leadership crisis');
  assert(getDeal(draft.dealId!)!.state === 'DISTRESSED', 'After 2 stress = DISTRESSED');
  
  recordStressEvent(draft.dealId!, 'Capital collapse');
  assert(getDeal(draft.dealId!)!.state === 'FAILED', 'After 3 stress = FAILED');
  
  const stateObs = observationLog.filter(o => o.event === 'PE_STATE_TRANSITION');
  assert(stateObs.length >= 3, 'State transitions logged');
  
  const failObs = observationLog.find(o => o.event === 'PE_FAILURE_DECLARED');
  assert(failObs !== undefined, 'PE_FAILURE_DECLARED logged');
}

function testRecoveryRates(): void {
  group('GROUP 11 — RECOVERY RATES');
  resetAll();
  
  const instruments: InstrumentType[] = ['BUYOUT', 'GROWTH', 'VENTURE', 'DISTRESSED'];
  const expectedRates = [0.55, 0.35, 0.10, 0.40];
  
  for (let i = 0; i < instruments.length; i++) {
    const lockUp = instruments[i] === 'VENTURE' ? 8 : instruments[i] === 'GROWTH' ? 5 : instruments[i] === 'DISTRESSED' ? 3 : 5;
    const draft = draftDeal(`Entity ${i}`, instruments[i], 50, 100000, lockUp, 'house-001', 'CPO', 'cpo-001');
    approveDeal(draft.dealId!, 'AGENCY_OWNER', 'owner-001');
    activateDeal(draft.dealId!, 'SENIOR_PARTNER');
    
    recordStressEvent(draft.dealId!, 'f1');
    recordStressEvent(draft.dealId!, 'f2');
    recordStressEvent(draft.dealId!, 'f3');
    
    const deal = getDeal(draft.dealId!);
    assertClose(deal!.recoveryRate!, expectedRates[i], 0.01, `${instruments[i]} recovery = ${expectedRates[i] * 100}%`);
  }
}

function testEarlyExit(): void {
  group('GROUP 12 — EARLY EXIT PENALTY');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const draft = draftDeal('Entity A', 'BUYOUT', 55, 100000, 5, 'house-001', 'CPO', 'cpo-001');
  approveDeal(draft.dealId!, 'AGENCY_OWNER', 'owner-001');
  activateDeal(draft.dealId!, 'SENIOR_PARTNER');
  
  const deal = getDeal(draft.dealId!);
  const originalValuation = deal!.lastValuation;
  
  const earlyExit = attemptEarlyExit(draft.dealId!, 'SENIOR_PARTNER');
  assert(earlyExit.success === true, 'Early exit executed');
  assertClose(earlyExit.penalizedValue!, originalValuation * 0.70, 1, '30% penalty applied');
  
  const earlyExitObs = observationLog.find(o => o.event === 'PE_EARLY_EXIT_ATTEMPTED');
  assert(earlyExitObs !== undefined, 'PE_EARLY_EXIT_ATTEMPTED logged');
  
  const updatedDeal = getDeal(draft.dealId!);
  assert(updatedDeal!.state === 'EXITED', 'Deal state = EXITED');
}

function testIPOEligibility(): void {
  group('GROUP 13 — IPO ELIGIBILITY GATES');
  resetAll();
  
  const draft = draftDeal('Entity A', 'GROWTH', 40, 50000, 5, 'house-001', 'CPO', 'cpo-001');
  approveDeal(draft.dealId!, 'AGENCY_OWNER', 'owner-001');
  activateDeal(draft.dealId!, 'SENIOR_PARTNER');
  
  const initialEligibility = checkIPOEligibility(draft.dealId!);
  assert(initialEligibility.eligible === false, 'Initially not eligible');
  assert(initialEligibility.failures.length > 0, 'Failures listed');
  
  recordProfitablePeriod(draft.dealId!);
  recordProfitablePeriod(draft.dealId!);
  recordProfitablePeriod(draft.dealId!);
  
  const afterProfit = checkIPOEligibility(draft.dealId!);
  assert(!afterProfit.failures.includes('Requires 3+ consecutive profitable periods'), 'Profitable periods gate passed');
  
  setLegalActions(draft.dealId!, true);
  const withLegal = checkIPOEligibility(draft.dealId!);
  assert(withLegal.failures.includes('Unresolved legal actions'), 'Legal actions block IPO');
  
  setLegalActions(draft.dealId!, false);
  setCGOFlags(draft.dealId!, true);
  const withCGO = checkIPOEligibility(draft.dealId!);
  assert(withCGO.failures.includes('Active CGO ethics flags'), 'CGO flags block IPO');
}

function testIPOConversion(): void {
  group('GROUP 14 — IPO CONVERSION');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const draft = draftDeal('Entity A', 'GROWTH', 40, 50000, 5, 'house-001', 'CPO', 'cpo-001', 'PROVEN');
  approveDeal(draft.dealId!, 'AGENCY_OWNER', 'owner-001');
  activateDeal(draft.dealId!, 'SENIOR_PARTNER');
  
  recordProfitablePeriod(draft.dealId!);
  recordProfitablePeriod(draft.dealId!);
  recordProfitablePeriod(draft.dealId!);
  
  const deal = getDeal(draft.dealId!);
  (deal as any).lockUpEndDate = new Date(Date.now() - 1000).toISOString();
  
  const ipoResult = initiateIPO(draft.dealId!, 200000, 1.1, 0.05, 'SENIOR_PARTNER');
  assert(ipoResult.success === true, 'IPO successful');
  assert(ipoResult.ipoValuation! > 0, 'IPO valuation calculated');
  
  const ipoObs = observationLog.find(o => o.event === 'PE_IPO_COMPLETED');
  assert(ipoObs !== undefined, 'PE_IPO_COMPLETED logged');
  
  const exitedDeal = getDeal(draft.dealId!);
  assert(exitedDeal!.state === 'EXITED', 'Deal state = EXITED');
  assert(exitedDeal!.exitType === 'IPO', 'Exit type = IPO');
}

function testIPOBlocked(): void {
  group('GROUP 15 — IPO BLOCKED');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const draft = draftDeal('Entity A', 'GROWTH', 40, 50000, 5, 'house-001', 'CPO', 'cpo-001');
  approveDeal(draft.dealId!, 'AGENCY_OWNER', 'owner-001');
  activateDeal(draft.dealId!, 'SENIOR_PARTNER');
  
  const deal = getDeal(draft.dealId!);
  (deal as any).lockUpEndDate = new Date(Date.now() - 1000).toISOString();
  
  const ipoResult = initiateIPO(draft.dealId!, 200000, 1.1, 0.05, 'SENIOR_PARTNER');
  assert(ipoResult.success === false, 'IPO blocked');
  
  const blockObs = observationLog.find(o => o.event === 'PE_IPO_BLOCKED');
  assert(blockObs !== undefined, 'PE_IPO_BLOCKED logged');
}

function testAcquisition(): void {
  group('GROUP 16 — ACQUISITION RESOLUTION');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const draft = draftDeal('Entity A', 'BUYOUT', 60, 100000, 5, 'house-001', 'CPO', 'cpo-001');
  approveDeal(draft.dealId!, 'AGENCY_OWNER', 'owner-001');
  activateDeal(draft.dealId!, 'SENIOR_PARTNER');
  
  const deal = getDeal(draft.dealId!);
  (deal as any).lockUpEndDate = new Date(Date.now() - 1000).toISOString();
  
  const acquisition = executeAcquisition(draft.dealId!, 'STRATEGIC', 200000, 5000, 'SENIOR_PARTNER');
  assert(acquisition.success === true, 'Acquisition executed');
  assert(acquisition.netProceeds! > 0, 'Net proceeds calculated');
  assert(acquisition.reputationEffect === 'PLUS', 'Premium sale = positive reputation');
  
  const acqObs = observationLog.find(o => o.event === 'PE_ACQUISITION_COMPLETED');
  assert(acqObs !== undefined, 'PE_ACQUISITION_COMPLETED logged');
  
  const exitedDeal = getDeal(draft.dealId!);
  assert(exitedDeal!.state === 'EXITED', 'Deal state = EXITED');
  assert(exitedDeal!.exitType === 'ACQUISITION_STRATEGIC', 'Exit type = ACQUISITION_STRATEGIC');
}

function testDistressedAcquisition(): void {
  group('GROUP 17 — DISTRESSED ACQUISITION');
  resetAll();
  
  const draft = draftDeal('Entity A', 'BUYOUT', 60, 100000, 5, 'house-001', 'CPO', 'cpo-001');
  approveDeal(draft.dealId!, 'AGENCY_OWNER', 'owner-001');
  activateDeal(draft.dealId!, 'SENIOR_PARTNER');
  
  recordStressEvent(draft.dealId!, 'crisis');
  recordStressEvent(draft.dealId!, 'collapse');
  
  const acquisition = executeAcquisition(draft.dealId!, 'DISTRESSED', 40000, 2000, 'SENIOR_PARTNER');
  assert(acquisition.success === true, 'Distressed sale executed');
  assert(acquisition.reputationEffect === 'SEVERE_MINUS', 'Distressed = severe negative reputation');
  
  const exitedDeal = getDeal(draft.dealId!);
  assert(exitedDeal!.exitType === 'ACQUISITION_DISTRESSED', 'Exit type = ACQUISITION_DISTRESSED');
}

function testReputationContagion(): void {
  group('GROUP 18 — REPUTATION CONTAGION');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  initializeHouseReputation('house-001');
  initializeHouseReputation('house-002');
  initializeHouseReputation('house-003');
  
  setHouseAffiliations('house-001', ['house-002'], ['house-003']);
  
  const originRep = getHouseReputation('house-001')!;
  const directRep = getHouseReputation('house-002')!;
  const indirectRep = getHouseReputation('house-003')!;
  
  const origCapital = originRep.capital;
  const directCapital = directRep.capital;
  const indirectCapital = indirectRep.capital;
  
  triggerReputationContagion('house-001', 'FORCED_LIQUIDATION', 60, true);
  
  const afterOrigin = getHouseReputation('house-001')!;
  const afterDirect = getHouseReputation('house-002')!;
  const afterIndirect = getHouseReputation('house-003')!;
  
  assert(afterOrigin.capital < origCapital, 'Origin house reputation damaged');
  assert(afterDirect.capital < directCapital, 'Direct affiliate reputation damaged');
  assert(afterIndirect.capital < indirectCapital, 'Indirect affiliate reputation damaged');
  assert(afterDirect.capital > afterOrigin.capital, 'Direct damage less than origin');
  assert(afterIndirect.capital > afterDirect.capital, 'Indirect damage less than direct');
  
  const contagionObs = observationLog.find(o => o.event === 'REPUTATION_CONTAGION_TRIGGERED');
  assert(contagionObs !== undefined, 'REPUTATION_CONTAGION_TRIGGERED logged');
}

function testReputationRecovery(): void {
  group('GROUP 19 — REPUTATION RECOVERY');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  initializeHouseReputation('house-001');
  
  triggerReputationContagion('house-001', 'FAILURE', 50, true);
  
  const damagedRep = getHouseReputation('house-001')!;
  const damagedCapital = damagedRep.capital;
  
  recoverReputation('house-001', 'IPO_SUCCESS');
  
  const recoveredRep = getHouseReputation('house-001')!;
  assert(recoveredRep.capital > damagedCapital, 'Reputation recovered');
  
  const recoveryObs = observationLog.find(o => o.event === 'REPUTATION_RECOVERED');
  assert(recoveryObs !== undefined, 'REPUTATION_RECOVERED logged');
}

function testStressTests(): void {
  group('GROUP 20 — STRESS TESTS');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const draft = draftDeal('Entity A', 'GROWTH', 40, 50000, 5, 'house-001', 'CPO', 'cpo-001');
  approveDeal(draft.dealId!, 'AGENCY_OWNER', 'owner-001');
  activateDeal(draft.dealId!, 'SENIOR_PARTNER');
  
  const capitalTest = runStressTest(draft.dealId!, 'CAPITAL_DROUGHT', 'ANALYST');
  assert(capitalTest.success === true, 'Capital drought test ran');
  assert(capitalTest.result!.survivalProbability > 0, 'Survival probability calculated');
  assert(capitalTest.result!.expectedDilution > 0, 'Expected dilution calculated');
  
  const regTest = runStressTest(draft.dealId!, 'REGULATORY_SHOCK', 'CPO');
  assert(regTest.success === true, 'Regulatory shock test ran');
  
  const leaderTest = runStressTest(draft.dealId!, 'LEADERSHIP_FAILURE', 'CRO');
  assert(leaderTest.success === true, 'Leadership failure test ran');
  
  const repTest = runStressTest(draft.dealId!, 'REPUTATION_COLLAPSE', 'CEO');
  assert(repTest.success === true, 'Reputation collapse test ran');
  assert(repTest.result!.reputationDamage === 50, 'Reputation collapse = 50 damage');
  
  const stressObs = observationLog.filter(o => o.event === 'PE_STRESS_TEST_RUN');
  assert(stressObs.length === 4, 'All stress tests logged');
}

function testAllStressTests(): void {
  group('GROUP 21 — RUN ALL STRESS TESTS');
  resetAll();
  
  const draft = draftDeal('Entity A', 'BUYOUT', 60, 100000, 5, 'house-001', 'CPO', 'cpo-001', 'PROVEN');
  approveDeal(draft.dealId!, 'AGENCY_OWNER', 'owner-001');
  activateDeal(draft.dealId!, 'SENIOR_PARTNER');
  
  const allTests = runAllStressTests(draft.dealId!, 'ANALYST');
  assert(allTests.success === true, 'All stress tests ran');
  assert(allTests.results!.length === 4, 'Four scenarios tested');
}

function testHistoricalReplay(): void {
  group('GROUP 22 — HISTORICAL REPLAY');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const draft = draftDeal('Entity A', 'GROWTH', 40, 50000, 5, 'house-001', 'CPO', 'cpo-001');
  approveDeal(draft.dealId!, 'AGENCY_OWNER', 'owner-001');
  activateDeal(draft.dealId!, 'SENIOR_PARTNER');
  
  issueCapitalCall(draft.dealId!, 10000, '2026-03-01', 'SENIOR_PARTNER');
  runStressTest(draft.dealId!, 'CAPITAL_DROUGHT', 'ANALYST');
  
  recordStressEvent(draft.dealId!, 'f1');
  recordStressEvent(draft.dealId!, 'f2');
  recordStressEvent(draft.dealId!, 'f3');
  
  const replay = accessReplay(draft.dealId!, 'ANALYST');
  assert(replay.success === true, 'Replay accessed');
  assert(replay.replay!.events.length > 0, 'Events in replay');
  assert(replay.replay!.causalMarkers.length > 0, 'Causal markers identified');
  
  const replayObs = observationLog.find(o => o.event === 'PE_REPLAY_ACCESSED');
  assert(replayObs !== undefined, 'PE_REPLAY_ACCESSED logged');
  
  const complete = completeReplay(draft.dealId!);
  assert(complete.success === true, 'Replay completed');
}

function testReplayNotAvailable(): void {
  group('GROUP 23 — REPLAY NOT AVAILABLE FOR ACTIVE DEALS');
  resetAll();
  
  const draft = draftDeal('Entity A', 'BUYOUT', 55, 100000, 5, 'house-001', 'CPO', 'cpo-001');
  approveDeal(draft.dealId!, 'AGENCY_OWNER', 'owner-001');
  activateDeal(draft.dealId!, 'SENIOR_PARTNER');
  
  const replay = accessReplay(draft.dealId!, 'ANALYST');
  assert(replay.success === false, 'Replay not available for active deal');
}

function testStructuralIsolation(): void {
  group('GROUP 24 — STRUCTURAL ISOLATION');
  resetAll();
  
  const draft = draftDeal('Entity A', 'BUYOUT', 55, 100000, 5, 'house-001', 'CPO', 'cpo-001');
  const id = draft.dealId!;
  
  let wavThrew = false;
  try { attemptAffectWAV(id); } catch (e) { if (e instanceof PrivateEquityIntegrityViolation) wavThrew = true; }
  assert(wavThrew, 'attemptAffectWAV throws');
  
  let aveThrew = false;
  try { attemptAffectAVE(id); } catch (e) { if (e instanceof PrivateEquityIntegrityViolation) aveThrew = true; }
  assert(aveThrew, 'attemptAffectAVE throws');
  
  let tawThrew = false;
  try { attemptAffectTAW(id); } catch (e) { if (e instanceof PrivateEquityIntegrityViolation) tawThrew = true; }
  assert(tawThrew, 'attemptAffectTAW throws');
  
  let secondaryThrew = false;
  try { attemptSecondaryTrade(id); } catch (e) { if (e instanceof PrivateEquityIntegrityViolation) secondaryThrew = true; }
  assert(secondaryThrew, 'attemptSecondaryTrade throws');
  
  let mtmThrew = false;
  try { attemptMarkToMarket(id); } catch (e) { if (e instanceof PrivateEquityIntegrityViolation) mtmThrew = true; }
  assert(mtmThrew, 'attemptMarkToMarket throws');
  
  let arbThrew = false;
  try { attemptArbitrage(id); } catch (e) { if (e instanceof PrivateEquityIntegrityViolation) arbThrew = true; }
  assert(arbThrew, 'attemptArbitrage throws');
}

function testIsolationValidation(): void {
  group('GROUP 25 — ISOLATION VALIDATION');
  resetAll();
  
  const isolation = validateStructuralIsolation();
  
  assert(isolation.canAffectWAV === false, 'canAffectWAV = false');
  assert(isolation.canAffectAVE === false, 'canAffectAVE = false');
  assert(isolation.canAffectTAW === false, 'canAffectTAW = false');
  assert(isolation.hasSecondaryMarket === false, 'hasSecondaryMarket = false');
  assert(isolation.hasMarkToMarket === false, 'hasMarkToMarket = false');
  assert(isolation.allowsArbitrage === false, 'allowsArbitrage = false');
}

function testGovernanceCompetence(): void {
  group('GROUP 26 — GOVERNANCE COMPETENCE MODIFIERS');
  resetAll();
  
  const proven = draftDeal('Proven Co', 'BUYOUT', 55, 100000, 5, 'house-001', 'CPO', 'cpo-001', 'PROVEN');
  assert(getDeal(proven.dealId!)!.governanceCompetence === 'PROVEN', 'Proven governance set');
  
  const mixed = draftDeal('Mixed Co', 'GROWTH', 40, 50000, 5, 'house-001', 'CPO', 'cpo-001', 'MIXED');
  assert(getDeal(mixed.dealId!)!.governanceCompetence === 'MIXED', 'Mixed governance set');
  
  const failure = draftDeal('Failed Co', 'DISTRESSED', 35, 30000, 3, 'house-001', 'CPO', 'cpo-001', 'PRIOR_FAILURE');
  assert(getDeal(failure.dealId!)!.governanceCompetence === 'PRIOR_FAILURE', 'Prior failure governance set');
  
  updateGovernanceCompetence(proven.dealId!, 'FRAUD_BREACH');
  assert(getDeal(proven.dealId!)!.governanceCompetence === 'FRAUD_BREACH', 'Governance updated to fraud breach');
}

function testEvents(): void {
  group('GROUP 27 — EVENT LOGGING');
  resetAll();
  
  const draft = draftDeal('Entity A', 'BUYOUT', 55, 100000, 5, 'house-001', 'CPO', 'cpo-001');
  
  let events = getEvents(draft.dealId!);
  assert(events.length >= 1, 'Draft event logged');
  assert(events[0].eventType === 'DEAL_DRAFTED', 'Draft event type correct');
  
  approveDeal(draft.dealId!, 'AGENCY_OWNER', 'owner-001');
  events = getEvents(draft.dealId!);
  assert(events.some(e => e.eventType === 'DEAL_APPROVED'), 'Approval event logged');
  
  activateDeal(draft.dealId!, 'SENIOR_PARTNER');
  events = getEvents(draft.dealId!);
  assert(events.some(e => e.eventType === 'DEAL_ACTIVATED'), 'Activation event logged');
  
  for (const event of events) {
    assert(event.immutable === true, `Event ${event.eventType} is immutable`);
    assert(event.timestamp !== undefined, `Event ${event.eventType} has timestamp`);
  }
}

function testStats(): void {
  group('GROUP 28 — STATISTICS');
  resetAll();
  
  draftDeal('A', 'BUYOUT', 55, 100000, 5, 'house-001', 'CPO', 'cpo-001');
  draftDeal('B', 'GROWTH', 40, 50000, 5, 'house-001', 'CPO', 'cpo-001');
  const cDraft = draftDeal('C', 'VENTURE', 20, 20000, 8, 'house-001', 'CPO', 'cpo-001');
  
  approveDeal(cDraft.dealId!, 'AGENCY_OWNER', 'owner-001');
  activateDeal(cDraft.dealId!, 'SENIOR_PARTNER');
  
  const stats = getPEStats();
  
  assert(stats.totalDeals === 3, 'Total deals = 3');
  assert(stats.activeDeals === 1, 'Active deals = 1');
  assert(stats.byInstrumentType.BUYOUT === 1, '1 Buyout deal');
  assert(stats.byInstrumentType.GROWTH === 1, '1 Growth deal');
  assert(stats.byInstrumentType.VENTURE === 1, '1 Venture deal');
}

function testQueries(): void {
  group('GROUP 29 — QUERIES');
  resetAll();
  
  const draft1 = draftDeal('A', 'BUYOUT', 55, 100000, 5, 'house-001', 'CPO', 'cpo-001');
  const draft2 = draftDeal('B', 'GROWTH', 40, 50000, 5, 'house-002', 'CPO', 'cpo-001');
  
  approveDeal(draft1.dealId!, 'AGENCY_OWNER', 'owner-001');
  activateDeal(draft1.dealId!, 'SENIOR_PARTNER');
  
  assert(getAllDeals().length === 2, 'getAllDeals returns 2');
  assert(getDealsByHouse('house-001').length === 1, 'getDealsByHouse filters correctly');
  assert(getActiveDeals().length === 1, 'getActiveDeals returns 1');
}

function runInvariantTests(): void {
  group('INVARIANT TESTS');
  resetAll();
  
  const isolation = validateStructuralIsolation();
  const fullyIsolated = !isolation.canAffectWAV && !isolation.canAffectAVE && 
                        !isolation.canAffectTAW && !isolation.hasSecondaryMarket &&
                        !isolation.hasMarkToMarket && !isolation.allowsArbitrage;
  assert(fullyIsolated, 'Full structural isolation maintained');
  
  const draft = draftDeal('Entity A', 'BUYOUT', 55, 100000, 5, 'house-001', 'CPO', 'cpo-001');
  approveDeal(draft.dealId!, 'AGENCY_OWNER', 'owner-001');
  activateDeal(draft.dealId!, 'SENIOR_PARTNER');
  
  const deal = getDeal(draft.dealId!);
  const events = getEvents(draft.dealId!);
  
  for (const event of events) {
    assert(event.immutable === true, 'All events are immutable');
  }
  
  assert(deal!.controlBand === calculateControlBand(deal!.ownershipPercent), 'Control band matches ownership');
}

// ============================================================
// RUN ALL TESTS
// ============================================================

console.log('========================================');
console.log('PRIVATE EQUITY LAYER ACCEPTANCE TESTS');
console.log('========================================');

testInstrumentTypes();
testLockUpPeriods();
testControlBands();
testRoleGatingDraft();
testRoleGatingApproval();
testRoleGatingExecution();
testCGOVeto();
testCapitalCalls();
testMissedCapitalCalls();
testStateTransitions();
testRecoveryRates();
testEarlyExit();
testIPOEligibility();
testIPOConversion();
testIPOBlocked();
testAcquisition();
testDistressedAcquisition();
testReputationContagion();
testReputationRecovery();
testStressTests();
testAllStressTests();
testHistoricalReplay();
testReplayNotAvailable();
testStructuralIsolation();
testIsolationValidation();
testGovernanceCompetence();
testEvents();
testStats();
testQueries();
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
  console.log('\n✅ ALL TESTS PASSED — PRIVATE EQUITY LAYER READY');
  console.log('"Illiquidity, Control, and the Price of Time"');
  process.exit(0);
}
