import { getCurrentOutput, RFOREState } from '../rfore/riskFreeOvernightRateService';
import { getSystemRepoState, RepoState } from '../repo/repoEngineService';

export type CPBAState = 'STABLE' | 'ROLL_PRESSURE' | 'ROLL_DIFFICULT' | 'ROLL_FAIL' | 'DEFAULT';
export type CreditRating = 'AAA' | 'AA+' | 'AA' | 'AA-' | 'A+' | 'A' | 'A-' | 'BBB+' | 'BBB' | 'BBB-' | 'BB+' | 'BB' | 'B' | 'CCC' | 'D';
export type InstrumentType = 'CP' | 'BA';

const STATE_ORDER: CPBAState[] = ['STABLE', 'ROLL_PRESSURE', 'ROLL_DIFFICULT', 'ROLL_FAIL', 'DEFAULT'];

const ELIGIBLE_RATINGS: CreditRating[] = ['AAA', 'AA+', 'AA', 'AA-', 'A+', 'A', 'A-'];

const CREDIT_SPREAD_BPS: Record<CreditRating, number> = {
  'AAA': 10,
  'AA+': 15,
  'AA': 20,
  'AA-': 25,
  'A+': 30,
  'A': 35,
  'A-': 50,
  'BBB+': 80,
  'BBB': 100,
  'BBB-': 130,
  'BB+': 180,
  'BB': 250,
  'B': 400,
  'CCC': 800,
  'D': 2000
};

const RECOVERY_RATES: Record<RFOREState, { min: number; max: number }> = {
  'CALM': { min: 0.60, max: 0.70 },
  'TIGHTENING': { min: 0.50, max: 0.60 },
  'STRESSED': { min: 0.30, max: 0.40 },
  'CRISIS': { min: 0.10, max: 0.20 },
  'SCARRED': { min: 0.15, max: 0.25 }
};

export interface Issuer {
  id: string;
  name: string;
  creditRating: CreditRating;
  reputationScore: number;
  hasGovernanceFlags: boolean;
  hasLiquidityFreeze: boolean;
  defaultHistory: number;
  rolloverSuccessRate: number;
  isPrivateEquity: boolean;
  isIlliquid: boolean;
}

export interface Bank {
  id: string;
  name: string;
  creditRating: CreditRating;
  reputationScore: number;
  willingToAccept: boolean;
}

export interface TradeTransaction {
  id: string;
  issuerId: string;
  value: number;
  isValid: boolean;
}

export interface CPContract {
  id: string;
  type: 'CP';
  issuerId: string;
  principal: number;
  rate: number;
  maturityDays: number;
  issuedAt: number;
  state: CPBAState;
  rollAttempts: number;
  lastRollAt: number | null;
}

export interface BAContract {
  id: string;
  type: 'BA';
  issuerId: string;
  bankId: string;
  tradeId: string;
  principal: number;
  rate: number;
  maturityDays: number;
  issuedAt: number;
  state: CPBAState;
  rollAttempts: number;
  lastRollAt: number | null;
}

export type Contract = CPContract | BAContract;

export interface CPBAEvent {
  id: string;
  timestamp: number;
  eventType: 'CP_ISSUED' | 'BA_ISSUED' | 'ROLL_SUCCESS' | 'ROLL_FAILED' | 'DEFAULT' | 'RECOVERY' | 'LIQUIDITY_EVENT' | 'STATE_CHANGE' | 'REPUTATION_SCAR';
  contractId?: string;
  issuerId?: string;
  bankId?: string;
  details: string;
}

export interface IssuerReputation {
  issuerId: string;
  rollFailures: number;
  defaults: number;
  lastDefaultAt: number | null;
  reputationScar: number;
}

export interface CPRateOutput {
  totalRate: number;
  rfore: number;
  issuerCreditSpread: number;
  tenorPremium: number;
  systemStressAddon: number;
}

export interface BARateOutput {
  totalRate: number;
  rfore: number;
  bankCreditSpread: number;
  tradeRiskAdjustment: number;
  tenorPremium: number;
}

export interface RollResult {
  success: boolean;
  newRate?: number;
  error?: string;
  liquidityEvent?: boolean;
}

