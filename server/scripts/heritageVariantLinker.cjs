'use strict';

/**
 * Heritage Variant Linker
 * ───────────────────────
 * Parses Heritage auction source_urls in pf_sale_records to extract
 * series name, issue number, and year from the URL slug, then matches
 * each record to a comic_instrument_market_artifacts row via pp_issues.
 *
 * Chain enforced: pf_sale_records.variant_id → comic_instrument_market_artifacts.id → canonical_instruments
 *
 * Writes only pf_sale_records.variant_id.
 * Run in DRY_RUN mode first to inspect matches.
 *
 * Usage:
 *   node server/scripts/heritageVariantLinker.cjs [--dry-run]
 */

const pg      = require('pg');
const path    = require('path');
const fs      = require('fs');

const DRY_RUN = process.argv.includes('--dry-run');
const REPORTS_DIR = path.join(__dirname, '../../reports');

if (!process.env.SUPABASE_POOLER_URL) {
  console.error('SUPABASE_POOLER_URL not set'); process.exit(1);
}

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 3,
});

// ── URL slug parser ────────────────────────────────────────────────────────
// Heritage slug pattern: {series-slug}-{issue}-{publisher}-{year}-cgc-...
// e.g. "detective-comics-1-dc-1937-cgc-fn-65-..."
// e.g. "mickey-mouse-1-whitman-1932-cgc-..."
// e.g. "detective-comics-10-mile-high-pedigree-dc-1937-cgc-..."

const PUBLISHER_TOKENS = new Set([
  'dc','ec','acg','mlj','fawcett','timely','marvel','dell','gold-key',
  'whitman','street','fiction','better','standard','parents','king',
  'quality','hillman','nedor','avon','ziff','gleason','holyoke','fox',
  'chesler','columbia','prize','harvey','lev-gleason','publishing','comics',
  'magazine','press','publications','inc',
]);

