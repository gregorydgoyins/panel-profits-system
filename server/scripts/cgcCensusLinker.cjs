'use strict';

/**
 * CGC Census Linker
 *
 * Matches issue_census_snapshots rows to pp_issues / comic_instrument_market_artifacts by:
 *   1. Deriving a slug from pp_series.name and matching to series_slug
 *   2. Matching issue_label to pp_issues.issue_number within that work
 *   3. Year-gated: ingestion_notes year vs pp_issues.year must be within YEAR_GAP_MAX (5y)
 *   4. (Optional) Matching variant_label to comic_instrument_market_artifacts.variant_key
 *
 * Writes pf_issue_id (and pf_variant_id where matched) back to issue_census_snapshots.
 * Idempotent — skips rows that already have pf_issue_id set (unless --relink flag used).
 *
 * Flags:
 *   --relink          Re-evaluate already-linked rows
 *   --clear-mislinked Unlink rows where ingestion_notes year diverges from pp_issues.year >5y
 *   --dry-run         No writes
 *
 * NEVER writes to: comic_market_instrument_grade_prices, pf_price_history, hammer_tick_state
 *
 * Usage:
 *   node cgcCensusLinker.cjs
 *   node cgcCensusLinker.cjs --relink      # re-link even rows already linked
 *   node cgcCensusLinker.cjs --dry-run     # report matches without writing
 */

const pg   = require('pg');
const fs   = require('fs');
const path = require('path');

const RELINK          = process.argv.includes('--relink');
const DRY_RUN         = process.argv.includes('--dry-run');
const CLEAR_MISLINKED = process.argv.includes('--clear-mislinked');

// Maximum year gap between census ingestion_notes year and pp_issues.year
// before we refuse the link.  5 years handles typical data slop; more than
// that and it's definitively a different series sharing a slug.
const YEAR_GAP_MAX = 5;

if (!process.env.SUPABASE_POOLER_URL) {
  console.error('SUPABASE_POOLER_URL not set. Aborting.');
  process.exit(1);
}

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 5,
});

const REPORTS_DIR = path.resolve(__dirname, '../../reports');
if (!fs.existsSync(REPORTS_DIR)) fs.mkdirSync(REPORTS_DIR, { recursive: true });

// ── Series alias map ──────────────────────────────────────────────────────────
// Maps a pp_series-derived slug to ADDITIONAL CGC census slugs to try.
// Handles cases where CGC uses a different series name than pp_series.
// "Hulk" (pp_series silver) → classic run lives under "incredible-hulk" in CGC.
// "Thor" also has a "mighty-thor" alias in some CGC records.
const SERIES_ALIASES = {
  'hulk':                ['incredible-hulk', 'incredible-hulks'],
  'incredible-hulk':     ['hulk', 'incredible-hulks'],
  'incredible-hulks':    ['incredible-hulk', 'hulk'],
  'mighty-thor':         ['thor'],
  'thor':                ['mighty-thor'],
  'iron-man':            ['invincible-iron-man'],
  'invincible-iron-man': ['iron-man'],
};