export interface DefaultResult {
  defaulted: boolean;
  recoveryRate: number;
  recoveryAmount: number;
  reputationPenalty: number;
}

let systemCPBAState: CPBAState = 'STABLE';
let activeContracts: Map<string, Contract> = new Map();
let issuerReputations: Map<string, IssuerReputation> = new Map();
let eventLog: CPBAEvent[] = [];
let dailyRollFailures = 0;
let totalRollFailures = 0;
let totalDefaults = 0;
let contractIdCounter = 1;
let eventIdCounter = 1;
let issuanceFrozen = false;

function getStateIndex(state: CPBAState): number {
  return STATE_ORDER.indexOf(state);
}

function logEvent(event: Omit<CPBAEvent, 'id' | 'timestamp'>): void {
  eventLog.push({
    id: `cpba_event_${eventIdCounter++}`,
    timestamp: Date.now(),
    ...event
  });
}

function getOrCreateReputation(issuerId: string): IssuerReputation {
  let rep = issuerReputations.get(issuerId);
  if (!rep) {
    rep = {
      issuerId,
      rollFailures: 0,
      defaults: 0,
      lastDefaultAt: null,
      reputationScar: 0
    };
    issuerReputations.set(issuerId, rep);
  }
  return rep;
}

export function isIssuerEligible(issuer: Issuer): { eligible: boolean; reason?: string } {
  if (issuer.isPrivateEquity) {
    return { eligible: false, reason: 'Private equity entities cannot issue CP' };
  }
  if (issuer.isIlliquid) {
    return { eligible: false, reason: 'Illiquid entities cannot issue CP' };
  }
  if (!ELIGIBLE_RATINGS.includes(issuer.creditRating)) {
    return { eligible: false, reason: `Credit rating ${issuer.creditRating} below minimum A-` };
  }
  if (issuer.hasGovernanceFlags) {
    return { eligible: false, reason: 'Unresolved governance flags' };
  }
  if (issuer.hasLiquidityFreeze) {
    return { eligible: false, reason: 'Active liquidity freeze' };
  }
  
  const minReputation = 0.3;
  if (issuer.reputationScore < minReputation) {
    return { eligible: false, reason: `Reputation ${issuer.reputationScore} below threshold ${minReputation}` };
  }
  
  return { eligible: true };
}

export function isBAEligible(issuer: Issuer, bank: Bank, trade: TradeTransaction): { eligible: boolean; reason?: string } {
  if (!trade.isValid) {
    return { eligible: false, reason: 'Invalid trade transaction' };
  }
  if (trade.issuerId !== issuer.id) {
    return { eligible: false, reason: 'Trade does not belong to issuer' };
  }
  if (!bank.willingToAccept) {
    return { eligible: false, reason: 'Bank not willing to accept' };
  }
  if (!ELIGIBLE_RATINGS.includes(bank.creditRating)) {
    return { eligible: false, reason: `Bank credit rating ${bank.creditRating} below minimum` };
  }
  
  return { eligible: true };
}

export function canIssueCP(): boolean {
  const rforeOutput = getCurrentOutput();
  if (!rforeOutput) return false;
  
  if (rforeOutput.state === 'CRISIS') {
    return false;
  }
  
  if (issuanceFrozen) {
    return false;
  }
  
  return true;
}

function calculateIssuerCreditSpread(issuer: Issuer): number {
  const baseSpread = CREDIT_SPREAD_BPS[issuer.creditRating] / 10000;
  
  const reputation = getOrCreateReputation(issuer.id);
  const defaultPenalty = reputation.defaults * 0.002;
  const rollFailurePenalty = reputation.rollFailures * 0.0005;
  
  const rolloverAdjustment = (1 - issuer.rolloverSuccessRate) * 0.01;
  
  const reputationAdjustment = (1 - issuer.reputationScore) * 0.005;
  
  return baseSpread + defaultPenalty + rollFailurePenalty + rolloverAdjustment + reputationAdjustment;
}

function calculateTenorPremium(days: number): number {
  if (days <= 0) return 0;
  const baseFactor = 0.0005;
  return Math.log(days) * baseFactor;
}

