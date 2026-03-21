/**
 * REGRADING WORKFLOW MODULE (CANONICAL - LOCKED)
 * 
 * Regrading is NOT value creation.
 * It is a liquidity + volatility transformation with a possible value delta.
 * 
 * Key Rules:
 * - New WAV = Median WAV of target grade (not max, not last sale)
 * - No lottery outcomes. No "10x because it slabbed."
 * - Supply is conserved (no net creation)
 * - Regrading introduces delay, cost, and uncertainty
 */

import { GradeInfo, GradingCompany, RawCondition, getLiquidityWeight, getVolatilityMultiplier } from './gradeMechanics';

export type RegradeStatus = 
  | 'pending_submission'
  | 'submitted'
  | 'in_review'
  | 'grading'
  | 'completed'
  | 'failed';

export interface RegradeRequest {
  requestId: string;
  assetId: string;
  assetSymbol: string;
  
  sourceGrade: GradeInfo;
  targetCompany: GradingCompany;
  
  submittedAt: Date;
  estimatedCompletionAt: Date;
  
  status: RegradeStatus;
  
  submissionCost: number;
  opportunityCost: number;
  
  expectedGrade?: number;
  actualGrade?: number;
  
  sourceWav: number;
  targetWav?: number;
  
  userId: string;
}

export interface RegradeConfig {
  minimumDelayDays: number;
  maximumDelayDays: number;
  baseCostPercent: number;
  gradeUncertaintyRange: number;
}

export const REGRADE_CONFIGS: Record<GradingCompany, RegradeConfig> = {
  CGC: {
    minimumDelayDays: 30,
    maximumDelayDays: 120,
    baseCostPercent: 0.02,
    gradeUncertaintyRange: 0.4,
  },
  CBCS: {
    minimumDelayDays: 21,
    maximumDelayDays: 90,
    baseCostPercent: 0.018,
    gradeUncertaintyRange: 0.4,
  },
  PGX: {
    minimumDelayDays: 14,
    maximumDelayDays: 45,
    baseCostPercent: 0.015,
    gradeUncertaintyRange: 0.6,
  },
  RAW: {
    minimumDelayDays: 0,
    maximumDelayDays: 0,
    baseCostPercent: 0,
    gradeUncertaintyRange: 0,
  },
};

export const RAW_TO_GRADE_ESTIMATES: Record<RawCondition, number> = {
  NM: 9.4,
  VF: 8.0,
  FN: 6.0,
  VG: 4.0,
  G: 2.5,
  FR: 1.5,
  PR: 0.5,
};

export function estimateGradeFromRaw(rawCondition: RawCondition): number {
  return RAW_TO_GRADE_ESTIMATES[rawCondition];
}

export function calculateRegradeDelay(
  targetCompany: GradingCompany,
  sourceWav: number
): number {
  const config = REGRADE_CONFIGS[targetCompany];
  
  const valueMultiplier = Math.min(2.0, 1 + (sourceWav / 100000));
  const delayRange = config.maximumDelayDays - config.minimumDelayDays;
  const randomFactor = Math.random();
  
  return Math.round(config.minimumDelayDays + (delayRange * randomFactor * valueMultiplier));
}

export function calculateSubmissionCost(
  targetCompany: GradingCompany,
  sourceWav: number
): number {
  const config = REGRADE_CONFIGS[targetCompany];
  const baseCost = sourceWav * config.baseCostPercent;
  
  const tierCost = sourceWav > 10000 ? 150 : sourceWav > 1000 ? 75 : 40;
  
  return Math.round(baseCost + tierCost);
}

export function calculateOpportunityCost(
  sourceWav: number,
  delayDays: number
): number {
  const dailyRate = 0.0002;
  return Math.round(sourceWav * dailyRate * delayDays);
}

export function simulateGradeOutcome(
  expectedGrade: number,
  uncertaintyRange: number
): number {
  const variance = (Math.random() - 0.5) * 2 * uncertaintyRange;
  let actualGrade = expectedGrade + variance;
  
  actualGrade = Math.round(actualGrade * 10) / 10;
  actualGrade = Math.max(0.5, Math.min(10.0, actualGrade));
  
  const validGrades = [10.0, 9.9, 9.8, 9.6, 9.4, 9.2, 9.0, 8.5, 8.0, 7.5, 7.0, 6.5, 6.0, 5.5, 5.0, 4.5, 4.0, 3.5, 3.0, 2.5, 2.0, 1.5, 1.0, 0.5];
  
  let closestGrade = validGrades[0];
  let closestDiff = Math.abs(actualGrade - validGrades[0]);
  
  for (const grade of validGrades) {
    const diff = Math.abs(actualGrade - grade);
    if (diff < closestDiff) {
      closestDiff = diff;
      closestGrade = grade;
    }
  }
  
  return closestGrade;
}

export interface GradeMedianLookup {
  grade: number;
  company: GradingCompany;
  medianWav: number;
  sampleSize: number;
  lastUpdated: Date;
}

