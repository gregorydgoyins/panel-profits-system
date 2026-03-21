/**
 * PRIVATE EQUITY LAYER — ILLIQUIDITY, CONTROL, AND THE PRICE OF TIME
 * 
 * Private Equity is not trading.
 * It is capital commitment under uncertainty, priced by time, control, and execution risk.
 * 
 * Unlike WAV/AVE/TAW assets, PE positions cannot be exited at will.
 * They resolve through events, not markets.
 * 
 * Return is earned by waiting, steering, and surviving execution.
 */

import { v4 as uuidv4 } from 'uuid';
import { record, type EventType } from './observation/stenographer';

// ============================================================
// CUSTOM ERROR TYPES
// ============================================================

export class PrivateEquityIntegrityViolation extends Error {
  constructor(message: string) {
    super(`PRIVATE_EQUITY_INTEGRITY_VIOLATION: ${message}`);
    this.name = 'PrivateEquityIntegrityViolation';
  }
}

export class CrossPlaneViolation extends Error {
  constructor(message: string) {
    super(`CROSS_PLANE_VIOLATION: ${message}`);
    this.name = 'CrossPlaneViolation';
  }
}

export class LockUpViolation extends Error {
  constructor(message: string) {
    super(`LOCK_UP_VIOLATION: ${message}`);
    this.name = 'LockUpViolation';
  }
}

// ============================================================
// TYPES
// ============================================================

export type InstrumentType = 'BUYOUT' | 'GROWTH' | 'VENTURE' | 'DISTRESSED';

export type DealState = 'DRAFT' | 'APPROVED' | 'ACTIVE' | 'STRESSED' | 'DISTRESSED' | 'FAILED' | 'EXITED';

export type ExitType = 'IPO' | 'ACQUISITION_STRATEGIC' | 'ACQUISITION_FINANCIAL' | 'ACQUISITION_DISTRESSED' | 'WIND_DOWN';

export type ControlBand = 'OBSERVER' | 'INFLUENCE' | 'CONTROL';

export type GovernanceCompetence = 'PROVEN' | 'MIXED' | 'PRIOR_FAILURE' | 'FRAUD_BREACH';

export type StressScenario = 'CAPITAL_DROUGHT' | 'REGULATORY_SHOCK' | 'LEADERSHIP_FAILURE' | 'REPUTATION_COLLAPSE';

export type ReputationDomain = 'CAPITAL' | 'GOVERNANCE' | 'ETHICAL';

export type ExecutiveRole = 'ANALYST' | 'CPO' | 'CRO' | 'CLO' | 'CGO' | 'CEO';

export interface PrivateEquityDeal {
  id: string;
  entityName: string;
  instrumentType: InstrumentType;
  state: DealState;
  ownershipPercent: number;
  controlBand: ControlBand;
  totalCommitment: number;
  capitalCalled: number;
  capitalRemaining: number;
  lockUpYears: number;
  lockUpEndDate: string;
  startDate: string;
  governanceCompetence: GovernanceCompetence;
  houseId: string;
  draftedBy: string | null;
  approvedBy: string | null;
  missedCapitalCalls: number;
  stressEvents: number;
  exitType: ExitType | null;
  exitValuation: number | null;
  netReturn: number | null;
  recoveryRate?: number;
  lastValuation: number;
  valuationDate: string;
  ipoEligible: boolean;
  profitablePeriods: number;
  hasLegalActions: boolean;
  hasCGOFlags: boolean;
  hasAuditorObjections: boolean;
}

export interface CapitalCall {
  id: string;
  dealId: string;
  amount: number;
  dueDate: string;
  paidDate: string | null;
  paid: boolean;
  callNumber: number;
}

export interface PEEvent {
  id: string;
  dealId: string;
  eventType: string;
  timestamp: string;
  actorId: string;
  actorRole: string;
  details: Record<string, any>;
  immutable: true;
}

export interface StressTestResult {
  scenarioType: StressScenario;
  survivalProbability: number;
  expectedDilution: number;
  reputationDamage: number;
  recoveryHorizonYears: number;
  blocked: boolean;
}

export interface HouseReputation {
  houseId: string;
  capital: number;
  governance: number;
  ethical: number;
  lastUpdated: string;
}

export interface ReplayRecord {
  dealId: string;
  events: PEEvent[];
  causalMarkers: string[];
  pointOfNoReturn: string | null;
  completed: boolean;
  unlockedBenefits: boolean;
}

// ============================================================
// CANONICAL TABLES (LOCKED)
// ============================================================

const LOCK_UP_YEARS: Record<InstrumentType, { min: number; max: number }> = {
  VENTURE: { min: 7, max: 10 },
  GROWTH: { min: 5, max: 7 },
  BUYOUT: { min: 4, max: 6 },
  DISTRESSED: { min: 2, max: 5 }
};

const RECOVERY_RATES: Record<InstrumentType, number> = {
  BUYOUT: 0.55,
  GROWTH: 0.35,
  VENTURE: 0.10,
  DISTRESSED: 0.40 // Average of 20-60%
};

const CONTROL_BAND_THRESHOLDS = {
  OBSERVER: { min: 0, max: 19.99 },
  INFLUENCE: { min: 20, max: 50.99 },
  CONTROL: { min: 51, max: 100 }
};

const CONTROL_OUTCOME_MODIFIER: Record<ControlBand, number> = {
  OBSERVER: 1.0,
  INFLUENCE: 1.5,
  CONTROL: 2.2
};

const GOVERNANCE_MODIFIER: Record<GovernanceCompetence, number> = {
  PROVEN: 0.15,
  MIXED: 0.00,
  PRIOR_FAILURE: -0.20,
  FRAUD_BREACH: -0.50
};

