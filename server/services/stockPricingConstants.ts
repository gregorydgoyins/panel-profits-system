/**
 * PANEL PROFITS — CANONICAL PRICING CONSTANTS
 * AVE & Stock Pricing (AUTHORITATIVE)
 * 
 * This module contains all canonical pricing tables and constants.
 * NO MODIFICATIONS without governance review.
 */

// ============================================================================
// STOCK TYPES (EXACTLY THREE)
// ============================================================================

export type StockType = 'common' | 'variant' | 'preferred';

export const STOCK_TYPES = {
  COMMON: 'common' as const,      // Raw, domestic, standard edition, ungraded
  VARIANT: 'variant' as const,    // Ratios, newsstands, foreign, exclusives
  PREFERRED: 'preferred' as const // Graded copies (CGC/CBCS/PGX)
} as const;

// ============================================================================
// ERA DEFINITIONS (7 ERAS - LOCKED)
// ============================================================================

export type Era = 
  | 'golden_age'
  | 'silver_age'
  | 'early_bronze'
  | 'late_bronze_copper'
  | 'modern_mainstream'
  | 'independent'
  | 'post_modern';

export interface EraDefinition {
  id: Era;
  name: string;
  yearStart: number;
  yearEnd: number | null; // null = ongoing
  publisherRestriction: 'all' | 'mainstream' | 'independent';
  notes: string;
}

export const ERA_DEFINITIONS: Record<Era, EraDefinition> = {
  golden_age: {
    id: 'golden_age',
    name: 'Golden Age',
    yearStart: 1938,
    yearEnd: 1955,
    publisherRestriction: 'all',
    notes: 'Assumed heavy wear'
  },
  silver_age: {
    id: 'silver_age',
    name: 'Silver Age',
    yearStart: 1956,
    yearEnd: 1969,
    publisherRestriction: 'all',
    notes: 'Moderate wear'
  },
  early_bronze: {
    id: 'early_bronze',
    name: 'Early Bronze Age',
    yearStart: 1970,
    yearEnd: 1977,
    publisherRestriction: 'all',
    notes: 'Optionality limited'
  },
  late_bronze_copper: {
    id: 'late_bronze_copper',
    name: 'Late Bronze / Copper Age',
    yearStart: 1978,
    yearEnd: 1985,
    publisherRestriction: 'all',
    notes: 'Optionality emerging'
  },
  modern_mainstream: {
    id: 'modern_mainstream',
    name: 'Modern (Mainstream)',
    yearStart: 1986,
    yearEnd: 2000,
    publisherRestriction: 'mainstream',
    notes: 'Marvel/DC dominance'
  },
  independent: {
    id: 'independent',
    name: 'Independent Era',
    yearStart: 1990,
    yearEnd: null,
    publisherRestriction: 'independent',
    notes: 'Image, Dark Horse, Boom, IDW, etc.'
  },
  post_modern: {
    id: 'post_modern',
    name: 'Post-Modern (Mainstream)',
    yearStart: 2001,
    yearEnd: null,
    publisherRestriction: 'mainstream',
    notes: 'Marvel/DC modern mechanics'
  }
} as const;

export const MAINSTREAM_PUBLISHERS = ['Marvel', 'DC', 'DC Comics', 'Marvel Comics'];

// ============================================================================
// GRADE MULTIPLIERS (9.8 = 1.00× REFERENCE)
// ============================================================================

export const GRADE_REFERENCE = 9.8;

export const GRADE_MULTIPLIERS: Record<number, number> = {
  10.0: 2.00,
  9.9: 1.50,
  9.8: 1.00,  // REFERENCE
  9.6: 0.85,
  9.4: 0.72,
  9.2: 0.62,
  9.0: 0.55,
  8.5: 0.45,
  8.0: 0.38,
  7.5: 0.32,
  7.0: 0.27,
  6.5: 0.22,
  6.0: 0.18,
  5.5: 0.15,
  5.0: 0.12,
  4.5: 0.10,
  4.0: 0.085,
  3.5: 0.07,
  3.0: 0.055,
  2.5: 0.045,
  2.0: 0.035,
  1.8: 0.030,
  1.5: 0.025,
  1.0: 0.020,
  0.5: 0.015  // ABSOLUTE FLOOR
};

export function getGradeMultiplier(grade: number): number {
  if (GRADE_MULTIPLIERS[grade] !== undefined) {
    return GRADE_MULTIPLIERS[grade];
  }
  const grades = Object.keys(GRADE_MULTIPLIERS).map(Number).sort((a, b) => a - b);
  let lower = grades[0];
  let upper = grades[grades.length - 1];
  for (const g of grades) {
    if (g <= grade) lower = g;
    if (g >= grade && upper === grades[grades.length - 1]) upper = g;
  }
  if (lower === upper) return GRADE_MULTIPLIERS[lower];
  const lowerMult = GRADE_MULTIPLIERS[lower];
  const upperMult = GRADE_MULTIPLIERS[upper];
  const ratio = (grade - lower) / (upper - lower);
  return lowerMult + (upperMult - lowerMult) * ratio;
}

