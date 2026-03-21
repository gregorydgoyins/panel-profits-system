'use strict';
/**
 * Sovereign Grade Enricher
 *
 * Computes sovereign_grade and sovereign_price_cents on pp_issues.
 *
 *   sovereign_grade       — condition frontier: highest clean grade ≤ 9.8 with any price evidence
 *                           on the base copy (standard/direct/base/regular). Does NOT require
 *                           a price floor. Does NOT depend on sales volume. Does NOT depend on anchor.
 *                           It is simply: what is the highest clean grade that exists for this issue?
 *
 *   sovereign_price_cents — price at that grade (market reference, not a qualifying condition)
 *
 * Also computes anchor_grade / anchor_price_cents:
 *   anchor_grade          — liquidity center: grade with highest sales_volume on the base copy
 *                           falls back to highest price grade when all sales_volumes are equal
 *   anchor_price_cents    — price at anchor_grade
 *
 * GUARD: Only writes to pp_issues.
 *        Reads from comic_instrument_market_artifacts + comic_market_instrument_grade_prices.
 *        Safe to re-run (idempotent UPDATE).
 */

const pg = require('pg');

console.log('SOVEREIGN GRADE ENRICHER: computing sovereign and anchor grades from ladder data.\n');

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 3
});

// Base-set variant keys — only true direct editions are eligible for sovereign computation.
// cover-a / cover-b are variants (alternate covers), NOT direct editions — excluded per rule:
// "A variant is anything other than a direct."
const BASE_SET_LIST = `('standard','direct','base','regular')`;