const IPO_GOVERNANCE_MULTIPLIER = {
  CLEAN: 1.05,
  MIXED: 1.00,
  STRESSED: 0.85
};

const IPO_LOCK_UP_DAYS = {
  CONTROL: { min: 180, max: 360 },
  MINORITY: { min: 90, max: 180 }
};

const EARLY_EXIT_PENALTY = 0.30; // 30% discount

const CONTAGION_RATES = {
  DIRECT: 0.15,
  INDIRECT: 0.05
};

// ============================================================
// STATE
// ============================================================

const dealRegistry: Map<string, PrivateEquityDeal> = new Map();
const capitalCallRegistry: Map<string, CapitalCall[]> = new Map();
const eventRegistry: Map<string, PEEvent[]> = new Map();
const reputationRegistry: Map<string, HouseReputation> = new Map();
const replayRegistry: Map<string, ReplayRecord> = new Map();
const houseAffiliations: Map<string, { direct: string[]; indirect: string[] }> = new Map();

let observationCallback: ((event: string, data: any) => void) | null = null;

// ============================================================
// OBSERVATION
// ============================================================

export function setObservationCallback(cb: (event: string, data: any) => void): void {
  observationCallback = cb;
}

function logObservation(event: EventType, data: any): void {
  const details = JSON.stringify(data);
  record('PRIVATE_EQUITY', event, details);
  if (observationCallback) {
    observationCallback(event, data);
  }
}

function recordEvent(dealId: string, eventType: string, actorId: string, actorRole: string, details: Record<string, any>): void {
  const event: PEEvent = {
    id: uuidv4(),
    dealId,
    eventType,
    timestamp: new Date().toISOString(),
    actorId,
    actorRole,
    details,
    immutable: true
  };
  
  if (!eventRegistry.has(dealId)) {
    eventRegistry.set(dealId, []);
  }
  eventRegistry.get(dealId)!.push(event);
}

// ============================================================
// CONTROL BAND CALCULATION
// ============================================================

export function calculateControlBand(ownershipPercent: number): ControlBand {
  if (ownershipPercent >= 51) return 'CONTROL';
  if (ownershipPercent >= 20) return 'INFLUENCE';
  return 'OBSERVER';
}

// ============================================================
// ROLE GATING (THREE-PLANE GOVERNANCE)
// ============================================================

function validateDraftRole(role: string): boolean {
  const cLevelRoles = ['CPO', 'CRO', 'CLO', 'CGO', 'CEO'];
  return cLevelRoles.includes(role);
}

function validateApprovalRole(role: string): boolean {
  return role === 'AGENCY_OWNER';
}

function validateExecutionRole(role: string): boolean {
  return role === 'SENIOR_PARTNER';
}

function validateAnalystRole(role: string): boolean {
  return role === 'ANALYST' || validateDraftRole(role) || validateApprovalRole(role) || validateExecutionRole(role);
}

// ============================================================
// DEAL CREATION (ROLE-GATED)
// ============================================================

export function draftDeal(
  entityName: string,
  instrumentType: InstrumentType,
  ownershipPercent: number,
  totalCommitment: number,
  lockUpYears: number,
  houseId: string,
  drafterRole: string,
  drafterId: string,
  governanceCompetence: GovernanceCompetence = 'MIXED'
): { success: boolean; dealId?: string; error?: string } {
  if (!validateDraftRole(drafterRole)) {
    throw new CrossPlaneViolation('Only C-Level executives can draft PE deals');
  }
  
  const lockUpRange = LOCK_UP_YEARS[instrumentType];
  if (lockUpYears < lockUpRange.min || lockUpYears > lockUpRange.max) {
    return { 
      success: false, 
      error: `Lock-up for ${instrumentType} must be ${lockUpRange.min}-${lockUpRange.max} years` 
    };
  }
  
  if (ownershipPercent <= 0 || ownershipPercent > 100) {
    return { success: false, error: 'Ownership must be 1-100%' };
  }
  
  if (totalCommitment <= 0) {
    return { success: false, error: 'Total commitment must be positive' };
  }
  
  const startDate = new Date();
  const lockUpEndDate = new Date(startDate);
  lockUpEndDate.setFullYear(lockUpEndDate.getFullYear() + lockUpYears);
  
  const controlBand = calculateControlBand(ownershipPercent);
  
  const deal: PrivateEquityDeal = {
    id: uuidv4(),
    entityName,
    instrumentType,
    state: 'DRAFT',
    ownershipPercent,
    controlBand,
    totalCommitment,
    capitalCalled: 0,
    capitalRemaining: totalCommitment,
    lockUpYears,
    lockUpEndDate: lockUpEndDate.toISOString(),
    startDate: startDate.toISOString(),
    governanceCompetence,
    houseId,
    draftedBy: drafterId,
    approvedBy: null,
    missedCapitalCalls: 0,
    stressEvents: 0,
    exitType: null,
    exitValuation: null,
    netReturn: null,
    lastValuation: totalCommitment,
    valuationDate: startDate.toISOString(),
    ipoEligible: false,
    profitablePeriods: 0,
    hasLegalActions: false,
    hasCGOFlags: false,
    hasAuditorObjections: false
  };
  
  dealRegistry.set(deal.id, deal);
  capitalCallRegistry.set(deal.id, []);
  eventRegistry.set(deal.id, []);
  
  recordEvent(deal.id, 'DEAL_DRAFTED', drafterId, drafterRole, {
    entityName,
    instrumentType,
    ownershipPercent,
    totalCommitment,
    lockUpYears
  });
  
  logObservation('PE_DEAL_DRAFTED', {
    dealId: deal.id,
    entityName,
    instrumentType,
    houseId
  });
  
  return { success: true, dealId: deal.id };
}

