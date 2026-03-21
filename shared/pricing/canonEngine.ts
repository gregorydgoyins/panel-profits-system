/**
 * PANEL PROFITS — EQUITY MATHEMATICS CANON ENGINE
 * ================================================
 * 
 * THIS IS THE CONSTITUTIONAL PRICING ENGINE.
 * 
 * Final Price Equation (LOCKED):
 *   P = P₀ × Vp × Vs × Vd × Mg × Mm × Ns(g) × L × FX_friction
 * 
 * Where:
 *   P₀  = Baseline price (CGC Universal 9.8, derived from raw prices)
 *   Vp  = Volume Primacy multiplier (Vol 1 = 1.0, later < 1.0)
 *   Vs  = Variant supply ratio multiplier
 *   Vd  = Variant demand legitimacy multiplier
 *   Mg  = Grade multiplier (convex, 9.8 = 1.0 baseline)
 *   Mm  = Modifier state multiplier (Universal/Signature/Qualified/Restored)
 *   Ns  = Narrative Significance multiplier (grade-elastic, decaying)
 *   L   = Liquidity multiplier (affects realizability, not valuation)
 *   FX  = Foreign exchange friction (liquidity penalty only)
 * 
 * INVARIANTS:
 *   - Era is NEVER a direct price multiplier
 *   - Raw copies are probability distributions, never baselines
 *   - Scarcity is census-based at grade ≥9.0 Universal
 *   - Scarcity can never improve over time
 *   - Grade never affects supply, only value
 *   - Modifiers never increase scarcity, only demand
 *   - Variants are distinct equities
 * 
 * Subject to: Era survival bounds, Census constraints, Grade ceiling suppression
 */

export type Era = 'golden' | 'silver' | 'bronze' | 'copper' | 'modern' | 'post_modern';
export type GradingCompany = 'cgc' | 'cbcs' | 'pgx';
export type ModifierState = 'universal' | 'signature' | 'qualified' | 'restored';
export type ScarcityTier = 'mythic' | 'legendary' | 'rare' | 'uncommon' | 'common';
export type ScarcityConfidence = 'anchored' | 'estimated' | 'inferred';

export type NarrativeCategory =
  | 'cameo' | 'first_appearance' | 'second_appearance'
  | 'death' | 'versus' | 'crossover'
  | 'major_key' | 'minor_key'
  | 'major_story_arc' | 'minor_story_arc';

export interface CanonPriceInput {
  rawPrice: number;
  era: Era;
  grade?: number;
  gradingCompany?: GradingCompany;
  modifier?: ModifierState;
  volume?: number;
  variantSupplyRatio?: number;
  variantDemandLegitimacy?: number;
  narrativeCategories?: NarrativeCategory[];
  narrativeDecayYears?: number;
  estimatedCensusAt9Plus?: number | null;
  liquidityScore?: number;
  fxFriction?: number;
  isGraded: boolean;
  p0Override?: number;
  p0Source?: 'anchored' | 'raw_derived';
  p0Confidence?: number;
  p0ConfidenceLevel?: 'high' | 'medium' | 'low' | 'speculative';
}

export interface CanonPriceOutput {
  p0: number;
  finalPrice: number;
  sharePrice: number;
  mg: number;
  mm: number;
  vp: number;
  vs: number;
  vd: number;
  ns: number;
  l: number;
  fxFriction: number;
  companyWeight: number;
  scarcityTier: ScarcityTier;
  scarcityConfidence: ScarcityConfidence;
  era: Era;
  grade: number | null;
  rawProbabilityWeight: number;
  p0Source: 'anchored' | 'raw_derived';
  p0Confidence: number;
  p0ConfidenceLevel: 'high' | 'medium' | 'low' | 'speculative';
  traceability: Record<string, number>;
}

// =============================================
// GRADE MULTIPLIERS (Mg) — Convex, 9.8 = 1.0
// =============================================
// Degradation impacts high grades more severely.
// 10.0 and 9.9 are above baseline. Everything else below.