// ── Slug normalization ────────────────────────────────────────────────────────
function toSlug(name) {
  return name.toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

// Generate all slug candidates for a pp_series name:
//   - base slug
//   - strip leading "the-" (CGC often omits it)
//   - any SERIES_ALIASES entries
function slugCandidates(name) {
  const base   = toSlug(name);
  const noThe  = base.startsWith('the-') ? base.slice(4) : null;
  const core   = noThe ? [base, noThe] : [base];
  const aliases = [];
  for (const s of core) {
    if (SERIES_ALIASES[s]) aliases.push(...SERIES_ALIASES[s]);
  }
  // Deduplicate while preserving order
  return [...new Set([...core, ...aliases])];
}

// ── Issue number normalization ────────────────────────────────────────────────
// CGC stores plain decimal numbers: "1", "107", "700", "0"
// pp_issues.issue_number may have leading zeros or other quirks.
function normalizeIssueNum(n) {
  if (n == null) return '';
  const s = String(n).trim().toLowerCase();
  // Strip leading zeros before a digit (e.g. "007" → "7"), but preserve "0" alone
  return s.replace(/^0+(\d)/, '$1');
}

// ── Load all pp_series + pp_issues into memory ─────────────────────────────────

async function buildWorkIndex() {
  const { rows: works } = await pool.query(`
    SELECT w.id, w.name, w.publisher, w.origin_era,
           COUNT(i.id) AS issue_count
    FROM pp_series w
    LEFT JOIN pp_issues i ON i.work_id = w.id
    GROUP BY w.id, w.name, w.publisher, w.origin_era
    ORDER BY issue_count DESC
  `);

  // slug → works array (sorted by issue_count desc)
  const slugToWorks = {};
  for (const w of works) {
    for (const slug of slugCandidates(w.name)) {
      if (!slugToWorks[slug]) slugToWorks[slug] = [];
      slugToWorks[slug].push(w);
    }
  }

  return slugToWorks;
}

async function buildIssueIndex(workIds) {
  if (!workIds.length) return {};
  const { rows: issues } = await pool.query(`
    SELECT id, work_id, issue_number, year
    FROM pp_issues
    WHERE work_id = ANY($1::varchar[])
  `, [workIds]);

  // {workId}:{normalizedIssueNumber} → { id, year }
  const index = {};
  for (const iss of issues) {
    const key = `${iss.work_id}:${normalizeIssueNum(iss.issue_number)}`;
    if (!index[key]) index[key] = { id: iss.id, year: iss.year ? parseInt(iss.year, 10) : null };
  }
  return index;
}

async function buildVariantIndex(issueIds) {
  if (!issueIds.length) return {};
  const { rows: variants } = await pool.query(`
    SELECT id, issue_id, variant_key
    FROM comic_instrument_market_artifacts
    WHERE issue_id = ANY($1::text[])
  `, [issueIds]);

  const index = {};
  for (const v of variants) {
    const key = `${v.issue_id}:${(v.variant_key || '').toLowerCase().trim()}`;
    if (!index[key]) index[key] = v.id;
  }
  return index;
}

// ── Parse publication year from ingestion_notes ───────────────────────────────
// ingestion_notes format: "researchGroupID=XXXX;pub=Marvel Comics;year=2007;issueDate=10/07"
function parseCensusYear(ingestionNotes) {
  if (!ingestionNotes) return null;
  const m = ingestionNotes.match(/year=(\d{4})/);
  return m ? parseInt(m[1], 10) : null;
}

// ── Disambiguation: try ALL candidate works, return best year-gated issue match
// Year-gating: if ingestion_notes carries a year, only accept a pp_issues match
// when the publication years are within YEAR_GAP_MAX. This prevents "Thor #2 (2007)"
// census data from linking to a phantom "Thor #2 (1966)" pp_issues record —
// because the Thor standalone series began at #126 in 1966 and the low-numbered
// issues only exist in modern relaunches.
// Falls back to any match if neither side has a year (old data without ingestion_notes).
function findIssueInCandidates(candidates, issueLabel, issueIndex, censusYear) {
  const norm = normalizeIssueNum(issueLabel);
  for (const work of candidates) {
    const key = `${work.id}:${norm}`;
    const entry = issueIndex[key];
    if (!entry) continue;

    // If both sides have years, enforce proximity
    if (censusYear && entry.year) {
      const gap = Math.abs(censusYear - entry.year);
      if (gap > YEAR_GAP_MAX) continue; // definitively a different series
    }

    return { issueId: entry.id, work };
  }
  return null;
}

// ── Main linkage logic ────────────────────────────────────────────────────────

async function main() {
  console.log('='.repeat(60));
  console.log('CGC CENSUS LINKER');
  console.log('NO WRITES TO: comic_market_instrument_grade_prices, pf_price_history, hammer_tick_state');
  console.log('='.repeat(60));
  if (DRY_RUN) console.log('** DRY RUN MODE — no writes **');
  if (RELINK)  console.log('** RELINK MODE — re-linking existing rows **');
  if (CLEAR_MISLINKED) console.log('** CLEAR-MISLINKED MODE — will unlink year-diverged rows **');
  console.log('');

  // ── CLEAR-MISLINKED pass: unlink census rows where the ingestion_notes year
  //    diverges from pp_issues.year by more than YEAR_GAP_MAX years.
  //    This cleans up historical bad links (e.g. Thor 2007 census → Thor 1966 issue).
  if (CLEAR_MISLINKED) {
    console.log(`Scanning for mislinked rows (year divergence > ${YEAR_GAP_MAX}y)...`);
    const { rows: mislinked } = await pool.query(`
      SELECT ics.id,
             ics.series_slug,
             ics.issue_label,
             ics.ingestion_notes,
             ics.pf_issue_id,
             i.year AS issue_year,
             CAST(substring(ics.ingestion_notes FROM 'year=([0-9]{4})') AS INTEGER) AS census_year
      FROM issue_census_snapshots ics
      JOIN pp_issues i ON i.id = ics.pf_issue_id
      WHERE ics.pf_issue_id IS NOT NULL
        AND ics.ingestion_notes LIKE '%year=%'
        AND substring(ics.ingestion_notes FROM 'year=([0-9]{4})') IS NOT NULL
        AND ABS(
          CAST(substring(ics.ingestion_notes FROM 'year=([0-9]{4})') AS INTEGER)
          - i.year
        ) > ${YEAR_GAP_MAX}
    `);
    console.log(`  Found ${mislinked.length} mislinked rows to clear`);
    if (mislinked.length > 0 && !DRY_RUN) {
      const ids = mislinked.map(r => r.id);
      const CHUNK = 200;
      let cleared = 0;
      for (let i = 0; i < ids.length; i += CHUNK) {
        const chunk = ids.slice(i, i + CHUNK);
        await pool.query(
          `UPDATE issue_census_snapshots SET pf_issue_id = NULL WHERE id = ANY($1::uuid[])`,
          [chunk]
        );
        cleared += chunk.length;
        process.stdout.write(`  Cleared ${cleared}/${ids.length}\r`);
      }
      console.log(`\n  Done — ${cleared} rows unlinked`);
      // Log a sample for the report
      mislinked.slice(0, 5).forEach(r =>
        console.log(`  UNLINKED: ${r.series_slug} #${r.issue_label} censusYear:${r.census_year} issueYear:${r.issue_year}`)
      );
    } else if (DRY_RUN && mislinked.length > 0) {
      console.log('  DRY RUN — would unlink:');
      mislinked.slice(0, 10).forEach(r =>
        console.log(`  ${r.series_slug} #${r.issue_label} censusYear:${r.census_year} issueYear:${r.issue_year}`)
      );
    }
    await pool.end();
    return;
  }

  const whereClause = RELINK ? '' : 'WHERE pf_issue_id IS NULL';
  const { rows: censusRows } = await pool.query(`
    SELECT id, series_slug, publisher_slug, issue_label, variant_label, is_variant_row,
           ingestion_notes
    FROM issue_census_snapshots
    ${whereClause}
    ORDER BY series_slug, issue_label
  `);

  console.log(`Census rows to process: ${censusRows.length}`);
  if (censusRows.length === 0) {
    console.log('Nothing to link. Run with --relink to force re-linking.');
    await pool.end();
    return;
  }

  console.log('Building pp_series slug index…');
  const slugToWorks = await buildWorkIndex();
  console.log(`  ${Object.keys(slugToWorks).length} unique slugs indexed`);

  // Discover which works are candidates across all unique series slugs
  const uniqueSeries = [...new Set(censusRows.map(r => r.series_slug))];
  const candidateWorkIds = new Set();
  const seriesWorkMap = {};

  for (const slug of uniqueSeries) {
    const candidates = slugToWorks[slug] || [];
    if (candidates.length === 0) {
      seriesWorkMap[slug] = null;
      continue;
    }
    seriesWorkMap[slug] = candidates;
    candidates.forEach(w => candidateWorkIds.add(w.id));
  }

  console.log(`\nSeries slugs in census: ${uniqueSeries.length}`);
  for (const slug of uniqueSeries) {
    const candidates = seriesWorkMap[slug];
    console.log(`  ${slug}: ${candidates ? candidates.length + ' work(s) found' : 'NO MATCH'}`);
  }

  console.log('\nBuilding pp_issues index…');
  const issueIndex = await buildIssueIndex([...candidateWorkIds]);
  console.log(`  ${Object.keys(issueIndex).length} issues indexed`);

  const stats = {
    total: censusRows.length,
    issueLinked: 0,
    variantLinked: 0,
    noSeriesMatch: 0,
    noIssueMatch: 0,
    yearGated: 0,
    unmatched: [],
  };

  const updates = [];

  for (const row of censusRows) {
    const candidates = seriesWorkMap[row.series_slug];
    if (!candidates) {
      stats.noSeriesMatch++;
      stats.unmatched.push({ id: row.id, reason: 'no_series_match', series_slug: row.series_slug });
      continue;
    }

    // Extract publication year from ingestion_notes for year-gated matching
    const censusYear = parseCensusYear(row.ingestion_notes);

    // Try ALL candidate works — first year-compatible issue match wins
    const match = findIssueInCandidates(candidates, row.issue_label, issueIndex, censusYear);

    if (!match) {
      // Distinguish year-gated rejections from true no-issue cases
      const normLabel = normalizeIssueNum(row.issue_label);
      const hasAnyIssue = candidates.some(w => issueIndex[`${w.id}:${normLabel}`]);
      if (hasAnyIssue && censusYear) {
        stats.yearGated++;
        stats.unmatched.push({
          id: row.id,
          reason: 'year_gated',
          series_slug: row.series_slug,
          issue_label: row.issue_label,
          census_year: censusYear,
          candidates: candidates.map(w => {
            const e = issueIndex[`${w.id}:${normLabel}`];
            return `${w.name}(issueYear:${e ? e.year : '?'})`;
          }).join(', '),
        });
      } else {
        stats.noIssueMatch++;
        stats.unmatched.push({
          id: row.id,
          reason: 'no_issue_match',
          series_slug: row.series_slug,
          issue_label: row.issue_label,
          candidates: candidates.map(w => `${w.name}(${w.origin_era})`).join(', '),
        });
      }
      continue;
    }

    updates.push({ censusId: row.id, issueId: match.issueId, variantId: null });
    stats.issueLinked++;
  }

  console.log(`\nReady to link: ${updates.length} issue matches, ${stats.noSeriesMatch} no-series, ${stats.noIssueMatch} no-issue, ${stats.yearGated} year-gated`);

  if (!DRY_RUN && updates.length > 0) {
    const CHUNK = 100;
    for (let i = 0; i < updates.length; i += CHUNK) {
      const chunk = updates.slice(i, i + CHUNK);
      for (const u of chunk) {
        await pool.query(
          `UPDATE issue_census_snapshots SET pf_issue_id = $1 WHERE id = $2`,
          [u.issueId, u.censusId]
        );
      }
      process.stdout.write(`  Updated ${Math.min(i + CHUNK, updates.length)}/${updates.length}\r`);
    }
    console.log(`\nDone — ${stats.issueLinked} rows updated with pf_issue_id.`);

    const { rows: verify } = await pool.query(
      `SELECT COUNT(*) linked FROM issue_census_snapshots WHERE pf_issue_id IS NOT NULL`
    );
    console.log(`  DB now has ${verify[0].linked} linked rows.`);
  } else if (DRY_RUN) {
    console.log('DRY RUN — no writes made.');
    console.log('Sample matches:');
    updates.slice(0, 10).forEach(u => console.log(' ', u));
  }

  const report = {
    runAt:         new Date().toISOString(),
    dryRun:        DRY_RUN,
    relink:        RELINK,
    stats,
    unmatchedSample: stats.unmatched.slice(0, 50),
  };
  const reportPath = path.join(REPORTS_DIR, 'cgc_census_linker_report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`\nReport written: ${reportPath}`);

  console.log('\n' + '='.repeat(60));
  console.log(`SUMMARY`);
  console.log(`  Total rows:       ${stats.total}`);
  console.log(`  Issue linked:     ${stats.issueLinked}`);
  console.log(`  Year-gated:       ${stats.yearGated}  ← correct series exists but year mismatch`);
  console.log(`  No series match:  ${stats.noSeriesMatch}`);
  console.log(`  No issue match:   ${stats.noIssueMatch}`);
  const matchRate = stats.total > 0 ? ((stats.issueLinked / stats.total) * 100).toFixed(1) : 0;
  console.log(`  Match rate:       ${matchRate}%`);
  console.log('='.repeat(60));

  await pool.end();
}

main().catch(err => { console.error('FATAL:', err.message); process.exit(1); });