export function approveDeal(
  dealId: string,
  approverRole: string,
  approverId: string
): { success: boolean; error?: string } {
  if (!validateApprovalRole(approverRole)) {
    throw new CrossPlaneViolation('Only Agency Owner can approve PE deals');
  }
  
  const deal = dealRegistry.get(dealId);
  if (!deal) {
    return { success: false, error: 'Deal not found' };
  }
  
  if (deal.state !== 'DRAFT') {
    return { success: false, error: 'Deal is not in draft state' };
  }
  
  deal.approvedBy = approverId;
  deal.state = 'APPROVED';
  
  recordEvent(deal.id, 'DEAL_APPROVED', approverId, approverRole, {});
  
  logObservation('PE_DEAL_APPROVED', {
    dealId,
    houseId: deal.houseId
  });
  
  return { success: true };
}

export function vetoDeal(
  dealId: string,
  vetoerRole: string,
  reason: string
): { success: boolean; error?: string } {
  if (vetoerRole !== 'CGO') {
    throw new CrossPlaneViolation('Only CGO can veto PE deals');
  }
  
  const deal = dealRegistry.get(dealId);
  if (!deal) {
    return { success: false, error: 'Deal not found' };
  }
  
  if (deal.state === 'EXITED' || deal.state === 'FAILED') {
    return { success: false, error: 'Cannot veto completed deal' };
  }
  
  recordEvent(deal.id, 'DEAL_VETOED', 'cgo', 'CGO', { reason });
  
  dealRegistry.delete(dealId);
  capitalCallRegistry.delete(dealId);
  
  logObservation('PE_DEAL_VETOED', {
    dealId,
    reason
  });
  
  return { success: true };
}

export function activateDeal(
  dealId: string,
  executorRole: string
): { success: boolean; error?: string } {
  if (!validateExecutionRole(executorRole)) {
    throw new CrossPlaneViolation('Only Senior Partner can activate PE deals');
  }
  
  const deal = dealRegistry.get(dealId);
  if (!deal) {
    return { success: false, error: 'Deal not found' };
  }
  
  if (deal.state !== 'APPROVED') {
    return { success: false, error: 'Deal must be approved before activation' };
  }
  
  deal.state = 'ACTIVE';
  deal.startDate = new Date().toISOString();
  
  const lockUpEndDate = new Date();
  lockUpEndDate.setFullYear(lockUpEndDate.getFullYear() + deal.lockUpYears);
  deal.lockUpEndDate = lockUpEndDate.toISOString();
  
  recordEvent(deal.id, 'DEAL_ACTIVATED', 'sp', 'SENIOR_PARTNER', {});
  
  logObservation('PE_STATE_TRANSITION', {
    dealId,
    from: 'APPROVED',
    to: 'ACTIVE'
  });
  
  return { success: true };
}

// ============================================================
// CAPITAL CALLS
// ============================================================

export function issueCapitalCall(
  dealId: string,
  amount: number,
  dueDate: string,
  executorRole: string
): { success: boolean; callId?: string; error?: string } {
  if (!validateExecutionRole(executorRole)) {
    throw new CrossPlaneViolation('Only Senior Partner can issue capital calls');
  }
  
  const deal = dealRegistry.get(dealId);
  if (!deal) {
    return { success: false, error: 'Deal not found' };
  }
  
  if (deal.state !== 'ACTIVE' && deal.state !== 'STRESSED') {
    return { success: false, error: 'Deal must be active to issue capital calls' };
  }
  
  if (amount > deal.capitalRemaining) {
    return { success: false, error: 'Call amount exceeds remaining commitment' };
  }
  
  const calls = capitalCallRegistry.get(dealId) || [];
  
  const call: CapitalCall = {
    id: uuidv4(),
    dealId,
    amount,
    dueDate,
    paidDate: null,
    paid: false,
    callNumber: calls.length + 1
  };
  
  calls.push(call);
  capitalCallRegistry.set(dealId, calls);
  
  recordEvent(dealId, 'CAPITAL_CALL_ISSUED', 'sp', 'SENIOR_PARTNER', {
    callId: call.id,
    amount,
    dueDate,
    callNumber: call.callNumber
  });
  
  logObservation('PE_CAPITAL_CALLED', {
    dealId,
    callId: call.id,
    amount
  });
  
  return { success: true, callId: call.id };
}

export function payCapitalCall(
  callId: string,
  dealId: string
): { success: boolean; error?: string } {
  const calls = capitalCallRegistry.get(dealId);
  if (!calls) {
    return { success: false, error: 'No capital calls found' };
  }
  
  const call = calls.find(c => c.id === callId);
  if (!call) {
    return { success: false, error: 'Capital call not found' };
  }
  
  if (call.paid) {
    return { success: false, error: 'Capital call already paid' };
  }
  
  const deal = dealRegistry.get(dealId);
  if (!deal) {
    return { success: false, error: 'Deal not found' };
  }
  
  call.paid = true;
  call.paidDate = new Date().toISOString();
  
  deal.capitalCalled += call.amount;
  deal.capitalRemaining -= call.amount;
  
  recordEvent(dealId, 'CAPITAL_CALL_PAID', 'investor', 'INVESTOR', {
    callId,
    amount: call.amount
  });
  
  return { success: true };
}

