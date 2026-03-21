/**
 * PANEL PROFITS — PRODUCT CHARTER ACCEPTANCE TESTS
 * 
 * This is NOT a trading system.
 * It is a legitimacy and intent registry.
 * 
 * ABSOLUTE RULES:
 * - No Product Without a Charter
 * - No Charter Executes Code
 * - Charter Approval ≠ Implementation
 * - FORBIDDEN Means HARD FAIL
 * 
 * ~50 tests across 8 groups
 */

import {
  ProductCharterError,
  clearCharterRegistry,
  createCharter,
  getCharter,
  getAllCharters,
  getChartersByStatus,
  getChartersByCategory,
  getDraftCharters,
  getDebatedCharters,
  getApprovedCharters,
  getParkedCharters,
  getForbiddenCharters,
  transitionCharter,
  submitToDebate,
  addDebateEntry,
  approveCharter,
  vetoCharter,
  parkCharter,
  forbidCharter,
  returnToDraft,
  hasRequiredApprovals,
  hasActiveVeto,
  isValidTransition,
  charterCanExecute,
  charterCanTrade,
  charterCanPrice,
  charterCanAffectWAV,
  charterCanAffectAVE,
  charterCanAffectTAW,
  charterCanModifyLiveSystems,
  charterCanBypassTests,
  approvalEqualsImplementation,
  guardExecution,
  guardTrading,
  guardPricing,
  guardNarrativeResolution,
  guardPredictiveSettlement,
  isProductAllowed,
  requiresCharter,
  CreateCharterInput,
} from '../services/productCharterService';

import { clearLog, getLog } from '../services/observation/stenographer';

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

function group(name: string): void {
  console.log(`\n${name}`);
  console.log('─'.repeat(50));
}

// ========================================
// HELPER: CREATE STANDARD CHARTER INPUT
// ========================================

function makeCharterInput(overrides?: Partial<CreateCharterInput>): CreateCharterInput {
  return {
    name: 'Test Product Charter',
    proposedBy: 'cpo',
    proposerId: 'cpo-001',
    category: 'derivative',
    scope: {
      allowedUnderlyings: ['equity', 'bond'],
      forbiddenBehaviors: ['affect_wav', 'affect_ave', 'affect_taw'],
      settlementType: 'cash_only',
    },
    governance: {
      requiredRoles: ['cpo', 'cro'],
      vetoRoles: ['clo'],
      houseAlignment: ['veidt'],
    },
    riskProfile: {
      maxExposure: 100000,
      eligibleRoles: ['senior_partner'],
      contagionRisk: 'medium',
    },
    narrativeIntent: {
      philosophy: 'Test philosophy',
      whatItRepresents: 'Test representation',
      whatItMustNeverBecome: 'Test restriction',
    },
    ...overrides,
  };
}

// ========================================
// GROUP 1 — CHARTER CREATION (8 tests)
// ========================================

function testGroup1_CharterCreation(): void {
  group('GROUP 1 — CHARTER CREATION');
  clearCharterRegistry();
  clearLog();
  
  const result = createCharter(makeCharterInput());
  assert(result.success === true, 'Charter created successfully');
  assert(result.data?.status === 'draft', 'New charter starts in draft');
  assert(result.data?.proposedBy === 'cpo', 'Proposer recorded');
  assert(result.data?.category === 'derivative', 'Category recorded');
  
  const retrieved = getCharter(result.data!.id);
  assert(retrieved !== undefined, 'Charter retrievable');
  
  const allCharters = getAllCharters();
  assert(allCharters.length === 1, 'Registry has 1 charter');
  
  const invalidProposer = createCharter(makeCharterInput({ proposedBy: 'senior_partner' as any }));
  assert(invalidProposer.success === false, 'Non-C-Level cannot create charter');
  assert(invalidProposer.error === ProductCharterError.INVALID_PROPOSER, 'Correct error for invalid proposer');
}

// ========================================
// GROUP 2 — VALID TRANSITIONS (10 tests)
// ========================================

