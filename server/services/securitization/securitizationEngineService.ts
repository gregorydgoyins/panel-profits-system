/**
 * PHASE 3 — SECURITIZATION STACK
 * 
 * ABS · MBS · CDO · CLO · Waterfalls · Tranching · Failure
 * 
 * Converts cash-flowing instruments into ranked claims on money,
 * with deterministic priority, loss absorption, and failure memory.
 * 
 * HARD RULES:
 * - No equity-first payment
 * - No loss smoothing
 * - No discretionary tranche protection
 * - No retroactive correlation changes
 * - No narrative assets, ever
 */

import { calculateRate, getSystemState as getRFOREState } from '../rfore/riskFreeOvernightRateService';
import { getCDSSpread } from '../cds/creditDefaultSwapEngineService';

export type CollateralType = 
  | 'CORPORATE_BOND'
  | 'MUNICIPAL_BOND'
  | 'COMMERCIAL_PAPER'
  | 'LOAN_SYNTHETIC'
  | 'REIT_CASH_FLOW'
  | 'TREASURY_STRIP';

export type DisallowedType =
  | 'EQUITY'
  | 'PRIVATE_EQUITY'
  | 'NARRATIVE'
  | 'ILLIQUID_MUNI'
  | 'PRE_EVENT'
  | 'GOVERNANCE_FLAGGED';

export type SecuritizationType = 'ABS' | 'MBS' | 'CLO' | 'CDO';

export type TrancheType = 'SENIOR' | 'MEZZANINE' | 'EQUITY';

export type PoolState = 
  | 'PERFORMING'
  | 'UNDERPERFORMING'
  | 'TRANCHE_IMPAIRED'
  | 'POOL_STRESSED'
  | 'POOL_FAILED';

export interface Collateral {
  id: string;
  type: CollateralType;
  notional: number;
  couponRate: number;
  maturityDate: Date;
  defaultProbability: number;
  recoveryRate: number;
  issuerRating: string;
  cashFlowSchedule: CashFlow[];
}

export interface CashFlow {
  date: Date;
  principal: number;
  interest: number;
  total: number;
}

export interface Pool {
  id: string;
  type: SecuritizationType;
  name: string;
  collateral: Collateral[];
  totalNotional: number;
  weightedAverageLife: number;
  expectedCashFlow: number;
  expectedLoss: number;
  correlationFactor: number;
  stressLossCurve: number[];
  createdAt: Date;
  maturityProfile: Date;
  state: PoolState;
  tranches: Tranche[];
  servicingFeeRate: number;
  clearingFeeRate: number;
  reinvestmentPeriodEnd?: Date;
  managerId?: string;
  managerReputationScore?: number;
}

export interface Tranche {
  id: string;
  poolId: string;
  type: TrancheType;
  name: string;
  attachmentPoint: number;
  detachmentPoint: number;
  couponRate: number;
  priorityRank: number;
  outstandingBalance: number;
  originalBalance: number;
  accruedInterest: number;
  cumulativeLosses: number;
  cumulativePayments: number;
  isImpaired: boolean;
  isWiped: boolean;
  createdAt: Date;
}

export interface WaterfallResult {
  periodDate: Date;
  availableCash: number;
  servicingFee: number;
  clearingFee: number;
  tranchePayments: TranchePayment[];
  residualCash: number;
  shortfalls: TrancheShortfall[];
}

export interface TranchePayment {
  trancheId: string;
  trancheType: TrancheType;
  interestPaid: number;
  principalPaid: number;
  totalPaid: number;
}

export interface TrancheShortfall {
  trancheId: string;
  trancheType: TrancheType;
  interestShortfall: number;
  principalShortfall: number;
}

export interface LossAllocationResult {
  totalLoss: number;
  allocations: LossAllocation[];
  tranchesImpaired: string[];
  tranchesWiped: string[];
}

export interface LossAllocation {
  trancheId: string;
  trancheType: TrancheType;
  lossAllocated: number;
  balanceBeforeLoss: number;
  balanceAfterLoss: number;
  isWiped: boolean;
}