// ============================================================================
// LABEL MODIFIERS (MUTUALLY EXCLUSIVE - PREFERRED STOCK ONLY)
// ============================================================================

export type SlabLabel = 'blue' | 'yellow' | 'green' | 'purple';

export interface LabelDefinition {
  id: SlabLabel;
  name: string;
  modifier: number;
  description: string;
}

export const LABEL_MODIFIERS: Record<SlabLabel, LabelDefinition> = {
  blue: {
    id: 'blue',
    name: 'Universal',
    modifier: 1.00,
    description: 'Baseline, unsigned'
  },
  yellow: {
    id: 'yellow',
    name: 'Signature Series',
    modifier: 1.15,
    description: 'Verified creator signature (replaces Blue, not additive)'
  },
  green: {
    id: 'green',
    name: 'Qualified',
    modifier: 0.85,
    description: 'Missing inserts / known defect'
  },
  purple: {
    id: 'purple',
    name: 'Restored',
    modifier: 0.60,
    description: 'Restoration detected'
  }
} as const;

export function getLabelModifier(label: SlabLabel): number {
  return LABEL_MODIFIERS[label].modifier;
}

// ============================================================================
// LIQUIDITY PENALTIES (STEP FUNCTION - GRADES > 9.8)
// ============================================================================

export const LIQUIDITY_PENALTIES: Record<number, number> = {
  9.8: 1.0,   // No penalty
  9.9: 0.65,  // Strong penalty
  10.0: 0.40  // Extreme penalty
};

export function getLiquidityPenalty(grade: number): number {
  if (grade <= 9.8) return 1.0;
  if (grade === 9.9) return 0.65;
  if (grade >= 10.0) return 0.40;
  return 1.0;
}

// ============================================================================
// ERA RAW FACTORS (DEFAULT EXECUTION LAYER)
// ============================================================================

export const ERA_RAW_FACTORS: Record<Era, number | 'observed'> = {
  golden_age: 0.03,
  silver_age: 0.08,
  early_bronze: 0.12,
  late_bronze_copper: 0.18,
  modern_mainstream: 'observed',
  independent: 'observed',
  post_modern: 'observed'
};

export function getEraRawFactor(era: Era): number | 'observed' {
  return ERA_RAW_FACTORS[era];
}

// ============================================================================
// RAW GRADE PROBABILITY TABLES (AUTHORITATIVE)
// ============================================================================

export interface GradeProbability {
  gradeMin: number;
  gradeMax: number;
  probability: number; // 0.0 - 1.0
}

export const RAW_PROBABILITY_TABLES: Record<Era, GradeProbability[]> = {
  golden_age: [
    { gradeMin: 0.5, gradeMax: 1.5, probability: 0.30 },
    { gradeMin: 1.8, gradeMax: 2.5, probability: 0.30 },
    { gradeMin: 3.0, gradeMax: 4.0, probability: 0.25 },
    { gradeMin: 4.5, gradeMax: 5.5, probability: 0.10 },
    { gradeMin: 6.0, gradeMax: 7.0, probability: 0.04 },
    { gradeMin: 7.5, gradeMax: 8.5, probability: 0.01 },
    { gradeMin: 9.0, gradeMax: 10.0, probability: 0.00 }
  ],
  silver_age: [
    { gradeMin: 1.0, gradeMax: 2.5, probability: 0.20 },
    { gradeMin: 3.0, gradeMax: 4.0, probability: 0.25 },
    { gradeMin: 4.5, gradeMax: 5.5, probability: 0.25 },
    { gradeMin: 6.0, gradeMax: 7.0, probability: 0.20 },
    { gradeMin: 7.5, gradeMax: 8.5, probability: 0.08 },
    { gradeMin: 9.0, gradeMax: 9.4, probability: 0.02 },
    { gradeMin: 9.6, gradeMax: 10.0, probability: 0.00 }
  ],
  early_bronze: [
    { gradeMin: 2.0, gradeMax: 3.5, probability: 0.10 },
    { gradeMin: 4.0, gradeMax: 5.5, probability: 0.20 },
    { gradeMin: 6.0, gradeMax: 7.0, probability: 0.30 },
    { gradeMin: 7.5, gradeMax: 8.5, probability: 0.25 },
    { gradeMin: 9.0, gradeMax: 9.4, probability: 0.13 },
    { gradeMin: 9.6, gradeMax: 9.8, probability: 0.02 },
    { gradeMin: 9.9, gradeMax: 10.0, probability: 0.00 }
  ],
  late_bronze_copper: [
    { gradeMin: 4.0, gradeMax: 5.5, probability: 0.10 },
    { gradeMin: 6.0, gradeMax: 7.0, probability: 0.20 },
    { gradeMin: 7.5, gradeMax: 8.5, probability: 0.30 },
    { gradeMin: 9.0, gradeMax: 9.4, probability: 0.25 },
    { gradeMin: 9.6, gradeMax: 9.6, probability: 0.12 },
    { gradeMin: 9.8, gradeMax: 9.8, probability: 0.03 },
    { gradeMin: 9.9, gradeMax: 10.0, probability: 0.00 }
  ],
  modern_mainstream: [
    { gradeMin: 7.0, gradeMax: 8.5, probability: 0.20 },
    { gradeMin: 9.0, gradeMax: 9.4, probability: 0.30 },
    { gradeMin: 9.6, gradeMax: 9.6, probability: 0.30 },
    { gradeMin: 9.8, gradeMax: 9.8, probability: 0.18 },
    { gradeMin: 9.9, gradeMax: 9.9, probability: 0.015 },
    { gradeMin: 10.0, gradeMax: 10.0, probability: 0.005 }
  ],
  independent: [
    { gradeMin: 6.0, gradeMax: 7.5, probability: 0.10 },
    { gradeMin: 8.0, gradeMax: 8.5, probability: 0.20 },
    { gradeMin: 9.0, gradeMax: 9.4, probability: 0.30 },
    { gradeMin: 9.6, gradeMax: 9.6, probability: 0.25 },
    { gradeMin: 9.8, gradeMax: 9.8, probability: 0.13 },
    { gradeMin: 9.9, gradeMax: 9.9, probability: 0.015 },
    { gradeMin: 10.0, gradeMax: 10.0, probability: 0.005 }
  ],
  post_modern: [
    { gradeMin: 7.0, gradeMax: 8.5, probability: 0.20 },
    { gradeMin: 9.0, gradeMax: 9.4, probability: 0.30 },
    { gradeMin: 9.6, gradeMax: 9.6, probability: 0.30 },
    { gradeMin: 9.8, gradeMax: 9.8, probability: 0.18 },
    { gradeMin: 9.9, gradeMax: 9.9, probability: 0.015 },
    { gradeMin: 10.0, gradeMax: 10.0, probability: 0.005 }
  ]
};

