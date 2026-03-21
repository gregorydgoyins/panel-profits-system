/**
 * NITE OWL - Impact Scaling Engine
 * Panel Profits Intelligence Bureau
 * 
 * ============================================================================
 * VALIDITY HEADER — IMPACT SCALING INVARIANT (SYSTEM_CANON Section 11)
 * ============================================================================
 * 
 * LOCKED INVARIANT: "Confidence, dominance, and attenuation scale impact, not price."
 * 
 * This module computes EFFECTIVE IMPACT for risk and constraint systems.
 * It operates AFTER pricing and AFTER exposure aggregation.
 * 
 * effective_impact = base_value × confidence × dominance × regime_attenuation
 * 
 * This module MAY:
 * - Read prices from exposure aggregates (oracle-sourced)
 * - Read confidence scores from Oracle
 * - Compute dominance from portfolio composition
 * - Apply regime attenuation factors
 * - Output impact-scaled values for downstream consumers
 * 
 * This module must NEVER:
 * - Modify canonical prices
 * - Modify trading prices
 * - Compute new prices from scaled values
 * - Store scaled values as "prices"
 * - Feed back into pricing pipeline
 * 
 * Downstream consumers:
 * - Margin requirements (confidence-adjusted exposure)
 * - Concentration limits (dominance-weighted positions)
 * - Stress testing (regime-attenuated scenarios)
 * - Liquidation priority (composite impact scores)
 * ============================================================================
 */

import type {
  ImpactScaledValue,
  RegimeState,
  RegimeAttenuationFactors,
  ConfidenceDegradation
} from '../../../shared/types/exposure';

import {
  computeEffectiveImpact,
  REGIME_ATTENUATION_MAP
} from '../../../shared/types/exposure';

// ============================================================================
// CONFIDENCE COMPUTATION
// ============================================================================

const STALENESS_DECAY_RATE = 0.02;   // 2% per day stale
const SPARSE_COMPONENT_THRESHOLD = 3; // Minimum components for full confidence
const HIGH_VOLATILITY_THRESHOLD = 0.5; // 50% annualized vol
const DATA_GAP_PENALTY_PER_DAY = 0.01; // 1% per day of missing data

/**
 * Compute confidence degradation from observable factors.
 * Returns individual penalties in [0, 1] range.
 */
export function computeConfidenceDegradation(
  daysSinceLastPrice: number,
  componentCount: number,
  annualizedVolatility: number,
  daysOfMissingData: number
): ConfidenceDegradation {
  const stalePenalty = Math.min(1, daysSinceLastPrice * STALENESS_DECAY_RATE);
  
  const sparsePenalty = componentCount >= SPARSE_COMPONENT_THRESHOLD
    ? 0
    : (SPARSE_COMPONENT_THRESHOLD - componentCount) / SPARSE_COMPONENT_THRESHOLD * 0.3;
  
  const volPenalty = annualizedVolatility > HIGH_VOLATILITY_THRESHOLD
    ? Math.min(0.3, (annualizedVolatility - HIGH_VOLATILITY_THRESHOLD) * 0.2)
    : 0;
  
  const gapPenalty = Math.min(0.5, daysOfMissingData * DATA_GAP_PENALTY_PER_DAY);

  return {
    stale_price_penalty: stalePenalty,
    sparse_component_penalty: sparsePenalty,
    high_volatility_penalty: volPenalty,
    data_gap_penalty: gapPenalty
  };
}

/**
 * Aggregate confidence from degradation factors.
 * Returns overall confidence score in [0, 1].
 */
export function aggregateConfidence(degradation: ConfidenceDegradation): number {
  const totalPenalty = 
    degradation.stale_price_penalty +
    degradation.sparse_component_penalty +
    degradation.high_volatility_penalty +
    degradation.data_gap_penalty;
  
  return Math.max(0, 1 - totalPenalty);
}

// ============================================================================
// DOMINANCE COMPUTATION
// ============================================================================

/**
 * Compute position dominance within portfolio.
 * Dominance = position_value / total_portfolio_value
 * 
 * @param positionValue - Value of this position (from exposure aggregate)
 * @param totalPortfolioValue - Total portfolio value
 * @returns Dominance weight in [0, 1]
 */
export function computeDominance(
  positionValue: number,
  totalPortfolioValue: number
): number {
  if (totalPortfolioValue <= 0) return 0;
  return Math.min(1, positionValue / totalPortfolioValue);
}

// ============================================================================
// REGIME ATTENUATION
// ============================================================================

/**
 * Get attenuation factor for current regime state.
 * Higher attenuation = more dampening of impact.
 */
export function getRegimeAttenuation(regime: RegimeState): number {
  return REGIME_ATTENUATION_MAP[regime] ?? 1.0;
}

/**
 * Compute detailed regime attenuation factors for execution modeling.
 */