export interface PoolPricing {
  poolId: string;
  tranchePricings: TranchePricing[];
  poolNAV: number;
}

export interface TranchePricing {
  trancheId: string;
  discountRate: number;
  presentValue: number;
  yieldToMaturity: number;
  spread: number;
}

export interface PoolEvent {
  poolId: string;
  timestamp: Date;
  eventType: string;
  details: Record<string, unknown>;
}

const pools: Map<string, Pool> = new Map();
const tranches: Map<string, Tranche> = new Map();
const poolEvents: PoolEvent[] = [];

const ALLOWED_COLLATERAL: Set<CollateralType> = new Set([
  'CORPORATE_BOND',
  'MUNICIPAL_BOND',
  'COMMERCIAL_PAPER',
  'LOAN_SYNTHETIC',
  'REIT_CASH_FLOW',
  'TREASURY_STRIP'
]);

const STATE_TRANSITIONS: Record<PoolState, PoolState[]> = {
  'PERFORMING': ['UNDERPERFORMING'],
  'UNDERPERFORMING': ['PERFORMING', 'TRANCHE_IMPAIRED'],
  'TRANCHE_IMPAIRED': ['UNDERPERFORMING', 'POOL_STRESSED'],
  'POOL_STRESSED': ['TRANCHE_IMPAIRED', 'POOL_FAILED'],
  'POOL_FAILED': []
};

export function resetEngine(): void {
  pools.clear();
  tranches.clear();
  poolEvents.length = 0;
}

export function isEligibleCollateral(type: CollateralType): boolean {
  return ALLOWED_COLLATERAL.has(type);
}

export function validateCollateral(collateral: Collateral): { valid: boolean; error?: string } {
  if (!isEligibleCollateral(collateral.type)) {
    return { valid: false, error: `Collateral type ${collateral.type} not allowed` };
  }
  if (collateral.notional <= 0) {
    return { valid: false, error: 'Notional must be positive' };
  }
  if (collateral.defaultProbability < 0 || collateral.defaultProbability > 1) {
    return { valid: false, error: 'Default probability must be between 0 and 1' };
  }
  if (collateral.recoveryRate < 0 || collateral.recoveryRate > 1) {
    return { valid: false, error: 'Recovery rate must be between 0 and 1' };
  }
  if (collateral.cashFlowSchedule.length === 0) {
    return { valid: false, error: 'Collateral must have cash flow schedule' };
  }
  return { valid: true };
}

function calculateWeightedAverageLife(collateral: Collateral[]): number {
  let totalWeightedTime = 0;
  let totalPrincipal = 0;
  const now = new Date();
  
  for (const c of collateral) {
    for (const cf of c.cashFlowSchedule) {
      const years = (cf.date.getTime() - now.getTime()) / (365.25 * 24 * 60 * 60 * 1000);
      if (years > 0) {
        totalWeightedTime += cf.principal * years;
        totalPrincipal += cf.principal;
      }
    }
  }
  
  return totalPrincipal > 0 ? totalWeightedTime / totalPrincipal : 0;
}

function calculateExpectedCashFlow(collateral: Collateral[]): number {
  let total = 0;
  for (const c of collateral) {
    for (const cf of c.cashFlowSchedule) {
      total += cf.total * (1 - c.defaultProbability);
    }
  }
  return total;
}

function calculateExpectedLoss(collateral: Collateral[]): number {
  let total = 0;
  for (const c of collateral) {
    const lgd = 1 - c.recoveryRate;
    total += c.notional * c.defaultProbability * lgd;
  }
  return total;
}

function calculateCorrelationFactor(collateral: Collateral[], crisisLevel: number = 0): number {
  const baseCorrelation = 0.15;
  const issuerConcentration = calculateIssuerConcentration(collateral);
  const typeConcentration = calculateTypeConcentration(collateral);
  const crisisAdjustment = crisisLevel * 0.3;
  
  return Math.min(1, baseCorrelation + issuerConcentration * 0.2 + typeConcentration * 0.1 + crisisAdjustment);
}