export function reconcileToTargetGradeMedian(
  sourceWav: number,
  actualGrade: number,
  gradeMedians: GradeMedianLookup[]
): number {
  const matchingMedian = gradeMedians.find(gm => gm.grade === actualGrade);
  
  if (matchingMedian) {
    return matchingMedian.medianWav;
  }
  
  const gradeRatio = actualGrade / 9.8;
  return sourceWav * gradeRatio;
}

export function createRegradeRequest(
  assetId: string,
  assetSymbol: string,
  sourceGrade: GradeInfo,
  targetCompany: GradingCompany,
  sourceWav: number,
  userId: string
): RegradeRequest {
  const requestId = `regrade_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const submittedAt = new Date();
  
  const delayDays = calculateRegradeDelay(targetCompany, sourceWav);
  const estimatedCompletionAt = new Date(submittedAt.getTime() + delayDays * 24 * 60 * 60 * 1000);
  
  const submissionCost = calculateSubmissionCost(targetCompany, sourceWav);
  const opportunityCost = calculateOpportunityCost(sourceWav, delayDays);
  
  const expectedGrade = sourceGrade.rawCondition
    ? estimateGradeFromRaw(sourceGrade.rawCondition)
    : sourceGrade.grade || 5.0;
  
  return {
    requestId,
    assetId,
    assetSymbol,
    sourceGrade,
    targetCompany,
    submittedAt,
    estimatedCompletionAt,
    status: 'submitted',
    submissionCost,
    opportunityCost,
    expectedGrade,
    sourceWav,
    userId,
  };
}

export function processRegradeCompletion(
  request: RegradeRequest,
  gradeMedians: GradeMedianLookup[]
): RegradeRequest {
  const config = REGRADE_CONFIGS[request.targetCompany];
  
  const actualGrade = simulateGradeOutcome(
    request.expectedGrade || 5.0,
    config.gradeUncertaintyRange
  );
  
  const targetWav = reconcileToTargetGradeMedian(
    request.sourceWav,
    actualGrade,
    gradeMedians
  );
  
  return {
    ...request,
    status: 'completed',
    actualGrade,
    targetWav,
  };
}

export interface RegradeImpact {
  liquidityChange: number;
  volatilityChange: number;
  wavChange: number;
  wavChangePercent: number;
  netValueAfterCosts: number;
  isProfitable: boolean;
}

export function calculateRegradeImpact(request: RegradeRequest): RegradeImpact | null {
  if (request.status !== 'completed' || !request.targetWav || !request.actualGrade) {
    return null;
  }
  
  const sourceLiquidity = getLiquidityWeight(request.sourceGrade);
  const targetLiquidity = getLiquidityWeight({
    company: request.targetCompany,
    grade: request.actualGrade,
  });
  
  const sourceVolatility = getVolatilityMultiplier(request.sourceGrade);
  const targetVolatility = getVolatilityMultiplier({
    company: request.targetCompany,
    grade: request.actualGrade,
  });
  
  const wavChange = request.targetWav - request.sourceWav;
  const wavChangePercent = (wavChange / request.sourceWav) * 100;
  
  const totalCosts = request.submissionCost + request.opportunityCost;
  const netValueAfterCosts = wavChange - totalCosts;
  
  return {
    liquidityChange: targetLiquidity - sourceLiquidity,
    volatilityChange: targetVolatility - sourceVolatility,
    wavChange,
    wavChangePercent,
    netValueAfterCosts,
    isProfitable: netValueAfterCosts > 0,
  };
}

export function getRegradeRiskAssessment(
  sourceGrade: GradeInfo,
  targetCompany: GradingCompany,
  sourceWav: number
): {
  riskLevel: 'low' | 'medium' | 'high';
  expectedOutcome: string;
  worstCase: string;
  bestCase: string;
} {
  const config = REGRADE_CONFIGS[targetCompany];
  const expectedGrade = sourceGrade.rawCondition
    ? estimateGradeFromRaw(sourceGrade.rawCondition)
    : sourceGrade.grade || 5.0;
  
  const worstGrade = Math.max(0.5, expectedGrade - config.gradeUncertaintyRange);
  const bestGrade = Math.min(10.0, expectedGrade + config.gradeUncertaintyRange);
  
  let riskLevel: 'low' | 'medium' | 'high' = 'medium';
  
  if (sourceGrade.company === 'RAW') {
    riskLevel = 'high';
  } else if (sourceGrade.company === 'PGX') {
    riskLevel = 'medium';
  } else if (config.gradeUncertaintyRange <= 0.2) {
    riskLevel = 'low';
  }
  
  return {
    riskLevel,
    expectedOutcome: `Expected grade: ${expectedGrade.toFixed(1)}`,
    worstCase: `Could grade as low as ${worstGrade.toFixed(1)}`,
    bestCase: `Could grade as high as ${bestGrade.toFixed(1)}`,
  };
}
