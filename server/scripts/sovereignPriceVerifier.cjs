'use strict';

/**
 * sovereignPriceVerifier.cjs
 *
 * One-time comprehensive audit of sovereign_grade assignments across all
 * priceable issues.
 *
 * PROBLEM: sovereignGradeEnricher accepts any price_cents > 0, including grades
 * that PriceCharting interpolated (no real transaction). This script enforces:
 *
 *   1. Price floor: price_cents >= 4500 ($45.00)
 *   2. Real sales evidence at that grade (ANY of):
 *        a. sales_volume > 0 on the grade price row
 *        b. A row in external_grade_evidence for this issue at this grade
 *        c. CGC census population > 0 at this grade (submitted copy = sold copy)
 *
 * Grade walk: 9.8 → 9.6 → 9.4 → 9.2 → 9.0 → 8.5 → 8.0 → 7.5 → 7.0 →
 *             6.5 → 6.0 → 5.5 → 5.0 → 4.5 → 4.0 → (stop)
 *
 * Base-copy only: variant_key IN ('standard','direct','base','regular','cover-a','cover-b')
 *
 * Flags:
 *   --dry-run       log changes without writing to DB
 *   --limit N       cap issue count
 *   --issue-id ID   audit a single issue (for debugging)
 *   --write-always  write even when grade is unchanged (forces re-stamp)
 *
 * Run:
 *   node server/scripts/sovereignPriceVerifier.cjs --dry-run --limit 500
 *   node server/scripts/sovereignPriceVerifier.cjs
 */

const pg = require('pg');

const DRY_RUN     = process.argv.includes('--dry-run');
const WRITE_ALWAYS= process.argv.includes('--write-always');
const LIMIT_ARG   = (() => { const i = process.argv.indexOf('--limit'); return i !== -1 ? parseInt(process.argv[i + 1]) : null; })();
const ISSUE_ID    = (() => { const i = process.argv.indexOf('--issue-id'); return i !== -1 ? process.argv[i + 1] : null; })();

const SOV_FLOOR_CENTS = 4500; // $45.00

// Sovereign grade walk — descending, 9.8 is start, stop at 4.0
const SOV_GRADE_WALK = [9.8, 9.6, 9.4, 9.2, 9.0, 8.5, 8.0, 7.5, 7.0, 6.5, 6.0, 5.5, 5.0, 4.5, 4.0];

// Map grade number → issue_census_snapshots column name
const GRADE_TO_CENSUS_COL = {
  9.8: 'grade_9_8', 9.6: 'grade_9_6', 9.4: 'grade_9_4', 9.2: 'grade_9_2',
  9.0: 'grade_9_0', 8.5: 'grade_8_5', 8.0: 'grade_8_0', 7.5: 'grade_7_5',
  7.0: 'grade_7_0', 6.5: 'grade_6_5', 6.0: 'grade_6_0', 5.5: 'grade_5_5',
  5.0: 'grade_5_0', 4.5: 'grade_4_5', 4.0: 'grade_4_0',
};

const BASE_VARIANT_KEYS = `('standard','direct','base','regular','cover-a','cover-b')`;
const BATCH_SIZE = 500;

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL || process.env.SUPABASE_DIRECT_URL,
  ssl: { rejectUnauthorized: false },
  max: 4,
});

// ── Data loaders ──────────────────────────────────────────────────────────────

async function loadIssues(client) {
  const whereClause = ISSUE_ID
    ? `AND pi.id = '${ISSUE_ID}'`
    : '';
  const limitClause = LIMIT_ARG ? `LIMIT ${LIMIT_ARG}` : '';

  const { rows } = await client.query(`
    SELECT
      pi.id,
      pi.sovereign_grade::float          AS current_sov_grade,
      pi.sovereign_price_cents           AS current_sov_price,
      s.name                             AS series_name,
      pi.issue_number
    FROM pp_issues pi
    JOIN pp_series s ON s.id = pi.work_id
    WHERE pi.is_priceable = true
    ${whereClause}
    ORDER BY pi.id
    ${limitClause}
  `);
  return rows;
}

// Returns map: issue_id → array of { grade: float, priceCents: int, salesVolume: int }
async function loadGradePrices(client, issueIds) {
  const { rows } = await client.query(`
    SELECT
      v.issue_id,
      gp.grade::numeric::float  AS grade,
      gp.price_cents,
      COALESCE(gp.sales_volume, 0) AS sales_volume
    FROM comic_instrument_market_artifacts v
    JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = v.id
    WHERE v.issue_id = ANY($1)
      AND v.variant_key IN ${BASE_VARIANT_KEYS}
      AND gp.grade ~ '^[0-9]'
      AND gp.grade::numeric <= 9.8
      AND gp.grade::numeric >= 4.0
      AND gp.price_cents > 0
    ORDER BY v.issue_id, gp.grade::numeric DESC
  `, [issueIds]);

  const map = {};
  for (const r of rows) {
    if (!map[r.issue_id]) map[r.issue_id] = [];
    map[r.issue_id].push({
      grade:       r.grade,
      priceCents:  r.price_cents,
      salesVolume: r.sales_volume,
    });
  }
  return map;
}