function calculateIssuerConcentration(collateral: Collateral[]): number {
  const issuerNotionals: Map<string, number> = new Map();
  let totalNotional = 0;
  
  for (const c of collateral) {
    const current = issuerNotionals.get(c.issuerRating) || 0;
    issuerNotionals.set(c.issuerRating, current + c.notional);
    totalNotional += c.notional;
  }
  
  let hhi = 0;
  for (const notional of issuerNotionals.values()) {
    const share = notional / totalNotional;
    hhi += share * share;
  }
  
  return hhi;
}

function calculateTypeConcentration(collateral: Collateral[]): number {
  const typeNotionals: Map<string, number> = new Map();
  let totalNotional = 0;
  
  for (const c of collateral) {
    const current = typeNotionals.get(c.type) || 0;
    typeNotionals.set(c.type, current + c.notional);
    totalNotional += c.notional;
  }
  
  let hhi = 0;
  for (const notional of typeNotionals.values()) {
    const share = notional / totalNotional;
    hhi += share * share;
  }
  
  return hhi;
}

function calculateStressLossCurve(collateral: Collateral[], correlation: number): number[] {
  const curve: number[] = [];
  const stressLevels = [0, 0.25, 0.5, 0.75, 1.0];
  
  for (const stress of stressLevels) {
    let stressedLoss = 0;
    for (const c of collateral) {
      const stressedPD = Math.min(1, c.defaultProbability * (1 + stress * 2 + correlation * stress));
      const lgd = 1 - c.recoveryRate * (1 - stress * 0.3);
      stressedLoss += c.notional * stressedPD * lgd;
    }
    curve.push(stressedLoss);
  }
  
  return curve;
}

export function createPool(
  type: SecuritizationType,
  name: string,
  collateral: Collateral[],
  servicingFeeRate: number = 0.0025,
  clearingFeeRate: number = 0.001,
  managerId?: string,
  reinvestmentPeriodEnd?: Date
): { success: boolean; poolId?: string; pool?: Pool; error?: string } {
  
  for (const c of collateral) {
    const validation = validateCollateral(c);
    if (!validation.valid) {
      return { success: false, error: validation.error };
    }
  }
  
  if (collateral.length === 0) {
    return { success: false, error: 'Pool must have at least one collateral' };
  }
  
  const totalNotional = collateral.reduce((sum, c) => sum + c.notional, 0);
  const correlation = calculateCorrelationFactor(collateral);
  
  const maturityDates = collateral.flatMap(c => c.cashFlowSchedule.map(cf => cf.date));
  const latestMaturity = new Date(Math.max(...maturityDates.map(d => d.getTime())));
  
  const poolId = `POOL_${type}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  const pool: Pool = {
    id: poolId,
    type,
    name,
    collateral,
    totalNotional,
    weightedAverageLife: calculateWeightedAverageLife(collateral),
    expectedCashFlow: calculateExpectedCashFlow(collateral),
    expectedLoss: calculateExpectedLoss(collateral),
    correlationFactor: correlation,
    stressLossCurve: calculateStressLossCurve(collateral, correlation),
    createdAt: new Date(),
    maturityProfile: latestMaturity,
    state: 'PERFORMING',
    tranches: [],
    servicingFeeRate,
    clearingFeeRate,
    reinvestmentPeriodEnd,
    managerId,
    managerReputationScore: managerId ? 1.0 : undefined
  };
  
  pools.set(poolId, pool);
  logEvent(poolId, 'POOL_CREATED', { type, name, totalNotional, collateralCount: collateral.length });
  
  return { success: true, poolId, pool };
}

export function createTranche(
  poolId: string,
  type: TrancheType,
  name: string,
  attachmentPoint: number,
  detachmentPoint: number,
  couponRate: number
): { success: boolean; trancheId?: string; tranche?: Tranche; error?: string } {
  
  const pool = pools.get(poolId);
  if (!pool) {
    return { success: false, error: 'Pool not found' };
  }
  
  if (attachmentPoint < 0 || attachmentPoint > 1) {
    return { success: false, error: 'Attachment point must be between 0 and 1' };
  }
  if (detachmentPoint < 0 || detachmentPoint > 1) {
    return { success: false, error: 'Detachment point must be between 0 and 1' };
  }
  if (attachmentPoint >= detachmentPoint) {
    return { success: false, error: 'Attachment point must be less than detachment point' };
  }
  
  for (const existing of pool.tranches) {
    if (attachmentPoint < existing.detachmentPoint && detachmentPoint > existing.attachmentPoint) {
      return { success: false, error: 'Tranche overlaps with existing tranche' };
    }
  }
  
  const priorityRank = type === 'SENIOR' ? 1 : type === 'MEZZANINE' ? 2 : 3;
  const trancheNotional = pool.totalNotional * (detachmentPoint - attachmentPoint);
  
  const trancheId = `TRANCHE_${poolId}_${type}_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
  
  const tranche: Tranche = {
    id: trancheId,
    poolId,
    type,
    name,
    attachmentPoint,
    detachmentPoint,
    couponRate,
    priorityRank,
    outstandingBalance: trancheNotional,
    originalBalance: trancheNotional,
    accruedInterest: 0,
    cumulativeLosses: 0,
    cumulativePayments: 0,
    isImpaired: false,
    isWiped: false,
    createdAt: new Date()
  };
  
  pool.tranches.push(tranche);
  pool.tranches.sort((a, b) => a.priorityRank - b.priorityRank);
  tranches.set(trancheId, tranche);
  
  logEvent(poolId, 'TRANCHE_CREATED', { trancheId, type, attachmentPoint, detachmentPoint, notional: trancheNotional });
  
  return { success: true, trancheId, tranche };
}

