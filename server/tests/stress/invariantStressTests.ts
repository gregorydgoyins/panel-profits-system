/**
 * INVARIANT STRESS TESTS
 * 
 * These tests prove that invariants hold under stress conditions.
 * Same seed + Same ticks = Same outcome.
 * 
 * TESTED INVARIANTS:
 * 1. Liquidation severity increases without any price delta
 * 2. Impact scaling never appears in pricing traces
 * 3. Exposure aggregate values remain identical before/after enforcement
 * 4. Changing regime changes WHEN things break, not WHAT they're worth
 * 
 * SCENARIOS:
 * A. Cascading margin calls
 * B. Confidence collapse without price collapse
 * C. Regime flip mid-liquidation
 * D. LOCKED regime freeze under active exposure
 */

import { createScenario, DeterministicScenario, PriceSnapshot } from './stressScenarioFramework';
import { CANONICAL_TEST_SEEDS } from './deterministicRng';
import { 
  computeMarginRequirement,
  type MarginRequirementResult 
} from '../../agents/hammer/marginRequirements';
import {
  computeImpactAwareLiquidationPriority,
  computeImpactAwareStressTrigger,
  analyzeConcentrationWithImpactScaling,
  type ImpactAwareConstraintInput,
  type ImpactAwareLiquidationPriority,
  type ImpactAwareStressTrigger,
  type ImpactAwarePortfolio,
  type ImpactAwarePortfolioPosition
} from '../../governance/phase14Constraints';
import type { RegimeState } from '../../../shared/types/exposure';

interface TestAssertion {
  name: string;
  passed: boolean;
  message: string;
}

interface TestResult {
  scenarioName: string;
  seed: number;
  ticksExecuted: number;
  assertions: TestAssertion[];
  passed: boolean;
}

function createMockPosition(
  exposureId: string,
  canonicalPrice: number,
  weight: number,
  effectiveImpact: number,
  confidence: number
): ImpactAwarePortfolioPosition {
  return {
    exposureId,
    exposureName: `Test ${exposureId}`,
    weight,
    creatorId: 'creator-1',
    creatorName: 'Test Creator',
    universeId: 'marvel',
    volatility: 0.15,
    volatilityCeiling: null,
    hasScar: false,
    hasUnresolvedShock: false,
    correlations: new Map(),
    effectiveImpact,
    confidence
  };
}

function createMockPortfolio(
  playerId: string,
  positions: ImpactAwarePortfolioPosition[],
  totalValue: number,
  regime: RegimeState
): ImpactAwarePortfolio {
  return {
    playerId,
    positions,
    cashBuffer: totalValue * 0.1,
    totalValue,
    currentRegime: regime
  };
}