function calculateSystemStressAddon(): number {
  const rforeOutput = getCurrentOutput();
  if (!rforeOutput) return 0;
  
  let addon = 0;
  
  const stateAddons: Record<RFOREState, number> = {
    'CALM': 0,
    'TIGHTENING': 0.002,
    'STRESSED': 0.005,
    'CRISIS': 0.015,
    'SCARRED': 0.008
  };
  addon += stateAddons[rforeOutput.state];
  
  const repoState = getSystemRepoState();
  const repoAddons: Record<RepoState, number> = {
    'NORMAL': 0,
    'HAIRCUT_WIDENING': 0.001,
    'ROLL_DIFFICULT': 0.003,
    'ROLL_FAIL': 0.008,
    'LIQUIDATION': 0.015
  };
  addon += repoAddons[repoState];
  
  const cpbaStateAddons: Record<CPBAState, number> = {
    'STABLE': 0,
    'ROLL_PRESSURE': 0.001,
    'ROLL_DIFFICULT': 0.003,
    'ROLL_FAIL': 0.006,
    'DEFAULT': 0.012
  };
  addon += cpbaStateAddons[systemCPBAState];
  
  return addon;
}

export function calculateCPRate(issuer: Issuer, maturityDays: number): CPRateOutput {
  const rforeOutput = getCurrentOutput();
  const rfore = rforeOutput?.overnightRate || 0.03;
  
  const issuerCreditSpread = calculateIssuerCreditSpread(issuer);
  const tenorPremium = calculateTenorPremium(maturityDays);
  const systemStressAddon = calculateSystemStressAddon();
  
  const totalRate = rfore + issuerCreditSpread + tenorPremium + systemStressAddon;
  
  return {
    totalRate,
    rfore,
    issuerCreditSpread,
    tenorPremium,
    systemStressAddon
  };
}

function calculateBankCreditSpread(bank: Bank): number {
  const baseSpread = CREDIT_SPREAD_BPS[bank.creditRating] / 10000;
  const reputationAdjustment = (1 - bank.reputationScore) * 0.003;
  return baseSpread + reputationAdjustment;
}

function calculateTradeRiskAdjustment(trade: TradeTransaction): number {
  return 0.0005;
}

export function calculateBARate(bank: Bank, trade: TradeTransaction, maturityDays: number): BARateOutput {
  const rforeOutput = getCurrentOutput();
  const rfore = rforeOutput?.overnightRate || 0.03;
  
  const bankCreditSpread = calculateBankCreditSpread(bank);
  const tradeRiskAdjustment = calculateTradeRiskAdjustment(trade);
  const tenorPremium = calculateTenorPremium(maturityDays);
  
  const totalRate = rfore + bankCreditSpread + tradeRiskAdjustment + tenorPremium;
  
  return {
    totalRate,
    rfore,
    bankCreditSpread,
    tradeRiskAdjustment,
    tenorPremium
  };
}

export function issueCP(
  issuer: Issuer,
  principal: number,
  maturityDays: number
): { success: boolean; contract?: CPContract; error?: string } {
  if (!canIssueCP()) {
    return { success: false, error: 'CP issuance frozen during CRISIS' };
  }
  
  const eligibility = isIssuerEligible(issuer);
  if (!eligibility.eligible) {
    return { success: false, error: eligibility.reason };
  }
  
  if (maturityDays < 1 || maturityDays > 270) {
    return { success: false, error: 'CP maturity must be 1-270 days' };
  }
  
  if (principal <= 0) {
    return { success: false, error: 'Principal must be positive' };
  }
  
  const rateOutput = calculateCPRate(issuer, maturityDays);
  
  const contract: CPContract = {
    id: `cp_${contractIdCounter++}`,
    type: 'CP',
    issuerId: issuer.id,
    principal,
    rate: rateOutput.totalRate,
    maturityDays,
    issuedAt: Date.now(),
    state: 'STABLE',
    rollAttempts: 0,
    lastRollAt: null
  };
  
  activeContracts.set(contract.id, contract);
  
  logEvent({
    eventType: 'CP_ISSUED',
    contractId: contract.id,
    issuerId: issuer.id,
    details: `CP issued: ${principal} principal, ${maturityDays} days, rate ${(rateOutput.totalRate * 100).toFixed(2)}%`
  });
  
  return { success: true, contract };
}

