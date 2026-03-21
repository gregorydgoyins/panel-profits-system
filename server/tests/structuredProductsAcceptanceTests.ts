/**
 * STRUCTURED PRODUCTS LAYER — ACCEPTANCE TESTS
 * 
 * "Complexity without Authority"
 * 
 * Engineered financial instruments with deterministic tranche loss cascades.
 */

import {
  resetAll,
  validateUnderlying,
  validateUnderlyingBasket,
  validateTranches,
  canCreateProduct,
  canApproveProduct,
  canVetoProduct,
  canApproveAgencyParticipation,
  canExecuteTrade,
  createProduct,
  setRiskCap,
  assignHouse,
  vetoProduct,
  approveProduct,
  activateProduct,
  approveAgencyParticipation,
  withdrawAgencyParticipation,
  distributeCashFlow,
  applyLossCascade,
  declareFailure,
  matureProduct,
  getProduct,
  getAutopsy,
  getProductAutopsy,
  calculateBasketNAV,
  updateBasketValues,
  checkExposureLimits,
  validateStructuralIsolation,
  indexProduct,
  wrapProduct,
  useAsCollateral,
  mintProvenanceToken,
  influenceIPO,
  referenceNarrativeEvent,
  resolveBeliefState,
  getProductStats,
  setObservationCallback,
  AssetRef,
  Tranche
} from '../services/structuredProductsService';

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

function createTestBasket(): AssetRef[] {
  return [
    { assetId: 'equity-001', assetType: 'EQUITY', weight: 40, currentValue: 100 },
    { assetId: 'etf-001', assetType: 'ETF', weight: 30, currentValue: 100 },
    { assetId: 'reit-001', assetType: 'REIT', weight: 30, currentValue: 100 }
  ];
}

function createTestTranches(): Omit<Tranche, 'trancheId' | 'status' | 'currentValue' | 'lossAbsorbed'>[] {
  return [
    { name: 'Senior', priority: 1, allocationPercent: 60, yieldRate: 3 },
    { name: 'Mezzanine', priority: 2, allocationPercent: 25, yieldRate: 6 },
    { name: 'Equity', priority: 3, allocationPercent: 15, yieldRate: 12 }
  ];
}

function testUnderlyingValidation(): void {
  group('GROUP 1 — UNDERLYING VALIDATION (WHITELIST)');
  resetAll();
  
  assert(validateUnderlying('EQUITY').valid === true, 'EQUITY allowed');
  assert(validateUnderlying('ETF').valid === true, 'ETF allowed');
  assert(validateUnderlying('INDEX_FUND').valid === true, 'INDEX_FUND allowed');
  assert(validateUnderlying('MUTUAL_FUND').valid === true, 'MUTUAL_FUND allowed');
  assert(validateUnderlying('REIT').valid === true, 'REIT allowed');
  assert(validateUnderlying('FUTURE').valid === true, 'FUTURE allowed');
  assert(validateUnderlying('OPTION').valid === true, 'OPTION allowed');
  
  assert(validateUnderlying('PROVENANCE_TOKEN').valid === false, 'PROVENANCE_TOKEN forbidden');
  assert(validateUnderlying('CURRENCY').valid === false, 'CURRENCY forbidden');
  assert(validateUnderlying('COMMODITY').valid === false, 'COMMODITY forbidden');
  assert(validateUnderlying('CRYPTO').valid === false, 'CRYPTO forbidden');
  assert(validateUnderlying('JUNK_BOND').valid === false, 'JUNK_BOND forbidden');
  assert(validateUnderlying('LIQUIDITY_POOL').valid === false, 'LIQUIDITY_POOL forbidden');
  assert(validateUnderlying('NARRATIVE_EVENT').valid === false, 'NARRATIVE_EVENT forbidden');
  assert(validateUnderlying('CANON_OUTCOME').valid === false, 'CANON_OUTCOME forbidden');
}

function testBasketValidation(): void {
  group('GROUP 2 — BASKET VALIDATION');
  resetAll();
  
  const validBasket = createTestBasket();
  assert(validateUnderlyingBasket(validBasket).valid === true, 'Valid basket accepted');
  
  const emptyBasket: AssetRef[] = [];
  assert(validateUnderlyingBasket(emptyBasket).valid === false, 'Empty basket rejected');
  
  const badWeightBasket: AssetRef[] = [
    { assetId: 'eq-1', assetType: 'EQUITY', weight: 50, currentValue: 100 },
    { assetId: 'eq-2', assetType: 'EQUITY', weight: 30, currentValue: 100 }
  ];
  assert(validateUnderlyingBasket(badWeightBasket).valid === false, 'Weights not summing to 100 rejected');
  
  const forbiddenBasket: AssetRef[] = [
    { assetId: 'eq-1', assetType: 'EQUITY', weight: 50, currentValue: 100 },
    { assetId: 'crypto-1', assetType: 'CRYPTO' as any, weight: 50, currentValue: 100 }
  ];
  assert(validateUnderlyingBasket(forbiddenBasket).valid === false, 'Basket with forbidden asset rejected');
}