export function missCapitalCall(
  callId: string,
  dealId: string
): { success: boolean; dilutionApplied?: number; error?: string } {
  const calls = capitalCallRegistry.get(dealId);
  if (!calls) {
    return { success: false, error: 'No capital calls found' };
  }
  
  const call = calls.find(c => c.id === callId);
  if (!call) {
    return { success: false, error: 'Capital call not found' };
  }
  
  if (call.paid) {
    return { success: false, error: 'Capital call already paid' };
  }
  
  const deal = dealRegistry.get(dealId);
  if (!deal) {
    return { success: false, error: 'Deal not found' };
  }
  
  deal.missedCapitalCalls++;
  
  const dilutionRate = 0.05 * deal.missedCapitalCalls; // 5% per miss
  const previousOwnership = deal.ownershipPercent;
  deal.ownershipPercent = Math.max(0, deal.ownershipPercent * (1 - dilutionRate));
  deal.controlBand = calculateControlBand(deal.ownershipPercent);
  
  recordEvent(dealId, 'CAPITAL_CALL_MISSED', 'investor', 'INVESTOR', {
    callId,
    amount: call.amount,
    missCount: deal.missedCapitalCalls
  });
  
  logObservation('PE_CAPITAL_MISSED', {
    dealId,
    callId,
    missCount: deal.missedCapitalCalls
  });
  
  logObservation('PE_OWNERSHIP_DILUTED', {
    dealId,
    previousOwnership,
    newOwnership: deal.ownershipPercent,
    previousControlBand: calculateControlBand(previousOwnership),
    newControlBand: deal.controlBand
  });
  
  if (deal.missedCapitalCalls >= 3) {
    recordStressEvent(dealId, 'Multiple missed capital calls');
  }
  
  return { success: true, dilutionApplied: dilutionRate };
}

// ============================================================
// STRESS & FAILURE STATE MACHINE
// ============================================================

export function recordStressEvent(
  dealId: string,
  eventDescription: string
): { success: boolean; newState?: DealState; error?: string } {
  const deal = dealRegistry.get(dealId);
  if (!deal) {
    return { success: false, error: 'Deal not found' };
  }
  
  if (deal.state === 'FAILED' || deal.state === 'EXITED') {
    return { success: false, error: 'Deal already resolved' };
  }
  
  deal.stressEvents++;
  
  const previousState = deal.state;
  let newState: DealState = deal.state;
  
  if (deal.stressEvents === 1 && deal.state === 'ACTIVE') {
    newState = 'STRESSED';
  } else if (deal.stressEvents === 2) {
    newState = 'DISTRESSED';
  } else if (deal.stressEvents >= 3) {
    newState = 'FAILED';
  }
  
  if (newState !== previousState) {
    deal.state = newState;
    
    recordEvent(dealId, 'STATE_TRANSITION', 'system', 'SYSTEM', {
      from: previousState,
      to: newState,
      trigger: eventDescription
    });
    
    logObservation('PE_STATE_TRANSITION', {
      dealId,
      from: previousState,
      to: newState,
      stressEvents: deal.stressEvents
    });
  }
  
  if (newState === 'FAILED') {
    return triggerFailure(dealId);
  }
  
  return { success: true, newState };
}

function triggerFailure(dealId: string): { success: boolean; newState: DealState; error?: string } {
  const deal = dealRegistry.get(dealId);
  if (!deal) {
    return { success: false, newState: 'ACTIVE', error: 'Deal not found' };
  }
  
  deal.state = 'FAILED';
  deal.recoveryRate = RECOVERY_RATES[deal.instrumentType];
  deal.exitValuation = deal.lastValuation * deal.recoveryRate;
  deal.netReturn = calculateNetReturn(deal);
  
  recordEvent(dealId, 'FAILURE_DECLARED', 'system', 'SYSTEM', {
    recoveryRate: deal.recoveryRate,
    exitValuation: deal.exitValuation
  });
  
  logObservation('PE_FAILURE_DECLARED', {
    dealId,
    instrumentType: deal.instrumentType,
    recoveryRate: deal.recoveryRate
  });
  
  triggerReputationContagion(deal.houseId, 'FORCED_LIQUIDATION', deal.ownershipPercent, true);
  
  return { success: true, newState: 'FAILED' };
}

// ============================================================
// RETURN CALCULATION (EVENT-BASED)
// ============================================================

export function calculateNetReturn(deal: PrivateEquityDeal): number {
  if (!deal.exitValuation) return 0;
  
  const ownershipValue = deal.exitValuation * (deal.ownershipPercent / 100);
  const controlPremium = (CONTROL_OUTCOME_MODIFIER[deal.controlBand] - 1) * ownershipValue;
  const governanceAdjustment = GOVERNANCE_MODIFIER[deal.governanceCompetence] * ownershipValue;
  
  let failureCosts = 0;
  if (deal.state === 'FAILED') {
    failureCosts = deal.capitalCalled * 0.10; // 10% failure cost
  }
  
  const netReturn = ownershipValue - deal.capitalCalled - failureCosts + controlPremium + governanceAdjustment;
  
  return Math.round(netReturn * 100) / 100;
}

export function updateValuation(
  dealId: string,
  newValuation: number,
  executorRole: string
): { success: boolean; error?: string } {
  if (!validateExecutionRole(executorRole)) {
    throw new CrossPlaneViolation('Only Senior Partner can update valuations');
  }
  
  const deal = dealRegistry.get(dealId);
  if (!deal) {
    return { success: false, error: 'Deal not found' };
  }
  
  if (deal.state === 'FAILED' || deal.state === 'EXITED') {
    return { success: false, error: 'Cannot update resolved deal valuation' };
  }
  
  deal.lastValuation = newValuation;
  deal.valuationDate = new Date().toISOString();
  
  recordEvent(dealId, 'VALUATION_UPDATE', 'sp', 'SENIOR_PARTNER', {
    newValuation,
    previousValuation: deal.lastValuation
  });
  
  return { success: true };
}

// ============================================================
// EARLY EXIT (PENALIZED)
// ============================================================

