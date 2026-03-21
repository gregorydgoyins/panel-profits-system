/**
 * CORPORATE DEBT LAYER — RISK OVER TIME, EARNED OR LOST
 * 
 * "How much extra yield must be paid to compensate for the possibility of incompetence?"
 * 
 * Corporate Debt sits directly above Treasury and introduces:
 * - Credit risk
 * - Reputation sensitivity
 * - Default and recovery
 * - Consequences that persist
 * 
 * CorporateYield = TreasuryYield(tenor) + CreditSpread
 */

import { v4 as uuidv4 } from 'uuid';
import { record, type EventType } from './observation/stenographer';
import { getRiskFreeRate } from './treasuryService';

// ============================================================
// CUSTOM ERROR TYPES
// ============================================================

export class CorporateDebtIntegrityViolation extends Error {
  constructor(message: string) {
    super(`CORPORATE_DEBT_INTEGRITY_VIOLATION: ${message}`);
    this.name = 'CorporateDebtIntegrityViolation';
  }
}

export class CrossPlaneViolation extends Error {
  constructor(message: string) {
    super(`CROSS_PLANE_VIOLATION: ${message}`);
    this.name = 'CrossPlaneViolation';
  }
}

// ============================================================
// TYPES
// ============================================================

export type IssuerType = 'PUBLISHER' | 'FRANCHISE' | 'IMPRINT' | 'INDEPENDENT';

export type InstrumentType = 
  | 'SHORT_TERM_NOTE'    // 1-3 years, annual coupon
  | 'MEDIUM_TERM_NOTE'   // 5-7 years, semi-annual coupon
  | 'LONG_TERM_BOND'     // 10-30 years, semi-annual coupon
  | 'ZERO_COUPON_NOTE';  // Discount, Senior Partner only

export type DebtState = 'ACTIVE' | 'STRESSED' | 'DISTRESSED' | 'DEFAULTED';

export type SectorStress = 'NORMAL' | 'ELEVATED' | 'CRISIS';

export type ExecutiveRole = 'CPO' | 'CRO' | 'CLO' | 'CGO' | 'CEO';

export interface Issuer {
  id: string;
  name: string;
  type: IssuerType;
  houseAlignment?: string;
  priorFailures: number;
  autopsyResponsibility: boolean;
  recoveryLegend: boolean;
  tradesLast30Days: number;
}

export interface CorporateBond {
  id: string;
  issuerId: string;
  issuerType: IssuerType;
  instrumentType: InstrumentType;
  parValue: number;
  tenorYears: number;
  couponRate: number;
  issueDate: string;
  maturityDate: string;
  purchasePrice: number;
  state: DebtState;
  missedPayments: number;
  holderId: string | null;
  holderType: 'PLAYER' | 'AGENCY' | 'NPC_FIRM' | null;
  draftedBy: string | null;
  approvedBy: string | null;
  houseAlignment?: string;
  recoveryRate?: number;
  isRedeemed: boolean;
}

export interface CouponPayment {
  bondId: string;
  paymentDate: string;
  scheduledAmount: number;
  actualAmount: number;
  paid: boolean;
  periodNumber: number;
}

export interface DebtAutopsy {
  id: string;
  bondId: string;
  issuerId: string;
  causeOfFailure: string;
  responsibleExecutives: string[];
  agencyExposure: number;
  houseConflicts: string[];
  sectorStressAtDefault: SectorStress;
  totalMissedPayments: number;
  recoveryRate: number;
  recoveryAmount: number;
  timestamp: string;
}

export interface CreditSpreadComponents {
  baseIssuerRisk: number;
  reputationAdjustment: number;
  sectorStressAdjustment: number;
  liquidityPenalty: number;
  total: number;
}

// ============================================================
// CANONICAL TABLES (LOCKED)
// ============================================================

const BASE_ISSUER_RISK: Record<IssuerType, number> = {
  PUBLISHER: 0.0050,      // +0.50%
  FRANCHISE: 0.0090,      // +0.90%
  IMPRINT: 0.0140,        // +1.40%
  INDEPENDENT: 0.0225     // +2.25%
};

const RECOVERY_RATES: Record<IssuerType, number> = {
  PUBLISHER: 0.60,        // 60%
  FRANCHISE: 0.45,        // 45%
  IMPRINT: 0.30,          // 30%
  INDEPENDENT: 0.15       // 15%
};