export function issueBA(
  issuer: Issuer,
  bank: Bank,
  trade: TradeTransaction,
  principal: number,
  maturityDays: number
): { success: boolean; contract?: BAContract; error?: string } {
  const eligibility = isBAEligible(issuer, bank, trade);
  if (!eligibility.eligible) {
    return { success: false, error: eligibility.reason };
  }
  
  if (maturityDays < 30 || maturityDays > 180) {
    return { success: false, error: 'BA maturity must be 30-180 days' };
  }
  
  if (principal <= 0) {
    return { success: false, error: 'Principal must be positive' };
  }
  
  const rateOutput = calculateBARate(bank, trade, maturityDays);
  
  const contract: BAContract = {
    id: `ba_${contractIdCounter++}`,
    type: 'BA',
    issuerId: issuer.id,
    bankId: bank.id,
    tradeId: trade.id,
    principal,
    rate: rateOutput.totalRate,
    maturityDays,
    issuedAt: Date.now(),
    state: 'STABLE',
    rollAttempts: 0,
    lastRollAt: null
  };
  
  activeContracts.set(contract.id, contract);
  
  logEvent({
    eventType: 'BA_ISSUED',
    contractId: contract.id,
    issuerId: issuer.id,
    bankId: bank.id,
    details: `BA issued: ${principal} principal, ${maturityDays} days, rate ${(rateOutput.totalRate * 100).toFixed(2)}%`
  });
  
  return { success: true, contract };
}

function calculateRollProbability(contract: Contract): number {
  const rforeOutput = getCurrentOutput();
  if (!rforeOutput) return 0.9;
  
  let baseProbability = 0.95;
  
  const stateReductions: Record<CPBAState, number> = {
    'STABLE': 0,
    'ROLL_PRESSURE': 0.1,
    'ROLL_DIFFICULT': 0.25,
    'ROLL_FAIL': 0.5,
    'DEFAULT': 1.0
  };
  baseProbability -= stateReductions[contract.state];
  
  const rforeStateReductions: Record<RFOREState, number> = {
    'CALM': 0,
    'TIGHTENING': 0.05,
    'STRESSED': 0.15,
    'CRISIS': 0.35,
    'SCARRED': 0.10
  };
  baseProbability -= rforeStateReductions[rforeOutput.state];
  
  baseProbability -= contract.rollAttempts * 0.05;
  
  return Math.max(0, Math.min(1, baseProbability));
}

function determineTargetState(): CPBAState {
  const rforeOutput = getCurrentOutput();
  if (!rforeOutput) return 'STABLE';
  
  if (totalDefaults >= 3) return 'DEFAULT';
  if (dailyRollFailures >= 5 || totalRollFailures >= 10) return 'ROLL_FAIL';
  if (dailyRollFailures >= 3 || totalRollFailures >= 5) return 'ROLL_DIFFICULT';
  
  if (rforeOutput.state === 'CRISIS') return 'ROLL_DIFFICULT';
  if (rforeOutput.state === 'STRESSED') return 'ROLL_PRESSURE';
  
  const repoState = getSystemRepoState();
  if (repoState === 'LIQUIDATION' || repoState === 'ROLL_FAIL') return 'ROLL_PRESSURE';
  
  if (dailyRollFailures >= 1) return 'ROLL_PRESSURE';
  
  return 'STABLE';
}

function determineSystemCPBAState(): CPBAState {
  const targetState = determineTargetState();
  const currentIndex = getStateIndex(systemCPBAState);
  const targetIndex = getStateIndex(targetState);
  
  if (targetIndex > currentIndex) {
    return STATE_ORDER[currentIndex + 1] as CPBAState;
  }
  
  if (targetIndex < currentIndex && currentIndex > 0) {
    return STATE_ORDER[currentIndex - 1] as CPBAState;
  }
  
  return systemCPBAState;
}

