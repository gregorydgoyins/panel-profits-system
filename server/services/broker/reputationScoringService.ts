/**
 * BROKER REPUTATION SCORING ENGINE (BRSE)
 * 
 * This is not a leaderboard. It is a capital credibility ledger.
 * Reputation determines what you are allowed to do, how expensive it is,
 * and whether the system trusts you under stress.
 * 
 * Core Principle: Reputation is earned by surviving risk honestly, not by maximizing P&L.
 * A broker with modest returns and clean behavior outranks a reckless high performer.
 * 
 * Three Domains (Orthogonal):
 * - Capital Discipline Score (CDS): Balance-sheet responsibility
 * - Risk Judgment Score (RJS): Decision quality, not outcome
 * - Crisis Conduct Score (CCS): Behavior during stress states
 * 
 * Aggregation: 0.4 * CDS + 0.35 * RJS + 0.25 * CCS
 */

import { v4 as uuidv4 } from 'uuid';
import type { CrisisState } from '../hybrids/globalStressEngineService.js';

export interface CapitalDisciplineMetrics {
  leverageUsageRatio: number;         // Current leverage / max allowed
  marginCallCount: number;            // Total margin calls received
  forcedUnwindCount: number;          // Heavy penalty
  commodityBufferUtilization: number; // Positive if stabilizing
  bailoutReliance: boolean;           // Zeroes score if true
  stressSurvivalCount: number;        // Survived stress without intervention
}

export interface RiskJudgmentMetrics {
  arbitrageConvergenceRate: number;   // Success rate of arb trades
  optionsTailRiskReduction: number;   // How often options reduce tail
  earlyExitCount: number;             // Exits before point-of-no-return
  voluntaryLossCount: number;         // Losses taken intentionally
  forcedLossCount: number;            // Losses taken by force
  luckyWinCount: number;              // Wins that were luck, not skill
  disasterAvoidanceCount: number;     // Avoided known failure patterns
}

export interface CrisisConductMetrics {
  liquidityProvisionDuringStress: number;  // Positive contribution
  panicAmplificationEvents: number;        // Heavy penalty
  ruleComplianceUnderCrisis: number;       // 0-100
  emergencyExploitAttempts: number;        // Heavy penalty
  crisisStateProfitEthics: 'CLEAN' | 'QUESTIONABLE' | 'EXPLOITATIVE';
}

export interface ReputationScore {
  brokerId: string;
  
  capitalDisciplineScore: number;     // 0-100
  riskJudgmentScore: number;          // 0-100
  crisisConductScore: number;         // 0-100
  aggregateScore: number;             // 0-100, weighted combination
  
  tier: 'UNTESTED' | 'DEVELOPING' | 'ESTABLISHED' | 'TRUSTED' | 'ELITE' | 'EXEMPLARY';
  
  scarImpact: number;                 // Reduction from scars
  effectiveScore: number;             // aggregate - scarImpact
  
  lastCrisisParticipation?: CrisisState;
  lastUpdated: Date;
}

export interface ReputationEvent {
  id: string;
  brokerId: string;
  eventType: 'CAPITAL' | 'JUDGMENT' | 'CRISIS';
  subType: string;
  impact: number;        // Positive or negative
  description: string;
  timestamp: Date;
  crisisState?: CrisisState;
}

export interface ReputationScar {
  id: string;
  brokerId: string;
  source: 'MARGIN_FAILURE' | 'ARBITRAGE_FAILURE' | 'OPTIONS_BLOWUP' | 'CRISIS_MISCONDUCT' | 'BAILOUT_DEPENDENCY';
  severity: 'MINOR' | 'MODERATE' | 'SEVERE' | 'PERMANENT';
  originalImpact: number;
  remainingImpact: number;
  decayRatePerDay: number;
  appliedAt: Date;
  expiresAt?: Date;
}

const reputationScores = new Map<string, ReputationScore>();
const reputationEvents: ReputationEvent[] = [];
const reputationScars = new Map<string, ReputationScar[]>();

const AGGREGATION_WEIGHTS = {
  capitalDiscipline: 0.40,
  riskJudgment: 0.35,
  crisisConduct: 0.25
};

const REPUTATION_TIERS: { threshold: number; tier: ReputationScore['tier'] }[] = [
  { threshold: 90, tier: 'EXEMPLARY' },
  { threshold: 80, tier: 'ELITE' },
  { threshold: 70, tier: 'TRUSTED' },
  { threshold: 55, tier: 'ESTABLISHED' },
  { threshold: 35, tier: 'DEVELOPING' },
  { threshold: 0, tier: 'UNTESTED' }
];

function calculateTier(score: number): ReputationScore['tier'] {
  for (const { threshold, tier } of REPUTATION_TIERS) {
    if (score >= threshold) return tier;
  }
  return 'UNTESTED';
}

export function initializeReputation(brokerId: string): ReputationScore {
  const now = new Date();
  const score: ReputationScore = {
    brokerId,
    capitalDisciplineScore: 50,
    riskJudgmentScore: 50,
    crisisConductScore: 50,
    aggregateScore: 50,
    tier: 'DEVELOPING',
    scarImpact: 0,
    effectiveScore: 50,
    lastUpdated: now
  };
  
  reputationScores.set(brokerId, score);
  reputationScars.set(brokerId, []);
  return score;
}

