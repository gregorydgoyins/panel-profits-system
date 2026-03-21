/**
 * PHASE 14 — CONSTRAINT SCHEMA
 * 
 * VALIDITY DECLARATION — MARGIN / LIQUIDATION
 * PATH: ENFORCEMENT
 * Price Domain: TRADING (READ-ONLY)
 * 
 * INVARIANT: "Margin and liquidation are constraint-enforcement, not pricing engines."
 * This module enforces constraints. It NEVER prices assets.
 * 
 * "Scarcity is the real opponent."
 * 
 * Phase 14 does not introduce new assets.
 * It introduces limits on holding them.
 * 
 * This is where capital allocation becomes gameplay.
 * Not discovery. Not lore. Not narrative. Allocation.
 */

export const PHASE_14_ENABLED = true;

// ═══════════════════════════════════════════════════════════════════════════
// 14.1 PORTFOLIO CONCENTRATION CONSTRAINTS
// ═══════════════════════════════════════════════════════════════════════════

export const CONCENTRATION_LIMITS = {
  SINGLE_EXPOSURE_CAP: 22,
  SINGLE_EXPOSURE_WARNING: 18,
  OVERCONCENTRATED_VOLATILITY_PENALTY: 35,
  
  CREATOR_CAP: 35,
  UNIVERSE_CAP: 45,
  
  OVER_CAP_RETURN_PENALTY_PER_5PCT: 2
} as const;

// ═══════════════════════════════════════════════════════════════════════════
// 14.2 CORRELATION LOAD CONSTRAINT
// ═══════════════════════════════════════════════════════════════════════════

export const CORRELATION_LIMITS = {
  CLS_SAFE_ZONE: 1.00,
  CLS_WARNING_ZONE: 1.25,
  CLS_CRITICAL: 1.25,
  
  CLS_OVER_VOLATILITY_FLOOR: 5,
  CLS_CRITICAL_ENABLES_LIQUIDATION: true
} as const;

// ═══════════════════════════════════════════════════════════════════════════
// 14.3 CAPITAL DRAG (Portfolio Size Tax)
// ═══════════════════════════════════════════════════════════════════════════

export const CAPITAL_DRAG = {
  FREE_POSITIONS: 5,
  TIER_1_POSITIONS: 10,
  TIER_1_DRAG: 0.5,
  TIER_2_POSITIONS: 15,
  TIER_2_DRAG: 1.0,
  MAX_POSITIONS_BEFORE_LIQUIDATION: 15
} as const;

// ═══════════════════════════════════════════════════════════════════════════
// 14.4 MAINTENANCE COST (Attention Tax)
// ═══════════════════════════════════════════════════════════════════════════

export const MAINTENANCE_COST = {
  COST_PER_POSITION: 0.3,
  MIN_CASH_BUFFER_TICKS: 2
} as const;

// ═══════════════════════════════════════════════════════════════════════════
// 14.5 FORCED LIQUIDATION TRIGGERS
// ═══════════════════════════════════════════════════════════════════════════

export const LIQUIDATION_RULES = {
  TRIGGERS_REQUIRED: 2,
  MIN_DISCOUNT: 10,
  MAX_DISCOUNT: 25,
  SCAR_PROPAGATION_CHANCE: 0.3
} as const;

// ═══════════════════════════════════════════════════════════════════════════
// 14.6 IMPACT SCALING WIRING (SYSTEM_CANON Section 11)
// ═══════════════════════════════════════════════════════════════════════════
// 
// INVARIANT: "Confidence, dominance, and attenuation scale impact, not price."
// 
// Impact scaling modifies THRESHOLDS and SEVERITY, never PRICES or NAV.
// 
// ALLOWED usage:
//   "Because effective impact is high, the concentration cap tightens."
//   "Because effective impact is high, liquidation priority increases."
//   "Because regime attenuation is low, stress triggers sooner."
// 
// FORBIDDEN usage:
//   "Because effective impact is low, the asset is worth less."
//   "Because confidence is low, reduce the NAV."
//   "Because regime is STRESSED, discount the price."
// ═══════════════════════════════════════════════════════════════════════════

