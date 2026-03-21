/**
 * WARRANTS ENGINE SERVICE
 * Phase 4: Hybrids & Wrappers
 * 
 * Long-dated rights to buy equity at a fixed price.
 * Zero coupon, fully optional, priced on volatility + time.
 * Dilutive upon exercise. No recovery on default.
 */

import { v4 as uuidv4 } from 'uuid';

export type WarrantState = 
  | 'ACTIVE'      // Warrant is exercisable
  | 'EXERCISED'   // Converted to shares
  | 'EXPIRED'     // Past expiration, worthless
  | 'CANCELLED';  // Issuer cancelled (rare)

export type WarrantStyle = 
  | 'AMERICAN'    // Exercisable anytime before expiry
  | 'EUROPEAN';   // Exercisable only at expiry

export interface Warrant {
  id: string;
  issuerId: string;
  issuerName: string;
  underlyingEquityId: string;
  underlyingEquitySymbol: string;
  
  strikePrice: number;
  sharesPerWarrant: number;
  expirationDate: Date;
  issueDate: Date;
  
  style: WarrantStyle;
  state: WarrantState;
  
  currentEquityPrice: number;
  intrinsicValue: number;      // max(0, currentPrice - strike) * sharesPerWarrant
  timeValue: number;
  totalValue: number;
  
  impliedVolatility: number;
  delta: number;
  gamma: number;
  theta: number;               // Daily time decay
  vega: number;
  
  dilutionFactor: number;      // Impact on existing shares
  outstandingWarrants: number;
  
  isInTheMoney: boolean;
  moneyness: number;           // currentPrice / strikePrice
  
  exerciseCount: number;
  exercisedShares: number;
  
  createdAt: Date;
  updatedAt: Date;
  exercisedAt?: Date;
  expiredAt?: Date;
}

export interface WarrantParams {
  issuerId: string;
  issuerName: string;
  underlyingEquityId: string;
  underlyingEquitySymbol: string;
  strikePrice: number;
  currentEquityPrice: number;
  expirationYears: number;
  sharesPerWarrant?: number;
  style?: WarrantStyle;
  outstandingWarrants?: number;
  existingShares?: number;
  impliedVolatility?: number;
}

export interface ExerciseResult {
  success: boolean;
  warrantId: string;
  sharesReceived: number;
  cashPaid: number;
  dilutionImpact: number;
  timestamp: Date;
}

interface EventLogEntry {
  timestamp: Date;
  event: string;
  details: Record<string, any>;
}

const warrants = new Map<string, Warrant>();
const eventLog: EventLogEntry[] = [];

function logEvent(warrantId: string, event: string, details: Record<string, any> = {}): void {
  eventLog.push({
    timestamp: new Date(),
    event,
    details: { warrantId, ...details }
  });
}

function normalCDF(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  
  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x) / Math.sqrt(2);
  
  const t = 1.0 / (1.0 + p * x);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  
  return 0.5 * (1.0 + sign * y);
}

