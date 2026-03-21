// ═══════════════════════════════════════════════════════════════════════════════
//  PANEL PROFITS — CANONICAL ERA DEFINITIONS
//  Single source of truth for all temporal classification in the system.
//
//  TWO-LAYER MODEL:
//
//  OriginEra      — derived from series first-issue year; stored once at series
//                   level (pp_series.origin_era); drives franchise gravity and
//                   brand persistence only.
//                   NEVER drives liquidity, volatility, or scarcity math.
//
//  ProductionAge  — derived from individual issue publication year; stored per
//                   issue (pp_issues.production_age); drives ALL market physics:
//                   liquidity, volatility, spread, scarcity, census modeling.
//                   ProductionAge IS the structural regime. No third concept.
//
//  No other file in this project may declare era types or year boundary logic.
// ═══════════════════════════════════════════════════════════════════════════════

export type OriginEra =
  | 'platinum'
  | 'golden'
  | 'atomic'
  | 'silver'
  | 'bronze'
  | 'copper'
  | 'modern'
  | 'independent'
  | 'postmodern';

export type ProductionAge =
  | 'platinum'
  | 'golden'
  | 'atomic'
  | 'silver'
  | 'bronze'
  | 'copper'
  | 'modern'
  | 'independent'
  | 'postmodern';

// ── Epoch boundaries (constitutional — do not change without canon review) ────
// platinum:    year < 1938
// golden:      year <= 1945
// atomic:      year <= 1955
// silver:      year <= 1969
// bronze:      year <= 1983
// copper:      year <= 1991
// modern:      year <= 2003
// independent: year <= 2016
// postmodern:  year > 2016

/**
 * resolveOriginEra — call once per series using the series first-issue year.
 * Result stored at series level (pp_series.origin_era), inherited by all issues.
 * Drives franchise gravity multipliers only — never liquidity or pricing math.
 */
export function resolveOriginEra(seriesFirstIssueYear: number): OriginEra {
  if (seriesFirstIssueYear < 1938)  return 'platinum';
  if (seriesFirstIssueYear <= 1945) return 'golden';
  if (seriesFirstIssueYear <= 1955) return 'atomic';
  if (seriesFirstIssueYear <= 1969) return 'silver';
  if (seriesFirstIssueYear <= 1983) return 'bronze';
  if (seriesFirstIssueYear <= 1991) return 'copper';
  if (seriesFirstIssueYear <= 2003) return 'modern';
  if (seriesFirstIssueYear <= 2016) return 'independent';
  return 'postmodern';
}

/**
 * resolveProductionAge — call per issue using that issue's publication year.
 * Result stored at issue level (pp_issues.production_age).
 * Drives all market physics. This IS the structural regime — no separate concept.
 */
export function resolveProductionAge(issueYear: number): ProductionAge {
  if (issueYear < 1938)  return 'platinum';
  if (issueYear <= 1945) return 'golden';
  if (issueYear <= 1955) return 'atomic';
  if (issueYear <= 1969) return 'silver';
  if (issueYear <= 1983) return 'bronze';
  if (issueYear <= 1991) return 'copper';
  if (issueYear <= 2003) return 'modern';
  if (issueYear <= 2016) return 'independent';
  return 'postmodern';
}