function testTrancheValidation(): void {
  group('GROUP 3 — TRANCHE VALIDATION');
  resetAll();
  
  const validTranches = [
    { trancheId: '1', name: 'Senior', priority: 1, allocationPercent: 60, yieldRate: 3, status: 'ACTIVE' as const, currentValue: 600, lossAbsorbed: 0 },
    { trancheId: '2', name: 'Equity', priority: 2, allocationPercent: 40, yieldRate: 8, status: 'ACTIVE' as const, currentValue: 400, lossAbsorbed: 0 }
  ];
  assert(validateTranches(validTranches).valid === true, 'Valid tranches accepted');
  
  const singleTranche = [validTranches[0]];
  assert(validateTranches(singleTranche).valid === false, 'Single tranche rejected (need at least 2)');
  
  const badAllocation = [
    { trancheId: '1', name: 'Senior', priority: 1, allocationPercent: 60, yieldRate: 3, status: 'ACTIVE' as const, currentValue: 600, lossAbsorbed: 0 },
    { trancheId: '2', name: 'Equity', priority: 2, allocationPercent: 30, yieldRate: 8, status: 'ACTIVE' as const, currentValue: 300, lossAbsorbed: 0 }
  ];
  assert(validateTranches(badAllocation).valid === false, 'Allocations not summing to 100 rejected');
  
  const duplicatePriority = [
    { trancheId: '1', name: 'Senior', priority: 1, allocationPercent: 50, yieldRate: 3, status: 'ACTIVE' as const, currentValue: 500, lossAbsorbed: 0 },
    { trancheId: '2', name: 'Equity', priority: 1, allocationPercent: 50, yieldRate: 8, status: 'ACTIVE' as const, currentValue: 500, lossAbsorbed: 0 }
  ];
  assert(validateTranches(duplicatePriority).valid === false, 'Duplicate priorities rejected');
}

function testGovernanceRoleGates(): void {
  group('GROUP 4 — GOVERNANCE ROLE GATES');
  resetAll();
  
  assert(canCreateProduct('cpo').allowed === true, 'CPO can create products');
  assert(canCreateProduct('cro').allowed === true, 'CRO can create products');
  assert(canCreateProduct('clo').allowed === true, 'CLO can create products');
  assert(canCreateProduct('cgo').allowed === true, 'CGO can create products');
  
  assert(canCreateProduct('senior_partner').allowed === false, 'Senior Partner cannot create products');
  assert(canCreateProduct('agency_owner').allowed === false, 'Agency Owner cannot create products');
  assert(canCreateProduct('player').allowed === false, 'Player cannot create products');
  
  assert(canVetoProduct('cgo').allowed === true, 'Only CGO can veto');
  assert(canVetoProduct('cpo').allowed === false, 'CPO cannot veto');
  assert(canVetoProduct('cro').allowed === false, 'CRO cannot veto');
  
  assert(canApproveAgencyParticipation('agency_owner').allowed === true, 'Agency Owner can approve participation');
  assert(canApproveAgencyParticipation('senior_partner').allowed === false, 'Senior Partner cannot approve participation');
}

function testProductCreation(): void {
  group('GROUP 5 — PRODUCT CREATION');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const basket = createTestBasket();
  const tranches = createTestTranches();
  
  const result = createProduct('cpo', 'Test Note', 'TRANCHED_NOTE', basket, 1000, tranches, '2026-12-31');
  
  assert(result.success === true, 'Product created successfully');
  assert(result.product !== undefined, 'Product returned');
  assert(result.product!.status === 'DRAFT', 'Initial status is DRAFT');
  assert(result.product!.tranches.length === 3, 'Three tranches created');
  assert(result.product!.createdBy === 'cpo', 'Creator recorded');
  
  const seniorTranche = result.product!.tranches.find(t => t.name === 'Senior');
  assert(seniorTranche!.currentValue === 600, 'Senior tranche value = 60% of $1000');
  
  const equityTranche = result.product!.tranches.find(t => t.name === 'Equity');
  assert(equityTranche!.currentValue === 150, 'Equity tranche value = 15% of $1000');
  
  assert(observationLog.length === 1, 'One observation logged');
  assert(observationLog[0].event === 'STRUCTURED_PRODUCT_CREATED', 'Correct event type');
}

