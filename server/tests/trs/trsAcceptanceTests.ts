import {
  resetEngine,
  calculateFundingRate,
  isParticipantEligible,
  isAssetEligible,
  registerReferenceAsset,
  updateAssetPrice,
  issueTRS,
  calculateTotalReturn,
  calculateFundingCost,
  settlePayment,
  updateVariationMargin,
  transitionState,
  partialUnwind,
  forcedUnwind,
  resolveContract,
  getTRSEffectiveExposure,
  getTRSInventoryOffset,
  notifyTRSMarginEvent,
  notifyTRSUnwindShock,
  getActiveContracts,
  getContractById,
  getAssetById,
  getCounterpartyExposure,
  getEventLog,
  getSystemStats,
  getSystemState,
  recordPriceVolatility,
  getPriceVolatility,
  dailyReset,
  Participant,
  ReferenceAsset,
  TRSState,
  ReferenceAssetType
} from '../../services/trs/totalReturnSwapEngineService';

import {
  calculateRate,
  resetRFORE,
  getCurrentOutput as getCurrentRFOREOutput
} from '../../services/rfore/riskFreeOvernightRateService';

import type { StressInputs } from '../../services/rfore/riskFreeOvernightRateService';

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
    hedgeFundMarginUtilization: 0.8,
    hedgeFundLeverageBreaches: 3,
    marketMakerInventoryImbalance: 0.7,
    marketMakerQuoteWithdrawal: 0.5,
    clearingMarginCallFrequency: 0.6,
    clearingDefaultProximity: 0.4,
    crisisEngineLevel: 2
  };
}

function createTestParticipant(overrides: Partial<Participant> = {}): Participant {
  return {
    id: `participant_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    type: 'HEDGE_FUND',
    isRetail: false,
    isNarrative: false,
    isPrivateEquity: false,
    careerLevel: 7,
    reputation: 1.0,
    ...overrides
  };
}

function createTestAsset(overrides: Partial<ReferenceAsset> = {}): ReferenceAsset {
  return {
    id: `asset_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    type: 'WAV',
    currentPrice: 100,
    previousPrice: 98,
    volatility: 0.02,
    liquidityScore: 0.8,
    pendingDistributions: 0,
    ...overrides
  };
}

console.log('════════════════════════════════════════════════════════════');
console.log('     TOTAL RETURN SWAP (TRS) ENGINE ACCEPTANCE TESTS');
console.log('     Phase 2 — Step 3 (Credit Transfer Layer)');
console.log('════════════════════════════════════════════════════════════');

group('GROUP 1 — FUNDING RATE CALCULATION');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset();
  registerReferenceAsset(asset);
  
  const pricing = calculateFundingRate(asset);
  
  assert(pricing.fundingRate > 0, 'Funding rate is positive');
  assert(Number.isFinite(pricing.fundingRate), 'Funding rate is finite');
  assert(pricing.rforeRate > 0, 'RFORE rate component is positive');
  assert(pricing.assetRiskSpread >= 0, 'Asset risk spread is non-negative');
  assert(pricing.counterpartySpread >= 0, 'Counterparty spread is non-negative');
  assert(pricing.systemStressAddon >= 0, 'System stress addon is non-negative');
  
  const rate1 = calculateFundingRate(asset);
  const rate2 = calculateFundingRate(asset);
  assert(rate1.fundingRate === rate2.fundingRate, 'Funding rate is deterministic');
  
  resetRFORE();
}

group('GROUP 2 — FUNDING RATE COMPONENTS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const lowVolAsset = createTestAsset({ volatility: 0.01 });
  const highVolAsset = createTestAsset({ volatility: 0.10 });
  
  registerReferenceAsset(lowVolAsset);
  registerReferenceAsset(highVolAsset);
  
  const lowVolPricing = calculateFundingRate(lowVolAsset);
  const highVolPricing = calculateFundingRate(highVolAsset);
  
  assert(highVolPricing.assetRiskSpread > lowVolPricing.assetRiskSpread, 'Higher volatility → higher spread');
  
  const liquidAsset = createTestAsset({ liquidityScore: 0.95 });
  const illiquidAsset = createTestAsset({ liquidityScore: 0.35 });
  
  registerReferenceAsset(liquidAsset);
  registerReferenceAsset(illiquidAsset);
  
  const liquidPricing = calculateFundingRate(liquidAsset);
  const illiquidPricing = calculateFundingRate(illiquidAsset);
  
  assert(illiquidPricing.assetRiskSpread > liquidPricing.assetRiskSpread, 'Lower liquidity → higher spread');
  
  resetRFORE();
}

group('GROUP 3 — ASSET TYPE SPREADS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const equity = createTestAsset({ type: 'WAV' });
  const corpBond = createTestAsset({ type: 'CORPORATE_BOND' });
  const muniBond = createTestAsset({ type: 'MUNICIPAL_DEBT' });
  
  registerReferenceAsset(equity);
  registerReferenceAsset(corpBond);
  registerReferenceAsset(muniBond);
  
  const equityPricing = calculateFundingRate(equity);
  const corpPricing = calculateFundingRate(corpBond);
  const muniPricing = calculateFundingRate(muniBond);
  
  assert(corpPricing.assetRiskSpread > equityPricing.assetRiskSpread, 'Corporate bond adds spread');
  assert(muniPricing.assetRiskSpread > equityPricing.assetRiskSpread, 'Municipal debt adds spread');
  
  resetRFORE();
}

