/**
 * PANEL PROFITS — TAW INGESTION SERVICE
 * Tradable Asset Worth (External Price Signal)
 * 
 * Handles multi-source price ingestion with winsorization and validation.
 */

import {
  TAW_INGESTION,
  Era,
  ERA_RAW_FACTORS,
  RAW_PROBABILITY_TABLES,
  GRADE_MULTIPLIERS,
  getGradeMultiplier
} from './stockPricingConstants';

// ============================================================================
// TYPES
// ============================================================================

export interface PriceDataPoint {
  source: string;
  price: number;
  date: Date;
  saleType?: 'auction' | 'fixed' | 'best_offer';
}

export interface TAWInput {
  issueId: string;
  edition: 'common' | 'variant' | 'graded';
  grade?: number; // Required for graded
  variantType?: string; // Required for variant
  pricePoints: PriceDataPoint[];
}

export interface TAWResult {
  taw: number;
  confidence: 'high' | 'medium' | 'thin';
  sourceCount: number;
  saleCount: number;
  winsorizedCount: number;
  dampening: number;
  warning?: string;
}

// ============================================================================
// WINSORIZATION (DROP TOP/BOTTOM 20%)
// ============================================================================

function winsorize(prices: number[], percent: number): number[] {
  if (prices.length < 5) return prices; // Not enough data to winsorize
  
  const sorted = [...prices].sort((a, b) => a - b);
  const dropCount = Math.floor(sorted.length * percent);
  
  if (dropCount === 0) return sorted;
  
  return sorted.slice(dropCount, sorted.length - dropCount);
}

// ============================================================================
// MEDIAN CALCULATION
// ============================================================================

