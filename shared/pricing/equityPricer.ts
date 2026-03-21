/**
 * PANEL PROFITS — CANONICAL EQUITY PRICING HARNESS
 * 
 * Single source of truth for all comic equity pricing.
 * Deterministic. Test-vector driven. Impossible to "interpret."
 * 
 * RULES:
 * - Only comic issue equities are divided into 100 shares
 * - All other asset classes (bonds, ETFs, characters, etc.) use whole units
 * - This harness is the ONLY place equity share division happens
 */

// ============================================
// 1️⃣ INPUT TYPES (STRICT)
// ============================================

export type RawInputs = {
  raw_base_value: number;        // observed raw market price (RBV)
  key_type: 'none' | 'minor' | 'major';
  distribution: 'direct' | 'newsstand';
  scarcity_multiplier: number;   // 1.00–1.40
  era_multiplier: number;        // 0.85–1.20
};

export type GradeInputs = {
  grade: number;                 // 0.5–10.0
  grading_company: 'CGC' | 'CBCS' | 'PGX';
  grade_state: 'raw' | 'universal' | 'qualified' | 'modified';
};

export type SignatureInputs = {
  major_signatures: number;      // integer ≥ 0
  minor_signatures: number;      // integer ≥ 0
};

export type MarketInputs = {
  liquidity_spread: number;      // e.g. 0.06 = 6%
};

export type EquityPriceResult = {
  WAV: number;
  TSP: number;
  bid: number;
  ask: number;
};

// ============================================
// 2️⃣ CONSTANTS (LOCKED - DO NOT MODIFY)
// ============================================

export const KEY_MULTIPLIER: Record<string, number> = {
  none: 1.0,
  minor: 1.10,
  major: 1.25,
};

export const DISTRIBUTION_MULTIPLIER: Record<string, number> = {
  direct: 1.0,
  newsstand: 1.15,
};

export const GRADE_MULTIPLIER = (grade: number): number => {
  if (grade >= 9.8) return 3.0;
  if (grade >= 9.6) return 2.5;
  if (grade >= 9.4) return 2.1;
  if (grade >= 9.0) return 1.8;
  return 1.2;
};

export const GRADE_STATE_MULTIPLIER: Record<string, number> = {
  raw: 1.0,
  universal: 1.0,
  qualified: 0.6,
  modified: 0.4,
};

export const MAJOR_SIGNATURE_MULT = 1.20;
export const MINOR_SIGNATURE_MULT = 1.10;

export const COST_GRADING = 25;
export const COST_SIGNATURE_AUTH = 25;

export const SHARES_PER_EQUITY = 100;

// ============================================
// 3️⃣ CANONICAL PRICING FUNCTION (DO NOT MODIFY)
// ============================================

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

export function priceEquity(
  raw: RawInputs,
  grade: GradeInputs,
  sig: SignatureInputs,
  market: MarketInputs
): EquityPriceResult {
  // STEP 1 — RAW ADJUSTMENT
  let rawAdjusted =
    raw.raw_base_value *
    KEY_MULTIPLIER[raw.key_type] *
    DISTRIBUTION_MULTIPLIER[raw.distribution] *
    raw.scarcity_multiplier *
    raw.era_multiplier;

  // STEP 2 — GRADE TRANSFORMATION
  let gradedValue =
    grade.grade_state === 'raw'
      ? rawAdjusted
      : rawAdjusted * GRADE_MULTIPLIER(grade.grade);

  // STEP 3 — GRADE STATE PENALTY
  gradedValue *= GRADE_STATE_MULTIPLIER[grade.grade_state];

  // STEP 4 — SIGNATURE STACKING (graded only)
  if (grade.grade_state !== 'raw') {
    gradedValue *=
      Math.pow(MAJOR_SIGNATURE_MULT, sig.major_signatures) *
      Math.pow(MINOR_SIGNATURE_MULT, sig.minor_signatures);
  }

  // STEP 5 — HARD COSTS (FLAT - NEVER DIVIDED)
  let wav = gradedValue;
  if (grade.grade_state !== 'raw') wav += COST_GRADING;
  if (sig.major_signatures + sig.minor_signatures > 0)
    wav += COST_SIGNATURE_AUTH;

  // STEP 6 — SHARE ISSUANCE (ONLY HERE - ONCE)
  const tsp = wav / SHARES_PER_EQUITY;

  // STEP 7 — BID / ASK
  const bid = tsp * (1 - market.liquidity_spread / 2);
  const ask = tsp * (1 + market.liquidity_spread / 2);

  return {
    WAV: round(wav),
    TSP: round(tsp),
    bid: round(bid),
    ask: round(ask),
  };
}

// ============================================
// 4️⃣ CONVENIENCE FUNCTIONS
// ============================================

/**
 * Quick price for RAW comic (no grading)
 */
export function priceRawEquity(
  rawBaseValue: number,
  keyType: 'none' | 'minor' | 'major' = 'none',
  distribution: 'direct' | 'newsstand' = 'direct',
  scarcityMultiplier: number = 1.0,
  eraMultiplier: number = 1.0,
  liquiditySpread: number = 0.06
): EquityPriceResult {
  return priceEquity(
    {
      raw_base_value: rawBaseValue,
      key_type: keyType,
      distribution: distribution,
      scarcity_multiplier: scarcityMultiplier,
      era_multiplier: eraMultiplier,
    },
    {
      grade: 0,
      grading_company: 'CGC',
      grade_state: 'raw',
    },
    {
      major_signatures: 0,
      minor_signatures: 0,
    },
    {
      liquidity_spread: liquiditySpread,
    }
  );
}

/**
 * Quick price for GRADED comic
 */
export function priceGradedEquity(
  rawBaseValue: number,
  grade: number,
  gradeState: 'universal' | 'qualified' | 'modified' = 'universal',
  gradingCompany: 'CGC' | 'CBCS' | 'PGX' = 'CGC',
  keyType: 'none' | 'minor' | 'major' = 'none',
  distribution: 'direct' | 'newsstand' = 'direct',
  majorSignatures: number = 0,
  minorSignatures: number = 0,
  scarcityMultiplier: number = 1.0,
  eraMultiplier: number = 1.0,
  liquiditySpread: number = 0.06
): EquityPriceResult {
  return priceEquity(
    {
      raw_base_value: rawBaseValue,
      key_type: keyType,
      distribution: distribution,
      scarcity_multiplier: scarcityMultiplier,
      era_multiplier: eraMultiplier,
    },
    {
      grade: grade,
      grading_company: gradingCompany,
      grade_state: gradeState,
    },
    {
      major_signatures: majorSignatures,
      minor_signatures: minorSignatures,
    },
    {
      liquidity_spread: liquiditySpread,
    }
  );
}

// ============================================
// 5️⃣ EXPLICIT PROHIBITIONS (AUTOMATIC FAIL)
// ============================================
/**
 * ❌ Any /100 outside STEP 6
 * ❌ Any default price constants  
 * ❌ Any equity priced without bid/ask
 * ❌ Any signature affecting raw pricing
 * ❌ Any grading cost divided into shares
 */
