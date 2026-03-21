/**
 * PANEL PROFITS — ROLE GOVERNANCE v2 ACCEPTANCE TESTS
 * 
 * Three-Plane Governance Model:
 * - Execution Plane: Senior Partner
 * - Structure Plane: C-Level Executives
 * - Oversight Plane: Agency Owner
 * 
 * ~40 tests across 6 groups
 */

import {
  RoleGovernanceError,
  getRolePlane,
  getActionPlane,
  isExecutionRole,
  isStructureRole,
  isOversightRole,
  isCLevelRole,
  enforcePlane,
  canPerformAction,
  getCLevelAllowedActions,
  getRoleCapabilities,
  cLevelCannotTrade,
  cLevelCannotPrice,
  cLevelCannotTouchWAV,
  cLevelCannotTouchAVE,
  cLevelCannotTouchTAW,
  cLevelCannotOverrideTests,
  seniorPartnerCannotCreate,
  agencyOwnerCannotExecute,
  canAccessPricing,
  canAccessTrading,
  canAccessWAV,
  canAccessAVE,
  canAccessTAW,
  canAccessMargin,
  canModifyPrices,
  canExecuteTrades,
  validateRoleForAction,
  isActionAllowed,
  canProgressToRole,
  isCLevelAppointment,
  getRoleDescription,
  getPlaneDescription,
  EXECUTION_PLANE_ROLES,
  STRUCTURE_PLANE_ROLES,
  OVERSIGHT_PLANE_ROLES,
  EXECUTION_ACTIONS,
  STRUCTURE_ACTIONS,
  OVERSIGHT_ACTIONS,
  CPO_ACTIONS,
  CLO_ACTIONS,
  CRO_ACTIONS,
  CGO_ACTIONS,
} from '../services/roleGovernanceService';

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
// GROUP 1 — PLANE DEFINITIONS (8 tests)
// ========================================

function testGroup1_PlaneDefinitions(): void {
  group('GROUP 1 — PLANE DEFINITIONS');
  
  assert(getRolePlane('senior_partner') === 'execution', 'Senior Partner is Execution Plane');
  assert(getRolePlane('agency_owner') === 'oversight', 'Agency Owner is Oversight Plane');
  assert(getRolePlane('cpo') === 'structure', 'CPO is Structure Plane');
  assert(getRolePlane('clo') === 'structure', 'CLO is Structure Plane');
  assert(getRolePlane('cro') === 'structure', 'CRO is Structure Plane');
  assert(getRolePlane('cgo') === 'structure', 'CGO is Structure Plane');
  
  assert(getActionPlane('trade_options') === 'execution', 'trade_options is Execution action');
  assert(getActionPlane('author_charter') === 'structure', 'author_charter is Structure action');
}

// ========================================
// GROUP 2 — ROLE CLASSIFICATION (10 tests)
// ========================================

function testGroup2_RoleClassification(): void {
  group('GROUP 2 — ROLE CLASSIFICATION');
  
  assert(isExecutionRole('senior_partner') === true, 'Senior Partner is execution role');
  assert(isExecutionRole('cpo') === false, 'CPO is not execution role');
  
  assert(isStructureRole('cpo') === true, 'CPO is structure role');
  assert(isStructureRole('clo') === true, 'CLO is structure role');
  assert(isStructureRole('cro') === true, 'CRO is structure role');
  assert(isStructureRole('cgo') === true, 'CGO is structure role');
  assert(isStructureRole('senior_partner') === false, 'Senior Partner not structure role');
  
  assert(isOversightRole('agency_owner') === true, 'Agency Owner is oversight role');
  assert(isOversightRole('senior_partner') === false, 'Senior Partner not oversight role');
  
  assert(isCLevelRole('cpo') === true, 'CPO is C-Level');
}

// ========================================
// GROUP 3 — CROSS-PLANE ENFORCEMENT (10 tests)
// ========================================

