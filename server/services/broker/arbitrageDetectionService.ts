/**
 * ARBITRAGE DETECTION ENGINE (ADE)
 * 
 * This is the truth engine.
 * It does not trade. It does not optimize.
 * It only answers one question:
 * "Is there a risk-adjusted convergence opportunity that should not exist?"
 * 
 * ADE sits above all markets, consuming outputs from:
 * - Bonds, CDS, IRS, TRS
 * - Securitization tranches
 * - Funding curves (RFORE / Repo / CP)
 * - Options implied vols
 * 
 * It produces signals, not actions.
 * 
 * Canonical Arbitrage Classes (Fixed):
 * 1. Bond–CDS basis
 * 2. Repo–CP funding basis
 * 3. Fixed–Floating carry
 * 4. Tranche–pool basis
 * 5. Convertible parity
 * 6. Covered option mispricing
 * 7. Commodity carry roll
 */

import { v4 as uuidv4 } from 'uuid';
import type { CrisisState } from '../hybrids/globalStressEngineService.js';

export type ArbitrageClass = 
  | 'BOND_CDS_BASIS'
  | 'REPO_CP_FUNDING_BASIS'
  | 'FIXED_FLOATING_CARRY'
  | 'TRANCHE_POOL_BASIS'
  | 'CONVERTIBLE_PARITY'
  | 'COVERED_OPTION_MISPRICING'
  | 'COMMODITY_CARRY_ROLL';

export interface ArbitrageLeg {
  instrumentId: string;
  instrumentType: string;
  direction: 'LONG' | 'SHORT';
  notional: number;
  price: number;
  yield?: number;
  spread?: number;
}

export interface ArbitrageSignal {
  id: string;
  classId: ArbitrageClass;
  legs: ArbitrageLeg[];
  
  theoreticalSpread: number;
  observedSpread: number;
  spreadDivergence: number;      // observed - theoretical
  
  fundingCost: number;
  marginCost: number;
  tailRiskScore: number;         // 0-100
  
  convergenceHorizonDays: number;
  confidenceScore: number;       // 0-100
  
  riskNormalized: boolean;
  crisisAdjusted: boolean;
  
  detectedAt: Date;
  expiresAt: Date;
  
  status: 'ACTIVE' | 'EXPIRED' | 'EXECUTED' | 'FAILED';
}

export interface ArbitragePackage {
  id: string;
  signalId: string;
  brokerId: string;
  
  legs: ArbitrageLeg[];
  marginRequired: number;
  maxSlippage: number;
  
  abortConditions: string[];
  executedAt?: Date;
  
  convergenceTargetDate: Date;
  status: 'PENDING' | 'APPROVED' | 'EXECUTED' | 'ABORTED' | 'CONVERGED' | 'FAILED';
}

export interface ArbitrageResult {
  packageId: string;
  success: boolean;
  pnl: number;
  actualConvergenceDays: number;
  failureReason?: string;
  closedAt: Date;
}

const activeSignals = new Map<string, ArbitrageSignal>();
const executedPackages = new Map<string, ArbitragePackage>();
const arbitrageResults: ArbitrageResult[] = [];

const CLASS_CONFIGS: Record<ArbitrageClass, {
  description: string;
  minConfidence: number;
  maxTailRisk: number;
  typicalHorizonDays: number;
  fundingIntensive: boolean;
  crisisSensitive: boolean;
}> = {
  BOND_CDS_BASIS: {
    description: 'Spread divergence between corporate bond yield and CDS protection cost',
    minConfidence: 60,
    maxTailRisk: 70,
    typicalHorizonDays: 90,
    fundingIntensive: true,
    crisisSensitive: true
  },
  REPO_CP_FUNDING_BASIS: {
    description: 'Divergence between repo rate and commercial paper rate for same issuer',
    minConfidence: 70,
    maxTailRisk: 50,
    typicalHorizonDays: 30,
    fundingIntensive: true,
    crisisSensitive: true
  },
  FIXED_FLOATING_CARRY: {
    description: 'Receive fixed / pay floating when curve is steep',
    minConfidence: 55,
    maxTailRisk: 60,
    typicalHorizonDays: 180,
    fundingIntensive: false,
    crisisSensitive: false
  },
  TRANCHE_POOL_BASIS: {
    description: 'Mispricing between securitization tranche and underlying pool',
    minConfidence: 65,
    maxTailRisk: 80,
    typicalHorizonDays: 60,
    fundingIntensive: true,
    crisisSensitive: true
  },
  CONVERTIBLE_PARITY: {
    description: 'Divergence between convertible bond and synthetic (bond + equity option)',
    minConfidence: 60,
    maxTailRisk: 65,
    typicalHorizonDays: 45,
    fundingIntensive: false,
    crisisSensitive: false
  },
  COVERED_OPTION_MISPRICING: {
    description: 'Put-call parity violation in options markets',
    minConfidence: 75,
    maxTailRisk: 40,
    typicalHorizonDays: 20,
    fundingIntensive: false,
    crisisSensitive: false
  },
  COMMODITY_CARRY_ROLL: {
    description: 'Contango/backwardation roll yield opportunities in commodity curves',
    minConfidence: 50,
    maxTailRisk: 55,
    typicalHorizonDays: 30,
    fundingIntensive: true,
    crisisSensitive: false
  }
};