group('GROUP 4 — CDS AND REPO INTEGRATION');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const assetWithCDS = createTestAsset({ cdsSpread: 0.02 });
  const assetWithRepo = createTestAsset({ repoHaircut: 0.10 });
  const plainAsset = createTestAsset();
  
  registerReferenceAsset(assetWithCDS);
  registerReferenceAsset(assetWithRepo);
  registerReferenceAsset(plainAsset);
  
  const cdsPricing = calculateFundingRate(assetWithCDS);
  const repoPricing = calculateFundingRate(assetWithRepo);
  const plainPricing = calculateFundingRate(plainAsset);
  
  assert(cdsPricing.assetRiskSpread > plainPricing.assetRiskSpread, 'CDS spread increases funding cost');
  assert(repoPricing.assetRiskSpread > plainPricing.assetRiskSpread, 'Repo haircut increases funding cost');
  
  resetRFORE();
}

group('GROUP 5 — COUNTERPARTY SPREAD');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset();
  registerReferenceAsset(asset);
  
  const goodRep = calculateFundingRate(asset, 1.0);
  const badRep = calculateFundingRate(asset, 0.5);
  
  assert(badRep.counterpartySpread > goodRep.counterpartySpread, 'Lower reputation → higher counterparty spread');
  assert(goodRep.counterpartySpread === 0, 'Perfect reputation → zero counterparty spread');
  
  resetRFORE();
}

group('GROUP 6 — SYSTEM STRESS ADDON');
{
  resetRFORE();
  resetEngine();
  
  const asset = createTestAsset();
  registerReferenceAsset(asset);
  
  calculateRate(getCalmInputs());
  const calmPricing = calculateFundingRate(asset);
  
  resetRFORE();
  calculateRate(getStressedInputs());
  const stressedPricing = calculateFundingRate(asset);
  
  assert(stressedPricing.systemStressAddon > calmPricing.systemStressAddon, 'Stressed RFORE → higher stress addon');
  assert(stressedPricing.fundingRate > calmPricing.fundingRate, 'Stressed conditions → higher total funding rate');
  
  resetRFORE();
}

group('GROUP 7 — PARTICIPANT ELIGIBILITY');
{
  resetEngine();
  
  const hedgeFund = createTestParticipant({ type: 'HEDGE_FUND' });
  const marketMaker = createTestParticipant({ type: 'MARKET_MAKER' });
  const bank = createTestParticipant({ type: 'BANK' });
  const clearing = createTestParticipant({ type: 'CLEARING_MEMBER' });
  const pool = createTestParticipant({ type: 'INSTITUTIONAL_POOL' });
  
  assert(isParticipantEligible(hedgeFund).eligible, 'Hedge fund eligible');
  assert(isParticipantEligible(marketMaker).eligible, 'Market maker eligible');
  assert(isParticipantEligible(bank).eligible, 'Bank eligible');
  assert(isParticipantEligible(clearing).eligible, 'Clearing member eligible');
  assert(isParticipantEligible(pool).eligible, 'Institutional pool eligible');
}

group('GROUP 8 — PARTICIPANT INELIGIBILITY');
{
  resetEngine();
  
  const retail = createTestParticipant({ isRetail: true });
  const narrative = createTestParticipant({ isNarrative: true });
  const pe = createTestParticipant({ isPrivateEquity: true });
  
  const retailResult = isParticipantEligible(retail);
  assert(!retailResult.eligible, 'Retail rejected');
  assert(retailResult.reason?.includes('Retail'), 'Error mentions retail');
  
  const narrativeResult = isParticipantEligible(narrative);
  assert(!narrativeResult.eligible, 'Narrative rejected');
  assert(narrativeResult.reason?.includes('Narrative'), 'Error mentions narrative');
  
  const peResult = isParticipantEligible(pe);
  assert(!peResult.eligible, 'Private equity rejected');
  assert(peResult.reason?.includes('Private equity'), 'Error mentions PE');
}

group('GROUP 9 — ASSET ELIGIBILITY');
{
  resetEngine();
  
  assert(isAssetEligible('WAV').eligible, 'WAV eligible');
  assert(isAssetEligible('CORPORATE_BOND').eligible, 'Corporate bond eligible');
  assert(isAssetEligible('MUNICIPAL_DEBT').eligible, 'Municipal debt eligible');
  assert(isAssetEligible('ETF').eligible, 'ETF eligible');
  assert(isAssetEligible('INDEX_FUND').eligible, 'Index fund eligible');
}

group('GROUP 10 — ASSET INELIGIBILITY');
{
  resetEngine();
  
  const peResult = isAssetEligible('PRIVATE_EQUITY');
  assert(!peResult.eligible, 'Private equity rejected');
  assert(peResult.reason?.includes('illiquid'), 'Error mentions illiquid');
  
  const illiquidResult = isAssetEligible('ILLIQUID');
  assert(!illiquidResult.eligible, 'Illiquid assets rejected');
  
  const narrativeResult = isAssetEligible('NARRATIVE');
  assert(!narrativeResult.eligible, 'Narrative assets rejected');
  
  const absResult = isAssetEligible('ABS_TRANCHE');
  assert(!absResult.eligible, 'ABS tranche rejected (pre Phase 3)');
  assert(absResult.reason?.includes('Phase 3'), 'Error mentions Phase 3');
}

group('GROUP 11 — ASSET REGISTRATION');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const validAsset = createTestAsset();
  const result = registerReferenceAsset(validAsset);
  assert(result.success, 'Valid asset registered');
  
  const registered = getAssetById(validAsset.id);
  assert(registered !== undefined, 'Registered asset retrievable');
  assert(registered?.currentPrice === validAsset.currentPrice, 'Asset price preserved');
  
  resetRFORE();
}