function testProductCreationRejection(): void {
  group('GROUP 6 — PRODUCT CREATION REJECTION');
  resetAll();
  
  const basket = createTestBasket();
  const tranches = createTestTranches();
  
  const seniorPartnerResult = createProduct('senior_partner', 'Bad Note', 'TRANCHED_NOTE', basket, 1000, tranches, '2026-12-31');
  assert(seniorPartnerResult.success === false, 'Senior Partner cannot create');
  assert(seniorPartnerResult.error!.includes('cannot create'), 'Correct error message');
  
  const forbiddenBasket: AssetRef[] = [
    { assetId: 'crypto-1', assetType: 'CRYPTO' as any, weight: 100, currentValue: 100 }
  ];
  const forbiddenResult = createProduct('cpo', 'Crypto Note', 'TRANCHED_NOTE', forbiddenBasket, 1000, tranches, '2026-12-31');
  assert(forbiddenResult.success === false, 'Forbidden underlying rejected');
}

function testApprovalWorkflow(): void {
  group('GROUP 7 — APPROVAL WORKFLOW');
  resetAll();
  
  const result = createProduct('cpo', 'Test Note', 'TRANCHED_NOTE', createTestBasket(), 1000, createTestTranches(), '2026-12-31');
  const productId = result.product!.id;
  
  const riskCapResult = setRiskCap(productId, 'cro', 100000);
  assert(riskCapResult.success === true, 'CRO sets risk cap');
  
  const houseResult = assignHouse(productId, 'clo', 'house-veidt');
  assert(houseResult.success === true, 'CLO assigns house');
  
  const approveResult = approveProduct(productId, 'cpo');
  assert(approveResult.success === true, 'CPO approves product');
  assert(getProduct(productId)!.status === 'APPROVED', 'Status is APPROVED');
  
  const activateResult = activateProduct(productId);
  assert(activateResult.success === true, 'Product activated');
  assert(getProduct(productId)!.status === 'ACTIVE', 'Status is ACTIVE');
}

function testCGOVeto(): void {
  group('GROUP 8 — CGO VETO POWER');
  resetAll();
  
  const result = createProduct('cpo', 'Vetoed Note', 'TRANCHED_NOTE', createTestBasket(), 1000, createTestTranches(), '2026-12-31');
  const productId = result.product!.id;
  
  const vetoResult = vetoProduct(productId, 'cgo');
  assert(vetoResult.success === true, 'CGO vetoes product');
  assert(getProduct(productId)!.status === 'FAILED', 'Product marked FAILED after veto');
  
  const cpoVetoResult = vetoProduct(productId, 'cpo');
  assert(cpoVetoResult.success === false, 'CPO cannot veto');
}

function testAgencyParticipation(): void {
  group('GROUP 9 — AGENCY PARTICIPATION');
  resetAll();
  
  const result = createProduct('cpo', 'Test Note', 'TRANCHED_NOTE', createTestBasket(), 1000, createTestTranches(), '2026-12-31');
  const productId = result.product!.id;
  approveProduct(productId, 'cpo');
  activateProduct(productId);
  
  const approvalResult = approveAgencyParticipation(productId, 'agency_owner', 'agency-001');
  assert(approvalResult.success === true, 'Agency Owner approves participation');
  
  const product = getProduct(productId)!;
  assert(product.agencyApproval!.approved === true, 'Agency approval recorded');
  
  const withdrawResult = withdrawAgencyParticipation(productId, 'agency_owner', 'agency-001');
  assert(withdrawResult.success === true, 'Agency Owner withdraws participation');
  assert(getProduct(productId)!.agencyApproval!.approved === false, 'Approval withdrawn');
}

