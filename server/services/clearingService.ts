/**
 * DERIVATIVES CLEARING & COUNTERPARTY LAYER — NO TRADE EXISTS UNTIL IT CLEARS
 * 
 * This layer is the keystone. Without it, leverage becomes fiction.
 * Every derivative is a promise — promises must be collateralized.
 * 
 * Clearing exists to:
 * - Kill hidden leverage
 * - Prevent bilateral contagion
 * - Make risk visible early
 * 
 * It is deliberately boring — and lethal.
 */

import { v4 as uuidv4 } from 'uuid';
import { record, type EventType } from './observation/stenographer';

// ============================================================
// CUSTOM ERROR TYPES
// ============================================================

export class ClearingIntegrityViolation extends Error {
  constructor(message: string) {
    super(`CLEARING_INTEGRITY_VIOLATION: ${message}`);
    this.name = 'ClearingIntegrityViolation';
  }
}

export class MarginViolation extends Error {
  constructor(message: string) {
    super(`MARGIN_VIOLATION: ${message}`);
    this.name = 'MarginViolation';
  }
}

// ============================================================
// TYPES
// ============================================================

export type ClearingState = 'CLEAR' | 'MARGIN_STRESSED' | 'DEFAULT_RISK' | 'COUNTERPARTY_FAILURE' | 'RESOLUTION_COMPLETE';

export type CollateralType = 'CASH' | 'HIGH_GRADE_DEBT' | 'WAV_ASSETS';

export interface Counterparty {
  id: string;
  name: string;
  houseId: string;
  state: ClearingState;
  creditScore: number; // 0-100
  marginMultiplier: number; // 1.0 = standard, higher = more margin required
  tradeSizeCeiling: number;
  totalExposure: number;
  initialMargin: number;
  variationMargin: number;
  collateralPosted: number;
  collateralType: CollateralType;
  haircut: number;
  reputationScore: number;
  missedMarginCalls: number;
  createdAt: string;
}

export interface ClearedTrade {
  id: string;
  counterpartyAId: string;
  counterpartyBId: string;
  instrumentType: string;
  notionalValue: number;
  initialMarginA: number;
  initialMarginB: number;
  variationMarginA: number;
  variationMarginB: number;
  clearedAt: string;
  settledAt: string | null;
  state: 'PENDING' | 'CLEARED' | 'MARGIN_CALL' | 'DEFAULTED' | 'SETTLED';
}

export interface MarginCall {
  id: string;
  counterpartyId: string;
  tradeId: string;
  amount: number;
  dueDate: string;
  paidDate: string | null;
  paid: boolean;
}

export interface DefaultFund {
  totalCapital: number;
  availableCapital: number;
  contributions: Map<string, number>;
  tapCount: number;
}

export interface ClearingEvent {
  id: string;
  entityId: string;
  eventType: string;
  timestamp: string;
  details: Record<string, any>;
  immutable: true;
}

// ============================================================
// CANONICAL TABLES (LOCKED)
// ============================================================

const BASE_INITIAL_MARGIN_RATE = 0.10; // 10%
const BASE_VARIATION_MARGIN_RATE = 0.05; // 5%

const HAIRCUTS: Record<CollateralType, number> = {
  CASH: 0,
  HIGH_GRADE_DEBT: 0.05,
  WAV_ASSETS: 0.15
};

const MARGIN_THRESHOLDS = {
  WARNING: 0.80,
  STRESSED: 0.90,
  DEFAULT: 0.95
};

const DEFAULT_WATERFALL_STEPS = [
  'VARIATION_MARGIN_SEIZED',
  'INITIAL_MARGIN_SEIZED',
  'DEFAULT_FUND_TAPPED',
  'POSITIONS_AUCTIONED',
  'LOSSES_SOCIALIZED'
];

// ============================================================
// STATE
// ============================================================

const counterpartyRegistry: Map<string, Counterparty> = new Map();
const tradeRegistry: Map<string, ClearedTrade> = new Map();
const marginCallRegistry: Map<string, MarginCall[]> = new Map();
const eventRegistry: Map<string, ClearingEvent[]> = new Map();