export function attemptEarlyExit(
  dealId: string,
  executorRole: string
): { success: boolean; penalizedValue?: number; error?: string } {
  if (!validateExecutionRole(executorRole)) {
    throw new CrossPlaneViolation('Only Senior Partner can execute exits');
  }
  
  const deal = dealRegistry.get(dealId);
  if (!deal) {
    return { success: false, error: 'Deal not found' };
  }
  
  if (deal.state === 'FAILED' || deal.state === 'EXITED') {
    return { success: false, error: 'Deal already resolved' };
  }
  
  const now = new Date();
  const lockUpEnd = new Date(deal.lockUpEndDate);
  
  if (now >= lockUpEnd) {
    return { success: false, error: 'Lock-up has expired, use normal exit' };
  }
  
  const penalizedValue = deal.lastValuation * (1 - EARLY_EXIT_PENALTY);
  
  deal.exitType = 'WIND_DOWN';
  deal.exitValuation = penalizedValue;
  deal.state = 'EXITED';
  deal.netReturn = calculateNetReturn(deal);
  
  recordEvent(dealId, 'EARLY_EXIT', 'sp', 'SENIOR_PARTNER', {
    originalValue: deal.lastValuation,
    penalizedValue,
    penaltyRate: EARLY_EXIT_PENALTY
  });
  
  logObservation('PE_EARLY_EXIT_ATTEMPTED', {
    dealId,
    penaltyApplied: EARLY_EXIT_PENALTY
  });
  
  triggerReputationContagion(deal.houseId, 'EARLY_EXIT', deal.ownershipPercent, false);
  
  return { success: true, penalizedValue };
}

// ============================================================
// IPO CONVERSION
// ============================================================

export function checkIPOEligibility(dealId: string): {
  eligible: boolean;
  failures: string[];
} {
  const deal = dealRegistry.get(dealId);
  if (!deal) {
    return { eligible: false, failures: ['Deal not found'] };
  }
  
  const failures: string[] = [];
  
  // Operational gates
  if (deal.profitablePeriods < 3) {
    failures.push('Requires 3+ consecutive profitable periods');
  }
  
  // Governance gates
  if (deal.hasLegalActions) {
    failures.push('Unresolved legal actions');
  }
  if (deal.hasCGOFlags) {
    failures.push('Active CGO ethics flags');
  }
  if (deal.hasAuditorObjections) {
    failures.push('Unresolved auditor objections');
  }
  
  // State gates
  if (deal.state === 'STRESSED' || deal.state === 'DISTRESSED') {
    failures.push('Deal in stressed/distressed state');
  }
  if (deal.state === 'FAILED' || deal.state === 'EXITED') {
    failures.push('Deal already resolved');
  }
  
  // Lock-up gate
  const now = new Date();
  const lockUpEnd = new Date(deal.lockUpEndDate);
  if (now < lockUpEnd) {
    failures.push('Lock-up period not expired');
  }
  
  return {
    eligible: failures.length === 0,
    failures
  };
}

export function initiateIPO(
  dealId: string,
  privateExitValuation: number,
  marketSentimentModifier: number,
  sectorVolatilityDiscount: number,
  executorRole: string
): { success: boolean; ipoValuation?: number; error?: string } {
  if (!validateExecutionRole(executorRole)) {
    throw new CrossPlaneViolation('Only Senior Partner can initiate IPO');
  }
  
  const deal = dealRegistry.get(dealId);
  if (!deal) {
    return { success: false, error: 'Deal not found' };
  }
  
  const eligibility = checkIPOEligibility(dealId);
  if (!eligibility.eligible) {
    logObservation('PE_IPO_BLOCKED', {
      dealId,
      failures: eligibility.failures
    });
    
    triggerReputationContagion(deal.houseId, 'IPO_FAILURE', deal.ownershipPercent, true);
    
    return { success: false, error: `IPO blocked: ${eligibility.failures.join(', ')}` };
  }
  
  // Calculate IPO valuation
  let governanceMultiplier: number;
  if (deal.stressEvents === 0 && deal.governanceCompetence === 'PROVEN') {
    governanceMultiplier = IPO_GOVERNANCE_MULTIPLIER.CLEAN;
  } else if (deal.stressEvents > 0 || deal.governanceCompetence === 'PRIOR_FAILURE') {
    governanceMultiplier = IPO_GOVERNANCE_MULTIPLIER.STRESSED;
  } else {
    governanceMultiplier = IPO_GOVERNANCE_MULTIPLIER.MIXED;
  }
  
  let ipoValuation = privateExitValuation * marketSentimentModifier * governanceMultiplier * (1 - sectorVolatilityDiscount);
  
  // Narrative overextension check
  if (privateExitValuation > deal.capitalCalled * 10) {
    ipoValuation *= 0.90; // -10% hard cut
  }
  
  deal.exitType = 'IPO';
  deal.exitValuation = ipoValuation;
  deal.state = 'EXITED';
  deal.netReturn = calculateNetReturn(deal);
  
  recordEvent(dealId, 'IPO_COMPLETED', 'sp', 'SENIOR_PARTNER', {
    privateExitValuation,
    ipoValuation,
    governanceMultiplier,
    marketSentimentModifier
  });
  
  logObservation('PE_IPO_INITIATED', { dealId });
  logObservation('PE_IPO_COMPLETED', {
    dealId,
    ipoValuation,
    netReturn: deal.netReturn
  });
  
  return { success: true, ipoValuation };
}

// ============================================================
// ACQUISITION (NON-IPO) RESOLUTION
// ============================================================

export type AcquisitionType = 'STRATEGIC' | 'FINANCIAL' | 'DISTRESSED';

