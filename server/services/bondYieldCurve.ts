/**
 * PANEL PROFITS — BOND YIELD CURVE SERVICE (PHASE 1)
 * 
 * Constructs yield curves and manages spread calculations.
 * Yield dashboards are read-only telemetry.
 * 
 * RULE: Yield curves explain why, not what to do.
 */

import {
  BOND_CONSTANTS,
  ERA_SPREADS,
  STABILITY_SCORES,
  calculateLiquiditySpread,
  calculateRiskSpread,
  type LiquiditySpreadInput,
  type RiskSpreadInput
} from '../../shared/pricing/bondPricing';

// ============================================================================
// TYPES
// ============================================================================

export interface YieldCurvePoint {
  maturityYears: number;
  baseYield: number;
  eraSpread: number;
  riskSpread: number;
  liquiditySpread: number;
  totalYield: number;
}

export interface YieldCurve {
  era: string;
  generatedAt: Date;
  points: YieldCurvePoint[];
  metadata: {
    baseRiskFree: number;
    eraSpread: number;
    avgRiskSpread: number;
    avgLiquiditySpread: number;
  };
}

export interface BondYieldSnapshot {
  bondId: string;
  assetName: string;
  era: string;
  couponRate: number;
  yearsRemaining: number;
  currentYield: number;
  yieldBreakdown: {
    base: number;
    era: number;
    risk: number;
    liquidity: number;
  };
  priceImpliedYield: number;
  stabilityScore: number;
}

export interface PortfolioYieldSummary {
  weightedAvgYield: number;
  annualCouponIncome: number;
  totalBondValue: number;
  avgMaturity: number;
  avgRiskWeight: number;
  yieldVsRiskRatio: number;
}

// ============================================================================
// YIELD CURVE GENERATION
// ============================================================================

export function generateYieldCurve(
  era: string,
  riskInput: RiskSpreadInput,
  liquidityBaseInput: Omit<LiquiditySpreadInput, 'yearsRemaining'>
): YieldCurve {
  const baseYield = BOND_CONSTANTS.SYNTHETIC_YIELD_FLOOR;
  const eraSpread = ERA_SPREADS[era] ?? ERA_SPREADS['modern_mainstream'];
  const riskSpread = calculateRiskSpread(riskInput);
  
  // Generate points for 1-10 year maturities
  const points: YieldCurvePoint[] = [];
  
  for (let years = 1; years <= 10; years++) {
    const liquiditySpread = calculateLiquiditySpread({
      ...liquidityBaseInput,
      yearsRemaining: years
    });
    
    points.push({
      maturityYears: years,
      baseYield,
      eraSpread,
      riskSpread,
      liquiditySpread,
      totalYield: baseYield + eraSpread + riskSpread + liquiditySpread
    });
  }
  
  // Calculate averages
  const avgLiquidity = points.reduce((sum, p) => sum + p.liquiditySpread, 0) / points.length;
  
  return {
    era,
    generatedAt: new Date(),
    points,
    metadata: {
      baseRiskFree: baseYield,
      eraSpread,
      avgRiskSpread: riskSpread,
      avgLiquiditySpread: avgLiquidity
    }
  };
}

// ============================================================================
// ERA YIELD COMPARISON
// ============================================================================

export interface EraYieldComparison {
  era: string;
  baseSpread: number;
  typicalCoupon: number;
  stabilityScore: number;
  riskWeight: number;
}

export function getEraYieldComparisons(): EraYieldComparison[] {
  const eras = [
    'golden_age',
    'silver_age',
    'early_bronze',
    'late_bronze_copper',
    'modern_mainstream',
    'independent'
  ];
  
  return eras.map(era => ({
    era,
    baseSpread: ERA_SPREADS[era] ?? 0,
    typicalCoupon: BOND_CONSTANTS.SYNTHETIC_YIELD_FLOOR + (ERA_SPREADS[era] ?? 0),
    stabilityScore: STABILITY_SCORES[era] ?? 0.5,
    riskWeight: getRiskWeightForEra(era)
  }));
}

function getRiskWeightForEra(era: string): number {
  const weights: Record<string, number> = {
    'golden_age': 0.25,
    'silver_age': 0.35,
    'early_bronze': 0.50,
    'late_bronze_copper': 0.50,
    'modern_mainstream': 0.65,
    'independent': 0.80,
  };
  return weights[era] ?? 0.75;
}

// ============================================================================
// PORTFOLIO YIELD CALCULATION
// ============================================================================

export interface BondHolding {
  principal: number;
  couponRate: number;
  currentPrice: number;
  yearsRemaining: number;
  era: string;
}