export function computeRegimeFactors(regime: RegimeState): RegimeAttenuationFactors {
  switch (regime) {
    case 'DEEP':
      return {
        execution_probability: 0.99,
        time_to_clear_multiplier: 1.0,
        spread_widening: 0,
        queue_priority: 1.0
      };
    case 'NORMAL':
      return {
        execution_probability: 0.95,
        time_to_clear_multiplier: 1.0,
        spread_widening: 5, // 5 bps
        queue_priority: 0.9
      };
    case 'THIN':
      return {
        execution_probability: 0.80,
        time_to_clear_multiplier: 1.5,
        spread_widening: 25, // 25 bps
        queue_priority: 0.7
      };
    case 'STRESSED':
      return {
        execution_probability: 0.50,
        time_to_clear_multiplier: 3.0,
        spread_widening: 100, // 100 bps
        queue_priority: 0.4
      };
    case 'LOCKED':
      return {
        execution_probability: 0,
        time_to_clear_multiplier: Infinity,
        spread_widening: 500, // 500 bps (indicative only)
        queue_priority: 0
      };
    default:
      return {
        execution_probability: 0.95,
        time_to_clear_multiplier: 1.0,
        spread_widening: 5,
        queue_priority: 0.9
      };
  }
}

// ============================================================================
// IMPACT SCALING - MAIN ENTRY POINT
// ============================================================================

export interface ImpactScalingInput {
  baseValueUsd: number;           // From exposure aggregate (oracle-sourced)
  daysSinceLastPrice: number;     // For staleness
  componentCount: number;         // For sparsity
  annualizedVolatility: number;   // For volatility penalty
  daysOfMissingData: number;      // For data gap penalty
  totalPortfolioValue: number;    // For dominance
  currentRegime: RegimeState;     // For attenuation
  currentTick: number;            // Computation tick
}

/**
 * Compute full impact-scaled value.
 * This is the main entry point for impact scaling.
 * 
 * Returns an ImpactScaledValue with all components and effective_impact.
 */
export function computeImpactScaledValue(input: ImpactScalingInput): ImpactScaledValue {
  const degradation = computeConfidenceDegradation(
    input.daysSinceLastPrice,
    input.componentCount,
    input.annualizedVolatility,
    input.daysOfMissingData
  );
  
  const confidence = aggregateConfidence(degradation);
  const dominance = computeDominance(input.baseValueUsd, input.totalPortfolioValue);
  const regimeAttenuation = getRegimeAttenuation(input.currentRegime);
  
  const effectiveImpact = computeEffectiveImpact(
    input.baseValueUsd,
    confidence,
    dominance,
    regimeAttenuation
  );

  return {
    base_value_usd: input.baseValueUsd,
    confidence,
    dominance,
    regime_attenuation: regimeAttenuation,
    effective_impact: effectiveImpact,
    computation_tick: input.currentTick
  };
}

// ============================================================================
// BATCH IMPACT SCALING (for portfolio-level computations)
// ============================================================================

export interface PositionInput {
  exposureId: string;
  baseValueUsd: number;
  daysSinceLastPrice: number;
  componentCount: number;
  annualizedVolatility: number;
  daysOfMissingData: number;
}

export interface PortfolioImpactResult {
  positions: Map<string, ImpactScaledValue>;
  totalBaseValue: number;
  totalEffectiveImpact: number;
  portfolioConfidence: number; // Value-weighted average
}

/**
 * Compute impact-scaled values for entire portfolio.
 * Used by constraint systems for portfolio-level risk assessment.
 */
export function computePortfolioImpact(
  positions: PositionInput[],
  currentRegime: RegimeState,
  currentTick: number
): PortfolioImpactResult {
  const totalBaseValue = positions.reduce((sum, p) => sum + p.baseValueUsd, 0);
  
  const positionMap = new Map<string, ImpactScaledValue>();
  let totalEffectiveImpact = 0;
  let weightedConfidenceSum = 0;

  for (const pos of positions) {
    const scaled = computeImpactScaledValue({
      baseValueUsd: pos.baseValueUsd,
      daysSinceLastPrice: pos.daysSinceLastPrice,
      componentCount: pos.componentCount,
      annualizedVolatility: pos.annualizedVolatility,
      daysOfMissingData: pos.daysOfMissingData,
      totalPortfolioValue: totalBaseValue,
      currentRegime,
      currentTick
    });

    positionMap.set(pos.exposureId, scaled);
    totalEffectiveImpact += scaled.effective_impact;
    weightedConfidenceSum += scaled.confidence * pos.baseValueUsd;
  }

  const portfolioConfidence = totalBaseValue > 0
    ? weightedConfidenceSum / totalBaseValue
    : 0;

  return {
    positions: positionMap,
    totalBaseValue,
    totalEffectiveImpact,
    portfolioConfidence
  };
}
