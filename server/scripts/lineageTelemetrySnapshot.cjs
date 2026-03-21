'use strict';

/**
 * lineageTelemetrySnapshot.cjs
 *
 * READ-ONLY instrumentation for lineage gravity baseline collection.
 * No pricing math changes. No coefficient edits. No schema changes.
 * ENABLE_LINEAGE_GRAVITY remains false — this script does not touch it.
 *
 * PURPOSE:
 *   Establish a 30-day baseline of natural price drift before any
 *   lineage gravity production activation. After 30 days, run the
 *   1,000-issue activation validator against live baseline data and
 *   compare simulated deltas vs observed organic drift.
 *
 * DAILY (runs every time):
 *   productionAge × originEra frequency counts
 *   (variant count, issue count, work count per cell)
 *
 * WEEKLY (Mondays, or --force-weekly flag):
 *   Per productionAge:
 *     top_10_by_fmv    — top-10 variants by median FMV (wholeValue proxy)
 *     median_fmv_usd   — median of variant median prices across cohort
 *     median_spread    — median of (max_grade_price - min_grade_price) per variant
 *     volatility_proxy — median coefficient of variation (stddev/mean) across variants
 *
 * OUTPUT:
 *   canon/reports/lineage_baseline_YYYYMMDD.json
 *   client/public/reports/lineage_baseline_YYYYMMDD.json
 *
 * Run: node server/scripts/lineageTelemetrySnapshot.cjs [--force-weekly] [--dry-run]
 */

const { Pool } = require('pg');
const fs   = require('fs');
const path = require('path');

const { resolveProductionAge } = require('../../canonical/era_definitions_cjs.cjs');

const pool = new Pool({ connectionString: process.env.SUPABASE_POOLER_URL });

const FORCE_WEEKLY = process.argv.includes('--force-weekly');
const DRY_RUN      = process.argv.includes('--dry-run');

const REPORTS_DIR  = path.join(__dirname, '../../canon/reports');
const STATIC_DIR   = path.join(__dirname, '../../client/public/reports');

const ALL_AGES     = ['platinum', 'golden', 'atomic', 'silver', 'bronze', 'copper', 'modern', 'independent', 'postmodern'];
const ELIGIBLE_AGES = new Set(['silver', 'modern', 'independent', 'postmodern']);

const ERA_FLOAT_WEIGHTS = {
  platinum: 1.40, golden: 1.40, atomic: 1.30, silver: 1.25,
  bronze: 1.15,   copper: 1.08, modern: 1.00, independent: 1.00, postmodern: 1.00,
};

// ── Helpers ──────────────────────────────────────────────────────────────────
function todayStr() {
  return new Date().toISOString().slice(0, 10).replace(/-/g, '');
}

function isMonday() {
  return new Date().getDay() === 1;
}

function round2(v) { return Math.round(v * 100) / 100; }
function round4(v) { return Math.round(v * 10000) / 10000; }

// ── DAILY: productionAge × originEra frequency counts ────────────────────────
async function dailyDistribution(client) {
  console.log('  Collecting daily distribution (productionAge × originEra)...');

  const { rows } = await client.query(`
    SELECT
      CASE
        WHEN i.year < 1938  THEN 'platinum'
        WHEN i.year <= 1945 THEN 'golden'
        WHEN i.year <= 1955 THEN 'atomic'
        WHEN i.year <= 1969 THEN 'silver'
        WHEN i.year <= 1983 THEN 'bronze'
        WHEN i.year <= 1991 THEN 'copper'
        WHEN i.year <= 2003 THEN 'modern'
        WHEN i.year <= 2016 THEN 'independent'
        ELSE                     'postmodern'
      END                            AS production_age,
      w.origin_era,
      COUNT(DISTINCT v.id)           AS variant_count,
      COUNT(DISTINCT i.id)           AS issue_count,
      COUNT(DISTINCT w.id)           AS work_count
    FROM comic_instrument_market_artifacts v
    JOIN pp_issues   i ON i.id = v.issue_id AND i.year IS NOT NULL
    JOIN pp_series    w ON w.id = i.work_id  AND w.origin_era IS NOT NULL
    GROUP BY 1, 2
    ORDER BY 1, 2
  `);

  // Pivot into nested structure
  const dist = {};
  let totalVariants = 0;
  for (const row of rows) {
    const age = row.production_age;
    const era = row.origin_era;
    if (!dist[age]) dist[age] = {};
    dist[age][era] = {
      variant_count: parseInt(row.variant_count),
      issue_count:   parseInt(row.issue_count),
      work_count:    parseInt(row.work_count),
    };
    totalVariants += parseInt(row.variant_count);
  }

  // Age-level totals
  const ageTotals = {};
  for (const age of ALL_AGES) {
    if (!dist[age]) continue;
    ageTotals[age] = {
      variant_count: Object.values(dist[age]).reduce((s, v) => s + v.variant_count, 0),
      issue_count:   Object.values(dist[age]).reduce((s, v) => s + v.issue_count, 0),
      work_count:    Object.values(dist[age]).reduce((s, v) => s + v.work_count, 0),
      era_count:     Object.keys(dist[age]).length,
    };
  }

  console.log(`  → ${rows.length} cells  |  ${totalVariants.toLocaleString()} total variants`);

  return { distribution: dist, age_totals: ageTotals, total_variants: totalVariants };
}

