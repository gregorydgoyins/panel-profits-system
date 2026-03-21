import { 
  calculateRate as calculateRFORERate, 
  getCurrentOutput as getRFOREOutput,
  RFOREState 
} from '../rfore/riskFreeOvernightRateService';
import {
  getMarketFundingTightness as getCPFundingTightness
} from '../cpba/commercialPaperEngineService';

export type CDSState = 'ACTIVE' | 'SPREAD_WIDENING' | 'MARGIN_STRESSED' | 'COUNTERPARTY_DEFAULT' | 'RESOLUTION_COMPLETE';

export type ReferenceType = 'CORPORATE_BOND' | 'COMMERCIAL_PAPER' | 'MUNICIPAL_DEBT' | 'ABS_TRANCHE' | 'SOVEREIGN';
export type CreditEventType = 'DEFAULT' | 'FAILURE_TO_PAY' | 'RESTRUCTURING' | 'FORCED_LIQUIDATION' | 'SYSTEMIC_DEFAULT';
export type SettlementType = 'CASH' | 'PHYSICAL';

export type CreditRating = 'AAA' | 'AA+' | 'AA' | 'AA-' | 'A+' | 'A' | 'A-' | 'BBB+' | 'BBB' | 'BBB-' | 'BB+' | 'BB' | 'BB-' | 'B+' | 'B' | 'B-' | 'CCC' | 'CC' | 'C' | 'D';

export interface ReferenceEntity {
  id: string;
  name: string;
  type: ReferenceType;
  creditRating: CreditRating;
  cpRolloverSuccessRate: number;
  repoAccessStress: number;
  leverage: number;
  historicalDefaults: number;
  capitalReputation: number;
  governanceReputation: number;
  seniority: 'SENIOR' | 'SUBORDINATED' | 'JUNIOR';
  isEquity?: boolean;
  isPrivateEquity?: boolean;
  isNarrative?: boolean;
  jurisdictionId?: string;
}

export interface CDSContract {
  id: string;
  referenceEntityId: string;
  referenceType: ReferenceType;
  notional: number;
  spreadBps: number;
  protectionBuyerId: string;
  protectionSellerId: string;
  maturityDays: number;
  state: CDSState;
  settlementType: SettlementType;
  createdAt: number;
  premiumsPaid: number;
  lastPremiumDate: number;
  includesRestructuring: boolean;
  careerLevel: number;
  initialMargin: number;
  variationMargin: number;
  creditEventOccurred: boolean;
  creditEventType?: CreditEventType;
  recoveryRate?: number;
  payoutAmount?: number;
  resolutionDetails?: string;
}

export interface CDSSpreadResult {
  spreadBps: number;
  baseDefaultProbability: number;
  recoveryRate: number;
  liquidityPremium: number;
  systemStressAddon: number;
  components: {
    creditRatingContribution: number;
    rolloverContribution: number;
    repoStressContribution: number;
    leverageContribution: number;
    historicalDefaultContribution: number;
    reputationContribution: number;
  };
}

export interface CDSIssuanceResult {
  success: boolean;
  contract?: CDSContract;
  error?: string;
}

export interface CDSEventLog {
  id: string;
  timestamp: number;
  contractId: string;
  eventType: 'ISSUED' | 'PREMIUM_PAID' | 'STATE_CHANGE' | 'CREDIT_EVENT' | 'MARGIN_CALL' | 'COUNTERPARTY_DEFAULT' | 'SETTLEMENT' | 'SPREAD_SHOCK';
  details: Record<string, unknown>;
}

export interface CDSSettlementResult {
  success: boolean;
  payoutAmount?: number;
  recoveryRate?: number;
  error?: string;
}

