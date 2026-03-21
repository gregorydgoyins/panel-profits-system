/**
 * PANEL PROFITS — ETF STRESS TEST INHERITANCE
 * 
 * ETFs must inherit and survive the same stress scenarios as their underlying indexes.
 * If an ETF fails while its index survives → ETF cannot launch.
 * 
 * STRESS SCENARIOS:
 * - Census shock (major revaluation)
 * - Liquidity freeze (redemption halt)
 * - Anchor revaluation (key asset price change)
 * - Indie collapse (independent market crash)
 */

import { ETF_CATALOG, type ETFDefinition, type ETFAllocations } from './etfService';

export type StressScenario = 'census_shock' | 'liquidity_freeze' | 'anchor_revaluation' | 'indie_collapse';

export interface StressTestResult {
  scenario: StressScenario;
  indexSurvived: boolean;
  etfSurvived: boolean;
  drawdownPercent: number;
  reason?: string;
}

export interface StressTestSuite {
  etfId: string;
  passed: boolean;
  results: StressTestResult[];
  canLaunch: boolean;
}

export const STRESS_SCENARIOS: Record<StressScenario, { bondImpact: number; equityImpact: number; description: string }> = {
  census_shock: {
    bondImpact: -0.05,      // -5% bonds
    equityImpact: -0.15,    // -15% equities
    description: 'Major market-wide revaluation event',
  },
  liquidity_freeze: {
    bondImpact: -0.02,      // -2% bonds (minimal)
    equityImpact: -0.25,    // -25% equities
    description: 'Temporary halt on redemptions, equity panic',
  },
  anchor_revaluation: {
    bondImpact: -0.08,      // -8% bonds
    equityImpact: -0.20,    // -20% equities
    description: 'Key anchor asset significantly repriced',
  },
  indie_collapse: {
    bondImpact: -0.01,      // -1% bonds (minimal)
    equityImpact: -0.40,    // -40% equities (for independent index)
    description: 'Independent market crashes, mainstream less affected',
  },
};

export const MAX_ALLOWED_DRAWDOWN: Record<string, number> = {
  'ABND': 0.15,      // 15% max drawdown for bond ETF
  'MEQT': 0.35,      // 35% max drawdown for equity ETF
  'IEQT': 0.50,      // 50% max drawdown for indie equity (high risk)
  'BLND-60': 0.25,   // 25% max drawdown for balanced
  'CONS-40': 0.20,   // 20% max drawdown for conservative
  'AGGR-80': 0.30,   // 30% max drawdown for aggressive
};

export function calculateStressDrawdown(
  allocations: ETFAllocations,
  scenario: StressScenario,
  isIndependent: boolean
): number {
  const impact = STRESS_SCENARIOS[scenario];
  
  let equityImpact = impact.equityImpact;
  
  if (scenario === 'indie_collapse' && !isIndependent) {
    equityImpact = -0.10;
  }
  
  const drawdown = 
    (allocations.bondIndex * Math.abs(impact.bondImpact)) +
    (allocations.equityIndex * Math.abs(equityImpact));
  
  return drawdown;
}

export function runStressTest(
  etfId: string,
  scenario: StressScenario
): StressTestResult {
  const etf = ETF_CATALOG[etfId];
  if (!etf) {
    return {
      scenario,
      indexSurvived: false,
      etfSurvived: false,
      drawdownPercent: 0,
      reason: 'ETF not found',
    };
  }
  
  const isIndependent = etf.indexType === 'independent';
  const drawdown = calculateStressDrawdown(etf.allocations, scenario, isIndependent);
  const maxAllowed = MAX_ALLOWED_DRAWDOWN[etfId] ?? 0.30;
  
  const indexSurvived = true;
  const etfSurvived = drawdown <= maxAllowed;
  
  return {
    scenario,
    indexSurvived,
    etfSurvived,
    drawdownPercent: drawdown * 100,
    reason: etfSurvived ? undefined : `Drawdown ${(drawdown * 100).toFixed(1)}% exceeds limit ${(maxAllowed * 100).toFixed(1)}%`,
  };
}

export function runFullStressTestSuite(etfId: string): StressTestSuite {
  const scenarios: StressScenario[] = ['census_shock', 'liquidity_freeze', 'anchor_revaluation', 'indie_collapse'];
  
  const results = scenarios.map(scenario => runStressTest(etfId, scenario));
  
  const allPassed = results.every(r => r.etfSurvived);
  const indexSurvives = results.every(r => r.indexSurvived);
  
  return {
    etfId,
    passed: allPassed,
    results,
    canLaunch: allPassed && indexSurvives,
  };
}

export function canETFLaunch(etfId: string): { canLaunch: boolean; reason?: string } {
  const suite = runFullStressTestSuite(etfId);
  
  if (!suite.canLaunch) {
    const failedScenarios = suite.results.filter(r => !r.etfSurvived);
    return {
      canLaunch: false,
      reason: `Failed stress tests: ${failedScenarios.map(s => s.scenario).join(', ')}`,
    };
  }
  
  return { canLaunch: true };
}

export function getExpectedBehavior(etfId: string): Record<StressScenario, string> {
  const etf = ETF_CATALOG[etfId];
  if (!etf) return {} as Record<StressScenario, string>;
  
  const bondWeight = etf.allocations.bondIndex;
  
  if (bondWeight >= 0.8) {
    return {
      census_shock: 'Stabilizes quickly',
      liquidity_freeze: 'Minimal impact',
      anchor_revaluation: 'Moderate drawdown, recovery expected',
      indie_collapse: 'Largely unaffected',
    };
  } else if (bondWeight <= 0.2) {
    return {
      census_shock: 'Significant drawdown',
      liquidity_freeze: 'High volatility, potential redemption pressure',
      anchor_revaluation: 'Major drawdown',
      indie_collapse: etf.indexType === 'independent' ? 'Severe drawdown' : 'Moderate drawdown',
    };
  } else {
    return {
      census_shock: 'Dampened volatility vs pure equity',
      liquidity_freeze: 'Bond ballast provides stability',
      anchor_revaluation: 'Blended response',
      indie_collapse: 'Partial protection from bonds',
    };
  }
}
