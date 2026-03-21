/**
 * CALLABLE / PUTABLE BOND ENGINE SERVICE
 * Phase 4: Hybrids & Wrappers
 * 
 * Callable Bonds: Issuer can redeem early (call premium declines over time)
 * Putable Bonds: Holder can force early redemption (liquidity insurance)
 * Embedded optionality modeled via options engine, affects duration/convexity/margin.
 */

import { v4 as uuidv4 } from 'uuid';

export type EmbeddedBondState = 
  | 'ACTIVE'      // Bond is active
  | 'CALLED'      // Issuer called the bond
  | 'PUT'         // Holder put the bond back
  | 'MATURED'     // Reached maturity
  | 'DEFAULTED';  // Issuer defaulted

export type BondType = 
  | 'CALLABLE'    // Issuer can call
  | 'PUTABLE'     // Holder can put
  | 'BOTH';       // Both options embedded

export interface CallSchedule {
  date: Date;
  callPrice: number;    // Usually starts above par, declines to par
  premium: number;      // Premium over par
}

export interface PutSchedule {
  date: Date;
  putPrice: number;     // Usually at par
}

export interface EmbeddedBond {
  id: string;
  issuerId: string;
  issuerName: string;
  
  faceValue: number;
  couponRate: number;
  maturityDate: Date;
  issueDate: Date;
  
  bondType: BondType;
  state: EmbeddedBondState;
  
  callSchedule: CallSchedule[];
  putSchedule: PutSchedule[];
  
  callProtectionEndDate?: Date;    // No-call period
  
  straightBondValue: number;       // Value without embedded options
  callOptionValue: number;         // Value of issuer's call right (negative for holder)
  putOptionValue: number;          // Value of holder's put right (positive for holder)
  adjustedValue: number;           // straightBond - callOption + putOption
  
  optionAdjustedSpread: number;    // OAS
  effectiveDuration: number;       // Duration accounting for optionality
  effectiveConvexity: number;      // Convexity accounting for optionality
  
  yieldToWorst: number;            // Minimum yield across all scenarios
  yieldToCall: number;             // Yield if called at first opportunity
  yieldToMaturity: number;         // Yield if held to maturity
  
  accruedInterest: number;
  cumulativeCouponsPaid: number;
  
  currentYield: number;            // Market yield
  callProbability: number;         // Probability of being called
  
  createdAt: Date;
  updatedAt: Date;
  calledAt?: Date;
  putAt?: Date;
}

export interface EmbeddedBondParams {
  issuerId: string;
  issuerName: string;
  faceValue: number;
  couponRate: number;
  maturityYears: number;
  bondType: BondType;
  callProtectionYears?: number;
  initialCallPremium?: number;
  marketYield?: number;
  volatility?: number;
}

export interface CallResult {
  success: boolean;
  bondId: string;
  redemptionPrice: number;
  callPremium: number;
  savings: number;          // Interest saved by calling
  timestamp: Date;
}

export interface PutResult {
  success: boolean;
  bondId: string;
  redemptionPrice: number;
  timestamp: Date;
}

interface EventLogEntry {
  timestamp: Date;
  event: string;
  details: Record<string, any>;
}

const bonds = new Map<string, EmbeddedBond>();
const eventLog: EventLogEntry[] = [];

function logEvent(bondId: string, event: string, details: Record<string, any> = {}): void {
  eventLog.push({
    timestamp: new Date(),
    event,
    details: { bondId, ...details }
  });
}

function calculateBondPrice(
  faceValue: number,
  couponRate: number,
  yearsToMaturity: number,
  marketYield: number
): number {
  if (yearsToMaturity <= 0) return faceValue;
  
  const coupon = faceValue * couponRate / 2;
  const periods = Math.ceil(yearsToMaturity * 2);
  const periodYield = marketYield / 2;
  
  let pv = 0;
  for (let t = 1; t <= periods; t++) {
    pv += coupon / Math.pow(1 + periodYield, t);
  }
  pv += faceValue / Math.pow(1 + periodYield, periods);
  
  return pv;
}