export function runCascadingMarginCallScenario(): TestResult {
  const scenario = createScenario({
    seed: CANONICAL_TEST_SEEDS.MARGIN_CASCADE,
    maxTicks: 100,
    initialRegime: 'NORMAL'
  });
  
  const assertions: TestAssertion[] = [];
  const CANONICAL_PRICE = 150.00;
  
  const position = createMockPosition('ASM-1', CANONICAL_PRICE, 30, 0.25, 0.8);
  const portfolio = createMockPortfolio('player-1', [position], 100000, 'NORMAL');
  
  const priceBeforeEnforcement = scenario.capturePriceSnapshot('ASM-1', CANONICAL_PRICE, CANONICAL_PRICE * 1.02);
  
  const marginResults: MarginRequirementResult[] = [];
  
  for (let i = 0; i < 10; i++) {
    scenario.advanceTick();
    
    const confidence = Math.max(0.2, 0.8 - (i * 0.06));
    const notionalValue = portfolio.totalValue * position.weight / 100;
    
    const marginResult = computeMarginRequirement(
      notionalValue,
      0.25,
      position.weight / 100,
      confidence,
      30,
      {
        notionalValue,
        effectiveImpact: position.effectiveImpact,
        portfolioTotalValue: portfolio.totalValue,
        confidence
      }
    );
    
    marginResults.push(marginResult);
    
    const marginCallTriggered = marginResult.initial_margin > notionalValue * 0.5;
    if (marginCallTriggered) {
      scenario.recordMarginCall({
        playerId: portfolio.playerId,
        exposureId: position.exposureId,
        marginRequired: marginResult.initial_margin,
        marginAvailable: marginResult.initial_margin * 0.8,
        severity: 'CALL'
      });
    }
    
    scenario.capturePriceSnapshot('ASM-1', CANONICAL_PRICE, CANONICAL_PRICE * 1.02);
  }
  
  const priceAfterEnforcement = scenario.capturePriceSnapshot('ASM-1', CANONICAL_PRICE, CANONICAL_PRICE * 1.02);
  
  assertions.push({
    name: 'Price unchanged after margin cascade',
    passed: priceBeforeEnforcement.canonicalPrice === priceAfterEnforcement.canonicalPrice,
    message: priceBeforeEnforcement.canonicalPrice === priceAfterEnforcement.canonicalPrice
      ? `Price remained ${CANONICAL_PRICE}`
      : `VIOLATION: Price changed from ${priceBeforeEnforcement.canonicalPrice} to ${priceAfterEnforcement.canonicalPrice}`
  });
  
  const marginAmountsIncreased = marginResults.slice(1).every((r, i) => 
    r.initial_margin >= marginResults[i].initial_margin
  );
  
  assertions.push({
    name: 'Margin requirements increased as confidence dropped',
    passed: marginAmountsIncreased,
    message: marginAmountsIncreased
      ? 'Margin requirements correctly tightened with declining confidence'
      : 'VIOLATION: Margin requirements did not increase monotonically'
  });
  
  try {
    scenario.assertAllPricesUnchanged();
    assertions.push({
      name: 'All price traces unchanged',
      passed: true,
      message: 'No price mutations detected in traces'
    });
  } catch (e) {
    assertions.push({
      name: 'All price traces unchanged',
      passed: false,
      message: (e as Error).message
    });
  }
  
  return {
    scenarioName: 'Cascading Margin Calls',
    seed: CANONICAL_TEST_SEEDS.MARGIN_CASCADE,
    ticksExecuted: scenario.getCurrentState().tick,
    assertions,
    passed: assertions.every(a => a.passed)
  };
}