const SECTOR_STRESS_ADJUSTMENT: Record<SectorStress, number> = {
  NORMAL: 0.0000,         // +0.00%
  ELEVATED: 0.0050,       // +0.50%
  CRISIS: 0.0150          // +1.50%
};

const COUPON_REDUCTION: Record<DebtState, number> = {
  ACTIVE: 1.0,            // 100%
  STRESSED: 0.75,         // 75% (25% reduction)
  DISTRESSED: 0.50,       // 50% (50% reduction)
  DEFAULTED: 0.0          // 0%
};

// ============================================================
// STATE
// ============================================================

const issuerRegistry: Map<string, Issuer> = new Map();
const bondRegistry: Map<string, CorporateBond> = new Map();
const couponSchedules: Map<string, CouponPayment[]> = new Map();
const autopsyRegistry: Map<string, DebtAutopsy> = new Map();
const holderIndex: Map<string, Set<string>> = new Map();

let currentSectorStress: SectorStress = 'NORMAL';
let observationCallback: ((event: string, data: any) => void) | null = null;

// ============================================================
// OBSERVATION
// ============================================================

export function setObservationCallback(cb: (event: string, data: any) => void): void {
  observationCallback = cb;
}

function logObservation(event: EventType, data: any): void {
  const details = JSON.stringify(data);
  record('CORPORATE_DEBT', event, details);
  if (observationCallback) {
    observationCallback(event, data);
  }
}

// ============================================================
// CREDIT SPREAD CALCULATION (DETERMINISTIC)
// 
// VALIDITY NOTE: Liquidity is encoded ONCE here in creditSpread.total.
// This is for Corporate Debt (issuer-backed bonds). Do NOT add additional
// liquidity adjustments when using this spread for pricing.
// 
// WAV-backed bonds (publisher bonds tied to comic assets) use a SEPARATE
// liquidity calculation in bondPricing.ts - these are different asset classes.
// ============================================================

export function calculateCreditSpread(issuer: Issuer): CreditSpreadComponents {
  const baseIssuerRisk = BASE_ISSUER_RISK[issuer.type];
  
  let reputationAdjustment = 0;
  if (issuer.priorFailures > 0) {
    reputationAdjustment += 0.0075; // +0.75%
  }
  if (issuer.autopsyResponsibility) {
    reputationAdjustment += 0.0125; // +1.25%
  }
  if (issuer.recoveryLegend) {
    reputationAdjustment -= 0.0050; // -0.50%
  }
  
  const sectorStressAdjustment = SECTOR_STRESS_ADJUSTMENT[currentSectorStress];
  
  let liquidityPenalty = 0;
  if (issuer.tradesLast30Days >= 20) {
    liquidityPenalty = 0;
  } else if (issuer.tradesLast30Days >= 10) {
    liquidityPenalty = 0.0030; // +0.30%
  } else {
    liquidityPenalty = 0.0075; // +0.75%
  }
  
  const total = baseIssuerRisk + reputationAdjustment + sectorStressAdjustment + liquidityPenalty;
  
  return {
    baseIssuerRisk,
    reputationAdjustment,
    sectorStressAdjustment,
    liquidityPenalty,
    total
  };
}

export function calculateCorporateYield(tenorYears: number, issuer: Issuer): number {
  const treasuryYield = getRiskFreeRate(tenorYears);
  const creditSpread = calculateCreditSpread(issuer);
  return treasuryYield + creditSpread.total;
}

// ============================================================
// PRICING (PV FORMULAS)
// ============================================================

export function calculateBondPrice(
  parValue: number,
  couponRate: number,
  yieldRate: number,
  tenorYears: number,
  paymentsPerYear: number
): number {
  if (couponRate === 0) {
    return parValue / Math.pow(1 + yieldRate, tenorYears);
  }
  
  const couponPayment = (parValue * couponRate) / paymentsPerYear;
  const totalPeriods = tenorYears * paymentsPerYear;
  const periodYield = yieldRate / paymentsPerYear;
  
  let pvCoupons = 0;
  for (let t = 1; t <= totalPeriods; t++) {
    pvCoupons += couponPayment / Math.pow(1 + periodYield, t);
  }
  
  const pvPar = parValue / Math.pow(1 + periodYield, totalPeriods);
  
  return Math.round((pvCoupons + pvPar) * 100) / 100;
}