function testTradeExecution(): void {
  group('GROUP 10 — TRADE EXECUTION GATES');
  resetAll();
  
  const result = createProduct('cpo', 'Test Note', 'TRANCHED_NOTE', createTestBasket(), 1000, createTestTranches(), '2026-12-31');
  const productId = result.product!.id;
  
  let product = getProduct(productId)!;
  const beforeApproval = canExecuteTrade('senior_partner', product);
  assert(beforeApproval.allowed === false, 'Cannot trade before approval');
  
  approveProduct(productId, 'cpo');
  activateProduct(productId);
  
  product = getProduct(productId)!;
  const beforeAgencyApproval = canExecuteTrade('senior_partner', product);
  assert(beforeAgencyApproval.allowed === false, 'Cannot trade without agency approval');
  
  approveAgencyParticipation(productId, 'agency_owner', 'agency-001');
  
  product = getProduct(productId)!;
  const afterApproval = canExecuteTrade('senior_partner', product);
  assert(afterApproval.allowed === true, 'Senior Partner can trade after all approvals');
  
  const agencyOwnerTrade = canExecuteTrade('agency_owner', product);
  assert(agencyOwnerTrade.allowed === false, 'Agency Owner cannot trade (only Senior Partner)');
}

function testCashFlowDistribution(): void {
  group('GROUP 11 — CASH FLOW DISTRIBUTION (PRIORITY)');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const result = createProduct('cpo', 'Test Note', 'TRANCHED_NOTE', createTestBasket(), 1000, createTestTranches(), '2026-12-31');
  const productId = result.product!.id;
  approveProduct(productId, 'cpo');
  activateProduct(productId);
  
  const distResult = distributeCashFlow(productId, 50);
  
  assert(distResult.success === true, 'Distribution successful');
  assert(distResult.distributions!.length > 0, 'Distributions returned');
  
  const sortedDist = distResult.distributions!.sort((a, b) => a.priority - b.priority);
  assert(sortedDist[0].name === 'Senior', 'Senior tranche paid first');
  assert(sortedDist[0].amountReceived > 0, 'Senior received payment');
  
  const totalDistributed = distResult.distributions!.reduce((sum, d) => sum + d.amountReceived, 0);
  assert(totalDistributed <= 50, 'Total distributed ≤ available cash flow');
  
  const distObs = observationLog.find(o => o.event === 'TRANCHE_DISTRIBUTION');
  assert(distObs !== undefined, 'Distribution observation logged');
}

function testLossCascadeBottomUp(): void {
  group('GROUP 12 — LOSS CASCADE (BOTTOM-UP)');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const result = createProduct('cpo', 'Test Note', 'TRANCHED_NOTE', createTestBasket(), 1000, createTestTranches(), '2026-12-31');
  const productId = result.product!.id;
  approveProduct(productId, 'cpo');
  activateProduct(productId);
  
  const lossResult = applyLossCascade(productId, 100);
  
  assert(lossResult.success === true, 'Loss cascade applied');
  assert(lossResult.result!.totalAbsorbed === 100, 'All loss absorbed');
  
  const equityImpact = lossResult.result!.trancheImpacts.find(t => t.name === 'Equity');
  assert(equityImpact!.lossAbsorbed === 100, 'Equity tranche absorbs first (full loss)');
  
  const seniorImpact = lossResult.result!.trancheImpacts.find(t => t.name === 'Senior');
  const seniorUntouched = seniorImpact === undefined || seniorImpact.lossAbsorbed === 0;
  assert(seniorUntouched, 'Senior tranche untouched');
  
  const cascadeObs = observationLog.find(o => o.event === 'LOSS_CASCADE_TRIGGERED');
  assert(cascadeObs !== undefined, 'Loss cascade observation logged');
}

function testLossCascadeWipeout(): void {
  group('GROUP 13 — LOSS CASCADE (EQUITY WIPEOUT)');
  resetAll();
  
  const result = createProduct('cpo', 'Test Note', 'TRANCHED_NOTE', createTestBasket(), 1000, createTestTranches(), '2026-12-31');
  const productId = result.product!.id;
  approveProduct(productId, 'cpo');
  activateProduct(productId);
  
  const lossResult = applyLossCascade(productId, 180);
  
  const equityImpact = lossResult.result!.trancheImpacts.find(t => t.name === 'Equity');
  assert(equityImpact!.status === 'WIPED', 'Equity tranche wiped ($150 < $180 loss)');
  assert(equityImpact!.remainingValue === 0, 'Equity has no remaining value');
  
  const mezzanineImpact = lossResult.result!.trancheImpacts.find(t => t.name === 'Mezzanine');
  assert(mezzanineImpact!.lossAbsorbed === 30, 'Mezzanine absorbs remaining $30');
  assert(mezzanineImpact!.status === 'IMPAIRED', 'Mezzanine is impaired');
  
  const seniorImpact = lossResult.result!.trancheImpacts.find(t => t.name === 'Senior');
  const seniorUntouched = seniorImpact === undefined || seniorImpact.lossAbsorbed === 0;
  assert(seniorUntouched, 'Senior still untouched');
}