// ============================================================================
// VARIANT SCALING (LOGARITHMIC - NO LINEAR MULTIPLIERS)
// ============================================================================

export function calculateVariantFactor(printRatio: number): number {
  if (printRatio <= 1) return 1.0;
  return Math.log10(printRatio) + 1;
}

// ============================================================================
// TAW INGESTION CONSTANTS
// ============================================================================

export const TAW_INGESTION = {
  MIN_SALES_REQUIRED: 3,
  WINSORIZATION_PERCENT: 0.20, // Drop top/bottom 20%
  THIN_MARKET_DAMPENING: 0.85,
  SOURCES: {
    RAW: ['pricecharting', 'ebay_sold', 'gocollect_raw'] as const,
    GRADED: ['gocollect', 'cgc_census', 'heritage'] as const
  }
} as const;

// ============================================================================
// SHARES CONSTANT
// ============================================================================

export const SHARES_PER_ISSUE = 100;

// ============================================================================
// ERA DETERMINATION
// ============================================================================

export function determineEra(year: number, publisher: string): Era {
  const isMainstream = MAINSTREAM_PUBLISHERS.some(
    p => publisher.toLowerCase().includes(p.toLowerCase())
  );
  
  if (year >= 1938 && year <= 1955) return 'golden_age';
  if (year >= 1956 && year <= 1969) return 'silver_age';
  if (year >= 1970 && year <= 1977) return 'early_bronze';
  if (year >= 1978 && year <= 1985) return 'late_bronze_copper';
  
  if (!isMainstream && year >= 1990) {
    return 'independent';
  }
  
  if (isMainstream) {
    if (year >= 1986 && year <= 2000) return 'modern_mainstream';
    if (year >= 2001) return 'post_modern';
  }
  
  if (year >= 2001) return 'post_modern';
  if (year >= 1986) return 'modern_mainstream';
  
  return 'modern_mainstream';
}

// ============================================================================
// PIPELINE STAGES (FOR DOCUMENTATION/VALIDATION)
// ============================================================================

export const PRICING_PIPELINE_STAGES = [
  'TAW_INPUT',           // External observed price
  'NORMALIZE_TO_98',     // Reference grade normalization
  'GRADE_MULTIPLIER',    // Apply grade factor
  'LABEL_MODIFIER',      // Apply label factor (preferred only)
  'LIQUIDITY_PENALTY',   // Apply liquidity factor (high grades)
  'AVE_CAPS',            // Apply publisher/franchise/global caps
  'WAV_OUTPUT',          // Internal valuation
  'SHARE_DIVISION',      // Divide by 100
  'FINAL_PRICE'          // Emit stock price
] as const;

export type PricingPipelineStage = typeof PRICING_PIPELINE_STAGES[number];
