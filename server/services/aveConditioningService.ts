/**
 * PANEL PROFITS — AVE CONDITIONING SERVICE
 * Anchor Valuation Engine (Internal Governance)
 * 
 * Conditions TAW through caps, penalties, and dampening.
 * AVE never amplifies value - it only constrains.
 */

import {
  StockType,
  SlabLabel,
  Era,
  getGradeMultiplier,
  getLabelModifier,
  getLiquidityPenalty,
  SHARES_PER_ISSUE,
  GRADE_REFERENCE,
  PRICING_PIPELINE_STAGES,
  PricingPipelineStage
} from './stockPricingConstants';

// ============================================================================
// TYPES
// ============================================================================

export interface PublisherCaps {
  publisherId: string;
  publisherName: string;
  tier: 'major' | 'upper_indie' | 'mid' | 'micro';
  capMultiplier: number; // Major=10, Upper Indie=6, Mid=4, Micro=3
  maxAssetValue?: number; // Optional hard cap
}

export interface AVEInput {
  taw: number;                    // External observed price (already normalized to 9.8 if graded)
  stockType: StockType;
  era: Era;
  publisherCaps?: PublisherCaps;
  franchiseCap?: number;          // Optional franchise-level cap
  globalCap?: number;             // Optional global cap
  
  grade?: number;                 // Required for preferred stock
  label?: SlabLabel;              // Required for preferred stock
  
  censusCount?: number;           // For liquidity assessment
  floatEstimate?: number;         // Tradable units estimate
}

export interface AVEPipelineStep {
  stage: PricingPipelineStage;
  inputValue: number;
  outputValue: number;
  factorApplied?: number;
  note?: string;
}

export interface AVEResult {
  wav: number;                    // Final conditioned valuation
  sharePrice: number;             // WAV / 100
  pipeline: AVEPipelineStep[];    // Full audit trail
  capsApplied: string[];          // Which caps triggered
  warnings: string[];
  compliancePassed: boolean;
}

// ============================================================================
// DEFAULT CAPS BY PUBLISHER TIER
// ============================================================================

export const PUBLISHER_TIER_CAPS: Record<string, number> = {
  major: 10,        // Marvel, DC
  upper_indie: 6,   // Image, Dark Horse
  mid: 4,           // Boom, IDW
  micro: 3          // Small press
};

// ============================================================================
// AVE CONDITIONING PIPELINE
// ============================================================================