function testLossCascadeAllWiped(): void {
  group('GROUP 14 — LOSS CASCADE (ALL WIPED)');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const result = createProduct('cpo', 'Test Note', 'TRANCHED_NOTE', createTestBasket(), 1000, createTestTranches(), '2026-12-31');
  const productId = result.product!.id;
  approveProduct(productId, 'cpo');
  activateProduct(productId);
  
  applyLossCascade(productId, 1000);
  
  const product = getProduct(productId)!;
  assert(product.status === 'FAILED', 'Product fails when all tranches wiped');
  
  const failObs = observationLog.find(o => o.event === 'STRUCTURED_PRODUCT_FAILED');
  assert(failObs !== undefined, 'Failure observation logged');
  
  const autopsy = getProductAutopsy(productId);
  assert(autopsy !== undefined, 'Autopsy created');
}

function testPrincipalProtectedNote(): void {
  group('GROUP 15 — PRINCIPAL-PROTECTED NOTE');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const result = createProduct(
    'cpo',
    'Protected Note',
    'PRINCIPAL_PROTECTED_NOTE',
    createTestBasket(),
    1000,
    createTestTranches(),
    '2026-12-31',
    { bufferPercent: 20 }
  );
  
  assert(result.success === true, 'Protected note created');
  assert(result.product!.protectionBuffer !== undefined, 'Protection buffer exists');
  assert(result.product!.protectionBuffer!.bufferPercent === 20, 'Buffer is 20%');
  assert(result.product!.protectionBuffer!.currentBufferValue === 200, 'Buffer value = $200');
  
  const productId = result.product!.id;
  approveProduct(productId, 'cpo');
  activateProduct(productId);
  
  const lossResult = applyLossCascade(productId, 150);
  
  assert(lossResult.result!.trancheImpacts.length === 0, 'No tranche impacts (buffer absorbed)');
  
  const product = getProduct(productId)!;
  assert(product.protectionBuffer!.currentBufferValue === 50, 'Buffer reduced to $50');
  assert(product.protectionBuffer!.breached === false, 'Buffer not breached yet');
}

function testProtectionBufferBreach(): void {
  group('GROUP 16 — PROTECTION BUFFER BREACH');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const result = createProduct(
    'cpo',
    'Protected Note',
    'PRINCIPAL_PROTECTED_NOTE',
    createTestBasket(),
    1000,
    createTestTranches(),
    '2026-12-31',
    { bufferPercent: 10 }
  );
  
  const productId = result.product!.id;
  approveProduct(productId, 'cpo');
  activateProduct(productId);
  
  applyLossCascade(productId, 150);
  
  const product = getProduct(productId)!;
  assert(product.protectionBuffer!.breached === true, 'Buffer breached');
  assert(product.protectionBuffer!.currentBufferValue === 0, 'Buffer exhausted');
  
  const breachObs = observationLog.find(o => o.event === 'PROTECTION_BUFFER_BREACHED');
  assert(breachObs !== undefined, 'Buffer breach observation logged');
}

function testMaturitySuccess(): void {
  group('GROUP 17 — MATURITY (SUCCESS)');
  resetAll();
  
  const result = createProduct('cpo', 'Test Note', 'TRANCHED_NOTE', createTestBasket(), 1000, createTestTranches(), '2026-12-31');
  const productId = result.product!.id;
  approveProduct(productId, 'cpo');
  activateProduct(productId);
  
  const matureResult = matureProduct(productId);
  
  assert(matureResult.success === true, 'Maturity successful');
  assert(getProduct(productId)!.status === 'MATURED', 'Status is MATURED');
}

function testMaturityWithImpairedTranches(): void {
  group('GROUP 18 — MATURITY WITH IMPAIRED TRANCHES');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const result = createProduct('cpo', 'Test Note', 'TRANCHED_NOTE', createTestBasket(), 1000, createTestTranches(), '2026-12-31');
  const productId = result.product!.id;
  approveProduct(productId, 'cpo');
  activateProduct(productId);
  
  applyLossCascade(productId, 100);
  
  resetObservations();
  const matureResult = matureProduct(productId);
  
  assert(matureResult.success === true, 'Maturity triggers failure');
  assert(getProduct(productId)!.status === 'FAILED', 'Product failed at maturity');
  
  const autopsy = getProductAutopsy(productId);
  assert(autopsy !== undefined, 'Autopsy created on maturity failure');
  assert(autopsy!.failureCause.includes('impaired'), 'Cause mentions impaired tranches');
}