function calculateDuration(
  faceValue: number,
  couponRate: number,
  yearsToMaturity: number,
  marketYield: number
): number {
  if (yearsToMaturity <= 0) return 0;
  
  const price = calculateBondPrice(faceValue, couponRate, yearsToMaturity, marketYield);
  const coupon = faceValue * couponRate / 2;
  const periods = Math.ceil(yearsToMaturity * 2);
  const periodYield = marketYield / 2;
  
  let weightedSum = 0;
  for (let t = 1; t <= periods; t++) {
    weightedSum += (t / 2) * coupon / Math.pow(1 + periodYield, t);
  }
  weightedSum += (periods / 2) * faceValue / Math.pow(1 + periodYield, periods);
  
  return weightedSum / price;
}

function calculateConvexity(
  faceValue: number,
  couponRate: number,
  yearsToMaturity: number,
  marketYield: number
): number {
  if (yearsToMaturity <= 0) return 0;
  
  const price = calculateBondPrice(faceValue, couponRate, yearsToMaturity, marketYield);
  const coupon = faceValue * couponRate / 2;
  const periods = Math.ceil(yearsToMaturity * 2);
  const periodYield = marketYield / 2;
  
  let weightedSum = 0;
  for (let t = 1; t <= periods; t++) {
    weightedSum += t * (t + 1) * coupon / Math.pow(1 + periodYield, t + 2);
  }
  weightedSum += periods * (periods + 1) * faceValue / Math.pow(1 + periodYield, periods + 2);
  
  return weightedSum / (price * 4);
}

function generateCallSchedule(
  issueDate: Date,
  maturityDate: Date,
  faceValue: number,
  callProtectionYears: number,
  initialPremium: number
): CallSchedule[] {
  const schedule: CallSchedule[] = [];
  const totalYears = (maturityDate.getTime() - issueDate.getTime()) / (365.25 * 24 * 60 * 60 * 1000);
  const callableYears = totalYears - callProtectionYears;
  
  if (callableYears <= 0) return schedule;
  
  const callStart = new Date(issueDate);
  callStart.setFullYear(callStart.getFullYear() + callProtectionYears);
  
  for (let y = 0; y < callableYears; y++) {
    const callDate = new Date(callStart);
    callDate.setFullYear(callDate.getFullYear() + y);
    
    const premiumDecay = initialPremium * (1 - y / callableYears);
    const premium = Math.max(0, premiumDecay);
    
    schedule.push({
      date: callDate,
      callPrice: faceValue * (1 + premium),
      premium
    });
  }
  
  return schedule;
}

function generatePutSchedule(
  issueDate: Date,
  maturityDate: Date,
  faceValue: number
): PutSchedule[] {
  const schedule: PutSchedule[] = [];
  const totalYears = (maturityDate.getTime() - issueDate.getTime()) / (365.25 * 24 * 60 * 60 * 1000);
  
  for (let y = 1; y <= totalYears; y++) {
    const putDate = new Date(issueDate);
    putDate.setFullYear(putDate.getFullYear() + y);
    
    schedule.push({
      date: putDate,
      putPrice: faceValue
    });
  }
  
  return schedule;
}

function estimateCallOptionValue(
  faceValue: number,
  couponRate: number,
  yearsToMaturity: number,
  marketYield: number,
  volatility: number,
  callSchedule: CallSchedule[]
): number {
  if (callSchedule.length === 0) return 0;
  
  const baseValue = volatility * faceValue * Math.sqrt(yearsToMaturity) * 0.1;
  const couponFactor = Math.max(0, couponRate - marketYield) * 10;
  
  return baseValue * (1 + couponFactor);
}

function estimatePutOptionValue(
  faceValue: number,
  yearsToMaturity: number,
  marketYield: number,
  volatility: number,
  putSchedule: PutSchedule[]
): number {
  if (putSchedule.length === 0) return 0;
  
  return volatility * faceValue * Math.sqrt(yearsToMaturity) * 0.05 * (1 + marketYield);
}

