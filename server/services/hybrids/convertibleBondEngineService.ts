/**
 * CONVERTIBLE BOND ENGINE SERVICE
 * Phase 4: Hybrids & Wrappers
 * 
 * Debt that can become equity at predefined conditions.
 * Core mechanics: Fixed coupon + maturity + embedded call option
 * 
 * Integration: IRS hedges rate risk, CDS hedges credit risk
 * Conversion kills CDS protection (correctly modeled)
 */

import { v4 as uuidv4 } from 'uuid';

export type ConvertibleBondState = 
  | 'ACTIVE'           // Bond is active, paying coupons
  | 'CONVERTED'        // Converted to equity
  | 'MATURED'          // Reached maturity, principal returned
  | 'DEFAULTED'        // Issuer defaulted before conversion
  | 'CALLED';          // Issuer called the bond early (if callable)

export type ConversionTriggerType = 
  | 'PRICE_THRESHOLD'  // Underlying equity price exceeds threshold
  | 'TIME_WINDOW'      // Within allowed conversion period
  | 'GOVERNANCE'       // Issuer-side approval
  | 'CRISIS_OVERRIDE'; // Crisis Engine forced conversion

export interface ConversionTrigger {
  type: ConversionTriggerType;
  threshold?: number;        // For PRICE_THRESHOLD
  windowStart?: Date;        // For TIME_WINDOW
  windowEnd?: Date;          // For TIME_WINDOW
  governanceApproved?: boolean;
  crisisForced?: boolean;
}

export interface ConvertibleBond {
  id: string;
  issuerId: string;
  issuerName: string;
  underlyingEquityId: string;
  underlyingEquitySymbol: string;
  
  faceValue: number;
  couponRate: number;           // Annual coupon rate
  maturityDate: Date;
  issueDate: Date;
  
  conversionRatio: number;      // Shares per bond upon conversion
  conversionPrice: number;      // Effective price per share at conversion
  conversionPremium: number;    // Premium over current equity price at issuance
  
  triggers: ConversionTrigger[];
  
  state: ConvertibleBondState;
  
  accruedInterest: number;
  cumulativeCouponsPaid: number;
  currentEquityPrice: number;
  
  embeddedOptionValue: number;  // Black-Scholes value of conversion option
  straightBondValue: number;    // Value as pure debt
  totalValue: number;           // straightBondValue + embeddedOptionValue
  
  conversionValue: number;      // conversionRatio * currentEquityPrice
  conversionParity: number;     // conversionValue / faceValue
  
  isInTheMoney: boolean;        // conversionValue > faceValue
  
  linkedCdsId?: string;         // CDS protection (nullified on conversion)
  linkedIrsId?: string;         // IRS hedge
  
  recoveryRate: number;         // If defaulted before conversion
  
  createdAt: Date;
  updatedAt: Date;
  convertedAt?: Date;
  defaultedAt?: Date;
}

export interface ConvertibleBondParams {
  issuerId: string;
  issuerName: string;
  underlyingEquityId: string;
  underlyingEquitySymbol: string;
  faceValue: number;
  couponRate: number;
  maturityYears: number;
  currentEquityPrice: number;
  conversionPremium?: number;   // Default 20%
  volatility?: number;          // For option pricing
  riskFreeRate?: number;
  triggers?: ConversionTrigger[];
  linkedCdsId?: string;
  linkedIrsId?: string;
}

export interface ConversionResult {
  success: boolean;
  bondId: string;
  sharesReceived: number;
  conversionValue: number;
  triggerType: ConversionTriggerType;
  cdsProtectionNullified: boolean;
  timestamp: Date;
}

export interface CouponPayment {
  bondId: string;
  amount: number;
  periodDate: Date;
  cumulativeTotal: number;
}

export interface DefaultResult {
  bondId: string;
  recoveryAmount: number;
  lossAmount: number;
  cdsTriggered: boolean;
  timestamp: Date;
}

interface EventLogEntry {
  timestamp: Date;
  event: string;
  details: Record<string, any>;
}

const bonds = new Map<string, ConvertibleBond>();
const eventLog: EventLogEntry[] = [];

function logEvent(bondId: string, event: string, details: Record<string, any> = {}): void {
  eventLog.push({
    timestamp: new Date(),
    event,
    details: { bondId, ...details }
  });
}