function testAutopsyContents(): void {
  group('GROUP 19 — AUTOPSY CONTENTS');
  resetAll();
  
  const result = createProduct('cpo', 'Doomed Note', 'TRANCHED_NOTE', createTestBasket(), 1000, createTestTranches(), '2026-12-31');
  const productId = result.product!.id;
  approveProduct(productId, 'cro');
  assignHouse(productId, 'clo', 'house-veidt');
  activateProduct(productId);
  approveAgencyParticipation(productId, 'agency_owner', 'agency-doom');
  
  applyLossCascade(productId, 500);
  
  const failureResult = declareFailure(productId, 'Catastrophic basket collapse');
  
  assert(failureResult.success === true, 'Failure declared');
  assert(failureResult.autopsy !== undefined, 'Autopsy returned');
  
  const autopsy = failureResult.autopsy!;
  assert(autopsy.productName === 'Doomed Note', 'Product name recorded');
  assert(autopsy.failureCause === 'Catastrophic basket collapse', 'Cause recorded');
  assert(autopsy.responsibleExecutives.includes('cpo'), 'CPO in responsible list');
  assert(autopsy.responsibleExecutives.includes('cro'), 'CRO (approver) in responsible list');
  assert(autopsy.agencyInvolved.includes('agency-doom'), 'Agency recorded');
  assert(autopsy.houseConflicts.includes('house-veidt'), 'House conflict recorded');
  assert(autopsy.trancheOutcomes.length === 3, 'All tranche outcomes recorded');
}

function testExposureLimits(): void {
  group('GROUP 20 — EXPOSURE LIMITS');
  resetAll();
  
  const check1 = checkExposureLimits('agency-001', 100000);
  assert(check1.allowed === true, 'First exposure allowed');
  assert(check1.cap === 500000, 'Firm cap is $500k');
  
  const result = createProduct('cpo', 'Big Note', 'TRANCHED_NOTE', createTestBasket(), 400000, createTestTranches(), '2026-12-31');
  approveProduct(result.product!.id, 'cpo');
  activateProduct(result.product!.id);
  approveAgencyParticipation(result.product!.id, 'agency_owner', 'agency-001');
  
  const check2 = checkExposureLimits('agency-001', 200000);
  assert(check2.allowed === false, 'Additional exposure exceeds cap');
  assert(check2.currentExposure === 400000, 'Current exposure tracked');
}

function testStructuralIsolation(): void {
  group('GROUP 21 — STRUCTURAL ISOLATION');
  resetAll();
  
  const isolation = validateStructuralIsolation();
  
  assert(isolation.affectsWAV === false, 'Does not affect WAV');
  assert(isolation.affectsAVE === false, 'Does not affect AVE');
  assert(isolation.affectsTAW === false, 'Does not affect TAW');
  assert(isolation.canBeIndexed === false, 'Cannot be indexed');
  assert(isolation.canBeWrapped === false, 'Cannot be wrapped');
  assert(isolation.canBeCollateralized === false, 'Cannot be collateralized');
  assert(isolation.canMintProvenance === false, 'Cannot mint provenance');
  assert(isolation.canInfluenceIPO === false, 'Cannot influence IPO');
  assert(isolation.canReferenceNarrativeEvents === false, 'Cannot reference narrative events');
  assert(isolation.canResolveBeliefStates === false, 'Cannot resolve belief states');
}

function testProhibitedOperations(): void {
  group('GROUP 22 — PROHIBITED OPERATIONS');
  resetAll();
  
  const result = createProduct('cpo', 'Test Note', 'TRANCHED_NOTE', createTestBasket(), 1000, createTestTranches(), '2026-12-31');
  const productId = result.product!.id;
  
  assert(indexProduct(productId, 'index-001').success === false, 'Cannot index');
  assert(wrapProduct(productId, 'wrapper-001').success === false, 'Cannot wrap');
  assert(useAsCollateral(productId, 'loan-001').success === false, 'Cannot use as collateral');
  assert(mintProvenanceToken(productId).success === false, 'Cannot mint provenance');
  assert(influenceIPO(productId, 'ipo-001').success === false, 'Cannot influence IPO');
  assert(referenceNarrativeEvent(productId, 'event-001').success === false, 'Cannot reference narrative');
  assert(resolveBeliefState(productId, 'belief-001').success === false, 'Cannot resolve belief');
}

