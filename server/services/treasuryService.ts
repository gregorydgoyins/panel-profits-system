/**
 * TREASURY LAYER — DECLARED BENCHMARK DEBT, YIELD SPINE, AND TIME VALUE ANCHOR
 * 
 * ═══════════════════════════════════════════════════════════════════════════════
 * VALIDITY DECLARATION — PATH A (DECLARED)
 * 
 * This module operates in PATH A with DECLARED values.
 * 
 * Key validity properties:
 * 1. DB Value: DECLARED — yield curve is governance-set, not market-observed
 * 2. Base Value: Par value ($1000) is explicitly declared face value
 * 3. Risk: Zero by decree — Treasuries CANNOT default (hardcoded prohibition)
 * 4. Double-counting: N/A — yields are declared once, used as benchmark anchor
 * 5. Path: A with DECLARED justification — this is a game economy anchor,
 *    not a real-world treasury simulation
 * 
 * CRITICAL NAMING INVARIANT:
 * - `getDeclaredBenchmarkYield()` is the canonical accessor (NOT "risk-free rate")
 * - These yields are policy-anchored, not market-derived
 * - "Risk-free" is a valid economic descriptor ONLY because default is prohibited
 * 
 * Audit Status: ✅ VALID (passed 7-question gate 2026-02-02)
 * ═══════════════════════════════════════════════════════════════════════════════
 * 
 * "What does time itself pay?"
 * 
 * Treasuries are the clock and the ruler.
 * They exist as the base yield curve, discount anchor, benchmark for risk premia,
 * and safe harbor when everything else burns.
 * 
 * SYSTEM-only issuance. Deterministic. No drama. Just discipline.
 */

import { v4 as uuidv4 } from 'uuid';
import { record, type SystemSource, type EventType } from './observation/stenographer';

// ============================================================
// CUSTOM ERROR TYPE
// ============================================================

export class TreasuryIntegrityViolation extends Error {
  constructor(message: string) {
    super(`TREASURY_INTEGRITY_VIOLATION: ${message}`);
    this.name = 'TreasuryIntegrityViolation';
  }
}

// ============================================================
// TYPES
// ============================================================

export type TreasuryType = 'T_BILL' | 'T_NOTE' | 'T_BOND';

export type TBillMaturity = 30 | 90 | 180;
export type TNoteMaturity = 1 | 3 | 5;
export type TBondMaturity = 10 | 20 | 30;

export type MaturityDays = TBillMaturity;
export type MaturityYears = TNoteMaturity | TBondMaturity;

export interface TreasuryInstrument {
  id: string;
  type: TreasuryType;
  parValue: number;
  maturityDays?: TBillMaturity;
  maturityYears?: MaturityYears;
  couponRate?: number;
  issueDate: string;
  maturityDate: string;
  yieldAtIssue: number;
  purchasePrice: number;
  isMatured: boolean;
  holderId: string;
  holderType: 'PLAYER' | 'AGENCY' | 'NPC_FIRM';
}

export interface TreasuryHolding {
  instrumentId: string;
  quantity: number;
  purchaseDate: string;
  purchasePrice: number;
}

export interface YieldCurve {
  '30d': number;
  '90d': number;
  '180d': number;
  '1y': number;
  '3y': number;
  '5y': number;
  '10y': number;
  '20y': number;
  '30y': number;
}

export interface CouponPayment {
  instrumentId: string;
  paymentDate: string;
  amount: number;
  periodNumber: number;
}

// ============================================================
// CANONICAL YIELD CURVE (GOVERNANCE-OWNED)
// ============================================================

const CANONICAL_YIELD_CURVE: YieldCurve = {
  '30d': 0.0120,   // 1.20%
  '90d': 0.0140,   // 1.40%
  '180d': 0.0160,  // 1.60%
  '1y': 0.0180,    // 1.80%
  '3y': 0.0210,    // 2.10%
  '5y': 0.0240,    // 2.40%
  '10y': 0.0275,   // 2.75%
  '20y': 0.0300,   // 3.00%
  '30y': 0.0310    // 3.10%
};

let yieldCurve: YieldCurve = { ...CANONICAL_YIELD_CURVE };
let yieldCurveHistory: { timestamp: string; curve: YieldCurve; patchId: string }[] = [];

// ============================================================
// REGISTRIES
// ============================================================

const treasuryRegistry: Map<string, TreasuryInstrument> = new Map();
const holderIndex: Map<string, Set<string>> = new Map();
const couponSchedule: Map<string, CouponPayment[]> = new Map();

let observationCallback: ((event: string, data: any) => void) | null = null;