function testGroup2_ValidTransitions(): void {
  group('GROUP 2 — VALID TRANSITIONS');
  clearCharterRegistry();
  
  assert(isValidTransition('draft', 'debated') === true, 'draft → debated valid');
  assert(isValidTransition('draft', 'parked') === true, 'draft → parked valid');
  assert(isValidTransition('draft', 'forbidden') === true, 'draft → forbidden valid');
  assert(isValidTransition('draft', 'approved') === false, 'draft → approved invalid');
  
  assert(isValidTransition('debated', 'approved') === true, 'debated → approved valid');
  assert(isValidTransition('debated', 'parked') === true, 'debated → parked valid');
  assert(isValidTransition('debated', 'draft') === true, 'debated → draft valid');
  
  assert(isValidTransition('approved', 'parked') === true, 'approved → parked valid');
  assert(isValidTransition('approved', 'draft') === false, 'approved → draft invalid');
  
  assert(isValidTransition('forbidden', 'draft') === false, 'forbidden is terminal');
}

// ========================================
// GROUP 3 — STATE TRANSITIONS (8 tests)
// ========================================

function testGroup3_StateTransitions(): void {
  group('GROUP 3 — STATE TRANSITIONS');
  clearCharterRegistry();
  
  const charter = createCharter(makeCharterInput());
  const charterId = charter.data!.id;
  
  const debated = submitToDebate(charterId, 'cpo', 'cpo-001');
  assert(debated.success === true, 'Submitted to debate');
  assert(debated.data?.status === 'debated', 'Status is debated');
  
  const parked = parkCharter(charterId, 'cgo', 'cgo-001');
  assert(parked.success === true, 'Parked by CGO');
  assert(parked.data?.status === 'parked', 'Status is parked');
  
  const draft2 = returnToDraft(charterId, 'cpo', 'cpo-001');
  assert(draft2.success === true, 'Returned to draft');
  
  const charter2 = createCharter(makeCharterInput({ name: 'Second Charter' }));
  const forbidden = forbidCharter(charter2.data!.id, 'cgo', 'cgo-001');
  assert(forbidden.success === true, 'Forbidden by CGO');
  assert(forbidden.data?.status === 'forbidden', 'Status is forbidden');
  
  const cannotUnforbid = returnToDraft(charter2.data!.id, 'cpo', 'cpo-001');
  assert(cannotUnforbid.success === false, 'Cannot return forbidden to draft');
}

// ========================================
// GROUP 4 — DEBATE & APPROVAL (10 tests)
// ========================================

function testGroup4_DebateApproval(): void {
  group('GROUP 4 — DEBATE & APPROVAL');
  clearCharterRegistry();
  
  const charter = createCharter(makeCharterInput({
    governance: {
      requiredRoles: ['cpo', 'cro'],
      vetoRoles: ['clo'],
      houseAlignment: ['veidt'],
    },
  }));
  const charterId = charter.data!.id;
  
  submitToDebate(charterId, 'cpo', 'cpo-001');
  
  const commentResult = addDebateEntry(charterId, 'cro', 'cro-001', 'comment', 'Looks good');
  assert(commentResult.success === true, 'Comment added');
  assert(commentResult.data?.debateHistory.length === 1, 'Debate history has 1 entry');
  
  approveCharter(charterId, 'cpo', 'cpo-001');
  const afterCpoApproval = getCharter(charterId)!;
  assert(afterCpoApproval.approvals.includes('cpo'), 'CPO approval recorded');
  assert(afterCpoApproval.status === 'debated', 'Still debated (needs CRO)');
  
  assert(hasRequiredApprovals(afterCpoApproval) === false, 'Not all approvals yet');
  
  approveCharter(charterId, 'cro', 'cro-001');
  const afterCroApproval = getCharter(charterId)!;
  assert(afterCroApproval.approvals.includes('cro'), 'CRO approval recorded');
  assert(afterCroApproval.status === 'approved', 'Status is approved');
  
  assert(hasRequiredApprovals(afterCroApproval) === true, 'All approvals present');
}

// ========================================
// GROUP 5 — VETO MECHANISM (6 tests)
// ========================================