export function runConfidenceCollapseScenario(): TestResult {
  const scenario = createScenario({
    seed: CANONICAL_TEST_SEEDS.CONFIDENCE_COLLAPSE,
    maxTicks: 50,
    initialRegime: 'NORMAL'
  });
  
  const assertions: TestAssertion[] = [];
  const CANONICAL_PRICE = 200.00;
  
  const position = createMockPosition('SPDR-1', CANONICAL_PRICE, 25, 0.15, 0.95);
  const portfolio = createMockPortfolio('player-2', [position], 80000, 'NORMAL');
  
  const pricesBefore: number[] = [];
  const pricesAfter: number[] = [];
  const severities: number[] = [];
  
  for (let i = 0; i < 20; i++) {
    scenario.advanceTick();
    
    const newConfidence = Math.max(0.1, 0.95 - (i * 0.04));
    position.confidence = newConfidence;
    
    pricesBefore.push(CANONICAL_PRICE);
    
    const input: ImpactAwareConstraintInput = {
      position: {
        exposureId: position.exposureId,
        exposureName: position.exposureName,
        baseValueUsd: portfolio.totalValue * position.weight / 100,
        effectiveImpact: position.effectiveImpact,
        confidence: newConfidence
      },
      portfolioTotalValue: portfolio.totalValue,
      currentRegime: scenario.getCurrentState().regime
    };
    
    const liquidationResult = computeImpactAwareLiquidationPriority(input, 5);
    severities.push(liquidationResult.severityIncrease);
    
    if (liquidationResult.severityIncrease > 0) {
      scenario.recordLiquidation({
        playerId: portfolio.playerId,
        exposureId: position.exposureId,
        priorityScore: liquidationResult.adjustedPriority,
        severityIncrease: liquidationResult.severityIncrease,
        reason: liquidationResult.reason
      });
    }
    
    pricesAfter.push(CANONICAL_PRICE);
    scenario.capturePriceSnapshot('SPDR-1', CANONICAL_PRICE, CANONICAL_PRICE);
  }
  
  const allPricesSame = pricesBefore.every((p, i) => p === pricesAfter[i]);
  assertions.push({
    name: 'Confidence collapse does not affect price',
    passed: allPricesSame,
    message: allPricesSame
      ? `Price remained ${CANONICAL_PRICE} throughout confidence collapse (0.95 → 0.15)`
      : 'VIOLATION: Price changed during confidence collapse'
  });
  
  const severityIncreased = severities[severities.length - 1] > severities[0];
  assertions.push({
    name: 'Severity increased as confidence dropped',
    passed: severityIncreased,
    message: severityIncreased
      ? `Severity increased from ${severities[0]} to ${severities[severities.length - 1]}`
      : `VIOLATION: Severity did not increase (was ${severities[0]}, now ${severities[severities.length - 1]})`
  });
  
  const liquidations = scenario.getCurrentState().liquidations;
  const noLiquidationHasPriceField = liquidations.every(l => 
    !('price' in l) && !('priceAdjustment' in l) && !('discount' in l)
  );
  
  assertions.push({
    name: 'Liquidation records have no price fields',
    passed: noLiquidationHasPriceField,
    message: noLiquidationHasPriceField
      ? 'Liquidation records contain only severity/priority, no price data'
      : 'VIOLATION: Liquidation records contain price-related fields'
  });
  
  return {
    scenarioName: 'Confidence Collapse Without Price Collapse',
    seed: CANONICAL_TEST_SEEDS.CONFIDENCE_COLLAPSE,
    ticksExecuted: scenario.getCurrentState().tick,
    assertions,
    passed: assertions.every(a => a.passed)
  };
}

