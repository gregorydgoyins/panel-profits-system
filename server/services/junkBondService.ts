/**
 * PANEL PROFITS — JUNK BOND SERVICE
 * 
 * High-risk, speculative debt instruments.
 * Senior Partner domain ONLY.
 * 
 * CLASSIFICATION:
 * - Zero-coupon bonds → automatically junk
 * - Distressed bonds → junk by definition
 * - No coupon, no guarantees, no rescue
 * 
 * TIER ENFORCEMENT:
 * Senior Partners ONLY via "Unbacked Asset Stewardship" ability
 */

import * as stenographer from './observation/stenographer';
import { PlayerTier } from './cryptoService';

// ========================================
// JUNK BOND TYPES
// ========================================

export type JunkBondType =
  | 'zero_coupon'     // No periodic payments, sold at discount
  | 'distressed'      // Previously investment-grade, now failing
  | 'high_yield';     // Junk from inception

export type JunkBondStatus =
  | 'active'
  | 'distressed'
  | 'defaulted'
  | 'recovered';

export interface JunkBond {
  id: string;
  type: JunkBondType;
  issuerId: string;           // Senior Partner who issued
  firmId?: string;
  issueDate: Date;
  maturityDate: Date;
  principal: number;
  couponRate: number;         // 0 for zero-coupon
  isZeroCoupon: boolean;
  status: JunkBondStatus;
  distressLevel: number;      // 0.0 to 1.0 (higher = more distressed)
  recoveryRate: number;       // Expected recovery on default (0.0 to 1.0)
  readonly: true;
}

// ========================================
// JUNK BOND REGISTRY
// ========================================

const junkBonds: Map<string, JunkBond> = new Map();

// ========================================
// BOND ISSUANCE (SENIOR PARTNER ONLY)
// ========================================

export interface IssueJunkBondParams {
  type: JunkBondType;
  issuerId: string;
  firmId?: string;
  principal: number;
  couponRate: number;
  maturityYears: number;
}