function calculateBlackScholesCall(
  S: number,    // Current stock price
  K: number,    // Strike price (conversion price)
  T: number,    // Time to maturity in years
  r: number,    // Risk-free rate
  sigma: number // Volatility
): number {
  if (T <= 0 || sigma <= 0) return Math.max(0, S - K);
  
  const d1 = (Math.log(S / K) + (r + sigma * sigma / 2) * T) / (sigma * Math.sqrt(T));
  const d2 = d1 - sigma * Math.sqrt(T);
  
  const nd1 = normalCDF(d1);
  const nd2 = normalCDF(d2);
  
  return S * nd1 - K * Math.exp(-r * T) * nd2;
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

function calculateStraightBondValue(
  faceValue: number,
  couponRate: number,
  yearsToMaturity: number,
  discountRate: number
): number {
  if (yearsToMaturity <= 0) return faceValue;
  
  const coupon = faceValue * couponRate;
  let pv = 0;
  
  for (let t = 1; t <= Math.ceil(yearsToMaturity); t++) {
    pv += coupon / Math.pow(1 + discountRate, t);
  }
  pv += faceValue / Math.pow(1 + discountRate, yearsToMaturity);
  
  return pv;
}

export function createConvertibleBond(params: ConvertibleBondParams): ConvertibleBond {
  const id = `CB-${uuidv4().slice(0, 8).toUpperCase()}`;
  const now = new Date();
  
  const conversionPremium = params.conversionPremium ?? 0.20;
  const volatility = params.volatility ?? 0.30;
  const riskFreeRate = params.riskFreeRate ?? 0.05;
  
  const conversionPrice = params.currentEquityPrice * (1 + conversionPremium);
  const conversionRatio = params.faceValue / conversionPrice;
  
  const maturityDate = new Date(now);
  maturityDate.setFullYear(maturityDate.getFullYear() + params.maturityYears);
  
  const straightBondValue = calculateStraightBondValue(
    params.faceValue,
    params.couponRate,
    params.maturityYears,
    riskFreeRate + 0.02 // Credit spread
  );
  
  const embeddedOptionValue = calculateBlackScholesCall(
    params.currentEquityPrice,
    conversionPrice,
    params.maturityYears,
    riskFreeRate,
    volatility
  ) * conversionRatio;
  
  const conversionValue = conversionRatio * params.currentEquityPrice;
  
  const defaultTriggers: ConversionTrigger[] = params.triggers || [
    { type: 'PRICE_THRESHOLD', threshold: conversionPrice },
    { 
      type: 'TIME_WINDOW', 
      windowStart: new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000), // 1 year lock
      windowEnd: maturityDate 
    }
  ];
  
  const bond: ConvertibleBond = {
    id,
    issuerId: params.issuerId,
    issuerName: params.issuerName,
    underlyingEquityId: params.underlyingEquityId,
    underlyingEquitySymbol: params.underlyingEquitySymbol,
    
    faceValue: params.faceValue,
    couponRate: params.couponRate,
    maturityDate,
    issueDate: now,
    
    conversionRatio,
    conversionPrice,
    conversionPremium,
    
    triggers: defaultTriggers,
    
    state: 'ACTIVE',
    
    accruedInterest: 0,
    cumulativeCouponsPaid: 0,
    currentEquityPrice: params.currentEquityPrice,
    
    embeddedOptionValue,
    straightBondValue,
    totalValue: straightBondValue + embeddedOptionValue,
    
    conversionValue,
    conversionParity: conversionValue / params.faceValue,
    
    isInTheMoney: conversionValue > params.faceValue,
    
    linkedCdsId: params.linkedCdsId,
    linkedIrsId: params.linkedIrsId,
    
    recoveryRate: 0.40,
    
    createdAt: now,
    updatedAt: now
  };
  
  bonds.set(id, bond);
  logEvent(id, 'BOND_CREATED', { 
    faceValue: params.faceValue, 
    couponRate: params.couponRate,
    conversionRatio,
    conversionPrice
  });
  
  return bond;
}

export function getBondById(id: string): ConvertibleBond | null {
  return bonds.get(id) || null;
}

export function getAllBonds(): ConvertibleBond[] {
  return Array.from(bonds.values());
}

export function getActiveBonds(): ConvertibleBond[] {
  return getAllBonds().filter(b => b.state === 'ACTIVE');
}

export function updateEquityPrice(bondId: string, newPrice: number): ConvertibleBond | null {
  const bond = bonds.get(bondId);
  if (!bond || bond.state !== 'ACTIVE') return null;
  
  const yearsToMaturity = (bond.maturityDate.getTime() - Date.now()) / (365.25 * 24 * 60 * 60 * 1000);
  const volatility = 0.30;
  const riskFreeRate = 0.05;
  
  bond.currentEquityPrice = newPrice;
  bond.conversionValue = bond.conversionRatio * newPrice;
  bond.conversionParity = bond.conversionValue / bond.faceValue;
  bond.isInTheMoney = bond.conversionValue > bond.faceValue;
  
  bond.embeddedOptionValue = calculateBlackScholesCall(
    newPrice,
    bond.conversionPrice,
    Math.max(0, yearsToMaturity),
    riskFreeRate,
    volatility
  ) * bond.conversionRatio;
  
  bond.totalValue = bond.straightBondValue + bond.embeddedOptionValue;
  bond.updatedAt = new Date();
  
  logEvent(bondId, 'PRICE_UPDATED', { newPrice, conversionValue: bond.conversionValue, isInTheMoney: bond.isInTheMoney });
  
  return bond;
}

