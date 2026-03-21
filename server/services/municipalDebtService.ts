/**
 * MUNICIPAL DEBT LAYER — TRUST BACKED BY GOVERNANCE, NOT PROFIT
 * 
 * "How much yield compensates for political risk, competence, and legitimacy?"
 * 
 * Municipal Debt sits between Treasury and Corporate Debt:
 * - Safer than Corporate Debt
 * - Riskier than Treasury
 * - Vulnerable to misgovernance, not market competition
 * 
 * MunicipalYield = TreasuryYield(tenor) + GovernanceSpread + PoliticalRiskAdjustment + LiquidityPenalty - TaxAdvantage
 */

import { v4 as uuidv4 } from 'uuid';
import { record, type EventType } from './observation/stenographer';
import { getRiskFreeRate } from './treasuryService';

// ============================================================
// CUSTOM ERROR TYPES
// ============================================================

export class MunicipalDebtIntegrityViolation extends Error {
  constructor(message: string) {
    super(`MUNICIPAL_DEBT_INTEGRITY_VIOLATION: ${message}`);
    this.name = 'MunicipalDebtIntegrityViolation';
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

export type IssuerType = 'MAJOR_CITY' | 'REGION' | 'DISTRICT' | 'SPECIAL_ZONE';

export type InstrumentType = 
  | 'GENERAL_OBLIGATION'   // Full taxing authority, lowest risk
  | 'REVENUE_BOND'         // Specific public revenues, higher risk
  | 'SPECIAL_DISTRICT_NOTE'; // Narrow mandate, highest political risk

export type GovernanceState = 'ACTIVE' | 'STRESSED' | 'DISTRESSED' | 'DEFAULTED';

export type HouseAlignment = 'STRONG_SUPPORT' | 'NEUTRAL' | 'OPPOSITION' | 'CONFLICT';

export type JurisdictionType = 'CORE_CANON_CITY' | 'RECOGNIZED_REGION' | 'DISTRICT_ZONE' | 'UNRECOGNIZED';

export type ExecutiveRole = 'CPO' | 'CRO' | 'CLO' | 'CGO' | 'CEO';

export interface MunicipalIssuer {
  id: string;
  name: string;
  type: IssuerType;
  jurisdictionType: JurisdictionType;
  houseAlignment: HouseAlignment;
  supportingHouses: string[];
  opposingHouses: string[];
  priorStressEvents: number;
  priorDefaults: number;
  recoveredDefault: boolean;
  tradesLast30Days: number;
}

export interface MunicipalBond {
  id: string;
  issuerId: string;
  issuerType: IssuerType;
  instrumentType: InstrumentType;
  jurisdictionType: JurisdictionType;
  parValue: number;
  tenorYears: number;
  couponRate: number;
  issueDate: string;
  maturityDate: string;
  purchasePrice: number;
  state: GovernanceState;
  governanceFailures: number;
  holderId: string | null;
  holderType: 'PLAYER' | 'AGENCY' | 'NPC_FIRM' | null;
  draftedBy: string | null;
  approvedBy: string | null;
  houseAlignment: HouseAlignment;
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

export interface MunicipalAutopsy {
  id: string;
  bondId: string;
  issuerId: string;
  governanceFailures: string[];
  houseConflicts: string[];
  responsibleExecutives: string[];
  agencyExposure: number;
  politicalInstabilityMarkers: string[];
  totalGovernanceFailures: number;
  recoveryRate: number;
  recoveryAmount: number;
  timestamp: string;
}

export interface MunicipalYieldComponents {
  treasuryYield: number;
  governanceSpread: number;
  politicalRiskAdjustment: number;
  liquidityPenalty: number;
  taxAdvantage: number;
  total: number;
}

// ============================================================
// CANONICAL TABLES (LOCKED)
// ============================================================

const GOVERNANCE_SPREAD: Record<IssuerType, number> = {
  MAJOR_CITY: 0.0040,      // +0.40%
  REGION: 0.0030,          // +0.30%
  DISTRICT: 0.0085,        // +0.85%
  SPECIAL_ZONE: 0.0120     // +1.20%
};

const HOUSE_ALIGNMENT_EFFECT: Record<HouseAlignment, number> = {
  STRONG_SUPPORT: -0.0030,  // -0.30%
  NEUTRAL: 0.0000,          // +0.00%
  OPPOSITION: 0.0060,       // +0.60%
  CONFLICT: 0.0100          // +1.00%
};

const TAX_ADVANTAGE: Record<JurisdictionType, number> = {
  CORE_CANON_CITY: 0.0040,   // -0.40%
  RECOGNIZED_REGION: 0.0030, // -0.30%
  DISTRICT_ZONE: 0.0015,     // -0.15%
  UNRECOGNIZED: 0.0000       // 0.00%
};

const RECOVERY_RATES: Record<IssuerType, number> = {
  MAJOR_CITY: 0.70,        // 70%
  REGION: 0.65,            // 65%
  DISTRICT: 0.40,          // 40%
  SPECIAL_ZONE: 0.25       // 25%
};

const COUPON_REDUCTION: Record<GovernanceState, number> = {
  ACTIVE: 1.0,            // 100%
  STRESSED: 0.80,         // 80% (20% reduction)
  DISTRESSED: 0.60,       // 60% (40% reduction)
  DEFAULTED: 0.0          // 0%
};

// ============================================================
// STATE
// ============================================================

const issuerRegistry: Map<string, MunicipalIssuer> = new Map();
const bondRegistry: Map<string, MunicipalBond> = new Map();
const couponSchedules: Map<string, CouponPayment[]> = new Map();
const autopsyRegistry: Map<string, MunicipalAutopsy> = new Map();
const holderIndex: Map<string, Set<string>> = new Map();

let observationCallback: ((event: string, data: any) => void) | null = null;

// ============================================================
// OBSERVATION
// ============================================================

export function setObservationCallback(cb: (event: string, data: any) => void): void {
  observationCallback = cb;
}

function logObservation(event: EventType, data: any): void {
  const details = JSON.stringify(data);
  record('MUNICIPAL_DEBT', event, details);
  if (observationCallback) {
    observationCallback(event, data);
  }
}

// ============================================================
// GOVERNANCE COMPETENCE SCORE
// ============================================================

function calculateGovernanceCompetenceAdjustment(issuer: MunicipalIssuer): number {
  let adjustment = 0;
  
  if (issuer.priorStressEvents === 0 && issuer.priorDefaults === 0) {
    adjustment -= 0.0015; // -0.15% for no failures
  }
  
  if (issuer.priorStressEvents > 0) {
    adjustment += 0.0025; // +0.25% for prior stress
  }
  
  if (issuer.priorDefaults > 0) {
    adjustment += 0.0075; // +0.75% for prior default
  }
  
  if (issuer.recoveredDefault) {
    adjustment = adjustment - 0.0075 + 0.0035; // Replace default penalty with recovered
  }
  
  return adjustment;
}

// ============================================================
// YIELD CALCULATION (DETERMINISTIC)
// ============================================================

export function calculateMunicipalYield(tenorYears: number, issuer: MunicipalIssuer): MunicipalYieldComponents {
  const treasuryYield = getRiskFreeRate(tenorYears);
  const governanceSpread = GOVERNANCE_SPREAD[issuer.type];
  
  const houseEffect = HOUSE_ALIGNMENT_EFFECT[issuer.houseAlignment];
  const competenceAdjustment = calculateGovernanceCompetenceAdjustment(issuer);
  const politicalRiskAdjustment = houseEffect + competenceAdjustment;
  
  let liquidityPenalty = 0;
  if (issuer.tradesLast30Days >= 20) {
    liquidityPenalty = 0;
  } else if (issuer.tradesLast30Days >= 10) {
    liquidityPenalty = 0.0030; // +0.30%
  } else {
    liquidityPenalty = 0.0075; // +0.75%
  }
  
  const taxAdvantage = TAX_ADVANTAGE[issuer.jurisdictionType];
  
  const total = treasuryYield + governanceSpread + politicalRiskAdjustment + liquidityPenalty - taxAdvantage;
  
  return {
    treasuryYield,
    governanceSpread,
    politicalRiskAdjustment,
    liquidityPenalty,
    taxAdvantage,
    total
  };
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

export function calculateCurrentPrice(bond: MunicipalBond): number {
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
  const currentYield = calculateMunicipalYield(yearsRemaining, issuer);
  const paymentsPerYear = 2; // Semi-annual for all municipal bonds
  
  return calculateBondPrice(bond.parValue, bond.couponRate, currentYield.total, yearsRemaining, paymentsPerYear);
}

// ============================================================
// ISSUER MANAGEMENT
// ============================================================

export function registerIssuer(issuer: MunicipalIssuer): { success: boolean; error?: string } {
  if (issuerRegistry.has(issuer.id)) {
    return { success: false, error: 'Issuer already registered' };
  }
  issuerRegistry.set(issuer.id, issuer);
  return { success: true };
}

export function getIssuer(issuerId: string): MunicipalIssuer | undefined {
  return issuerRegistry.get(issuerId);
}

export function updateIssuerTrades(issuerId: string, trades: number): void {
  const issuer = issuerRegistry.get(issuerId);
  if (issuer) {
    issuer.tradesLast30Days = trades;
  }
}

export function updateHouseAlignment(
  issuerId: string,
  newAlignment: HouseAlignment,
  supportingHouses: string[],
  opposingHouses: string[]
): { success: boolean; error?: string } {
  const issuer = issuerRegistry.get(issuerId);
  if (!issuer) {
    return { success: false, error: 'Issuer not found' };
  }
  
  const previousAlignment = issuer.houseAlignment;
  issuer.houseAlignment = newAlignment;
  issuer.supportingHouses = supportingHouses;
  issuer.opposingHouses = opposingHouses;
  
  logObservation('HOUSE_ALIGNMENT_CHANGED', {
    issuerId,
    previousAlignment,
    newAlignment,
    supportingHouses,
    opposingHouses
  });
  
  return { success: true };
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

function generateCouponSchedule(bond: MunicipalBond): CouponPayment[] {
  const payments: CouponPayment[] = [];
  const issueDate = new Date(bond.issueDate);
  const maturityDate = new Date(bond.maturityDate);
  
  const paymentsPerYear = 2; // Semi-annual for all municipal bonds
  const monthsPerPeriod = 6;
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
  drafterId: string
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
  
  if (tenorYears < 1 || tenorYears > 30) {
    return { success: false, error: 'Tenor must be 1-30 years' };
  }
  
  const yieldComponents = calculateMunicipalYield(tenorYears, issuer);
  const couponRate = yieldComponents.total;
  
  const issueDate = new Date();
  const maturityDate = new Date(issueDate);
  maturityDate.setFullYear(maturityDate.getFullYear() + tenorYears);
  
  const purchasePrice = calculateBondPrice(parValue, couponRate, couponRate, tenorYears, 2);
  
  const bond: MunicipalBond = {
    id: uuidv4(),
    issuerId,
    issuerType: issuer.type,
    instrumentType,
    jurisdictionType: issuer.jurisdictionType,
    parValue,
    tenorYears,
    couponRate,
    issueDate: issueDate.toISOString(),
    maturityDate: maturityDate.toISOString(),
    purchasePrice,
    state: 'ACTIVE',
    governanceFailures: 0,
    holderId: null,
    holderType: null,
    draftedBy: drafterId,
    approvedBy: null,
    houseAlignment: issuer.houseAlignment,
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
  
  logObservation('MUNICIPAL_DEBT_ISSUED', {
    bondId,
    issuerId: bond.issuerId,
    issuerType: bond.issuerType,
    instrumentType: bond.instrumentType,
    parValue: bond.parValue,
    tenorYears: bond.tenorYears,
    couponRate: bond.couponRate,
    jurisdictionType: bond.jurisdictionType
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
  
  logObservation('MUNICIPAL_COUPON_PAID', {
    bondId,
    periodNumber,
    scheduledAmount: payment.scheduledAmount,
    actualAmount,
    state: bond.state
  });
  
  return { success: true, amount: actualAmount };
}

// ============================================================
// GOVERNANCE FAILURES
// ============================================================

export function recordGovernanceFailure(
  bondId: string, 
  failureType: string
): {
  success: boolean;
  newState?: GovernanceState;
  error?: string;
} {
  const bond = bondRegistry.get(bondId);
  if (!bond) {
    return { success: false, error: 'Bond not found' };
  }
  
  if (bond.state === 'DEFAULTED') {
    return { success: false, error: 'Bond already defaulted' };
  }
  
  bond.governanceFailures++;
  
  const previousState = bond.state;
  let newState: GovernanceState = bond.state;
  if (bond.governanceFailures === 1) {
    newState = 'STRESSED';
  } else if (bond.governanceFailures === 2) {
    newState = 'DISTRESSED';
  } else if (bond.governanceFailures >= 3) {
    newState = 'DEFAULTED';
  }
  
  if (newState !== previousState) {
    bond.state = newState;
    
    logObservation('MUNICIPAL_GOVERNANCE_DOWNGRADE', {
      bondId,
      previousState,
      newState,
      governanceFailures: bond.governanceFailures,
      failureType
    });
  }
  
  logObservation('MUNICIPAL_COUPON_MISSED', {
    bondId,
    failureType,
    totalFailures: bond.governanceFailures,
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

function triggerDefault(bondId: string): { success: boolean; newState: GovernanceState; error?: string } {
  const bond = bondRegistry.get(bondId);
  if (!bond) {
    return { success: false, newState: 'ACTIVE', error: 'Bond not found' };
  }
  
  bond.state = 'DEFAULTED';
  bond.recoveryRate = RECOVERY_RATES[bond.issuerType];
  
  const issuer = issuerRegistry.get(bond.issuerId);
  if (issuer) {
    issuer.priorDefaults++;
  }
  
  logObservation('MUNICIPAL_DEFAULT_DECLARED', {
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
  governanceFailures: string[],
  politicalInstabilityMarkers: string[]
): { success: boolean; recoveryAmount?: number; autopsy?: MunicipalAutopsy; error?: string } {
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
  const houseConflicts = issuer ? issuer.opposingHouses : [];
  
  const autopsy: MunicipalAutopsy = {
    id: uuidv4(),
    bondId,
    issuerId: bond.issuerId,
    governanceFailures,
    houseConflicts,
    responsibleExecutives,
    agencyExposure: bond.parValue,
    politicalInstabilityMarkers,
    totalGovernanceFailures: bond.governanceFailures,
    recoveryRate,
    recoveryAmount,
    timestamp: new Date().toISOString()
  };
  
  autopsyRegistry.set(autopsy.id, autopsy);
  bond.isRedeemed = true;
  
  logObservation('MUNICIPAL_RECOVERY_APPLIED', {
    bondId,
    recoveryRate,
    recoveryAmount,
    holderId: bond.holderId
  });
  
  logObservation('MUNICIPAL_AUTOPSY_PUBLISHED', {
    autopsyId: autopsy.id,
    bondId,
    issuerId: bond.issuerId,
    governanceFailures,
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
// STRUCTURAL ISOLATION (HARD FAIL)
// ============================================================

export function attemptAffectWAV(bondId: string): never {
  throw new MunicipalDebtIntegrityViolation('Municipal Debt cannot affect WAV');
}

export function attemptAffectAVE(bondId: string): never {
  throw new MunicipalDebtIntegrityViolation('Municipal Debt cannot affect AVE');
}

export function attemptAffectTAW(bondId: string): never {
  throw new MunicipalDebtIntegrityViolation('Municipal Debt cannot affect TAW');
}

export function attemptCollateralize(bondId: string): never {
  throw new MunicipalDebtIntegrityViolation('Municipal Debt cannot be collateralized');
}

export function attemptMargin(bondId: string): never {
  throw new MunicipalDebtIntegrityViolation('Municipal Debt cannot be margined');
}

export function attemptWrap(bondId: string): never {
  throw new MunicipalDebtIntegrityViolation('Municipal Debt cannot be wrapped');
}

export function attemptStructure(bondId: string): never {
  throw new MunicipalDebtIntegrityViolation('Municipal Debt cannot be structured');
}

export function attemptNarrativeLink(bondId: string): never {
  throw new MunicipalDebtIntegrityViolation('Municipal Debt cannot be narrative-linked');
}

export function attemptDerivative(bondId: string): never {
  throw new MunicipalDebtIntegrityViolation('Municipal Debt cannot be used in derivatives');
}

// ============================================================
// QUERIES
// ============================================================

export function getBond(bondId: string): MunicipalBond | undefined {
  return bondRegistry.get(bondId);
}

export function getHolderBonds(holderId: string): MunicipalBond[] {
  const bondIds = holderIndex.get(holderId);
  if (!bondIds) return [];
  return Array.from(bondIds)
    .map(id => bondRegistry.get(id))
    .filter((b): b is MunicipalBond => b !== undefined);
}

export function getAvailableBonds(): MunicipalBond[] {
  return Array.from(bondRegistry.values())
    .filter(b => b.approvedBy && !b.holderId && b.state !== 'DEFAULTED');
}

export function getAllBonds(): MunicipalBond[] {
  return Array.from(bondRegistry.values());
}

export function getCouponSchedule(bondId: string): CouponPayment[] {
  return couponSchedules.get(bondId) || [];
}

export function getAutopsy(bondId: string): MunicipalAutopsy | undefined {
  return Array.from(autopsyRegistry.values()).find(a => a.bondId === bondId);
}

export function getAllAutopsies(): MunicipalAutopsy[] {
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
    canStructure: false,
    canNarrativeLink: false,
    canDerivative: false
  };
}

// ============================================================
// STATS
// ============================================================

export function getMunicipalDebtStats(): {
  totalIssued: number;
  totalActive: number;
  totalStressed: number;
  totalDistressed: number;
  totalDefaulted: number;
  totalParValue: number;
  averageYield: number;
  byIssuerType: Record<IssuerType, number>;
  byInstrumentType: Record<InstrumentType, number>;
} {
  const all = Array.from(bondRegistry.values());
  
  let totalYield = 0;
  let yieldCount = 0;
  
  for (const bond of all) {
    const issuer = issuerRegistry.get(bond.issuerId);
    if (issuer) {
      totalYield += calculateMunicipalYield(bond.tenorYears, issuer).total;
      yieldCount++;
    }
  }
  
  const byIssuerType: Record<IssuerType, number> = {
    MAJOR_CITY: 0,
    REGION: 0,
    DISTRICT: 0,
    SPECIAL_ZONE: 0
  };
  
  const byInstrumentType: Record<InstrumentType, number> = {
    GENERAL_OBLIGATION: 0,
    REVENUE_BOND: 0,
    SPECIAL_DISTRICT_NOTE: 0
  };
  
  for (const bond of all) {
    byIssuerType[bond.issuerType]++;
    byInstrumentType[bond.instrumentType]++;
  }
  
  return {
    totalIssued: all.length,
    totalActive: all.filter(b => b.state === 'ACTIVE').length,
    totalStressed: all.filter(b => b.state === 'STRESSED').length,
    totalDistressed: all.filter(b => b.state === 'DISTRESSED').length,
    totalDefaulted: all.filter(b => b.state === 'DEFAULTED').length,
    totalParValue: all.reduce((sum, b) => sum + b.parValue, 0),
    averageYield: yieldCount > 0 ? totalYield / yieldCount : 0,
    byIssuerType,
    byInstrumentType
  };
}

// ============================================================
// COMPARISON WITH CORPORATE DEBT
// ============================================================

export function compareToCorporateDebt(tenorYears: number, issuer: MunicipalIssuer): {
  municipalYield: number;
  expectedCorporateYield: number;
  difference: number;
  isSaferThanCorporate: boolean;
} {
  const municipalYield = calculateMunicipalYield(tenorYears, issuer).total;
  const treasuryYield = getRiskFreeRate(tenorYears);
  const expectedCorporateYield = treasuryYield + 0.0090; // Assume franchise-level corporate
  
  return {
    municipalYield,
    expectedCorporateYield,
    difference: expectedCorporateYield - municipalYield,
    isSaferThanCorporate: municipalYield < expectedCorporateYield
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
}