const defaultFund: DefaultFund = {
  totalCapital: 0,
  availableCapital: 0,
  contributions: new Map(),
  tapCount: 0
};

let observationCallback: ((event: string, data: any) => void) | null = null;

// ============================================================
// OBSERVATION
// ============================================================

export function setObservationCallback(cb: (event: string, data: any) => void): void {
  observationCallback = cb;
}

function logObservation(event: EventType, data: any): void {
  const details = JSON.stringify(data);
  record('CLEARING', event, details);
  if (observationCallback) {
    observationCallback(event, data);
  }
}

function recordEvent(entityId: string, eventType: string, details: Record<string, any>): void {
  const event: ClearingEvent = {
    id: uuidv4(),
    entityId,
    eventType,
    timestamp: new Date().toISOString(),
    details,
    immutable: true
  };
  
  if (!eventRegistry.has(entityId)) {
    eventRegistry.set(entityId, []);
  }
  eventRegistry.get(entityId)!.push(event);
}

// ============================================================
// COUNTERPARTY REGISTRATION
// ============================================================

export function registerCounterparty(
  name: string,
  houseId: string,
  initialCreditScore: number,
  initialCollateral: number,
  collateralType: CollateralType
): { success: boolean; counterpartyId?: string; error?: string } {
  if (initialCreditScore < 0 || initialCreditScore > 100) {
    return { success: false, error: 'Credit score must be 0-100' };
  }
  
  if (initialCollateral <= 0) {
    return { success: false, error: 'Initial collateral must be positive' };
  }
  
  const haircut = HAIRCUTS[collateralType];
  const effectiveCollateral = initialCollateral * (1 - haircut);
  
  const counterparty: Counterparty = {
    id: uuidv4(),
    name,
    houseId,
    state: 'CLEAR',
    creditScore: initialCreditScore,
    marginMultiplier: calculateMarginMultiplier(initialCreditScore),
    tradeSizeCeiling: effectiveCollateral * 10,
    totalExposure: 0,
    initialMargin: 0,
    variationMargin: 0,
    collateralPosted: initialCollateral,
    collateralType,
    haircut,
    reputationScore: 100,
    missedMarginCalls: 0,
    createdAt: new Date().toISOString()
  };
  
  counterpartyRegistry.set(counterparty.id, counterparty);
  marginCallRegistry.set(counterparty.id, []);
  eventRegistry.set(counterparty.id, []);
  
  defaultFund.contributions.set(counterparty.id, effectiveCollateral * 0.05);
  defaultFund.totalCapital += effectiveCollateral * 0.05;
  defaultFund.availableCapital = defaultFund.totalCapital;
  
  recordEvent(counterparty.id, 'COUNTERPARTY_REGISTERED', { name, creditScore: initialCreditScore });
  
  return { success: true, counterpartyId: counterparty.id };
}

function calculateMarginMultiplier(creditScore: number): number {
  if (creditScore >= 80) return 1.0;
  if (creditScore >= 60) return 1.2;
  if (creditScore >= 40) return 1.5;
  return 2.0;
}

// ============================================================
// TRADE CLEARING
// ============================================================