const BASE_DEFAULT_PROBABILITY_BPS: Record<CreditRating, number> = {
  'AAA': 1,
  'AA+': 2,
  'AA': 3,
  'AA-': 5,
  'A+': 8,
  'A': 12,
  'A-': 18,
  'BBB+': 30,
  'BBB': 50,
  'BBB-': 80,
  'BB+': 120,
  'BB': 180,
  'BB-': 260,
  'B+': 380,
  'B': 550,
  'B-': 800,
  'CCC': 1200,
  'CC': 2000,
  'C': 3500,
  'D': 10000
};

const RECOVERY_RATES: Record<string, { calm: number; stressed: number; crisis: number }> = {
  'SENIOR_CORPORATE_BOND': { calm: 0.45, stressed: 0.35, crisis: 0.25 },
  'SUBORDINATED_CORPORATE_BOND': { calm: 0.30, stressed: 0.20, crisis: 0.10 },
  'JUNIOR_CORPORATE_BOND': { calm: 0.20, stressed: 0.10, crisis: 0.05 },
  'COMMERCIAL_PAPER': { calm: 0.65, stressed: 0.40, crisis: 0.15 },
  'MUNICIPAL_DEBT': { calm: 0.50, stressed: 0.40, crisis: 0.30 },
  'ABS_TRANCHE': { calm: 0.35, stressed: 0.20, crisis: 0.05 },
  'SOVEREIGN': { calm: 0.30, stressed: 0.20, crisis: 0.10 }
};

const INITIAL_MARGIN_BASE = 0.10;
const INITIAL_MARGIN_MAX = 0.15;
const CRISIS_MARGIN_MULTIPLIER = 1.5;

const ELIGIBLE_REFERENCE_TYPES: ReferenceType[] = ['CORPORATE_BOND', 'COMMERCIAL_PAPER', 'MUNICIPAL_DEBT', 'ABS_TRANCHE', 'SOVEREIGN'];

let activeContracts: Map<string, CDSContract> = new Map();
let eventLog: CDSEventLog[] = [];
let counterpartyExposures: Map<string, number> = new Map();
let systemState: CDSState = 'ACTIVE';
let spreadShockThreshold = 100;

export function resetEngine(): void {
  activeContracts = new Map();
  eventLog = [];
  counterpartyExposures = new Map();
  systemState = 'ACTIVE';
  spreadShockThreshold = 100;
}

