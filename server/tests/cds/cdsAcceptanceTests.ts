import {
  resetEngine,
  calculateCDSSpread,
  isReferenceEligible,
  issueCDS,
  payPremium,
  checkMissedPremium,
  voidContractForMissedPremium,
  triggerCreditEvent,
  settleCDS,
  updateVariationMargin,
  transitionState,
  handleCounterpartyDefault,
  seizeMargin,
  checkSpreadShock,
  getCDSCreditCost,
  getCDSSpread,
  notifyCDSEvent,
  notifyCDSSpreadShock,
  getActiveContracts,
  getContractById,
  getCounterpartyExposure,
  getEventLog,
  getSystemStats,
  dailyReset,
  ReferenceEntity,
  CDSState,
  CreditEventType
} from '../../services/cds/creditDefaultSwapEngineService';

import {
  calculateRate,
  resetRFORE,
  getCurrentOutput,
  type StressInputs
} from '../../services/rfore/riskFreeOvernightRateService';

import {
  resetRepoEngine
} from '../../services/repo/repoEngineService';

import {
  resetEngine as resetCPBAEngine
} from '../../services/cpba/commercialPaperEngineService';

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

function getCalmInputs(): StressInputs {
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
    crisisEngineLevel: 0.5
  };
}

function getCrisisInputs(): StressInputs {
  return {
    hedgeFundMarginUtilization: 0.95,
    hedgeFundLeverageBreaches: 10,
    marketMakerInventoryImbalance: 0.9,
    marketMakerQuoteWithdrawal: 0.85,
    clearingMarginCallFrequency: 0.9,
    clearingDefaultProximity: 0.8,
    crisisEngineLevel: 0.9
  };
}

