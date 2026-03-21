'use strict';

const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new Pool({ connectionString: process.env.SUPABASE_POOLER_URL });

const ERA_ORDER = ['platinum', 'golden', 'atomic', 'silver', 'bronze', 'copper', 'modern', 'independent', 'postmodern'];

const METRICS = [
  'median_price',
  'median_spread',
  'liquidity_depth_ratio',
  'volatility_proxy',
  'grade_dispersion',
  'issue_count',
];

const METRIC_LABELS = {
  median_price:          'Median Price (USD)',
  median_spread:         'Median Spread Ratio (max/min per variant)',
  liquidity_depth_ratio: 'Liquidity Depth Ratio (% variants ≥ 4 grades)',
  volatility_proxy:      'Volatility Proxy (coefficient of variation)',
  grade_dispersion:      'Grade Dispersion (avg grades per variant)',
  issue_count:           'Issue Count',
};

const DIVERGENCE_THRESHOLD_PCT = 25;
const DIVERGENCE_MIN_COHORTS   = 3;

function median(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[m - 1] + s[m]) / 2 : s[m];
}

function mean(arr) {
  if (!arr.length) return null;
  return arr.reduce((s, v) => s + v, 0) / arr.length;
}

function stddev(arr) {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length);
}

function round4(v) { return v != null ? Math.round(v * 10000) / 10000 : null; }
function round2(v) { return v != null ? Math.round(v * 100)   / 100   : null; }