function updateSystemState(): void {
  const previousState = systemCPBAState;
  const newState = determineSystemCPBAState();
  
  if (newState !== previousState) {
    systemCPBAState = newState;
    logEvent({
      eventType: 'STATE_CHANGE',
      details: `System state changed: ${previousState} → ${newState}`
    });
    
    if (getStateIndex(newState) !== getStateIndex(determineTargetState())) {
      updateSystemState();
    }
  }
  
  if (systemCPBAState === 'ROLL_FAIL' || systemCPBAState === 'DEFAULT') {
    issuanceFrozen = true;
  }
}

export function rollCP(
  contractId: string,
  issuer: Issuer,
  newMaturityDays: number
): RollResult {
  const contract = activeContracts.get(contractId);
  if (!contract || contract.type !== 'CP') {
    return { success: false, error: 'Contract not found' };
  }
  
  if (contract.state === 'DEFAULT') {
    return { success: false, error: 'Contract is in default' };
  }
  
  const reputation = getOrCreateReputation(contract.issuerId);
  
  if (systemCPBAState === 'DEFAULT') {
    reputation.rollFailures++;
    dailyRollFailures++;
    totalRollFailures++;
    contract.rollAttempts++;
    contract.state = 'ROLL_FAIL';
    
    logEvent({
      eventType: 'ROLL_FAILED',
      contractId: contract.id,
      issuerId: contract.issuerId,
      details: 'Roll failed due to system DEFAULT state'
    });
    
    return triggerDefault(contractId, issuer);
  }
  
  const rollProbability = calculateRollProbability(contract);
  const rollSuccess = rollProbability > 0 && Math.random() < rollProbability;
  
  contract.rollAttempts++;
  
  if (rollSuccess) {
    const newRate = calculateCPRate(issuer, newMaturityDays);
    contract.rate = newRate.totalRate;
    contract.maturityDays = newMaturityDays;
    contract.lastRollAt = Date.now();
    
    const currentStateIndex = getStateIndex(contract.state);
    if (currentStateIndex > 0) {
      contract.state = STATE_ORDER[currentStateIndex - 1] as CPBAState;
    }
    
    logEvent({
      eventType: 'ROLL_SUCCESS',
      contractId: contract.id,
      issuerId: contract.issuerId,
      details: `Roll succeeded at rate ${(newRate.totalRate * 100).toFixed(2)}%`
    });
    
    updateSystemState();
    
    return { success: true, newRate: newRate.totalRate };
  } else {
    reputation.rollFailures++;
    dailyRollFailures++;
    totalRollFailures++;
    
    const currentStateIndex = getStateIndex(contract.state);
    if (currentStateIndex < STATE_ORDER.length - 1) {
      contract.state = STATE_ORDER[currentStateIndex + 1] as CPBAState;
    }
    
    logEvent({
      eventType: 'ROLL_FAILED',
      contractId: contract.id,
      issuerId: contract.issuerId,
      details: `Roll failed (probability was ${(rollProbability * 100).toFixed(1)}%)`
    });
    
    updateSystemState();
    
    if (contract.state === 'ROLL_FAIL') {
      notifyCPRollFailure(contract.issuerId);
      return { success: false, error: 'Roll failed', liquidityEvent: true };
    }
    
    return { success: false, error: 'Roll failed' };
  }
}