export function conditionThroughAVE(input: AVEInput): AVEResult {
  const pipeline: AVEPipelineStep[] = [];
  const capsApplied: string[] = [];
  const warnings: string[] = [];
  
  let currentValue = input.taw;
  
  pipeline.push({
    stage: 'TAW_INPUT',
    inputValue: currentValue,
    outputValue: currentValue,
    note: `External TAW for ${input.stockType} stock`
  });
  
  if (input.stockType === 'preferred') {
    if (input.grade === undefined) {
      warnings.push('Preferred stock requires grade - using 9.8 default');
    }
    
    const grade = input.grade ?? GRADE_REFERENCE;
    
    pipeline.push({
      stage: 'NORMALIZE_TO_98',
      inputValue: currentValue,
      outputValue: currentValue,
      note: `TAW already normalized to 9.8 reference (grade ${grade})`
    });
    
    const gradeMultiplier = getGradeMultiplier(grade);
    const afterGrade = currentValue * gradeMultiplier;
    
    pipeline.push({
      stage: 'GRADE_MULTIPLIER',
      inputValue: currentValue,
      outputValue: afterGrade,
      factorApplied: gradeMultiplier,
      note: `Grade ${grade} multiplier`
    });
    
    currentValue = afterGrade;
    
    const label = input.label ?? 'blue';
    const labelModifier = getLabelModifier(label);
    const afterLabel = currentValue * labelModifier;
    
    pipeline.push({
      stage: 'LABEL_MODIFIER',
      inputValue: currentValue,
      outputValue: afterLabel,
      factorApplied: labelModifier,
      note: `${label} label modifier`
    });
    
    currentValue = afterLabel;
    
    const liquidityPenalty = getLiquidityPenalty(grade);
    const afterLiquidity = currentValue * liquidityPenalty;
    
    pipeline.push({
      stage: 'LIQUIDITY_PENALTY',
      inputValue: currentValue,
      outputValue: afterLiquidity,
      factorApplied: liquidityPenalty,
      note: grade > GRADE_REFERENCE 
        ? `High-grade liquidity penalty (grade ${grade})` 
        : 'No liquidity penalty (grade ≤ 9.8)'
    });
    
    currentValue = afterLiquidity;
  } else {
    pipeline.push({
      stage: 'NORMALIZE_TO_98',
      inputValue: currentValue,
      outputValue: currentValue,
      note: 'Not applicable for raw stock'
    });
    
    pipeline.push({
      stage: 'GRADE_MULTIPLIER',
      inputValue: currentValue,
      outputValue: currentValue,
      note: 'Raw stocks never use grade multipliers'
    });
    
    pipeline.push({
      stage: 'LABEL_MODIFIER',
      inputValue: currentValue,
      outputValue: currentValue,
      note: 'Labels apply to preferred stock only'
    });
    
    pipeline.push({
      stage: 'LIQUIDITY_PENALTY',
      inputValue: currentValue,
      outputValue: currentValue,
      note: 'Liquidity penalty for high grades only'
    });
  }
  
  const beforeCaps = currentValue;
  let cappedValue = currentValue;
  
  if (input.publisherCaps?.maxAssetValue) {
    if (cappedValue > input.publisherCaps.maxAssetValue) {
      cappedValue = input.publisherCaps.maxAssetValue;
      capsApplied.push(`Publisher cap (${input.publisherCaps.publisherName}): $${input.publisherCaps.maxAssetValue}`);
    }
  }
  
  if (input.franchiseCap && cappedValue > input.franchiseCap) {
    cappedValue = input.franchiseCap;
    capsApplied.push(`Franchise cap: $${input.franchiseCap}`);
  }
  
  if (input.globalCap && cappedValue > input.globalCap) {
    cappedValue = input.globalCap;
    capsApplied.push(`Global cap: $${input.globalCap}`);
  }
  
  pipeline.push({
    stage: 'AVE_CAPS',
    inputValue: beforeCaps,
    outputValue: cappedValue,
    note: capsApplied.length > 0 
      ? `Caps applied: ${capsApplied.join(', ')}` 
      : 'No caps triggered'
  });
  
  currentValue = cappedValue;
  
  const wav = currentValue;
  
  pipeline.push({
    stage: 'WAV_OUTPUT',
    inputValue: currentValue,
    outputValue: wav,
    note: 'Whole Asset Valuation (internal only, never displayed)'
  });
  
  const sharePrice = wav / SHARES_PER_ISSUE;
  
  pipeline.push({
    stage: 'SHARE_DIVISION',
    inputValue: wav,
    outputValue: sharePrice,
    factorApplied: SHARES_PER_ISSUE,
    note: `Divided by ${SHARES_PER_ISSUE} shares`
  });
  
  pipeline.push({
    stage: 'FINAL_PRICE',
    inputValue: sharePrice,
    outputValue: sharePrice,
    note: 'Final stock price per share'
  });
  
  return {
    wav,
    sharePrice,
    pipeline,
    capsApplied,
    warnings,
    compliancePassed: true // Compliance check happens separately
  };
}

// ============================================================================
// DAMPENING FOR THIN MARKETS / OUTLIERS
// ============================================================================

export interface DampeningInput {
  value: number;
  censusCount?: number;
  salesCount?: number;
  era: Era;
}

export function applyDampening(input: DampeningInput): { value: number; dampeningFactor: number; reason?: string } {
  let factor = 1.0;
  let reason: string | undefined;
  
  if (input.censusCount !== undefined && input.censusCount < 10) {
    factor *= 0.90;
    reason = 'Low census count';
  }
  
  if (input.salesCount !== undefined && input.salesCount < 3) {
    factor *= 0.85;
    reason = reason ? `${reason}; thin market` : 'Thin market';
  }
  
  return {
    value: input.value * factor,
    dampeningFactor: factor,
    reason
  };
}

// ============================================================================
// QUICK HELPERS
// ============================================================================

export function calculateWAV(taw: number, stockType: StockType, options?: Partial<AVEInput>): number {
  const result = conditionThroughAVE({
    taw,
    stockType,
    era: options?.era ?? 'modern_mainstream',
    ...options
  });
  return result.wav;
}

export function calculateSharePrice(taw: number, stockType: StockType, options?: Partial<AVEInput>): number {
  const result = conditionThroughAVE({
    taw,
    stockType,
    era: options?.era ?? 'modern_mainstream',
    ...options
  });
  return result.sharePrice;
}