function createTestEntity(overrides: Partial<ReferenceEntity> = {}): ReferenceEntity {
  return {
    id: overrides.id || `entity_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    name: 'Test Corp',
    type: 'CORPORATE_BOND',
    creditRating: 'A',
    cpRolloverSuccessRate: 0.95,
    repoAccessStress: 0.1,
    leverage: 2,
    historicalDefaults: 0,
    capitalReputation: 0.9,
    governanceReputation: 0.9,
    seniority: 'SENIOR',
    ...overrides
  };
}

console.log('═'.repeat(40));
console.log('CREDIT DEFAULT SWAP ENGINE');
console.log('ACCEPTANCE TEST SUITE');
console.log('═'.repeat(40));

resetRFORE();
resetRepoEngine();
resetCPBAEngine();
resetEngine();

group('GROUP 1 — DETERMINISTIC SPREAD CALCULATION');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const entity = createTestEntity();
  const spread1 = calculateCDSSpread(entity);
  const spread2 = calculateCDSSpread(entity);
  assert(spread1.spreadBps === spread2.spreadBps, 'Same inputs → same spread');
  
  assert(spread1.spreadBps >= 0, 'Spread is non-negative');
  assert(spread1.baseDefaultProbability >= 0, 'Default probability is non-negative');
  assert(spread1.baseDefaultProbability <= 1, 'Default probability ≤ 100%');
  assert(spread1.recoveryRate >= 0, 'Recovery rate is non-negative');
  assert(spread1.recoveryRate <= 1, 'Recovery rate ≤ 100%');
  assert(spread1.liquidityPremium >= 0, 'Liquidity premium is non-negative');
  assert(spread1.systemStressAddon >= 0, 'System stress addon is non-negative');
  
  assert(Number.isFinite(spread1.spreadBps), 'Spread is finite');
  
  resetRFORE();
}

group('GROUP 2 — CREDIT RATING IMPACT');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const aaaEntity = createTestEntity({ creditRating: 'AAA' });
  const aEntity = createTestEntity({ creditRating: 'A' });
  const bbbEntity = createTestEntity({ creditRating: 'BBB' });
  const bbEntity = createTestEntity({ creditRating: 'BB' });
  
  const aaaSpread = calculateCDSSpread(aaaEntity);
  const aSpread = calculateCDSSpread(aEntity);
  const bbbSpread = calculateCDSSpread(bbbEntity);
  const bbSpread = calculateCDSSpread(bbEntity);
  
  assert(aSpread.spreadBps > aaaSpread.spreadBps, 'A spread > AAA spread');
  assert(bbbSpread.spreadBps > aSpread.spreadBps, 'BBB spread > A spread');
  assert(bbSpread.spreadBps > bbbSpread.spreadBps, 'BB spread > BBB spread');
  
  assert(aaaSpread.components.creditRatingContribution < aSpread.components.creditRatingContribution, 'Rating contribution increases with worse rating');
  
  resetRFORE();
}

group('GROUP 3 — SENIORITY IMPACT');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const seniorEntity = createTestEntity({ seniority: 'SENIOR' });
  const subEntity = createTestEntity({ seniority: 'SUBORDINATED' });
  const juniorEntity = createTestEntity({ seniority: 'JUNIOR' });
  
  const seniorSpread = calculateCDSSpread(seniorEntity);
  const subSpread = calculateCDSSpread(subEntity);
  const juniorSpread = calculateCDSSpread(juniorEntity);
  
  assert(seniorSpread.recoveryRate > subSpread.recoveryRate, 'Senior recovery > Subordinated recovery');
  assert(subSpread.recoveryRate > juniorSpread.recoveryRate, 'Subordinated recovery > Junior recovery');
  
  assert(juniorSpread.spreadBps > seniorSpread.spreadBps, 'Junior spread > Senior spread (lower recovery)');
  
  resetRFORE();
}

group('GROUP 4 — REFERENCE TYPE IMPACT');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const corpBond = createTestEntity({ type: 'CORPORATE_BOND' });
  const cp = createTestEntity({ type: 'COMMERCIAL_PAPER' });
  const muni = createTestEntity({ type: 'MUNICIPAL_DEBT' });
  const abs = createTestEntity({ type: 'ABS_TRANCHE' });
  
  const corpSpread = calculateCDSSpread(corpBond);
  const cpSpread = calculateCDSSpread(cp);
  const muniSpread = calculateCDSSpread(muni);
  const absSpread = calculateCDSSpread(abs);
  
  assert(corpSpread.recoveryRate > 0, 'Corp bond has positive recovery');
  assert(cpSpread.recoveryRate > 0, 'CP has positive recovery');
  assert(muniSpread.recoveryRate > 0, 'Muni has positive recovery');
  assert(absSpread.recoveryRate > 0, 'ABS has positive recovery');
  
  resetRFORE();
}

group('GROUP 5 — REFERENCE ELIGIBILITY');
{
  resetEngine();
  
  const corpBond = createTestEntity({ type: 'CORPORATE_BOND' });
  assert(isReferenceEligible(corpBond).eligible, 'Corporate bond eligible');
  
  const cp = createTestEntity({ type: 'COMMERCIAL_PAPER' });
  assert(isReferenceEligible(cp).eligible, 'Commercial paper eligible');
  
  const muni = createTestEntity({ type: 'MUNICIPAL_DEBT' });
  assert(isReferenceEligible(muni).eligible, 'Municipal debt eligible');
  
  const abs = createTestEntity({ type: 'ABS_TRANCHE' });
  assert(isReferenceEligible(abs).eligible, 'ABS tranche eligible');
  
  const sovereign = createTestEntity({ type: 'SOVEREIGN' });
  assert(isReferenceEligible(sovereign).eligible, 'Sovereign eligible');
  
  const equity = createTestEntity({ isEquity: true });
  const equityResult = isReferenceEligible(equity);
  assert(!equityResult.eligible, 'Equity ineligible');
  assert(equityResult.reason?.includes('equity'), 'Error mentions equity');
  
  const pe = createTestEntity({ isPrivateEquity: true });
  const peResult = isReferenceEligible(pe);
  assert(!peResult.eligible, 'Private equity ineligible');
  assert(peResult.reason?.includes('private equity'), 'Error mentions PE');
  
  const narrative = createTestEntity({ isNarrative: true });
  const narrativeResult = isReferenceEligible(narrative);
  assert(!narrativeResult.eligible, 'Narrative ineligible');
  assert(narrativeResult.reason?.includes('narrative'), 'Error mentions narrative');
}

group('GROUP 6 — CDS ISSUANCE');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const entity = createTestEntity();
  const result = issueCDS(entity, 1000000, 365, 'buyer1', 'seller1', 5, false, 'CASH');
  
  assert(result.success, 'CDS issued successfully');
  assert(result.contract !== undefined, 'Contract returned');
  assert(result.contract?.state === 'ACTIVE', 'Initial state is ACTIVE');
  assert(result.contract?.notional === 1000000, 'Notional correct');
  assert(result.contract?.maturityDays === 365, 'Maturity correct');
  assert(result.contract?.settlementType === 'CASH', 'Settlement type correct');
  assert(result.contract?.spreadBps > 0, 'Spread is positive');
  assert(result.contract?.initialMargin > 0, 'Initial margin required');
  assert(!result.contract?.creditEventOccurred, 'No credit event initially');
  
  const contracts = getActiveContracts();
  assert(contracts.length >= 1, 'Contract tracked');
  
  const events = getEventLog();
  const issuanceEvent = events.find(e => e.eventType === 'ISSUED');
  assert(issuanceEvent !== undefined, 'Issuance logged');
  
  resetRFORE();
}

group('GROUP 7 — ISSUANCE REJECTIONS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const equity = createTestEntity({ isEquity: true });
  const eqResult = issueCDS(equity, 1000000, 365, 'buyer1', 'seller1', 5, false, 'CASH');
  assert(!eqResult.success, 'Equity reference rejected');
  assert(eqResult.error?.includes('equity'), 'Error mentions equity');
  
  const pe = createTestEntity({ isPrivateEquity: true });
  const peResult = issueCDS(pe, 1000000, 365, 'buyer1', 'seller1', 5, false, 'CASH');
  assert(!peResult.success, 'PE reference rejected');
  
  const entity = createTestEntity();
  const zeroNotional = issueCDS(entity, 0, 365, 'buyer1', 'seller1', 5, false, 'CASH');
  assert(!zeroNotional.success, 'Zero notional rejected');
  
  const negNotional = issueCDS(entity, -1000, 365, 'buyer1', 'seller1', 5, false, 'CASH');
  assert(!negNotional.success, 'Negative notional rejected');
  
  const zeroMaturity = issueCDS(entity, 1000000, 0, 'buyer1', 'seller1', 5, false, 'CASH');
  assert(!zeroMaturity.success, 'Zero maturity rejected');
  
  const tooLongMaturity = issueCDS(entity, 1000000, 4000, 'buyer1', 'seller1', 5, false, 'CASH');
  assert(!tooLongMaturity.success, 'Over 10 year maturity rejected');
  
  const sameParty = issueCDS(entity, 1000000, 365, 'party1', 'party1', 5, false, 'CASH');
  assert(!sameParty.success, 'Same buyer/seller rejected');
  
  resetRFORE();
}

group('GROUP 8 — PHYSICAL SETTLEMENT GATING');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const entity = createTestEntity();
  
  const lowLevel = issueCDS(entity, 1000000, 365, 'buyer1', 'seller1', 5, false, 'PHYSICAL');
  assert(!lowLevel.success, 'Physical settlement rejected for L5');
  assert(lowLevel.error?.includes('level 7'), 'Error mentions level requirement');
  
  const l6 = issueCDS(entity, 1000000, 365, 'buyer1', 'seller1', 6, false, 'PHYSICAL');
  assert(!l6.success, 'Physical settlement rejected for L6');
  
  const l7 = issueCDS(entity, 1000000, 365, 'buyer1', 'seller1', 7, false, 'PHYSICAL');
  assert(l7.success, 'Physical settlement allowed for L7');
  assert(l7.contract?.settlementType === 'PHYSICAL', 'Settlement type is PHYSICAL');
  
  const l8 = issueCDS(entity, 1000000, 365, 'buyer2', 'seller2', 8, false, 'PHYSICAL');
  assert(l8.success, 'Physical settlement allowed for L8');
  
  resetRFORE();
}

group('GROUP 9 — PREMIUM PAYMENTS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const entity = createTestEntity();
  const result = issueCDS(entity, 1000000, 365, 'buyer1', 'seller1', 5, false, 'CASH');
  const contract = result.contract!;
  
  const quarterlyPremium = (contract.spreadBps / 10000) * contract.notional / 4;
  
  const payResult = payPremium(contract.id, quarterlyPremium);
  assert(payResult.success, 'Premium payment accepted');
  
  const updated = getContractById(contract.id);
  assert(updated!.premiumsPaid > 0, 'Premium recorded');
  
  const lowPay = payPremium(contract.id, quarterlyPremium * 0.5);
  assert(!lowPay.success, 'Insufficient premium rejected');
  
  const events = getEventLog();
  const premiumEvent = events.find(e => e.eventType === 'PREMIUM_PAID');
  assert(premiumEvent !== undefined, 'Premium payment logged');
  
  resetRFORE();
}

group('GROUP 10 — MISSED PREMIUM');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const entity = createTestEntity();
  const result = issueCDS(entity, 1000000, 365, 'buyer1', 'seller1', 5, false, 'CASH');
  const contract = result.contract!;
  
  const now = Date.now();
  assert(!checkMissedPremium(contract.id, now), 'No missed premium initially');
  
  const ninetyOneDays = 91 * 24 * 60 * 60 * 1000;
  assert(checkMissedPremium(contract.id, now + ninetyOneDays), 'Missed premium after 91 days');
  
  const voidResult = voidContractForMissedPremium(contract.id);
  assert(voidResult.success, 'Contract voided');
  
  const voided = getContractById(contract.id);
  assert(voided?.state === 'RESOLUTION_COMPLETE', 'State is RESOLUTION_COMPLETE');
  assert(voided?.resolutionDetails?.includes('missed'), 'Details mention missed premium');
  
  resetRFORE();
}

group('GROUP 11 — CREDIT EVENTS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const entity = createTestEntity();
  const result = issueCDS(entity, 1000000, 365, 'buyer1', 'seller1', 5, false, 'CASH');
  const contract = result.contract!;
  
  const defaultEvent = triggerCreditEvent(contract.id, 'DEFAULT', entity);
  assert(defaultEvent.success, 'Default event triggered');
  assert(defaultEvent.payoutAmount! > 0, 'Payout amount is positive');
  assert(defaultEvent.recoveryRate! > 0, 'Recovery rate is positive');
  assert(defaultEvent.recoveryRate! < 1, 'Recovery rate < 100%');
  
  const expectedPayout = contract.notional * (1 - defaultEvent.recoveryRate!);
  assert(Math.abs(defaultEvent.payoutAmount! - expectedPayout) < 0.01, 'Payout = Notional × (1 - Recovery)');
  
  const updated = getContractById(contract.id);
  assert(updated?.creditEventOccurred, 'Credit event recorded');
  assert(updated?.creditEventType === 'DEFAULT', 'Event type recorded');
  
  const premiumAfter = payPremium(contract.id, 10000);
  assert(!premiumAfter.success, 'Premium leg stops after credit event');
  
  const events = getEventLog();
  const creditEvent = events.find(e => e.eventType === 'CREDIT_EVENT');
  assert(creditEvent !== undefined, 'Credit event logged');
  
  resetRFORE();
}

group('GROUP 12 — CREDIT EVENT TYPES');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const entity = createTestEntity();
  
  const r1 = issueCDS(entity, 1000000, 365, 'b1', 's1', 5, false, 'CASH');
  const ftp = triggerCreditEvent(r1.contract!.id, 'FAILURE_TO_PAY', entity);
  assert(ftp.success, 'Failure to pay triggers');
  
  const r2 = issueCDS(entity, 1000000, 365, 'b2', 's2', 5, false, 'CASH');
  const fl = triggerCreditEvent(r2.contract!.id, 'FORCED_LIQUIDATION', entity);
  assert(fl.success, 'Forced liquidation triggers');
  
  const r3 = issueCDS(entity, 1000000, 365, 'b3', 's3', 5, false, 'CASH');
  const sd = triggerCreditEvent(r3.contract!.id, 'SYSTEMIC_DEFAULT', entity);
  assert(sd.success, 'Systemic default triggers');
  
  const r4 = issueCDS(entity, 1000000, 365, 'b4', 's4', 5, false, 'CASH');
  const restrNoInc = triggerCreditEvent(r4.contract!.id, 'RESTRUCTURING', entity);
  assert(!restrNoInc.success, 'Restructuring blocked without inclusion');
  
  const r5 = issueCDS(entity, 1000000, 365, 'b5', 's5', 5, true, 'CASH');
  const restrInc = triggerCreditEvent(r5.contract!.id, 'RESTRUCTURING', entity);
  assert(restrInc.success, 'Restructuring triggers with inclusion');
  
  resetRFORE();
}

group('GROUP 13 — SETTLEMENT');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const entity = createTestEntity();
  const result = issueCDS(entity, 1000000, 365, 'buyer1', 'seller1', 5, false, 'CASH');
  const contract = result.contract!;
  
  const noEventSettle = settleCDS(contract.id);
  assert(!noEventSettle.success, 'Cannot settle without credit event');
  
  triggerCreditEvent(contract.id, 'DEFAULT', entity);
  
  const settleResult = settleCDS(contract.id);
  assert(settleResult.success, 'Settlement successful');
  assert(settleResult.payoutAmount! > 0, 'Payout returned');
  
  const settled = getContractById(contract.id);
  assert(settled?.state === 'RESOLUTION_COMPLETE', 'State is RESOLUTION_COMPLETE');
  
  const doubleSettle = settleCDS(contract.id);
  assert(!doubleSettle.success, 'Cannot settle twice');
  
  const events = getEventLog();
  const settlementEvent = events.find(e => e.eventType === 'SETTLEMENT');
  assert(settlementEvent !== undefined, 'Settlement logged');
  
  resetRFORE();
}

group('GROUP 14 — MARGIN REQUIREMENTS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const entity = createTestEntity();
  const result = issueCDS(entity, 1000000, 365, 'buyer1', 'seller1', 5, false, 'CASH');
  const contract = result.contract!;
  
  assert(contract.initialMargin >= contract.notional * 0.10, 'Initial margin ≥ 10%');
  assert(contract.initialMargin <= contract.notional * 0.25, 'Initial margin ≤ 25%');
  
  const newSpread = contract.spreadBps * 1.5;
  const marginResult = updateVariationMargin(contract.id, newSpread);
  assert(marginResult.success, 'Variation margin updated');
  assert(marginResult.marginCall > 0, 'Margin call is positive');
  
  const updated = getContractById(contract.id);
  assert(updated?.variationMargin > 0, 'Variation margin recorded');
  assert(updated?.spreadBps === newSpread, 'Spread updated');
  
  const events = getEventLog();
  const marginEvent = events.find(e => e.eventType === 'MARGIN_CALL');
  assert(marginEvent !== undefined, 'Margin call logged');
  
  resetRFORE();
}

group('GROUP 15 — MARGIN SEIZURE');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const entity = createTestEntity();
  const result = issueCDS(entity, 1000000, 365, 'buyer1', 'seller1', 5, false, 'CASH');
  const contract = result.contract!;
  
  updateVariationMargin(contract.id, contract.spreadBps * 2);
  
  const beforeSeize = getContractById(contract.id);
  const totalBefore = beforeSeize!.initialMargin + beforeSeize!.variationMargin;
  
  const seizeResult = seizeMargin(contract.id);
  assert(seizeResult.success, 'Margin seized');
  assert(seizeResult.seized === totalBefore, 'All margin seized');
  
  const afterSeize = getContractById(contract.id);
  assert(afterSeize?.initialMargin === 0, 'Initial margin is 0');
  assert(afterSeize?.variationMargin === 0, 'Variation margin is 0');
  
  resetRFORE();
}

group('GROUP 16 — STATE MACHINE');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const entity = createTestEntity();
  const result = issueCDS(entity, 1000000, 365, 'buyer1', 'seller1', 5, false, 'CASH');
  const contract = result.contract!;
  
  assert(contract.state === 'ACTIVE', 'Initial state is ACTIVE');
  
  const t1 = transitionState(contract.id, 'SPREAD_WIDENING');
  assert(t1.success, 'ACTIVE → SPREAD_WIDENING valid');
  
  const t2 = transitionState(contract.id, 'MARGIN_STRESSED');
  assert(t2.success, 'SPREAD_WIDENING → MARGIN_STRESSED valid');
  
  const t3 = transitionState(contract.id, 'COUNTERPARTY_DEFAULT');
  assert(t3.success, 'MARGIN_STRESSED → COUNTERPARTY_DEFAULT valid');
  
  const t4 = transitionState(contract.id, 'RESOLUTION_COMPLETE');
  assert(t4.success, 'COUNTERPARTY_DEFAULT → RESOLUTION_COMPLETE valid');
  
  const t5 = transitionState(contract.id, 'ACTIVE');
  assert(!t5.success, 'RESOLUTION_COMPLETE → ACTIVE invalid');
  
  const events = getEventLog();
  const stateEvents = events.filter(e => e.eventType === 'STATE_CHANGE');
  assert(stateEvents.length >= 4, 'State changes logged');
  
  resetRFORE();
}

group('GROUP 17 — COUNTERPARTY DEFAULT');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const entity = createTestEntity();
  issueCDS(entity, 1000000, 365, 'buyer1', 'seller_bad', 5, false, 'CASH');
  issueCDS(entity, 2000000, 365, 'buyer2', 'seller_bad', 5, false, 'CASH');
  issueCDS(entity, 500000, 365, 'buyer3', 'seller_good', 5, false, 'CASH');
  
  const defaultResult = handleCounterpartyDefault('seller_bad');
  assert(defaultResult.contractsAffected === 2, '2 contracts affected');
  assert(defaultResult.totalExposure === 3000000, 'Total exposure is 3M');
  
  const contracts = getActiveContracts();
  const badContracts = contracts.filter(c => c.protectionSellerId === 'seller_bad');
  assert(badContracts.every(c => c.state === 'COUNTERPARTY_DEFAULT'), 'Bad seller contracts in DEFAULT state');
  
  const goodContracts = contracts.filter(c => c.protectionSellerId === 'seller_good');
  assert(goodContracts.every(c => c.state === 'ACTIVE'), 'Good seller contracts still ACTIVE');
  
  const events = getEventLog();
  const cpEvents = events.filter(e => e.eventType === 'COUNTERPARTY_DEFAULT');
  assert(cpEvents.length === 2, 'Counterparty default events logged');
  
  resetRFORE();
}

group('GROUP 18 — COUNTERPARTY EXPOSURE');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const entity = createTestEntity();
  
  assert(getCounterpartyExposure('seller1') === 0, 'Initial exposure is 0');
  
  issueCDS(entity, 1000000, 365, 'buyer1', 'seller1', 5, false, 'CASH');
  assert(getCounterpartyExposure('seller1') === 1000000, 'Exposure after 1 contract');
  
  issueCDS(entity, 2000000, 365, 'buyer2', 'seller1', 5, false, 'CASH');
  assert(getCounterpartyExposure('seller1') === 3000000, 'Exposure after 2 contracts');
  
  resetRFORE();
}

group('GROUP 19 — SPREAD SHOCK DETECTION');
{
  resetEngine();
  
  assert(checkSpreadShock('entity1', 150, 40), '110 bps change is shock');
  assert(checkSpreadShock('entity1', 200, 100), '100 bps change is shock');
  assert(!checkSpreadShock('entity1', 90, 40), '50 bps change is not shock');
  assert(!checkSpreadShock('entity1', 50, 10), '40 bps change is not shock');
  assert(!checkSpreadShock('entity1', 30, 50), 'Negative change is not shock');
}

group('GROUP 20 — STRESS PROPAGATION');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const entity = createTestEntity();
  const calmSpread = calculateCDSSpread(entity);
  
  for (let i = 0; i < 5; i++) {
    calculateRate(getStressedInputs());
  }
  
  const stressedSpread = calculateCDSSpread(entity);
  
  assert(stressedSpread.spreadBps > calmSpread.spreadBps, 'Stress → wider spread');
  assert(stressedSpread.systemStressAddon > calmSpread.systemStressAddon, 'Stress addon increases');
  assert(stressedSpread.recoveryRate < calmSpread.recoveryRate, 'Recovery rate decreases under stress');
  
  resetRFORE();
}

group('GROUP 21 — RECOVERY RATES BY STATE');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const seniorEntity = createTestEntity({ seniority: 'SENIOR', type: 'CORPORATE_BOND' });
  const calmRecovery = calculateCDSSpread(seniorEntity).recoveryRate;
  
  assert(calmRecovery >= 0.40, 'CALM senior recovery ≥ 40%');
  assert(calmRecovery <= 0.50, 'CALM senior recovery ≤ 50%');
  
  for (let i = 0; i < 5; i++) {
    calculateRate(getStressedInputs());
  }
  
  const stressedRecovery = calculateCDSSpread(seniorEntity).recoveryRate;
  assert(stressedRecovery < calmRecovery, 'STRESSED recovery < CALM recovery');
  
  resetRFORE();
}

group('GROUP 22 — INTEGRATION HOOKS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const entity = createTestEntity({ id: 'hook_test_entity' });
  issueCDS(entity, 1000000, 365, 'buyer1', 'seller1', 5, false, 'CASH');
  
  const creditCost = getCDSCreditCost('hook_test_entity');
  assert(creditCost > 0, 'Credit cost is positive');
  
  const spread = getCDSSpread('hook_test_entity');
  assert(spread > 0, 'Spread hook returns positive');
  assert(spread === creditCost, 'Spread equals credit cost for single contract');
  
  const unknownCost = getCDSCreditCost('unknown_entity');
  assert(unknownCost === 0, 'Unknown entity returns 0');
  
  resetRFORE();
}

group('GROUP 23 — NOTIFICATION HOOKS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const entity = createTestEntity({ id: 'notify_entity' });
  const result = issueCDS(entity, 1000000, 365, 'buyer1', 'seller1', 5, false, 'CASH');
  const contract = result.contract!;
  
  triggerCreditEvent(contract.id, 'DEFAULT', entity);
  
  const beforeNotify = getEventLog().length;
  notifyCDSEvent(contract.id);
  const afterNotify = getEventLog().length;
  assert(afterNotify > beforeNotify, 'Notification logged');
  
  const beforeShock = getEventLog().length;
  notifyCDSSpreadShock('notify_entity', 150);
  const afterShock = getEventLog().length;
  assert(afterShock > beforeShock, 'Spread shock logged');
  
  resetRFORE();
}

group('GROUP 24 — EVENT LOG IMMUTABILITY');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const entity = createTestEntity();
  issueCDS(entity, 1000000, 365, 'buyer1', 'seller1', 5, false, 'CASH');
  
  const log1 = getEventLog();
  const log2 = getEventLog();
  assert(log1 !== log2, 'Event log returns copy');
  assert(log1.length === log2.length, 'Copy has same length');
  
  assert(log1.every(e => e.timestamp > 0), 'All events have timestamps');
  assert(log1.every(e => e.id.length > 0), 'All events have IDs');
  
  resetRFORE();
}

group('GROUP 25 — SYSTEM STATS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const stats0 = getSystemStats();
  assert(stats0.activeContractCount === 0, 'No contracts initially');
  assert(stats0.totalNotional === 0, 'No notional initially');
  assert(stats0.creditEventsCount === 0, 'No credit events initially');
  
  const entity = createTestEntity();
  issueCDS(entity, 1000000, 365, 'buyer1', 'seller1', 5, false, 'CASH');
  issueCDS(entity, 2000000, 365, 'buyer2', 'seller2', 5, false, 'CASH');
  
  const stats1 = getSystemStats();
  assert(stats1.activeContractCount === 2, '2 active contracts');
  assert(stats1.totalNotional === 3000000, 'Total notional is 3M');
  assert(stats1.averageSpread > 0, 'Average spread is positive');
  
  const r = issueCDS(entity, 500000, 365, 'buyer3', 'seller3', 5, false, 'CASH');
  triggerCreditEvent(r.contract!.id, 'DEFAULT', entity);
  
  const stats2 = getSystemStats();
  assert(stats2.creditEventsCount === 1, '1 credit event');
  
  resetRFORE();
}

group('GROUP 26 — ROLLOVER IMPACT');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const goodRollover = createTestEntity({ cpRolloverSuccessRate: 0.99 });
  const badRollover = createTestEntity({ cpRolloverSuccessRate: 0.7 });
  
  const goodSpread = calculateCDSSpread(goodRollover);
  const badSpread = calculateCDSSpread(badRollover);
  
  assert(badSpread.spreadBps > goodSpread.spreadBps, 'Bad rollover → wider spread');
  assert(badSpread.components.rolloverContribution > goodSpread.components.rolloverContribution, 'Rollover contribution higher');
  
  resetRFORE();
}

group('GROUP 27 — REPO STRESS IMPACT');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const lowRepoStress = createTestEntity({ repoAccessStress: 0.1 });
  const highRepoStress = createTestEntity({ repoAccessStress: 0.8 });
  
  const lowSpread = calculateCDSSpread(lowRepoStress);
  const highSpread = calculateCDSSpread(highRepoStress);
  
  assert(highSpread.spreadBps > lowSpread.spreadBps, 'High repo stress → wider spread');
  assert(highSpread.components.repoStressContribution > lowSpread.components.repoStressContribution, 'Repo stress contribution higher');
  
  resetRFORE();
}

group('GROUP 28 — LEVERAGE IMPACT');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const lowLeverage = createTestEntity({ leverage: 2 });
  const highLeverage = createTestEntity({ leverage: 8 });
  
  const lowSpread = calculateCDSSpread(lowLeverage);
  const highSpread = calculateCDSSpread(highLeverage);
  
  assert(highSpread.spreadBps > lowSpread.spreadBps, 'High leverage → wider spread');
  assert(highSpread.components.leverageContribution > lowSpread.components.leverageContribution, 'Leverage contribution higher');
  
  resetRFORE();
}

group('GROUP 29 — HISTORICAL DEFAULTS IMPACT');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const noDefaults = createTestEntity({ historicalDefaults: 0 });
  const withDefaults = createTestEntity({ historicalDefaults: 3 });
  
  const noDefaultsSpread = calculateCDSSpread(noDefaults);
  const withDefaultsSpread = calculateCDSSpread(withDefaults);
  
  assert(withDefaultsSpread.spreadBps > noDefaultsSpread.spreadBps, 'Historical defaults → wider spread');
  assert(withDefaultsSpread.components.historicalDefaultContribution > noDefaultsSpread.components.historicalDefaultContribution, 'Default contribution higher');
  
  resetRFORE();
}

group('GROUP 30 — REPUTATION IMPACT');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const goodRep = createTestEntity({ capitalReputation: 0.95, governanceReputation: 0.95 });
  const badRep = createTestEntity({ capitalReputation: 0.5, governanceReputation: 0.5 });
  
  const goodSpread = calculateCDSSpread(goodRep);
  const badSpread = calculateCDSSpread(badRep);
  
  assert(badSpread.spreadBps > goodSpread.spreadBps, 'Bad reputation → wider spread');
  assert(badSpread.components.reputationContribution > goodSpread.components.reputationContribution, 'Reputation contribution higher');
  
  resetRFORE();
}

group('GROUP 31 — BOUNDARY CONDITIONS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const dRated = createTestEntity({ creditRating: 'D' });
  const dSpread = calculateCDSSpread(dRated);
  assert(Number.isFinite(dSpread.spreadBps), 'D-rated spread is finite');
  assert(dSpread.spreadBps > 0, 'D-rated spread is positive');
  
  const worstCase = createTestEntity({
    creditRating: 'CCC',
    cpRolloverSuccessRate: 0.3,
    repoAccessStress: 0.9,
    leverage: 15,
    historicalDefaults: 5,
    capitalReputation: 0.1,
    governanceReputation: 0.1
  });
  const worstSpread = calculateCDSSpread(worstCase);
  assert(Number.isFinite(worstSpread.spreadBps), 'Worst case spread is finite');
  assert(worstSpread.baseDefaultProbability <= 1, 'Probability capped at 100%');
  
  resetRFORE();
}

group('GROUP 32 — HARD RULES ENFORCEMENT');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const equity = createTestEntity({ isEquity: true });
  assert(!isReferenceEligible(equity).eligible, 'No CDS on equity');
  
  const pe = createTestEntity({ isPrivateEquity: true });
  assert(!isReferenceEligible(pe).eligible, 'No CDS on PE');
  
  const narrative = createTestEntity({ isNarrative: true });
  assert(!isReferenceEligible(narrative).eligible, 'No CDS on narrative');
  
  const entity = createTestEntity();
  const result = issueCDS(entity, 1000000, 365, 'buyer1', 'seller1', 5, false, 'CASH');
  assert(result.contract?.initialMargin > 0, 'No naked CDS without margin');
  
  const r2 = issueCDS(entity, 1000000, 365, 'buyer2', 'seller2', 5, false, 'CASH');
  const noEventSettle = settleCDS(r2.contract!.id);
  assert(!noEventSettle.success, 'No payout without event');
  
  resetRFORE();
}

group('GROUP 33 — DOUBLE EVENT PREVENTION');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const entity = createTestEntity();
  const result = issueCDS(entity, 1000000, 365, 'buyer1', 'seller1', 5, false, 'CASH');
  
  const first = triggerCreditEvent(result.contract!.id, 'DEFAULT', entity);
  assert(first.success, 'First credit event succeeds');
  
  const second = triggerCreditEvent(result.contract!.id, 'FAILURE_TO_PAY', entity);
  assert(!second.success, 'Second credit event blocked');
  assert(second.error?.includes('already'), 'Error mentions already occurred');
  
  resetRFORE();
}

group('GROUP 34 — CONTRACT RETRIEVAL');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const entity = createTestEntity();
  const result = issueCDS(entity, 1000000, 365, 'buyer1', 'seller1', 5, false, 'CASH');
  
  const retrieved = getContractById(result.contract!.id);
  assert(retrieved !== undefined, 'Contract retrieved');
  assert(retrieved?.id === result.contract!.id, 'ID matches');
  assert(retrieved?.notional === result.contract!.notional, 'Notional matches');
  
  const unknown = getContractById('fake_id');
  assert(unknown === undefined, 'Unknown contract returns undefined');
  
  resetRFORE();
}

group('GROUP 35 — MULTIPLE CONTRACTS ON SAME REFERENCE');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const entity = createTestEntity({ id: 'multi_ref_entity' });
  
  const r1 = issueCDS(entity, 1000000, 365, 'b1', 's1', 5, false, 'CASH');
  const r2 = issueCDS(entity, 2000000, 180, 'b2', 's2', 5, false, 'CASH');
  const r3 = issueCDS(entity, 500000, 730, 'b3', 's3', 5, false, 'CASH');
  
  assert(r1.success && r2.success && r3.success, 'All contracts issued');
  
  const contracts = getActiveContracts();
  const refContracts = contracts.filter(c => c.referenceEntityId === 'multi_ref_entity');
  assert(refContracts.length === 3, '3 contracts on same reference');
  
  const avgCost = getCDSCreditCost('multi_ref_entity');
  assert(avgCost > 0, 'Average cost is positive');
  
  resetRFORE();
}

console.log('\n' + '═'.repeat(40));
console.log(`PASSED: ${passed}/${passed + failed}`);
console.log(`FAILED: ${failed}/${passed + failed}`);
console.log('═'.repeat(40));

if (failed === 0) {
  console.log('\n✅ ALL TESTS PASSED — CDS ENGINE LOCKED');
  console.log('"Credit risk is now transferable."');
} else {
  console.log('\n❌ SOME TESTS FAILED');
  process.exit(1);
}