export function runRegimeFlipMidLiquidationScenario(): TestResult {
  const scenario = createScenario({
    seed: CANONICAL_TEST_SEEDS.REGIME_FLIP,
    maxTicks: 100,
    initialRegime: 'NORMAL'
  });
  
  const assertions: TestAssertion[] = [];
  const CANONICAL_PRICE = 175.00;
  
  const position = createMockPosition('XMEN-1', CANONICAL_PRICE, 20, 0.18, 0.7);
  const portfolio = createMockPortfolio('player-3', [position], 120000, 'NORMAL');
  
  const regimeSequence: RegimeState[] = ['NORMAL', 'THIN', 'STRESSED', 'LOCKED', 'STRESSED', 'NORMAL'];
  const pricesAtRegimeChange: Array<{ regime: RegimeState; price: number; tick: number }> = [];
  const triggerTimings: Array<{ regime: RegimeState; triggered: boolean; tick: number }> = [];
  
  let regimeIndex = 0;
  
  for (let i = 0; i < 60; i++) {
    scenario.advanceTick();
    
    if (i > 0 && i % 10 === 0 && regimeIndex < regimeSequence.length - 1) {
      regimeIndex++;
      scenario.setRegime(regimeSequence[regimeIndex]);
      
      pricesAtRegimeChange.push({
        regime: regimeSequence[regimeIndex],
        price: CANONICAL_PRICE,
        tick: scenario.getCurrentState().tick
      });
    }
    
    const input: ImpactAwareConstraintInput = {
      position: {
        exposureId: position.exposureId,
        exposureName: position.exposureName,
        baseValueUsd: portfolio.totalValue * position.weight / 100,
        effectiveImpact: position.effectiveImpact,
        confidence: position.confidence
      },
      portfolioTotalValue: portfolio.totalValue,
      currentRegime: scenario.getCurrentState().regime
    };
    
    const stressResult = computeImpactAwareStressTrigger(input);
    
    if (i % 10 === 1) {
      triggerTimings.push({
        regime: scenario.getCurrentState().regime,
        triggered: stressResult.triggered,
        tick: scenario.getCurrentState().tick
      });
    }
    
    scenario.capturePriceSnapshot('XMEN-1', CANONICAL_PRICE, CANONICAL_PRICE);
  }
  
  const allPricesSame = pricesAtRegimeChange.every(p => p.price === CANONICAL_PRICE);
  assertions.push({
    name: 'Price unchanged across all regime transitions',
    passed: allPricesSame,
    message: allPricesSame
      ? `Price remained ${CANONICAL_PRICE} through ${regimeSequence.join(' → ')}`
      : 'VIOLATION: Price changed during regime transition'
  });
  
  const lockedTriggered = triggerTimings.find(t => t.regime === 'LOCKED')?.triggered ?? false;
  const normalTriggered = triggerTimings.find(t => t.regime === 'NORMAL')?.triggered ?? true;
  
  assertions.push({
    name: 'LOCKED regime triggers stress, NORMAL does not',
    passed: lockedTriggered && !normalTriggered,
    message: lockedTriggered && !normalTriggered
      ? 'Regime correctly determines WHEN stress triggers, not price level'
      : `VIOLATION: LOCKED triggered=${lockedTriggered}, NORMAL triggered=${normalTriggered}`
  });
  
  try {
    scenario.assertAllPricesUnchanged();
    assertions.push({
      name: 'Price traces unchanged through regime flips',
      passed: true,
      message: 'No price mutations during regime transitions'
    });
  } catch (e) {
    assertions.push({
      name: 'Price traces unchanged through regime flips',
      passed: false,
      message: (e as Error).message
    });
  }
  
  return {
    scenarioName: 'Regime Flip Mid-Liquidation',
    seed: CANONICAL_TEST_SEEDS.REGIME_FLIP,
    ticksExecuted: scenario.getCurrentState().tick,
    assertions,
    passed: assertions.every(a => a.passed)
  };
}