export function clearTrade(
  counterpartyAId: string,
  counterpartyBId: string,
  instrumentType: string,
  notionalValue: number
): { success: boolean; tradeId?: string; error?: string } {
  const cpA = counterpartyRegistry.get(counterpartyAId);
  const cpB = counterpartyRegistry.get(counterpartyBId);
  
  if (!cpA || !cpB) {
    return { success: false, error: 'Counterparty not found' };
  }
  
  if (cpA.state === 'COUNTERPARTY_FAILURE' || cpB.state === 'COUNTERPARTY_FAILURE') {
    return { success: false, error: 'Cannot clear with failed counterparty' };
  }
  
  if (notionalValue > cpA.tradeSizeCeiling || notionalValue > cpB.tradeSizeCeiling) {
    return { success: false, error: 'Trade exceeds size ceiling' };
  }
  
  const marginA = notionalValue * BASE_INITIAL_MARGIN_RATE * cpA.marginMultiplier;
  const marginB = notionalValue * BASE_INITIAL_MARGIN_RATE * cpB.marginMultiplier;
  
  const effectiveCollateralA = cpA.collateralPosted * (1 - cpA.haircut);
  const effectiveCollateralB = cpB.collateralPosted * (1 - cpB.haircut);
  
  if (cpA.initialMargin + marginA > effectiveCollateralA) {
    return { success: false, error: 'Counterparty A insufficient collateral' };
  }
  if (cpB.initialMargin + marginB > effectiveCollateralB) {
    return { success: false, error: 'Counterparty B insufficient collateral' };
  }
  
  const trade: ClearedTrade = {
    id: uuidv4(),
    counterpartyAId,
    counterpartyBId,
    instrumentType,
    notionalValue,
    initialMarginA: marginA,
    initialMarginB: marginB,
    variationMarginA: 0,
    variationMarginB: 0,
    clearedAt: new Date().toISOString(),
    settledAt: null,
    state: 'CLEARED'
  };
  
  tradeRegistry.set(trade.id, trade);
  
  cpA.initialMargin += marginA;
  cpA.totalExposure += notionalValue;
  cpB.initialMargin += marginB;
  cpB.totalExposure += notionalValue;
  
  recordEvent(trade.id, 'TRADE_CLEARED', { notionalValue, marginA, marginB });
  
  logObservation('TRADE_CLEARED', {
    tradeId: trade.id,
    notionalValue
  });
  
  return { success: true, tradeId: trade.id };
}

// ============================================================
// MARGIN MANAGEMENT
// ============================================================

export function updateVariationMargin(
  tradeId: string,
  mtmChangeA: number,
  mtmChangeB: number
): { success: boolean; marginCallsIssued?: number; error?: string } {
  const trade = tradeRegistry.get(tradeId);
  if (!trade) {
    return { success: false, error: 'Trade not found' };
  }
  
  trade.variationMarginA += mtmChangeA;
  trade.variationMarginB += mtmChangeB;
  
  const cpA = counterpartyRegistry.get(trade.counterpartyAId)!;
  const cpB = counterpartyRegistry.get(trade.counterpartyBId)!;
  
  cpA.variationMargin += mtmChangeA;
  cpB.variationMargin += mtmChangeB;
  
  let marginCallsIssued = 0;
  
  if (checkMarginBreach(cpA)) {
    issueMarginCall(cpA.id, tradeId, Math.abs(mtmChangeA) * 1.1);
    marginCallsIssued++;
  }
  
  if (checkMarginBreach(cpB)) {
    issueMarginCall(cpB.id, tradeId, Math.abs(mtmChangeB) * 1.1);
    marginCallsIssued++;
  }
  
  return { success: true, marginCallsIssued };
}

function checkMarginBreach(cp: Counterparty): boolean {
  const effectiveCollateral = cp.collateralPosted * (1 - cp.haircut);
  const totalMargin = cp.initialMargin + Math.abs(cp.variationMargin);
  const utilization = totalMargin / effectiveCollateral;
  
  return utilization > MARGIN_THRESHOLDS.STRESSED;
}

function issueMarginCall(counterpartyId: string, tradeId: string, amount: number): void {
  const call: MarginCall = {
    id: uuidv4(),
    counterpartyId,
    tradeId,
    amount,
    dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    paidDate: null,
    paid: false
  };
  
  marginCallRegistry.get(counterpartyId)!.push(call);
  
  const cp = counterpartyRegistry.get(counterpartyId)!;
  if (cp.state === 'CLEAR') {
    cp.state = 'MARGIN_STRESSED';
  }
  
  recordEvent(counterpartyId, 'MARGIN_CALL_ISSUED', { tradeId, amount });
  
  logObservation('MARGIN_CALL_ISSUED', {
    counterpartyId,
    amount
  });
}