export function rollBA(
  contractId: string,
  bank: Bank,
  trade: TradeTransaction,
  newMaturityDays: number
): RollResult {
  const contract = activeContracts.get(contractId);
  if (!contract || contract.type !== 'BA') {
    return { success: false, error: 'Contract not found' };
  }
  
  if (contract.state === 'DEFAULT') {
    return { success: false, error: 'Contract is in default' };
  }
  
  const rollProbability = calculateRollProbability(contract) + 0.1;
  const rollSuccess = Math.random() < Math.min(1, rollProbability);
  
  contract.rollAttempts++;
  
  if (rollSuccess) {
    const newRate = calculateBARate(bank, trade, newMaturityDays);
    contract.rate = newRate.totalRate;
    contract.maturityDays = newMaturityDays;
    contract.lastRollAt = Date.now();
    
    logEvent({
      eventType: 'ROLL_SUCCESS',
      contractId: contract.id,
      issuerId: contract.issuerId,
      bankId: contract.bankId,
      details: `BA roll succeeded at rate ${(newRate.totalRate * 100).toFixed(2)}%`
    });
    
    return { success: true, newRate: newRate.totalRate };
  } else {
    dailyRollFailures++;
    totalRollFailures++;
    
    const currentStateIndex = getStateIndex(contract.state);
    if (currentStateIndex < STATE_ORDER.length - 1) {
      contract.state = STATE_ORDER[currentStateIndex + 1] as CPBAState;
    }
    
    logEvent({
      eventType: 'ROLL_FAILED',
      contractId: contract.id,
      issuerId: contract.issuerId,
      bankId: contract.bankId,
      details: 'BA roll failed'
    });
    
    updateSystemState();
    
    return { success: false, error: 'Roll failed' };
  }
}

function triggerDefault(contractId: string, issuer: Issuer): RollResult {
  const contract = activeContracts.get(contractId);
  if (!contract) {
    return { success: false, error: 'Contract not found' };
  }
  
  contract.state = 'DEFAULT';
  totalDefaults++;
  
  const reputation = getOrCreateReputation(contract.issuerId);
  reputation.defaults++;
  reputation.lastDefaultAt = Date.now();
  reputation.reputationScar += 0.15;
  
  const rforeOutput = getCurrentOutput();
  const rfState = rforeOutput?.state || 'CALM';
  const recoveryRange = RECOVERY_RATES[rfState];
  const recoveryRate = recoveryRange.min + Math.random() * (recoveryRange.max - recoveryRange.min);
  const recoveryAmount = contract.principal * recoveryRate;
  
  logEvent({
    eventType: 'DEFAULT',
    contractId: contract.id,
    issuerId: contract.issuerId,
    details: `Default triggered. Recovery: ${(recoveryRate * 100).toFixed(1)}%, Amount: ${recoveryAmount.toFixed(2)}`
  });
  
  logEvent({
    eventType: 'REPUTATION_SCAR',
    issuerId: contract.issuerId,
    details: `Reputation scarred by 0.15. Total scar: ${reputation.reputationScar.toFixed(2)}`
  });
  
  logEvent({
    eventType: 'LIQUIDITY_EVENT',
    issuerId: contract.issuerId,
    details: `Liquidity event triggered by CP default`
  });
  
  notifyCPStressEvent(contract.issuerId);
  notifyCPRollFailure(contract.issuerId);
  
  updateSystemState();
  
  return {
    success: false,
    error: 'Contract defaulted',
    liquidityEvent: true
  };
}

export function forceDefault(contractId: string, issuer: Issuer): DefaultResult {
  const contract = activeContracts.get(contractId);
  if (!contract) {
    return { defaulted: false, recoveryRate: 0, recoveryAmount: 0, reputationPenalty: 0 };
  }
  
  contract.state = 'DEFAULT';
  totalDefaults++;
  
  const reputation = getOrCreateReputation(contract.issuerId);
  reputation.defaults++;
  reputation.lastDefaultAt = Date.now();
  const reputationPenalty = 0.15;
  reputation.reputationScar += reputationPenalty;
  
  const rforeOutput = getCurrentOutput();
  const rfState = rforeOutput?.state || 'CALM';
  const recoveryRange = RECOVERY_RATES[rfState];
  const recoveryRate = recoveryRange.min + Math.random() * (recoveryRange.max - recoveryRange.min);
  const recoveryAmount = contract.principal * recoveryRate;
  
  logEvent({
    eventType: 'DEFAULT',
    contractId: contract.id,
    issuerId: contract.issuerId,
    details: `Forced default. Recovery: ${(recoveryRate * 100).toFixed(1)}%`
  });
  
  logEvent({
    eventType: 'REPUTATION_SCAR',
    issuerId: contract.issuerId,
    details: `Reputation scarred by ${reputationPenalty}`
  });
  
  logEvent({
    eventType: 'LIQUIDITY_EVENT',
    issuerId: contract.issuerId,
    details: `Liquidity event from forced default`
  });
  
  notifyCPStressEvent(contract.issuerId);
  updateSystemState();
  
  return {
    defaulted: true,
    recoveryRate,
    recoveryAmount,
    reputationPenalty
  };
}