export const GRADE_MULTIPLIERS: Record<string, number> = {
  '10.0': 1.50,
  '9.9':  1.25,
  '9.8':  1.00,
  '9.6':  0.92,
  '9.4':  0.85,
  '9.2':  0.78,
  '9.0':  0.72,
  '8.5':  0.65,
  '8.0':  0.58,
  '7.5':  0.52,
  '7.0':  0.46,
  '6.5':  0.40,
  '6.0':  0.35,
  '5.5':  0.30,
  '5.0':  0.26,
  '4.5':  0.22,
  '4.0':  0.19,
  '3.5':  0.16,
  '3.0':  0.13,
  '2.5':  0.11,
  '2.0':  0.09,
  '1.5':  0.07,
  '1.0':  0.05,
  '0.5':  0.02,
};

export function getGradeMultiplier(grade: number): number {
  const key = grade.toFixed(1);
  return GRADE_MULTIPLIERS[key] ?? 0.02;
}

// =============================================
// GRADING COMPANY WEIGHTS
// =============================================
// CGC is the baseline. CBCS and PGX discount.
// Calibrated so PGX 9.8 < CGC 9.6:
//   PGX 9.8: Mg=1.0 × company=0.65 = 0.65
//   CGC 9.6: Mg=0.92 × company=1.0 = 0.92
//   0.65 < 0.92 ✓

export const COMPANY_WEIGHTS: Record<GradingCompany, number> = {
  cgc:  1.00,
  cbcs: 0.85,
  pgx:  0.65,
};

export function getCompanyWeight(company: GradingCompany): number {
  return COMPANY_WEIGHTS[company] ?? 0.65;
}

// =============================================
// MODIFIER STATE MULTIPLIERS (Mm)
// =============================================
// Modifiers never increase scarcity, only shift demand.
// Universal is baseline.

export const MODIFIER_MULTIPLIERS: Record<ModifierState, number> = {
  universal:  1.00,
  signature:  1.10,
  qualified:  0.75,
  restored:   0.50,
};

export function getModifierMultiplier(modifier: ModifierState): number {
  return MODIFIER_MULTIPLIERS[modifier] ?? 1.0;
}

// =============================================
// VOLUME PRIMACY (Vp)
// =============================================
// Volume 1 has permanent demand advantage.
// Later volumes receive Vp < 1.0.

export function getVolumePrimacy(volume: number): number {
  if (volume <= 1) return 1.00;
  if (volume === 2) return 0.85;
  if (volume === 3) return 0.75;
  if (volume <= 5) return 0.65;
  return 0.55;
}

// =============================================
// NARRATIVE SIGNIFICANCE (Ns) with Grade Elasticity
// =============================================
// Narrative affects demand, not supply.
// High grades amplify narrative. Low grades compress toward zero.
// Effects decay over time. Can be negative (retcons).

const NARRATIVE_BASE_MULTIPLIERS: Record<NarrativeCategory, number> = {
  first_appearance:  0.40,
  cameo:             0.15,
  second_appearance: 0.10,
  death:             0.25,
  versus:            0.08,
  crossover:         0.12,
  major_key:         0.35,
  minor_key:         0.15,
  major_story_arc:   0.20,
  minor_story_arc:   0.08,
};

export function getNarrativeSignificance(
  categories: NarrativeCategory[],
  grade: number | null,
  decayYears: number = 0
): number {
  if (!categories || categories.length === 0) return 1.0;

  let totalNsBonus = 0;
  for (const cat of categories) {
    totalNsBonus += NARRATIVE_BASE_MULTIPLIERS[cat] ?? 0;
  }

  const gradeElasticity = computeGradeElasticity(grade);

  const decayFactor = computeNarrativeDecay(decayYears);

  const ns = 1.0 + (totalNsBonus * gradeElasticity * decayFactor);
  return Math.max(0.50, ns);
}

function computeGradeElasticity(grade: number | null): number {
  if (grade === null) return 0.5;
  if (grade >= 9.8) return 1.20;
  if (grade >= 9.4) return 1.10;
  if (grade >= 9.0) return 1.00;
  if (grade >= 8.0) return 0.85;
  if (grade >= 7.0) return 0.70;
  if (grade >= 5.0) return 0.50;
  if (grade >= 3.0) return 0.30;
  return 0.15;
}