export function createEmbeddedBond(params: EmbeddedBondParams): EmbeddedBond {
  const id = `EMB-${uuidv4().slice(0, 8).toUpperCase()}`;
  const now = new Date();
  
  const callProtectionYears = params.callProtectionYears ?? 3;
  const initialCallPremium = params.initialCallPremium ?? 0.03;
  const marketYield = params.marketYield ?? (params.couponRate + 0.005);
  const volatility = params.volatility ?? 0.10;
  
  const maturityDate = new Date(now);
  maturityDate.setFullYear(maturityDate.getFullYear() + params.maturityYears);
  
  const callProtectionEndDate = new Date(now);
  callProtectionEndDate.setFullYear(callProtectionEndDate.getFullYear() + callProtectionYears);
  
  const callSchedule = (params.bondType === 'CALLABLE' || params.bondType === 'BOTH')
    ? generateCallSchedule(now, maturityDate, params.faceValue, callProtectionYears, initialCallPremium)
    : [];
  
  const putSchedule = (params.bondType === 'PUTABLE' || params.bondType === 'BOTH')
    ? generatePutSchedule(now, maturityDate, params.faceValue)
    : [];
  
  const straightBondValue = calculateBondPrice(
    params.faceValue,
    params.couponRate,
    params.maturityYears,
    marketYield
  );
  
  const callOptionValue = estimateCallOptionValue(
    params.faceValue,
    params.couponRate,
    params.maturityYears,
    marketYield,
    volatility,
    callSchedule
  );
  
  const putOptionValue = estimatePutOptionValue(
    params.faceValue,
    params.maturityYears,
    marketYield,
    volatility,
    putSchedule
  );
  
  const adjustedValue = straightBondValue - callOptionValue + putOptionValue;
  
  const baseDuration = calculateDuration(params.faceValue, params.couponRate, params.maturityYears, marketYield);
  const baseConvexity = calculateConvexity(params.faceValue, params.couponRate, params.maturityYears, marketYield);
  
  const effectiveDuration = baseDuration * (1 - callOptionValue / straightBondValue * 0.3);
  const effectiveConvexity = baseConvexity * (1 - callOptionValue / straightBondValue * 0.5);
  
  const callProbability = callSchedule.length > 0 && params.couponRate > marketYield
    ? Math.min(0.9, (params.couponRate - marketYield) * 20)
    : 0;
  
  const bond: EmbeddedBond = {
    id,
    issuerId: params.issuerId,
    issuerName: params.issuerName,
    
    faceValue: params.faceValue,
    couponRate: params.couponRate,
    maturityDate,
    issueDate: now,
    
    bondType: params.bondType,
    state: 'ACTIVE',
    
    callSchedule,
    putSchedule,
    
    callProtectionEndDate: params.bondType !== 'PUTABLE' ? callProtectionEndDate : undefined,
    
    straightBondValue,
    callOptionValue,
    putOptionValue,
    adjustedValue,
    
    optionAdjustedSpread: (params.couponRate - marketYield) * 100,
    effectiveDuration,
    effectiveConvexity,
    
    yieldToWorst: marketYield,
    yieldToCall: marketYield + 0.005,
    yieldToMaturity: marketYield,
    
    accruedInterest: 0,
    cumulativeCouponsPaid: 0,
    
    currentYield: marketYield,
    callProbability,
    
    createdAt: now,
    updatedAt: now
  };
  
  bonds.set(id, bond);
  logEvent(id, 'BOND_CREATED', { 
    faceValue: params.faceValue, 
    bondType: params.bondType,
    callScheduleLength: callSchedule.length,
    putScheduleLength: putSchedule.length
  });
  
  return bond;
}

export function getBondById(id: string): EmbeddedBond | null {
  return bonds.get(id) || null;
}

export function getAllBonds(): EmbeddedBond[] {
  return Array.from(bonds.values());
}

export function getActiveBonds(): EmbeddedBond[] {
  return getAllBonds().filter(b => b.state === 'ACTIVE');
}