// Returns map: issue_id → Set of grade numbers with external evidence
async function loadExternalEvidence(client, issueIds) {
  const { rows } = await client.query(`
    SELECT DISTINCT issue_id, grade_numeric::float AS grade
    FROM external_grade_evidence
    WHERE issue_id = ANY($1)
      AND grade_numeric IS NOT NULL
      AND grade_numeric >= 4.0
      AND grade_numeric <= 9.8
      AND sale_price_cents >= ${SOV_FLOOR_CENTS}
  `, [issueIds]);

  const map = {};
  for (const r of rows) {
    if (!map[r.issue_id]) map[r.issue_id] = new Set();
    map[r.issue_id].add(r.grade);
  }
  return map;
}

// Returns map: issue_id → { grade → censusPopulation }
async function loadCensusPopulations(client, issueIds) {
  // Only get the most recent snapshot per issue (max snapshot_date)
  const { rows } = await client.query(`
    SELECT DISTINCT ON (pf_issue_id)
      pf_issue_id,
      grade_9_8, grade_9_6, grade_9_4, grade_9_2, grade_9_0,
      grade_8_5, grade_8_0, grade_7_5, grade_7_0, grade_6_5,
      grade_6_0, grade_5_5, grade_5_0, grade_4_5, grade_4_0
    FROM issue_census_snapshots
    WHERE pf_issue_id = ANY($1)
      AND pf_variant_id IS NULL
    ORDER BY pf_issue_id, snapshot_date DESC
  `, [issueIds]);

  const map = {};
  for (const r of rows) {
    const gradeMap = {};
    for (const [grade, col] of Object.entries(GRADE_TO_CENSUS_COL)) {
      const pop = r[col];
      if (pop !== null && pop !== undefined && pop > 0) {
        gradeMap[parseFloat(grade)] = pop;
      }
    }
    map[r.pf_issue_id] = gradeMap;
  }
  return map;
}

// ── Core verifier logic ───────────────────────────────────────────────────────
//
// Returns { sovereignGrade: number|null, sovereignPriceCents: number|null }
//
function verifyIssue(issue, gradePrices, externalEvidence, censusPopulations) {
  const prices   = gradePrices[issue.id]    || [];
  const extSet   = externalEvidence[issue.id] || new Set();
  const censusMap= censusPopulations[issue.id] || {};

  // Build a lookup: grade → { priceCents, salesVolume } for this issue
  const priceByGrade = {};
  for (const p of prices) {
    // If multiple rows for same grade (shouldn't happen but be safe), take highest price
    if (!priceByGrade[p.grade] || p.priceCents > priceByGrade[p.grade].priceCents) {
      priceByGrade[p.grade] = { priceCents: p.priceCents, salesVolume: p.salesVolume };
    }
  }

  // Walk grades descending — find first that passes both gates
  for (const grade of SOV_GRADE_WALK) {
    const row = priceByGrade[grade];
    if (!row) continue;

    // Gate 1: price floor
    if (row.priceCents < SOV_FLOOR_CENTS) continue;

    // Gate 2: real sales evidence
    const hasConfirmedSale = row.salesVolume > 0;
    const hasExternalProof = extSet.has(grade);
    const hasCensusPop     = (censusMap[grade] || 0) > 0;

    if (hasConfirmedSale || hasExternalProof || hasCensusPop) {
      return { sovereignGrade: grade, sovereignPriceCents: row.priceCents };
    }
  }

  // Nothing passed — issue has no verified sovereign grade
  return { sovereignGrade: null, sovereignPriceCents: null };
}