export function runCashFlowWaterfall(poolId: string, availableCash: number, periodDate: Date = new Date()): WaterfallResult | null {
  const pool = pools.get(poolId);
  if (!pool) return null;
  
  if (pool.state === 'POOL_FAILED') {
    return {
      periodDate,
      availableCash,
      servicingFee: 0,
      clearingFee: 0,
      tranchePayments: [],
      residualCash: 0,
      shortfalls: pool.tranches.map(t => ({
        trancheId: t.id,
        trancheType: t.type,
        interestShortfall: t.accruedInterest,
        principalShortfall: t.outstandingBalance
      }))
    };
  }
  
  let remainingCash = availableCash;
  const payments: TranchePayment[] = [];
  const shortfalls: TrancheShortfall[] = [];
  
  const servicingFeeDue = pool.totalNotional * pool.servicingFeeRate / 12;
  const clearingFeeDue = pool.totalNotional * pool.clearingFeeRate / 12;
  
  const servicingFeePaid = Math.min(remainingCash, servicingFeeDue);
  remainingCash -= servicingFeePaid;
  
  const clearingFeePaid = Math.min(remainingCash, clearingFeeDue);
  remainingCash -= clearingFeePaid;
  
  const sortedTranches = [...pool.tranches].sort((a, b) => a.priorityRank - b.priorityRank);
  
  for (const tranche of sortedTranches) {
    if (tranche.isWiped) continue;
    
    const interestDue = tranche.outstandingBalance * tranche.couponRate / 12;
    const interestPaid = Math.min(remainingCash, interestDue);
    remainingCash -= interestPaid;
    
    const interestShortfall = interestDue - interestPaid;
    tranche.accruedInterest += interestShortfall;
    
    payments.push({
      trancheId: tranche.id,
      trancheType: tranche.type,
      interestPaid,
      principalPaid: 0,
      totalPaid: interestPaid
    });
    
    if (interestShortfall > 0) {
      shortfalls.push({
        trancheId: tranche.id,
        trancheType: tranche.type,
        interestShortfall,
        principalShortfall: 0
      });
    }
  }
  
  for (const tranche of sortedTranches) {
    if (tranche.isWiped || remainingCash <= 0) continue;
    
    const principalPaid = Math.min(remainingCash, tranche.outstandingBalance);
    remainingCash -= principalPaid;
    tranche.outstandingBalance -= principalPaid;
    tranche.cumulativePayments += principalPaid;
    
    const payment = payments.find(p => p.trancheId === tranche.id);
    if (payment) {
      payment.principalPaid = principalPaid;
      payment.totalPaid += principalPaid;
    }
  }
  
  logEvent(poolId, 'WATERFALL_RUN', { 
    availableCash, 
    totalDistributed: availableCash - remainingCash,
    residual: remainingCash,
    shortfallCount: shortfalls.length
  });
  
  return {
    periodDate,
    availableCash,
    servicingFee: servicingFeePaid,
    clearingFee: clearingFeePaid,
    tranchePayments: payments,
    residualCash: remainingCash,
    shortfalls
  };
}