export function checkConversionEligibility(bondId: string): { eligible: boolean; triggersMatched: ConversionTriggerType[] } {
  const bond = bonds.get(bondId);
  if (!bond || bond.state !== 'ACTIVE') {
    return { eligible: false, triggersMatched: [] };
  }
  
  const now = new Date();
  const triggersMatched: ConversionTriggerType[] = [];
  
  for (const trigger of bond.triggers) {
    switch (trigger.type) {
      case 'PRICE_THRESHOLD':
        if (trigger.threshold && bond.currentEquityPrice >= trigger.threshold) {
          triggersMatched.push('PRICE_THRESHOLD');
        }
        break;
      case 'TIME_WINDOW':
        if (trigger.windowStart && trigger.windowEnd) {
          if (now >= trigger.windowStart && now <= trigger.windowEnd) {
            triggersMatched.push('TIME_WINDOW');
          }
        }
        break;
      case 'GOVERNANCE':
        if (trigger.governanceApproved) {
          triggersMatched.push('GOVERNANCE');
        }
        break;
      case 'CRISIS_OVERRIDE':
        if (trigger.crisisForced) {
          triggersMatched.push('CRISIS_OVERRIDE');
        }
        break;
    }
  }
  
  return {
    eligible: triggersMatched.length > 0,
    triggersMatched
  };
}

export function convertToEquity(bondId: string, triggerType: ConversionTriggerType): ConversionResult | null {
  const bond = bonds.get(bondId);
  if (!bond || bond.state !== 'ACTIVE') return null;
  
  const eligibility = checkConversionEligibility(bondId);
  if (!eligibility.eligible && triggerType !== 'CRISIS_OVERRIDE') {
    return null;
  }
  
  const now = new Date();
  const sharesReceived = bond.conversionRatio;
  const conversionValue = bond.conversionValue;
  
  bond.state = 'CONVERTED';
  bond.convertedAt = now;
  bond.updatedAt = now;
  
  const cdsNullified = !!bond.linkedCdsId;
  if (cdsNullified) {
    bond.linkedCdsId = undefined;
  }
  
  logEvent(bondId, 'CONVERTED', { 
    sharesReceived, 
    conversionValue, 
    triggerType,
    cdsNullified
  });
  
  return {
    success: true,
    bondId,
    sharesReceived,
    conversionValue,
    triggerType,
    cdsProtectionNullified: cdsNullified,
    timestamp: now
  };
}

export function payCoupon(bondId: string, periodDate: Date = new Date()): CouponPayment | null {
  const bond = bonds.get(bondId);
  if (!bond || bond.state !== 'ACTIVE') return null;
  
  const couponAmount = bond.faceValue * bond.couponRate / 2; // Semi-annual
  
  bond.cumulativeCouponsPaid += couponAmount;
  bond.accruedInterest = 0;
  bond.updatedAt = new Date();
  
  logEvent(bondId, 'COUPON_PAID', { amount: couponAmount, periodDate });
  
  return {
    bondId,
    amount: couponAmount,
    periodDate,
    cumulativeTotal: bond.cumulativeCouponsPaid
  };
}

export function accrueInterest(bondId: string, days: number): number {
  const bond = bonds.get(bondId);
  if (!bond || bond.state !== 'ACTIVE') return 0;
  
  const dailyRate = bond.couponRate / 365;
  const accrual = bond.faceValue * dailyRate * days;
  
  bond.accruedInterest += accrual;
  bond.updatedAt = new Date();
  
  return bond.accruedInterest;
}

export function triggerDefault(bondId: string): DefaultResult | null {
  const bond = bonds.get(bondId);
  if (!bond || bond.state !== 'ACTIVE') return null;
  
  const now = new Date();
  const recoveryAmount = bond.faceValue * bond.recoveryRate;
  const lossAmount = bond.faceValue - recoveryAmount;
  
  bond.state = 'DEFAULTED';
  bond.defaultedAt = now;
  bond.updatedAt = now;
  
  const cdsTriggered = !!bond.linkedCdsId;
  
  logEvent(bondId, 'DEFAULTED', { recoveryAmount, lossAmount, cdsTriggered });
  
  return {
    bondId,
    recoveryAmount,
    lossAmount,
    cdsTriggered,
    timestamp: now
  };
}