function computeNarrativeDecay(years: number): number {
  if (years <= 0) return 1.0;
  if (years <= 2) return 0.95;
  if (years <= 5) return 0.85;
  if (years <= 10) return 0.70;
  if (years <= 25) return 0.55;
  if (years <= 50) return 0.40;
  return 0.30;
}

// =============================================
// LIQUIDITY MULTIPLIER (L)
// =============================================
// Affects realizability, not valuation.
// Low liquidity penalizes execution, not P₀.
// Score: 0.0 (illiquid) to 1.0 (deep market)

export function getLiquidityMultiplier(liquidityScore: number): number {
  if (liquidityScore >= 0.8) return 1.00;
  if (liquidityScore >= 0.6) return 0.97;
  if (liquidityScore >= 0.4) return 0.93;
  if (liquidityScore >= 0.2) return 0.88;
  if (liquidityScore >= 0.1) return 0.82;
  return 0.75;
}

// =============================================
// SCARCITY TIERS — Census-Based at Grade ≥9.0 Universal
// =============================================
// Tiers are defined by effective float counts.
// Scarcity can never improve over time.

export function classifyScarcityTier(censusAt9Plus: number | null): ScarcityTier {
  if (censusAt9Plus === null || censusAt9Plus === undefined) return 'common';
  if (censusAt9Plus <= 5)   return 'mythic';
  if (censusAt9Plus <= 25)  return 'legendary';
  if (censusAt9Plus <= 100) return 'rare';
  if (censusAt9Plus <= 500) return 'uncommon';
  return 'common';
}

// =============================================
// ERA SURVIVAL & GRADE CEILING SUPPRESSION
// =============================================
// Era affects probability distributions, NOT price directly.
// Older eras have lower survival and grade ceilings.

export const ERA_SURVIVAL_RATES: Record<Era, number> = {
  golden:      0.02,
  silver:      0.08,
  bronze:      0.15,
  copper:      0.25,
  modern:      0.45,
  post_modern: 0.70,
};

export const ERA_GRADE_CEILINGS: Record<Era, number> = {
  golden:      9.4,
  silver:      9.6,
  bronze:      9.8,
  copper:      9.8,
  modern:      10.0,
  post_modern: 10.0,
};

// =============================================
// RAW-TO-GRADE PROBABILITY TABLES
// =============================================
// P_raw = Σ[P(g) × Pr(g|raw)]
// P₀ = P_raw ÷ Σ[Mg × Pr(g|raw)]
//
// Each era has its own probability distribution over 25 grade states.
// Golden Age: most mass at low grades (survival bias).
// Modern: most mass at high grades (storage/printing quality).