function normalizeForRisk(
  rawSpread: number,
  fundingCost: number,
  marginCost: number,
  liquidityStress: number,
  correlationRegime: number,
  crisisState: CrisisState
): { normalizedSpread: number; tailRisk: number; confidence: number } {
  let adjustedSpread = rawSpread - fundingCost - marginCost;
  
  adjustedSpread *= (1 - liquidityStress * 0.5);
  
  adjustedSpread *= (1 - Math.abs(correlationRegime - 0.5) * 0.3);
  
  const crisisMultipliers: Record<CrisisState, number> = {
    NORMAL: 1.0,
    VOLATILITY_SHOCK: 0.7,
    LIQUIDITY_STRESS: 0.4,
    SYSTEMIC_EVENT: 0.1,
    RESOLUTION: 0.5,
    SCARRED: 0.6
  };
  adjustedSpread *= crisisMultipliers[crisisState];
  
  const tailRisk = Math.min(100, 
    liquidityStress * 40 + 
    Math.abs(correlationRegime - 0.5) * 30 +
    (crisisState !== 'NORMAL' ? 30 : 0)
  );
  
  const confidence = Math.max(0, Math.min(100,
    70 - tailRisk * 0.5 + (adjustedSpread > 0 ? 30 : 0)
  ));
  
  return {
    normalizedSpread: adjustedSpread,
    tailRisk,
    confidence
  };
}

export function detectArbitrage(
  classId: ArbitrageClass,
  legs: ArbitrageLeg[],
  marketData: {
    theoreticalSpread: number;
    observedSpread: number;
    fundingCost: number;
    marginCost: number;
    liquidityStress: number;
    correlationRegime: number;
    crisisState: CrisisState;
  }
): ArbitrageSignal | null {
  const config = CLASS_CONFIGS[classId];
  
  const rawDivergence = marketData.observedSpread - marketData.theoreticalSpread;
  
  const { normalizedSpread, tailRisk, confidence } = normalizeForRisk(
    rawDivergence,
    marketData.fundingCost,
    marketData.marginCost,
    marketData.liquidityStress,
    marketData.correlationRegime,
    marketData.crisisState
  );
  
  if (confidence < config.minConfidence) {
    return null;
  }
  
  if (tailRisk > config.maxTailRisk) {
    return null;
  }
  
  if (normalizedSpread <= 0) {
    return null;
  }
  
  const now = new Date();
  const signal: ArbitrageSignal = {
    id: `ARB-${uuidv4().slice(0, 8).toUpperCase()}`,
    classId,
    legs,
    theoreticalSpread: marketData.theoreticalSpread,
    observedSpread: marketData.observedSpread,
    spreadDivergence: rawDivergence,
    fundingCost: marketData.fundingCost,
    marginCost: marketData.marginCost,
    tailRiskScore: tailRisk,
    convergenceHorizonDays: config.typicalHorizonDays,
    confidenceScore: confidence,
    riskNormalized: true,
    crisisAdjusted: marketData.crisisState !== 'NORMAL',
    detectedAt: now,
    expiresAt: new Date(now.getTime() + config.typicalHorizonDays * 24 * 60 * 60 * 1000),
    status: 'ACTIVE'
  };
  
  activeSignals.set(signal.id, signal);
  return signal;
}

export function getActiveSignals(
  classFilter?: ArbitrageClass,
  minConfidence?: number
): ArbitrageSignal[] {
  const now = new Date();
  const signals: ArbitrageSignal[] = [];
  
  for (const signal of activeSignals.values()) {
    if (signal.status !== 'ACTIVE') continue;
    if (signal.expiresAt < now) {
      signal.status = 'EXPIRED';
      continue;
    }
    if (classFilter && signal.classId !== classFilter) continue;
    if (minConfidence && signal.confidenceScore < minConfidence) continue;
    
    signals.push(signal);
  }
  
  return signals.sort((a, b) => b.confidenceScore - a.confidenceScore);
}

export function getSignal(signalId: string): ArbitrageSignal | null {
  return activeSignals.get(signalId) || null;
}

