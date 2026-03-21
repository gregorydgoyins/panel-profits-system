/**
 * PANEL PROFITS — STOCK PRICE CALCULATOR
 * Full Pipeline: TAW → AVE → WAV → ÷100 → Final Price
 * 
 * Implements complete pricing for Common, Variant, and Preferred stocks.
 */

import {
  StockType,
  SlabLabel,
  Era,
  SHARES_PER_ISSUE,
  determineEra,
  calculateVariantFactor,
  getGradeMultiplier,
  getLabelModifier,
  getLiquidityPenalty,
  GRADE_REFERENCE
} from './stockPricingConstants';

import {
  calculateTAW,
  deriveRawTAW,
  normalizeTo98,
  TAWResult,
  PriceDataPoint
} from './tawIngestionService';

import {
  conditionThroughAVE,
  AVEResult,
  PublisherCaps
} from './aveConditioningService';

import {
  validateCompliance,
  ComplianceResult
} from './pricingComplianceValidator';

// ============================================================================
// TYPES
// ============================================================================

export interface StockPricingInput {
  issueId: string;
  issueName?: string;
  publisher: string;
  year: number;
  stockType: StockType;
  
  grade?: number;
  label?: SlabLabel;
  
  variantType?: string;
  printRatio?: number;
  
  taw98?: number;
  observedRawTAW?: number;
  pricePoints?: PriceDataPoint[];
  
  publisherCaps?: PublisherCaps;
  franchiseCap?: number;
  globalCap?: number;
  
  isKeyIssue?: boolean;
  censusCount?: number;
}

export interface StockPricingResult {
  issueId: string;
  stockType: StockType;
  era: Era;
  
  taw: number;
  wav: number;
  sharePrice: number;
  sharesTotal: number;
  marketCap: number;
  
  tawResult?: TAWResult;
  aveResult: AVEResult;
  compliance: ComplianceResult;
  
  breakdown: {
    baseTAW: number;
    gradeMultiplier?: number;
    labelModifier?: number;
    liquidityPenalty?: number;
    variantFactor?: number;
    capsApplied: string[];
  };
}

// ============================================================================
// MAIN CALCULATOR
// ============================================================================

export function calculateStockPrice(input: StockPricingInput): StockPricingResult {
  const era = determineEra(input.year, input.publisher);
  
  let taw: number;
  let tawResult: TAWResult | undefined;
  let baseTAW: number;
  let usedCommonTawForVariant = false;
  
  switch (input.stockType) {
    case 'common':
      ({ taw, tawResult, baseTAW } = calculateCommonTAW(input, era));
      break;
    case 'variant': {
      const variantResult = calculateVariantTAW(input, era);
      taw = variantResult.taw;
      tawResult = variantResult.tawResult;
      baseTAW = variantResult.baseTAW;
      usedCommonTawForVariant = variantResult.usedCommonTaw;
      break;
    }
    case 'preferred':
      ({ taw, tawResult, baseTAW } = calculatePreferredTAW(input, era));
      break;
    default:
      throw new Error(`Unknown stock type: ${input.stockType}`);
  }
  
  const aveResult = conditionThroughAVE({
    taw,
    stockType: input.stockType,
    era,
    publisherCaps: input.publisherCaps,
    franchiseCap: input.franchiseCap,
    globalCap: input.globalCap,
    grade: input.grade,
    label: input.label,
    censusCount: input.censusCount
  });
  
  const breakdown = buildBreakdown(input, taw, aveResult);
  
  const compliance = validateCompliance({
    stockType: input.stockType,
    taw,
    wav: aveResult.wav,
    sharePrice: aveResult.sharePrice,
    sharesTotal: SHARES_PER_ISSUE,
    grade: input.grade,
    label: input.label,
    era,
    capsApplied: aveResult.capsApplied,
    gradeMultiplierApplied: breakdown.gradeMultiplier,
    labelModifierApplied: breakdown.labelModifier,
    liquidityPenaltyApplied: breakdown.liquidityPenalty,
    commonTawUsedForVariant: usedCommonTawForVariant,
    publisherCapValue: input.publisherCaps?.maxAssetValue,
    franchiseCapValue: input.franchiseCap,
    globalCapValue: input.globalCap
  });
  
  if (!compliance.passed) {
    throw new Error(`Compliance validation failed: ${compliance.violations.join('; ')}`);
  }
  
  return {
    issueId: input.issueId,
    stockType: input.stockType,
    era,
    taw,
    wav: aveResult.wav,
    sharePrice: aveResult.sharePrice,
    sharesTotal: SHARES_PER_ISSUE,
    marketCap: aveResult.wav,
    tawResult,
    aveResult,
    compliance,
    breakdown
  };
}

// ============================================================================
// COMMON STOCK TAW (RAW ISSUE EQUITY)
// ============================================================================

function calculateCommonTAW(input: StockPricingInput, era: Era): { taw: number; tawResult?: TAWResult; baseTAW: number } {
  if (input.observedRawTAW !== undefined && input.observedRawTAW > 0) {
    return {
      taw: input.observedRawTAW,
      baseTAW: input.observedRawTAW
    };
  }
  
  if (input.pricePoints && input.pricePoints.length > 0) {
    const tawResult = calculateTAW({
      issueId: input.issueId,
      edition: 'common',
      pricePoints: input.pricePoints
    });
    return {
      taw: tawResult.taw,
      tawResult,
      baseTAW: tawResult.taw
    };
  }
  
  if (input.taw98 !== undefined && input.taw98 > 0) {
    const derivation = deriveRawTAW(input.taw98, era, {
      isKeyIssue: input.isKeyIssue
    });
    return {
      taw: derivation.rawTAW,
      baseTAW: derivation.rawTAW
    };
  }
  
  throw new Error('Common stock requires observed raw TAW, price points, or TAW98 for derivation');
}