export const RAW_GRADE_PROBABILITIES: Record<Era, Record<string, number>> = {
  golden: {
    '10.0': 0.000, '9.9': 0.000, '9.8': 0.001, '9.6': 0.002, '9.4': 0.003,
    '9.2': 0.005, '9.0': 0.008, '8.5': 0.015, '8.0': 0.025, '7.5': 0.035,
    '7.0': 0.045, '6.5': 0.055, '6.0': 0.065, '5.5': 0.075, '5.0': 0.085,
    '4.5': 0.090, '4.0': 0.095, '3.5': 0.090, '3.0': 0.085, '2.5': 0.075,
    '2.0': 0.060, '1.5': 0.040, '1.0': 0.030, '0.5': 0.016,
  },
  silver: {
    '10.0': 0.000, '9.9': 0.001, '9.8': 0.003, '9.6': 0.006, '9.4': 0.010,
    '9.2': 0.015, '9.0': 0.022, '8.5': 0.038, '8.0': 0.055, '7.5': 0.065,
    '7.0': 0.075, '6.5': 0.080, '6.0': 0.082, '5.5': 0.082, '5.0': 0.080,
    '4.5': 0.075, '4.0': 0.070, '3.5': 0.060, '3.0': 0.050, '2.5': 0.040,
    '2.0': 0.032, '1.5': 0.023, '1.0': 0.020, '0.5': 0.016,
  },
  bronze: {
    '10.0': 0.001, '9.9': 0.002, '9.8': 0.012, '9.6': 0.022, '9.4': 0.038,
    '9.2': 0.052, '9.0': 0.068, '8.5': 0.082, '8.0': 0.092, '7.5': 0.092,
    '7.0': 0.087, '6.5': 0.077, '6.0': 0.065, '5.5': 0.055, '5.0': 0.050,
    '4.5': 0.042, '4.0': 0.038, '3.5': 0.032, '3.0': 0.026, '2.5': 0.022,
    '2.0': 0.017, '1.5': 0.012, '1.0': 0.008, '0.5': 0.008,
  },
  copper: {
    '10.0': 0.002, '9.9': 0.005, '9.8': 0.030, '9.6': 0.050, '9.4': 0.070,
    '9.2': 0.080, '9.0': 0.090, '8.5': 0.095, '8.0': 0.090, '7.5': 0.080,
    '7.0': 0.070, '6.5': 0.060, '6.0': 0.052, '5.5': 0.042, '5.0': 0.035,
    '4.5': 0.030, '4.0': 0.025, '3.5': 0.020, '3.0': 0.018, '2.5': 0.015,
    '2.0': 0.013, '1.5': 0.011, '1.0': 0.009, '0.5': 0.008,
  },
  modern: {
    '10.0': 0.005, '9.9': 0.015, '9.8': 0.200, '9.6': 0.180, '9.4': 0.140,
    '9.2': 0.100, '9.0': 0.080, '8.5': 0.060, '8.0': 0.045, '7.5': 0.035,
    '7.0': 0.025, '6.5': 0.020, '6.0': 0.018, '5.5': 0.015, '5.0': 0.012,
    '4.5': 0.010, '4.0': 0.008, '3.5': 0.007, '3.0': 0.006, '2.5': 0.005,
    '2.0': 0.004, '1.5': 0.004, '1.0': 0.003, '0.5': 0.003,
  },
  post_modern: {
    '10.0': 0.008, '9.9': 0.020, '9.8': 0.250, '9.6': 0.200, '9.4': 0.140,
    '9.2': 0.090, '9.0': 0.065, '8.5': 0.045, '8.0': 0.035, '7.5': 0.028,
    '7.0': 0.020, '6.5': 0.016, '6.0': 0.014, '5.5': 0.012, '5.0': 0.010,
    '4.5': 0.008, '4.0': 0.007, '3.5': 0.006, '3.0': 0.005, '2.5': 0.005,
    '2.0': 0.004, '1.5': 0.004, '1.0': 0.004, '0.5': 0.004,
  },
};

// =============================================
// P₀ DERIVATION — The Core Canon Formula
// =============================================
// P₀ = P_raw ÷ Σ[Mg × Pr(g|raw)]
//
// The denominator is the "raw probability weight" — the expected
// grade multiplier of a randomly graded raw copy.

export function computeRawProbabilityWeight(era: Era): number {
  const probs = RAW_GRADE_PROBABILITIES[era];
  if (!probs) return 0.30;

  let sum = 0;
  for (const [gradeStr, prob] of Object.entries(probs)) {
    const mg = GRADE_MULTIPLIERS[gradeStr] ?? 0.02;
    sum += mg * prob;
  }
  return sum;
}

export function deriveP0(rawPrice: number, era: Era): { p0: number; rawProbabilityWeight: number } {
  if (rawPrice <= 0) return { p0: 0, rawProbabilityWeight: 0 };

  const rpw = computeRawProbabilityWeight(era);
  if (rpw <= 0) return { p0: 0, rawProbabilityWeight: 0 };

  const p0 = rawPrice / rpw;
  return { p0: Math.round(p0 * 100) / 100, rawProbabilityWeight: Math.round(rpw * 10000) / 10000 };
}

// =============================================
// ESTIMATED CENSUS from Era Survival
// =============================================
// When real census is unavailable, estimate relative float
// using era survival rates. Produces ordinal classification,
// not absolute counts. Confidence = 'estimated' or 'inferred'.

const ASSUMED_PRINT_RUN: Record<Era, number> = {
  golden:      100_000,
  silver:      300_000,
  bronze:      200_000,
  copper:      150_000,
  modern:      100_000,
  post_modern: 60_000,
};

