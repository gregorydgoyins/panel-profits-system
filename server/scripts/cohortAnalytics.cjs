'use strict';

const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new Pool({ connectionString: process.env.SUPABASE_POOLER_URL });

const ERA_ORDER = ['platinum', 'golden', 'atomic', 'silver', 'bronze', 'copper', 'modern', 'independent', 'postmodern'];

function median(arr) {
  if (!arr.length) return null;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function mean(arr) {
  if (!arr.length) return null;
  return arr.reduce((s, v) => s + v, 0) / arr.length;
}

function stddev(arr) {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  const variance = arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length;
  return Math.sqrt(variance);
}

function round2(v) {
  return v != null ? Math.round(v * 100) / 100 : null;
}

async function run() {
  const client = await pool.connect();
  try {
    console.log('\n  COHORT ANALYTICS — ORIGIN × AGE MATRIX');
    console.log('  ─────────────────────────────────────────────────');
    console.log('  Loading raw data from Supabase...');

    const { rows } = await client.query(`
      SELECT
        w.origin_era,
        i.id    AS issue_id,
        i.year  AS issue_year,
        v.id    AS variant_id,
        gp.grade,
        gp.price_cents,
        gp.sales_volume,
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
        END AS production_age
      FROM pp_series w
      JOIN pp_issues i   ON i.work_id   = w.id     AND i.year IS NOT NULL
      JOIN comic_instrument_market_artifacts v ON v.issue_id  = i.id
      JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = v.id AND gp.price_cents > 0
      WHERE w.origin_era IS NOT NULL
    `);

    console.log(`  Loaded ${rows.length.toLocaleString()} price records`);

    // ── Group by cohort key ───────────────────────────────────────────────
    // cohortKey → { issues: Set, variants: Map<variant_id → {grades, prices}> }
    const cohorts = new Map();

    for (const r of rows) {
      const key = `${r.origin_era}|${r.production_age}`;
      if (!cohorts.has(key)) {
        cohorts.set(key, {
          origin_era:     r.origin_era,
          production_age: r.production_age,
          issues:         new Set(),
          variants:       new Map(),
          all_prices:     [],
        });
      }
      const c = cohorts.get(key);
      c.issues.add(r.issue_id);
      c.all_prices.push(r.price_cents / 100);

      if (!c.variants.has(r.variant_id)) {
        c.variants.set(r.variant_id, { grades: new Set(), prices: [] });
      }
      const v = c.variants.get(r.variant_id);
      v.grades.add(r.grade);
      v.prices.push(r.price_cents / 100);
    }

    // ── Compute metrics per cohort ────────────────────────────────────────
    const results = [];

    for (const [, c] of cohorts) {
      const variantList = [...c.variants.values()];

      // Spread: max/min per variant (only variants with ≥ 2 grades)
      const spreads = variantList
        .filter(v => v.prices.length >= 2)
        .map(v => Math.max(...v.prices) / Math.min(...v.prices));

      // Liquidity depth ratio: % of variants with ≥ 4 grades priced
      const liquidVariants = variantList.filter(v => v.grades.size >= 4).length;
      const liquidityDepthRatio = variantList.length > 0
        ? liquidVariants / variantList.length
        : 0;

      // Volatility memory proxy: coefficient of variation on all prices in cohort
      const cv = c.all_prices.length >= 2
        ? stddev(c.all_prices) / mean(c.all_prices)
        : 0;

      // Grade dispersion: avg number of grades per variant
      const gradeDispersion = variantList.length > 0
        ? mean(variantList.map(v => v.grades.size))
        : 0;

      results.push({
        origin_era:             c.origin_era,
        production_age:         c.production_age,
        issue_count:            c.issues.size,
        variant_count:          c.variants.size,
        price_record_count:     c.all_prices.length,
        mean_price_usd:         round2(mean(c.all_prices)),
        median_price_usd:       round2(median(c.all_prices)),
        median_spread:          round2(median(spreads)),
        liquidity_depth_ratio:  round2(liquidityDepthRatio),
        volatility_proxy:       round2(cv),
        grade_dispersion:       round2(gradeDispersion),
      });
    }

    // ── Sort: productionAge first, then originEra ─────────────────────────
    results.sort((a, b) => {
      const ageDiff = ERA_ORDER.indexOf(a.production_age) - ERA_ORDER.indexOf(b.production_age);
      if (ageDiff !== 0) return ageDiff;
      return ERA_ORDER.indexOf(a.origin_era) - ERA_ORDER.indexOf(b.origin_era);
    });

    // ── Print matrix ──────────────────────────────────────────────────────
    console.log('');
    console.log('  ORIGIN ERA × PRODUCTION AGE MATRIX');
    console.log('  ' + '─'.repeat(120));
    console.log(
      '  ' +
      'ORIGIN ERA'.padEnd(14) +
      'PROD AGE'.padEnd(14) +
      'ISSUES'.padStart(7) +
      'VARIANTS'.padStart(10) +
      'PRICES'.padStart(8) +
      'MEAN $'.padStart(11) +
      'MEDIAN $'.padStart(11) +
      'SPREAD'.padStart(9) +
      'LIQ DEPTH'.padStart(11) +
      'VOL PROXY'.padStart(11) +
      'GRADE DISP'.padStart(12)
    );
    console.log('  ' + '─'.repeat(120));

    for (const r of results) {
      console.log(
        '  ' +
        r.origin_era.padEnd(14) +
        r.production_age.padEnd(14) +
        String(r.issue_count).padStart(7) +
        String(r.variant_count).padStart(10) +
        String(r.price_record_count).padStart(8) +
        ('$' + r.mean_price_usd).padStart(11) +
        ('$' + r.median_price_usd).padStart(11) +
        (r.median_spread != null ? r.median_spread + 'x' : 'n/a').padStart(9) +
        (r.liquidity_depth_ratio != null ? (r.liquidity_depth_ratio * 100).toFixed(1) + '%' : 'n/a').padStart(11) +
        (r.volatility_proxy != null ? r.volatility_proxy.toFixed(4) : 'n/a').padStart(11) +
        (r.grade_dispersion != null ? r.grade_dispersion.toFixed(2) : 'n/a').padStart(12)
      );
    }
    console.log('  ' + '─'.repeat(120));
    console.log(`  ${results.length} cohorts`);

    // ── Export JSON ───────────────────────────────────────────────────────
    const outDir = path.join(__dirname, '../../canon/reports');
    fs.mkdirSync(outDir, { recursive: true });

    const jsonPath = path.join(outDir, 'origin_age_cohort_matrix.json');
    fs.writeFileSync(jsonPath, JSON.stringify({
      generated_at: new Date().toISOString(),
      total_cohorts: results.length,
      metrics: {
        mean_price_usd:        'Mean of all grade prices in cohort (USD)',
        median_price_usd:      'Median of all grade prices in cohort (USD)',
        median_spread:         'Median of (max_price / min_price) per variant — variants with ≥ 2 grades only',
        liquidity_depth_ratio: 'Fraction of variants with ≥ 4 distinct grades priced',
        volatility_proxy:      'Coefficient of variation (stddev / mean) of all prices in cohort — proxy for price memory volatility',
        grade_dispersion:      'Average number of distinct grades priced per variant',
      },
      rows: results,
    }, null, 2));

    // ── Export CSV ────────────────────────────────────────────────────────
    const csvPath = path.join(outDir, 'origin_age_cohort_matrix.csv');
    const headers = [
      'origin_era', 'production_age',
      'issue_count', 'variant_count', 'price_record_count',
      'mean_price_usd', 'median_price_usd',
      'median_spread', 'liquidity_depth_ratio',
      'volatility_proxy', 'grade_dispersion',
    ];
    const csvLines = [
      headers.join(','),
      ...results.map(r => headers.map(h => r[h] ?? '').join(',')),
    ];
    fs.writeFileSync(csvPath, csvLines.join('\n') + '\n');

    console.log('');
    console.log(`  JSON → ${jsonPath}`);
    console.log(`  CSV  → ${csvPath}`);
    console.log('');

  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(err => {
  console.error('[COHORT-ANALYTICS] Fatal:', err.message);
  process.exit(1);
});
