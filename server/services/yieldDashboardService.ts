/**
 * PANEL PROFITS — YIELD DASHBOARD SERVICE (PHASE 3)
 * 
 * Read-only telemetry for bond index and portfolio yields.
 * Shows: ABI-100 yield, duration, volatility band, era breakdowns.
 * 
 * RULE: Dashboards consume index output only.
 *       Dashboards write nothing back into pricing, bonds, or governance.
 */

import type { ABI100Index, WeightedConstituent } from './bondIndexService';

// ============================================================================
// TYPES (READ-ONLY OUTPUT)
// ============================================================================

export interface EraBreakdown {
  avgYield: number;
  totalWeight: number;
  bondCount: number;
  avgDuration: number;
}

export interface YieldDashboardOutput {
  abiYield: number;              // Weighted average index yield
  weightedDuration: number;      // Weighted average years to maturity
  volatilityBand: 'low' | 'medium' | 'elevated';
  annualCouponIncome: number;    // Total annual coupon income
  couponIncomePerThousand: number; // Coupon income per $1,000 invested
  eraBreakdown: Record<string, EraBreakdown>;
  generatedAt: Date;
}

export interface PortfolioIncomeSummary {
  totalBondValue: number;
  annualizedCouponIncome: number;
  bondPercentOfPortfolio: number;
  riskWeightedExposure: number;
  historicalDrawdownDampening: 'low' | 'medium' | 'high';
}

// ============================================================================
// VOLATILITY BAND CALCULATION
// ============================================================================

const VOLATILITY_THRESHOLDS = {
  LOW_MAX_YIELD_SPREAD: 0.02,      // Yield spread < 2% = low volatility
  ELEVATED_MIN_YIELD_SPREAD: 0.05, // Yield spread > 5% = elevated
};

function calculateVolatilityBand(constituents: WeightedConstituent[]): 'low' | 'medium' | 'elevated' {
  if (constituents.length < 2) {
    return 'low';
  }
  
  // Calculate yield spread (max - min)
  const yields = constituents.map(c => c.currentYield);
  const minYield = Math.min(...yields);
  const maxYield = Math.max(...yields);
  const yieldSpread = maxYield - minYield;
  
  if (yieldSpread < VOLATILITY_THRESHOLDS.LOW_MAX_YIELD_SPREAD) {
    return 'low';
  } else if (yieldSpread > VOLATILITY_THRESHOLDS.ELEVATED_MIN_YIELD_SPREAD) {
    return 'elevated';
  }
  return 'medium';
}

// ============================================================================
// ERA BREAKDOWN CALCULATION
// ============================================================================

function calculateEraBreakdown(constituents: WeightedConstituent[]): Record<string, EraBreakdown> {
  const eraMap = new Map<string, {
    yields: number[];
    weights: number[];
    durations: number[];
  }>();
  
  for (const c of constituents) {
    if (!eraMap.has(c.era)) {
      eraMap.set(c.era, { yields: [], weights: [], durations: [] });
    }
    const entry = eraMap.get(c.era)!;
    entry.yields.push(c.currentYield);
    entry.weights.push(c.normalizedWeight);
    entry.durations.push(c.yearsRemaining);
  }
  
  const breakdown: Record<string, EraBreakdown> = {};
  
  for (const [era, data] of eraMap) {
    const totalWeight = data.weights.reduce((sum, w) => sum + w, 0);
    const avgYield = data.yields.length > 0
      ? data.yields.reduce((sum, y, i) => sum + y * data.weights[i], 0) / totalWeight
      : 0;
    const avgDuration = data.durations.length > 0
      ? data.durations.reduce((sum, d, i) => sum + d * data.weights[i], 0) / totalWeight
      : 0;
    
    breakdown[era] = {
      avgYield: Math.round(avgYield * 10000) / 10000,
      totalWeight: Math.round(totalWeight * 10000) / 10000,
      bondCount: data.yields.length,
      avgDuration: Math.round(avgDuration * 100) / 100,
    };
  }
  
  return breakdown;
}

// ============================================================================
// MAIN DASHBOARD FUNCTION
// ============================================================================

/**
 * Generate read-only yield dashboard for ABI-100 index.
 * This function has no side effects and cannot modify any bond or index data.
 */