export function calculateCurrentPrice(bond: CorporateBond): number {
  if (bond.state === 'DEFAULTED') {
    return bond.parValue * (bond.recoveryRate || 0);
  }
  
  const issuer = issuerRegistry.get(bond.issuerId);
  if (!issuer) return 0;
  
  const now = new Date();
  const maturityDate = new Date(bond.maturityDate);
  
  if (now >= maturityDate) {
    return bond.parValue;
  }
  
  const yearsRemaining = (maturityDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24 * 365);
  const currentYield = calculateCorporateYield(yearsRemaining, issuer);
  const paymentsPerYear = bond.instrumentType === 'SHORT_TERM_NOTE' ? 1 : 2;
  
  return calculateBondPrice(bond.parValue, bond.couponRate, currentYield, yearsRemaining, paymentsPerYear);
}

// ============================================================
// ISSUER MANAGEMENT
// ============================================================

export function registerIssuer(issuer: Issuer): { success: boolean; error?: string } {
  if (issuerRegistry.has(issuer.id)) {
    return { success: false, error: 'Issuer already registered' };
  }
  issuerRegistry.set(issuer.id, issuer);
  return { success: true };
}

export function getIssuer(issuerId: string): Issuer | undefined {
  return issuerRegistry.get(issuerId);
}