export const IMPACT_SCALING_CONSTRAINTS = {
  enabled: true,
  
  // Concentration limit adjustments based on effective_impact
  concentration: {
    high_impact_cap_reduction: 3,       // Reduce single exposure cap by 3% for high-impact positions
    high_impact_threshold: 0.20,        // "High impact" = effective_impact > 20% of portfolio
    low_confidence_cap_reduction: 5,    // Reduce cap by 5% when oracle confidence < 0.5
  },
  
  // Liquidation severity adjustments (NO PRICE MODIFICATION)
  liquidation: {
    high_impact_priority_boost: 2,       // High impact positions get +2 priority in liquidation queue
    low_confidence_severity_increase: 5, // Low confidence → +5 severity score (earlier/more aggressive liquidation, NOT a price discount)
    stressed_regime_triggers_early: true, // STRESSED regime triggers liquidation at warning level
  },
  
  // Stress trigger adjustments
  stress: {
    high_impact_stress_threshold: 0.10, // Positions > 10% effective_impact trigger stress monitoring
    attenuation_stress_multiplier: 1.5, // Stress thresholds tighten by 50% in THIN/STRESSED regimes
    locked_regime_immediate_stress: true, // LOCKED regime immediately triggers all stress events
  },
  
  // Exposure cap adjustments (maximum allowed position size)
  exposure_caps: {
    base_cap_percent: 25,               // Base max position = 25% of portfolio
    high_impact_cap_percent: 18,        // High impact positions capped at 18%
    stressed_regime_cap_percent: 15,    // STRESSED regime caps all positions at 15%
    locked_regime_cap_percent: 0,       // LOCKED regime = no new positions
  }
} as const;

// ═══════════════════════════════════════════════════════════════════════════
// IMPACT-AWARE CONSTRAINT FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

import type { ImpactScaledValue, RegimeState } from '../../shared/types/exposure';
import { REGIME_ATTENUATION_MAP } from '../../shared/types/exposure';

export interface ImpactAwareConstraintInput {
  position: {
    exposureId: string;
    exposureName: string;
    baseValueUsd: number;        // From oracle (READ-ONLY)
    effectiveImpact: number;     // From impact scaling
    confidence: number;          // Oracle confidence [0,1]
  };
  portfolioTotalValue: number;   // READ-ONLY
  currentRegime: RegimeState;
}

export interface ImpactAwareConcentrationLimit {
  adjustedCap: number;           // Modified concentration cap (%)
  capReductionReason: string[];  // Why cap was reduced
  isHighImpact: boolean;
}

export function computeImpactAwareConcentrationLimit(
  input: ImpactAwareConstraintInput
): ImpactAwareConcentrationLimit {
  if (!IMPACT_SCALING_CONSTRAINTS.enabled) {
    return {
      adjustedCap: CONCENTRATION_LIMITS.SINGLE_EXPOSURE_CAP,
      capReductionReason: [],
      isHighImpact: false
    };
  }

  let adjustedCap: number = CONCENTRATION_LIMITS.SINGLE_EXPOSURE_CAP;
  const reasons: string[] = [];

  const impactRatio = input.portfolioTotalValue > 0
    ? input.position.effectiveImpact / input.portfolioTotalValue
    : 0;

  const isHighImpact = impactRatio > IMPACT_SCALING_CONSTRAINTS.concentration.high_impact_threshold;

  // High impact positions get tighter caps
  if (isHighImpact) {
    adjustedCap -= IMPACT_SCALING_CONSTRAINTS.concentration.high_impact_cap_reduction;
    reasons.push(`High impact (${(impactRatio * 100).toFixed(1)}%)`);
  }

  // Low confidence positions get tighter caps
  if (input.position.confidence < 0.5) {
    adjustedCap -= IMPACT_SCALING_CONSTRAINTS.concentration.low_confidence_cap_reduction;
    reasons.push(`Low confidence (${(input.position.confidence * 100).toFixed(0)}%)`);
  }

  // Regime-based cap reduction
  if (input.currentRegime === 'STRESSED') {
    adjustedCap = Math.min(adjustedCap, IMPACT_SCALING_CONSTRAINTS.exposure_caps.stressed_regime_cap_percent);
    reasons.push('STRESSED regime');
  } else if (input.currentRegime === 'LOCKED') {
    adjustedCap = IMPACT_SCALING_CONSTRAINTS.exposure_caps.locked_regime_cap_percent;
    reasons.push('LOCKED regime - no new positions');
  }

  return {
    adjustedCap: Math.max(0, adjustedCap),
    capReductionReason: reasons,
    isHighImpact
  };
}