const GRADE_9_PLUS_FRACTION_OF_SURVIVORS: Record<Era, number> = {
  golden:      0.03,
  silver:      0.06,
  bronze:      0.12,
  copper:      0.20,
  modern:      0.55,
  post_modern: 0.65,
};

export function estimateCensusAt9Plus(era: Era): { count: number; confidence: ScarcityConfidence } {
  const printRun = ASSUMED_PRINT_RUN[era] ?? 100_000;
  const survivalRate = ERA_SURVIVAL_RATES[era] ?? 0.30;
  const gradeRatio = GRADE_9_PLUS_FRACTION_OF_SURVIVORS[era] ?? 0.20;

  const survivors = printRun * survivalRate;
  const gradedFraction = 0.10;
  const at9Plus = Math.round(survivors * gradedFraction * gradeRatio);

  return { count: at9Plus, confidence: 'estimated' };
}

// =============================================
// ERA DETECTION
// =============================================

export function detectEra(year: number): Era {
  if (year <= 1955) return 'golden';
  if (year <= 1969) return 'silver';
  if (year <= 1984) return 'bronze';
  if (year <= 1991) return 'copper';
  if (year <= 2010) return 'modern';
  return 'post_modern';
}

// =============================================
// THE CANON PRICING FUNCTION
// =============================================

const TOTAL_SHARES = 100;
const GRADING_PREMIUM = 25.00;

export function computeCanonPrice(input: CanonPriceInput): CanonPriceOutput {
  let p0: number;
  let rawProbabilityWeight: number;
  let p0Source: 'anchored' | 'raw_derived';
  let p0Confidence: number;
  let p0ConfidenceLevel: 'high' | 'medium' | 'low' | 'speculative';

  if (input.p0Override && input.p0Override > 0) {
    p0 = input.p0Override;
    rawProbabilityWeight = computeRawProbabilityWeight(input.era);
    p0Source = 'anchored';
    p0Confidence = input.p0Confidence ?? 0.5;
    p0ConfidenceLevel = input.p0ConfidenceLevel ?? 'medium';
  } else {
    const derived = deriveP0(input.rawPrice, input.era);
    p0 = derived.p0;
    rawProbabilityWeight = derived.rawProbabilityWeight;
    p0Source = 'raw_derived';
    p0Confidence = 0.3;
    p0ConfidenceLevel = 'speculative';
  }

  if (p0 <= 0) {
    return createZeroOutput(input);
  }

  const vp = getVolumePrimacy(input.volume ?? 1);

  const vs = Math.min(input.variantSupplyRatio ?? 1.0, 5.0);
  const vd = Math.max(0.1, Math.min(input.variantDemandLegitimacy ?? 1.0, 3.0));

  let mg = 1.0;
  let companyWeight = 1.0;
  if (input.isGraded && input.grade !== undefined && input.grade !== null) {
    mg = getGradeMultiplier(input.grade);
    companyWeight = getCompanyWeight(input.gradingCompany ?? 'cgc');

    const ceiling = ERA_GRADE_CEILINGS[input.era] ?? 10.0;
    if (input.grade > ceiling) {
      mg = getGradeMultiplier(ceiling);
    }
  } else {
    mg = rawProbabilityWeight;
    companyWeight = 1.0;
  }

  const mm = getModifierMultiplier(input.modifier ?? 'universal');

  const ns = getNarrativeSignificance(
    input.narrativeCategories ?? [],
    input.grade ?? null,
    input.narrativeDecayYears ?? 0,
  );

  const l = getLiquidityMultiplier(input.liquidityScore ?? 0.5);

  const fxFriction = input.fxFriction ?? 1.0;

  let estimatedCensus = input.estimatedCensusAt9Plus;
  let scarcityConfidence: ScarcityConfidence = 'inferred';

  if (estimatedCensus !== null && estimatedCensus !== undefined) {
    scarcityConfidence = 'anchored';
  } else {
    const est = estimateCensusAt9Plus(input.era);
    estimatedCensus = est.count;
    scarcityConfidence = est.confidence;
  }

  const scarcityTier = classifyScarcityTier(estimatedCensus);

  const finalPrice = p0 * vp * vs * vd * (mg * companyWeight) * mm * ns * l * fxFriction;
  const roundedPrice = Math.round(finalPrice * 100) / 100;

  let sharePrice: number;
  if (input.isGraded) {
    sharePrice = Math.round(((roundedPrice / TOTAL_SHARES) + GRADING_PREMIUM) * 100) / 100;
  } else {
    sharePrice = Math.round((roundedPrice / TOTAL_SHARES) * 100) / 100;
  }

  return {
    p0,
    finalPrice: roundedPrice,
    sharePrice: Math.max(0.01, sharePrice),
    mg,
    mm,
    vp,
    vs,
    vd,
    ns,
    l,
    fxFriction,
    companyWeight,
    scarcityTier,
    scarcityConfidence,
    era: input.era,
    grade: input.grade ?? null,
    rawProbabilityWeight,
    p0Source,
    p0Confidence,
    p0ConfidenceLevel,
    traceability: {
      rawPrice: input.rawPrice,
      p0,
      vp,
      vs,
      vd,
      mg_times_company: mg * companyWeight,
      mm,
      ns,
      l,
      fxFriction,
      finalPrice: roundedPrice,
      sharePrice,
    },
  };
}