function testGroup5_VetoMechanism(): void {
  group('GROUP 5 — VETO MECHANISM');
  clearCharterRegistry();
  
  const charter = createCharter(makeCharterInput({
    governance: {
      requiredRoles: ['cpo'],
      vetoRoles: ['clo'],
      houseAlignment: ['veidt'],
    },
  }));
  const charterId = charter.data!.id;
  
  submitToDebate(charterId, 'cpo', 'cpo-001');
  
  const vetoResult = vetoCharter(charterId, 'clo', 'clo-001', 'Narrative conflict');
  assert(vetoResult.success === true, 'Veto recorded');
  
  const vetoedCharter = getCharter(charterId)!;
  assert(vetoedCharter.vetoes.includes('clo'), 'CLO veto recorded');
  assert(hasActiveVeto(vetoedCharter) === true, 'Active veto detected');
  
  approveCharter(charterId, 'cpo', 'cpo-001');
  const afterApproval = getCharter(charterId)!;
  assert(afterApproval.status === 'debated', 'Still debated due to veto');
  
  const invalidVeto = vetoCharter(charterId, 'cro', 'cro-001', 'Not authorized');
  assert(invalidVeto.success === false, 'CRO cannot veto (not in vetoRoles)');
}

// ========================================
// GROUP 6 — STRUCTURAL ISOLATION (12 tests)
// ========================================

function testGroup6_StructuralIsolation(): void {
  group('GROUP 6 — STRUCTURAL ISOLATION');
  clearCharterRegistry();
  
  assert(charterCanExecute() === false, 'Charter cannot execute');
  assert(charterCanTrade() === false, 'Charter cannot trade');
  assert(charterCanPrice() === false, 'Charter cannot price');
  assert(charterCanAffectWAV() === false, 'Charter cannot affect WAV');
  assert(charterCanAffectAVE() === false, 'Charter cannot affect AVE');
  assert(charterCanAffectTAW() === false, 'Charter cannot affect TAW');
  assert(charterCanModifyLiveSystems() === false, 'Charter cannot modify live systems');
  assert(charterCanBypassTests() === false, 'Charter cannot bypass tests');
  assert(approvalEqualsImplementation() === false, 'Approval ≠ Implementation');
  
  const charter = createCharter(makeCharterInput());
  const execGuard = guardExecution(charter.data!.id);
  assert(execGuard.success === false, 'Execution guard blocks');
  assert(execGuard.error === ProductCharterError.CHARTER_CANNOT_EXECUTE, 'Correct error');
}

// ========================================
// GROUP 7 — FORBIDDEN FEATURES (6 tests)
// ========================================

function testGroup7_ForbiddenFeatures(): void {
  group('GROUP 7 — FORBIDDEN FEATURES');
  clearCharterRegistry();
  
  const charter = createCharter(makeCharterInput());
  
  const tradeGuard = guardTrading(charter.data!.id);
  assert(tradeGuard.success === false, 'Trading guard blocks');
  assert(tradeGuard.error === ProductCharterError.TRADING_FORBIDDEN, 'Correct trading error');
  
  const priceGuard = guardPricing(charter.data!.id);
  assert(priceGuard.success === false, 'Pricing guard blocks');
  assert(priceGuard.error === ProductCharterError.PRICING_FORBIDDEN, 'Correct pricing error');
  
  const narrativeGuard = guardNarrativeResolution();
  assert(narrativeGuard.error === ProductCharterError.FEATURE_FORBIDDEN_BY_GOVERNANCE, 'Narrative forbidden');
  
  const predictiveGuard = guardPredictiveSettlement();
  assert(predictiveGuard.error === ProductCharterError.FEATURE_FORBIDDEN_BY_GOVERNANCE, 'Predictive forbidden');
}

// ========================================
// GROUP 8 — QUERY FUNCTIONS (8 tests)
// ========================================

