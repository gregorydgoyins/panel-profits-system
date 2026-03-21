import type { PPPriceObservation, PPCanonicalInstrument } from '../canonical/pp_types';

// ── Note on Volatility Proxy ───────────────────────────────────────────────────
// Time-series volatility is not available from vendor aggregate feeds.
// Normalized Ladder Dispersion (grade-price stddev / mean) is used as the
// honest single-snapshot proxy. This is documented in all report outputs.
// ─────────────────────────────────────────────────────────────────────────────

const CANONICAL_GRADE_TIERS = ['0.0', '4.0', '6.0', '8.0', '9.2', '9.8'];

export function computeLiquidityDepthRatio(observations: PPPriceObservation[]): number {
  if (observations.length === 0) return 0;
  const presentTiers = new Set(observations.map(o => o.condition_grade));
  const liquidCount = CANONICAL_GRADE_TIERS.filter(g => presentTiers.has(g)).length;
  return liquidCount / CANONICAL_GRADE_TIERS.length;
}

export function computeGradeEntropy(observations: PPPriceObservation[]): number {
  if (observations.length === 0) return 0;
  const total = observations.length;
  const tierCounts: Record<string, number> = {};
  for (const obs of observations) {
    tierCounts[obs.condition_grade] = (tierCounts[obs.condition_grade] || 0) + 1;
  }
  let entropy = 0;
  for (const count of Object.values(tierCounts)) {
    const p = count / total;
    if (p > 0) entropy -= p * Math.log2(p);
  }
  return entropy;
}

export function computeNormalizedLadderDispersion(observations: PPPriceObservation[]): number {
  if (observations.length < 2) return 0;
  const prices = observations.map(o => o.observed_price_usd);
  const mean = prices.reduce((a, b) => a + b, 0) / prices.length;
  if (mean === 0) return 0;
  const variance = prices.reduce((sum, p) => sum + Math.pow(p - mean, 2), 0) / prices.length;
  return Math.sqrt(variance) / mean;
}

export function computeDeadMarketRatio(instruments: PPCanonicalInstrument[]): number {
  if (instruments.length === 0) return 0;
  const dead = instruments.filter(i => i.transaction_count === 0).length;
  return dead / instruments.length;
}

export function computeSalesCadenceProxy(instruments: PPCanonicalInstrument[]): number {
  if (instruments.length === 0) return 0;
  const counts = instruments.map(i => i.transaction_count).sort((a, b) => a - b);
  const mid = Math.floor(counts.length / 2);
  return counts[mid];
}

export function computeMeanObservedGrades(instruments: PPCanonicalInstrument[]): number {
  if (instruments.length === 0) return 0;
  const total = instruments.reduce((sum, i) => sum + i.observed_grade_count, 0);
  return total / instruments.length;
}

export function computePriceFloor(instruments: PPCanonicalInstrument[]): number {
  const authPrices = instruments
    .flatMap(i => i.price_observations)
    .filter(o => o.condition_grade === '8.0' && o.observed_price_usd > 0)
    .map(o => o.observed_price_usd)
    .sort((a, b) => a - b);
  if (authPrices.length === 0) return 0;
  return authPrices[Math.floor(authPrices.length / 2)];
}

export function computeMeanGradeEntropy(instruments: PPCanonicalInstrument[]): number {
  if (instruments.length === 0) return 0;
  const total = instruments.reduce(
    (sum, i) => sum + computeGradeEntropy(i.price_observations), 0
  );
  return total / instruments.length;
}

export function computeMedianNormalizedDispersion(instruments: PPCanonicalInstrument[]): number {
  if (instruments.length === 0) return 0;
  const dispersions = instruments
    .map(i => computeNormalizedLadderDispersion(i.price_observations))
    .sort((a, b) => a - b);
  return dispersions[Math.floor(dispersions.length / 2)];
}

export function computeLiquidInstrumentPct(instruments: PPCanonicalInstrument[]): number {
  if (instruments.length === 0) return 0;
  const liquid = instruments.filter(i => i.observed_grade_count >= 4).length;
  return (liquid / instruments.length) * 100;
}