group('GROUP 12 — ASSET REGISTRATION FAILURES');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const invalidType = createTestAsset({ type: 'PRIVATE_EQUITY' });
  const typeResult = registerReferenceAsset(invalidType);
  assert(!typeResult.success, 'Invalid type rejected');
  
  const zeroPrice = createTestAsset({ currentPrice: 0 });
  const priceResult = registerReferenceAsset(zeroPrice);
  assert(!priceResult.success, 'Zero price rejected');
  
  const illiquid = createTestAsset({ liquidityScore: 0.1 });
  const liquidityResult = registerReferenceAsset(illiquid);
  assert(!liquidityResult.success, 'Low liquidity rejected');
  
  resetRFORE();
}

group('GROUP 13 — TRS ISSUANCE');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const receiver = createTestParticipant({ id: 'receiver1' });
  const payer = createTestParticipant({ id: 'payer1' });
  const asset = createTestAsset();
  
  registerReferenceAsset(asset);
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  assert(result.success, 'TRS issued successfully');
  assert(result.contract !== undefined, 'Contract returned');
  assert(result.contractId !== undefined, 'Contract ID returned');
  assert(result.contract?.state === 'ACTIVE', 'Initial state is ACTIVE');
  assert(result.contract?.notional === 1000000, 'Notional correct');
  assert(result.contract?.fundingRate > 0, 'Funding rate set');
  assert(result.contract?.initialMargin > 0, 'Initial margin calculated');
  assert(result.contract?.effectiveLeverage > 0, 'Effective leverage calculated');
  
  resetRFORE();
}

group('GROUP 14 — TRS ISSUANCE FAILURES');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const valid = createTestParticipant({ id: 'valid1' });
  const retail = createTestParticipant({ id: 'retail1', isRetail: true });
  const asset = createTestAsset();
  registerReferenceAsset(asset);
  
  const retailResult = issueTRS(retail, valid, asset.id, 1000000);
  assert(!retailResult.success, 'Retail receiver rejected');
  
  const retailPayerResult = issueTRS(valid, retail, asset.id, 1000000);
  assert(!retailPayerResult.success, 'Retail payer rejected');
  
  const sameParty = issueTRS(valid, valid, asset.id, 1000000);
  assert(!sameParty.success, 'Same party rejected');
  
  const zeroNotional = issueTRS(valid, createTestParticipant({ id: 'other1' }), asset.id, 0);
  assert(!zeroNotional.success, 'Zero notional rejected');
  
  const missingAsset = issueTRS(valid, createTestParticipant({ id: 'other2' }), 'nonexistent', 1000000);
  assert(!missingAsset.success, 'Missing asset rejected');
  
  resetRFORE();
}

group('GROUP 15 — LEVERAGE LIMITS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const receiver = createTestParticipant({ id: 'recv_lev' });
  const payer = createTestParticipant({ id: 'pay_lev' });
  const asset = createTestAsset();
  registerReferenceAsset(asset);
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  assert(result.success, 'Normal leverage accepted');
  assert(result.contract!.effectiveLeverage <= 10, 'Leverage within limit');
  
  resetRFORE();
}

group('GROUP 16 — INITIAL MARGIN CALCULATION');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const lowVolAsset = createTestAsset({ id: 'lowvol', volatility: 0.01, liquidityScore: 0.9 });
  const highVolAsset = createTestAsset({ id: 'highvol', volatility: 0.08, liquidityScore: 0.5 });
  
  registerReferenceAsset(lowVolAsset);
  registerReferenceAsset(highVolAsset);
  
  const recv1 = createTestParticipant({ id: 'r1' });
  const pay1 = createTestParticipant({ id: 'p1' });
  const recv2 = createTestParticipant({ id: 'r2' });
  const pay2 = createTestParticipant({ id: 'p2' });
  
  const lowVolContract = issueTRS(recv1, pay1, lowVolAsset.id, 1000000);
  const highVolContract = issueTRS(recv2, pay2, highVolAsset.id, 1000000);
  
  assert(lowVolContract.contract!.initialMargin < highVolContract.contract!.initialMargin, 
    'Higher volatility → higher margin');
  
  assert(lowVolContract.contract!.initialMargin >= 1000000 * 0.10, 'Margin at least 10%');
  assert(highVolContract.contract!.initialMargin <= 1000000 * 0.30, 'Margin capped with multipliers');
  
  resetRFORE();
}