function calculateMedian(prices: number[]): number {
  if (prices.length === 0) return 0;
  
  const sorted = [...prices].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

// ============================================================================
// TAW CALCULATION FROM PRICE POINTS
// ============================================================================

export function calculateTAW(input: TAWInput): TAWResult {
  const { pricePoints } = input;
  
  if (pricePoints.length === 0) {
    return {
      taw: 0,
      confidence: 'thin',
      sourceCount: 0,
      saleCount: 0,
      winsorizedCount: 0,
      dampening: TAW_INGESTION.THIN_MARKET_DAMPENING,
      warning: 'No price data available'
    };
  }
  
  const prices = pricePoints.map(p => p.price).filter(p => p > 0);
  const uniqueSources = new Set(pricePoints.map(p => p.source)).size;
  
  if (prices.length < TAW_INGESTION.MIN_SALES_REQUIRED) {
    const median = calculateMedian(prices);
    return {
      taw: median * TAW_INGESTION.THIN_MARKET_DAMPENING,
      confidence: 'thin',
      sourceCount: uniqueSources,
      saleCount: prices.length,
      winsorizedCount: 0,
      dampening: TAW_INGESTION.THIN_MARKET_DAMPENING,
      warning: `Only ${prices.length} sales found (minimum ${TAW_INGESTION.MIN_SALES_REQUIRED} required)`
    };
  }
  
  const winsorized = winsorize(prices, TAW_INGESTION.WINSORIZATION_PERCENT);
  const winsorizedCount = prices.length - winsorized.length;
  const median = calculateMedian(winsorized);
  
  let confidence: 'high' | 'medium' | 'thin';
  if (prices.length >= 10 && uniqueSources >= 2) {
    confidence = 'high';
  } else if (prices.length >= 5) {
    confidence = 'medium';
  } else {
    confidence = 'thin';
  }
  
  const dampening = confidence === 'thin' ? TAW_INGESTION.THIN_MARKET_DAMPENING : 1.0;
  
  return {
    taw: median * dampening,
    confidence,
    sourceCount: uniqueSources,
    saleCount: prices.length,
    winsorizedCount,
    dampening,
    warning: undefined
  };
}

// ============================================================================
// RAW TAW DERIVATION (FROM 9.8 TAW WHEN OBSERVED NOT AVAILABLE)
// ============================================================================

export interface RawTAWDerivation {
  method: 'observed' | 'era_factor' | 'probability_weighted';
  rawTAW: number;
  baseTAW98: number;
  era: Era;
  factor?: number;
}

export function deriveRawTAW(
  taw98: number,
  era: Era,
  options?: {
    useObserved?: number; // If observed raw price available
    isKeyIssue?: boolean;
    hasVariants?: boolean;
    censusAnomaly?: boolean;
  }
): RawTAWDerivation {
  const { useObserved, isKeyIssue, hasVariants, censusAnomaly } = options || {};
  
  if (useObserved !== undefined && useObserved > 0) {
    return {
      method: 'observed',
      rawTAW: useObserved,
      baseTAW98: taw98,
      era
    };
  }
  
  const eraFactor = ERA_RAW_FACTORS[era];
  
  if (eraFactor === 'observed') {
    return {
      method: 'observed',
      rawTAW: taw98 * 0.20, // Fallback if observed not provided for modern eras
      baseTAW98: taw98,
      era,
      factor: 0.20
    };
  }
  
  const useProbability = isKeyIssue || hasVariants || censusAnomaly;
  
  if (useProbability) {
    const rawTAW = calculateProbabilityWeightedRawTAW(taw98, era);
    return {
      method: 'probability_weighted',
      rawTAW,
      baseTAW98: taw98,
      era
    };
  }
  
  return {
    method: 'era_factor',
    rawTAW: taw98 * eraFactor,
    baseTAW98: taw98,
    era,
    factor: eraFactor
  };
}

// ============================================================================
// PROBABILITY-WEIGHTED RAW TAW CALCULATION
// ============================================================================

function calculateProbabilityWeightedRawTAW(taw98: number, era: Era): number {
  const probTable = RAW_PROBABILITY_TABLES[era];
  if (!probTable) return taw98 * 0.10; // Safe fallback
  
  let weightedSum = 0;
  
  for (const band of probTable) {
    const midGrade = (band.gradeMin + band.gradeMax) / 2;
    const gradeMultiplier = getGradeMultiplier(midGrade);
    const gradeValue = taw98 * gradeMultiplier;
    weightedSum += gradeValue * band.probability;
  }
  
  return weightedSum;
}

// ============================================================================
// VARIANT TAW HANDLING
// ============================================================================

export interface VariantTAWInput {
  baseTAW: number; // Common edition TAW for reference (not used for derivation)
  variantPricePoints: PriceDataPoint[];
  printRatio?: number; // e.g., 25 for 1:25 variant
}

export function calculateVariantTAW(input: VariantTAWInput): TAWResult {
  const tawResult = calculateTAW({
    issueId: '',
    edition: 'variant',
    pricePoints: input.variantPricePoints
  });
  
  return tawResult;
}

// ============================================================================
// GRADED TAW WITH GRADE NORMALIZATION
// ============================================================================

export interface GradedTAWInput {
  grade: number;
  pricePoints: PriceDataPoint[];
}

export interface NormalizedTAWResult extends TAWResult {
  observedGrade: number;
  normalizedTo98: number;
  gradeMultiplierUsed: number;
}

export function calculateGradedTAW(input: GradedTAWInput): NormalizedTAWResult {
  const { grade, pricePoints } = input;
  
  const baseTAW = calculateTAW({
    issueId: '',
    edition: 'graded',
    grade,
    pricePoints
  });
  
  const gradeMultiplier = getGradeMultiplier(grade);
  const normalizedTo98 = gradeMultiplier > 0 ? baseTAW.taw / gradeMultiplier : baseTAW.taw;
  
  return {
    ...baseTAW,
    observedGrade: grade,
    normalizedTo98,
    gradeMultiplierUsed: gradeMultiplier
  };
}

// ============================================================================
// NORMALIZE ANY GRADE TO 9.8 EQUIVALENT
// ============================================================================

export function normalizeTo98(observedTAW: number, observedGrade: number): number {
  const multiplier = getGradeMultiplier(observedGrade);
  if (multiplier <= 0) return observedTAW;
  return observedTAW / multiplier;
}