function logEvent(contractId: string, eventType: CDSEventLog['eventType'], details: Record<string, unknown>): void {
  eventLog.push({
    id: `cds_event_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    timestamp: Date.now(),
    contractId,
    eventType,
    details
  });
}

function getRecoveryKey(entity: ReferenceEntity): string {
  if (entity.type === 'CORPORATE_BOND') {
    return `${entity.seniority}_CORPORATE_BOND`;
  }
  return entity.type;
}

function getRecoveryRateByState(entity: ReferenceEntity): number {
  const rforeOutput = getRFOREOutput();
  const state = rforeOutput?.state || 'CALM';
  const key = getRecoveryKey(entity);
  const rates = RECOVERY_RATES[key] || RECOVERY_RATES['SENIOR_CORPORATE_BOND'];
  
  switch (state) {
    case 'CALM':
    case 'TIGHTENING':
      return rates.calm;
    case 'STRESSED':
      return rates.stressed;
    case 'CRISIS':
    case 'SCARRED':
      return rates.crisis;
    default:
      return rates.calm;
  }
}

function calculateDefaultProbability(entity: ReferenceEntity): { probability: number; components: CDSSpreadResult['components'] } {
  const baseProbability = BASE_DEFAULT_PROBABILITY_BPS[entity.creditRating] / 10000;
  
  const rolloverPenalty = (1 - entity.cpRolloverSuccessRate) * 0.05;
  
  const repoStressPenalty = entity.repoAccessStress * 0.03;
  
  const leveragePenalty = Math.max(0, (entity.leverage - 3) * 0.01);
  
  const historicalPenalty = entity.historicalDefaults * 0.02;
  
  const capitalPenalty = (1 - entity.capitalReputation) * 0.01;
  const governancePenalty = (1 - entity.governanceReputation) * 0.01;
  const reputationPenalty = capitalPenalty + governancePenalty;
  
  const totalProbability = baseProbability + rolloverPenalty + repoStressPenalty + leveragePenalty + historicalPenalty + reputationPenalty;
  
  return {
    probability: Math.min(totalProbability, 1),
    components: {
      creditRatingContribution: baseProbability,
      rolloverContribution: rolloverPenalty,
      repoStressContribution: repoStressPenalty,
      leverageContribution: leveragePenalty,
      historicalDefaultContribution: historicalPenalty,
      reputationContribution: reputationPenalty
    }
  };
}

function calculateLiquidityPremium(): number {
  const cpTightness = getCPFundingTightness();
  const rforeOutput = getRFOREOutput();
  const state = rforeOutput?.state || 'CALM';
  
  let basePremium = cpTightness * 0.002;
  
  const stateMultipliers: Record<RFOREState, number> = {
    'CALM': 1,
    'TIGHTENING': 1.5,
    'STRESSED': 2.5,
    'CRISIS': 5,
    'SCARRED': 3
  };
  
  return basePremium * (stateMultipliers[state] || 1);
}

function calculateSystemStressAddon(): number {
  const rforeOutput = getRFOREOutput();
  if (!rforeOutput) return 0;
  
  const stateAddons: Record<RFOREState, number> = {
    'CALM': 0,
    'TIGHTENING': 0.001,
    'STRESSED': 0.003,
    'CRISIS': 0.01,
    'SCARRED': 0.005
  };
  
  let addon = stateAddons[rforeOutput.state] || 0;
  
  if (rforeOutput.fundingStressIndex > 0.5) {
    addon += (rforeOutput.fundingStressIndex - 0.5) * 0.01;
  }
  
  return addon;
}

export function calculateCDSSpread(entity: ReferenceEntity): CDSSpreadResult {
  const { probability, components } = calculateDefaultProbability(entity);
  const recoveryRate = getRecoveryRateByState(entity);
  const liquidityPremium = calculateLiquidityPremium();
  const systemStressAddon = calculateSystemStressAddon();
  
  const spreadDecimal = probability * (1 - recoveryRate) + liquidityPremium + systemStressAddon;
  const spreadBps = Math.max(0, spreadDecimal * 10000);
  
  return {
    spreadBps,
    baseDefaultProbability: probability,
    recoveryRate,
    liquidityPremium,
    systemStressAddon,
    components
  };
}

export function isReferenceEligible(entity: ReferenceEntity): { eligible: boolean; reason?: string } {
  if (entity.isEquity) {
    return { eligible: false, reason: 'CDS cannot reference equity' };
  }
  
  if (entity.isPrivateEquity) {
    return { eligible: false, reason: 'CDS cannot reference private equity' };
  }
  
  if (entity.isNarrative) {
    return { eligible: false, reason: 'CDS cannot reference narrative assets directly' };
  }
  
  if (!ELIGIBLE_REFERENCE_TYPES.includes(entity.type)) {
    return { eligible: false, reason: `Reference type ${entity.type} not eligible for CDS` };
  }
  
  return { eligible: true };
}

function calculateInitialMargin(spreadBps: number): number {
  const rforeOutput = getRFOREOutput();
  const state = rforeOutput?.state || 'CALM';
  
  let marginRate = INITIAL_MARGIN_BASE + (spreadBps / 10000) * 0.05;
  marginRate = Math.min(marginRate, INITIAL_MARGIN_MAX);
  
  if (state === 'CRISIS' || state === 'STRESSED') {
    marginRate *= CRISIS_MARGIN_MULTIPLIER;
  }
  
  return marginRate;
}

export function issueCDS(
  referenceEntity: ReferenceEntity,
  notional: number,
  maturityDays: number,
  protectionBuyerId: string,
  protectionSellerId: string,
  careerLevel: number,
  includesRestructuring: boolean = false,
  settlementType: SettlementType = 'CASH'
): CDSIssuanceResult {
  const eligibility = isReferenceEligible(referenceEntity);
  if (!eligibility.eligible) {
    return { success: false, error: eligibility.reason };
  }
  
  if (notional <= 0) {
    return { success: false, error: 'Notional must be positive' };
  }
  
  if (maturityDays <= 0 || maturityDays > 3650) {
    return { success: false, error: 'Maturity must be between 1 and 3650 days (10 years)' };
  }
  
  if (settlementType === 'PHYSICAL' && careerLevel < 7) {
    return { success: false, error: 'Physical settlement requires career level 7 or higher' };
  }
  
  if (protectionBuyerId === protectionSellerId) {
    return { success: false, error: 'Buyer and seller cannot be the same entity' };
  }
  
  const spreadResult = calculateCDSSpread(referenceEntity);
  const initialMarginRate = calculateInitialMargin(spreadResult.spreadBps);
  const initialMargin = notional * initialMarginRate;
  
  const contract: CDSContract = {
    id: `cds_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    referenceEntityId: referenceEntity.id,
    referenceType: referenceEntity.type,
    notional,
    spreadBps: spreadResult.spreadBps,
    protectionBuyerId,
    protectionSellerId,
    maturityDays,
    state: 'ACTIVE',
    settlementType,
    createdAt: Date.now(),
    premiumsPaid: 0,
    lastPremiumDate: Date.now(),
    includesRestructuring,
    careerLevel,
    initialMargin,
    variationMargin: 0,
    creditEventOccurred: false
  };
  
  activeContracts.set(contract.id, contract);
  
  const currentExposure = counterpartyExposures.get(protectionSellerId) || 0;
  counterpartyExposures.set(protectionSellerId, currentExposure + notional);
  
  logEvent(contract.id, 'ISSUED', {
    referenceEntityId: referenceEntity.id,
    notional,
    spreadBps: spreadResult.spreadBps,
    protectionBuyerId,
    protectionSellerId
  });
  
  return { success: true, contract };
}

export function payPremium(contractId: string, amount: number): { success: boolean; error?: string } {
  const contract = activeContracts.get(contractId);
  if (!contract) {
    return { success: false, error: 'Contract not found' };
  }
  
  if (contract.creditEventOccurred) {
    return { success: false, error: 'Premium leg stops after credit event' };
  }
  
  if (contract.state === 'RESOLUTION_COMPLETE') {
    return { success: false, error: 'Contract already resolved' };
  }
  
  const quarterlyPremium = (contract.spreadBps / 10000) * contract.notional / 4;
  
  if (amount < quarterlyPremium * 0.99) {
    return { success: false, error: 'Insufficient premium amount' };
  }
  
  contract.premiumsPaid += amount;
  contract.lastPremiumDate = Date.now();
  
  logEvent(contractId, 'PREMIUM_PAID', { amount, totalPaid: contract.premiumsPaid });
  
  return { success: true };
}

export function checkMissedPremium(contractId: string, currentTime: number): boolean {
  const contract = activeContracts.get(contractId);
  if (!contract) return false;
  
  const quarterMs = 90 * 24 * 60 * 60 * 1000;
  const timeSinceLastPremium = currentTime - contract.lastPremiumDate;
  
  return timeSinceLastPremium > quarterMs;
}

export function voidContractForMissedPremium(contractId: string): { success: boolean; error?: string } {
  const contract = activeContracts.get(contractId);
  if (!contract) {
    return { success: false, error: 'Contract not found' };
  }
  
  contract.state = 'RESOLUTION_COMPLETE';
  contract.resolutionDetails = 'Voided due to missed premium payment';
  
  const currentExposure = counterpartyExposures.get(contract.protectionSellerId) || 0;
  counterpartyExposures.set(contract.protectionSellerId, Math.max(0, currentExposure - contract.notional));
  
  logEvent(contractId, 'STATE_CHANGE', { from: contract.state, to: 'RESOLUTION_COMPLETE', reason: 'Missed premium' });
  
  return { success: true };
}

export function triggerCreditEvent(
  contractId: string,
  eventType: CreditEventType,
  entity: ReferenceEntity
): CDSSettlementResult {
  const contract = activeContracts.get(contractId);
  if (!contract) {
    return { success: false, error: 'Contract not found' };
  }
  
  if (contract.creditEventOccurred) {
    return { success: false, error: 'Credit event already occurred' };
  }
  
  if (eventType === 'RESTRUCTURING' && !contract.includesRestructuring) {
    return { success: false, error: 'Contract does not include restructuring events' };
  }
  
  contract.creditEventOccurred = true;
  contract.creditEventType = eventType;
  
  const recoveryRate = getRecoveryRateByState(entity);
  contract.recoveryRate = recoveryRate;
  
  const payoutAmount = contract.notional * (1 - recoveryRate);
  contract.payoutAmount = payoutAmount;
  
  logEvent(contractId, 'CREDIT_EVENT', {
    eventType,
    recoveryRate,
    payoutAmount
  });
  
  return { success: true, payoutAmount, recoveryRate };
}

export function settleCDS(contractId: string): CDSSettlementResult {
  const contract = activeContracts.get(contractId);
  if (!contract) {
    return { success: false, error: 'Contract not found' };
  }
  
  if (!contract.creditEventOccurred) {
    return { success: false, error: 'No credit event to settle' };
  }
  
  if (contract.state === 'RESOLUTION_COMPLETE') {
    return { success: false, error: 'Contract already settled' };
  }
  
  contract.state = 'RESOLUTION_COMPLETE';
  contract.resolutionDetails = `Settled via ${contract.settlementType} settlement`;
  
  const currentExposure = counterpartyExposures.get(contract.protectionSellerId) || 0;
  counterpartyExposures.set(contract.protectionSellerId, Math.max(0, currentExposure - contract.notional));
  
  logEvent(contractId, 'SETTLEMENT', {
    settlementType: contract.settlementType,
    payoutAmount: contract.payoutAmount,
    recoveryRate: contract.recoveryRate
  });
  
  return { 
    success: true, 
    payoutAmount: contract.payoutAmount, 
    recoveryRate: contract.recoveryRate 
  };
}

export function updateVariationMargin(contractId: string, newSpreadBps: number): { marginCall: number; success: boolean } {
  const contract = activeContracts.get(contractId);
  if (!contract) {
    return { marginCall: 0, success: false };
  }
  
  const spreadChange = newSpreadBps - contract.spreadBps;
  const marginChange = (spreadChange / 10000) * contract.notional * 0.1;
  
  contract.variationMargin += marginChange;
  contract.spreadBps = newSpreadBps;
  
  if (marginChange > 0) {
    logEvent(contractId, 'MARGIN_CALL', { amount: marginChange, newTotal: contract.variationMargin });
  }
  
  return { marginCall: marginChange, success: true };
}

export function transitionState(contractId: string, newState: CDSState): { success: boolean; error?: string } {
  const contract = activeContracts.get(contractId);
  if (!contract) {
    return { success: false, error: 'Contract not found' };
  }
  
  const validTransitions: Record<CDSState, CDSState[]> = {
    'ACTIVE': ['SPREAD_WIDENING', 'MARGIN_STRESSED', 'COUNTERPARTY_DEFAULT', 'RESOLUTION_COMPLETE'],
    'SPREAD_WIDENING': ['ACTIVE', 'MARGIN_STRESSED', 'COUNTERPARTY_DEFAULT', 'RESOLUTION_COMPLETE'],
    'MARGIN_STRESSED': ['SPREAD_WIDENING', 'COUNTERPARTY_DEFAULT', 'RESOLUTION_COMPLETE'],
    'COUNTERPARTY_DEFAULT': ['RESOLUTION_COMPLETE'],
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

export function handleCounterpartyDefault(sellerId: string): { contractsAffected: number; totalExposure: number } {
  let contractsAffected = 0;
  let totalExposure = 0;
  
  for (const [id, contract] of activeContracts) {
    if (contract.protectionSellerId === sellerId && contract.state !== 'RESOLUTION_COMPLETE') {
      contract.state = 'COUNTERPARTY_DEFAULT';
      contractsAffected++;
      totalExposure += contract.notional;
      
      logEvent(id, 'COUNTERPARTY_DEFAULT', { sellerId });
    }
  }
  
  return { contractsAffected, totalExposure };
}

export function seizeMargin(contractId: string): { seized: number; success: boolean } {
  const contract = activeContracts.get(contractId);
  if (!contract) {
    return { seized: 0, success: false };
  }
  
  const totalMargin = contract.initialMargin + contract.variationMargin;
  contract.initialMargin = 0;
  contract.variationMargin = 0;
  
  return { seized: totalMargin, success: true };
}

export function checkSpreadShock(entityId: string, currentSpread: number, previousSpread: number): boolean {
  const change = currentSpread - previousSpread;
  return change >= spreadShockThreshold;
}

export function getCDSCreditCost(entityId: string): number {
  let totalCost = 0;
  let count = 0;
  
  for (const contract of activeContracts.values()) {
    if (contract.referenceEntityId === entityId && contract.state === 'ACTIVE') {
      totalCost += contract.spreadBps;
      count++;
    }
  }
  
  return count > 0 ? totalCost / count : 0;
}

export function getCDSSpread(entityId: string): number {
  for (const contract of activeContracts.values()) {
    if (contract.referenceEntityId === entityId && contract.state === 'ACTIVE') {
      return contract.spreadBps;
    }
  }
  return 0;
}

export function notifyCDSEvent(contractId: string): void {
  const contract = activeContracts.get(contractId);
  if (contract && contract.creditEventOccurred) {
    logEvent(contractId, 'CREDIT_EVENT', { 
      notified: true, 
      eventType: contract.creditEventType 
    });
  }
}

export function notifyCDSSpreadShock(entityId: string, spreadChange: number): void {
  if (spreadChange >= spreadShockThreshold) {
    logEvent('SYSTEM', 'SPREAD_SHOCK', { entityId, spreadChange });
  }
}

export function getActiveContracts(): CDSContract[] {
  return Array.from(activeContracts.values());
}

export function getContractById(contractId: string): CDSContract | undefined {
  return activeContracts.get(contractId);
}

export function getCounterpartyExposure(sellerId: string): number {
  return counterpartyExposures.get(sellerId) || 0;
}

export function getEventLog(): CDSEventLog[] {
  return [...eventLog];
}

export function getSystemStats(): {
  systemState: CDSState;
  activeContractCount: number;
  totalNotional: number;
  averageSpread: number;
  creditEventsCount: number;
} {
  let totalNotional = 0;
  let totalSpread = 0;
  let activeCount = 0;
  let creditEvents = 0;
  
  for (const contract of activeContracts.values()) {
    if (contract.state !== 'RESOLUTION_COMPLETE') {
      totalNotional += contract.notional;
      totalSpread += contract.spreadBps;
      activeCount++;
    }
    if (contract.creditEventOccurred) {
      creditEvents++;
    }
  }
  
  return {
    systemState,
    activeContractCount: activeCount,
    totalNotional,
    averageSpread: activeCount > 0 ? totalSpread / activeCount : 0,
    creditEventsCount: creditEvents
  };
}

export function dailyReset(): void {
}

export { getRFOREOutput as getCurrentRFOREOutput };