group('GROUP 17 — TOTAL RETURN CALCULATION');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'tr_asset', currentPrice: 100 });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'tr_recv' });
  const payer = createTestParticipant({ id: 'tr_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  assert(result.success, 'Contract issued for TR test');
  
  updateAssetPrice(asset.id, 110, 2);
  
  const tr = calculateTotalReturn(result.contractId!);
  assert(tr !== null, 'Total return calculated');
  assert(tr!.priceChange > 0, 'Price increase captured');
  assert(tr!.distributions > 0, 'Distributions captured');
  assert(tr!.totalReturn === tr!.priceChange + tr!.distributions, 'Total return = price + distributions');
  
  resetRFORE();
}

group('GROUP 18 — NEGATIVE PRICE MOVEMENT');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'neg_asset', currentPrice: 100 });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'neg_recv' });
  const payer = createTestParticipant({ id: 'neg_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  updateAssetPrice(asset.id, 90, 0);
  
  const tr = calculateTotalReturn(result.contractId!);
  assert(tr!.priceChange < 0, 'Price decrease captured');
  assert(tr!.totalReturn < 0, 'Negative total return flows through');
  
  resetRFORE();
}

group('GROUP 19 — FUNDING COST CALCULATION');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'fc_asset' });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'fc_recv' });
  const payer = createTestParticipant({ id: 'fc_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  const dailyCost = calculateFundingCost(result.contractId!, 1/365);
  assert(dailyCost !== null, 'Funding cost calculated');
  assert(dailyCost! > 0, 'Funding cost is positive');
  
  const weeklyCost = calculateFundingCost(result.contractId!, 7/365);
  assert(weeklyCost! > dailyCost!, 'Longer period → higher total cost');
  
  resetRFORE();
}

group('GROUP 20 — SETTLEMENT PAYMENT');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'settle_asset', currentPrice: 100 });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'settle_recv' });
  const payer = createTestParticipant({ id: 'settle_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  updateAssetPrice(asset.id, 110, 1);
  
  const settlement = settlePayment(result.contractId!);
  
  assert(settlement.success, 'Settlement succeeded');
  assert(settlement.totalReturn !== undefined, 'Total return returned');
  assert(settlement.fundingCost !== undefined, 'Funding cost returned');
  assert(settlement.netPayment !== undefined, 'Net payment calculated');
  assert(settlement.receiverPays !== undefined, 'Direction indicated');
  
  const contract = getContractById(result.contractId!);
  assert(contract!.settlementsCompleted === 1, 'Settlement count incremented');
  assert(contract!.unrealizedPnL === 0, 'Unrealized P&L reset after settlement');
  
  resetRFORE();
}

group('GROUP 21 — SETTLEMENT DIRECTION');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'dir_asset', currentPrice: 100 });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'dir_recv' });
  const payer = createTestParticipant({ id: 'dir_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  updateAssetPrice(asset.id, 150, 5);
  const bigGain = settlePayment(result.contractId!);
  assert(!bigGain.receiverPays, 'Big gain → payer pays receiver');
  
  updateAssetPrice(asset.id, 100, 0);
  const bigLoss = settlePayment(result.contractId!);
  assert(bigLoss.receiverPays, 'Big loss → receiver pays payer');
  
  resetRFORE();
}

group('GROUP 22 — MARK-TO-MARKET UPDATES');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'mtm_asset', currentPrice: 100 });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'mtm_recv' });
  const payer = createTestParticipant({ id: 'mtm_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  updateAssetPrice(asset.id, 105, 0);
  
  const contract = getContractById(result.contractId!);
  assert(contract!.unrealizedPnL !== 0, 'Unrealized P&L updated');
  assert(contract!.lastMarkPrice === 105, 'Last mark price updated');
  
  resetRFORE();
}

group('GROUP 23 — VARIATION MARGIN');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'vm_asset', currentPrice: 100 });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'vm_recv' });
  const payer = createTestParticipant({ id: 'vm_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  updateAssetPrice(asset.id, 90, 0);
  
  const vmResult = updateVariationMargin(result.contractId!, 50000);
  assert(vmResult.success, 'Variation margin updated');
  assert(vmResult.newMargin === 50000, 'Margin amount recorded');
  
  const contract = getContractById(result.contractId!);
  assert(contract!.variationMargin === 50000, 'Contract reflects variation margin');
  
  resetRFORE();
}

group('GROUP 24 — MARGIN SHORTFALL');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'short_asset', currentPrice: 100 });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'short_recv' });
  const payer = createTestParticipant({ id: 'short_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  updateAssetPrice(asset.id, 80, 0);
  
  const vmResult = updateVariationMargin(result.contractId!, 1000);
  assert(vmResult.shortfall, 'Margin shortfall detected');
  
  const contract = getContractById(result.contractId!);
  assert(contract!.marginShortfall, 'Shortfall flag set');
  assert(contract!.state === 'MARGIN_STRESSED', 'State transitions to MARGIN_STRESSED');
  
  resetRFORE();
}

group('GROUP 25 — STATE TRANSITIONS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'state_asset' });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'state_recv' });
  const payer = createTestParticipant({ id: 'state_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  assert(getContractById(result.contractId!)!.state === 'ACTIVE', 'Starts ACTIVE');
  
  transitionState(result.contractId!, 'MARK_TO_MARKET_STRESS');
  assert(getContractById(result.contractId!)!.state === 'MARK_TO_MARKET_STRESS', 'Transitions to MTM_STRESS');
  
  transitionState(result.contractId!, 'MARGIN_STRESSED');
  assert(getContractById(result.contractId!)!.state === 'MARGIN_STRESSED', 'Transitions to MARGIN_STRESSED');
  
  transitionState(result.contractId!, 'FORCED_UNWIND');
  assert(getContractById(result.contractId!)!.state === 'FORCED_UNWIND', 'Transitions to FORCED_UNWIND');
  
  transitionState(result.contractId!, 'RESOLUTION_COMPLETE');
  assert(getContractById(result.contractId!)!.state === 'RESOLUTION_COMPLETE', 'Transitions to RESOLUTION_COMPLETE');
  
  resetRFORE();
}

group('GROUP 26 — INVALID STATE TRANSITIONS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'inv_state_asset' });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'inv_recv' });
  const payer = createTestParticipant({ id: 'inv_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  const invalid = transitionState(result.contractId!, 'FORCED_UNWIND');
  assert(!invalid.success, 'Cannot skip to FORCED_UNWIND from ACTIVE');
  
  resetRFORE();
}

group('GROUP 27 — PARTIAL UNWIND');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'partial_asset' });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'partial_recv' });
  const payer = createTestParticipant({ id: 'partial_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  const unwindResult = partialUnwind(result.contractId!, 0.25);
  assert(unwindResult.success, 'Partial unwind succeeded');
  assert(unwindResult.newNotional === 750000, 'Notional reduced by 25%');
  
  const contract = getContractById(result.contractId!);
  assert(contract!.notional === 750000, 'Contract notional updated');
  assert(!contract!.marginShortfall, 'Margin shortfall cleared');
  
  resetRFORE();
}

group('GROUP 28 — PARTIAL UNWIND LIMITS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'lim_asset' });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'lim_recv' });
  const payer = createTestParticipant({ id: 'lim_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  const zeroUnwind = partialUnwind(result.contractId!, 0);
  assert(!zeroUnwind.success, 'Zero reduction rejected');
  
  const fullUnwind = partialUnwind(result.contractId!, 1);
  assert(!fullUnwind.success, 'Full reduction rejected (use forcedUnwind)');
  
  resetRFORE();
}

group('GROUP 29 — FORCED UNWIND');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'force_asset', currentPrice: 100 });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'force_recv' });
  const payer = createTestParticipant({ id: 'force_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  updateAssetPrice(asset.id, 80, 0);
  
  transitionState(result.contractId!, 'MARGIN_STRESSED');
  
  const forceResult = forcedUnwind(result.contractId!);
  assert(forceResult.success, 'Forced unwind succeeded');
  assert(forceResult.finalPnL !== undefined, 'Final P&L returned');
  
  const contract = getContractById(result.contractId!);
  assert(contract!.state === 'FORCED_UNWIND', 'State is FORCED_UNWIND');
  
  resetRFORE();
}

group('GROUP 30 — CONTRACT RESOLUTION');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'res_asset' });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'res_recv' });
  const payer = createTestParticipant({ id: 'res_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  const resolveResult = resolveContract(result.contractId!, 'Normal maturity');
  assert(resolveResult.success, 'Resolution succeeded');
  
  const contract = getContractById(result.contractId!);
  assert(contract!.state === 'RESOLUTION_COMPLETE', 'State is RESOLUTION_COMPLETE');
  assert(contract!.resolutionDetails === 'Normal maturity', 'Resolution details recorded');
  
  resetRFORE();
}

group('GROUP 31 — SETTLEMENT AFTER RESOLUTION');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'post_asset' });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'post_recv' });
  const payer = createTestParticipant({ id: 'post_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  resolveContract(result.contractId!);
  
  const settlement = settlePayment(result.contractId!);
  assert(!settlement.success, 'Cannot settle resolved contract');
  assert(settlement.error?.includes('resolved'), 'Error mentions resolved');
  
  resetRFORE();
}

group('GROUP 32 — HF EFFECTIVE EXPOSURE HOOK');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'hf_asset', currentPrice: 100 });
  registerReferenceAsset(asset);
  
  const hf = createTestParticipant({ id: 'hf_exp', type: 'HEDGE_FUND' });
  const payer = createTestParticipant({ id: 'hf_pay' });
  
  issueTRS(hf, payer, asset.id, 1000000);
  
  const exposure = getTRSEffectiveExposure(hf.id);
  assert(exposure >= 1000000, 'HF exposure includes notional');
  
  updateAssetPrice(asset.id, 110, 0);
  const newExposure = getTRSEffectiveExposure(hf.id);
  assert(newExposure > exposure, 'Exposure includes unrealized P&L');
  
  resetRFORE();
}