export function allocateLosses(poolId: string, totalLoss: number): LossAllocationResult | null {
  const pool = pools.get(poolId);
  if (!pool) return null;
  
  if (totalLoss <= 0) {
    return { totalLoss: 0, allocations: [], tranchesImpaired: [], tranchesWiped: [] };
  }
  
  let remainingLoss = totalLoss;
  const allocations: LossAllocation[] = [];
  const tranchesImpaired: string[] = [];
  const tranchesWiped: string[] = [];
  
  const sortedTranches = [...pool.tranches].sort((a, b) => b.priorityRank - a.priorityRank);
  
  for (const tranche of sortedTranches) {
    if (remainingLoss <= 0 || tranche.isWiped) continue;
    
    const balanceBefore = tranche.outstandingBalance;
    const lossToAllocate = Math.min(remainingLoss, tranche.outstandingBalance);
    
    tranche.outstandingBalance -= lossToAllocate;
    tranche.cumulativeLosses += lossToAllocate;
    remainingLoss -= lossToAllocate;
    
    const isWiped = tranche.outstandingBalance <= 0;
    if (isWiped) {
      tranche.isWiped = true;
      tranche.outstandingBalance = 0;
      tranchesWiped.push(tranche.id);
    } else if (lossToAllocate > 0) {
      tranche.isImpaired = true;
      tranchesImpaired.push(tranche.id);
    }
    
    allocations.push({
      trancheId: tranche.id,
      trancheType: tranche.type,
      lossAllocated: lossToAllocate,
      balanceBeforeLoss: balanceBefore,
      balanceAfterLoss: tranche.outstandingBalance,
      isWiped
    });
  }
  
  logEvent(poolId, 'LOSS_ALLOCATED', { 
    totalLoss, 
    allocated: totalLoss - remainingLoss,
    tranchesImpaired: tranchesImpaired.length,
    tranchesWiped: tranchesWiped.length
  });
  
  updatePoolState(poolId);
  
  return { totalLoss, allocations, tranchesImpaired, tranchesWiped };
}

function updatePoolState(poolId: string): void {
  const pool = pools.get(poolId);
  if (!pool) return;
  
  const equityTranches = pool.tranches.filter(t => t.type === 'EQUITY');
  const mezzTranches = pool.tranches.filter(t => t.type === 'MEZZANINE');
  const seniorTranches = pool.tranches.filter(t => t.type === 'SENIOR');
  
  const equityWiped = equityTranches.every(t => t.isWiped);
  const mezzImpaired = mezzTranches.some(t => t.isImpaired);
  const seniorImpaired = seniorTranches.some(t => t.isImpaired);
  
  let newState: PoolState = pool.state;
  
  if (seniorImpaired) {
    newState = 'POOL_FAILED';
  } else if (mezzImpaired && equityWiped) {
    newState = 'POOL_STRESSED';
  } else if (equityWiped || mezzImpaired) {
    newState = 'TRANCHE_IMPAIRED';
  } else if (equityTranches.some(t => t.isImpaired)) {
    newState = 'UNDERPERFORMING';
  }
  
  if (newState !== pool.state) {
    transitionState(poolId, newState);
  }
}