function testGroup3_CrossPlaneEnforcement(): void {
  group('GROUP 3 — CROSS-PLANE ENFORCEMENT');
  
  const spTrade = enforcePlane('senior_partner', 'trade_options');
  assert(spTrade.allowed === true, 'Senior Partner can trade options');
  
  const spCreate = enforcePlane('senior_partner', 'author_charter');
  assert(spCreate.allowed === false, 'Senior Partner cannot author charter');
  assert(spCreate.error === RoleGovernanceError.CROSS_PLANE_VIOLATION, 'Cross-plane error for SP');
  
  const cpoTrade = enforcePlane('cpo', 'trade_options');
  assert(cpoTrade.allowed === false, 'CPO cannot trade options');
  assert(cpoTrade.error === RoleGovernanceError.CROSS_PLANE_VIOLATION, 'Cross-plane error for CPO');
  
  const cpoAuthor = enforcePlane('cpo', 'author_charter');
  assert(cpoAuthor.allowed === true, 'CPO can author charter');
  
  const aoTrade = enforcePlane('agency_owner', 'trade_futures');
  assert(aoTrade.allowed === false, 'Agency Owner cannot trade futures');
  
  const aoApprove = enforcePlane('agency_owner', 'approve_firm_participation');
  assert(aoApprove.allowed === true, 'Agency Owner can approve firm participation');
  
  const cgoHardBan = enforcePlane('cgo', 'hard_ban_feature');
  assert(cgoHardBan.allowed === true, 'CGO can hard ban features');
}

// ========================================
// GROUP 4 — C-LEVEL SPECIFIC PERMISSIONS (10 tests)
// ========================================

function testGroup4_CLevelPermissions(): void {
  group('GROUP 4 — C-LEVEL SPECIFIC PERMISSIONS');
  
  const cpoActions = getCLevelAllowedActions('cpo');
  assert(cpoActions.includes('author_charter'), 'CPO can author charters');
  assert(cpoActions.includes('define_scope'), 'CPO can define scope');
  assert(!cpoActions.includes('hard_ban_feature'), 'CPO cannot hard ban');
  
  const cloActions = getCLevelAllowedActions('clo');
  assert(cloActions.includes('assign_house_alignment'), 'CLO can assign houses');
  assert(cloActions.includes('veto_product'), 'CLO can veto products');
  
  const croActions = getCLevelAllowedActions('cro');
  assert(croActions.includes('define_exposure_ceilings'), 'CRO can define exposure');
  assert(croActions.includes('specify_eligibility_gates'), 'CRO can specify eligibility');
  
  const cgoActions = getCLevelAllowedActions('cgo');
  assert(cgoActions.includes('hard_ban_feature'), 'CGO can hard ban');
  assert(cgoActions.includes('park_system'), 'CGO can park systems');
}

// ========================================
// GROUP 5 — HARD GOVERNANCE RULES (8 tests)
// ========================================

function testGroup5_HardGovernanceRules(): void {
  group('GROUP 5 — HARD GOVERNANCE RULES');
  
  const cpoTrade = cLevelCannotTrade('cpo', 'trade_options');
  assert(cpoTrade.success === false, 'C-Level cannot trade (CPO)');
  assert(cpoTrade.error === RoleGovernanceError.CLEVEL_CANNOT_TRADE, 'Correct error for C-Level trade');
  
  const spCreate = seniorPartnerCannotCreate('senior_partner', 'author_charter');
  assert(spCreate.success === false, 'Senior Partner cannot create');
  assert(spCreate.error === RoleGovernanceError.SENIOR_PARTNER_CANNOT_CREATE, 'Correct error for SP create');
  
  const aoExecute = agencyOwnerCannotExecute('agency_owner', 'trade_exotics');
  assert(aoExecute.success === false, 'Agency Owner cannot execute');
  assert(aoExecute.error === RoleGovernanceError.AGENCY_OWNER_CANNOT_EXECUTE, 'Correct error for AO execute');
  
  assert(cLevelCannotPrice() === true, 'C-Level cannot price (always true)');
  assert(cLevelCannotTouchWAV() === true, 'C-Level cannot touch WAV');
}

// ========================================
// GROUP 6 — STRUCTURAL ISOLATION (8 tests)
// ========================================

function testGroup6_StructuralIsolation(): void {
  group('GROUP 6 — STRUCTURAL ISOLATION');
  
  assert(canAccessPricing() === false, 'Cannot access pricing');
  assert(canAccessTrading() === false, 'Cannot access trading');
  assert(canAccessWAV() === false, 'Cannot access WAV');
  assert(canAccessAVE() === false, 'Cannot access AVE');
  assert(canAccessTAW() === false, 'Cannot access TAW');
  assert(canAccessMargin() === false, 'Cannot access margin');
  assert(canModifyPrices() === false, 'Cannot modify prices');
  assert(canExecuteTrades() === false, 'Cannot execute trades');
}