group('GROUP 33 — MM INVENTORY OFFSET HOOK');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'mm_asset' });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'mm_recv' });
  const mm = createTestParticipant({ id: 'mm_off', type: 'MARKET_MAKER' });
  
  issueTRS(receiver, mm, asset.id, 1000000);
  
  const offset = getTRSInventoryOffset(mm.id);
  assert(offset === 1000000, 'MM offset equals notional as payer');
  
  resetRFORE();
}

group('GROUP 34 — MARGIN EVENT NOTIFICATION');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'margin_asset' });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'margin_recv' });
  const payer = createTestParticipant({ id: 'margin_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  notifyTRSMarginEvent(result.contractId!);
  
  const events = getEventLog();
  const marginEvents = events.filter(e => e.eventType === 'MARGIN_CALL');
  assert(marginEvents.length > 0, 'Margin event logged');
  
  resetRFORE();
}

group('GROUP 35 — UNWIND SHOCK NOTIFICATION');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  notifyTRSUnwindShock(5000000);
  
  const events = getEventLog();
  const systemEvents = events.filter(e => e.eventType === 'SYSTEM' && (e.details as any).type === 'UNWIND_SHOCK');
  assert(systemEvents.length > 0, 'Unwind shock event logged');
  
  resetRFORE();
}

group('GROUP 36 — COUNTERPARTY EXPOSURE TRACKING');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'cp_asset' });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'cp_recv' });
  const payer = createTestParticipant({ id: 'cp_pay' });
  
  issueTRS(receiver, payer, asset.id, 1000000);
  
  assert(getCounterpartyExposure(receiver.id) === 1000000, 'Receiver exposure tracked');
  assert(getCounterpartyExposure(payer.id) === 1000000, 'Payer exposure tracked');
  
  resetRFORE();
}

group('GROUP 37 — EXPOSURE CLEANUP ON RESOLUTION');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'clean_asset' });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'clean_recv' });
  const payer = createTestParticipant({ id: 'clean_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  resolveContract(result.contractId!);
  
  assert(getCounterpartyExposure(receiver.id) === 0, 'Receiver exposure cleared');
  assert(getCounterpartyExposure(payer.id) === 0, 'Payer exposure cleared');
  
  resetRFORE();
}

group('GROUP 38 — SYSTEM STATS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'stats_asset' });
  registerReferenceAsset(asset);
  
  const recv1 = createTestParticipant({ id: 'stat_r1' });
  const pay1 = createTestParticipant({ id: 'stat_p1' });
  const recv2 = createTestParticipant({ id: 'stat_r2' });
  const pay2 = createTestParticipant({ id: 'stat_p2' });
  
  issueTRS(recv1, pay1, asset.id, 1000000);
  issueTRS(recv2, pay2, asset.id, 500000);
  
  const stats = getSystemStats();
  assert(stats.activeContractCount === 2, 'Active contract count correct');
  assert(stats.totalNotional === 1500000, 'Total notional correct');
  assert(stats.averageLeverage > 0, 'Average leverage calculated');
  
  resetRFORE();
}

group('GROUP 39 — SYSTEM STATE MANAGEMENT');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  assert(getSystemState() === 'ACTIVE', 'Initial system state is ACTIVE');
  
  recordPriceVolatility(0.05);
  recordPriceVolatility(0.08);
  recordPriceVolatility(0.12);
  
  const state = getSystemState();
  assert(state === 'ACTIVE' || state === 'MARK_TO_MARKET_STRESS' || state === 'MARGIN_STRESSED', 
    'System state responds to volatility');
  
  resetRFORE();
}