export function payMarginCall(callId: string, counterpartyId: string): { success: boolean; error?: string } {
  const calls = marginCallRegistry.get(counterpartyId);
  if (!calls) {
    return { success: false, error: 'No margin calls found' };
  }
  
  const call = calls.find(c => c.id === callId);
  if (!call) {
    return { success: false, error: 'Margin call not found' };
  }
  
  if (call.paid) {
    return { success: false, error: 'Margin call already paid' };
  }
  
  const cp = counterpartyRegistry.get(counterpartyId)!;
  
  cp.collateralPosted += call.amount;
  call.paid = true;
  call.paidDate = new Date().toISOString();
  
  const unpaidCalls = calls.filter(c => !c.paid);
  if (unpaidCalls.length === 0 && cp.state === 'MARGIN_STRESSED') {
    cp.state = 'CLEAR';
  }
  
  logObservation('MARGIN_POSTED', {
    counterpartyId,
    amount: call.amount
  });
  
  return { success: true };
}

export function missMarginCall(callId: string, counterpartyId: string): { success: boolean; error?: string } {
  const calls = marginCallRegistry.get(counterpartyId);
  if (!calls) {
    return { success: false, error: 'No margin calls found' };
  }
  
  const call = calls.find(c => c.id === callId);
  if (!call) {
    return { success: false, error: 'Margin call not found' };
  }
  
  const cp = counterpartyRegistry.get(counterpartyId)!;
  cp.missedMarginCalls++;
  
  if (cp.missedMarginCalls === 1) {
    cp.state = 'MARGIN_STRESSED';
    cp.marginMultiplier *= 1.2;
  } else if (cp.missedMarginCalls === 2) {
    cp.state = 'DEFAULT_RISK';
    cp.tradeSizeCeiling *= 0.5;
  } else if (cp.missedMarginCalls >= 3) {
    triggerCounterpartyDefault(counterpartyId);
  }
  
  cp.reputationScore = Math.max(0, cp.reputationScore - 15);
  
  logStateTransition(counterpartyId, cp.state);
  
  return { success: true };
}

function logStateTransition(cpId: string, newState: ClearingState): void {
  recordEvent(cpId, 'STATE_TRANSITION', { newState });
  logObservation('CLEARING_STATE_TRANSITION', { counterpartyId: cpId, newState });
}

// ============================================================
// DEFAULT WATERFALL
// ============================================================

function triggerCounterpartyDefault(counterpartyId: string): void {
  const cp = counterpartyRegistry.get(counterpartyId)!;
  cp.state = 'COUNTERPARTY_FAILURE';
  
  logObservation('COUNTERPARTY_DEFAULT', { counterpartyId });
  
  let step = 0;
  
  const variationMarginSeized = cp.variationMargin;
  cp.variationMargin = 0;
  recordEvent(counterpartyId, 'VARIATION_MARGIN_SEIZED', { amount: variationMarginSeized });
  logObservation('COLLATERAL_SEIZED', { counterpartyId, type: 'VARIATION', amount: variationMarginSeized });
  step++;
  
  const initialMarginSeized = cp.initialMargin;
  cp.initialMargin = 0;
  recordEvent(counterpartyId, 'INITIAL_MARGIN_SEIZED', { amount: initialMarginSeized });
  logObservation('COLLATERAL_SEIZED', { counterpartyId, type: 'INITIAL', amount: initialMarginSeized });
  step++;
  
  const shortfall = cp.totalExposure - variationMarginSeized - initialMarginSeized;
  if (shortfall > 0 && defaultFund.availableCapital > 0) {
    const fundTap = Math.min(shortfall, defaultFund.availableCapital);
    defaultFund.availableCapital -= fundTap;
    defaultFund.tapCount++;
    recordEvent(counterpartyId, 'DEFAULT_FUND_TAPPED', { amount: fundTap });
    logObservation('DEFAULT_FUND_TAPPED', { counterpartyId, amount: fundTap });
    step++;
  }
  
  const trades = Array.from(tradeRegistry.values()).filter(
    t => t.counterpartyAId === counterpartyId || t.counterpartyBId === counterpartyId
  );
  
  for (const trade of trades) {
    trade.state = 'DEFAULTED';
    recordEvent(trade.id, 'POSITION_AUCTIONED', { notionalValue: trade.notionalValue });
    logObservation('POSITION_AUCTIONED', { tradeId: trade.id });
  }
  
  cp.state = 'RESOLUTION_COMPLETE';
  recordEvent(counterpartyId, 'DEFAULT_RESOLUTION_COMPLETE', { step });
}