export function getIssuerCPFundingCost(issuerId: string, maturityDays: number = 30): number {
  const rforeOutput = getCurrentOutput();
  const rfore = rforeOutput?.overnightRate || 0.03;
  
  const reputation = getOrCreateReputation(issuerId);
  
  let spread = 0.003;
  spread += reputation.rollFailures * 0.001;
  spread += reputation.defaults * 0.005;
  spread += reputation.reputationScar;
  
  const tenorPremium = calculateTenorPremium(maturityDays);
  const systemStress = calculateSystemStressAddon();
  
  return rfore + spread + tenorPremium + systemStress;
}

export function getMarketFundingTightness(): number {
  const rforeOutput = getCurrentOutput();
  if (!rforeOutput) return 0;
  
  let tightness = 0;
  
  const stateContributions: Record<CPBAState, number> = {
    'STABLE': 0,
    'ROLL_PRESSURE': 0.2,
    'ROLL_DIFFICULT': 0.4,
    'ROLL_FAIL': 0.7,
    'DEFAULT': 1.0
  };
  tightness += stateContributions[systemCPBAState] * 0.4;
  
  tightness += rforeOutput.liquidityStressScore * 0.3;
  
  const repoState = getSystemRepoState();
  const repoContributions: Record<RepoState, number> = {
    'NORMAL': 0,
    'HAIRCUT_WIDENING': 0.15,
    'ROLL_DIFFICULT': 0.3,
    'ROLL_FAIL': 0.6,
    'LIQUIDATION': 0.9
  };
  tightness += repoContributions[repoState] * 0.3;
  
  return Math.min(1, tightness);
}

export function notifyCPStressEvent(issuerId: string): void {
  logEvent({
    eventType: 'LIQUIDITY_EVENT',
    issuerId,
    details: `CP stress event notification sent to Clearing`
  });
}

export function notifyCPRollFailure(issuerId: string): void {
  logEvent({
    eventType: 'LIQUIDITY_EVENT',
    issuerId,
    details: `CP roll failure notification sent to Crisis Engine`
  });
}

export function getSystemCPBAState(): CPBAState {
  return systemCPBAState;
}

export function getActiveContracts(): Contract[] {
  return Array.from(activeContracts.values());
}

export function getContract(contractId: string): Contract | undefined {
  return activeContracts.get(contractId);
}

export function getIssuerReputation(issuerId: string): IssuerReputation {
  return getOrCreateReputation(issuerId);
}

export function getEventLog(): CPBAEvent[] {
  return [...eventLog];
}

export function getStats(): {
  systemState: CPBAState;
  activeContractCount: number;
  cpCount: number;
  baCount: number;
  dailyRollFailures: number;
  totalRollFailures: number;
  totalDefaults: number;
  issuanceFrozen: boolean;
} {
  const contracts = Array.from(activeContracts.values());
  return {
    systemState: systemCPBAState,
    activeContractCount: contracts.length,
    cpCount: contracts.filter(c => c.type === 'CP').length,
    baCount: contracts.filter(c => c.type === 'BA').length,
    dailyRollFailures,
    totalRollFailures,
    totalDefaults,
    issuanceFrozen
  };
}

export function dailyReset(): void {
  dailyRollFailures = 0;
  
  if (systemCPBAState !== 'DEFAULT') {
    updateSystemState();
  }
  
  if (totalDefaults === 0 && totalRollFailures < 3) {
    issuanceFrozen = false;
  }
}

export function resetEngine(): void {
  systemCPBAState = 'STABLE';
  activeContracts = new Map();
  issuerReputations = new Map();
  eventLog = [];
  dailyRollFailures = 0;
  totalRollFailures = 0;
  totalDefaults = 0;
  contractIdCounter = 1;
  eventIdCounter = 1;
  issuanceFrozen = false;
}