function createZeroOutput(input: CanonPriceInput): CanonPriceOutput {
  return {
    p0: 0,
    finalPrice: 0,
    sharePrice: 0,
    mg: 0,
    mm: 1,
    vp: 1,
    vs: 1,
    vd: 1,
    ns: 1,
    l: 1,
    fxFriction: 1,
    companyWeight: 1,
    scarcityTier: 'common',
    scarcityConfidence: 'inferred',
    era: input.era,
    grade: input.grade ?? null,
    rawProbabilityWeight: 0,
    p0Source: input.p0Override ? 'anchored' : 'raw_derived',
    p0Confidence: 0,
    p0ConfidenceLevel: 'speculative',
    traceability: {},
  };
}

// =============================================
// VALIDATION — Canon Invariant Checks
// =============================================

export function validateCanonInvariants(): string[] {
  const errors: string[] = [];

  const pgx98 = getGradeMultiplier(9.8) * getCompanyWeight('pgx');
  const cgc96 = getGradeMultiplier(9.6) * getCompanyWeight('cgc');
  if (pgx98 >= cgc96) {
    errors.push(`INVARIANT VIOLATION: PGX 9.8 (${pgx98}) must be < CGC 9.6 (${cgc96})`);
  }

  if (GRADE_MULTIPLIERS['9.8'] !== 1.0) {
    errors.push(`INVARIANT VIOLATION: CGC 9.8 must be 1.0 baseline, got ${GRADE_MULTIPLIERS['9.8']}`);
  }

  for (const era of Object.keys(RAW_GRADE_PROBABILITIES) as Era[]) {
    const probs = RAW_GRADE_PROBABILITIES[era];
    const sum = Object.values(probs).reduce((a, b) => a + b, 0);
    if (Math.abs(sum - 1.0) > 0.02) {
      errors.push(`INVARIANT VIOLATION: ${era} raw probabilities sum to ${sum.toFixed(4)}, expected ~1.0`);
    }
  }

  for (const grade of [10.0, 9.9]) {
    if ((GRADE_MULTIPLIERS[grade.toFixed(1)] ?? 0) <= 1.0) {
      errors.push(`INVARIANT VIOLATION: Grade ${grade} multiplier must be > 1.0`);
    }
  }

  for (const grade of [9.6, 9.4, 9.2, 9.0, 8.0, 7.0, 6.0, 5.0, 4.0, 3.0, 2.0, 1.0, 0.5]) {
    if ((GRADE_MULTIPLIERS[grade.toFixed(1)] ?? 0) >= 1.0) {
      errors.push(`INVARIANT VIOLATION: Grade ${grade} multiplier must be < 1.0`);
    }
  }

  if (getVolumePrimacy(1) !== 1.0) {
    errors.push(`INVARIANT VIOLATION: Volume 1 primacy must be 1.0`);
  }

  return errors;
}