// ── WEEKLY: per-productionAge stability snapshot ──────────────────────────────
async function weeklyStability(client) {
  console.log('  Collecting weekly stability snapshot...');
  const stability = {};

  for (const age of ALL_AGES) {
    process.stdout.write(`    ${age}... `);

    // Top-10 by median FMV (weighted by ERA float weight)
    const floatW = ERA_FLOAT_WEIGHTS[age] || 1.0;

    const top10res = await client.query(`
      SELECT
        v.id                                                          AS variant_id,
        w.name                                                        AS series_name,
        i.issue_number,
        i.year                                                        AS issue_year,
        w.origin_era,
        ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY gp.price_cents) / 100.0)::numeric, 2) AS median_fmv_usd
      FROM comic_instrument_market_artifacts v
      JOIN pp_issues       i  ON i.id = v.issue_id AND i.year IS NOT NULL
      JOIN pp_series        w  ON w.id = i.work_id
      JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = v.id AND gp.price_cents > 0
      WHERE CASE
        WHEN i.year < 1938  THEN 'platinum'
        WHEN i.year <= 1945 THEN 'golden'
        WHEN i.year <= 1955 THEN 'atomic'
        WHEN i.year <= 1969 THEN 'silver'
        WHEN i.year <= 1983 THEN 'bronze'
        WHEN i.year <= 1991 THEN 'copper'
        WHEN i.year <= 2003 THEN 'modern'
        WHEN i.year <= 2016 THEN 'independent'
        ELSE                     'postmodern'
      END = $1
      GROUP BY v.id, w.name, i.issue_number, i.year, w.origin_era
      HAVING COUNT(gp.price_cents) >= 1
      ORDER BY median_fmv_usd DESC
      LIMIT 10
    `, [age]);

    // Cohort-level stats: median FMV, spread proxy, volatility proxy
    const statsRes = await client.query(`
      WITH per_variant AS (
        SELECT
          v.id AS variant_id,
          PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY gp.price_cents) / 100.0   AS median_price,
          (MAX(gp.price_cents) - MIN(gp.price_cents)) / 100.0                   AS spread_usd,
          CASE
            WHEN AVG(gp.price_cents) > 0
            THEN STDDEV_SAMP(gp.price_cents) / NULLIF(AVG(gp.price_cents), 0)
            ELSE NULL
          END                                                                    AS cv,
          COUNT(gp.price_cents)                                                  AS grade_count
        FROM comic_instrument_market_artifacts v
        JOIN pp_issues       i  ON i.id = v.issue_id AND i.year IS NOT NULL
        JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = v.id AND gp.price_cents > 0
        WHERE CASE
          WHEN i.year < 1938  THEN 'platinum'
          WHEN i.year <= 1945 THEN 'golden'
          WHEN i.year <= 1955 THEN 'atomic'
          WHEN i.year <= 1969 THEN 'silver'
          WHEN i.year <= 1983 THEN 'bronze'
          WHEN i.year <= 1991 THEN 'copper'
          WHEN i.year <= 2003 THEN 'modern'
          WHEN i.year <= 2016 THEN 'independent'
          ELSE                     'postmodern'
        END = $1
        GROUP BY v.id
        HAVING COUNT(gp.price_cents) >= 2
      )
      SELECT
        ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY median_price))::numeric, 2)  AS median_fmv_usd,
        ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY spread_usd))::numeric, 2)    AS median_spread_usd,
        ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY cv))::numeric, 4)            AS volatility_proxy_cv,
        COUNT(*)                                                                         AS variant_count
      FROM per_variant
    `, [age]);

    const stats = statsRes.rows[0];

    stability[age] = {
      production_age:      age,
      lineage_eligible:    ELIGIBLE_AGES.has(age),
      era_float_weight:    floatW,
      variant_count:       parseInt(stats.variant_count) || 0,
      median_fmv_usd:      parseFloat(stats.median_fmv_usd) || null,
      median_spread_usd:   parseFloat(stats.median_spread_usd) || null,
      volatility_proxy_cv: parseFloat(stats.volatility_proxy_cv) || null,
      top_10_by_fmv:       top10res.rows.map(r => ({
        variant_id:     r.variant_id,
        series_name:    r.series_name,
        issue_number:   r.issue_number,
        issue_year:     parseInt(r.issue_year),
        origin_era:     r.origin_era,
        median_fmv_usd: parseFloat(r.median_fmv_usd),
      })),
    };

    console.log(`✓  (n=${stats.variant_count}, median_fmv=$${stats.median_fmv_usd}, cv=${stats.volatility_proxy_cv})`);
  }

  return stability;
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function run() {
  const today       = todayStr();
  const doWeekly    = FORCE_WEEKLY || isMonday();
  const snapshotType = doWeekly ? 'daily+weekly' : 'daily';

  console.log('\n════════════════════════════════════════════════════════════');
  console.log('  LINEAGE TELEMETRY SNAPSHOT');
  console.log(`  Date: ${today}  |  Type: ${snapshotType}`);
  console.log('  ENABLE_LINEAGE_GRAVITY = false (untouched)');
  console.log('  No pricing math. No coefficient edits. No schema changes.');
  console.log('════════════════════════════════════════════════════════════\n');

  // Check for existing snapshot
  const outPath    = path.join(REPORTS_DIR, `lineage_baseline_${today}.json`);
  const staticPath = path.join(STATIC_DIR, `lineage_baseline_${today}.json`);

  if (fs.existsSync(outPath) && !FORCE_WEEKLY) {
    const existing = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    if (existing.snapshot_type === 'daily+weekly' || !doWeekly) {
      console.log(`  ⏭  Snapshot already exists for ${today} (${existing.snapshot_type}) — skipping.`);
      console.log(`  Use --force-weekly to regenerate.\n`);
      await pool.end();
      return;
    }
    // Existing is daily-only but today is Monday — upgrade to daily+weekly
    console.log(`  ℹ️  Upgrading existing daily snapshot to daily+weekly...\n`);
  }

  const client = await pool.connect();
  try {
    // Daily distribution
    const dailyData = await dailyDistribution(client);

    // Weekly stability (Monday or forced)
    let weeklyData = null;
    if (doWeekly) {
      console.log('');
      weeklyData = await weeklyStability(client);
    }

    // Print daily summary
    console.log('\n  DAILY DISTRIBUTION SUMMARY');
    console.log('  ' + '─'.repeat(62));
    console.log(
      '  ' + 'productionAge'.padEnd(13) +
      'eras'.padStart(6) +
      'variants'.padStart(10) +
      'issues'.padStart(8) +
      'eligible?'.padStart(11)
    );
    console.log('  ' + '─'.repeat(62));
    for (const age of ALL_AGES) {
      const t = dailyData.age_totals[age];
      if (!t) continue;
      const elig = ELIGIBLE_AGES.has(age) ? '✅' : '  ';
      console.log(
        '  ' + age.padEnd(13) +
        String(t.era_count).padStart(6) +
        String(t.variant_count).padStart(10) +
        String(t.issue_count).padStart(8) +
        elig.padStart(11)
      );
    }

    // Print weekly summary if applicable
    if (weeklyData) {
      console.log('\n  WEEKLY STABILITY SUMMARY');
      console.log('  ' + '─'.repeat(70));
      console.log(
        '  ' + 'productionAge'.padEnd(13) +
        'n'.padStart(7) +
        'median_fmv'.padStart(12) +
        'spread'.padStart(9) +
        'vol_cv'.padStart(9)
      );
      console.log('  ' + '─'.repeat(70));
      for (const age of ALL_AGES) {
        const s = weeklyData[age];
        if (!s) continue;
        const fmv    = s.median_fmv_usd    != null ? `$${s.median_fmv_usd.toFixed(2)}` : 'n/a';
        const spread = s.median_spread_usd  != null ? `$${s.median_spread_usd.toFixed(2)}` : 'n/a';
        const cv     = s.volatility_proxy_cv != null ? s.volatility_proxy_cv.toFixed(4) : 'n/a';
        console.log(
          '  ' + age.padEnd(13) +
          String(s.variant_count).padStart(7) +
          fmv.padStart(12) +
          spread.padStart(9) +
          cv.padStart(9)
        );
      }
    }

    // Build report
    const report = {
      snapshot_date:  today,
      generated_at:   new Date().toISOString(),
      snapshot_type:  snapshotType,
      flag_state:     'ENABLE_LINEAGE_GRAVITY=false (global)',
      purpose:        '30-day baseline before lineage gravity production activation evaluation',
      note:           'Read-only instrumentation. No pricing math changes. No coefficient edits. No schema changes.',
      daily: {
        total_variants:   dailyData.total_variants,
        age_totals:       dailyData.age_totals,
        distribution:     dailyData.distribution,
      },
      weekly: weeklyData,
    };

    if (!DRY_RUN) {
      fs.mkdirSync(REPORTS_DIR, { recursive: true });
      fs.mkdirSync(STATIC_DIR,  { recursive: true });
      fs.writeFileSync(outPath,    JSON.stringify(report, null, 2));
      fs.writeFileSync(staticPath, JSON.stringify(report, null, 2));
      console.log(`\n  ✅  Written → ${outPath}`);
      console.log(`  ✅  Static  → ${staticPath}`);
    } else {
      console.log('\n  DRY RUN — no files written.');
    }

    console.log('\n════════════════════════════════════════════════════════════\n');

  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(err => {
  console.error('[LINEAGE-TELEMETRY] Fatal:', err.message);
  process.exit(1);
});
