import { getCurrentOutput as getRFORE } from '../rfore/riskFreeOvernightRateService';

export type TRSState = 
  | 'ACTIVE'
  | 'MARK_TO_MARKET_STRESS'
  | 'MARGIN_STRESSED'
  | 'FORCED_UNWIND'
  | 'RESOLUTION_COMPLETE';

export type ReferenceAssetType = 
  | 'WAV'
  | 'CORPORATE_BOND'
  | 'MUNICIPAL_DEBT'
  | 'ETF'
  | 'INDEX_FUND'
  | 'ABS_TRANCHE'
  | 'PRIVATE_EQUITY'
  | 'ILLIQUID'
  | 'NARRATIVE';

export type ParticipantType = 
  | 'HEDGE_FUND'
  | 'MARKET_MAKER'
  | 'BANK'
  | 'CLEARING_MEMBER'
  | 'INSTITUTIONAL_POOL';

export interface Participant {
  id: string;
  type: ParticipantType;
  isRetail: boolean;
  isNarrative: boolean;
  isPrivateEquity: boolean;
  careerLevel: number;
  reputation?: number;
}

export interface ReferenceAsset {
  id: string;
  type: ReferenceAssetType;
  currentPrice: number;
  previousPrice: number;
  volatility: number;
  liquidityScore: number;
  cdsSpread?: number;
  repoHaircut?: number;
  pendingDistributions: number;
}

export interface TRSContract {
  id: string;
  totalReturnReceiverId: string;
  totalReturnPayerId: string;
  referenceAssetId: string;
  referenceAssetType: ReferenceAssetType;
  notional: number;
  fundingRate: number;
  state: TRSState;
  createdAt: number;
  initialMargin: number;
  variationMargin: number;
  effectiveLeverage: number;
  settlementsCompleted: number;
  totalReturnPaid: number;
  totalFundingPaid: number;
  lastSettlementDate: number;
  lastMarkPrice: number;
  unrealizedPnL: number;
  marginShortfall: boolean;
  resolutionDetails?: string;
}

export interface TRSIssuanceResult {
  success: boolean;
  contract?: TRSContract;
  contractId?: string;
  error?: string;
}

export interface TRSSettlementResult {
  success: boolean;
  netPayment?: number;
  totalReturn?: number;
  fundingCost?: number;
  priceChange?: number;
  distributions?: number;
  receiverPays?: boolean;
  error?: string;
}

export interface TRSPricingResult {
  fundingRate: number;
  rforeRate: number;
  assetRiskSpread: number;
  counterpartySpread: number;
  systemStressAddon: number;
}

export interface TRSEventLog {
  id: string;
  contractId: string;
  eventType: 'ISSUED' | 'SETTLEMENT' | 'MARK_TO_MARKET' | 'MARGIN_CALL' | 'PARTIAL_UNWIND' | 'FORCED_UNWIND' | 'STATE_CHANGE' | 'SYSTEM';
  timestamp: number;
  details: Record<string, unknown>;
}

const ELIGIBLE_ASSET_TYPES: ReferenceAssetType[] = ['WAV', 'CORPORATE_BOND', 'MUNICIPAL_DEBT', 'ETF', 'INDEX_FUND'];
const ELIGIBLE_PARTICIPANT_TYPES: ParticipantType[] = ['HEDGE_FUND', 'MARKET_MAKER', 'BANK', 'CLEARING_MEMBER', 'INSTITUTIONAL_POOL'];

const INITIAL_MARGIN_BASE = 0.10;
const INITIAL_MARGIN_MAX = 0.20;
const MAX_LEVERAGE = 10;
const CRISIS_MARGIN_MULTIPLIER = 1.5;
const VOLATILITY_STRESS_THRESHOLD = 0.05;
const MTM_STRESS_THRESHOLD = 0.10;

