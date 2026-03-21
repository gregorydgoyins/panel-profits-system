'use strict';

// ── PANEL PROFITS — CANONICAL ERA DEFINITIONS (CJS mirror) ────────────────────
// This file mirrors canonical/era_definitions.ts for CommonJS callers.
// Two-layer model: resolveOriginEra (series-level) + resolveProductionAge (issue-level).
// ProductionAge IS the structural regime. No third concept.
// ─────────────────────────────────────────────────────────────────────────────

function resolveOriginEra(seriesFirstIssueYear) {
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

function resolveProductionAge(issueYear) {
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

module.exports = { resolveOriginEra, resolveProductionAge };