// ========================================
// GROUP 7 — ROLE CAPABILITIES (6 tests)
// ========================================

function testGroup7_RoleCapabilities(): void {
  group('GROUP 7 — ROLE CAPABILITIES');
  
  const spCaps = getRoleCapabilities('senior_partner');
  assert(spCaps.plane === 'execution', 'Senior Partner plane is execution');
  assert(spCaps.allowedActions.includes('trade_options'), 'SP can trade options');
  assert(spCaps.forbiddenActions.includes('author_charter'), 'SP cannot author charter');
  
  const cpoCaps = getRoleCapabilities('cpo');
  assert(cpoCaps.plane === 'structure', 'CPO plane is structure');
  assert(cpoCaps.allowedActions.includes('author_charter'), 'CPO can author charter');
  assert(cpoCaps.forbiddenActions.includes('trade_options'), 'CPO cannot trade');
}

// ========================================
// GROUP 8 — ACTION VALIDATION (6 tests)
// ========================================

function testGroup8_ActionValidation(): void {
  group('GROUP 8 — ACTION VALIDATION');
  
  assert(isActionAllowed('senior_partner', 'trade_options') === true, 'SP trade allowed');
  assert(isActionAllowed('senior_partner', 'author_charter') === false, 'SP create not allowed');
  
  assert(isActionAllowed('cpo', 'author_charter') === true, 'CPO author allowed');
  assert(isActionAllowed('cpo', 'trade_options') === false, 'CPO trade not allowed');
  
  assert(isActionAllowed('agency_owner', 'approve_firm_participation') === true, 'AO approve allowed');
  assert(isActionAllowed('agency_owner', 'trade_futures') === false, 'AO trade not allowed');
}

// ========================================
// GROUP 9 — TIER PROGRESSION (4 tests)
// ========================================

function testGroup9_TierProgression(): void {
  group('GROUP 9 — TIER PROGRESSION');
  
  assert(canProgressToRole('player', 'junior_broker') === true, 'Player → Junior Broker');
  assert(canProgressToRole('junior_broker', 'senior_partner') === false, 'JB cannot skip to SP');
  assert(canProgressToRole('senior_partner', 'cpo') === false, 'Cannot progress to C-Level');
  assert(isCLevelAppointment('cpo') === true, 'CPO is C-Level appointment');
}

// ========================================
// GROUP 10 — CONSTANTS & DESCRIPTIONS (4 tests)
// ========================================

function testGroup10_ConstantsDescriptions(): void {
  group('GROUP 10 — CONSTANTS & DESCRIPTIONS');
  
  assert(EXECUTION_PLANE_ROLES.length === 1, 'One execution role');
  assert(STRUCTURE_PLANE_ROLES.length === 4, 'Four structure roles');
  assert(EXECUTION_ACTIONS.length === 9, 'Nine execution actions');
  
  const desc = getRoleDescription('cpo');
  assert(desc.includes('Product'), 'CPO description mentions Product');
}

// ========================================
// RUN ALL TESTS
// ========================================

console.log('========================================');
console.log('ROLE GOVERNANCE v2 ACCEPTANCE TESTS');
console.log('========================================');

testGroup1_PlaneDefinitions();
testGroup2_RoleClassification();
testGroup3_CrossPlaneEnforcement();
testGroup4_CLevelPermissions();
testGroup5_HardGovernanceRules();
testGroup6_StructuralIsolation();
testGroup7_RoleCapabilities();
testGroup8_ActionValidation();
testGroup9_TierProgression();
testGroup10_ConstantsDescriptions();

console.log('\n========================================');
console.log(`PASSED: ${passed}/${passed + failed}`);
console.log(`FAILED: ${failed}/${passed + failed}`);
console.log('========================================');

if (failed > 0) {
  console.log('\nFailed tests:');
  failures.forEach(f => console.log(`  - ${f}`));
  console.log('\n❌ SOME TESTS FAILED — REVIEW REQUIRED');
} else {
  console.log('\n✅ ALL TESTS PASSED — ROLE GOVERNANCE v2 READY');
}