function normalPDF(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

function calculateBlackScholes(
  S: number,
  K: number,
  T: number,
  r: number,
  sigma: number
): { value: number; delta: number; gamma: number; theta: number; vega: number } {
  if (T <= 0) {
    return {
      value: Math.max(0, S - K),
      delta: S > K ? 1 : 0,
      gamma: 0,
      theta: 0,
      vega: 0
    };
  }
  
  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(S / K) + (r + sigma * sigma / 2) * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;
  
  const nd1 = normalCDF(d1);
  const nd2 = normalCDF(d2);
  const npd1 = normalPDF(d1);
  
  const value = S * nd1 - K * Math.exp(-r * T) * nd2;
  const delta = nd1;
  const gamma = npd1 / (S * sigma * sqrtT);
  const theta = -(S * npd1 * sigma) / (2 * sqrtT) - r * K * Math.exp(-r * T) * nd2;
  const vega = S * sqrtT * npd1;
  
  return { value, delta, gamma, theta: theta / 365, vega: vega / 100 };
}

export function createWarrant(params: WarrantParams): Warrant {
  const id = `WRT-${uuidv4().slice(0, 8).toUpperCase()}`;
  const now = new Date();
  
  const sharesPerWarrant = params.sharesPerWarrant ?? 1;
  const style = params.style ?? 'AMERICAN';
  const outstandingWarrants = params.outstandingWarrants ?? 1000000;
  const existingShares = params.existingShares ?? 100000000;
  const impliedVolatility = params.impliedVolatility ?? 0.35;
  const riskFreeRate = 0.05;
  
  const expirationDate = new Date(now);
  expirationDate.setFullYear(expirationDate.getFullYear() + params.expirationYears);
  
  const dilutionFactor = outstandingWarrants * sharesPerWarrant / (existingShares + outstandingWarrants * sharesPerWarrant);
  
  const bs = calculateBlackScholes(
    params.currentEquityPrice,
    params.strikePrice,
    params.expirationYears,
    riskFreeRate,
    impliedVolatility
  );
  
  const intrinsicValue = Math.max(0, params.currentEquityPrice - params.strikePrice) * sharesPerWarrant;
  const timeValue = (bs.value * sharesPerWarrant) - intrinsicValue;
  
  const warrant: Warrant = {
    id,
    issuerId: params.issuerId,
    issuerName: params.issuerName,
    underlyingEquityId: params.underlyingEquityId,
    underlyingEquitySymbol: params.underlyingEquitySymbol,
    
    strikePrice: params.strikePrice,
    sharesPerWarrant,
    expirationDate,
    issueDate: now,
    
    style,
    state: 'ACTIVE',
    
    currentEquityPrice: params.currentEquityPrice,
    intrinsicValue,
    timeValue: Math.max(0, timeValue),
    totalValue: bs.value * sharesPerWarrant,
    
    impliedVolatility,
    delta: bs.delta,
    gamma: bs.gamma,
    theta: bs.theta * sharesPerWarrant,
    vega: bs.vega * sharesPerWarrant,
    
    dilutionFactor,
    outstandingWarrants,
    
    isInTheMoney: params.currentEquityPrice > params.strikePrice,
    moneyness: params.currentEquityPrice / params.strikePrice,
    
    exerciseCount: 0,
    exercisedShares: 0,
    
    createdAt: now,
    updatedAt: now
  };
  
  warrants.set(id, warrant);
  logEvent(id, 'WARRANT_CREATED', { strikePrice: params.strikePrice, expirationYears: params.expirationYears });
  
  return warrant;
}

export function getWarrantById(id: string): Warrant | null {
  return warrants.get(id) || null;
}

export function getAllWarrants(): Warrant[] {
  return Array.from(warrants.values());
}

export function getActiveWarrants(): Warrant[] {
  return getAllWarrants().filter(w => w.state === 'ACTIVE');
}

export function updateEquityPrice(warrantId: string, newPrice: number): Warrant | null {
  const warrant = warrants.get(warrantId);
  if (!warrant || warrant.state !== 'ACTIVE') return null;
  
  const yearsToExpiry = (warrant.expirationDate.getTime() - Date.now()) / (365.25 * 24 * 60 * 60 * 1000);
  const riskFreeRate = 0.05;
  
  const bs = calculateBlackScholes(
    newPrice,
    warrant.strikePrice,
    Math.max(0, yearsToExpiry),
    riskFreeRate,
    warrant.impliedVolatility
  );
  
  warrant.currentEquityPrice = newPrice;
  warrant.intrinsicValue = Math.max(0, newPrice - warrant.strikePrice) * warrant.sharesPerWarrant;
  warrant.totalValue = bs.value * warrant.sharesPerWarrant;
  warrant.timeValue = Math.max(0, warrant.totalValue - warrant.intrinsicValue);
  
  warrant.delta = bs.delta;
  warrant.gamma = bs.gamma;
  warrant.theta = bs.theta * warrant.sharesPerWarrant;
  warrant.vega = bs.vega * warrant.sharesPerWarrant;
  
  warrant.isInTheMoney = newPrice > warrant.strikePrice;
  warrant.moneyness = newPrice / warrant.strikePrice;
  warrant.updatedAt = new Date();
  
  logEvent(warrantId, 'PRICE_UPDATED', { newPrice, isInTheMoney: warrant.isInTheMoney, totalValue: warrant.totalValue });
  
  return warrant;
}

export function exerciseWarrant(warrantId: string, quantity: number = 1): ExerciseResult | null {
  const warrant = warrants.get(warrantId);
  if (!warrant || warrant.state !== 'ACTIVE') return null;
  
  if (!warrant.isInTheMoney) {
    return null;
  }
  
  if (warrant.style === 'EUROPEAN') {
    const now = new Date();
    const daysToExpiry = (warrant.expirationDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000);
    if (daysToExpiry > 1) {
      return null;
    }
  }
  
  const sharesReceived = quantity * warrant.sharesPerWarrant;
  const cashPaid = quantity * warrant.strikePrice * warrant.sharesPerWarrant;
  
  warrant.exerciseCount += quantity;
  warrant.exercisedShares += sharesReceived;
  warrant.outstandingWarrants -= quantity;
  
  if (warrant.outstandingWarrants <= 0) {
    warrant.state = 'EXERCISED';
    warrant.exercisedAt = new Date();
  }
  
  warrant.updatedAt = new Date();
  
  logEvent(warrantId, 'EXERCISED', { quantity, sharesReceived, cashPaid });
  
  return {
    success: true,
    warrantId,
    sharesReceived,
    cashPaid,
    dilutionImpact: warrant.dilutionFactor,
    timestamp: new Date()
  };
}

export function expireWarrant(warrantId: string): boolean {
  const warrant = warrants.get(warrantId);
  if (!warrant || warrant.state !== 'ACTIVE') return false;
  
  warrant.state = 'EXPIRED';
  warrant.expiredAt = new Date();
  warrant.totalValue = 0;
  warrant.intrinsicValue = 0;
  warrant.timeValue = 0;
  warrant.updatedAt = new Date();
  
  logEvent(warrantId, 'EXPIRED', { outstandingWarrants: warrant.outstandingWarrants });
  
  return true;
}

export function checkExpiration(warrantId: string): boolean {
  const warrant = warrants.get(warrantId);
  if (!warrant || warrant.state !== 'ACTIVE') return false;
  
  const now = new Date();
  if (now > warrant.expirationDate) {
    return expireWarrant(warrantId);
  }
  
  return false;
}

export function updateVolatility(warrantId: string, newVol: number): Warrant | null {
  const warrant = warrants.get(warrantId);
  if (!warrant || warrant.state !== 'ACTIVE') return null;
  
  warrant.impliedVolatility = newVol;
  
  return updateEquityPrice(warrantId, warrant.currentEquityPrice);
}

export function getDaysToExpiry(warrantId: string): number {
  const warrant = warrants.get(warrantId);
  if (!warrant) return 0;
  
  const now = new Date();
  const days = (warrant.expirationDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000);
  return Math.max(0, days);
}

export function calculateBreakeven(warrantId: string): number {
  const warrant = warrants.get(warrantId);
  if (!warrant) return 0;
  
  return warrant.strikePrice + (warrant.totalValue / warrant.sharesPerWarrant);
}

export function getEventLog(): EventLogEntry[] {
  return [...eventLog];
}

export function getWarrantEvents(warrantId: string): EventLogEntry[] {
  return eventLog.filter(e => e.details.warrantId === warrantId);
}

export function getStatistics(): {
  totalWarrants: number;
  active: number;
  exercised: number;
  expired: number;
  totalValue: number;
  inTheMoneyCount: number;
  averageMoneyness: number;
  totalExercisedShares: number;
} {
  const allWarrants = getAllWarrants();
  const active = allWarrants.filter(w => w.state === 'ACTIVE');
  
  return {
    totalWarrants: allWarrants.length,
    active: active.length,
    exercised: allWarrants.filter(w => w.state === 'EXERCISED').length,
    expired: allWarrants.filter(w => w.state === 'EXPIRED').length,
    totalValue: active.reduce((sum, w) => sum + w.totalValue, 0),
    inTheMoneyCount: active.filter(w => w.isInTheMoney).length,
    averageMoneyness: active.length > 0 
      ? active.reduce((sum, w) => sum + w.moneyness, 0) / active.length 
      : 0,
    totalExercisedShares: allWarrants.reduce((sum, w) => sum + w.exercisedShares, 0)
  };
}

export function resetEngine(): void {
  warrants.clear();
  eventLog.length = 0;
}