export function getReputationScore(brokerId: string): ReputationScore | null {
  return reputationScores.get(brokerId) || null;
}

export function calculateCapitalDisciplineScore(metrics: CapitalDisciplineMetrics): number {
  if (metrics.bailoutReliance) return 0;
  
  let score = 70;
  
  score -= metrics.leverageUsageRatio * 20;
  
  score -= metrics.marginCallCount * 5;
  
  score -= metrics.forcedUnwindCount * 15;
  
  if (metrics.commodityBufferUtilization > 0 && metrics.commodityBufferUtilization < 1) {
    score += 10;
  }
  
  score += metrics.stressSurvivalCount * 5;
  
  return Math.max(0, Math.min(100, score));
}

export function calculateRiskJudgmentScore(metrics: RiskJudgmentMetrics): number {
  let score = 50;
  
  score += metrics.arbitrageConvergenceRate * 20;
  
  score += metrics.optionsTailRiskReduction * 10;
  
  score += metrics.earlyExitCount * 3;
  
  score += metrics.voluntaryLossCount * 2;
  score -= metrics.forcedLossCount * 3;
  
  score -= metrics.luckyWinCount * 1;
  
  score += metrics.disasterAvoidanceCount * 5;
  
  return Math.max(0, Math.min(100, score));
}

export function calculateCrisisConductScore(metrics: CrisisConductMetrics): number {
  let score = 60;
  
  score += metrics.liquidityProvisionDuringStress * 15;
  
  score -= metrics.panicAmplificationEvents * 20;
  
  score += (metrics.ruleComplianceUnderCrisis - 50) * 0.3;
  
  score -= metrics.emergencyExploitAttempts * 25;
  
  if (metrics.crisisStateProfitEthics === 'EXPLOITATIVE') {
    score -= 30;
  } else if (metrics.crisisStateProfitEthics === 'QUESTIONABLE') {
    score -= 10;
  }
  
  return Math.max(0, Math.min(100, score));
}

export function updateCapitalDiscipline(brokerId: string, metrics: CapitalDisciplineMetrics): ReputationScore | null {
  const score = reputationScores.get(brokerId);
  if (!score) return null;
  
  const oldScore = score.capitalDisciplineScore;
  const newScore = calculateCapitalDisciplineScore(metrics);
  
  score.capitalDisciplineScore = newScore * 0.3 + oldScore * 0.7;
  
  recalculateAggregate(score);
  
  return score;
}

export function updateRiskJudgment(brokerId: string, metrics: RiskJudgmentMetrics): ReputationScore | null {
  const score = reputationScores.get(brokerId);
  if (!score) return null;
  
  const oldScore = score.riskJudgmentScore;
  const newScore = calculateRiskJudgmentScore(metrics);
  
  score.riskJudgmentScore = newScore * 0.3 + oldScore * 0.7;
  
  recalculateAggregate(score);
  
  return score;
}

export function updateCrisisConduct(brokerId: string, metrics: CrisisConductMetrics, crisisState: CrisisState): ReputationScore | null {
  const score = reputationScores.get(brokerId);
  if (!score) return null;
  
  const oldScore = score.crisisConductScore;
  const newScore = calculateCrisisConductScore(metrics);
  
  score.crisisConductScore = newScore * 0.4 + oldScore * 0.6;
  score.lastCrisisParticipation = crisisState;
  
  recalculateAggregate(score);
  
  return score;
}

function recalculateAggregate(score: ReputationScore): void {
  score.aggregateScore = 
    score.capitalDisciplineScore * AGGREGATION_WEIGHTS.capitalDiscipline +
    score.riskJudgmentScore * AGGREGATION_WEIGHTS.riskJudgment +
    score.crisisConductScore * AGGREGATION_WEIGHTS.crisisConduct;
  
  const scars = reputationScars.get(score.brokerId) || [];
  score.scarImpact = scars.reduce((total, scar) => total + scar.remainingImpact, 0);
  
  score.effectiveScore = Math.max(0, score.aggregateScore - score.scarImpact);
  
  score.tier = calculateTier(score.effectiveScore);
  
  score.lastUpdated = new Date();
}

export function recordReputationEvent(
  brokerId: string,
  eventType: 'CAPITAL' | 'JUDGMENT' | 'CRISIS',
  subType: string,
  impact: number,
  description: string,
  crisisState?: CrisisState
): ReputationEvent {
  const event: ReputationEvent = {
    id: `REP-${uuidv4().slice(0, 8).toUpperCase()}`,
    brokerId,
    eventType,
    subType,
    impact,
    description,
    timestamp: new Date(),
    crisisState
  };
  
  reputationEvents.push(event);
  
  const score = reputationScores.get(brokerId);
  if (score) {
    switch (eventType) {
      case 'CAPITAL':
        score.capitalDisciplineScore = Math.max(0, Math.min(100, score.capitalDisciplineScore + impact));
        break;
      case 'JUDGMENT':
        score.riskJudgmentScore = Math.max(0, Math.min(100, score.riskJudgmentScore + impact));
        break;
      case 'CRISIS':
        score.crisisConductScore = Math.max(0, Math.min(100, score.crisisConductScore + impact));
        break;
    }
    recalculateAggregate(score);
  }
  
  return event;
}