// ── Batch writer ──────────────────────────────────────────────────────────────
async function writeBatch(client, writes) {
  if (writes.length === 0) return 0;
  let count = 0;
  for (const w of writes) {
    await client.query(`
      UPDATE pp_issues SET
        sovereign_grade       = $1,
        sovereign_price_cents = $2,
        sovereign_computed_at = now()
      WHERE id = $3
    `, [w.sovereignGrade, w.sovereignPriceCents, w.issueId]);
    count++;
  }
  return count;
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  const t0 = Date.now();
  console.log(`SOVEREIGN PRICE VERIFIER${DRY_RUN ? ' [DRY RUN]' : ''}`);
  console.log(`Floor: $${(SOV_FLOOR_CENTS / 100).toFixed(2)} | Evidence: sales_volume>0 OR external_evidence OR census_pop>0\n`);

  const client = await pool.connect();

  const issues = await loadIssues(client);
  console.log(`Loaded ${issues.length} priceable issues.\n`);

  const report = {
    audited:     0,
    unchanged:   0,
    upgraded:    0,   // higher confirmed grade found
    downgraded:  0,   // same grade but was already correct / lower grade found
    cleared:     0,   // sovereign_grade → NULL (no evidence anywhere)
    restored:    0,   // NULL → has evidence now
    writes:      0,
  };

  // Sample log: track first 10 changes of each type for display
  const samples = { cleared: [], downgraded: [], upgraded: [], restored: [] };

  // Process in batches
  for (let offset = 0; offset < issues.length; offset += BATCH_SIZE) {
    const batch     = issues.slice(offset, offset + BATCH_SIZE);
    const issueIds  = batch.map(i => i.id);

    const [gradePrices, externalEvidence, censusPopulations] = await Promise.all([
      loadGradePrices(client, issueIds),
      loadExternalEvidence(client, issueIds),
      loadCensusPopulations(client, issueIds),
    ]);

    const writes = [];

    for (const issue of batch) {
      const { sovereignGrade, sovereignPriceCents } = verifyIssue(
        issue, gradePrices, externalEvidence, censusPopulations
      );

      const oldGrade = issue.current_sov_grade ? parseFloat(issue.current_sov_grade) : null;
      const newGrade = sovereignGrade;

      const changed = oldGrade !== newGrade;

      report.audited++;

      if (!changed && !WRITE_ALWAYS) {
        report.unchanged++;
        continue;
      }

      // Classify the change
      let changeType;
      if (oldGrade === null && newGrade !== null) {
        changeType = 'restored';
        report.restored++;
      } else if (newGrade === null) {
        changeType = 'cleared';
        report.cleared++;
      } else if (newGrade > oldGrade) {
        changeType = 'upgraded';
        report.upgraded++;
      } else {
        changeType = 'downgraded';
        report.downgraded++;
      }

      if (samples[changeType] && samples[changeType].length < 12) {
        samples[changeType].push(
          `${issue.series_name} #${issue.issue_number} : ${oldGrade ?? 'null'} → ${newGrade ?? 'null'}`
        );
      }

      writes.push({ issueId: issue.id, sovereignGrade: newGrade, sovereignPriceCents });
    }

    if (!DRY_RUN && writes.length > 0) {
      const written = await writeBatch(client, writes);
      report.writes += written;
    } else {
      report.writes += writes.length;
    }

    const pct = Math.round(((offset + batch.length) / issues.length) * 100);
    process.stdout.write(`\r  Progress: ${offset + batch.length}/${issues.length} (${pct}%) | cleared:${report.cleared} downgraded:${report.downgraded} upgraded:${report.upgraded} restored:${report.restored}   `);
  }

  client.release();
  await pool.end();

  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);

  console.log(`\n\n── SOVEREIGN PRICE VERIFIER SUMMARY ────────────────────────────────`);
  console.log(`  Issues audited:      ${report.audited}`);
  console.log(`  Unchanged:           ${report.unchanged}  (already correct)`);
  console.log(`  Upgraded:            ${report.upgraded}   (found higher confirmed grade)`);
  console.log(`  Downgraded:          ${report.downgraded} (dropped to lower confirmed grade)`);
  console.log(`  Cleared:             ${report.cleared}    (sovereign → NULL, no evidence)`);
  console.log(`  Restored:            ${report.restored}   (NULL → verified sovereign found)`);
  console.log(`  DB writes:           ${report.writes}${DRY_RUN ? ' (dry-run, not written)' : ''}`);
  console.log(`  Elapsed:             ${elapsed}s`);
  console.log(`────────────────────────────────────────────────────────────────────`);

  if (samples.cleared.length > 0) {
    console.log(`\nSample CLEARED (sovereign → NULL):`);
    samples.cleared.forEach(s => console.log(`  ${s}`));
  }
  if (samples.downgraded.length > 0) {
    console.log(`\nSample DOWNGRADED:`);
    samples.downgraded.forEach(s => console.log(`  ${s}`));
  }
  if (samples.upgraded.length > 0) {
    console.log(`\nSample UPGRADED:`);
    samples.upgraded.forEach(s => console.log(`  ${s}`));
  }
  if (samples.restored.length > 0) {
    console.log(`\nSample RESTORED (NULL → verified):`);
    samples.restored.forEach(s => console.log(`  ${s}`));
  }

  if (DRY_RUN) {
    console.log(`\n[DRY RUN] No writes made. Remove --dry-run to apply corrections.`);
  } else {
    console.log(`\nSovereign grades corrected. Run variantClassifier.cjs to re-class SOV/STD/OTC.`);
  }
}

main().catch(err => {
  console.error('\nSOVEREIGN PRICE VERIFIER FATAL:', err.message, err.stack);
  process.exit(1);
});