export function calculatePortfolioYield(holdings: BondHolding[]): PortfolioYieldSummary {
  if (holdings.length === 0) {
    return {
      weightedAvgYield: 0,
      annualCouponIncome: 0,
      totalBondValue: 0,
      avgMaturity: 0,
      avgRiskWeight: 0,
      yieldVsRiskRatio: 0
    };
  }
  
  let totalValue = 0;
  let totalCouponIncome = 0;
  let weightedYieldSum = 0;
  let weightedMaturitySum = 0;
  let weightedRiskSum = 0;
  
  for (const holding of holdings) {
    const value = holding.currentPrice;
    const couponIncome = holding.principal * holding.couponRate;
    const currentYield = couponIncome / value;
    const riskWeight = getRiskWeightForEra(holding.era);
    
    totalValue += value;
    totalCouponIncome += couponIncome;
    weightedYieldSum += currentYield * value;
    weightedMaturitySum += holding.yearsRemaining * value;
    weightedRiskSum += riskWeight * value;
  }
  
  const weightedAvgYield = weightedYieldSum / totalValue;
  const avgMaturity = weightedMaturitySum / totalValue;
  const avgRiskWeight = weightedRiskSum / totalValue;
  
  return {
    weightedAvgYield: Math.round(weightedAvgYield * 10000) / 10000, // 4 decimal precision
    annualCouponIncome: Math.round(totalCouponIncome * 100) / 100,
    totalBondValue: Math.round(totalValue * 100) / 100,
    avgMaturity: Math.round(avgMaturity * 100) / 100,
    avgRiskWeight: Math.round(avgRiskWeight * 100) / 100,
    yieldVsRiskRatio: avgRiskWeight > 0 ? 
      Math.round((weightedAvgYield / avgRiskWeight) * 10000) / 10000 : 0
  };
}

// ============================================================================
// YIELD MOVEMENT TRACKING (READ-ONLY)
// ============================================================================

export interface YieldMovement {
  direction: 'up' | 'down' | 'stable';
  magnitude: number;        // Basis points
  priceImpact: 'negative' | 'positive' | 'neutral';
  interpretation: string;
}

export function interpretYieldMovement(
  previousYield: number,
  currentYield: number
): YieldMovement {
  const change = currentYield - previousYield;
  const basisPoints = Math.round(change * 10000);
  
  if (Math.abs(basisPoints) < 5) {
    return {
      direction: 'stable',
      magnitude: basisPoints,
      priceImpact: 'neutral',
      interpretation: 'Yields stable, no significant price impact'
    };
  }
  
  if (change > 0) {
    return {
      direction: 'up',
      magnitude: basisPoints,
      priceImpact: 'negative',
      interpretation: `Yields rose ${basisPoints}bp, bond prices fell. Risk perception up.`
    };
  }
  
  return {
    direction: 'down',
    magnitude: Math.abs(basisPoints),
    priceImpact: 'positive',
    interpretation: `Yields fell ${Math.abs(basisPoints)}bp, bond prices rose. Stability perception up.`
  };
}

// ============================================================================
// SPREAD COMPONENT SUMMARY
// ============================================================================

export interface SpreadSummary {
  era: string;
  components: {
    baseSyntheticFloor: number;  // Renamed from baseRiskFree for validity
    eraSpread: number;
    riskSpread: number;
    liquiditySpread: number;
    total: number;
  };
  formattedBreakdown: string;
}

export function getSpreadSummary(
  era: string,
  riskInput: RiskSpreadInput,
  liquidityInput: LiquiditySpreadInput
): SpreadSummary {
  const baseSyntheticFloor = BOND_CONSTANTS.SYNTHETIC_YIELD_FLOOR;
  const eraSpread = ERA_SPREADS[era] ?? ERA_SPREADS['modern_mainstream'];
  const riskSpread = calculateRiskSpread(riskInput);
  const liquiditySpread = calculateLiquiditySpread(liquidityInput);
  const total = baseSyntheticFloor + eraSpread + riskSpread + liquiditySpread;
  
  const format = (v: number) => `${(v * 100).toFixed(2)}%`;
  
  return {
    era,
    components: {
      baseSyntheticFloor,
      eraSpread,
      riskSpread,
      liquiditySpread,
      total
    },
    formattedBreakdown: [
      `Base Synthetic Floor: ${format(baseSyntheticFloor)}`,
      `Era Spread (${era}): +${format(eraSpread)}`,
      `Risk Spread: +${format(riskSpread)}`,
      `Liquidity Spread: ${liquiditySpread >= 0 ? '+' : ''}${format(liquiditySpread)}`,
      `─────────────────`,
      `Total Required Yield: ${format(total)}`
    ].join('\n')
  };
}