export function executeAcquisition(
  dealId: string,
  acquisitionType: AcquisitionType,
  salePrice: number,
  transactionCosts: number,
  executorRole: string
): { success: boolean; netProceeds?: number; reputationEffect?: string; error?: string } {
  if (!validateExecutionRole(executorRole)) {
    throw new CrossPlaneViolation('Only Senior Partner can execute acquisitions');
  }
  
  const deal = dealRegistry.get(dealId);
  if (!deal) {
    return { success: false, error: 'Deal not found' };
  }
  
  if (deal.state === 'EXITED' || deal.state === 'FAILED') {
    return { success: false, error: 'Deal already resolved' };
  }
  
  // Lock-up check for non-distressed
  const now = new Date();
  const lockUpEnd = new Date(deal.lockUpEndDate);
  if (now < lockUpEnd && acquisitionType !== 'DISTRESSED') {
    return { success: false, error: 'Lock-up period not expired' };
  }
  
  let failurePenalties = 0;
  let controlPremium = 0;
  let reputationEffect: string;
  
  if (deal.controlBand === 'CONTROL') {
    controlPremium = salePrice * 0.10; // 10% control premium
  }
  
  if (acquisitionType === 'DISTRESSED') {
    failurePenalties = salePrice * 0.25;
    reputationEffect = 'SEVERE_MINUS';
    triggerReputationContagion(deal.houseId, 'DISTRESSED_SALE', deal.ownershipPercent, true);
  } else if (salePrice < deal.capitalCalled) {
    reputationEffect = 'MINUS';
    triggerReputationContagion(deal.houseId, 'DISCOUNT_SALE', deal.ownershipPercent, false);
  } else if (salePrice > deal.capitalCalled * 1.5) {
    reputationEffect = 'PLUS';
    recoverReputation(deal.houseId, 'PREMIUM_SALE');
  } else {
    reputationEffect = 'NEUTRAL';
  }
  
  const netProceeds = salePrice - transactionCosts - failurePenalties + controlPremium;
  
  const exitTypeMap: Record<AcquisitionType, ExitType> = {
    STRATEGIC: 'ACQUISITION_STRATEGIC',
    FINANCIAL: 'ACQUISITION_FINANCIAL',
    DISTRESSED: 'ACQUISITION_DISTRESSED'
  };
  
  deal.exitType = exitTypeMap[acquisitionType];
  deal.exitValuation = netProceeds;
  deal.state = 'EXITED';
  deal.netReturn = netProceeds - deal.capitalCalled;
  
  recordEvent(dealId, 'ACQUISITION_COMPLETED', 'sp', 'SENIOR_PARTNER', {
    acquisitionType,
    salePrice,
    transactionCosts,
    netProceeds
  });
  
  logObservation('PE_ACQUISITION_COMPLETED', {
    dealId,
    acquisitionType,
    netProceeds,
    reputationEffect
  });
  
  return { success: true, netProceeds, reputationEffect };
}

// ============================================================
// REPUTATION CONTAGION
// ============================================================

export function initializeHouseReputation(houseId: string): void {
  if (!reputationRegistry.has(houseId)) {
    reputationRegistry.set(houseId, {
      houseId,
      capital: 100,
      governance: 100,
      ethical: 100,
      lastUpdated: new Date().toISOString()
    });
  }
}

export function setHouseAffiliations(
  houseId: string,
  directAffiliates: string[],
  indirectAffiliates: string[]
): void {
  houseAffiliations.set(houseId, {
    direct: directAffiliates,
    indirect: indirectAffiliates
  });
}

export function triggerReputationContagion(
  originHouseId: string,
  triggerType: string,
  ownershipPercent: number,
  isPublic: boolean
): void {
  initializeHouseReputation(originHouseId);
  
  const origin = reputationRegistry.get(originHouseId)!;
  const severityMultiplier = (ownershipPercent / 100) * (isPublic ? 1.5 : 1.0);
  
  const damageAmount = 10 * severityMultiplier;
  
  origin.capital = Math.max(0, origin.capital - damageAmount);
  origin.governance = Math.max(0, origin.governance - damageAmount);
  origin.ethical = Math.max(0, origin.ethical - damageAmount * 0.5);
  origin.lastUpdated = new Date().toISOString();
  
  const affiliations = houseAffiliations.get(originHouseId);
  if (affiliations) {
    for (const directId of affiliations.direct) {
      initializeHouseReputation(directId);
      const direct = reputationRegistry.get(directId)!;
      direct.capital = Math.max(0, direct.capital - damageAmount * CONTAGION_RATES.DIRECT);
      direct.governance = Math.max(0, direct.governance - damageAmount * CONTAGION_RATES.DIRECT);
      direct.lastUpdated = new Date().toISOString();
    }
    
    for (const indirectId of affiliations.indirect) {
      initializeHouseReputation(indirectId);
      const indirect = reputationRegistry.get(indirectId)!;
      indirect.capital = Math.max(0, indirect.capital - damageAmount * CONTAGION_RATES.INDIRECT);
      indirect.lastUpdated = new Date().toISOString();
    }
  }
  
  logObservation('REPUTATION_CONTAGION_TRIGGERED', {
    originHouseId,
    triggerType,
    severityMultiplier,
    damageAmount
  });
}

export function recoverReputation(
  houseId: string,
  recoveryType: string
): void {
  initializeHouseReputation(houseId);
  
  const house = reputationRegistry.get(houseId)!;
  
  let recoveryAmount: number;
  switch (recoveryType) {
    case 'IPO_SUCCESS':
      recoveryAmount = 15;
      break;
    case 'PREMIUM_SALE':
      recoveryAmount = 10;
      break;
    case 'CLEAN_GOVERNANCE_STREAK':
      recoveryAmount = 5;
      break;
    default:
      recoveryAmount = 3;
  }
  
  house.capital = Math.min(100, house.capital + recoveryAmount);
  house.governance = Math.min(100, house.governance + recoveryAmount);
  house.ethical = Math.min(100, house.ethical + recoveryAmount * 0.5);
  house.lastUpdated = new Date().toISOString();
  
  logObservation('REPUTATION_RECOVERED', {
    houseId,
    recoveryType,
    recoveryAmount
  });
}