async function run() {
  const startTime = Date.now();

  // ── Sovereign grade pass ──────────────────────────────────────────────────
  // For each issue: scan base-set artifact grade prices, pick the highest
  // numeric grade ≤ 9.8 that has price evidence.
  // Uses a CTE to avoid correlated subqueries.
  console.log('Computing sovereign grades...');

  const sovereignResult = await pool.query(`
    WITH
    -- Sovereign-eligible grades: base copy only, numeric, <= 9.8, any price evidence.
    -- Cascade: 9.8 → 9.6 → 9.4 → ... → lowest available grade. Takes highest grade with a price.
    -- No minimum grade floor: Golden Age comics may only have a 0.5 price — that IS sovereign.
    -- 0.5 is the lowest valid CGC grade — 0 is not a grade and is excluded.
    -- No sales_volume requirement: existence of a price IS the market signal.
    -- The $45 SOV asset class floor is enforced separately in variantClassifier.cjs.
    sov_grades AS (
      SELECT
        v.issue_id,
        gp.grade,
        gp.grade::numeric          AS grade_num,
        gp.price_cents,
        COALESCE(gp.sales_volume, 0) AS sales_vol
      FROM comic_instrument_market_artifacts v
      JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = v.id
      WHERE v.variant_key IN ${BASE_SET_LIST}
        AND gp.grade ~ '^[0-9]'
        AND gp.grade::numeric >= 0.5
        AND gp.grade::numeric <= 9.8
        AND gp.price_cents > 0
    ),

    -- Anchor grades: any price > 0 (liquidity center, not class-gated).
    anchor_grades AS (
      SELECT
        v.issue_id,
        gp.grade,
        gp.grade::numeric          AS grade_num,
        gp.price_cents,
        COALESCE(gp.sales_volume, 0) AS sales_vol
      FROM comic_instrument_market_artifacts v
      JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = v.id
      WHERE v.variant_key IN ${BASE_SET_LIST}
        AND gp.grade ~ '^[0-9]'
        AND gp.grade::numeric <= 9.8
        AND gp.price_cents > 0
    ),

    sovereign_per_issue AS (
      SELECT
        issue_id,
        MAX(grade_num) AS sov_grade_num
      FROM sov_grades
      GROUP BY issue_id
    ),

    sovereign_with_price AS (
      SELECT DISTINCT ON (spi.issue_id)
        spi.issue_id,
        sg.grade_num   AS sovereign_grade,
        sg.price_cents AS sovereign_price_cents
      FROM sovereign_per_issue spi
      JOIN sov_grades sg
        ON sg.issue_id = spi.issue_id
        AND sg.grade_num = spi.sov_grade_num
      ORDER BY spi.issue_id, sg.price_cents DESC
    ),

    anchor_per_issue AS (
      SELECT DISTINCT ON (issue_id)
        issue_id,
        grade_num   AS anchor_grade,
        price_cents AS anchor_price_cents
      FROM anchor_grades
      ORDER BY issue_id, sales_vol DESC, grade_num DESC
    )
    -- NOTE: PriceCharting CSVs store a single sales_volume total per issue (not per grade),
    -- so all grades share the same sales_vol. Tiebreak by grade_num DESC makes the anchor
    -- equal to the sovereign grade (highest available grade) in these cases.
    -- Sovereign and anchor are updated independently: an issue can have an anchor grade
    -- (liquidity center) even when it has no SOV-eligible price, leaving sovereign_grade NULL.

    UPDATE pp_issues pi
    SET
      sovereign_grade         = swp.sovereign_grade,
      sovereign_price_cents   = swp.sovereign_price_cents,
      anchor_grade            = api.anchor_grade,
      anchor_price_cents      = api.anchor_price_cents,
      sovereign_computed_at   = NOW(),
      anchor_computed_at      = NOW()
    FROM anchor_per_issue api
    LEFT JOIN sovereign_with_price swp ON swp.issue_id = api.issue_id
    WHERE pi.id = api.issue_id
  `);

  console.log(`✓ ${sovereignResult.rowCount} issues updated with sovereign + anchor grades.\n`);

  // ── Summary ───────────────────────────────────────────────────────────────
  const { rows: stats } = await pool.query(`
    SELECT
      COUNT(*)                                               AS total_issues,
      COUNT(*) FILTER (WHERE sovereign_grade IS NOT NULL)    AS has_sovereign,
      COUNT(*) FILTER (WHERE sovereign_grade = 9.8)          AS sov_at_9_8,
      COUNT(*) FILTER (WHERE sovereign_grade < 9.8)          AS sov_below_9_8,
      COUNT(*) FILTER (WHERE sovereign_grade IS NULL)        AS missing_sovereign,
      ROUND(AVG(sovereign_grade), 2)                         AS avg_sovereign_grade
    FROM pp_issues
  `);

  const s = stats[0];
  console.log('── SOVEREIGN GRADE SUMMARY ─────────────────────────────────────────');
  console.log(`  Total issues:           ${s.total_issues}`);
  console.log(`  Has sovereign grade:    ${s.has_sovereign}`);
  console.log(`    sovereign = 9.8:      ${s.sov_at_9_8}`);
  console.log(`    sovereign < 9.8:      ${s.sov_below_9_8}`);
  console.log(`  Missing sovereign:      ${s.missing_sovereign}  (no priced base-set ladder)`);
  console.log(`  Avg sovereign grade:    ${s.avg_sovereign_grade}`);
  console.log('────────────────────────────────────────────────────────────────────');

  // ── Distribution of sub-9.8 sovereign grades ─────────────────────────────
  const { rows: dist } = await pool.query(`
    SELECT sovereign_grade, COUNT(*) AS cnt
    FROM pp_issues
    WHERE sovereign_grade IS NOT NULL
      AND sovereign_grade < 9.8
    GROUP BY sovereign_grade
    ORDER BY sovereign_grade DESC
    LIMIT 10
  `);

  if (dist.length > 0) {
    console.log('\nSub-9.8 sovereign grade distribution (top grades):');
    dist.forEach(r => console.log(`  Grade ${r.sovereign_grade}: ${r.cnt} issues`));
  }

  console.log(`\nCompleted in ${((Date.now() - startTime) / 1000).toFixed(1)}s`);
  await pool.end();
}

run().catch(async (err) => {
  console.error('\nSOVEREIGN GRADE ENRICHER FATAL ERROR:', err.message);
  console.error(err.stack);
  await pool.end().catch(() => {});
  process.exit(1);
});