function testProductStats(): void {
  group('GROUP 23 — PRODUCT STATISTICS');
  resetAll();
  
  createProduct('cpo', 'Note 1', 'TRANCHED_NOTE', createTestBasket(), 1000, createTestTranches(), '2026-12-31');
  createProduct('cpo', 'Note 2', 'PRINCIPAL_PROTECTED_NOTE', createTestBasket(), 2000, createTestTranches(), '2026-12-31', { bufferPercent: 10 });
  createProduct('cpo', 'Note 3', 'YIELD_ENHANCED_NOTE', createTestBasket(), 3000, createTestTranches(), '2026-12-31');
  
  const stats = getProductStats();
  
  assert(stats.totalProducts === 3, 'Total products = 3');
  assert(stats.byType['TRANCHED_NOTE'] === 1, 'Tranched = 1');
  assert(stats.byType['PRINCIPAL_PROTECTED_NOTE'] === 1, 'Protected = 1');
  assert(stats.byType['YIELD_ENHANCED_NOTE'] === 1, 'Yield Enhanced = 1');
  assert(stats.totalNotional === 6000, 'Total notional = $6000');
}

function testRiskCapEnforcement(): void {
  group('GROUP 24 — RISK CAP ENFORCEMENT');
  resetAll();
  
  const result = createProduct('cpo', 'Test Note', 'TRANCHED_NOTE', createTestBasket(), 1000, createTestTranches(), '2026-12-31');
  const productId = result.product!.id;
  
  const badRoleResult = setRiskCap(productId, 'cpo', 100000);
  assert(badRoleResult.success === false, 'Only CRO can set risk cap');
  
  const overCapResult = setRiskCap(productId, 'cro', 600000);
  assert(overCapResult.success === false, 'Cannot exceed firm exposure cap');
  
  const validResult = setRiskCap(productId, 'cro', 100000);
  assert(validResult.success === true, 'Valid risk cap accepted');
}

function testEdgeCaseSeniorWipedLast(): void {
  group('GROUP 25 — EDGE CASE: SENIOR WIPED LAST');
  resetAll();
  
  const result = createProduct('cpo', 'Test Note', 'TRANCHED_NOTE', createTestBasket(), 1000, createTestTranches(), '2026-12-31');
  const productId = result.product!.id;
  approveProduct(productId, 'cpo');
  activateProduct(productId);
  
  applyLossCascade(productId, 999);
  
  const product = getProduct(productId)!;
  const equityTranche = product.tranches.find(t => t.name === 'Equity')!;
  const mezzanineTranche = product.tranches.find(t => t.name === 'Mezzanine')!;
  const seniorTranche = product.tranches.find(t => t.name === 'Senior')!;
  
  assert(equityTranche.status === 'WIPED', 'Equity wiped');
  assert(mezzanineTranche.status === 'WIPED', 'Mezzanine wiped');
  assert(seniorTranche.status === 'IMPAIRED', 'Senior impaired but not wiped');
  assert(seniorTranche.currentValue === 1, 'Senior has $1 remaining');
}

function testEdgeCaseProtectionExactThreshold(): void {
  group('GROUP 26 — EDGE CASE: PROTECTION AT EXACT THRESHOLD');
  resetAll();
  
  const result = createProduct(
    'cpo',
    'Protected Note',
    'PRINCIPAL_PROTECTED_NOTE',
    createTestBasket(),
    1000,
    createTestTranches(),
    '2026-12-31',
    { bufferPercent: 10 }
  );
  
  const productId = result.product!.id;
  approveProduct(productId, 'cpo');
  activateProduct(productId);
  
  applyLossCascade(productId, 100);
  
  const product = getProduct(productId)!;
  assert(product.protectionBuffer!.currentBufferValue === 0, 'Buffer exactly exhausted');
  assert(product.protectionBuffer!.breached === true, 'Buffer breached at threshold');
}

function testMixedBasket(): void {
  group('GROUP 27 — MIXED BASKET (REIT + ETF)');
  resetAll();
  
  const mixedBasket: AssetRef[] = [
    { assetId: 'reit-001', assetType: 'REIT', weight: 50, currentValue: 100 },
    { assetId: 'etf-001', assetType: 'ETF', weight: 30, currentValue: 100 },
    { assetId: 'future-001', assetType: 'FUTURE', weight: 20, currentValue: 100 }
  ];
  
  const result = createProduct('cpo', 'Mixed Note', 'TRANCHED_NOTE', mixedBasket, 1000, createTestTranches(), '2026-12-31');
  
  assert(result.success === true, 'Mixed basket accepted');
  
  const nav = calculateBasketNAV(mixedBasket);
  assert(nav === 100, 'NAV calculated correctly');
}