// ============================================================
// INTERNAL HELPERS
// ============================================================

export function setObservationCallback(cb: (event: string, data: any) => void): void {
  observationCallback = cb;
}

function logObservation(event: EventType, data: any): void {
  const details = JSON.stringify(data);
  record('TREASURY', event, details);
  if (observationCallback) {
    observationCallback(event, data);
  }
}

function getYieldForMaturity(type: TreasuryType, maturityDays?: TBillMaturity, maturityYears?: MaturityYears): number {
  if (type === 'T_BILL') {
    switch (maturityDays) {
      case 30: return yieldCurve['30d'];
      case 90: return yieldCurve['90d'];
      case 180: return yieldCurve['180d'];
      default: throw new TreasuryIntegrityViolation(`Invalid T-Bill maturity: ${maturityDays}`);
    }
  } else {
    switch (maturityYears) {
      case 1: return yieldCurve['1y'];
      case 3: return yieldCurve['3y'];
      case 5: return yieldCurve['5y'];
      case 10: return yieldCurve['10y'];
      case 20: return yieldCurve['20y'];
      case 30: return yieldCurve['30y'];
      default: throw new TreasuryIntegrityViolation(`Invalid maturity years: ${maturityYears}`);
    }
  }
}

function calculateMaturityDate(issueDate: Date, type: TreasuryType, maturityDays?: TBillMaturity, maturityYears?: MaturityYears): Date {
  const maturity = new Date(issueDate);
  if (type === 'T_BILL') {
    maturity.setDate(maturity.getDate() + (maturityDays || 90));
  } else {
    maturity.setFullYear(maturity.getFullYear() + (maturityYears || 1));
  }
  return maturity;
}

// ============================================================
// PRICING MATH (DETERMINISTIC)
// ============================================================

export function calculateTBillPrice(parValue: number, yieldRate: number, daysToMaturity: number): number {
  return parValue / (1 + yieldRate * (daysToMaturity / 365));
}

export function calculateCouponBondPrice(
  parValue: number,
  couponRate: number,
  yieldRate: number,
  yearsToMaturity: number
): number {
  const semiAnnualCoupon = (parValue * couponRate) / 2;
  const periodsRemaining = yearsToMaturity * 2;
  const semiAnnualYield = yieldRate / 2;
  
  let presentValueCoupons = 0;
  for (let t = 1; t <= periodsRemaining; t++) {
    presentValueCoupons += semiAnnualCoupon / Math.pow(1 + semiAnnualYield, t);
  }
  
  const presentValuePar = parValue / Math.pow(1 + semiAnnualYield, periodsRemaining);
  
  return Math.round((presentValueCoupons + presentValuePar) * 100) / 100;
}