export interface ImpactAwareLiquidationPriority {
  basePriority: number;          // Original priority score
  adjustedPriority: number;      // Impact-adjusted priority
  priorityBoost: number;         // How much priority was boosted
  severityIncrease: number;      // Additional severity score (triggers earlier/more aggressive liquidation, NO price modification)
  reason: string[];
}

export function computeImpactAwareLiquidationPriority(
  input: ImpactAwareConstraintInput,
  basePriority: number
): ImpactAwareLiquidationPriority {
  if (!IMPACT_SCALING_CONSTRAINTS.enabled) {
    return {
      basePriority,
      adjustedPriority: basePriority,
      priorityBoost: 0,
      severityIncrease: 0,
      reason: []
    };
  }

  let adjustedPriority = basePriority;
  let severityIncrease = 0;
  const reasons: string[] = [];

  const impactRatio = input.portfolioTotalValue > 0
    ? input.position.effectiveImpact / input.portfolioTotalValue
    : 0;

  // High impact positions are liquidated first
  if (impactRatio > IMPACT_SCALING_CONSTRAINTS.concentration.high_impact_threshold) {
    adjustedPriority += IMPACT_SCALING_CONSTRAINTS.liquidation.high_impact_priority_boost;
    reasons.push('High impact → priority boost');
  }

  // Low confidence → increased severity (earlier/more aggressive liquidation, NO price modification)
  if (input.position.confidence < 0.5) {
    severityIncrease = IMPACT_SCALING_CONSTRAINTS.liquidation.low_confidence_severity_increase;
    reasons.push('Low confidence → increased liquidation severity (no price modification)');
  }

  return {
    basePriority,
    adjustedPriority,
    priorityBoost: adjustedPriority - basePriority,
    severityIncrease,
    reason: reasons
  };
}

export interface ImpactAwareStressTrigger {
  triggered: boolean;
  thresholdUsed: number;
  reason: string[];
  severity: 'NONE' | 'WATCH' | 'WARNING' | 'CRITICAL';
}