function parseSlug(url) {
  // Extract path segment after /itm/{era}/{category}/
  const m = url?.match(/\/itm\/[^/]+\/[^/]+\/([^/]+)\/a\//);
  if (!m) return null;
  const slug = m[1];
  const parts = slug.split('-');

  // Find the year (4-digit 19xx or 20xx) — anchor point for parsing
  let yearIdx = -1;
  let year = null;
  for (let i = parts.length - 1; i >= 0; i--) {
    if (/^(18|19|20)\d{2}$/.test(parts[i])) {
      yearIdx = i;
      year = parseInt(parts[i], 10);
      break;
    }
  }
  if (yearIdx === -1) return null;

  // The segment before the year contains: {series_tokens}-{issue_number}-{publisher_token(s)}
  // Work backwards from yearIdx-1 to find publisher tokens, then issue number, then series
  const beforeYear = parts.slice(0, yearIdx);

  // Strip known publisher tokens from the right of beforeYear
  let pubEnd = beforeYear.length;
  while (pubEnd > 0 && PUBLISHER_TOKENS.has(beforeYear[pubEnd - 1])) {
    pubEnd--;
  }
  // Also strip short alpha tokens right before year (dc, ec, mlj, etc.) not in our set
  if (pubEnd > 0 && /^[a-z]{1,5}$/.test(beforeYear[pubEnd - 1]) && !/^\d+$/.test(beforeYear[pubEnd - 1])) {
    pubEnd--;
  }

  // After stripping publisher, find the last numeric token = issue number
  let issueNum = null;
  let issueIdx = -1;
  for (let i = pubEnd - 1; i >= 0; i--) {
    if (/^\d+$/.test(beforeYear[i])) {
      issueNum = parseInt(beforeYear[i], 10);
      issueIdx = i;
      break;
    }
  }
  if (issueNum === null) return null;

  // Series is everything before the issue number
  const seriesTokens = beforeYear.slice(0, issueIdx);
  if (seriesTokens.length === 0) return null;

  const seriesSlug = seriesTokens.join('-');
  const seriesName = seriesTokens.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  return { seriesSlug, seriesName, issueNum, year };
}

// ── Similarity helper ──────────────────────────────────────────────────────
// Normalize a series name for fuzzy comparison
function normSeries(s) {
  return s.toLowerCase()
    .replace(/\bthe\b/g, '')
    .replace(/\bcomics?\b/g, '')
    .replace(/\bfunnies\b/g, '')
    .replace(/[^a-z0-9]+/g, '')
    .trim();
}

// Simple character overlap ratio
function similarity(a, b) {
  const na = normSeries(a), nb = normSeries(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (na.includes(nb) || nb.includes(na)) return 0.9;
  // Count common chars (bag of chars)
  const setA = new Map(), setB = new Map();
  for (const c of na) setA.set(c, (setA.get(c) || 0) + 1);
  for (const c of nb) setB.set(c, (setB.get(c) || 0) + 1);
  let common = 0;
  for (const [c, cnt] of setA) common += Math.min(cnt, setB.get(c) || 0);
  return (2 * common) / (na.length + nb.length);
}

// ── Main ───────────────────────────────────────────────────────────────────
async function run() {
  console.log('═══════════════════════════════════════════════');
  console.log('  HERITAGE VARIANT LINKER');
  console.log(`  Mode: ${DRY_RUN ? 'DRY RUN' : 'LIVE WRITE'}`);
  console.log('═══════════════════════════════════════════════\n');

  // Load all pp_issues with their base_issue comic_instrument_market_artifacts (joined to pp_series for series name)
  const { rows: issues } = await pool.query(`
    SELECT
      pi.id                                AS issue_id,
      pw.name                              AS series_name,
      pi.issue_number,
      NULLIF(regexp_replace(pi.issue_number, '[^0-9]', '', 'g'), '')::int AS issue_number_int,
      pi.year,
      v.id            AS variant_id
    FROM pp_issues pi
    JOIN pp_series pw   ON pw.id = pi.work_id
    JOIN comic_instrument_market_artifacts v ON v.issue_id = pi.id AND v.artifact_type = 'base_issue'
    WHERE pi.year IS NOT NULL
    ORDER BY pi.year, pw.name
  `);
  console.log(`Loaded ${issues.length} pp_issues with base_issue variants`);

  // Load unlinked Heritage records
  const { rows: sales } = await pool.query(`
    SELECT id, source_url
    FROM pf_sale_records
    WHERE venue = 'heritage' AND variant_id IS NULL
  `);
  console.log(`Heritage records to link: ${sales.length}\n`);

  const stats = { parsed: 0, matched: 0, ambiguous: 0, unmatched: 0, parseError: 0 };
  const matchLog = [];
  const noMatchLog = [];
  const updates = []; // { id, variant_id }

  for (const sale of sales) {
    const parsed = parseSlug(sale.source_url);
    if (!parsed) {
      stats.parseError++;
      continue;
    }
    stats.parsed++;

    const { seriesName, issueNum, year } = parsed;

    // Find candidates: exact issue_number + year ± 2
    const candidates = issues.filter(iss =>
      iss.issue_number_int === issueNum &&
      Math.abs((iss.year || 0) - year) <= 2
    );

    if (candidates.length === 0) {
      stats.unmatched++;
      noMatchLog.push({ url: sale.source_url.slice(0, 80), series: seriesName, issue: issueNum, year });
      continue;
    }

    // Score candidates by series name similarity
    const scored = candidates.map(c => ({
      ...c,
      score: similarity(seriesName, c.series_name),
    })).sort((a, b) => b.score - a.score);

    const best = scored[0];
    const secondBest = scored[1];

    // Require similarity threshold — 0.80 eliminates bag-of-chars false positives
    // while preserving exact and near-exact series name matches
    if (best.score < 0.80) {
      stats.unmatched++;
      noMatchLog.push({ url: sale.source_url.slice(0, 80), series: seriesName, issue: issueNum, year, bestMatch: best.series_name, bestScore: best.score.toFixed(2) });
      continue;
    }

    // Require clear winner (no ambiguity)
    if (secondBest && secondBest.score >= best.score - 0.05) {
      stats.ambiguous++;
      continue;
    }

    stats.matched++;
    updates.push({ id: sale.id, variant_id: best.variant_id });
    matchLog.push({
      heritage_series: seriesName,
      issue: issueNum,
      year,
      matched_series: best.series_name,
      matched_year: best.year,
      score: best.score.toFixed(2),
      variant_id: best.variant_id,
    });
  }

  console.log('── Parse results ──────────────────────────────────────────');
  console.log(`  Records:     ${sales.length}`);
  console.log(`  Parsed OK:   ${stats.parsed}`);
  console.log(`  Parse error: ${stats.parseError}`);
  console.log(`  Matched:     ${stats.matched}`);
  console.log(`  Ambiguous:   ${stats.ambiguous}`);
  console.log(`  No match:    ${stats.unmatched}\n`);

  if (matchLog.length > 0) {
    console.log('── Sample matches ─────────────────────────────────────────');
    matchLog.slice(0, 10).forEach(m =>
      console.log(`  "${m.heritage_series} #${m.issue} (${m.year})" → "${m.matched_series} #${m.issue} (${m.matched_year})" score:${m.score}`)
    );
    console.log();
  }

  if (noMatchLog.length > 0) {
    console.log('── Sample unmatched ───────────────────────────────────────');
    noMatchLog.slice(0, 8).forEach(m =>
      console.log(`  "${m.series} #${m.issue} (${m.year})"${m.bestMatch ? ` — closest: "${m.bestMatch}" (${m.bestScore})` : ''}`)
    );
    console.log();
  }

  // Write updates
  if (!DRY_RUN && updates.length > 0) {
    console.log(`Writing ${updates.length} variant_id links to pf_sale_records...`);
    let written = 0;
    for (const u of updates) {
      await pool.query(
        `UPDATE pf_sale_records SET variant_id = $1 WHERE id = $2`,
        [u.variant_id, u.id]
      );
      written++;
    }
    console.log(`  ✓ ${written} records updated`);
  } else if (DRY_RUN) {
    console.log(`[DRY RUN] Would write ${updates.length} variant_id links`);
  }

  // Write report
  const report = {
    run_at: new Date().toISOString(),
    dry_run: DRY_RUN,
    stats,
    sample_matches: matchLog.slice(0, 20),
    sample_no_match: noMatchLog.slice(0, 20),
  };
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
  const reportPath = path.join(REPORTS_DIR, 'heritage_variant_linker_report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`Report: ${reportPath}`);

  await pool.end();
}

run().catch(async err => {
  console.error('FATAL:', err.message);
  await pool.end();
  process.exit(1);
});