export function transitionState(poolId: string, newState: PoolState): boolean {
  const pool = pools.get(poolId);
  if (!pool) return false;
  
  const allowedTransitions = STATE_TRANSITIONS[pool.state];
  if (!allowedTransitions.includes(newState)) {
    if (newState === 'POOL_FAILED' || 
        (pool.state === 'PERFORMING' && newState === 'TRANCHE_IMPAIRED') ||
        (pool.state === 'PERFORMING' && newState === 'POOL_STRESSED') ||
        (pool.state === 'UNDERPERFORMING' && newState === 'POOL_STRESSED') ||
        (pool.state === 'UNDERPERFORMING' && newState === 'POOL_FAILED') ||
        (pool.state === 'TRANCHE_IMPAIRED' && newState === 'POOL_FAILED')) {
    } else {
      return false;
    }
  }
  
  const oldState = pool.state;
  pool.state = newState;
  
  logEvent(poolId, 'STATE_TRANSITION', { from: oldState, to: newState });
  
  return true;
}

export function calculateTrancheDiscount(tranche: Tranche, rfore: number, crisisLevel: number = 0): number {
  const baseSpread = tranche.type === 'SENIOR' ? 0.005 
                   : tranche.type === 'MEZZANINE' ? 0.025 
                   : 0.08;
  
  const impairmentSpread = tranche.isImpaired ? 0.05 : 0;
  const crisisSpread = crisisLevel * 0.03;
  const lossSpread = (tranche.cumulativeLosses / tranche.originalBalance) * 0.1;
  
  return rfore + baseSpread + impairmentSpread + crisisSpread + lossSpread;
}

export function pricePool(poolId: string): PoolPricing | null {
  const pool = pools.get(poolId);
  if (!pool) return null;
  
  const rfore = 0.045;
  const crisisLevel = 0;
  
  const tranchePricings: TranchePricing[] = [];
  let poolNAV = 0;
  
  for (const tranche of pool.tranches) {
    const discountRate = calculateTrancheDiscount(tranche, rfore, crisisLevel);
    
    const remainingYears = Math.max(0.5, 
      (pool.maturityProfile.getTime() - Date.now()) / (365.25 * 24 * 60 * 60 * 1000));
    
    const annualCoupon = tranche.outstandingBalance * tranche.couponRate;
    const presentValue = tranche.isWiped ? 0 :
      annualCoupon * (1 - Math.pow(1 + discountRate, -remainingYears)) / discountRate +
      tranche.outstandingBalance * Math.pow(1 + discountRate, -remainingYears);
    
    tranchePricings.push({
      trancheId: tranche.id,
      discountRate,
      presentValue,
      yieldToMaturity: discountRate,
      spread: discountRate - rfore
    });
    
    poolNAV += presentValue;
  }
  
  return { poolId, tranchePricings, poolNAV };
}

export function updateCorrelation(poolId: string, repoStressLevel: number = 0, cdsSpreadSpike: number = 0, crisisLevel: number = 0): void {
  const pool = pools.get(poolId);
  if (!pool) return;
  
  const baseCorrelation = calculateCorrelationFactor(pool.collateral, 0);
  const stressAdjustment = (repoStressLevel + cdsSpreadSpike + crisisLevel) * 0.30;
  
  pool.correlationFactor = Math.min(1, baseCorrelation + stressAdjustment);
  pool.stressLossCurve = calculateStressLossCurve(pool.collateral, pool.correlationFactor);
  
  logEvent(poolId, 'CORRELATION_UPDATED', { 
    newCorrelation: pool.correlationFactor,
    repoStress: repoStressLevel,
    cdsSpike: cdsSpreadSpike,
    crisisLevel
  });
}