export function computeImpactAwareStressTrigger(
  input: ImpactAwareConstraintInput
): ImpactAwareStressTrigger {
  if (!IMPACT_SCALING_CONSTRAINTS.enabled) {
    return { triggered: false, thresholdUsed: 0, reason: [], severity: 'NONE' };
  }

  const impactRatio = input.portfolioTotalValue > 0
    ? input.position.effectiveImpact / input.portfolioTotalValue
    : 0;

  const reasons: string[] = [];
  let severity: 'NONE' | 'WATCH' | 'WARNING' | 'CRITICAL' = 'NONE';
  let triggered = false;

  // LOCKED regime = immediate critical stress
  if (input.currentRegime === 'LOCKED' && IMPACT_SCALING_CONSTRAINTS.stress.locked_regime_immediate_stress) {
    triggered = true;
    severity = 'CRITICAL';
    reasons.push('LOCKED regime → immediate stress');
  }
  // High impact positions trigger monitoring
  else if (impactRatio > IMPACT_SCALING_CONSTRAINTS.stress.high_impact_stress_threshold) {
    triggered = true;
    severity = 'WATCH';
    reasons.push(`High impact (${(impactRatio * 100).toFixed(1)}%)`);

    // STRESSED/THIN regimes escalate severity
    if (input.currentRegime === 'STRESSED') {
      severity = 'WARNING';
      reasons.push('STRESSED regime → escalated');
    } else if (input.currentRegime === 'THIN') {
      severity = 'WATCH';
      reasons.push('THIN regime');
    }
  }

  return {
    triggered,
    thresholdUsed: IMPACT_SCALING_CONSTRAINTS.stress.high_impact_stress_threshold,
    reason: reasons,
    severity
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

export type ConcentrationState = 
  | 'NORMAL'
  | 'WARNING'
  | 'OVERCONCENTRATED';

export type CLSZone = 
  | 'SAFE'
  | 'WARNING'
  | 'CRITICAL';

export type LiquidationTrigger = 
  | 'OVERCONCENTRATION'
  | 'CLS_CRITICAL'
  | 'VOLATILITY_CEILING_BREACH'
  | 'CASH_BUFFER_INSUFFICIENT'
  | 'UNRESOLVED_SHOCK_SCAR'
  | 'EXCESS_POSITIONS';

export interface PortfolioPosition {
  exposureId: string;
  exposureName: string;
  weight: number;
  creatorId: string | null;
  creatorName: string | null;
  universeId: string;
  volatility: number;
  volatilityCeiling: number | null;
  hasScar: boolean;
  hasUnresolvedShock: boolean;
  correlations: Map<string, number>;
}

export interface Portfolio {
  playerId: string;
  positions: PortfolioPosition[];
  cashBuffer: number;
  totalValue: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// CONCENTRATION ANALYSIS
// ═══════════════════════════════════════════════════════════════════════════

export interface ConcentrationViolation {
  type: 'SINGLE' | 'CREATOR' | 'UNIVERSE';
  id: string;
  name: string;
  weight: number;
  cap: number;
  excess: number;
  penalty: number;
}

export interface ConcentrationAnalysis {
  violations: ConcentrationViolation[];
  singleExposureState: Map<string, ConcentrationState>;
  creatorExposures: Map<string, number>;
  universeExposures: Map<string, number>;
  totalReturnPenalty: number;
  overconcentratedCount: number;
}

export function analyzeConcentration(portfolio: Portfolio): ConcentrationAnalysis {
  const violations: ConcentrationViolation[] = [];
  const singleExposureState = new Map<string, ConcentrationState>();
  const creatorExposures = new Map<string, number>();
  const universeExposures = new Map<string, number>();
  let totalReturnPenalty = 0;
  let overconcentratedCount = 0;
  
  for (const position of portfolio.positions) {
    let state: ConcentrationState = 'NORMAL';
    
    if (position.weight > CONCENTRATION_LIMITS.SINGLE_EXPOSURE_CAP) {
      state = 'OVERCONCENTRATED';
      overconcentratedCount++;
      
      const excess = position.weight - CONCENTRATION_LIMITS.SINGLE_EXPOSURE_CAP;
      violations.push({
        type: 'SINGLE',
        id: position.exposureId,
        name: position.exposureName,
        weight: position.weight,
        cap: CONCENTRATION_LIMITS.SINGLE_EXPOSURE_CAP,
        excess,
        penalty: CONCENTRATION_LIMITS.OVERCONCENTRATED_VOLATILITY_PENALTY
      });
    } else if (position.weight > CONCENTRATION_LIMITS.SINGLE_EXPOSURE_WARNING) {
      state = 'WARNING';
    }
    
    singleExposureState.set(position.exposureId, state);
    
    if (position.creatorId) {
      const current = creatorExposures.get(position.creatorId) || 0;
      creatorExposures.set(position.creatorId, current + position.weight);
    }
    
    const current = universeExposures.get(position.universeId) || 0;
    universeExposures.set(position.universeId, current + position.weight);
  }
  
  for (const [creatorId, weight] of creatorExposures) {
    if (weight > CONCENTRATION_LIMITS.CREATOR_CAP) {
      const excess = weight - CONCENTRATION_LIMITS.CREATOR_CAP;
      const penaltyUnits = Math.floor(excess / 5);
      const penalty = penaltyUnits * CONCENTRATION_LIMITS.OVER_CAP_RETURN_PENALTY_PER_5PCT;
      
      const creatorName = portfolio.positions.find(p => p.creatorId === creatorId)?.creatorName || creatorId;
      
      violations.push({
        type: 'CREATOR',
        id: creatorId,
        name: creatorName,
        weight,
        cap: CONCENTRATION_LIMITS.CREATOR_CAP,
        excess,
        penalty
      });
      
      totalReturnPenalty += penalty;
    }
  }
  
  for (const [universeId, weight] of universeExposures) {
    if (weight > CONCENTRATION_LIMITS.UNIVERSE_CAP) {
      const excess = weight - CONCENTRATION_LIMITS.UNIVERSE_CAP;
      const penaltyUnits = Math.floor(excess / 5);
      const penalty = penaltyUnits * CONCENTRATION_LIMITS.OVER_CAP_RETURN_PENALTY_PER_5PCT;
      
      violations.push({
        type: 'UNIVERSE',
        id: universeId,
        name: universeId,
        weight,
        cap: CONCENTRATION_LIMITS.UNIVERSE_CAP,
        excess,
        penalty
      });
      
      totalReturnPenalty += penalty;
    }
  }
  
  return {
    violations,
    singleExposureState,
    creatorExposures,
    universeExposures,
    totalReturnPenalty,
    overconcentratedCount
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// IMPACT-AWARE CONCENTRATION ANALYSIS
// ═══════════════════════════════════════════════════════════════════════════
// 
// INVARIANT: "Impact scalers modify thresholds, not prices."
// 
// This function uses impact-aware concentration limits instead of static caps.
// It adjusts the CAP threshold, not the position value.
// ═══════════════════════════════════════════════════════════════════════════

export interface ImpactAwarePortfolioPosition extends PortfolioPosition {
  effectiveImpact: number;      // From impact scaling layer
  confidence: number;           // Oracle confidence [0,1]
}

export interface ImpactAwarePortfolio {
  playerId: string;
  positions: ImpactAwarePortfolioPosition[];
  cashBuffer: number;
  totalValue: number;           // READ-ONLY, never modified
  currentRegime: RegimeState;
}

export interface ImpactAwareConcentrationAnalysis extends ConcentrationAnalysis {
  impactAdjustedCaps: Map<string, ImpactAwareConcentrationLimit>;
}

export function analyzeConcentrationWithImpactScaling(
  portfolio: ImpactAwarePortfolio
): ImpactAwareConcentrationAnalysis {
  const violations: ConcentrationViolation[] = [];
  const singleExposureState = new Map<string, ConcentrationState>();
  const creatorExposures = new Map<string, number>();
  const universeExposures = new Map<string, number>();
  const impactAdjustedCaps = new Map<string, ImpactAwareConcentrationLimit>();
  let totalReturnPenalty = 0;
  let overconcentratedCount = 0;
  
  for (const position of portfolio.positions) {
    let state: ConcentrationState = 'NORMAL';
    
    // Compute impact-aware cap for this position
    const capResult = computeImpactAwareConcentrationLimit({
      position: {
        exposureId: position.exposureId,
        exposureName: position.exposureName,
        baseValueUsd: position.weight * portfolio.totalValue / 100, // Convert weight% to USD
        effectiveImpact: position.effectiveImpact,
        confidence: position.confidence
      },
      portfolioTotalValue: portfolio.totalValue,
      currentRegime: portfolio.currentRegime
    });
    
    impactAdjustedCaps.set(position.exposureId, capResult);
    
    // Use the ADJUSTED cap for violation detection
    const effectiveCap = capResult.adjustedCap;
    const warningThreshold = effectiveCap - 4; // 4% below cap is warning zone
    
    if (position.weight > effectiveCap) {
      state = 'OVERCONCENTRATED';
      overconcentratedCount++;
      
      const excess = position.weight - effectiveCap;
      violations.push({
        type: 'SINGLE',
        id: position.exposureId,
        name: position.exposureName,
        weight: position.weight,
        cap: effectiveCap, // ADJUSTED cap, not static
        excess,
        penalty: CONCENTRATION_LIMITS.OVERCONCENTRATED_VOLATILITY_PENALTY
      });
    } else if (position.weight > warningThreshold) {
      state = 'WARNING';
    }
    
    singleExposureState.set(position.exposureId, state);
    
    if (position.creatorId) {
      const current = creatorExposures.get(position.creatorId) || 0;
      creatorExposures.set(position.creatorId, current + position.weight);
    }
    
    const current = universeExposures.get(position.universeId) || 0;
    universeExposures.set(position.universeId, current + position.weight);
  }
  
  // Creator/Universe caps remain static (could be extended later)
  for (const [creatorId, weight] of creatorExposures) {
    if (weight > CONCENTRATION_LIMITS.CREATOR_CAP) {
      const excess = weight - CONCENTRATION_LIMITS.CREATOR_CAP;
      const penaltyUnits = Math.floor(excess / 5);
      const penalty = penaltyUnits * CONCENTRATION_LIMITS.OVER_CAP_RETURN_PENALTY_PER_5PCT;
      
      const creatorName = portfolio.positions.find(p => p.creatorId === creatorId)?.creatorName || creatorId;
      
      violations.push({
        type: 'CREATOR',
        id: creatorId,
        name: creatorName,
        weight,
        cap: CONCENTRATION_LIMITS.CREATOR_CAP,
        excess,
        penalty
      });
      
      totalReturnPenalty += penalty;
    }
  }
  
  for (const [universeId, weight] of universeExposures) {
    if (weight > CONCENTRATION_LIMITS.UNIVERSE_CAP) {
      const excess = weight - CONCENTRATION_LIMITS.UNIVERSE_CAP;
      const penaltyUnits = Math.floor(excess / 5);
      const penalty = penaltyUnits * CONCENTRATION_LIMITS.OVER_CAP_RETURN_PENALTY_PER_5PCT;
      
      violations.push({
        type: 'UNIVERSE',
        id: universeId,
        name: universeId,
        weight,
        cap: CONCENTRATION_LIMITS.UNIVERSE_CAP,
        excess,
        penalty
      });
      
      totalReturnPenalty += penalty;
    }
  }
  
  return {
    violations,
    singleExposureState,
    creatorExposures,
    universeExposures,
    totalReturnPenalty,
    overconcentratedCount,
    impactAdjustedCaps
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// CORRELATION LOAD SCORE
// ═══════════════════════════════════════════════════════════════════════════

export interface CLSAnalysis {
  score: number;
  zone: CLSZone;
  volatilityFloorIncrease: number;
  liquidationEligible: boolean;
  topCorrelationPairs: Array<{
    left: string;
    right: string;
    correlation: number;
    contribution: number;
  }>;
}

export function calculateCLS(portfolio: Portfolio): CLSAnalysis {
  let score = 0;
  const pairContributions: Array<{
    left: string;
    right: string;
    correlation: number;
    contribution: number;
  }> = [];
  
  const positions = portfolio.positions;
  
  for (let i = 0; i < positions.length; i++) {
    for (let j = i + 1; j < positions.length; j++) {
      const left = positions[i];
      const right = positions[j];
      
      const correlation = left.correlations.get(right.exposureId) || 0;
      
      if (correlation > 0) {
        const contribution = correlation * (left.weight / 100) * (right.weight / 100);
        score += contribution;
        
        pairContributions.push({
          left: left.exposureName,
          right: right.exposureName,
          correlation,
          contribution
        });
      }
    }
  }
  
  pairContributions.sort((a, b) => b.contribution - a.contribution);
  
  let zone: CLSZone = 'SAFE';
  let volatilityFloorIncrease = 0;
  let liquidationEligible = false;
  
  if (score > CORRELATION_LIMITS.CLS_CRITICAL) {
    zone = 'CRITICAL';
    volatilityFloorIncrease = CORRELATION_LIMITS.CLS_OVER_VOLATILITY_FLOOR;
    liquidationEligible = CORRELATION_LIMITS.CLS_CRITICAL_ENABLES_LIQUIDATION;
  } else if (score > CORRELATION_LIMITS.CLS_SAFE_ZONE) {
    zone = 'WARNING';
    volatilityFloorIncrease = CORRELATION_LIMITS.CLS_OVER_VOLATILITY_FLOOR;
  }
  
  return {
    score,
    zone,
    volatilityFloorIncrease,
    liquidationEligible,
    topCorrelationPairs: pairContributions.slice(0, 5)
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// CAPITAL DRAG
// ═══════════════════════════════════════════════════════════════════════════

export interface CapitalDragAnalysis {
  positionCount: number;
  freeTier: number;
  tier1Positions: number;
  tier1Drag: number;
  tier2Positions: number;
  tier2Drag: number;
  totalDrag: number;
  liquidationPressure: boolean;
}

export function calculateCapitalDrag(portfolio: Portfolio): CapitalDragAnalysis {
  const count = portfolio.positions.length;
  
  const freeTier = Math.min(count, CAPITAL_DRAG.FREE_POSITIONS);
  
  const tier1Start = CAPITAL_DRAG.FREE_POSITIONS;
  const tier1End = CAPITAL_DRAG.TIER_1_POSITIONS;
  const tier1Positions = Math.max(0, Math.min(count, tier1End) - tier1Start);
  const tier1Drag = tier1Positions * CAPITAL_DRAG.TIER_1_DRAG;
  
  const tier2Start = CAPITAL_DRAG.TIER_1_POSITIONS;
  const tier2End = CAPITAL_DRAG.TIER_2_POSITIONS;
  const tier2Positions = Math.max(0, Math.min(count, tier2End) - tier2Start);
  const tier2Drag = tier2Positions * CAPITAL_DRAG.TIER_2_DRAG;
  
  const totalDrag = tier1Drag + tier2Drag;
  const liquidationPressure = count >= CAPITAL_DRAG.MAX_POSITIONS_BEFORE_LIQUIDATION;
  
  return {
    positionCount: count,
    freeTier,
    tier1Positions,
    tier1Drag,
    tier2Positions,
    tier2Drag,
    totalDrag,
    liquidationPressure
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// MAINTENANCE COST
// ═══════════════════════════════════════════════════════════════════════════

export interface MaintenanceAnalysis {
  positionCount: number;
  costPerTick: number;
  ticksRemaining: number;
  bufferSufficient: boolean;
  liquidationWarning: boolean;
}

export function calculateMaintenance(portfolio: Portfolio): MaintenanceAnalysis {
  const count = portfolio.positions.length;
  const costPerTick = MAINTENANCE_COST.COST_PER_POSITION * count;
  const ticksRemaining = costPerTick > 0 ? portfolio.cashBuffer / costPerTick : Infinity;
  const bufferSufficient = ticksRemaining >= MAINTENANCE_COST.MIN_CASH_BUFFER_TICKS;
  
  return {
    positionCount: count,
    costPerTick,
    ticksRemaining,
    bufferSufficient,
    liquidationWarning: !bufferSufficient
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// FORCED LIQUIDATION ANALYSIS
// ═══════════════════════════════════════════════════════════════════════════

export interface LiquidationCandidate {
  exposureId: string;
  exposureName: string;
  triggers: LiquidationTrigger[];
  triggerCount: number;
  eligible: boolean;
  estimatedDiscount: number;
  priority: number;
}

export interface LiquidationAnalysis {
  candidates: LiquidationCandidate[];
  eligibleCount: number;
  highestPriority: LiquidationCandidate | null;
  portfolioAtRisk: boolean;
}

export function analyzeLiquidation(
  portfolio: Portfolio,
  concentration: ConcentrationAnalysis,
  cls: CLSAnalysis,
  maintenance: MaintenanceAnalysis,
  drag: CapitalDragAnalysis
): LiquidationAnalysis {
  const candidates: LiquidationCandidate[] = [];
  
  for (const position of portfolio.positions) {
    const triggers: LiquidationTrigger[] = [];
    
    const state = concentration.singleExposureState.get(position.exposureId);
    if (state === 'OVERCONCENTRATED') {
      triggers.push('OVERCONCENTRATION');
    }
    
    if (cls.zone === 'CRITICAL') {
      triggers.push('CLS_CRITICAL');
    }
    
    if (position.volatilityCeiling !== null && position.volatility > position.volatilityCeiling) {
      triggers.push('VOLATILITY_CEILING_BREACH');
    }
    
    if (!maintenance.bufferSufficient) {
      triggers.push('CASH_BUFFER_INSUFFICIENT');
    }
    
    if (position.hasUnresolvedShock) {
      triggers.push('UNRESOLVED_SHOCK_SCAR');
    }
    
    if (drag.liquidationPressure) {
      triggers.push('EXCESS_POSITIONS');
    }
    
    const eligible = triggers.length >= LIQUIDATION_RULES.TRIGGERS_REQUIRED;
    
    const stressLevel = triggers.length / 5;
    const discount = LIQUIDATION_RULES.MIN_DISCOUNT + 
      (LIQUIDATION_RULES.MAX_DISCOUNT - LIQUIDATION_RULES.MIN_DISCOUNT) * stressLevel;
    
    const priority = position.weight * triggers.length;
    
    candidates.push({
      exposureId: position.exposureId,
      exposureName: position.exposureName,
      triggers,
      triggerCount: triggers.length,
      eligible,
      estimatedDiscount: Math.min(discount, LIQUIDATION_RULES.MAX_DISCOUNT),
      priority
    });
  }
  
  candidates.sort((a, b) => b.priority - a.priority);
  
  const eligibleCandidates = candidates.filter(c => c.eligible);
  
  return {
    candidates,
    eligibleCount: eligibleCandidates.length,
    highestPriority: eligibleCandidates[0] || null,
    portfolioAtRisk: eligibleCandidates.length > 0
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// EXECUTE FORCED LIQUIDATION
// ═══════════════════════════════════════════════════════════════════════════

export interface LiquidationResult {
  executed: boolean;
  exposureId: string;
  exposureName: string;
  preValue: number;
  discount: number;
  proceeds: number;
  scarPropagated: boolean;
  affectedExposures: string[];
  reason: string;
  executedAtTick: number;
}

/**
 * Execute forced liquidation at a specific tick.
 * 
 * INVARIANT: This function enforces constraints. It does NOT price assets.
 * - `tradingPrice` must be externally resolved from the trading price domain
 * - `scarSeed` provides deterministic scar propagation (must come from tick-seeded RNG)
 * - No local price computation or estimation
 * 
 * @param portfolio - Portfolio state (read-only for positions)
 * @param candidate - Liquidation candidate from analyzeLiquidation
 * @param currentTick - The tick at which liquidation executes
 * @param tradingPrice - Server-resolved trading price for the position
 * @param scarSeed - Deterministic seed (0-1) for scar propagation decision
 */
export function executeForcedLiquidation(
  portfolio: Portfolio,
  candidate: LiquidationCandidate,
  currentTick: number,
  tradingPrice: number,
  scarSeed: number
): LiquidationResult {
  const position = portfolio.positions.find(p => p.exposureId === candidate.exposureId);
  
  if (!position) {
    return {
      executed: false,
      exposureId: candidate.exposureId,
      exposureName: candidate.exposureName,
      preValue: 0,
      discount: 0,
      proceeds: 0,
      scarPropagated: false,
      affectedExposures: [],
      reason: 'Position not found',
      executedAtTick: currentTick
    };
  }
  
  const preValue = tradingPrice;
  const discount = candidate.estimatedDiscount;
  const proceeds = preValue * (1 - discount / 100);
  
  const scarPropagated = scarSeed < LIQUIDATION_RULES.SCAR_PROPAGATION_CHANCE;
  const affectedExposures: string[] = [];
  
  if (scarPropagated) {
    for (const [otherId, correlation] of position.correlations) {
      if (correlation > 0.3) {
        affectedExposures.push(otherId);
      }
    }
  }
  
  portfolio.positions = portfolio.positions.filter(p => p.exposureId !== candidate.exposureId);
  portfolio.cashBuffer += proceeds;
  
  const triggerNames = candidate.triggers.join(', ');
  
  return {
    executed: true,
    exposureId: candidate.exposureId,
    exposureName: candidate.exposureName,
    preValue,
    discount,
    proceeds,
    scarPropagated,
    affectedExposures,
    reason: `Forced liquidation: ${triggerNames}`,
    executedAtTick: currentTick
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// FULL PORTFOLIO ANALYSIS
// ═══════════════════════════════════════════════════════════════════════════

export interface Phase14Analysis {
  concentration: ConcentrationAnalysis;
  correlationLoad: CLSAnalysis;
  capitalDrag: CapitalDragAnalysis;
  maintenance: MaintenanceAnalysis;
  liquidation: LiquidationAnalysis;
  
  totalReturnDrag: number;
  portfolioHealth: 'HEALTHY' | 'WARNING' | 'CRITICAL';
  immediateAction: string | null;
}

export function analyzePortfolio(portfolio: Portfolio): Phase14Analysis {
  const concentration = analyzeConcentration(portfolio);
  const correlationLoad = calculateCLS(portfolio);
  const capitalDrag = calculateCapitalDrag(portfolio);
  const maintenance = calculateMaintenance(portfolio);
  const liquidation = analyzeLiquidation(
    portfolio,
    concentration,
    correlationLoad,
    maintenance,
    capitalDrag
  );
  
  const totalReturnDrag = 
    concentration.totalReturnPenalty +
    capitalDrag.totalDrag;
  
  let portfolioHealth: 'HEALTHY' | 'WARNING' | 'CRITICAL' = 'HEALTHY';
  let immediateAction: string | null = null;
  
  if (liquidation.portfolioAtRisk) {
    portfolioHealth = 'CRITICAL';
    immediateAction = `Reduce ${liquidation.highestPriority?.exposureName} immediately`;
  } else if (
    concentration.violations.length > 0 ||
    correlationLoad.zone !== 'SAFE' ||
    !maintenance.bufferSufficient
  ) {
    portfolioHealth = 'WARNING';
    
    if (concentration.overconcentratedCount > 0) {
      immediateAction = 'Reduce overconcentrated positions';
    } else if (correlationLoad.zone !== 'SAFE') {
      immediateAction = 'Diversify correlated holdings';
    } else if (!maintenance.bufferSufficient) {
      immediateAction = 'Increase cash buffer';
    }
  }
  
  return {
    concentration,
    correlationLoad,
    capitalDrag,
    maintenance,
    liquidation,
    totalReturnDrag,
    portfolioHealth,
    immediateAction
  };
}