export function canCall(bondId: string): { canCall: boolean; nextCallDate?: Date; callPrice?: number } {
  const bond = bonds.get(bondId);
  if (!bond || bond.state !== 'ACTIVE') {
    return { canCall: false };
  }
  
  if (bond.bondType === 'PUTABLE') {
    return { canCall: false };
  }
  
  const now = new Date();
  
  if (bond.callProtectionEndDate && now < bond.callProtectionEndDate) {
    return { canCall: false, nextCallDate: bond.callProtectionEndDate };
  }
  
  const nextCall = bond.callSchedule.find(c => c.date >= now);
  if (!nextCall) {
    return { canCall: false };
  }
  
  return { canCall: true, nextCallDate: nextCall.date, callPrice: nextCall.callPrice };
}

export function canPut(bondId: string): { canPut: boolean; nextPutDate?: Date; putPrice?: number } {
  const bond = bonds.get(bondId);
  if (!bond || bond.state !== 'ACTIVE') {
    return { canPut: false };
  }
  
  if (bond.bondType === 'CALLABLE') {
    return { canPut: false };
  }
  
  const now = new Date();
  const nextPut = bond.putSchedule.find(p => p.date >= now);
  
  if (!nextPut) {
    return { canPut: false };
  }
  
  return { canPut: true, nextPutDate: nextPut.date, putPrice: nextPut.putPrice };
}

export function callBond(bondId: string): CallResult | null {
  const bond = bonds.get(bondId);
  if (!bond || bond.state !== 'ACTIVE') return null;
  
  const callCheck = canCall(bondId);
  if (!callCheck.canCall) return null;
  
  const now = new Date();
  const currentCall = bond.callSchedule.find(c => c.date <= now) || bond.callSchedule[0];
  
  const remainingPeriods = Math.ceil((bond.maturityDate.getTime() - now.getTime()) / (180 * 24 * 60 * 60 * 1000));
  const couponPerPeriod = bond.faceValue * bond.couponRate / 2;
  const interestSaved = remainingPeriods * couponPerPeriod;
  
  bond.state = 'CALLED';
  bond.calledAt = now;
  bond.updatedAt = now;
  
  logEvent(bondId, 'CALLED', { 
    redemptionPrice: currentCall.callPrice, 
    premium: currentCall.premium,
    interestSaved
  });
  
  return {
    success: true,
    bondId,
    redemptionPrice: currentCall.callPrice,
    callPremium: currentCall.premium,
    savings: interestSaved,
    timestamp: now
  };
}

export function putBond(bondId: string): PutResult | null {
  const bond = bonds.get(bondId);
  if (!bond || bond.state !== 'ACTIVE') return null;
  
  const putCheck = canPut(bondId);
  if (!putCheck.canPut) return null;
  
  const now = new Date();
  const currentPut = bond.putSchedule.find(p => p.date <= now) || bond.putSchedule[0];
  
  bond.state = 'PUT';
  bond.putAt = now;
  bond.updatedAt = now;
  
  logEvent(bondId, 'PUT', { redemptionPrice: currentPut.putPrice });
  
  return {
    success: true,
    bondId,
    redemptionPrice: currentPut.putPrice,
    timestamp: now
  };
}

export function updateMarketYield(bondId: string, newYield: number): EmbeddedBond | null {
  const bond = bonds.get(bondId);
  if (!bond || bond.state !== 'ACTIVE') return null;
  
  const yearsToMaturity = (bond.maturityDate.getTime() - Date.now()) / (365.25 * 24 * 60 * 60 * 1000);
  const volatility = 0.10;
  
  bond.currentYield = newYield;
  
  bond.straightBondValue = calculateBondPrice(
    bond.faceValue,
    bond.couponRate,
    yearsToMaturity,
    newYield
  );
  
  bond.callOptionValue = estimateCallOptionValue(
    bond.faceValue,
    bond.couponRate,
    yearsToMaturity,
    newYield,
    volatility,
    bond.callSchedule
  );
  
  bond.putOptionValue = estimatePutOptionValue(
    bond.faceValue,
    yearsToMaturity,
    newYield,
    volatility,
    bond.putSchedule
  );
  
  bond.adjustedValue = bond.straightBondValue - bond.callOptionValue + bond.putOptionValue;
  
  const baseDuration = calculateDuration(bond.faceValue, bond.couponRate, yearsToMaturity, newYield);
  bond.effectiveDuration = baseDuration * (1 - bond.callOptionValue / bond.straightBondValue * 0.3);
  
  bond.callProbability = bond.callSchedule.length > 0 && bond.couponRate > newYield
    ? Math.min(0.9, (bond.couponRate - newYield) * 20)
    : 0;
  
  bond.yieldToWorst = newYield;
  bond.yieldToMaturity = newYield;
  bond.updatedAt = new Date();
  
  logEvent(bondId, 'YIELD_UPDATED', { newYield, adjustedValue: bond.adjustedValue });
  
  return bond;
}