export function getHouseReputation(houseId: string): HouseReputation | undefined {
  return reputationRegistry.get(houseId);
}

// ============================================================
// STRESS TESTS
// ============================================================

export function runStressTest(
  dealId: string,
  scenario: StressScenario,
  analystRole: string
): { success: boolean; result?: StressTestResult; error?: string } {
  if (!validateAnalystRole(analystRole)) {
    return { success: false, error: 'Insufficient permissions for stress testing' };
  }
  
  const deal = dealRegistry.get(dealId);
  if (!deal) {
    return { success: false, error: 'Deal not found' };
  }
  
  let survivalProbability: number;
  let expectedDilution: number;
  let reputationDamage: number;
  let recoveryHorizonYears: number;
  
  switch (scenario) {
    case 'CAPITAL_DROUGHT':
      survivalProbability = deal.controlBand === 'CONTROL' ? 0.70 : 0.50;
      expectedDilution = 0.35;
      reputationDamage = 15;
      recoveryHorizonYears = 3;
      break;
      
    case 'REGULATORY_SHOCK':
      survivalProbability = deal.instrumentType === 'BUYOUT' ? 0.75 : 0.45;
      expectedDilution = 0.15;
      reputationDamage = 25;
      recoveryHorizonYears = 4;
      break;
      
    case 'LEADERSHIP_FAILURE':
      survivalProbability = deal.governanceCompetence === 'PROVEN' ? 0.65 : 0.35;
      expectedDilution = 0.20;
      reputationDamage = 20;
      recoveryHorizonYears = 2;
      break;
      
    case 'REPUTATION_COLLAPSE':
      survivalProbability = 0.30;
      expectedDilution = 0.40;
      reputationDamage = 50;
      recoveryHorizonYears = 5;
      break;
  }
  
  // Adjust for house reputation
  const houseRep = reputationRegistry.get(deal.houseId);
  if (houseRep && houseRep.governance < 50) {
    survivalProbability *= 0.8;
  }
  
  const blocked = survivalProbability < 0.40;
  
  const result: StressTestResult = {
    scenarioType: scenario,
    survivalProbability,
    expectedDilution,
    reputationDamage,
    recoveryHorizonYears,
    blocked
  };
  
  recordEvent(dealId, 'STRESS_TEST_RUN', 'analyst', analystRole, {
    scenario,
    result
  });
  
  logObservation('PE_STRESS_TEST_RUN', {
    dealId,
    scenario,
    survivalProbability,
    blocked
  });
  
  return { success: true, result };
}

export function runAllStressTests(
  dealId: string,
  analystRole: string
): { success: boolean; results?: StressTestResult[]; anyBlocked?: boolean; error?: string } {
  const scenarios: StressScenario[] = [
    'CAPITAL_DROUGHT',
    'REGULATORY_SHOCK',
    'LEADERSHIP_FAILURE',
    'REPUTATION_COLLAPSE'
  ];
  
  const results: StressTestResult[] = [];
  let anyBlocked = false;
  
  for (const scenario of scenarios) {
    const testResult = runStressTest(dealId, scenario, analystRole);
    if (testResult.success && testResult.result) {
      results.push(testResult.result);
      if (testResult.result.blocked) {
        anyBlocked = true;
      }
    }
  }
  
  return { success: true, results, anyBlocked };
}

// ============================================================
// HISTORICAL REPLAY
// ============================================================

export function accessReplay(
  dealId: string,
  accessorRole: string
): { success: boolean; replay?: ReplayRecord; error?: string } {
  if (!validateAnalystRole(accessorRole)) {
    return { success: false, error: 'Insufficient permissions for replay access' };
  }
  
  const deal = dealRegistry.get(dealId);
  if (!deal) {
    return { success: false, error: 'Deal not found' };
  }
  
  if (deal.state !== 'FAILED' && deal.state !== 'EXITED') {
    return { success: false, error: 'Replay only available for resolved deals' };
  }
  
  const events = eventRegistry.get(dealId) || [];
  
  const causalMarkers: string[] = [];
  let pointOfNoReturn: string | null = null;
  
  for (const event of events) {
    if (event.eventType === 'CAPITAL_CALL_MISSED' && event.details.missCount >= 2) {
      causalMarkers.push(`Missed capital call #${event.details.missCount}`);
    }
    if (event.eventType === 'STATE_TRANSITION' && event.details.to === 'DISTRESSED') {
      pointOfNoReturn = event.timestamp;
      causalMarkers.push('Entry into DISTRESSED state');
    }
    if (event.eventType === 'STRESS_TEST_RUN' && event.details.result?.blocked) {
      causalMarkers.push(`Stress test warning ignored: ${event.details.scenario}`);
    }
  }
  
  const replay: ReplayRecord = {
    dealId,
    events,
    causalMarkers,
    pointOfNoReturn,
    completed: false,
    unlockedBenefits: false
  };
  
  replayRegistry.set(dealId, replay);
  
  logObservation('PE_REPLAY_ACCESSED', {
    dealId,
    eventCount: events.length,
    causalMarkerCount: causalMarkers.length
  });
  
  return { success: true, replay };
}

export function completeReplay(dealId: string): { success: boolean; error?: string } {
  const replay = replayRegistry.get(dealId);
  if (!replay) {
    return { success: false, error: 'No replay in progress' };
  }
  
  replay.completed = true;
  replay.unlockedBenefits = true;
  
  return { success: true };
}