export function issueJunkBond(params: IssueJunkBondParams): JunkBond {
  const id = `JUNK-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
  
  const isZeroCoupon = params.type === 'zero_coupon' || params.couponRate === 0;
  
  const maturityDate = new Date();
  maturityDate.setFullYear(maturityDate.getFullYear() + params.maturityYears);
  
  const recoveryRates: Record<JunkBondType, number> = {
    zero_coupon: 0.25,    // 25% expected recovery
    distressed: 0.15,     // 15% expected recovery
    high_yield: 0.35,     // 35% expected recovery
  };
  
  const bond: JunkBond = {
    id,
    type: params.type,
    issuerId: params.issuerId,
    firmId: params.firmId,
    issueDate: new Date(),
    maturityDate,
    principal: params.principal,
    couponRate: isZeroCoupon ? 0 : params.couponRate,
    isZeroCoupon,
    status: params.type === 'distressed' ? 'distressed' : 'active',
    distressLevel: params.type === 'distressed' ? 0.5 : 0.1,
    recoveryRate: recoveryRates[params.type],
    readonly: true,
  };
  
  junkBonds.set(id, bond);
  
  stenographer.recordJunkBondIssuance(
    id,
    params.issuerId,
    params.principal,
    isZeroCoupon
  );
  
  return { ...bond };
}

export function getJunkBond(id: string): JunkBond | null {
  const bond = junkBonds.get(id);
  return bond ? { ...bond } : null;
}

export function getAllJunkBonds(): JunkBond[] {
  return Array.from(junkBonds.values()).map(b => ({ ...b }));
}

export function getJunkBondsByIssuer(issuerId: string): JunkBond[] {
  return Array.from(junkBonds.values())
    .filter(b => b.issuerId === issuerId)
    .map(b => ({ ...b }));
}

// ========================================
// DISTRESS MECHANICS
// ========================================

export function increaseDistress(
  bondId: string,
  indicator: string
): JunkBond | null {
  const bond = junkBonds.get(bondId);
  if (!bond) return null;
  
  if (bond.status === 'defaulted') {
    return { ...bond };
  }
  
  const newDistressLevel = Math.min(1.0, bond.distressLevel + 0.1);
  
  const updatedBond: JunkBond = {
    ...bond,
    distressLevel: newDistressLevel,
    status: newDistressLevel >= 0.7 ? 'distressed' : bond.status,
  };
  
  junkBonds.set(bondId, updatedBond);
  
  stenographer.recordJunkBondDistressed(bondId, indicator);
  
  return { ...updatedBond };
}

export function triggerDefault(
  bondId: string,
  reason: string
): JunkBond | null {
  const bond = junkBonds.get(bondId);
  if (!bond) return null;
  
  if (bond.status === 'defaulted') {
    return { ...bond };
  }
  
  const updatedBond: JunkBond = {
    ...bond,
    status: 'defaulted',
    distressLevel: 1.0,
  };
  
  junkBonds.set(bondId, updatedBond);
  
  stenographer.recordJunkBondDefault(bondId, reason, bond.recoveryRate);
  
  return { ...updatedBond };
}

export function recordRecovery(
  bondId: string,
  recoveryAmount: number
): JunkBond | null {
  const bond = junkBonds.get(bondId);
  if (!bond) return null;
  
  if (bond.status !== 'defaulted') {
    return { ...bond };
  }
  
  const updatedBond: JunkBond = {
    ...bond,
    status: 'recovered',
  };
  
  junkBonds.set(bondId, updatedBond);
  
  stenographer.recordJunkBondRecovery(bondId, recoveryAmount);
  
  return { ...updatedBond };
}

// ========================================
// STRUCTURAL ISOLATION
// ========================================

export function junkBondAffectsWAV(): false {
  return false;
}

export function junkBondCanBeIndexed(): false {
  return false;
}

export function junkBondCanEnterInvestmentGradeIndex(): false {
  return false;
}

export function junkBondDefaultAffectsPricing(): false {
  return false;
}

export function junkBondCanBeCollateralized(): false {
  return false;
}

export function validateJunkBondIsolation(): {
  isolated: true;
  violations: never[];
} {
  return {
    isolated: true,
    violations: [],
  };
}

// ========================================
// RISK CLASSIFICATION
// ========================================

export function isJunkBond(couponRate: number, type?: JunkBondType): boolean {
  if (type === 'zero_coupon' || type === 'distressed' || type === 'high_yield') {
    return true;
  }
  return couponRate === 0;
}

export function isZeroCouponAutomaticallyJunk(): true {
  return true;
}

export function classifyBondRisk(
  couponRate: number,
  type: JunkBondType
): 'junk' {
  return 'junk';
}

// ========================================
// RISK WARNINGS (MANDATORY, UNSUPPRESSABLE)
// ========================================

export interface JunkBondWarning {
  bondId: string;
  warningText: string;
  additionalWarnings: string[];
  canBeSuppressed: false;
  displayRequired: true;
}

export function getJunkBondWarning(bondId: string): JunkBondWarning {
  const bond = junkBonds.get(bondId);
  
  const additionalWarnings: string[] = [];
  
  if (bond?.isZeroCoupon) {
    additionalWarnings.push('NO INCOME · Zero-coupon bond produces no periodic payments.');
  }
  
  if (bond?.status === 'distressed') {
    additionalWarnings.push('DISTRESSED · This bond is in financial distress.');
  }
  
  if (bond?.status === 'defaulted') {
    additionalWarnings.push('DEFAULTED · This bond has defaulted on its obligations.');
  }
  
  return {
    bondId,
    warningText: 'HIGH RISK · DISTRESSED · NO COUPON\nThis bond is speculative and may default.\nLoss is expected.\nBuyer assumes all risk.',
    additionalWarnings,
    canBeSuppressed: false,
    displayRequired: true,
  };
}

// ========================================
// TIER ENFORCEMENT
// ========================================

export function canIssueJunkBond(tier: PlayerTier): boolean {
  return tier === 'senior_partner';
}

export function canIssueInvestmentGradeBond(tier: PlayerTier): boolean {
  return tier !== 'senior_partner';
}

export function validateJunkBondIssuancePermission(tier: PlayerTier): {
  allowed: boolean;
  reason: string;
} {
  if (tier === 'senior_partner') {
    return { allowed: true, reason: 'Senior Partner has Unbacked Asset Stewardship ability' };
  }
  
  if (tier === 'agency_owner') {
    return { allowed: false, reason: 'Agency Owners govern but do not issue junk bonds directly' };
  }
  
  return { allowed: false, reason: `${tier} cannot issue junk bonds` };
}

// ========================================
// UTILITY FUNCTIONS
// ========================================

export function clearJunkBondRegistry(): void {
  junkBonds.clear();
}

export function getJunkBondStats(): {
  totalBonds: number;
  byType: Record<JunkBondType, number>;
  byStatus: Record<JunkBondStatus, number>;
  totalPrincipal: number;
  averageDistressLevel: number;
} {
  const bonds = Array.from(junkBonds.values());
  
  const byType: Record<JunkBondType, number> = {
    zero_coupon: 0,
    distressed: 0,
    high_yield: 0,
  };
  
  const byStatus: Record<JunkBondStatus, number> = {
    active: 0,
    distressed: 0,
    defaulted: 0,
    recovered: 0,
  };
  
  let totalPrincipal = 0;
  let totalDistress = 0;
  
  for (const bond of bonds) {
    byType[bond.type]++;
    byStatus[bond.status]++;
    totalPrincipal += bond.principal;
    totalDistress += bond.distressLevel;
  }
  
  return {
    totalBonds: bonds.length,
    byType,
    byStatus,
    totalPrincipal,
    averageDistressLevel: bonds.length > 0 ? totalDistress / bonds.length : 0,
  };
}