let activeContracts: Map<string, TRSContract> = new Map();
let referenceAssets: Map<string, ReferenceAsset> = new Map();
let eventLog: TRSEventLog[] = [];
let counterpartyExposures: Map<string, number> = new Map();
let systemState: TRSState = 'ACTIVE';
let priceVolatilityHistory: number[] = [];

export function resetEngine(): void {
  activeContracts = new Map();
  referenceAssets = new Map();
  eventLog = [];
  counterpartyExposures = new Map();
  systemState = 'ACTIVE';
  priceVolatilityHistory = [];
}

export function getSystemState(): TRSState {
  return systemState;
}

function getRFOREOutput() {
  return getRFORE();
}

function logEvent(contractId: string, eventType: TRSEventLog['eventType'], details: Record<string, unknown>): void {
  eventLog.push({
    id: `trs_event_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    contractId,
    eventType,
    timestamp: Date.now(),
    details
  });
}

function updateSystemState(): void {
  const volatility = getPriceVolatility();
  const rforeOutput = getRFOREOutput();
  const rforeState = rforeOutput?.state || 'CALM';
  
  const previousState = systemState;
  
  if (rforeState === 'CRISIS' || volatility >= VOLATILITY_STRESS_THRESHOLD * 2) {
    if (systemState !== 'FORCED_UNWIND' && systemState !== 'RESOLUTION_COMPLETE') {
      systemState = 'MARGIN_STRESSED';
    }
  } else if (rforeState === 'STRESSED' || volatility >= VOLATILITY_STRESS_THRESHOLD) {
    if (systemState === 'ACTIVE') {
      systemState = 'MARK_TO_MARKET_STRESS';
    }
  } else if (rforeState === 'CALM' || rforeState === 'TIGHTENING') {
    if (systemState === 'MARK_TO_MARKET_STRESS') {
      systemState = 'ACTIVE';
    }
  }
  
  if (previousState !== systemState) {
    logEvent('SYSTEM', 'STATE_CHANGE', { from: previousState, to: systemState, volatility, rforeState });
  }
}

function getSystemMarginMultiplier(): number {
  switch (systemState) {
    case 'MARGIN_STRESSED':
      return CRISIS_MARGIN_MULTIPLIER;
    case 'MARK_TO_MARKET_STRESS':
      return 1.25;
    default:
      return 1.0;
  }
}

export function registerReferenceAsset(asset: ReferenceAsset): { success: boolean; error?: string } {
  if (!ELIGIBLE_ASSET_TYPES.includes(asset.type)) {
    return { success: false, error: `Asset type ${asset.type} not eligible for TRS` };
  }
  
  if (asset.currentPrice <= 0) {
    return { success: false, error: 'Asset price must be positive' };
  }
  
  if (asset.liquidityScore < 0.3) {
    return { success: false, error: 'Asset liquidity too low for TRS' };
  }
  
  referenceAssets.set(asset.id, { ...asset });
  return { success: true };
}

export function updateAssetPrice(assetId: string, newPrice: number, distributions: number = 0): { success: boolean; error?: string } {
  const asset = referenceAssets.get(assetId);
  if (!asset) {
    return { success: false, error: 'Asset not found' };
  }
  
  if (newPrice <= 0) {
    return { success: false, error: 'Price must be positive' };
  }
  
  const priceChange = Math.abs(newPrice - asset.currentPrice) / asset.currentPrice;
  priceVolatilityHistory.push(priceChange);
  if (priceVolatilityHistory.length > 30) {
    priceVolatilityHistory.shift();
  }
  
  asset.previousPrice = asset.currentPrice;
  asset.currentPrice = newPrice;
  asset.pendingDistributions = distributions;
  
  updateSystemState();
  updateAllContractsMTM(assetId);
  
  return { success: true };
}

function updateAllContractsMTM(assetId: string): void {
  const asset = referenceAssets.get(assetId);
  if (!asset) return;
  
  for (const [contractId, contract] of activeContracts) {
    if (contract.referenceAssetId === assetId && contract.state === 'ACTIVE') {
      const priceChange = (asset.currentPrice - contract.lastMarkPrice) / contract.lastMarkPrice;
      contract.unrealizedPnL = contract.notional * priceChange;
      contract.lastMarkPrice = asset.currentPrice;
      
      if (Math.abs(priceChange) >= MTM_STRESS_THRESHOLD) {
        transitionState(contractId, 'MARK_TO_MARKET_STRESS');
      }
      
      logEvent(contractId, 'MARK_TO_MARKET', { 
        newPrice: asset.currentPrice, 
        priceChange, 
        unrealizedPnL: contract.unrealizedPnL 
      });
    }
  }
}

export function getPriceVolatility(): number {
  if (priceVolatilityHistory.length < 2) return 0;
  
  const mean = priceVolatilityHistory.reduce((a, b) => a + b, 0) / priceVolatilityHistory.length;
  const variance = priceVolatilityHistory.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / priceVolatilityHistory.length;
  
  return Math.sqrt(variance);
}

export function calculateFundingRate(asset: ReferenceAsset, counterpartyReputation: number = 1.0): TRSPricingResult {
  const rforeOutput = getRFOREOutput();
  const rforeRate = rforeOutput?.overnightRate || 0.05;
  const rforeState = rforeOutput?.state || 'CALM';
  
  let assetRiskSpread = asset.volatility * 0.5;
  assetRiskSpread += (1 - asset.liquidityScore) * 0.02;
  if (asset.repoHaircut) assetRiskSpread += asset.repoHaircut * 0.1;
  if (asset.cdsSpread) assetRiskSpread += asset.cdsSpread * 0.5;
  
  if (asset.type === 'CORPORATE_BOND') assetRiskSpread += 0.005;
  if (asset.type === 'MUNICIPAL_DEBT') assetRiskSpread += 0.003;
  
  const counterpartySpread = Math.max(0, (1 - counterpartyReputation) * 0.02);
  
  let systemStressAddon = 0;
  if (rforeState === 'STRESSED') systemStressAddon = 0.01;
  if (rforeState === 'CRISIS') systemStressAddon = 0.03;
  if (rforeState === 'SCARRED') systemStressAddon = 0.015;
  
  const fundingRate = rforeRate + assetRiskSpread + counterpartySpread + systemStressAddon;
  
  return {
    fundingRate,
    rforeRate,
    assetRiskSpread,
    counterpartySpread,
    systemStressAddon
  };
}

export function isParticipantEligible(participant: Participant): { eligible: boolean; reason?: string } {
  if (participant.isRetail) {
    return { eligible: false, reason: 'Retail actors not allowed in TRS market' };
  }
  
  if (participant.isNarrative) {
    return { eligible: false, reason: 'Narrative/thematic entities cannot participate in TRS' };
  }
  
  if (participant.isPrivateEquity) {
    return { eligible: false, reason: 'Private equity positions cannot directly participate in TRS' };
  }
  
  if (!ELIGIBLE_PARTICIPANT_TYPES.includes(participant.type)) {
    return { eligible: false, reason: `Participant type ${participant.type} not eligible for TRS` };
  }
  
  return { eligible: true };
}

export function isAssetEligible(assetType: ReferenceAssetType): { eligible: boolean; reason?: string } {
  if (!ELIGIBLE_ASSET_TYPES.includes(assetType)) {
    if (assetType === 'PRIVATE_EQUITY') {
      return { eligible: false, reason: 'Private equity not eligible for TRS - illiquid' };
    }
    if (assetType === 'ILLIQUID') {
      return { eligible: false, reason: 'Illiquid assets cannot be referenced in TRS' };
    }
    if (assetType === 'NARRATIVE') {
      return { eligible: false, reason: 'Narrative/thematic assets not eligible for TRS' };
    }
    if (assetType === 'ABS_TRANCHE') {
      return { eligible: false, reason: 'ABS tranches available post Phase 3' };
    }
    return { eligible: false, reason: `Asset type ${assetType} not eligible for TRS` };
  }
  
  return { eligible: true };
}

function calculateInitialMargin(notional: number, asset: ReferenceAsset): number {
  let marginRate = INITIAL_MARGIN_BASE;
  
  marginRate += asset.volatility * 0.5;
  marginRate += (1 - asset.liquidityScore) * 0.05;
  
  marginRate = Math.min(marginRate, INITIAL_MARGIN_MAX);
  marginRate *= getSystemMarginMultiplier();
  
  const rforeOutput = getRFOREOutput();
  const rforeState = rforeOutput?.state || 'CALM';
  if (rforeState === 'CRISIS' || rforeState === 'STRESSED') {
    marginRate *= CRISIS_MARGIN_MULTIPLIER;
  }
  
  return notional * marginRate;
}

export function issueTRS(
  totalReturnReceiver: Participant,
  totalReturnPayer: Participant,
  referenceAssetId: string,
  notional: number
): TRSIssuanceResult {
  const receiverEligibility = isParticipantEligible(totalReturnReceiver);
  if (!receiverEligibility.eligible) {
    return { success: false, error: `Total return receiver: ${receiverEligibility.reason}` };
  }
  
  const payerEligibility = isParticipantEligible(totalReturnPayer);
  if (!payerEligibility.eligible) {
    return { success: false, error: `Total return payer: ${payerEligibility.reason}` };
  }
  
  const asset = referenceAssets.get(referenceAssetId);
  if (!asset) {
    return { success: false, error: 'Reference asset not found' };
  }
  
  const assetEligibility = isAssetEligible(asset.type);
  if (!assetEligibility.eligible) {
    return { success: false, error: assetEligibility.reason };
  }
  
  if (notional <= 0) {
    return { success: false, error: 'Notional must be positive' };
  }
  
  if (totalReturnReceiver.id === totalReturnPayer.id) {
    return { success: false, error: 'Receiver and payer cannot be the same entity' };
  }
  
  const pricing = calculateFundingRate(asset, totalReturnPayer.reputation || 1.0);
  const initialMargin = calculateInitialMargin(notional, asset);
  const effectiveLeverage = notional / initialMargin;
  
  if (effectiveLeverage > MAX_LEVERAGE) {
    return { success: false, error: `Effective leverage ${effectiveLeverage.toFixed(2)} exceeds maximum ${MAX_LEVERAGE}` };
  }
  
  const contract: TRSContract = {
    id: `trs_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    totalReturnReceiverId: totalReturnReceiver.id,
    totalReturnPayerId: totalReturnPayer.id,
    referenceAssetId,
    referenceAssetType: asset.type,
    notional,
    fundingRate: pricing.fundingRate,
    state: 'ACTIVE',
    createdAt: Date.now(),
    initialMargin,
    variationMargin: 0,
    effectiveLeverage,
    settlementsCompleted: 0,
    totalReturnPaid: 0,
    totalFundingPaid: 0,
    lastSettlementDate: Date.now(),
    lastMarkPrice: asset.currentPrice,
    unrealizedPnL: 0,
    marginShortfall: false
  };
  
  activeContracts.set(contract.id, contract);
  
  const receiverExposure = counterpartyExposures.get(totalReturnReceiver.id) || 0;
  counterpartyExposures.set(totalReturnReceiver.id, receiverExposure + notional);
  
  const payerExposure = counterpartyExposures.get(totalReturnPayer.id) || 0;
  counterpartyExposures.set(totalReturnPayer.id, payerExposure + notional);
  
  logEvent(contract.id, 'ISSUED', {
    notional,
    fundingRate: pricing.fundingRate,
    initialMargin,
    effectiveLeverage,
    assetType: asset.type
  });
  
  return {
    success: true,
    contract,
    contractId: contract.id
  };
}

export function calculateTotalReturn(contractId: string): { priceChange: number; distributions: number; totalReturn: number } | null {
  const contract = activeContracts.get(contractId);
  if (!contract) return null;
  
  const asset = referenceAssets.get(contract.referenceAssetId);
  if (!asset) return null;
  
  const priceChange = contract.unrealizedPnL;
  const distributions = asset.pendingDistributions * (contract.notional / asset.currentPrice);
  const totalReturn = priceChange + distributions;
  
  return { priceChange, distributions, totalReturn };
}

export function calculateFundingCost(contractId: string, periodFraction: number = 1/365): number | null {
  const contract = activeContracts.get(contractId);
  if (!contract) return null;
  
  const asset = referenceAssets.get(contract.referenceAssetId);
  if (!asset) return null;
  
  const currentPricing = calculateFundingRate(asset);
  return contract.notional * currentPricing.fundingRate * periodFraction;
}

export function settlePayment(contractId: string): TRSSettlementResult {
  const contract = activeContracts.get(contractId);
  if (!contract) {
    return { success: false, error: 'Contract not found' };
  }
  
  if (contract.state === 'RESOLUTION_COMPLETE') {
    return { success: false, error: 'Contract already resolved' };
  }
  
  if (contract.state === 'FORCED_UNWIND') {
    return { success: false, error: 'Contract in forced unwind' };
  }
  
  const asset = referenceAssets.get(contract.referenceAssetId);
  if (!asset) {
    return { success: false, error: 'Reference asset not found' };
  }
  
  const totalReturnCalc = calculateTotalReturn(contractId);
  if (!totalReturnCalc) {
    return { success: false, error: 'Failed to calculate total return' };
  }
  
  const fundingCost = calculateFundingCost(contractId);
  if (fundingCost === null) {
    return { success: false, error: 'Failed to calculate funding cost' };
  }
  
  const { priceChange, distributions, totalReturn } = totalReturnCalc;
  const netPayment = totalReturn - fundingCost;
  const receiverPays = netPayment < 0;
  
  contract.settlementsCompleted++;
  contract.lastSettlementDate = Date.now();
  contract.lastMarkPrice = asset.currentPrice;
  contract.unrealizedPnL = 0;
  
  if (receiverPays) {
    contract.totalFundingPaid += Math.abs(netPayment);
  } else {
    contract.totalReturnPaid += netPayment;
  }
  
  asset.pendingDistributions = 0;
  
  logEvent(contractId, 'SETTLEMENT', {
    netPayment: Math.abs(netPayment),
    receiverPays,
    totalReturn,
    fundingCost,
    priceChange,
    distributions
  });
  
  return {
    success: true,
    netPayment: Math.abs(netPayment),
    totalReturn,
    fundingCost,
    priceChange,
    distributions,
    receiverPays
  };
}

export function updateVariationMargin(contractId: string, marginPosted: number): { success: boolean; newMargin: number; shortfall: boolean; error?: string } {
  const contract = activeContracts.get(contractId);
  if (!contract) {
    return { success: false, newMargin: 0, shortfall: false, error: 'Contract not found' };
  }
  
  const requiredMargin = Math.abs(contract.unrealizedPnL) * getSystemMarginMultiplier();
  contract.variationMargin = marginPosted;
  
  const shortfall = marginPosted < requiredMargin;
  contract.marginShortfall = shortfall;
  
  if (shortfall) {
    logEvent(contractId, 'MARGIN_CALL', { required: requiredMargin, posted: marginPosted, shortfall: requiredMargin - marginPosted });
    
    if (contract.state === 'ACTIVE' || contract.state === 'MARK_TO_MARKET_STRESS') {
      transitionState(contractId, 'MARGIN_STRESSED');
    }
  }
  
  contract.effectiveLeverage = contract.notional / (contract.initialMargin + contract.variationMargin);
  
  return { success: true, newMargin: contract.variationMargin, shortfall };
}

export function transitionState(contractId: string, newState: TRSState): { success: boolean; error?: string } {
  const contract = activeContracts.get(contractId);
  if (!contract) {
    return { success: false, error: 'Contract not found' };
  }
  
  const validTransitions: Record<TRSState, TRSState[]> = {
    'ACTIVE': ['MARK_TO_MARKET_STRESS', 'MARGIN_STRESSED', 'RESOLUTION_COMPLETE'],
    'MARK_TO_MARKET_STRESS': ['ACTIVE', 'MARGIN_STRESSED', 'FORCED_UNWIND'],
    'MARGIN_STRESSED': ['ACTIVE', 'MARK_TO_MARKET_STRESS', 'FORCED_UNWIND'],
    'FORCED_UNWIND': ['RESOLUTION_COMPLETE'],
    'RESOLUTION_COMPLETE': []
  };
  
  if (!validTransitions[contract.state].includes(newState)) {
    return { success: false, error: `Invalid transition from ${contract.state} to ${newState}` };
  }
  
  const oldState = contract.state;
  contract.state = newState;
  
  logEvent(contractId, 'STATE_CHANGE', { from: oldState, to: newState });
  
  return { success: true };
}

export function partialUnwind(contractId: string, reductionPercent: number): { success: boolean; newNotional: number; error?: string } {
  const contract = activeContracts.get(contractId);
  if (!contract) {
    return { success: false, newNotional: 0, error: 'Contract not found' };
  }
  
  if (contract.state === 'RESOLUTION_COMPLETE') {
    return { success: false, newNotional: 0, error: 'Contract already resolved' };
  }
  
  if (reductionPercent <= 0 || reductionPercent >= 1) {
    return { success: false, newNotional: 0, error: 'Reduction must be between 0 and 1 (exclusive)' };
  }
  
  const reduction = contract.notional * reductionPercent;
  contract.notional -= reduction;
  contract.initialMargin *= (1 - reductionPercent);
  
  const receiverExposure = counterpartyExposures.get(contract.totalReturnReceiverId) || 0;
  counterpartyExposures.set(contract.totalReturnReceiverId, receiverExposure - reduction);
  
  const payerExposure = counterpartyExposures.get(contract.totalReturnPayerId) || 0;
  counterpartyExposures.set(contract.totalReturnPayerId, payerExposure - reduction);
  
  contract.marginShortfall = false;
  
  logEvent(contractId, 'PARTIAL_UNWIND', { reductionPercent, newNotional: contract.notional, reduction });
  
  return { success: true, newNotional: contract.notional };
}

export function forcedUnwind(contractId: string): { success: boolean; finalPnL: number; error?: string } {
  const contract = activeContracts.get(contractId);
  if (!contract) {
    return { success: false, finalPnL: 0, error: 'Contract not found' };
  }
  
  if (contract.state === 'RESOLUTION_COMPLETE') {
    return { success: false, finalPnL: 0, error: 'Contract already resolved' };
  }
  
  const transitionResult = transitionState(contractId, 'FORCED_UNWIND');
  if (!transitionResult.success) {
    if (contract.state !== 'FORCED_UNWIND') {
      contract.state = 'FORCED_UNWIND';
    }
  }
  
  const finalPnL = contract.unrealizedPnL;
  
  const receiverExposure = counterpartyExposures.get(contract.totalReturnReceiverId) || 0;
  counterpartyExposures.set(contract.totalReturnReceiverId, receiverExposure - contract.notional);
  
  const payerExposure = counterpartyExposures.get(contract.totalReturnPayerId) || 0;
  counterpartyExposures.set(contract.totalReturnPayerId, payerExposure - contract.notional);
  
  logEvent(contractId, 'FORCED_UNWIND', { finalPnL, notional: contract.notional });
  
  notifyTRSUnwindShock(contract.notional);
  
  return { success: true, finalPnL };
}

export function resolveContract(contractId: string, details: string = 'Normal resolution'): { success: boolean; error?: string } {
  const contract = activeContracts.get(contractId);
  if (!contract) {
    return { success: false, error: 'Contract not found' };
  }
  
  if (contract.state === 'RESOLUTION_COMPLETE') {
    return { success: false, error: 'Contract already resolved' };
  }
  
  contract.state = 'RESOLUTION_COMPLETE';
  contract.resolutionDetails = details;
  
  const receiverExposure = counterpartyExposures.get(contract.totalReturnReceiverId) || 0;
  counterpartyExposures.set(contract.totalReturnReceiverId, Math.max(0, receiverExposure - contract.notional));
  
  const payerExposure = counterpartyExposures.get(contract.totalReturnPayerId) || 0;
  counterpartyExposures.set(contract.totalReturnPayerId, Math.max(0, payerExposure - contract.notional));
  
  logEvent(contractId, 'STATE_CHANGE', { from: contract.state, to: 'RESOLUTION_COMPLETE', details });
  
  return { success: true };
}

export function getTRSEffectiveExposure(participantId: string): number {
  let exposure = 0;
  
  for (const contract of activeContracts.values()) {
    if (contract.state !== 'RESOLUTION_COMPLETE') {
      if (contract.totalReturnReceiverId === participantId) {
        exposure += contract.notional + contract.unrealizedPnL;
      }
    }
  }
  
  return exposure;
}

export function getTRSInventoryOffset(participantId: string): number {
  let offset = 0;
  
  for (const contract of activeContracts.values()) {
    if (contract.state !== 'RESOLUTION_COMPLETE') {
      if (contract.totalReturnPayerId === participantId) {
        offset += contract.notional;
      }
    }
  }
  
  return offset;
}

export function notifyTRSMarginEvent(contractId: string): void {
  const contract = activeContracts.get(contractId);
  if (!contract) return;
  
  logEvent(contractId, 'MARGIN_CALL', { 
    notified: true, 
    shortfall: contract.marginShortfall,
    state: contract.state 
  });
}

export function notifyTRSUnwindShock(notional: number = 0): void {
  logEvent('SYSTEM', 'SYSTEM', { 
    type: 'UNWIND_SHOCK', 
    notional,
    systemState,
    activeContractCount: activeContracts.size
  });
  
  updateSystemState();
}

export function getActiveContracts(): TRSContract[] {
  return Array.from(activeContracts.values()).filter(c => c.state !== 'RESOLUTION_COMPLETE');
}

export function getContractById(contractId: string): TRSContract | undefined {
  return activeContracts.get(contractId);
}

export function getAssetById(assetId: string): ReferenceAsset | undefined {
  return referenceAssets.get(assetId);
}

export function getCounterpartyExposure(participantId: string): number {
  return counterpartyExposures.get(participantId) || 0;
}

export function getEventLog(): TRSEventLog[] {
  return [...eventLog];
}

export function getSystemStats(): {
  activeContractCount: number;
  totalNotional: number;
  totalUnrealizedPnL: number;
  systemState: TRSState;
  averageLeverage: number;
} {
  const contracts = getActiveContracts();
  const totalNotional = contracts.reduce((sum, c) => sum + c.notional, 0);
  const totalUnrealizedPnL = contracts.reduce((sum, c) => sum + c.unrealizedPnL, 0);
  const avgLeverage = contracts.length > 0 
    ? contracts.reduce((sum, c) => sum + c.effectiveLeverage, 0) / contracts.length 
    : 0;
  
  return {
    activeContractCount: contracts.length,
    totalNotional,
    totalUnrealizedPnL,
    systemState,
    averageLeverage: avgLeverage
  };
}

export function recordPriceVolatility(priceChange: number): void {
  priceVolatilityHistory.push(Math.abs(priceChange));
  if (priceVolatilityHistory.length > 30) {
    priceVolatilityHistory.shift();
  }
  updateSystemState();
}

export function dailyReset(): void {
  for (const contract of activeContracts.values()) {
    if (contract.state === 'ACTIVE') {
      const asset = referenceAssets.get(contract.referenceAssetId);
      if (asset) {
        const pricing = calculateFundingRate(asset);
        contract.fundingRate = pricing.fundingRate;
      }
    }
  }
  updateSystemState();
}

export { getRFOREOutput as getCurrentRFOREOutput };