function testUpdateBasketValues(): void {
  group('GROUP 28 — BASKET VALUE UPDATES');
  resetAll();
  
  const result = createProduct('cpo', 'Test Note', 'TRANCHED_NOTE', createTestBasket(), 1000, createTestTranches(), '2026-12-31');
  const productId = result.product!.id;
  
  updateBasketValues(productId, [
    { assetId: 'equity-001', currentValue: 80 },
    { assetId: 'etf-001', currentValue: 90 }
  ]);
  
  const product = getProduct(productId)!;
  const equity = product.underlyingBasket.find(a => a.assetId === 'equity-001')!;
  const etf = product.underlyingBasket.find(a => a.assetId === 'etf-001')!;
  
  assert(equity.currentValue === 80, 'Equity value updated');
  assert(etf.currentValue === 90, 'ETF value updated');
}

function testObservationLogging(): void {
  group('GROUP 29 — OBSERVATION LOGGING');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const result = createProduct('cpo', 'Test Note', 'TRANCHED_NOTE', createTestBasket(), 1000, createTestTranches(), '2026-12-31');
  const productId = result.product!.id;
  approveProduct(productId, 'cpo');
  activateProduct(productId);
  
  assert(observationLog.some(o => o.event === 'STRUCTURED_PRODUCT_CREATED'), 'CREATED logged');
  
  distributeCashFlow(productId, 50);
  assert(observationLog.some(o => o.event === 'TRANCHE_DISTRIBUTION'), 'DISTRIBUTION logged');
  
  applyLossCascade(productId, 1000);
  assert(observationLog.some(o => o.event === 'LOSS_CASCADE_TRIGGERED'), 'CASCADE logged');
  assert(observationLog.some(o => o.event === 'STRUCTURED_PRODUCT_FAILED'), 'FAILED logged');
  assert(observationLog.some(o => o.event === 'STRUCTURED_AUTOPSY_PUBLISHED'), 'AUTOPSY logged');
}

function runInvariantTests(): void {
  group('INVARIANT TESTS');
  resetAll();
  
  for (let i = 0; i < 10; i++) {
    createProduct('cpo', `Note ${i}`, 'TRANCHED_NOTE', createTestBasket(), 1000 * (i + 1), createTestTranches(), '2026-12-31');
  }
  
  const stats = getProductStats();
  assert(stats.totalProducts === 10, '10 products created');
  assert(stats.totalNotional === 55000, 'Total notional = sum(1k to 10k)');
  
  const isolation = validateStructuralIsolation();
  const allIsolated = !isolation.affectsWAV && !isolation.affectsAVE && 
                      !isolation.affectsTAW && !isolation.canBeIndexed &&
                      !isolation.canBeWrapped && !isolation.canBeCollateralized &&
                      !isolation.canMintProvenance && !isolation.canInfluenceIPO &&
                      !isolation.canReferenceNarrativeEvents && !isolation.canResolveBeliefStates;
  assert(allIsolated, 'All structural isolation checks pass');
  
  for (const [id, product] of Array.from(productRegistry.entries())) {
    const trancheSum = product.tranches.reduce((sum, t) => sum + t.allocationPercent, 0);
    assert(Math.abs(trancheSum - 100) < 0.01, `Product ${product.name} tranches sum to 100`);
  }
}

const productRegistry = new Map();

console.log('========================================');
console.log('STRUCTURED PRODUCTS LAYER ACCEPTANCE TESTS');
console.log('========================================');

testUnderlyingValidation();
testBasketValidation();
testTrancheValidation();
testGovernanceRoleGates();
testProductCreation();
testProductCreationRejection();
testApprovalWorkflow();
testCGOVeto();
testAgencyParticipation();
testTradeExecution();
testCashFlowDistribution();
testLossCascadeBottomUp();
testLossCascadeWipeout();
testLossCascadeAllWiped();
testPrincipalProtectedNote();
testProtectionBufferBreach();
testMaturitySuccess();
testMaturityWithImpairedTranches();
testAutopsyContents();
testExposureLimits();
testStructuralIsolation();
testProhibitedOperations();
testProductStats();
testRiskCapEnforcement();
testEdgeCaseSeniorWipedLast();
testEdgeCaseProtectionExactThreshold();
testMixedBasket();
testUpdateBasketValues();
testObservationLogging();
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
  console.log('\n✅ ALL TESTS PASSED — STRUCTURED PRODUCTS LAYER READY');
  process.exit(0);
}