// ============================================================================
// VARIANT STOCK TAW (SPECIAL EDITION EQUITY)
// ============================================================================

function calculateVariantTAW(input: StockPricingInput, era: Era): { taw: number; tawResult?: TAWResult; baseTAW: number; usedCommonTaw: boolean } {
  let baseTAW: number;
  let tawResult: TAWResult | undefined;
  let usedCommonTaw = false;
  
  if (input.pricePoints && input.pricePoints.length > 0) {
    tawResult = calculateTAW({
      issueId: input.issueId,
      edition: 'variant',
      variantType: input.variantType,
      pricePoints: input.pricePoints
    });
    baseTAW = tawResult.taw;
  } else if (input.observedRawTAW !== undefined && input.observedRawTAW > 0) {
    baseTAW = input.observedRawTAW;
  } else {
    throw new Error('Variant stock requires observed TAW or price points - never derive from common');
  }
  
  return {
    taw: baseTAW,
    tawResult,
    baseTAW,
    usedCommonTaw
  };
}

// ============================================================================
// PREFERRED STOCK TAW (GRADED EQUITY)
// ============================================================================

function calculatePreferredTAW(input: StockPricingInput, era: Era): { taw: number; tawResult?: TAWResult; baseTAW: number } {
  if (input.grade === undefined) {
    throw new Error('Preferred stock requires grade');
  }
  
  let taw98: number;
  let tawResult: TAWResult | undefined;
  
  if (input.taw98 !== undefined && input.taw98 > 0) {
    taw98 = input.taw98;
  } else if (input.pricePoints && input.pricePoints.length > 0) {
    tawResult = calculateTAW({
      issueId: input.issueId,
      edition: 'graded',
      grade: input.grade,
      pricePoints: input.pricePoints
    });
    taw98 = normalizeTo98(tawResult.taw, input.grade);
  } else {
    throw new Error('Preferred stock requires TAW98 or price points');
  }
  
  return {
    taw: taw98,
    tawResult,
    baseTAW: taw98
  };
}

// ============================================================================
// BREAKDOWN BUILDER
// ============================================================================

function buildBreakdown(
  input: StockPricingInput,
  taw: number,
  aveResult: AVEResult
): StockPricingResult['breakdown'] {
  const breakdown: StockPricingResult['breakdown'] = {
    baseTAW: taw,
    capsApplied: aveResult.capsApplied
  };
  
  if (input.stockType === 'preferred' && input.grade !== undefined) {
    breakdown.gradeMultiplier = getGradeMultiplier(input.grade);
    breakdown.labelModifier = getLabelModifier(input.label ?? 'blue');
    breakdown.liquidityPenalty = getLiquidityPenalty(input.grade);
  }
  
  if (input.stockType === 'variant' && input.printRatio) {
    breakdown.variantFactor = calculateVariantFactor(input.printRatio);
  }
  
  return breakdown;
}

// ============================================================================
// BATCH CALCULATOR
// ============================================================================

export function calculateBatchStockPrices(
  inputs: StockPricingInput[]
): { results: StockPricingResult[]; errors: Array<{ issueId: string; error: string }> } {
  const results: StockPricingResult[] = [];
  const errors: Array<{ issueId: string; error: string }> = [];
  
  for (const input of inputs) {
    try {
      const result = calculateStockPrice(input);
      results.push(result);
    } catch (err) {
      errors.push({
        issueId: input.issueId,
        error: err instanceof Error ? err.message : 'Unknown error'
      });
    }
  }
  
  return { results, errors };
}

// ============================================================================
// QUICK PRICE HELPERS
// ============================================================================

export function quickCommonPrice(
  taw98: number,
  year: number,
  publisher: string,
  options?: { isKeyIssue?: boolean; observedRaw?: number }
): number {
  const result = calculateStockPrice({
    issueId: 'quick',
    publisher,
    year,
    stockType: 'common',
    taw98,
    observedRawTAW: options?.observedRaw,
    isKeyIssue: options?.isKeyIssue
  });
  return result.sharePrice;
}

export function quickPreferredPrice(
  taw98: number,
  grade: number,
  year: number,
  publisher: string,
  options?: { label?: SlabLabel }
): number {
  const result = calculateStockPrice({
    issueId: 'quick',
    publisher,
    year,
    stockType: 'preferred',
    taw98,
    grade,
    label: options?.label ?? 'blue'
  });
  return result.sharePrice;
}

export function quickVariantPrice(
  observedTAW: number,
  year: number,
  publisher: string,
  options?: { printRatio?: number; variantType?: string }
): number {
  const result = calculateStockPrice({
    issueId: 'quick',
    publisher,
    year,
    stockType: 'variant',
    observedRawTAW: observedTAW,
    printRatio: options?.printRatio,
    variantType: options?.variantType
  });
  return result.sharePrice;
}