export function calculateYieldDashboard(index: ABI100Index): YieldDashboardOutput {
  const constituents = index.constituents;
  
  // Weighted yield (from index or recalculated)
  const abiYield = index.weightedYield > 0
    ? index.weightedYield
    : constituents.reduce((sum, c) => sum + c.currentYield * c.normalizedWeight, 0);
  
  // Weighted duration
  const weightedDuration = constituents.reduce(
    (sum, c) => sum + c.yearsRemaining * c.normalizedWeight,
    0
  );
  
  // Annual coupon income
  const annualCouponIncome = constituents.reduce(
    (sum, c) => sum + c.principal * c.couponRate,
    0
  );
  
  // Total value for per-$1000 calculation
  const totalValue = constituents.reduce((sum, c) => sum + c.currentPrice, 0);
  const couponIncomePerThousand = totalValue > 0
    ? (annualCouponIncome / totalValue) * 1000
    : 0;
  
  return {
    abiYield: Math.round(abiYield * 10000) / 10000,
    weightedDuration: Math.round(weightedDuration * 100) / 100,
    volatilityBand: calculateVolatilityBand(constituents),
    annualCouponIncome: Math.round(annualCouponIncome * 100) / 100,
    couponIncomePerThousand: Math.round(couponIncomePerThousand * 100) / 100,
    eraBreakdown: calculateEraBreakdown(constituents),
    generatedAt: new Date(),
  };
}

// ============================================================================
// PORTFOLIO INCOME SUMMARY
// ============================================================================

const RISK_WEIGHTS_BY_ERA: Record<string, number> = {
  'golden_age': 0.25,
  'silver_age': 0.35,
  'early_bronze': 0.50,
  'late_bronze_copper': 0.50,
  'modern_mainstream': 0.65,
  'independent': 0.80,
  'post_modern': 0.65,
};

/**
 * Calculate portfolio income summary for bond holdings.
 * Read-only telemetry with no forecasting.
 */
export function calculatePortfolioIncome(
  bondHoldings: WeightedConstituent[],
  totalPortfolioValue: number
): PortfolioIncomeSummary {
  const totalBondValue = bondHoldings.reduce((sum, c) => sum + c.currentPrice, 0);
  const annualizedCouponIncome = bondHoldings.reduce(
    (sum, c) => sum + c.principal * c.couponRate,
    0
  );
  
  const bondPercentOfPortfolio = totalPortfolioValue > 0
    ? totalBondValue / totalPortfolioValue
    : 0;
  
  // Risk-weighted exposure
  let riskWeightedSum = 0;
  for (const c of bondHoldings) {
    const riskWeight = RISK_WEIGHTS_BY_ERA[c.era] ?? 0.50;
    riskWeightedSum += c.currentPrice * riskWeight;
  }
  const riskWeightedExposure = totalPortfolioValue > 0
    ? riskWeightedSum / totalPortfolioValue
    : 0;
  
  // Historical drawdown dampening (descriptive, based on era composition)
  const goldenWeight = bondHoldings
    .filter(c => c.era === 'golden_age' || c.era === 'silver_age')
    .reduce((sum, c) => sum + c.currentPrice, 0) / (totalBondValue || 1);
  
  let historicalDrawdownDampening: 'low' | 'medium' | 'high';
  if (goldenWeight > 0.5) {
    historicalDrawdownDampening = 'high';
  } else if (goldenWeight > 0.25) {
    historicalDrawdownDampening = 'medium';
  } else {
    historicalDrawdownDampening = 'low';
  }
  
  return {
    totalBondValue: Math.round(totalBondValue * 100) / 100,
    annualizedCouponIncome: Math.round(annualizedCouponIncome * 100) / 100,
    bondPercentOfPortfolio: Math.round(bondPercentOfPortfolio * 10000) / 10000,
    riskWeightedExposure: Math.round(riskWeightedExposure * 10000) / 10000,
    historicalDrawdownDampening,
  };
}

// ============================================================================
// YIELD COMPARISON (READ-ONLY)
// ============================================================================

export interface YieldComparison {
  indexYield: number;
  portfolioYield: number;
  spread: number;
  interpretation: string;
}

/**
 * Compare portfolio yield to index yield.
 * Pure read-only comparison with no recommendations.
 */
export function compareYields(
  indexYield: number,
  portfolioHoldings: WeightedConstituent[]
): YieldComparison {
  const portfolioYield = portfolioHoldings.reduce(
    (sum, c) => sum + c.currentYield * c.normalizedWeight,
    0
  );
  
  const spread = portfolioYield - indexYield;
  
  let interpretation: string;
  if (Math.abs(spread) < 0.005) {
    interpretation = 'Portfolio yield matches index yield.';
  } else if (spread > 0) {
    interpretation = `Portfolio yield is ${(spread * 100).toFixed(2)}% above index.`;
  } else {
    interpretation = `Portfolio yield is ${(Math.abs(spread) * 100).toFixed(2)}% below index.`;
  }
  
  return {
    indexYield: Math.round(indexYield * 10000) / 10000,
    portfolioYield: Math.round(portfolioYield * 10000) / 10000,
    spread: Math.round(spread * 10000) / 10000,
    interpretation,
  };
}