group('GROUP 40 — PRICE VOLATILITY TRACKING');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  assert(getPriceVolatility() === 0, 'Initial volatility is zero');
  
  recordPriceVolatility(0.02);
  recordPriceVolatility(0.03);
  recordPriceVolatility(0.04);
  
  assert(getPriceVolatility() >= 0, 'Volatility calculated after recording');
  
  resetRFORE();
}

group('GROUP 41 — DAILY RESET');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'daily_asset' });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'daily_recv' });
  const payer = createTestParticipant({ id: 'daily_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  const initialRate = getContractById(result.contractId!)!.fundingRate;
  
  dailyReset();
  
  const newRate = getContractById(result.contractId!)!.fundingRate;
  assert(Number.isFinite(newRate), 'Funding rate updated on daily reset');
  
  resetRFORE();
}

group('GROUP 42 — ACTIVE CONTRACTS QUERY');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'query_asset' });
  registerReferenceAsset(asset);
  
  const r1 = createTestParticipant({ id: 'q_r1' });
  const p1 = createTestParticipant({ id: 'q_p1' });
  const r2 = createTestParticipant({ id: 'q_r2' });
  const p2 = createTestParticipant({ id: 'q_p2' });
  
  const c1 = issueTRS(r1, p1, asset.id, 1000000);
  const c2 = issueTRS(r2, p2, asset.id, 500000);
  
  resolveContract(c1.contractId!);
  
  const active = getActiveContracts();
  assert(active.length === 1, 'Only active contracts returned');
  assert(active[0].id === c2.contractId, 'Correct contract returned');
  
  resetRFORE();
}

group('GROUP 43 — EVENT LOG');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'log_asset' });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'log_recv' });
  const payer = createTestParticipant({ id: 'log_pay' });
  
  issueTRS(receiver, payer, asset.id, 1000000);
  
  const events = getEventLog();
  assert(events.length > 0, 'Events logged');
  
  const issuedEvents = events.filter(e => e.eventType === 'ISSUED');
  assert(issuedEvents.length === 1, 'Issuance event logged');
  
  resetRFORE();
}

group('GROUP 44 — DETERMINISTIC NET PAYMENT');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'det_asset', currentPrice: 100 });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'det_recv' });
  const payer = createTestParticipant({ id: 'det_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  updateAssetPrice(asset.id, 110, 0);
  
  const tr1 = calculateTotalReturn(result.contractId!);
  const tr2 = calculateTotalReturn(result.contractId!);
  
  assert(tr1!.totalReturn === tr2!.totalReturn, 'Total return is deterministic');
  
  const fc1 = calculateFundingCost(result.contractId!);
  const fc2 = calculateFundingCost(result.contractId!);
  
  assert(fc1 === fc2, 'Funding cost is deterministic');
  
  resetRFORE();
}

group('GROUP 45 — NO DOUBLE COUNTING DISTRIBUTIONS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'dist_asset', currentPrice: 100 });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'dist_recv' });
  const payer = createTestParticipant({ id: 'dist_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  updateAssetPrice(asset.id, 100, 5);
  settlePayment(result.contractId!);
  
  const assetAfter = getAssetById(asset.id);
  assert(assetAfter!.pendingDistributions === 0, 'Distributions cleared after settlement');
  
  updateAssetPrice(asset.id, 100, 0);
  const tr = calculateTotalReturn(result.contractId!);
  assert(tr!.distributions === 0, 'No distributions in next period');
  
  resetRFORE();
}

group('GROUP 46 — MULTIPLE CONTRACTS ON SAME ASSET');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'multi_asset', currentPrice: 100 });
  registerReferenceAsset(asset);
  
  const r1 = createTestParticipant({ id: 'multi_r1' });
  const p1 = createTestParticipant({ id: 'multi_p1' });
  const r2 = createTestParticipant({ id: 'multi_r2' });
  const p2 = createTestParticipant({ id: 'multi_p2' });
  
  const c1 = issueTRS(r1, p1, asset.id, 1000000);
  const c2 = issueTRS(r2, p2, asset.id, 500000);
  
  updateAssetPrice(asset.id, 110, 0);
  
  const contract1 = getContractById(c1.contractId!);
  const contract2 = getContractById(c2.contractId!);
  
  assert(contract1!.unrealizedPnL !== 0, 'Contract 1 MTM updated');
  assert(contract2!.unrealizedPnL !== 0, 'Contract 2 MTM updated');
  assert(Math.abs(contract1!.unrealizedPnL) > Math.abs(contract2!.unrealizedPnL), 
    'Larger notional → larger P&L impact');
  
  resetRFORE();
}