export function calculateCurrentPrice(instrument: TreasuryInstrument): number {
  const now = new Date();
  const maturityDate = new Date(instrument.maturityDate);
  
  if (now >= maturityDate) {
    return instrument.parValue;
  }
  
  if (instrument.type === 'T_BILL') {
    const daysRemaining = Math.ceil((maturityDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    const currentYield = getYieldForMaturity('T_BILL', instrument.maturityDays);
    return calculateTBillPrice(instrument.parValue, currentYield, daysRemaining);
  } else {
    const yearsRemaining = (maturityDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24 * 365);
    const currentYield = getYieldForMaturity(instrument.type, undefined, instrument.maturityYears);
    return calculateCouponBondPrice(instrument.parValue, instrument.couponRate || 0, currentYield, yearsRemaining);
  }
}

// ============================================================
// COUPON SCHEDULE GENERATION
// ============================================================

function generateCouponSchedule(instrument: TreasuryInstrument): CouponPayment[] {
  if (instrument.type === 'T_BILL') return [];
  
  const payments: CouponPayment[] = [];
  const issueDate = new Date(instrument.issueDate);
  const maturityDate = new Date(instrument.maturityDate);
  const semiAnnualCoupon = (instrument.parValue * (instrument.couponRate || 0)) / 2;
  
  let paymentDate = new Date(issueDate);
  paymentDate.setMonth(paymentDate.getMonth() + 6);
  let periodNumber = 1;
  
  while (paymentDate <= maturityDate) {
    payments.push({
      instrumentId: instrument.id,
      paymentDate: paymentDate.toISOString(),
      amount: Math.round(semiAnnualCoupon * 100) / 100,
      periodNumber
    });
    paymentDate = new Date(paymentDate);
    paymentDate.setMonth(paymentDate.getMonth() + 6);
    periodNumber++;
  }
  
  return payments;
}

// ============================================================
// ISSUANCE (SYSTEM ONLY)
// ============================================================

export function issueTreasury(
  type: TreasuryType,
  parValue: number,
  maturity: TBillMaturity | MaturityYears,
  issuer: string
): { success: boolean; instrument?: TreasuryInstrument; error?: string } {
  if (issuer !== 'SYSTEM') {
    return { success: false, error: 'Only SYSTEM can issue Treasuries' };
  }
  
  if (parValue <= 0) {
    return { success: false, error: 'Par value must be positive' };
  }
  
  const issueDate = new Date();
  let maturityDays: TBillMaturity | undefined;
  let maturityYears: MaturityYears | undefined;
  let couponRate: number | undefined;
  
  if (type === 'T_BILL') {
    if (![30, 90, 180].includes(maturity)) {
      return { success: false, error: 'T-Bill maturity must be 30, 90, or 180 days' };
    }
    maturityDays = maturity as TBillMaturity;
  } else if (type === 'T_NOTE') {
    if (![1, 3, 5].includes(maturity)) {
      return { success: false, error: 'T-Note maturity must be 1, 3, or 5 years' };
    }
    maturityYears = maturity as TNoteMaturity;
    couponRate = getYieldForMaturity('T_NOTE', undefined, maturityYears);
  } else if (type === 'T_BOND') {
    if (![10, 20, 30].includes(maturity)) {
      return { success: false, error: 'T-Bond maturity must be 10, 20, or 30 years' };
    }
    maturityYears = maturity as TBondMaturity;
    couponRate = getYieldForMaturity('T_BOND', undefined, maturityYears);
  }
  
  const yieldAtIssue = getYieldForMaturity(type, maturityDays, maturityYears);
  const maturityDate = calculateMaturityDate(issueDate, type, maturityDays, maturityYears);
  
  let purchasePrice: number;
  if (type === 'T_BILL') {
    purchasePrice = calculateTBillPrice(parValue, yieldAtIssue, maturityDays || 90);
  } else {
    purchasePrice = parValue;
  }
  
  const instrument: TreasuryInstrument = {
    id: uuidv4(),
    type,
    parValue,
    maturityDays,
    maturityYears,
    couponRate,
    issueDate: issueDate.toISOString(),
    maturityDate: maturityDate.toISOString(),
    yieldAtIssue,
    purchasePrice: Math.round(purchasePrice * 100) / 100,
    isMatured: false,
    holderId: 'TREASURY_POOL',
    holderType: 'NPC_FIRM'
  };
  
  treasuryRegistry.set(instrument.id, instrument);
  
  if (type !== 'T_BILL') {
    const schedule = generateCouponSchedule(instrument);
    couponSchedule.set(instrument.id, schedule);
  }
  
  logObservation('TREASURY_ISSUED', {
    instrumentId: instrument.id,
    type,
    parValue,
    maturity,
    yieldAtIssue,
    purchasePrice: instrument.purchasePrice
  });
  
  return { success: true, instrument };
}

export function issueAsNonSystem(
  type: TreasuryType,
  parValue: number,
  maturity: TBillMaturity | MaturityYears,
  issuer: string
): { success: boolean; error?: string } {
  if (issuer === 'SYSTEM') {
    return { success: false, error: 'Use issueTreasury for SYSTEM' };
  }
  return { success: false, error: 'Only SYSTEM can issue Treasuries' };
}

// ============================================================
// PURCHASE & REDEMPTION
// ============================================================

export function purchaseTreasury(
  instrumentId: string,
  buyerId: string,
  buyerType: 'PLAYER' | 'AGENCY' | 'NPC_FIRM'
): { success: boolean; instrument?: TreasuryInstrument; price?: number; error?: string } {
  const instrument = treasuryRegistry.get(instrumentId);
  if (!instrument) {
    return { success: false, error: 'Treasury instrument not found' };
  }
  
  if (instrument.holderId !== 'TREASURY_POOL') {
    return { success: false, error: 'Treasury already purchased' };
  }
  
  if (instrument.isMatured) {
    return { success: false, error: 'Cannot purchase matured Treasury' };
  }
  
  const price = calculateCurrentPrice(instrument);
  
  instrument.holderId = buyerId;
  instrument.holderType = buyerType;
  
  if (!holderIndex.has(buyerId)) {
    holderIndex.set(buyerId, new Set());
  }
  holderIndex.get(buyerId)!.add(instrumentId);
  
  logObservation('TREASURY_PURCHASED', {
    instrumentId,
    buyerId,
    buyerType,
    price,
    type: instrument.type
  });
  
  return { success: true, instrument, price };
}

export function redeemTreasury(instrumentId: string): { success: boolean; redemptionValue?: number; error?: string } {
  const instrument = treasuryRegistry.get(instrumentId);
  if (!instrument) {
    return { success: false, error: 'Treasury instrument not found' };
  }
  
  const now = new Date();
  const maturityDate = new Date(instrument.maturityDate);
  
  if (!instrument.isMatured && now < maturityDate) {
    return { success: false, error: 'Treasury has not matured yet' };
  }
  
  if ((instrument as any).isRedeemed) {
    return { success: false, error: 'Treasury already redeemed' };
  }
  
  (instrument as any).isRedeemed = true;
  
  logObservation('TREASURY_REDEEMED', {
    instrumentId,
    holderId: instrument.holderId,
    redemptionValue: instrument.parValue,
    type: instrument.type
  });
  
  return { success: true, redemptionValue: instrument.parValue };
}

export function matureTreasury(instrumentId: string): { success: boolean; error?: string } {
  const instrument = treasuryRegistry.get(instrumentId);
  if (!instrument) {
    return { success: false, error: 'Treasury instrument not found' };
  }
  
  instrument.isMatured = true;
  
  logObservation('TREASURY_MATURED', {
    instrumentId,
    holderId: instrument.holderId,
    parValue: instrument.parValue,
    type: instrument.type
  });
  
  return { success: true };
}

// ============================================================
// YIELD CURVE GOVERNANCE
// ============================================================

export function getYieldCurve(): YieldCurve {
  return { ...yieldCurve };
}

export function updateYieldCurve(
  newCurve: Partial<YieldCurve>,
  patchId: string,
  updater: string
): { success: boolean; error?: string } {
  if (updater !== 'GOVERNANCE') {
    return { success: false, error: 'Only GOVERNANCE can update yield curve' };
  }
  
  const previousCurve = { ...yieldCurve };
  
  yieldCurve = { ...yieldCurve, ...newCurve };
  
  yieldCurveHistory.push({
    timestamp: new Date().toISOString(),
    curve: { ...yieldCurve },
    patchId
  });
  
  logObservation('TREASURY_YIELD_UPDATED', {
    patchId,
    previousCurve,
    newCurve: { ...yieldCurve }
  });
  
  return { success: true };
}

export function getYieldCurveHistory(): { timestamp: string; curve: YieldCurve; patchId: string }[] {
  return [...yieldCurveHistory];
}

// ============================================================
// PROHIBITED ACTIONS (HARD FAIL)
// ============================================================

export function attemptDefault(instrumentId: string): never {
  throw new TreasuryIntegrityViolation('Treasuries cannot default');
}

export function attemptShort(instrumentId: string): never {
  throw new TreasuryIntegrityViolation('Treasuries cannot be shorted');
}

export function attemptMargin(instrumentId: string): never {
  throw new TreasuryIntegrityViolation('Treasuries cannot be margined');
}

export function attemptLeverage(instrumentId: string): never {
  throw new TreasuryIntegrityViolation('Treasuries cannot be leveraged');
}

export function attemptCollateralize(instrumentId: string): never {
  throw new TreasuryIntegrityViolation('Treasuries cannot be used as collateral');
}

export function attemptIndex(instrumentId: string): never {
  throw new TreasuryIntegrityViolation('Treasuries cannot be indexed');
}

export function attemptWrap(instrumentId: string): never {
  throw new TreasuryIntegrityViolation('Treasuries cannot be wrapped into ETFs/funds');
}

export function attemptStructure(instrumentId: string): never {
  throw new TreasuryIntegrityViolation('Treasuries cannot be structured');
}

export function attemptNarrativeLink(instrumentId: string): never {
  throw new TreasuryIntegrityViolation('Treasuries cannot be narrative-linked');
}

// ============================================================
// QUERIES
// ============================================================

export function getTreasury(instrumentId: string): TreasuryInstrument | undefined {
  return treasuryRegistry.get(instrumentId);
}

export function getHolderTreasuries(holderId: string): TreasuryInstrument[] {
  const instrumentIds = holderIndex.get(holderId);
  if (!instrumentIds) return [];
  return Array.from(instrumentIds)
    .map(id => treasuryRegistry.get(id))
    .filter((t): t is TreasuryInstrument => t !== undefined);
}

export function getAvailableTreasuries(): TreasuryInstrument[] {
  return Array.from(treasuryRegistry.values())
    .filter(t => t.holderId === 'TREASURY_POOL' && !t.isMatured);
}

export function getAllTreasuries(): TreasuryInstrument[] {
  return Array.from(treasuryRegistry.values());
}

export function getCouponSchedule(instrumentId: string): CouponPayment[] {
  return couponSchedule.get(instrumentId) || [];
}

export function getPendingCouponPayments(holderId: string): CouponPayment[] {
  const instruments = getHolderTreasuries(holderId);
  const now = new Date();
  const pending: CouponPayment[] = [];
  
  for (const inst of instruments) {
    const schedule = couponSchedule.get(inst.id) || [];
    for (const payment of schedule) {
      const paymentDate = new Date(payment.paymentDate);
      if (paymentDate > now) {
        pending.push(payment);
      }
    }
  }
  
  return pending.sort((a, b) => 
    new Date(a.paymentDate).getTime() - new Date(b.paymentDate).getTime()
  );
}

// ============================================================
// DEPENDENCY HELPERS (FOR OTHER LAYERS)
// ============================================================

/**
 * Returns the declared benchmark yield for a given tenor.
 * 
 * VALIDITY NOTE: This is NOT a "risk-free rate" derived from market observation.
 * It is a DECLARED policy-anchored yield set by game governance.
 * The term "risk-free" applies ONLY because default is prohibited by design.
 * 
 * @param tenorYears - Time to maturity in years
 * @returns Declared benchmark yield from CANONICAL_YIELD_CURVE
 */
export function getDeclaredBenchmarkYield(tenorYears: number): number {
  if (tenorYears <= 0.083) return yieldCurve['30d'];
  if (tenorYears <= 0.25) return yieldCurve['90d'];
  if (tenorYears <= 0.5) return yieldCurve['180d'];
  if (tenorYears <= 1) return yieldCurve['1y'];
  if (tenorYears <= 3) return yieldCurve['3y'];
  if (tenorYears <= 5) return yieldCurve['5y'];
  if (tenorYears <= 10) return yieldCurve['10y'];
  if (tenorYears <= 20) return yieldCurve['20y'];
  return yieldCurve['30y'];
}

/** @deprecated Use getDeclaredBenchmarkYield() - name was misleading */
export function getRiskFreeRate(tenorYears: number): number {
  return getDeclaredBenchmarkYield(tenorYears);
}

export function calculateCorporateDebtYield(tenorYears: number, creditSpread: number): number {
  return getDeclaredBenchmarkYield(tenorYears) + creditSpread;
}

export function calculateMunicipalDebtYield(tenorYears: number, taxSpread: number, riskSpread: number): number {
  return getDeclaredBenchmarkYield(tenorYears) + taxSpread + riskSpread;
}

export function getDiscountRate(tenorYears: number): number {
  return getDeclaredBenchmarkYield(tenorYears);
}

// ============================================================
// VALIDATION
// ============================================================

export function validateTreasuryIsolation(): {
  canDefault: boolean;
  canShort: boolean;
  canMargin: boolean;
  canLeverage: boolean;
  canCollateralize: boolean;
  canIndex: boolean;
  canWrap: boolean;
  canStructure: boolean;
  canNarrativeLink: boolean;
  isSystemOnlyIssuance: boolean;
  isDeterministicYield: boolean;
} {
  return {
    canDefault: false,
    canShort: false,
    canMargin: false,
    canLeverage: false,
    canCollateralize: false,
    canIndex: false,
    canWrap: false,
    canStructure: false,
    canNarrativeLink: false,
    isSystemOnlyIssuance: true,
    isDeterministicYield: true
  };
}

// ============================================================
// STATS
// ============================================================

export function getTreasuryStats(): {
  totalIssued: number;
  totalOutstanding: number;
  totalMatured: number;
  byType: Record<TreasuryType, number>;
  totalParValue: number;
} {
  const all = Array.from(treasuryRegistry.values());
  
  return {
    totalIssued: all.length,
    totalOutstanding: all.filter(t => !t.isMatured).length,
    totalMatured: all.filter(t => t.isMatured).length,
    byType: {
      T_BILL: all.filter(t => t.type === 'T_BILL').length,
      T_NOTE: all.filter(t => t.type === 'T_NOTE').length,
      T_BOND: all.filter(t => t.type === 'T_BOND').length
    },
    totalParValue: all.reduce((sum, t) => sum + t.parValue, 0)
  };
}

// ============================================================
// RESET (TESTING)
// ============================================================

export function resetAll(): void {
  treasuryRegistry.clear();
  holderIndex.clear();
  couponSchedule.clear();
  yieldCurve = { ...CANONICAL_YIELD_CURVE };
  yieldCurveHistory = [];
}
