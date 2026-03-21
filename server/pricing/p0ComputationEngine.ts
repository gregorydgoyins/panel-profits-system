import pg from 'pg';
const { Pool } = pg;
import {
  getGradeMultiplier,
  getCompanyWeight,
  getModifierMultiplier,
  detectEra,
  type GradingCompany,
  type ModifierState,
} from '../../shared/pricing/canonEngine.js';

const pool = new Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL, max: 3 });

export interface P0AnchorResult {
  equityKey: string;
  p0Value: number;
  derivationMethod: string;
  bestAvailableGrade: number | null;
  bestAvailablePrice: number | null;
  bestAvailableCompany: string | null;
  backDerivationChain: ImpliedPrice[];
  sourceCount: number;
  sourceNames: string[];
  medianVariance: number;
  confidenceScore: number;
  confidenceLevel: string;
  confidenceFactors: ConfidenceFactors;
  anchorId: string;
}

interface ImpliedPrice {
  sourceName: string;
  originalGrade: number;
  originalPrice: number;
  gradingCompany: string;
  labelModifier: string;
  gradeMultiplier: number;
  companyWeight: number;
  modifierMultiplier: number;
  implied98: number;
  dataType: string;
  saleDate: string | null;
}

interface ConfidenceFactors {
  sourceCountFactor: number;
  varianceFactor: number;
  derivationFactor: number;
  recencyFactor: number;
}

interface GradedClaim {
  id: string;
  sourceName: string;
  series: string;
  issueNumber: string;
  variantKey: string;
  publisher: string;
  year: number;
  gradingCompany: string;
  grade: number;
  labelModifier: string;
  priceUsd: number;
  saleDate: string | null;
  dataType: string;
  ingestedAt: string;
}

function computeImplied98(claim: GradedClaim): ImpliedPrice {
  const gradeMultiplier = getGradeMultiplier(claim.grade);
  const companyWeight = getCompanyWeight(claim.gradingCompany as GradingCompany);
  const modifierMultiplier = getModifierMultiplier(claim.labelModifier as ModifierState);

  const divisor = gradeMultiplier * companyWeight * modifierMultiplier;
  const implied98 = divisor > 0 ? claim.priceUsd / divisor : 0;

  return {
    sourceName: claim.sourceName,
    originalGrade: claim.grade,
    originalPrice: claim.priceUsd,
    gradingCompany: claim.gradingCompany,
    labelModifier: claim.labelModifier,
    gradeMultiplier,
    companyWeight,
    modifierMultiplier,
    implied98: Math.round(implied98 * 100) / 100,
    dataType: claim.dataType,
    saleDate: claim.saleDate,
  };
}

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

function computeSourceCountFactor(count: number): number {
  if (count >= 5) return 0.9;
  if (count >= 4) return 0.8;
  if (count >= 3) return 0.7;
  if (count >= 2) return 0.5;
  if (count >= 1) return 0.3;
  return 0;
}

function computeVarianceFactor(impliedPrices: number[]): number {
  if (impliedPrices.length < 2) return 0.5;
  const mean = impliedPrices.reduce((a, b) => a + b, 0) / impliedPrices.length;
  if (mean === 0) return 0.2;
  const variance = impliedPrices.reduce((sum, v) => sum + (v - mean) ** 2, 0) / impliedPrices.length;
  const stddev = Math.sqrt(variance);
  const cv = stddev / mean;

  if (cv < 0.1) return 1.0;
  if (cv < 0.2) return 0.8;
  if (cv < 0.3) return 0.6;
  if (cv < 0.5) return 0.4;
  return 0.2;
}

function computeDerivationFactor(impliedPrices: ImpliedPrice[]): number {
  if (impliedPrices.length === 0) return 0.3;

  const hasDirect98 = impliedPrices.some(
    p => p.originalGrade === 9.8 && p.gradingCompany === 'cgc' && p.labelModifier === 'universal'
  );
  if (hasDirect98) return 1.0;

  const hasHighGrade = impliedPrices.some(p => p.originalGrade >= 9.4);
  if (hasHighGrade) return 0.9;

  const hasMidGrade = impliedPrices.some(p => p.originalGrade >= 7.0);
  if (hasMidGrade) return 0.7;

  return 0.3;
}