export function payCoupon(bondId: string): { amount: number; cumulative: number } | null {
  const bond = bonds.get(bondId);
  if (!bond || bond.state !== 'ACTIVE') return null;
  
  const couponAmount = bond.faceValue * bond.couponRate / 2;
  
  bond.cumulativeCouponsPaid += couponAmount;
  bond.accruedInterest = 0;
  bond.updatedAt = new Date();
  
  logEvent(bondId, 'COUPON_PAID', { amount: couponAmount });
  
  return {
    amount: couponAmount,
    cumulative: bond.cumulativeCouponsPaid
  };
}

export function matureBond(bondId: string): { principalReturned: number; finalCoupon: number } | null {
  const bond = bonds.get(bondId);
  if (!bond || bond.state !== 'ACTIVE') return null;
  
  const finalCoupon = bond.faceValue * bond.couponRate / 2;
  
  bond.state = 'MATURED';
  bond.cumulativeCouponsPaid += finalCoupon;
  bond.updatedAt = new Date();
  
  logEvent(bondId, 'MATURED', { principalReturned: bond.faceValue, finalCoupon });
  
  return {
    principalReturned: bond.faceValue,
    finalCoupon
  };
}

export function triggerDefault(bondId: string): { recoveryAmount: number; lossAmount: number } | null {
  const bond = bonds.get(bondId);
  if (!bond || bond.state !== 'ACTIVE') return null;
  
  const recoveryRate = 0.40;
  const recoveryAmount = bond.faceValue * recoveryRate;
  const lossAmount = bond.faceValue - recoveryAmount;
  
  bond.state = 'DEFAULTED';
  bond.updatedAt = new Date();
  
  logEvent(bondId, 'DEFAULTED', { recoveryAmount, lossAmount });
  
  return { recoveryAmount, lossAmount };
}

export function getEventLog(): EventLogEntry[] {
  return [...eventLog];
}

export function getBondEvents(bondId: string): EventLogEntry[] {
  return eventLog.filter(e => e.details.bondId === bondId);
}

export function getStatistics(): {
  totalBonds: number;
  active: number;
  called: number;
  put: number;
  matured: number;
  defaulted: number;
  totalFaceValue: number;
  totalAdjustedValue: number;
  averageCallProbability: number;
  callableCount: number;
  putableCount: number;
} {
  const allBonds = getAllBonds();
  const active = allBonds.filter(b => b.state === 'ACTIVE');
  
  return {
    totalBonds: allBonds.length,
    active: active.length,
    called: allBonds.filter(b => b.state === 'CALLED').length,
    put: allBonds.filter(b => b.state === 'PUT').length,
    matured: allBonds.filter(b => b.state === 'MATURED').length,
    defaulted: allBonds.filter(b => b.state === 'DEFAULTED').length,
    totalFaceValue: allBonds.reduce((sum, b) => sum + b.faceValue, 0),
    totalAdjustedValue: active.reduce((sum, b) => sum + b.adjustedValue, 0),
    averageCallProbability: active.length > 0 
      ? active.reduce((sum, b) => sum + b.callProbability, 0) / active.length 
      : 0,
    callableCount: allBonds.filter(b => b.bondType === 'CALLABLE' || b.bondType === 'BOTH').length,
    putableCount: allBonds.filter(b => b.bondType === 'PUTABLE' || b.bondType === 'BOTH').length
  };
}

export function resetEngine(): void {
  bonds.clear();
  eventLog.length = 0;
}