// ============================================================
// GOVERNANCE UPDATES
// ============================================================

export function recordProfitablePeriod(dealId: string): { success: boolean; error?: string } {
  const deal = dealRegistry.get(dealId);
  if (!deal) {
    return { success: false, error: 'Deal not found' };
  }
  
  deal.profitablePeriods++;
  
  if (deal.profitablePeriods >= 3) {
    deal.ipoEligible = true;
  }
  
  recordEvent(dealId, 'PROFITABLE_PERIOD', 'system', 'SYSTEM', {
    periodCount: deal.profitablePeriods
  });
  
  return { success: true };
}

export function setLegalActions(dealId: string, hasActions: boolean): void {
  const deal = dealRegistry.get(dealId);
  if (deal) deal.hasLegalActions = hasActions;
}

export function setCGOFlags(dealId: string, hasFlags: boolean): void {
  const deal = dealRegistry.get(dealId);
  if (deal) deal.hasCGOFlags = hasFlags;
}

export function setAuditorObjections(dealId: string, hasObjections: boolean): void {
  const deal = dealRegistry.get(dealId);
  if (deal) deal.hasAuditorObjections = hasObjections;
}

export function updateGovernanceCompetence(
  dealId: string,
  competence: GovernanceCompetence
): { success: boolean; error?: string } {
  const deal = dealRegistry.get(dealId);
  if (!deal) {
    return { success: false, error: 'Deal not found' };
  }
  
  deal.governanceCompetence = competence;
  
  logObservation('PE_GOVERNANCE_CHANGE', {
    dealId,
    newCompetence: competence
  });
  
  return { success: true };
}

// ============================================================
// STRUCTURAL ISOLATION
// ============================================================

export function attemptAffectWAV(dealId: string): never {
  throw new PrivateEquityIntegrityViolation('PE cannot affect WAV until IPO event');
}

export function attemptAffectAVE(dealId: string): never {
  throw new PrivateEquityIntegrityViolation('PE cannot affect AVE');
}

export function attemptAffectTAW(dealId: string): never {
  throw new PrivateEquityIntegrityViolation('PE cannot affect TAW');
}

export function attemptSecondaryTrade(dealId: string): never {
  throw new PrivateEquityIntegrityViolation('PE has no secondary market');
}

export function attemptMarkToMarket(dealId: string): never {
  throw new PrivateEquityIntegrityViolation('PE has no mark-to-market');
}

export function attemptArbitrage(dealId: string): never {
  throw new PrivateEquityIntegrityViolation('No PE arbitrage allowed');
}

// ============================================================
// QUERIES
// ============================================================

export function getDeal(dealId: string): PrivateEquityDeal | undefined {
  return dealRegistry.get(dealId);
}

export function getCapitalCalls(dealId: string): CapitalCall[] {
  return capitalCallRegistry.get(dealId) || [];
}

export function getEvents(dealId: string): PEEvent[] {
  return eventRegistry.get(dealId) || [];
}

export function getAllDeals(): PrivateEquityDeal[] {
  return Array.from(dealRegistry.values());
}

export function getDealsByHouse(houseId: string): PrivateEquityDeal[] {
  return Array.from(dealRegistry.values()).filter(d => d.houseId === houseId);
}

export function getActiveDeals(): PrivateEquityDeal[] {
  return Array.from(dealRegistry.values()).filter(d => 
    d.state === 'ACTIVE' || d.state === 'STRESSED' || d.state === 'DISTRESSED'
  );
}

export function validateStructuralIsolation(): {
  canAffectWAV: boolean;
  canAffectAVE: boolean;
  canAffectTAW: boolean;
  hasSecondaryMarket: boolean;
  hasMarkToMarket: boolean;
  allowsArbitrage: boolean;
} {
  return {
    canAffectWAV: false,
    canAffectAVE: false,
    canAffectTAW: false,
    hasSecondaryMarket: false,
    hasMarkToMarket: false,
    allowsArbitrage: false
  };
}

// ============================================================
// STATS
// ============================================================

export function getPEStats(): {
  totalDeals: number;
  activeDeals: number;
  stressedDeals: number;
  distressedDeals: number;
  failedDeals: number;
  exitedDeals: number;
  totalCapitalCommitted: number;
  totalCapitalCalled: number;
  byInstrumentType: Record<InstrumentType, number>;
} {
  const all = Array.from(dealRegistry.values());
  
  const byInstrumentType: Record<InstrumentType, number> = {
    BUYOUT: 0,
    GROWTH: 0,
    VENTURE: 0,
    DISTRESSED: 0
  };
  
  for (const deal of all) {
    byInstrumentType[deal.instrumentType]++;
  }
  
  return {
    totalDeals: all.length,
    activeDeals: all.filter(d => d.state === 'ACTIVE').length,
    stressedDeals: all.filter(d => d.state === 'STRESSED').length,
    distressedDeals: all.filter(d => d.state === 'DISTRESSED').length,
    failedDeals: all.filter(d => d.state === 'FAILED').length,
    exitedDeals: all.filter(d => d.state === 'EXITED').length,
    totalCapitalCommitted: all.reduce((sum, d) => sum + d.totalCommitment, 0),
    totalCapitalCalled: all.reduce((sum, d) => sum + d.capitalCalled, 0),
    byInstrumentType
  };
}

// ============================================================
// RESET (TESTING)
// ============================================================

export function resetAll(): void {
  dealRegistry.clear();
  capitalCallRegistry.clear();
  eventRegistry.clear();
  reputationRegistry.clear();
  replayRegistry.clear();
  houseAffiliations.clear();
}