function computeRecencyFactor(impliedPrices: ImpliedPrice[]): number {
  const now = Date.now();
  let newestAge = Infinity;

  for (const p of impliedPrices) {
    if (p.saleDate) {
      const age = now - new Date(p.saleDate).getTime();
      if (age < newestAge) newestAge = age;
    }
  }

  if (newestAge === Infinity) return 0.6;

  const dayMs = 86400000;
  const days = newestAge / dayMs;

  if (days < 30) return 1.0;
  if (days < 90) return 0.9;
  if (days < 180) return 0.8;
  if (days < 365) return 0.6;
  return 0.4;
}

function computeConfidence(
  impliedPrices: ImpliedPrice[],
  impliedValues: number[],
  sourceNames: string[]
): { score: number; level: string; factors: ConfidenceFactors } {
  const uniqueSources = new Set(sourceNames);
  const sourceCountFactor = computeSourceCountFactor(uniqueSources.size);
  const varianceFactor = computeVarianceFactor(impliedValues);
  const derivationFactor = computeDerivationFactor(impliedPrices);
  const recencyFactor = computeRecencyFactor(impliedPrices);

  const score =
    sourceCountFactor * 0.3 +
    varianceFactor * 0.3 +
    derivationFactor * 0.25 +
    recencyFactor * 0.15;

  const roundedScore = Math.round(score * 10000) / 10000;

  let level: string;
  if (roundedScore > 0.8) level = 'high';
  else if (roundedScore > 0.6) level = 'medium';
  else if (roundedScore > 0.4) level = 'low';
  else level = 'speculative';

  return {
    score: roundedScore,
    level,
    factors: { sourceCountFactor, varianceFactor, derivationFactor, recencyFactor },
  };
}