// ============================================================
// REPUTATION UPDATES
// ============================================================

export function updateCreditScore(counterpartyId: string, newScore: number): { success: boolean; error?: string } {
  const cp = counterpartyRegistry.get(counterpartyId);
  if (!cp) {
    return { success: false, error: 'Counterparty not found' };
  }
  
  if (newScore < 0 || newScore > 100) {
    return { success: false, error: 'Credit score must be 0-100' };
  }
  
  const previousMultiplier = cp.marginMultiplier;
  cp.creditScore = newScore;
  cp.marginMultiplier = calculateMarginMultiplier(newScore);
  
  if (cp.marginMultiplier > previousMultiplier) {
    cp.tradeSizeCeiling *= 0.8;
  }
  
  recordEvent(counterpartyId, 'CREDIT_SCORE_UPDATED', { newScore, previousMultiplier, newMultiplier: cp.marginMultiplier });
  
  return { success: true };
}

// ============================================================
// QUERIES
// ============================================================

export function getCounterparty(cpId: string): Counterparty | undefined {
  return counterpartyRegistry.get(cpId);
}

export function getTrade(tradeId: string): ClearedTrade | undefined {
  return tradeRegistry.get(tradeId);
}

export function getMarginCalls(cpId: string): MarginCall[] {
  return marginCallRegistry.get(cpId) || [];
}

export function getPendingMarginCalls(cpId: string): MarginCall[] {
  const calls = marginCallRegistry.get(cpId) || [];
  return calls.filter(c => !c.paid);
}

export function getEvents(entityId: string): ClearingEvent[] {
  return eventRegistry.get(entityId) || [];
}

export function getAllCounterparties(): Counterparty[] {
  return Array.from(counterpartyRegistry.values());
}

export function getDefaultFundStatus(): { totalCapital: number; availableCapital: number; tapCount: number } {
  return {
    totalCapital: defaultFund.totalCapital,
    availableCapital: defaultFund.availableCapital,
    tapCount: defaultFund.tapCount
  };
}

// ============================================================
// STATS
// ============================================================

export function getClearingStats(): {
  totalCounterparties: number;
  clearCounterparties: number;
  stressedCounterparties: number;
  failedCounterparties: number;
  totalTrades: number;
  totalExposure: number;
  totalMargin: number;
} {
  const all = Array.from(counterpartyRegistry.values());
  const trades = Array.from(tradeRegistry.values());
  
  return {
    totalCounterparties: all.length,
    clearCounterparties: all.filter(cp => cp.state === 'CLEAR').length,
    stressedCounterparties: all.filter(cp => cp.state === 'MARGIN_STRESSED' || cp.state === 'DEFAULT_RISK').length,
    failedCounterparties: all.filter(cp => cp.state === 'COUNTERPARTY_FAILURE' || cp.state === 'RESOLUTION_COMPLETE').length,
    totalTrades: trades.length,
    totalExposure: all.reduce((sum, cp) => sum + cp.totalExposure, 0),
    totalMargin: all.reduce((sum, cp) => sum + cp.initialMargin + cp.variationMargin, 0)
  };
}

// ============================================================
// RESET (TESTING)
// ============================================================

export function resetAll(): void {
  counterpartyRegistry.clear();
  tradeRegistry.clear();
  marginCallRegistry.clear();
  eventRegistry.clear();
  defaultFund.totalCapital = 0;
  defaultFund.availableCapital = 0;
  defaultFund.contributions.clear();
  defaultFund.tapCount = 0;
}