export function matureBond(bondId: string): { bondId: string; principalReturned: number; finalCoupon: number } | null {
  const bond = bonds.get(bondId);
  if (!bond || bond.state !== 'ACTIVE') return null;
  
  const finalCoupon = bond.faceValue * bond.couponRate / 2;
  
  bond.state = 'MATURED';
  bond.cumulativeCouponsPaid += finalCoupon;
  bond.updatedAt = new Date();
  
  logEvent(bondId, 'MATURED', { principalReturned: bond.faceValue, finalCoupon });
  
  return {
    bondId,
    principalReturned: bond.faceValue,
    finalCoupon
  };
}

export function setGovernanceApproval(bondId: string, approved: boolean): boolean {
  const bond = bonds.get(bondId);
  if (!bond || bond.state !== 'ACTIVE') return false;
  
  const govTrigger = bond.triggers.find(t => t.type === 'GOVERNANCE');
  if (govTrigger) {
    govTrigger.governanceApproved = approved;
  } else {
    bond.triggers.push({ type: 'GOVERNANCE', governanceApproved: approved });
  }
  
  bond.updatedAt = new Date();
  logEvent(bondId, 'GOVERNANCE_APPROVAL', { approved });
  
  return true;
}

export function forceCrisisConversion(bondId: string): boolean {
  const bond = bonds.get(bondId);
  if (!bond || bond.state !== 'ACTIVE') return false;
  
  const crisisTrigger = bond.triggers.find(t => t.type === 'CRISIS_OVERRIDE');
  if (crisisTrigger) {
    crisisTrigger.crisisForced = true;
  } else {
    bond.triggers.push({ type: 'CRISIS_OVERRIDE', crisisForced: true });
  }
  
  bond.updatedAt = new Date();
  logEvent(bondId, 'CRISIS_OVERRIDE_SET', {});
  
  return true;
}

export function linkCds(bondId: string, cdsId: string): boolean {
  const bond = bonds.get(bondId);
  if (!bond || bond.state !== 'ACTIVE') return false;
  
  bond.linkedCdsId = cdsId;
  bond.updatedAt = new Date();
  
  logEvent(bondId, 'CDS_LINKED', { cdsId });
  return true;
}

export function linkIrs(bondId: string, irsId: string): boolean {
  const bond = bonds.get(bondId);
  if (!bond || bond.state !== 'ACTIVE') return false;
  
  bond.linkedIrsId = irsId;
  bond.updatedAt = new Date();
  
  logEvent(bondId, 'IRS_LINKED', { irsId });
  return true;
}

export function calculateDelta(bondId: string): number {
  const bond = bonds.get(bondId);
  if (!bond || bond.state !== 'ACTIVE') return 0;
  
  const yearsToMaturity = (bond.maturityDate.getTime() - Date.now()) / (365.25 * 24 * 60 * 60 * 1000);
  if (yearsToMaturity <= 0) return bond.isInTheMoney ? 1 : 0;
  
  const volatility = 0.30;
  const riskFreeRate = 0.05;
  
  const d1 = (Math.log(bond.currentEquityPrice / bond.conversionPrice) + 
              (riskFreeRate + volatility * volatility / 2) * yearsToMaturity) / 
              (volatility * Math.sqrt(yearsToMaturity));
  
  return normalCDF(d1);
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
  converted: number;
  defaulted: number;
  matured: number;
  totalFaceValue: number;
  totalConversionValue: number;
  averageConversionParity: number;
  inTheMoneyCount: number;
} {
  const allBonds = getAllBonds();
  const active = allBonds.filter(b => b.state === 'ACTIVE');
  
  return {
    totalBonds: allBonds.length,
    active: active.length,
    converted: allBonds.filter(b => b.state === 'CONVERTED').length,
    defaulted: allBonds.filter(b => b.state === 'DEFAULTED').length,
    matured: allBonds.filter(b => b.state === 'MATURED').length,
    totalFaceValue: allBonds.reduce((sum, b) => sum + b.faceValue, 0),
    totalConversionValue: active.reduce((sum, b) => sum + b.conversionValue, 0),
    averageConversionParity: active.length > 0 
      ? active.reduce((sum, b) => sum + b.conversionParity, 0) / active.length 
      : 0,
    inTheMoneyCount: active.filter(b => b.isInTheMoney).length
  };
}

export function resetEngine(): void {
  bonds.clear();
  eventLog.length = 0;
}