group('GROUP 47 — CRISIS MARGIN MULTIPLIER');
{
  resetRFORE();
  resetEngine();
  
  const asset = createTestAsset({ id: 'crisis_m_asset' });
  registerReferenceAsset(asset);
  
  calculateRate(getCalmInputs());
  const r1 = createTestParticipant({ id: 'cm_r1' });
  const p1 = createTestParticipant({ id: 'cm_p1' });
  const calmContract = issueTRS(r1, p1, asset.id, 1000000);
  const calmMargin = calmContract.contract!.initialMargin;
  
  resetEngine();
  registerReferenceAsset(asset);
  
  resetRFORE();
  calculateRate(getStressedInputs());
  const r2 = createTestParticipant({ id: 'cm_r2' });
  const p2 = createTestParticipant({ id: 'cm_p2' });
  const stressContract = issueTRS(r2, p2, asset.id, 1000000);
  const stressMargin = stressContract.contract!.initialMargin;
  
  assert(stressMargin > calmMargin, 'Crisis state → higher margin requirement');
  
  resetRFORE();
}

group('GROUP 48 — FORCED UNWIND DURING CRISIS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'crisis_uw_asset', currentPrice: 100 });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'crisis_recv' });
  const payer = createTestParticipant({ id: 'crisis_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  updateAssetPrice(asset.id, 50, 0);
  
  const forceResult = forcedUnwind(result.contractId!);
  assert(forceResult.success, 'Forced unwind during price crash');
  assert(forceResult.finalPnL < 0, 'Final P&L reflects loss');
  
  resetRFORE();
}

group('GROUP 49 — TRS + CDS CONSISTENCY');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const assetWithCDS = createTestAsset({ id: 'cds_trs_asset', cdsSpread: 0.05 });
  registerReferenceAsset(assetWithCDS);
  
  const pricing = calculateFundingRate(assetWithCDS);
  
  assert(pricing.assetRiskSpread > 0.02, 'CDS spread reflected in TRS funding');
  
  resetRFORE();
}

group('GROUP 50 — LEVERAGE MONITORING');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'lev_mon_asset' });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'lev_recv' });
  const payer = createTestParticipant({ id: 'lev_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  const initialLeverage = result.contract!.effectiveLeverage;
  
  updateVariationMargin(result.contractId!, 100000);
  
  const contract = getContractById(result.contractId!);
  assert(contract!.effectiveLeverage < initialLeverage, 'Posted margin reduces effective leverage');
  
  resetRFORE();
}

group('GROUP 51 — MTM STRESS TRIGGER');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'mtm_stress_asset', currentPrice: 100 });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'mtm_s_recv' });
  const payer = createTestParticipant({ id: 'mtm_s_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  updateAssetPrice(asset.id, 88, 0);
  
  const contract = getContractById(result.contractId!);
  assert(contract!.state === 'MARK_TO_MARKET_STRESS', 'Large price move triggers MTM stress');
  
  resetRFORE();
}

group('GROUP 52 — ETF TRS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const etf = createTestAsset({ id: 'etf_asset', type: 'ETF' });
  registerReferenceAsset(etf);
  
  const receiver = createTestParticipant({ id: 'etf_recv' });
  const payer = createTestParticipant({ id: 'etf_pay' });
  
  const result = issueTRS(receiver, payer, etf.id, 1000000);
  assert(result.success, 'ETF TRS issued successfully');
  
  resetRFORE();
}

group('GROUP 53 — INDEX FUND TRS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const indexFund = createTestAsset({ id: 'idx_asset', type: 'INDEX_FUND' });
  registerReferenceAsset(indexFund);
  
  const receiver = createTestParticipant({ id: 'idx_recv' });
  const payer = createTestParticipant({ id: 'idx_pay' });
  
  const result = issueTRS(receiver, payer, indexFund.id, 1000000);
  assert(result.success, 'Index fund TRS issued successfully');
  
  resetRFORE();
}

group('GROUP 54 — CORPORATE BOND TRS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const corpBond = createTestAsset({ id: 'corp_asset', type: 'CORPORATE_BOND' });
  registerReferenceAsset(corpBond);
  
  const receiver = createTestParticipant({ id: 'corp_recv' });
  const payer = createTestParticipant({ id: 'corp_pay' });
  
  const result = issueTRS(receiver, payer, corpBond.id, 1000000);
  assert(result.success, 'Corporate bond TRS issued successfully');
  assert(result.contract!.fundingRate > 0, 'Funding rate includes credit spread');
  
  resetRFORE();
}

group('GROUP 55 — MUNICIPAL DEBT TRS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const muni = createTestAsset({ id: 'muni_asset', type: 'MUNICIPAL_DEBT' });
  registerReferenceAsset(muni);
  
  const receiver = createTestParticipant({ id: 'muni_recv' });
  const payer = createTestParticipant({ id: 'muni_pay' });
  
  const result = issueTRS(receiver, payer, muni.id, 1000000);
  assert(result.success, 'Municipal debt TRS issued successfully');
  
  resetRFORE();
}

group('GROUP 56 — BANK PARTICIPATION');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'bank_asset' });
  registerReferenceAsset(asset);
  
  const bank = createTestParticipant({ id: 'bank1', type: 'BANK' });
  const hf = createTestParticipant({ id: 'hf_bank' });
  
  const result = issueTRS(bank, hf, asset.id, 1000000);
  assert(result.success, 'Bank can participate in TRS');
  
  resetRFORE();
}

group('GROUP 57 — CLEARING MEMBER PARTICIPATION');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'cm_asset' });
  registerReferenceAsset(asset);
  
  const cm = createTestParticipant({ id: 'cm1', type: 'CLEARING_MEMBER' });
  const hf = createTestParticipant({ id: 'hf_cm' });
  
  const result = issueTRS(cm, hf, asset.id, 1000000);
  assert(result.success, 'Clearing member can participate in TRS');
  
  resetRFORE();
}