export function updateIssuerTrades(issuerId: string, trades: number): void {
  const issuer = issuerRegistry.get(issuerId);
  if (issuer) {
    issuer.tradesLast30Days = trades;
  }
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

// ============================================================
// COUPON SCHEDULE GENERATION
// ============================================================

function generateCouponSchedule(bond: CorporateBond): CouponPayment[] {
  if (bond.instrumentType === 'ZERO_COUPON_NOTE') return [];
  
  const payments: CouponPayment[] = [];
  const issueDate = new Date(bond.issueDate);
  const maturityDate = new Date(bond.maturityDate);
  
  const paymentsPerYear = bond.instrumentType === 'SHORT_TERM_NOTE' ? 1 : 2;
  const monthsPerPeriod = 12 / paymentsPerYear;
  const couponAmount = (bond.parValue * bond.couponRate) / paymentsPerYear;
  
  let paymentDate = new Date(issueDate);
  paymentDate.setMonth(paymentDate.getMonth() + monthsPerPeriod);
  let periodNumber = 1;
  
  while (paymentDate <= maturityDate) {
    payments.push({
      bondId: bond.id,
      paymentDate: paymentDate.toISOString(),
      scheduledAmount: Math.round(couponAmount * 100) / 100,
      actualAmount: 0,
      paid: false,
      periodNumber
    });
    paymentDate = new Date(paymentDate);
    paymentDate.setMonth(paymentDate.getMonth() + monthsPerPeriod);
    periodNumber++;
  }
  
  return payments;
}

// ============================================================
// ISSUANCE (ROLE-GATED)
// ============================================================

export function draftBondIssuance(
  issuerId: string,
  instrumentType: InstrumentType,
  parValue: number,
  tenorYears: number,
  drafterRole: string,
  drafterId: string,
  houseAlignment?: string
): { success: boolean; bondId?: string; error?: string } {
  if (!validateDraftRole(drafterRole)) {
    throw new CrossPlaneViolation('Only C-Level executives can draft bond issuance');
  }
  
  const issuer = issuerRegistry.get(issuerId);
  if (!issuer) {
    return { success: false, error: 'Issuer not found' };
  }
  
  if (parValue <= 0) {
    return { success: false, error: 'Par value must be positive' };
  }
  
  if (instrumentType === 'SHORT_TERM_NOTE' && (tenorYears < 1 || tenorYears > 3)) {
    return { success: false, error: 'Short-term notes must be 1-3 years' };
  }
  if (instrumentType === 'MEDIUM_TERM_NOTE' && (tenorYears < 5 || tenorYears > 7)) {
    return { success: false, error: 'Medium-term notes must be 5-7 years' };
  }
  if (instrumentType === 'LONG_TERM_BOND' && (tenorYears < 10 || tenorYears > 30)) {
    return { success: false, error: 'Long-term bonds must be 10-30 years' };
  }
  if (instrumentType === 'ZERO_COUPON_NOTE' && (tenorYears < 1 || tenorYears > 10)) {
    return { success: false, error: 'Zero-coupon notes must be 1-10 years' };
  }
  
  const corporateYield = calculateCorporateYield(tenorYears, issuer);
  const couponRate = instrumentType === 'ZERO_COUPON_NOTE' ? 0 : corporateYield;
  
  const issueDate = new Date();
  const maturityDate = new Date(issueDate);
  maturityDate.setFullYear(maturityDate.getFullYear() + tenorYears);
  
  const paymentsPerYear = instrumentType === 'SHORT_TERM_NOTE' ? 1 : 2;
  const purchasePrice = calculateBondPrice(parValue, couponRate, corporateYield, tenorYears, paymentsPerYear);
  
  const bond: CorporateBond = {
    id: uuidv4(),
    issuerId,
    issuerType: issuer.type,
    instrumentType,
    parValue,
    tenorYears,
    couponRate,
    issueDate: issueDate.toISOString(),
    maturityDate: maturityDate.toISOString(),
    purchasePrice,
    state: 'ACTIVE',
    missedPayments: 0,
    holderId: null,
    holderType: null,
    draftedBy: drafterId,
    approvedBy: null,
    houseAlignment,
    isRedeemed: false
  };
  
  bondRegistry.set(bond.id, bond);
  
  const schedule = generateCouponSchedule(bond);
  couponSchedules.set(bond.id, schedule);
  
  return { success: true, bondId: bond.id };
}

export function approveBondIssuance(
  bondId: string,
  approverRole: string,
  approverId: string
): { success: boolean; error?: string } {
  if (!validateApprovalRole(approverRole)) {
    throw new CrossPlaneViolation('Only Agency Owner can approve bond issuance');
  }
  
  const bond = bondRegistry.get(bondId);
  if (!bond) {
    return { success: false, error: 'Bond not found' };
  }
  
  if (bond.approvedBy) {
    return { success: false, error: 'Bond already approved' };
  }
  
  bond.approvedBy = approverId;
  
  logObservation('CORPORATE_DEBT_ISSUED', {
    bondId,
    issuerId: bond.issuerId,
    issuerType: bond.issuerType,
    instrumentType: bond.instrumentType,
    parValue: bond.parValue,
    tenorYears: bond.tenorYears,
    couponRate: bond.couponRate
  });
  
  return { success: true };
}

export function vetoBondIssuance(
  bondId: string,
  vetoerRole: string
): { success: boolean; error?: string } {
  if (vetoerRole !== 'CGO') {
    throw new CrossPlaneViolation('Only CGO can veto bond issuance');
  }
  
  const bond = bondRegistry.get(bondId);
  if (!bond) {
    return { success: false, error: 'Bond not found' };
  }
  
  bondRegistry.delete(bondId);
  couponSchedules.delete(bondId);
  
  return { success: true };
}

// ============================================================
// EXECUTION (SENIOR PARTNER ONLY)
// ============================================================

export function purchaseBond(
  bondId: string,
  buyerId: string,
  buyerType: 'PLAYER' | 'AGENCY' | 'NPC_FIRM',
  executorRole: string
): { success: boolean; price?: number; error?: string } {
  if (!validateExecutionRole(executorRole)) {
    throw new CrossPlaneViolation('Only Senior Partner can execute bond purchases');
  }
  
  const bond = bondRegistry.get(bondId);
  if (!bond) {
    return { success: false, error: 'Bond not found' };
  }
  
  if (!bond.approvedBy) {
    return { success: false, error: 'Bond not yet approved' };
  }
  
  if (bond.holderId) {
    return { success: false, error: 'Bond already purchased' };
  }
  
  if (bond.state === 'DEFAULTED') {
    return { success: false, error: 'Cannot purchase defaulted bond' };
  }
  
  const price = calculateCurrentPrice(bond);
  
  bond.holderId = buyerId;
  bond.holderType = buyerType;
  
  if (!holderIndex.has(buyerId)) {
    holderIndex.set(buyerId, new Set());
  }
  holderIndex.get(buyerId)!.add(bondId);
  
  return { success: true, price };
}

export function sellBond(
  bondId: string,
  executorRole: string
): { success: boolean; price?: number; error?: string } {
  if (!validateExecutionRole(executorRole)) {
    throw new CrossPlaneViolation('Only Senior Partner can execute bond sales');
  }
  
  const bond = bondRegistry.get(bondId);
  if (!bond) {
    return { success: false, error: 'Bond not found' };
  }
  
  if (!bond.holderId) {
    return { success: false, error: 'Bond not owned' };
  }
  
  if (bond.state === 'DEFAULTED') {
    return { success: false, error: 'Cannot sell defaulted bond' };
  }
  
  const price = calculateCurrentPrice(bond);
  
  holderIndex.get(bond.holderId)?.delete(bondId);
  bond.holderId = null;
  bond.holderType = null;
  
  return { success: true, price };
}

// ============================================================
// COUPON PAYMENTS
// ============================================================

export function processCouponPayment(bondId: string, periodNumber: number): { 
  success: boolean; 
  amount?: number; 
  missed?: boolean;
  error?: string 
} {
  const bond = bondRegistry.get(bondId);
  if (!bond) {
    return { success: false, error: 'Bond not found' };
  }
  
  if (bond.state === 'DEFAULTED') {
    return { success: false, error: 'Bond is in default' };
  }
  
  const schedule = couponSchedules.get(bondId);
  if (!schedule) {
    return { success: false, error: 'No coupon schedule' };
  }
  
  const payment = schedule.find(p => p.periodNumber === periodNumber);
  if (!payment) {
    return { success: false, error: 'Payment period not found' };
  }
  
  if (payment.paid) {
    return { success: false, error: 'Payment already processed' };
  }
  
  const reduction = COUPON_REDUCTION[bond.state];
  const actualAmount = Math.round(payment.scheduledAmount * reduction * 100) / 100;
  
  payment.actualAmount = actualAmount;
  payment.paid = true;
  
  logObservation('COUPON_PAID', {
    bondId,
    periodNumber,
    scheduledAmount: payment.scheduledAmount,
    actualAmount,
    state: bond.state
  });
  
  return { success: true, amount: actualAmount, missed: false };
}

export function recordMissedPayment(bondId: string, periodNumber: number): {
  success: boolean;
  newState?: DebtState;
  error?: string;
} {
  const bond = bondRegistry.get(bondId);
  if (!bond) {
    return { success: false, error: 'Bond not found' };
  }
  
  if (bond.state === 'DEFAULTED') {
    return { success: false, error: 'Bond already defaulted' };
  }
  
  bond.missedPayments++;
  
  const previousState = bond.state;
  let newState: DebtState = bond.state;
  if (bond.missedPayments === 1) {
    newState = 'STRESSED';
  } else if (bond.missedPayments === 2) {
    newState = 'DISTRESSED';
  } else if (bond.missedPayments >= 3) {
    newState = 'DEFAULTED';
  }
  
  if (newState !== previousState) {
    bond.state = newState;
    
    logObservation('GOVERNANCE_DOWNGRADE', {
      bondId,
      previousState,
      newState,
      missedPayments: bond.missedPayments
    });
  }
  
  logObservation('COUPON_MISSED', {
    bondId,
    periodNumber,
    totalMissed: bond.missedPayments,
    currentState: bond.state
  });
  
  if (newState === 'DEFAULTED') {
    return triggerDefault(bondId);
  }
  
  return { success: true, newState };
}

// ============================================================
// DEFAULT & RECOVERY
// ============================================================

function triggerDefault(bondId: string): { success: boolean; newState: DebtState; error?: string } {
  const bond = bondRegistry.get(bondId);
  if (!bond) {
    return { success: false, newState: 'ACTIVE', error: 'Bond not found' };
  }
  
  bond.state = 'DEFAULTED';
  bond.recoveryRate = RECOVERY_RATES[bond.issuerType];
  
  const issuer = issuerRegistry.get(bond.issuerId);
  if (issuer) {
    issuer.priorFailures++;
  }
  
  logObservation('DEFAULT_DECLARED', {
    bondId,
    issuerId: bond.issuerId,
    issuerType: bond.issuerType,
    parValue: bond.parValue,
    recoveryRate: bond.recoveryRate
  });
  
  return { success: true, newState: 'DEFAULTED' };
}

export function applyRecovery(
  bondId: string,
  responsibleExecutives: string[],
  causeOfFailure: string
): { success: boolean; recoveryAmount?: number; autopsy?: DebtAutopsy; error?: string } {
  const bond = bondRegistry.get(bondId);
  if (!bond) {
    return { success: false, error: 'Bond not found' };
  }
  
  if (bond.state !== 'DEFAULTED') {
    return { success: false, error: 'Bond is not in default' };
  }
  
  if (bond.isRedeemed) {
    return { success: false, error: 'Recovery already applied' };
  }
  
  const recoveryRate = bond.recoveryRate || RECOVERY_RATES[bond.issuerType];
  const recoveryAmount = Math.round(bond.parValue * recoveryRate * 100) / 100;
  
  const issuer = issuerRegistry.get(bond.issuerId);
  if (issuer) {
    issuer.autopsyResponsibility = true;
  }
  
  const autopsy: DebtAutopsy = {
    id: uuidv4(),
    bondId,
    issuerId: bond.issuerId,
    causeOfFailure,
    responsibleExecutives,
    agencyExposure: bond.parValue,
    houseConflicts: bond.houseAlignment ? [bond.houseAlignment] : [],
    sectorStressAtDefault: currentSectorStress,
    totalMissedPayments: bond.missedPayments,
    recoveryRate,
    recoveryAmount,
    timestamp: new Date().toISOString()
  };
  
  autopsyRegistry.set(autopsy.id, autopsy);
  bond.isRedeemed = true;
  
  logObservation('RECOVERY_APPLIED', {
    bondId,
    recoveryRate,
    recoveryAmount,
    holderId: bond.holderId
  });
  
  logObservation('AUTOPSY_PUBLISHED', {
    autopsyId: autopsy.id,
    bondId,
    issuerId: bond.issuerId,
    causeOfFailure,
    responsibleExecutives
  });
  
  return { success: true, recoveryAmount, autopsy };
}

// ============================================================
// MATURITY & REDEMPTION
// ============================================================

export function redeemAtMaturity(bondId: string): { success: boolean; redemptionValue?: number; error?: string } {
  const bond = bondRegistry.get(bondId);
  if (!bond) {
    return { success: false, error: 'Bond not found' };
  }
  
  const now = new Date();
  const maturityDate = new Date(bond.maturityDate);
  
  if (now < maturityDate) {
    return { success: false, error: 'Bond has not matured yet' };
  }
  
  if (bond.state === 'DEFAULTED') {
    return { success: false, error: 'Defaulted bond cannot mature normally' };
  }
  
  if (bond.isRedeemed) {
    return { success: false, error: 'Bond already redeemed' };
  }
  
  bond.isRedeemed = true;
  
  return { success: true, redemptionValue: bond.parValue };
}

// ============================================================
// SECTOR STRESS (GOVERNANCE ONLY)
// ============================================================

export function getSectorStress(): SectorStress {
  return currentSectorStress;
}

export function setSectorStress(
  newStress: SectorStress,
  updater: string
): { success: boolean; error?: string } {
  if (updater !== 'GOVERNANCE') {
    return { success: false, error: 'Only GOVERNANCE can set sector stress' };
  }
  
  const stressOrder: SectorStress[] = ['NORMAL', 'ELEVATED', 'CRISIS'];
  const currentIndex = stressOrder.indexOf(currentSectorStress);
  const newIndex = stressOrder.indexOf(newStress);
  
  if (newIndex < currentIndex) {
    return { success: false, error: 'Sector stress can only increase, never decrease' };
  }
  
  currentSectorStress = newStress;
  return { success: true };
}

// ============================================================
// STRUCTURAL ISOLATION (HARD FAIL)
// ============================================================

export function attemptAffectWAV(bondId: string): never {
  throw new CorporateDebtIntegrityViolation('Corporate Debt cannot affect WAV');
}

export function attemptAffectAVE(bondId: string): never {
  throw new CorporateDebtIntegrityViolation('Corporate Debt cannot affect AVE');
}

export function attemptAffectTAW(bondId: string): never {
  throw new CorporateDebtIntegrityViolation('Corporate Debt cannot affect TAW');
}

export function attemptCollateralize(bondId: string): never {
  throw new CorporateDebtIntegrityViolation('Corporate Debt cannot be collateralized');
}

export function attemptMargin(bondId: string): never {
  throw new CorporateDebtIntegrityViolation('Corporate Debt cannot be margined');
}

export function attemptWrap(bondId: string): never {
  throw new CorporateDebtIntegrityViolation('Corporate Debt cannot be wrapped');
}

export function attemptIndex(bondId: string): never {
  throw new CorporateDebtIntegrityViolation('Corporate Debt cannot be indexed');
}

export function attemptStructure(bondId: string): never {
  throw new CorporateDebtIntegrityViolation('Corporate Debt cannot be structured');
}

export function attemptNarrativeLink(bondId: string): never {
  throw new CorporateDebtIntegrityViolation('Corporate Debt cannot be narrative-linked');
}

export function attemptDerivative(bondId: string): never {
  throw new CorporateDebtIntegrityViolation('Corporate Debt cannot be used in derivatives');
}

// ============================================================
// QUERIES
// ============================================================

export function getBond(bondId: string): CorporateBond | undefined {
  return bondRegistry.get(bondId);
}

export function getHolderBonds(holderId: string): CorporateBond[] {
  const bondIds = holderIndex.get(holderId);
  if (!bondIds) return [];
  return Array.from(bondIds)
    .map(id => bondRegistry.get(id))
    .filter((b): b is CorporateBond => b !== undefined);
}

export function getAvailableBonds(): CorporateBond[] {
  return Array.from(bondRegistry.values())
    .filter(b => b.approvedBy && !b.holderId && b.state !== 'DEFAULTED');
}

export function getAllBonds(): CorporateBond[] {
  return Array.from(bondRegistry.values());
}

export function getCouponSchedule(bondId: string): CouponPayment[] {
  return couponSchedules.get(bondId) || [];
}

export function getAutopsy(bondId: string): DebtAutopsy | undefined {
  return Array.from(autopsyRegistry.values()).find(a => a.bondId === bondId);
}

export function getAllAutopsies(): DebtAutopsy[] {
  return Array.from(autopsyRegistry.values());
}

// ============================================================
// VALIDATION
// ============================================================

export function validateStructuralIsolation(): {
  canAffectWAV: boolean;
  canAffectAVE: boolean;
  canAffectTAW: boolean;
  canCollateralize: boolean;
  canMargin: boolean;
  canWrap: boolean;
  canIndex: boolean;
  canStructure: boolean;
  canNarrativeLink: boolean;
  canDerivative: boolean;
} {
  return {
    canAffectWAV: false,
    canAffectAVE: false,
    canAffectTAW: false,
    canCollateralize: false,
    canMargin: false,
    canWrap: false,
    canIndex: false,
    canStructure: false,
    canNarrativeLink: false,
    canDerivative: false
  };
}

// ============================================================
// STATS
// ============================================================

export function getCorporateDebtStats(): {
  totalIssued: number;
  totalActive: number;
  totalStressed: number;
  totalDistressed: number;
  totalDefaulted: number;
  totalParValue: number;
  averageCreditSpread: number;
} {
  const all = Array.from(bondRegistry.values());
  
  let totalSpread = 0;
  let spreadCount = 0;
  
  for (const bond of all) {
    const issuer = issuerRegistry.get(bond.issuerId);
    if (issuer) {
      totalSpread += calculateCreditSpread(issuer).total;
      spreadCount++;
    }
  }
  
  return {
    totalIssued: all.length,
    totalActive: all.filter(b => b.state === 'ACTIVE').length,
    totalStressed: all.filter(b => b.state === 'STRESSED').length,
    totalDistressed: all.filter(b => b.state === 'DISTRESSED').length,
    totalDefaulted: all.filter(b => b.state === 'DEFAULTED').length,
    totalParValue: all.reduce((sum, b) => sum + b.parValue, 0),
    averageCreditSpread: spreadCount > 0 ? totalSpread / spreadCount : 0
  };
}

// ============================================================
// RESET (TESTING)
// ============================================================

export function resetAll(): void {
  issuerRegistry.clear();
  bondRegistry.clear();
  couponSchedules.clear();
  autopsyRegistry.clear();
  holderIndex.clear();
  currentSectorStress = 'NORMAL';
}