async function run() {
  const client = await pool.connect();
  try {
    console.log('\n  ORIGIN × AGE DIVERGENCE ANALYSIS — SAME-AGE TEST');
    console.log('  ──────────────────────────────────────────────────────');
    console.log('  Loading raw price data...');

    const { rows } = await client.query(`
      SELECT
        w.origin_era,
        i.id    AS issue_id,
        v.id    AS variant_id,
        gp.grade,
        gp.price_cents,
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
      JOIN pp_issues i   ON i.work_id   = w.id AND i.year IS NOT NULL
      JOIN comic_instrument_market_artifacts v ON v.issue_id  = i.id
      JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = v.id AND gp.price_cents > 0
      WHERE w.origin_era IS NOT NULL
    `);

    console.log(`  ${rows.length.toLocaleString()} price records loaded`);

    // ── Build cohorts: keyed by production_age → origin_era ──────────────
    // productionAge → originEra → { issues, variants, all_prices }
    const byAge = new Map();

    for (const r of rows) {
      if (!byAge.has(r.production_age)) byAge.set(r.production_age, new Map());
      const ageMap = byAge.get(r.production_age);

      if (!ageMap.has(r.origin_era)) {
        ageMap.set(r.origin_era, {
          issues:     new Set(),
          variants:   new Map(),
          all_prices: [],
        });
      }
      const c = ageMap.get(r.origin_era);
      c.issues.add(r.issue_id);
      c.all_prices.push(r.price_cents / 100);

      if (!c.variants.has(r.variant_id)) {
        c.variants.set(r.variant_id, { grades: new Set(), prices: [] });
      }
      const v = c.variants.get(r.variant_id);
      v.grades.add(r.grade);
      v.prices.push(r.price_cents / 100);
    }

    // ── Compute per-cohort metrics ────────────────────────────────────────
    // productionAge → originEra → { metric: value }
    const cohortMetrics = new Map();

    for (const [productionAge, ageMap] of byAge) {
      const eraMetrics = new Map();

      for (const [originEra, c] of ageMap) {
        const variantList = [...c.variants.values()];

        const spreads = variantList
          .filter(v => v.prices.length >= 2)
          .map(v => Math.max(...v.prices) / Math.min(...v.prices));

        const liquidVariants = variantList.filter(v => v.grades.size >= 4).length;
        const liquidityDepthRatio = variantList.length > 0
          ? liquidVariants / variantList.length
          : 0;

        const cv = c.all_prices.length >= 2
          ? stddev(c.all_prices) / mean(c.all_prices)
          : 0;

        const gradeDispersion = variantList.length > 0
          ? mean(variantList.map(v => v.grades.size))
          : 0;

        eraMetrics.set(originEra, {
          issue_count:          c.issues.size,
          median_price:         round2(median(c.all_prices)),
          median_spread:        round2(median(spreads)),
          liquidity_depth_ratio: round4(liquidityDepthRatio),
          volatility_proxy:     round4(cv),
          grade_dispersion:     round4(gradeDispersion),
        });
      }

      cohortMetrics.set(productionAge, eraMetrics);
    }

    // ── Compute divergence per productionAge × metric ────────────────────
    const divergenceRows = [];

    for (const [productionAge, eraMetrics] of cohortMetrics) {
      const cohortCount = eraMetrics.size;

      for (const metric of METRICS) {
        const entries = [...eraMetrics.entries()]
          .map(([era, m]) => ({ era, value: m[metric] }))
          .filter(e => e.value != null && !isNaN(e.value));

        if (entries.length < 2) continue;

        const values    = entries.map(e => e.value);
        const maxEntry  = entries.reduce((a, b) => b.value > a.value ? b : a);
        const minEntry  = entries.reduce((a, b) => b.value < a.value ? b : a);
        const pctDelta  = minEntry.value > 0
          ? round2(((maxEntry.value - minEntry.value) / minEntry.value) * 100)
          : null;
        const sd        = round4(stddev(values));
        const cv        = mean(values) !== 0
          ? round4(stddev(values) / mean(values))
          : null;

        const lineageDivergent =
          pctDelta != null &&
          pctDelta >= DIVERGENCE_THRESHOLD_PCT &&
          cohortCount >= DIVERGENCE_MIN_COHORTS;

        divergenceRows.push({
          production_age:      productionAge,
          metric,
          metric_label:        METRIC_LABELS[metric],
          cohort_count:        cohortCount,
          max_origin_era:      maxEntry.era,
          max_value:           maxEntry.value,
          min_origin_era:      minEntry.era,
          min_value:           minEntry.value,
          percent_delta:       pctDelta,
          std_dev:             sd,
          coeff_of_variation:  cv,
          lineage_divergent:   lineageDivergent,
        });
      }
    }

    // Sort by percent_delta descending (nulls last)
    divergenceRows.sort((a, b) => {
      if (b.percent_delta == null) return -1;
      if (a.percent_delta == null) return 1;
      return b.percent_delta - a.percent_delta;
    });

    // ── Print report ─────────────────────────────────────────────────────
    console.log('');
    console.log('  DIVERGENCE MATRIX (sorted by % delta, descending)');
    console.log('  ' + '─'.repeat(120));
    console.log(
      '  ' +
      'PROD AGE'.padEnd(13) +
      'METRIC'.padEnd(22) +
      'COHORTS'.padStart(8) +
      'MAX ERA'.padEnd(14) +
      'MAX VAL'.padStart(12) +
      'MIN ERA'.padEnd(14) +
      'MIN VAL'.padStart(12) +
      '% DELTA'.padStart(10) +
      'STD DEV'.padStart(10) +
      '  FLAG'
    );
    console.log('  ' + '─'.repeat(120));

    for (const r of divergenceRows) {
      const flag = r.lineage_divergent ? '  ⚡ DIVERGENT' : '';
      console.log(
        '  ' +
        r.production_age.padEnd(13) +
        r.metric.padEnd(22) +
        String(r.cohort_count).padStart(8) +
        ('  ' + r.max_origin_era).padEnd(14) +
        (r.max_value != null ? String(r.max_value) : 'n/a').padStart(12) +
        ('  ' + r.min_origin_era).padEnd(14) +
        (r.min_value != null ? String(r.min_value) : 'n/a').padStart(12) +
        (r.percent_delta != null ? r.percent_delta + '%' : 'n/a').padStart(10) +
        (r.std_dev != null ? String(r.std_dev) : 'n/a').padStart(10) +
        flag
      );
    }
    console.log('  ' + '─'.repeat(120));

    // ── Lineage Divergent summary ─────────────────────────────────────────
    const divergent = divergenceRows.filter(r => r.lineage_divergent);
    const divergentAges = [...new Set(divergent.map(r => r.production_age))];

    console.log('');
    console.log(`  LINEAGE DIVERGENT productionAge buckets (≥${DIVERGENCE_THRESHOLD_PCT}% delta, ≥${DIVERGENCE_MIN_COHORTS} cohorts):`);
    if (divergentAges.length === 0) {
      console.log('  None');
    } else {
      for (const age of ERA_ORDER.filter(e => divergentAges.includes(e))) {
        const rows = divergent.filter(r => r.production_age === age);
        const metrics = rows.map(r => `${r.metric} (${r.percent_delta}%)`).join(', ');
        console.log(`  ⚡ ${age.toUpperCase().padEnd(14)} — ${metrics}`);
      }
    }
    console.log('');

    // ── Export JSON ───────────────────────────────────────────────────────
    const outDir = path.join(__dirname, '../../canon/reports');
    fs.mkdirSync(outDir, { recursive: true });

    const jsonPath = path.join(outDir, 'origin_age_divergence_matrix.json');
    fs.writeFileSync(jsonPath, JSON.stringify({
      generated_at:         new Date().toISOString(),
      divergence_threshold: {
        percent_delta_min: DIVERGENCE_THRESHOLD_PCT,
        cohort_count_min:  DIVERGENCE_MIN_COHORTS,
      },
      total_rows:           divergenceRows.length,
      lineage_divergent_count: divergent.length,
      lineage_divergent_ages:  divergentAges,
      metric_definitions:   METRIC_LABELS,
      rows: divergenceRows,
    }, null, 2));

    // ── Export CSV ────────────────────────────────────────────────────────
    const csvPath = path.join(outDir, 'origin_age_divergence_matrix.csv');
    const headers = [
      'production_age', 'metric', 'cohort_count',
      'max_origin_era', 'max_value',
      'min_origin_era', 'min_value',
      'percent_delta', 'std_dev', 'coeff_of_variation',
      'lineage_divergent',
    ];
    const csvLines = [
      headers.join(','),
      ...divergenceRows.map(r => headers.map(h => r[h] ?? '').join(',')),
    ];
    fs.writeFileSync(csvPath, csvLines.join('\n') + '\n');

    // Mirror to Vite static server
    const publicDir = path.join(__dirname, '../../client/public/reports');
    fs.mkdirSync(publicDir, { recursive: true });
    fs.copyFileSync(jsonPath, path.join(publicDir, 'origin_age_divergence_matrix.json'));
    fs.copyFileSync(csvPath,  path.join(publicDir, 'origin_age_divergence_matrix.csv'));

    console.log(`  JSON → ${jsonPath}`);
    console.log(`  CSV  → ${csvPath}`);
    console.log(`  Static → client/public/reports/ (both files)`);
    console.log('');

  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(err => {
  console.error('[DIVERGENCE] Fatal:', err.message);
  process.exit(1);
});
