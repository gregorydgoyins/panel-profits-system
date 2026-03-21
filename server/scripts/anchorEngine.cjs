'use strict';
/**
 * ANCHOR ENGINE
 *
 * Computes anchor_grade and anchor_price_cents for every pp_issue.
 *
 * DEFINITION (authoritative):
 *   anchor_grade = the highest grade immediately below sovereign_grade
 *                  that has valid price data on the base copy.
 *   anchor_price = the price at that grade on the base copy.
 *
 * This is stored in pp_issues for later use. It is NOT currently
 * displayed in the ticker — it is a market structure signal only.
 *
 * sovereign_grade / sovereign_price_cents are NOT touched here.
 * Those are owned exclusively by sovereignGradeEnricher.cjs.
 *
 * WRITES ONLY to: pp_issues.anchor_grade, pp_issues.anchor_price_cents,
 *                 pp_issues.anchor_computed_at, issue_market_snapshots.
 * READ-ONLY: comic_market_instrument_grade_prices, comic_instrument_market_artifacts, pp_issues.
 */
const pg = require('pg');
const fs = require('fs');
const path = require('path');

console.log('ANCHOR ENGINE: anchor = highest grade below sovereign with price data. Sovereign owned by sovereignGradeEnricher.');

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 5
});

async function run() {
  const startTime = Date.now();
  const report = {
    generated: new Date().toISOString(),
    pass1_anchor: {},
    snapshots: {}
  };

  // ── PASS 1: Anchor grade per issue ──────────────────────────────────────────
  // For each issue that has a sovereign_grade, find the highest grade
  // immediately below sovereign_grade with valid price data on the base copy.
  console.log('\n── PASS 1: Computing anchor grades ──');

  const { rows: anchorData } = await pool.query(`
    WITH base_grades AS (
      SELECT
        v.issue_id,
        gp.grade,
        gp.grade::numeric AS grade_num,
        gp.price_cents
      FROM comic_instrument_market_artifacts v
      JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = v.id
      WHERE v.variant_key IN ('standard', 'direct', 'base', 'regular')
        AND gp.price_cents > 0
        AND gp.grade ~ '^[0-9]+\\.?[0-9]*$'
        AND gp.grade::numeric <= 9.8
    ),
    below_sovereign AS (
      SELECT
        bg.issue_id,
        bg.grade,
        bg.grade_num,
        bg.price_cents,
        i.sovereign_grade,
        ROW_NUMBER() OVER (
          PARTITION BY bg.issue_id
          ORDER BY bg.grade_num DESC
        ) AS rn
      FROM base_grades bg
      JOIN pp_issues i ON i.id = bg.issue_id
      WHERE i.sovereign_grade IS NOT NULL
        AND bg.grade_num < i.sovereign_grade
    )
    SELECT issue_id, grade, price_cents, sovereign_grade
    FROM below_sovereign
    WHERE rn = 1
  `);

  console.log(`  Issues with anchor data: ${anchorData.length}`);

  if (anchorData.length === 0) {
    console.log('  No anchor data computed — check that sovereignGradeEnricher has run first.');
    await pool.end();
    return;
  }

  // Bulk write anchor grades to pp_issues
  const anchorIds     = anchorData.map(r => r.issue_id);
  const anchorGrades  = anchorData.map(r => parseFloat(r.grade));
  const anchorPrices  = anchorData.map(r => parseInt(r.price_cents));

  await pool.query(`
    UPDATE pp_issues p
    SET anchor_grade       = u.anchor_grade,
        anchor_price_cents = u.anchor_price_cents,
        anchor_computed_at = NOW()
    FROM unnest($1::text[], $2::numeric[], $3::int[]) AS u(id, anchor_grade, anchor_price_cents)
    WHERE p.id = u.id
  `, [anchorIds, anchorGrades, anchorPrices]);

  console.log(`  Anchor grades written: ${anchorData.length}`);

  // Anchor grade distribution
  const anchorDist = {};
  for (const r of anchorData) {
    const g = parseFloat(r.grade).toFixed(1);
    anchorDist[g] = (anchorDist[g] || 0) + 1;
  }
  report.pass1_anchor = {
    issues_with_anchor: anchorData.length,
    anchor_grade_distribution: anchorDist,
    written: anchorData.length
  };
  console.log('  Anchor grade distribution:', anchorDist);

  // ── PASS 2: Write issue_market_snapshots ────────────────────────────────────
  console.log('\n── PASS 2: Writing issue_market_snapshots ──');

  const today = new Date().toISOString().slice(0, 10);

  // Fetch sovereign data for issues that now have an anchor
  const { rows: sovRows } = await pool.query(`
    SELECT id, sovereign_grade, sovereign_price_cents
    FROM pp_issues
    WHERE id = ANY($1::text[])
      AND sovereign_grade IS NOT NULL
  `, [anchorIds]);
  const sovByIssueId = new Map(sovRows.map(r => [r.id, r]));

  const snapDates = [], snapIssueIds = [], snapAnchorGrades = [], snapAnchorPrices = [];
  const snapSovGrades = [], snapSovPrices = [], snapMultiples = [];

  for (const r of anchorData) {
    const anchor_grade       = parseFloat(r.grade);
    const anchor_price_cents = parseInt(r.price_cents);
    if (!anchor_grade || !anchor_price_cents || anchor_price_cents <= 0) continue;

    const sovRow = sovByIssueId.get(r.issue_id);
    if (!sovRow) continue;

    const sovereign_grade        = parseFloat(sovRow.sovereign_grade);
    const sovereign_price_cents  = parseInt(sovRow.sovereign_price_cents);

    const ladder_multiple = (sovereign_price_cents && anchor_price_cents > 0)
      ? parseFloat((sovereign_price_cents / anchor_price_cents).toFixed(4))
      : 1.0;

    snapDates.push(today);
    snapIssueIds.push(r.issue_id);
    snapAnchorGrades.push(anchor_grade);
    snapAnchorPrices.push(anchor_price_cents);
    snapSovGrades.push(sovereign_grade);
    snapSovPrices.push(sovereign_price_cents);
    snapMultiples.push(ladder_multiple);
  }

  const { rowCount: snapshotsWritten } = await pool.query(`
    INSERT INTO issue_market_snapshots
      (snapshot_date, issue_id, anchor_grade, anchor_price_cents, sovereign_grade, sovereign_price_cents, ladder_multiple)
    SELECT * FROM unnest(
      $1::date[], $2::text[], $3::numeric[], $4::int[], $5::numeric[], $6::int[], $7::numeric[]
    ) AS u(snapshot_date, issue_id, anchor_grade, anchor_price_cents, sovereign_grade, sovereign_price_cents, ladder_multiple)
    ON CONFLICT DO NOTHING
  `, [snapDates, snapIssueIds, snapAnchorGrades, snapAnchorPrices, snapSovGrades, snapSovPrices, snapMultiples]);

  console.log(`  Snapshots written: ${snapshotsWritten}`);
  report.snapshots = { date: today, written: snapshotsWritten };

  // ── Final summary ────────────────────────────────────────────────────────────
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  const { rows: totalIssues } = await pool.query(`SELECT COUNT(*) FROM pp_issues`);
  report.total_issues = parseInt(totalIssues[0].count);
  report.elapsed_seconds = parseFloat(elapsed);

  console.log(`\n=== ANCHOR ENGINE COMPLETE in ${elapsed}s ===`);
  console.log(`Total issues: ${totalIssues[0].count}`);
  console.log(`Issues with anchor data: ${anchorData.length} (${((anchorData.length / parseInt(totalIssues[0].count)) * 100).toFixed(1)}%)`);

  const reportPath = path.join('reports', 'anchor_engine_report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`Report written to ${reportPath}`);

  await pool.end();
}

run().catch(e => {
  console.error('ANCHOR ENGINE ERROR:', e.message, e.stack);
  process.exit(1);
});