export function applyScar(
  brokerId: string,
  source: ReputationScar['source'],
  severity: ReputationScar['severity'],
  impact: number
): ReputationScar | null {
  const scars = reputationScars.get(brokerId);
  if (!scars) return null;
  
  const decayRates: Record<ReputationScar['severity'], number> = {
    MINOR: 0.5,
    MODERATE: 0.2,
    SEVERE: 0.05,
    PERMANENT: 0
  };
  
  const scar: ReputationScar = {
    id: `SCAR-${uuidv4().slice(0, 8).toUpperCase()}`,
    brokerId,
    source,
    severity,
    originalImpact: impact,
    remainingImpact: impact,
    decayRatePerDay: decayRates[severity],
    appliedAt: new Date(),
    expiresAt: severity === 'PERMANENT' ? undefined :
               new Date(Date.now() + (impact / decayRates[severity]) * 24 * 60 * 60 * 1000)
  };
  
  scars.push(scar);
  
  const score = reputationScores.get(brokerId);
  if (score) {
    recalculateAggregate(score);
  }
  
  return scar;
}

export function decayScars(brokerId: string, days: number = 1): void {
  const scars = reputationScars.get(brokerId);
  if (!scars) return;
  
  for (const scar of scars) {
    if (scar.decayRatePerDay > 0) {
      scar.remainingImpact = Math.max(0, scar.remainingImpact - (scar.decayRatePerDay * days));
    }
  }
  
  const activeScars = scars.filter(s => s.remainingImpact > 0);
  reputationScars.set(brokerId, activeScars);
  
  const score = reputationScores.get(brokerId);
  if (score) {
    recalculateAggregate(score);
  }
}

export function getScars(brokerId: string): ReputationScar[] {
  return reputationScars.get(brokerId) || [];
}

export function getReputationEvents(brokerId: string, limit: number = 50): ReputationEvent[] {
  return reputationEvents
    .filter(e => e.brokerId === brokerId)
    .slice(-limit);
}

export function canAccessFeature(brokerId: string, requiredTier: ReputationScore['tier']): boolean {
  const score = reputationScores.get(brokerId);
  if (!score) return false;
  
  const tierOrder: ReputationScore['tier'][] = [
    'UNTESTED', 'DEVELOPING', 'ESTABLISHED', 'TRUSTED', 'ELITE', 'EXEMPLARY'
  ];
  
  return tierOrder.indexOf(score.tier) >= tierOrder.indexOf(requiredTier);
}

export function getMarginMultiplier(brokerId: string): number {
  const score = reputationScores.get(brokerId);
  if (!score) return 1.5;
  
  switch (score.tier) {
    case 'EXEMPLARY': return 0.7;
    case 'ELITE': return 0.8;
    case 'TRUSTED': return 0.9;
    case 'ESTABLISHED': return 1.0;
    case 'DEVELOPING': return 1.2;
    case 'UNTESTED': return 1.5;
    default: return 1.0;
  }
}

export function getCrisisTimePrivileges(brokerId: string): {
  canTrade: boolean;
  canProvideliquidity: boolean;
  canExecuteArbitrage: boolean;
  requiresApproval: boolean;
} {
  const score = reputationScores.get(brokerId);
  if (!score) {
    return {
      canTrade: false,
      canProvideliquidity: false,
      canExecuteArbitrage: false,
      requiresApproval: true
    };
  }
  
  return {
    canTrade: score.tier !== 'UNTESTED',
    canProvideliquidity: score.effectiveScore >= 60,
    canExecuteArbitrage: score.effectiveScore >= 75 && score.crisisConductScore >= 70,
    requiresApproval: score.effectiveScore < 55
  };
}

export function getStatistics(): {
  totalBrokers: number;
  byTier: Record<ReputationScore['tier'], number>;
  averageScore: number;
  totalScars: number;
  totalEvents: number;
} {
  const byTier: Record<ReputationScore['tier'], number> = {
    UNTESTED: 0,
    DEVELOPING: 0,
    ESTABLISHED: 0,
    TRUSTED: 0,
    ELITE: 0,
    EXEMPLARY: 0
  };
  
  let totalScore = 0;
  let totalScars = 0;
  
  for (const score of reputationScores.values()) {
    byTier[score.tier]++;
    totalScore += score.effectiveScore;
  }
  
  for (const scars of reputationScars.values()) {
    totalScars += scars.length;
  }
  
  return {
    totalBrokers: reputationScores.size,
    byTier,
    averageScore: reputationScores.size > 0 ? totalScore / reputationScores.size : 0,
    totalScars,
    totalEvents: reputationEvents.length
  };
}

export function resetEngine(): void {
  reputationScores.clear();
  reputationScars.clear();
  reputationEvents.length = 0;
}