function testGroup8_QueryFunctions(): void {
  group('GROUP 8 — QUERY FUNCTIONS');
  clearCharterRegistry();
  
  createCharter(makeCharterInput({ name: 'Draft Charter' }));
  
  const debatedCharter = createCharter(makeCharterInput({ name: 'Debated Charter' }));
  submitToDebate(debatedCharter.data!.id, 'cpo', 'cpo-001');
  
  const approvedCharter = createCharter(makeCharterInput({
    name: 'Approved Charter',
    governance: { requiredRoles: ['cpo'], vetoRoles: [], houseAlignment: [] },
  }));
  submitToDebate(approvedCharter.data!.id, 'cpo', 'cpo-001');
  approveCharter(approvedCharter.data!.id, 'cpo', 'cpo-001');
  
  const parkedCharter = createCharter(makeCharterInput({ name: 'Parked Charter' }));
  parkCharter(parkedCharter.data!.id, 'cgo', 'cgo-001');
  
  assert(getDraftCharters().length === 1, '1 draft charter');
  assert(getDebatedCharters().length === 1, '1 debated charter');
  assert(getApprovedCharters().length === 1, '1 approved charter');
  assert(getParkedCharters().length === 1, '1 parked charter');
  
  assert(getAllCharters().length === 4, '4 total charters');
  
  const derivatives = getChartersByCategory('derivative');
  assert(derivatives.length === 4, '4 derivative charters');
  
  assert(isProductAllowed(approvedCharter.data!.id) === true, 'Approved product allowed');
  assert(requiresCharter('any_product') === true, 'All products require charter');
}

// ========================================
// GROUP 9 — CGO EXCLUSIVE ACTIONS (6 tests)
// ========================================

function testGroup9_CGOExclusiveActions(): void {
  group('GROUP 9 — CGO EXCLUSIVE ACTIONS');
  clearCharterRegistry();
  
  const charter = createCharter(makeCharterInput());
  const charterId = charter.data!.id;
  
  const cpoPark = parkCharter(charterId, 'cpo', 'cpo-001');
  assert(cpoPark.success === false, 'CPO cannot park');
  assert(cpoPark.error === ProductCharterError.INVALID_PROPOSER, 'Correct error for CPO park');
  
  const croForbid = forbidCharter(charterId, 'cro', 'cro-001');
  assert(croForbid.success === false, 'CRO cannot forbid');
  
  const cgoPark = parkCharter(charterId, 'cgo', 'cgo-001');
  assert(cgoPark.success === true, 'CGO can park');
  
  returnToDraft(charterId, 'cpo', 'cpo-001');
  const cgoForbid = forbidCharter(charterId, 'cgo', 'cgo-001');
  assert(cgoForbid.success === true, 'CGO can forbid');
}

// ========================================
// GROUP 10 — OBSERVATION LAYER (4 tests)
// ========================================

function testGroup10_ObservationLayer(): void {
  group('GROUP 10 — OBSERVATION LAYER');
  clearCharterRegistry();
  clearLog();
  
  const charter = createCharter(makeCharterInput());
  
  const log = getLog({ system: 'GOVERNANCE' });
  const createdEvents = log.entries.filter(e => e.event === 'CHARTER_CREATED');
  assert(createdEvents.length >= 1, 'CHARTER_CREATED logged');
  
  submitToDebate(charter.data!.id, 'cpo', 'cpo-001');
  
  const log2 = getLog({ system: 'GOVERNANCE' });
  const transitionedEvents = log2.entries.filter(e => e.event === 'CHARTER_TRANSITIONED');
  assert(transitionedEvents.length >= 1, 'CHARTER_TRANSITIONED logged');
  
  assert(log2.entryCount >= 2, 'Multiple log entries recorded');
}

// ========================================
// RUN ALL TESTS
// ========================================

console.log('========================================');
console.log('PRODUCT CHARTER ACCEPTANCE TESTS');
console.log('========================================');

testGroup1_CharterCreation();
testGroup2_ValidTransitions();
testGroup3_StateTransitions();
testGroup4_DebateApproval();
testGroup5_VetoMechanism();
testGroup6_StructuralIsolation();
testGroup7_ForbiddenFeatures();
testGroup8_QueryFunctions();
testGroup9_CGOExclusiveActions();
testGroup10_ObservationLayer();

console.log('\n========================================');
console.log(`PASSED: ${passed}/${passed + failed}`);
console.log(`FAILED: ${failed}/${passed + failed}`);
console.log('========================================');

if (failed > 0) {
  console.log('\nFailed tests:');
  failures.forEach(f => console.log(`  - ${f}`));
  console.log('\n❌ SOME TESTS FAILED — REVIEW REQUIRED');
} else {
  console.log('\n✅ ALL TESTS PASSED — PRODUCT CHARTER SYSTEM READY');
}