export async function computeP0ForEquity(equityKey: string): Promise<P0AnchorResult> {
  const parts = equityKey.split(':');
  const seriesSlug = parts[0];
  const issueNumber = parts[1] || '1';

  const claimsResult = await pool.query(
    `SELECT id, source_name, series, issue_number, variant_key, publisher, year,
            grading_company, grade::float as grade, label_modifier, price_usd::float as price_usd,
            sale_date::text as sale_date, data_type, ingested_at::text as ingested_at
     FROM graded_price_claims
     WHERE LOWER(REPLACE(series, ' ', '-')) = $1
       AND issue_number = $2
       AND claim_status IN ('validated', 'pending')
       AND price_usd > 0
     ORDER BY ingested_at DESC`,
    [seriesSlug, issueNumber]
  );

  const claims: GradedClaim[] = claimsResult.rows.map(r => ({
    id: r.id,
    sourceName: r.source_name,
    series: r.series,
    issueNumber: r.issue_number,
    variantKey: r.variant_key || 'standard',
    publisher: r.publisher || 'Unknown',
    year: r.year || 0,
    gradingCompany: r.grading_company || 'cgc',
    grade: r.grade,
    labelModifier: r.label_modifier || 'universal',
    priceUsd: r.price_usd,
    saleDate: r.sale_date,
    dataType: r.data_type || 'fmv',
    ingestedAt: r.ingested_at,
  }));

  if (claims.length === 0) {
    throw new Error(`No graded price claims found for equity ${equityKey}`);
  }

  const impliedPrices = claims.map(computeImplied98).filter(p => p.implied98 > 0);

  if (impliedPrices.length === 0) {
    throw new Error(`All implied prices are zero for equity ${equityKey}`);
  }

  const impliedValues = impliedPrices.map(p => p.implied98);
  const p0Value = Math.round(computeMedian(impliedValues) * 100) / 100;

  const sourceNames = impliedPrices.map(p => p.sourceName);
  const uniqueSourceNames = [...new Set(sourceNames)];

  const { score, level, factors } = computeConfidence(impliedPrices, impliedValues, sourceNames);

  const bestDirect = impliedPrices.find(
    p => p.originalGrade === 9.8 && p.gradingCompany === 'cgc' && p.labelModifier === 'universal'
  );
  const bestHighGrade = impliedPrices.reduce((best, p) => {
    if (!best || p.originalGrade > best.originalGrade) return p;
    return best;
  }, null as ImpliedPrice | null);

  const bestAvailable = bestDirect || bestHighGrade;

  let derivationMethod: string;
  if (bestDirect) {
    derivationMethod = 'direct_cgc_98';
  } else if (bestHighGrade && bestHighGrade.originalGrade >= 9.4) {
    derivationMethod = `back_derived_from_${bestHighGrade.originalGrade}`;
  } else {
    derivationMethod = 'back_derived_from_lower_grades';
  }

  const mean = impliedValues.reduce((a, b) => a + b, 0) / impliedValues.length;
  const variance = impliedValues.reduce((sum, v) => sum + (v - mean) ** 2, 0) / impliedValues.length;
  const medianVariance = Math.round(Math.sqrt(variance) * 10000) / 10000;

  const sampleClaim = claims[0];
  const era = sampleClaim.year ? detectEra(sampleClaim.year) : 'modern';

  const staleDays = impliedPrices.reduce((min, p) => {
    if (!p.saleDate) return min;
    const age = Math.floor((Date.now() - new Date(p.saleDate).getTime()) / 86400000);
    return Math.min(min, age);
  }, 999);

  await pool.query(
    `UPDATE p0_anchors SET is_current = false WHERE equity_key = $1 AND is_current = true`,
    [equityKey]
  );

  const insertResult = await pool.query(
    `INSERT INTO p0_anchors 
     (equity_key, series, issue_number, variant_key, publisher, year, era,
      p0_value, derivation_method, best_available_grade, best_available_price,
      best_available_company, back_derivation_chain, source_count, source_names,
      median_variance, confidence_score, confidence_level, confidence_factors,
      staleness_days, is_current, approved_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, true, 'p0_engine')
     RETURNING id`,
    [
      equityKey,
      sampleClaim.series,
      sampleClaim.issueNumber,
      sampleClaim.variantKey,
      sampleClaim.publisher,
      sampleClaim.year || null,
      era,
      p0Value,
      derivationMethod,
      bestAvailable?.originalGrade || null,
      bestAvailable?.originalPrice || null,
      bestAvailable?.gradingCompany || null,
      JSON.stringify(impliedPrices),
      uniqueSourceNames.length,
      uniqueSourceNames,
      medianVariance,
      score,
      level,
      JSON.stringify(factors),
      staleDays < 999 ? staleDays : null,
    ]
  );

  const anchorId = insertResult.rows[0].id;

  console.log(
    `[P0-ENGINE] Computed P₀=$${p0Value} for ${equityKey} ` +
    `(${derivationMethod}, confidence=${level}/${score}, sources=${uniqueSourceNames.length})`
  );

  return {
    equityKey,
    p0Value,
    derivationMethod,
    bestAvailableGrade: bestAvailable?.originalGrade || null,
    bestAvailablePrice: bestAvailable?.originalPrice || null,
    bestAvailableCompany: bestAvailable?.gradingCompany || null,
    backDerivationChain: impliedPrices,
    sourceCount: uniqueSourceNames.length,
    sourceNames: uniqueSourceNames,
    medianVariance,
    confidenceScore: score,
    confidenceLevel: level,
    confidenceFactors: factors,
    anchorId,
  };
}

export async function computeP0BatchFromClaims(): Promise<{ computed: number; errors: number }> {
  let computed = 0;
  let errors = 0;

  const equitiesResult = await pool.query(
    `SELECT DISTINCT 
       LOWER(REPLACE(series, ' ', '-')) || ':' || issue_number as equity_key
     FROM graded_price_claims
     WHERE claim_status IN ('validated', 'pending')
       AND price_usd > 0
     ORDER BY equity_key`
  );

  console.log(`[P0-ENGINE] Processing ${equitiesResult.rows.length} equities with graded price claims`);

  for (const row of equitiesResult.rows) {
    try {
      await computeP0ForEquity(row.equity_key);
      computed++;
    } catch (err: any) {
      errors++;
      console.error(`[P0-ENGINE] Error computing P₀ for ${row.equity_key}: ${err.message}`);
    }
  }

  console.log(`[P0-ENGINE] Batch complete: ${computed} computed, ${errors} errors`);
  return { computed, errors };
}

export async function getCurrentP0(equityKey: string): Promise<number | null> {
  const result = await pool.query(
    `SELECT p0_value::float as p0_value FROM p0_anchors WHERE equity_key = $1 AND is_current = true LIMIT 1`,
    [equityKey]
  );
  return result.rows.length > 0 ? result.rows[0].p0_value : null;
}