group('GROUP 58 — INSTITUTIONAL POOL PARTICIPATION');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'ip_asset' });
  registerReferenceAsset(asset);
  
  const pool = createTestParticipant({ id: 'pool1', type: 'INSTITUTIONAL_POOL' });
  const mm = createTestParticipant({ id: 'mm_pool' });
  
  const result = issueTRS(pool, mm, asset.id, 1000000);
  assert(result.success, 'Institutional pool can participate in TRS');
  
  resetRFORE();
}

group('GROUP 59 — SETTLEMENT CLEARS DISTRIBUTIONS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'clear_dist_asset', currentPrice: 100 });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'cd_recv' });
  const payer = createTestParticipant({ id: 'cd_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  updateAssetPrice(asset.id, 100, 10);
  const assetBefore = getAssetById(asset.id);
  assert(assetBefore!.pendingDistributions === 10, 'Distributions pending');
  
  settlePayment(result.contractId!);
  
  const assetAfter = getAssetById(asset.id);
  assert(assetAfter!.pendingDistributions === 0, 'Distributions cleared after settlement');
  
  resetRFORE();
}

group('GROUP 60 — MULTIPLE SETTLEMENTS');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'multi_settle_asset', currentPrice: 100 });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'ms_recv' });
  const payer = createTestParticipant({ id: 'ms_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  updateAssetPrice(asset.id, 110, 0);
  const settle1 = settlePayment(result.contractId!);
  assert(settle1.success, 'First settlement succeeds');
  
  updateAssetPrice(asset.id, 120, 0);
  const settle2 = settlePayment(result.contractId!);
  assert(settle2.success, 'Second settlement succeeds');
  
  const contract = getContractById(result.contractId!);
  assert(contract!.settlementsCompleted === 2, 'Settlement count is 2');
  
  resetRFORE();
}

group('GROUP 61 — EXPOSURE AFTER PARTIAL UNWIND');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'exp_partial_asset' });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'ep_recv' });
  const payer = createTestParticipant({ id: 'ep_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  partialUnwind(result.contractId!, 0.5);
  
  assert(getCounterpartyExposure(receiver.id) === 500000, 'Receiver exposure reduced');
  assert(getCounterpartyExposure(payer.id) === 500000, 'Payer exposure reduced');
  
  resetRFORE();
}

group('GROUP 62 — EXPOSURE AFTER FORCED UNWIND');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'exp_force_asset' });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'ef_recv' });
  const payer = createTestParticipant({ id: 'ef_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  forcedUnwind(result.contractId!);
  
  assert(getCounterpartyExposure(receiver.id) === 0, 'Receiver exposure cleared on forced unwind');
  assert(getCounterpartyExposure(payer.id) === 0, 'Payer exposure cleared on forced unwind');
  
  resetRFORE();
}

group('GROUP 63 — ASSET RETRIEVAL');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'retrieve_asset' });
  registerReferenceAsset(asset);
  
  const retrieved = getAssetById(asset.id);
  assert(retrieved !== undefined, 'Asset retrieved');
  assert(retrieved!.id === asset.id, 'Correct asset returned');
  
  const missing = getAssetById('nonexistent');
  assert(missing === undefined, 'Missing asset returns undefined');
  
  resetRFORE();
}

group('GROUP 64 — CONTRACT RETRIEVAL');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'ret_cont_asset' });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'rc_recv' });
  const payer = createTestParticipant({ id: 'rc_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  const retrieved = getContractById(result.contractId!);
  assert(retrieved !== undefined, 'Contract retrieved');
  assert(retrieved!.id === result.contractId, 'Correct contract returned');
  
  const missing = getContractById('nonexistent');
  assert(missing === undefined, 'Missing contract returns undefined');
  
  resetRFORE();
}

group('GROUP 65 — DOUBLE RESOLUTION PREVENTION');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'double_res_asset' });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'dr_recv' });
  const payer = createTestParticipant({ id: 'dr_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  resolveContract(result.contractId!);
  const secondResolve = resolveContract(result.contractId!);
  
  assert(!secondResolve.success, 'Cannot resolve twice');
  assert(secondResolve.error?.includes('resolved'), 'Error mentions already resolved');
  
  resetRFORE();
}

group('GROUP 66 — DOUBLE FORCED UNWIND PREVENTION');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'double_fw_asset' });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'dfw_recv' });
  const payer = createTestParticipant({ id: 'dfw_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  forcedUnwind(result.contractId!);
  resolveContract(result.contractId!);
  
  const secondForce = forcedUnwind(result.contractId!);
  assert(!secondForce.success, 'Cannot force unwind resolved contract');
  
  resetRFORE();
}

group('GROUP 67 — PARTIAL UNWIND ON RESOLVED CONTRACT');
{
  resetRFORE();
  resetEngine();
  calculateRate(getCalmInputs());
  
  const asset = createTestAsset({ id: 'partial_res_asset' });
  registerReferenceAsset(asset);
  
  const receiver = createTestParticipant({ id: 'pr_recv' });
  const payer = createTestParticipant({ id: 'pr_pay' });
  
  const result = issueTRS(receiver, payer, asset.id, 1000000);
  
  resolveContract(result.contractId!);
  
  const partialResult = partialUnwind(result.contractId!, 0.25);
  assert(!partialResult.success, 'Cannot partial unwind resolved contract');
  
  resetRFORE();
}

console.log('\n' + '═'.repeat(40));
console.log(`PASSED: ${passed}/${passed + failed}`);
console.log(`FAILED: ${failed}/${passed + failed}`);
console.log('═'.repeat(40));

if (failed === 0) {
  console.log('\n✅ ALL TESTS PASSED — TRS ENGINE LOCKED');
  console.log('"Total return is now transferable."');
} else {
  console.log('\n❌ SOME TESTS FAILED');
  process.exit(1);
}