export function createArbitragePackage(
  signalId: string,
  brokerId: string,
  marginAvailable: number,
  maxSlippage: number = 0.01
): ArbitragePackage | null {
  const signal = activeSignals.get(signalId);
  if (!signal || signal.status !== 'ACTIVE') {
    return null;
  }
  
  const totalNotional = signal.legs.reduce((sum, leg) => sum + leg.notional, 0);
  const marginRequired = totalNotional * 0.1 * (1 + signal.tailRiskScore / 100);
  
  if (marginAvailable < marginRequired) {
    return null;
  }
  
  const pkg: ArbitragePackage = {
    id: `PKG-${uuidv4().slice(0, 8).toUpperCase()}`,
    signalId,
    brokerId,
    legs: signal.legs,
    marginRequired,
    maxSlippage,
    abortConditions: [
      `Tail risk exceeds ${signal.tailRiskScore + 20}`,
      `Slippage exceeds ${maxSlippage * 100}%`,
      'Crisis state reaches SYSTEMIC_EVENT',
      'Funding cost doubles'
    ],
    convergenceTargetDate: signal.expiresAt,
    status: 'PENDING'
  };
  
  executedPackages.set(pkg.id, pkg);
  return pkg;
}

export function approvePackage(packageId: string, crisisState: CrisisState): boolean {
  const pkg = executedPackages.get(packageId);
  if (!pkg || pkg.status !== 'PENDING') return false;
  
  if (crisisState === 'SYSTEMIC_EVENT') {
    return false;
  }
  
  pkg.status = 'APPROVED';
  return true;
}

export function executePackage(packageId: string): boolean {
  const pkg = executedPackages.get(packageId);
  if (!pkg || pkg.status !== 'APPROVED') return false;
  
  const signal = activeSignals.get(pkg.signalId);
  if (signal) {
    signal.status = 'EXECUTED';
  }
  
  pkg.status = 'EXECUTED';
  pkg.executedAt = new Date();
  return true;
}

export function closePackage(
  packageId: string,
  success: boolean,
  pnl: number,
  failureReason?: string
): ArbitrageResult | null {
  const pkg = executedPackages.get(packageId);
  if (!pkg || pkg.status !== 'EXECUTED') return null;
  
  const actualDays = pkg.executedAt ? 
    Math.ceil((Date.now() - pkg.executedAt.getTime()) / (24 * 60 * 60 * 1000)) : 0;
  
  const result: ArbitrageResult = {
    packageId,
    success,
    pnl,
    actualConvergenceDays: actualDays,
    failureReason,
    closedAt: new Date()
  };
  
  pkg.status = success ? 'CONVERGED' : 'FAILED';
  
  const signal = activeSignals.get(pkg.signalId);
  if (signal) {
    signal.status = success ? 'EXECUTED' : 'FAILED';
  }
  
  arbitrageResults.push(result);
  return result;
}

export function getArbitragePackage(packageId: string): ArbitragePackage | null {
  return executedPackages.get(packageId) || null;
}

export function getBrokerPackages(brokerId: string): ArbitragePackage[] {
  return Array.from(executedPackages.values())
    .filter(pkg => pkg.brokerId === brokerId);
}

export function getBrokerResults(brokerId: string): ArbitrageResult[] {
  const brokerPackages = new Set(
    Array.from(executedPackages.values())
      .filter(pkg => pkg.brokerId === brokerId)
      .map(pkg => pkg.id)
  );
  
  return arbitrageResults.filter(r => brokerPackages.has(r.packageId));
}

export function getClassConfig(classId: ArbitrageClass) {
  return { ...CLASS_CONFIGS[classId] };
}

export function getAllClasses(): ArbitrageClass[] {
  return Object.keys(CLASS_CONFIGS) as ArbitrageClass[];
}

export function getConvergenceRate(brokerId: string): number {
  const results = getBrokerResults(brokerId);
  if (results.length === 0) return 0;
  
  const successes = results.filter(r => r.success).length;
  return successes / results.length;
}

export function getStatistics(): {
  totalSignals: number;
  activeSignals: number;
  totalPackages: number;
  executedPackages: number;
  successRate: number;
  byClass: Record<ArbitrageClass, number>;
} {
  const byClass: Record<ArbitrageClass, number> = {
    BOND_CDS_BASIS: 0,
    REPO_CP_FUNDING_BASIS: 0,
    FIXED_FLOATING_CARRY: 0,
    TRANCHE_POOL_BASIS: 0,
    CONVERTIBLE_PARITY: 0,
    COVERED_OPTION_MISPRICING: 0,
    COMMODITY_CARRY_ROLL: 0
  };
  
  let activeCount = 0;
  for (const signal of activeSignals.values()) {
    byClass[signal.classId]++;
    if (signal.status === 'ACTIVE') activeCount++;
  }
  
  const executedCount = Array.from(executedPackages.values())
    .filter(pkg => pkg.status === 'EXECUTED' || pkg.status === 'CONVERGED' || pkg.status === 'FAILED')
    .length;
  
  const successCount = arbitrageResults.filter(r => r.success).length;
  
  return {
    totalSignals: activeSignals.size,
    activeSignals: activeCount,
    totalPackages: executedPackages.size,
    executedPackages: executedCount,
    successRate: arbitrageResults.length > 0 ? successCount / arbitrageResults.length : 0,
    byClass
  };
}

export function resetEngine(): void {
  activeSignals.clear();
  executedPackages.clear();
  arbitrageResults.length = 0;
}