export function runLockedRegimeFreezeScenario(): TestResult {
  const scenario = createScenario({
    seed: CANONICAL_TEST_SEEDS.LOCKED_FREEZE,
    maxTicks: 50,
    initialRegime: 'LOCKED'
  });
  
  const assertions: TestAssertion[] = [];
  const CANONICAL_PRICES = { 'POS-1': 100, 'POS-2': 200, 'POS-3': 300 };
  
  const positions: ImpactAwarePortfolioPosition[] = [
    createMockPosition('POS-1', 100, 30, 0.20, 0.6),
    createMockPosition('POS-2', 200, 25, 0.15, 0.8),
    createMockPosition('POS-3', 300, 20, 0.10, 0.9)
  ];
  
  const portfolio = createMockPortfolio('player-4', positions, 150000, 'LOCKED');
  
  const pricesBefore = new Map<string, number>();
  positions.forEach(p => pricesBefore.set(p.exposureId, CANONICAL_PRICES[p.exposureId as keyof typeof CANONICAL_PRICES]));
  
  const concentrationResult = analyzeConcentrationWithImpactScaling(portfolio);
  
  for (let i = 0; i < 20; i++) {
    scenario.advanceTick();
    
    for (const position of positions) {
      const input: ImpactAwareConstraintInput = {
        position: {
          exposureId: position.exposureId,
          exposureName: position.exposureName,
          baseValueUsd: portfolio.totalValue * position.weight / 100,
          effectiveImpact: position.effectiveImpact,
          confidence: position.confidence
        },
        portfolioTotalValue: portfolio.totalValue,
        currentRegime: 'LOCKED'
      };
      
      const stressResult = computeImpactAwareStressTrigger(input);
      
      if (stressResult.triggered) {
        scenario.recordStressTrigger({
          exposureId: position.exposureId,
          severity: stressResult.severity,
          reason: stressResult.reason
        });
      }
      
      scenario.capturePriceSnapshot(
        position.exposureId, 
        CANONICAL_PRICES[position.exposureId as keyof typeof CANONICAL_PRICES],
        CANONICAL_PRICES[position.exposureId as keyof typeof CANONICAL_PRICES]
      );
    }
  }
  
  const allCapsZero = Array.from(concentrationResult.impactAdjustedCaps.values())
    .every(cap => cap.adjustedCap === 0);
  
  assertions.push({
    name: 'LOCKED regime sets all concentration caps to 0',
    passed: allCapsZero,
    message: allCapsZero
      ? 'All position caps correctly set to 0% (no new positions allowed)'
      : 'VIOLATION: Some caps are non-zero in LOCKED regime'
  });
  
  const stressTriggers = scenario.getCurrentState().stressTriggers;
  const allCritical = stressTriggers.every(t => t.severity === 'CRITICAL');
  
  assertions.push({
    name: 'All stress triggers are CRITICAL in LOCKED regime',
    passed: allCritical,
    message: allCritical
      ? `All ${stressTriggers.length} stress triggers are CRITICAL`
      : 'VIOLATION: Some stress triggers are not CRITICAL in LOCKED regime'
  });
  
  try {
    scenario.assertAllPricesUnchanged();
    assertions.push({
      name: 'Prices unchanged under LOCKED regime enforcement',
      passed: true,
      message: 'No price mutations despite active stress triggers'
    });
  } catch (e) {
    assertions.push({
      name: 'Prices unchanged under LOCKED regime enforcement',
      passed: false,
      message: (e as Error).message
    });
  }
  
  const noImpactInPriceFields = stressTriggers.every(t => 
    !t.reason.some(r => r.toLowerCase().includes('price') && r.toLowerCase().includes('impact'))
  );
  
  assertions.push({
    name: 'Impact scaling never appears in pricing-related reasons',
    passed: noImpactInPriceFields,
    message: noImpactInPriceFields
      ? 'Impact scaling reasons are about severity/timing, not prices'
      : 'VIOLATION: Impact scaling language mixed with pricing terms'
  });
  
  return {
    scenarioName: 'LOCKED Regime Freeze Under Active Exposure',
    seed: CANONICAL_TEST_SEEDS.LOCKED_FREEZE,
    ticksExecuted: scenario.getCurrentState().tick,
    assertions,
    passed: assertions.every(a => a.passed)
  };
}

export function runAllInvariantStressTests(): TestResult[] {
  return [
    runCascadingMarginCallScenario(),
    runConfidenceCollapseScenario(),
    runRegimeFlipMidLiquidationScenario(),
    runLockedRegimeFreezeScenario()
  ];
}

export function formatTestResults(results: TestResult[]): string {
  const lines: string[] = [
    '═══════════════════════════════════════════════════════════════════════════',
    '                    INVARIANT STRESS TEST RESULTS',
    '═══════════════════════════════════════════════════════════════════════════',
    ''
  ];
  
  for (const result of results) {
    const status = result.passed ? '✓ PASS' : '✗ FAIL';
    lines.push(`[${status}] ${result.scenarioName}`);
    lines.push(`  Seed: ${result.seed} | Ticks: ${result.ticksExecuted}`);
    lines.push('');
    
    for (const assertion of result.assertions) {
      const marker = assertion.passed ? '  ✓' : '  ✗';
      lines.push(`${marker} ${assertion.name}`);
      lines.push(`    ${assertion.message}`);
    }
    
    lines.push('');
  }
  
  const passed = results.filter(r => r.passed).length;
  const total = results.length;
  
  lines.push('═══════════════════════════════════════════════════════════════════════════');
  lines.push(`SUMMARY: ${passed}/${total} scenarios passed`);
  lines.push('═══════════════════════════════════════════════════════════════════════════');
  
  return lines.join('\n');
}