export function getRepoHaircut(tranche: Tranche): number {
  if (tranche.isWiped) return 1.0;
  
  const baseHaircut = tranche.type === 'SENIOR' ? 0.05 
                    : tranche.type === 'MEZZANINE' ? 0.25 
                    : 0.50;
  
  const impairmentAdjustment = tranche.isImpaired ? 0.15 : 0;
  const lossAdjustment = (tranche.cumulativeLosses / tranche.originalBalance) * 0.3;
  
  return Math.min(1.0, baseHaircut + impairmentAdjustment + lossAdjustment);
}

export function getCDSSpreadOnTranche(tranche: Tranche): number {
  if (tranche.isWiped) return 10000;
  
  const baseSpread = tranche.type === 'SENIOR' ? 50 
                   : tranche.type === 'MEZZANINE' ? 250 
                   : 800;
  
  const impairmentSpread = tranche.isImpaired ? 300 : 0;
  const lossSpread = (tranche.cumulativeLosses / tranche.originalBalance) * 500;
  
  return baseSpread + impairmentSpread + lossSpread;
}

export function getPoolById(poolId: string): Pool | undefined {
  return pools.get(poolId);
}

export function getTrancheById(trancheId: string): Tranche | undefined {
  return tranches.get(trancheId);
}

export function getAllPools(): Pool[] {
  return Array.from(pools.values());
}

export function getPoolsByState(state: PoolState): Pool[] {
  return Array.from(pools.values()).filter(p => p.state === state);
}

export function getPoolEvents(poolId: string): PoolEvent[] {
  return poolEvents.filter(e => e.poolId === poolId);
}

function logEvent(poolId: string, eventType: string, details: Record<string, unknown>): void {
  poolEvents.push({
    poolId,
    timestamp: new Date(),
    eventType,
    details
  });
}

export function notifyRepoStress(stressLevel: number): void {
  for (const pool of pools.values()) {
    if (pool.state !== 'POOL_FAILED') {
      updateCorrelation(pool.id, stressLevel, 0, 0);
    }
  }
}

export function notifyCDSSpreadSpike(spikeLevel: number): void {
  for (const pool of pools.values()) {
    if (pool.state !== 'POOL_FAILED') {
      updateCorrelation(pool.id, 0, spikeLevel, 0);
    }
  }
}

export function notifyCrisisEscalation(crisisLevel: number): void {
  for (const pool of pools.values()) {
    if (pool.state !== 'POOL_FAILED') {
      updateCorrelation(pool.id, 0, 0, crisisLevel);
      
      if (crisisLevel >= 0.8 && pool.state === 'PERFORMING') {
        transitionState(pool.id, 'UNDERPERFORMING');
      }
    }
  }
}

export function getSecuritizationStats(): {
  totalPools: number;
  poolsByType: Record<SecuritizationType, number>;
  poolsByState: Record<PoolState, number>;
  totalNotional: number;
  totalTranches: number;
  impairedTranches: number;
  wipedTranches: number;
} {
  const poolsByType: Record<SecuritizationType, number> = { ABS: 0, MBS: 0, CLO: 0, CDO: 0 };
  const poolsByState: Record<PoolState, number> = { 
    PERFORMING: 0, UNDERPERFORMING: 0, TRANCHE_IMPAIRED: 0, POOL_STRESSED: 0, POOL_FAILED: 0 
  };
  
  let totalNotional = 0;
  let totalTranches = 0;
  let impairedTranches = 0;
  let wipedTranches = 0;
  
  for (const pool of pools.values()) {
    poolsByType[pool.type]++;
    poolsByState[pool.state]++;
    totalNotional += pool.totalNotional;
    
    for (const tranche of pool.tranches) {
      totalTranches++;
      if (tranche.isImpaired) impairedTranches++;
      if (tranche.isWiped) wipedTranches++;
    }
  }
  
  return {
    totalPools: pools.size,
    poolsByType,
    poolsByState,
    totalNotional,
    totalTranches,
    impairedTranches,
    wipedTranches
  };
}
