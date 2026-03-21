'use strict';

const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new Pool({ connectionString: process.env.SUPABASE_POOLER_URL });

const ERA_ORDER = ['platinum', 'golden', 'atomic', 'silver', 'bronze', 'copper', 'modern', 'independent', 'postmodern'];

const MIN_ISSUE_THRESHOLD    = 25;
const LOG_PRICE_DELTA_MIN    = 15;   // %
const SPREAD_DELTA_MIN       = 20;   // %
const STABLE_COHORT_MIN      = 3;
const SPREAD_WINSOR_PERCENTILE = 0.95;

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

function percentile(arr, p) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const idx = Math.floor(s.length * p);
  return s[Math.min(idx, s.length - 1)];
}

function round4(v) { return v != null ? Math.round(v * 10000) / 10000 : null; }
function round2(v) { return v != null ? Math.round(v * 100)   / 100   : null; }

function pctDelta(max, min) {
  if (min == null || min === 0) return null;
  return round2(((max - min) / min) * 100);
}

async function run() {
  const client = await pool.connect();
  try {
    console.log('\n  ORIGIN × AGE STABILITY TEST — NORMALIZATION PASS');
    console.log('  ─────────────────────────────────────────────────────────');
    console.log(`  Min issue threshold: ${MIN_ISSUE_THRESHOLD}`);
    console.log(`  Log transform: log10(median_price + 1)`);
    console.log(`  Spread winsorize: ${SPREAD_WINSOR_PERCENTILE * 100}th percentile cap`);
    console.log('  Loading raw data...');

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

    // ── STEP 1: Build cohorts ─────────────────────────────────────────────
    const byAge = new Map();

    for (const r of rows) {
      if (!byAge.has(r.production_age)) byAge.set(r.production_age, new Map());
      const ageMap = byAge.get(r.production_age);

      if (!ageMap.has(r.origin_era)) {
        ageMap.set(r.origin_era, { issues: new Set(), variants: new Map(), all_prices: [] });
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

    // ── STEP 3 prep: compute global 95th percentile of all spread ratios ──
    const allSpreads = [];
    for (const ageMap of byAge.values()) {
      for (const c of ageMap.values()) {
        for (const v of c.variants.values()) {
          if (v.prices.length >= 2) {
            allSpreads.push(Math.max(...v.prices) / Math.min(...v.prices));
          }
        }
      }
    }
    const spreadCap = percentile(allSpreads, SPREAD_WINSOR_PERCENTILE);
    console.log(`  Spread winsorize cap (p95): ${round2(spreadCap)}x`);

    // ── Compute per-cohort metrics ────────────────────────────────────────
    // Apply:  issue_count threshold, log10 price, winsorized spread
    const cohortMetrics = new Map();
    let droppedCohorts = 0;
    let survivingCohorts = 0;

    for (const [productionAge, ageMap] of byAge) {
      const eraMetrics = new Map();

      for (const [originEra, c] of ageMap) {
        // STEP 1: Minimum cohort threshold
        if (c.issues.size < MIN_ISSUE_THRESHOLD) {
          droppedCohorts++;
          continue;
        }

        const variantList = [...c.variants.values()];

        // STEP 3: Winsorized spreads
        const spreads = variantList
          .filter(v => v.prices.length >= 2)
          .map(v => Math.min(Math.max(...v.prices) / Math.min(...v.prices), spreadCap));

        const liquidVariants = variantList.filter(v => v.grades.size >= 4).length;
        const liquidityDepthRatio = variantList.length > 0
          ? liquidVariants / variantList.length : 0;

        const cv = c.all_prices.length >= 2
          ? stddev(c.all_prices) / mean(c.all_prices) : 0;

        const gradeDispersion = variantList.length > 0
          ? mean(variantList.map(v => v.grades.size)) : 0;

        const rawMedianPrice  = median(c.all_prices);
        // STEP 2: Log transform
        const logMedianPrice  = Math.log10((rawMedianPrice || 0) + 1);
        const winsorSpread    = median(spreads);

        eraMetrics.set(originEra, {
          origin_era:            originEra,
          issue_count:           c.issues.size,
          raw_median_price:      round2(rawMedianPrice),
          log_median_price:      round4(logMedianPrice),
          winsor_median_spread:  round2(winsorSpread),
          liquidity_depth_ratio: round4(liquidityDepthRatio),
          volatility_proxy:      round4(cv),
          grade_dispersion:      round4(gradeDispersion),
        });
        survivingCohorts++;
      }

      if (eraMetrics.size > 0) {
        cohortMetrics.set(productionAge, eraMetrics);
      }
    }

    console.log(`  Cohorts dropped (< ${MIN_ISSUE_THRESHOLD} issues): ${droppedCohorts}`);
    console.log(`  Cohorts surviving: ${survivingCohorts}`);

    // ── STEP 4: Recompute divergence on normalized metrics ─────────────────
    const divergenceRows = [];

    for (const [productionAge, eraMetrics] of cohortMetrics) {
      const entries = [...eraMetrics.entries()];
      const cohortCount = entries.length;
      if (cohortCount < 2) continue;

      const metrics = {
        log_median_price:      entries.map(([, m]) => m.log_median_price).filter(v => v != null),
        winsor_median_spread:  entries.map(([, m]) => m.winsor_median_spread).filter(v => v != null),
        volatility_proxy:      entries.map(([, m]) => m.volatility_proxy).filter(v => v != null),
        grade_dispersion:      entries.map(([, m]) => m.grade_dispersion).filter(v => v != null),
      };

      const computeDivergence = (metricKey) => {
        const vals = entries
          .map(([era, m]) => ({ era, value: m[metricKey] }))
          .filter(e => e.value != null && !isNaN(e.value));
        if (vals.length < 2) return null;

        const maxE = vals.reduce((a, b) => b.value > a.value ? b : a);
        const minE = vals.reduce((a, b) => b.value < a.value ? b : a);
        const values = vals.map(v => v.value);
        const sd  = round4(stddev(values));
        const mn  = mean(values);
        const cv  = mn !== 0 ? round4(sd / mn) : null;
        const pd  = pctDelta(maxE.value, minE.value);

        return {
          max_origin_era: maxE.era,
          max_value:      round4(maxE.value),
          min_origin_era: minE.era,
          min_value:      round4(minE.value),
          percent_delta:  pd,
          std_dev:        sd,
          coeff_variation: cv,
        };
      };

      const logPrice = computeDivergence('log_median_price');
      const spread   = computeDivergence('winsor_median_spread');
      const vol      = computeDivergence('volatility_proxy');
      const gdisp    = computeDivergence('grade_dispersion');

      // STEP 5: Stability criteria
      const logPriceSurvives = logPrice && logPrice.percent_delta != null && logPrice.percent_delta >= LOG_PRICE_DELTA_MIN;
      const spreadSurvives   = spread   && spread.percent_delta   != null && spread.percent_delta   >= SPREAD_DELTA_MIN;
      const lineageStableDivergent = logPriceSurvives && spreadSurvives && cohortCount >= STABLE_COHORT_MIN;

      divergenceRows.push({
        production_age:              productionAge,
        cohort_count:                cohortCount,
        surviving_eras:              entries.map(([era]) => era).sort((a, b) => ERA_ORDER.indexOf(a) - ERA_ORDER.indexOf(b)),

        log_price_pct_delta:         logPrice?.percent_delta ?? null,
        log_price_max_era:           logPrice?.max_origin_era ?? null,
        log_price_max_value:         logPrice?.max_value ?? null,
        log_price_min_era:           logPrice?.min_origin_era ?? null,
        log_price_min_value:         logPrice?.min_value ?? null,
        log_price_std_dev:           logPrice?.std_dev ?? null,
        log_price_cv:                logPrice?.coeff_variation ?? null,

        spread_pct_delta:            spread?.percent_delta ?? null,
        spread_max_era:              spread?.max_origin_era ?? null,
        spread_max_value:            spread?.max_value ?? null,
        spread_min_era:              spread?.min_origin_era ?? null,
        spread_min_value:            spread?.min_value ?? null,
        spread_std_dev:              spread?.std_dev ?? null,

        volatility_pct_delta:        vol?.percent_delta ?? null,
        volatility_max_era:          vol?.max_origin_era ?? null,
        volatility_min_era:          vol?.min_origin_era ?? null,
        volatility_std_dev:          vol?.std_dev ?? null,

        grade_dispersion_pct_delta:  gdisp?.percent_delta ?? null,
        grade_dispersion_std_dev:    gdisp?.std_dev ?? null,

        log_price_survives:          logPriceSurvives,
        spread_survives:             spreadSurvives,
        lineage_stable_divergent:    lineageStableDivergent,
      });
    }

    // Sort by log_price_pct_delta descending
    divergenceRows.sort((a, b) => (b.log_price_pct_delta ?? -1) - (a.log_price_pct_delta ?? -1));

    // ── Print results ─────────────────────────────────────────────────────
    console.log('');
    console.log('  STABILITY RESULTS (sorted by log_price % delta)');
    console.log('  ' + '─'.repeat(130));
    console.log(
      '  ' +
      'PROD AGE'.padEnd(13) +
      'COHORTS'.padStart(8) +
      'SURVIVING ERAS'.padEnd(40) +
      'LOG_PRICE Δ%'.padStart(14) +
      'SPREAD Δ%'.padStart(11) +
      'VOL Δ%'.padStart(9) +
      '  VERDICT'
    );
    console.log('  ' + '─'.repeat(130));

    for (const r of divergenceRows) {
      const verdict = r.lineage_stable_divergent
        ? '  ✅ LINEAGE STABLE DIVERGENT'
        : (r.log_price_survives || r.spread_survives)
          ? '  ⚠  PARTIAL'
          : '  ✗  COLLAPSES';

      console.log(
        '  ' +
        r.production_age.padEnd(13) +
        String(r.cohort_count).padStart(8) +
        ('  ' + r.surviving_eras.join(', ')).padEnd(40) +
        (r.log_price_pct_delta != null ? r.log_price_pct_delta + '%' : 'n/a').padStart(14) +
        (r.spread_pct_delta    != null ? r.spread_pct_delta    + '%' : 'n/a').padStart(11) +
        (r.volatility_pct_delta != null ? r.volatility_pct_delta + '%' : 'n/a').padStart(9) +
        verdict
      );
    }
    console.log('  ' + '─'.repeat(130));

    const stable = divergenceRows.filter(r => r.lineage_stable_divergent);
    const partial = divergenceRows.filter(r => !r.lineage_stable_divergent && (r.log_price_survives || r.spread_survives));
    const collapsed = divergenceRows.filter(r => !r.lineage_stable_divergent && !r.log_price_survives && !r.spread_survives);

    console.log('');
    console.log('  VERDICT SUMMARY');
    console.log('  ─────────────────────────────────────────────────');
    console.log(`  ✅ Lineage Stable Divergent: ${stable.length} production age(s)`);
    if (stable.length) console.log(`     ${stable.map(r => r.production_age).join(', ')}`);
    console.log(`  ⚠  Partial (one criterion met): ${partial.length} production age(s)`);
    if (partial.length) console.log(`     ${partial.map(r => r.production_age).join(', ')}`);
    console.log(`  ✗  Collapses under normalization: ${collapsed.length} production age(s)`);
    if (collapsed.length) console.log(`     ${collapsed.map(r => r.production_age).join(', ')}`);
    console.log('');

    // ── Export JSON ───────────────────────────────────────────────────────
    const outDir = path.join(__dirname, '../../canon/reports');
    fs.mkdirSync(outDir, { recursive: true });

    const jsonOut = {
      generated_at: new Date().toISOString(),
      normalization: {
        min_issue_threshold:       MIN_ISSUE_THRESHOLD,
        log_transform:             'log10(median_price + 1)',
        spread_winsorize_cap_x:    round2(spreadCap),
        spread_winsorize_pct:      SPREAD_WINSOR_PERCENTILE,
        cohorts_dropped:           droppedCohorts,
        cohorts_surviving:         survivingCohorts,
      },
      stability_criteria: {
        log_price_pct_delta_min:   LOG_PRICE_DELTA_MIN,
        spread_pct_delta_min:      SPREAD_DELTA_MIN,
        min_cohort_count:          STABLE_COHORT_MIN,
      },
      verdict: {
        lineage_stable_divergent:  stable.map(r => r.production_age),
        partial:                   partial.map(r => r.production_age),
        collapses:                 collapsed.map(r => r.production_age),
      },
      rows: divergenceRows,
    };

    const jsonPath = path.join(outDir, 'origin_age_divergence_stability.json');
    fs.writeFileSync(jsonPath, JSON.stringify(jsonOut, null, 2));

    // ── Export CSV ────────────────────────────────────────────────────────
    const csvHeaders = [
      'production_age', 'cohort_count', 'surviving_eras',
      'log_price_pct_delta', 'log_price_max_era', 'log_price_max_value',
      'log_price_min_era',   'log_price_min_value', 'log_price_std_dev', 'log_price_cv',
      'spread_pct_delta',    'spread_max_era', 'spread_max_value',
      'spread_min_era',      'spread_min_value', 'spread_std_dev',
      'volatility_pct_delta', 'volatility_max_era', 'volatility_min_era', 'volatility_std_dev',
      'grade_dispersion_pct_delta', 'grade_dispersion_std_dev',
      'log_price_survives', 'spread_survives', 'lineage_stable_divergent',
    ];
    const csvLines = [
      csvHeaders.join(','),
      ...divergenceRows.map(r => csvHeaders.map(h =>
        h === 'surviving_eras' ? `"${r.surviving_eras.join('|')}"` : (r[h] ?? '')
      ).join(',')),
    ];

    const csvPath = path.join(outDir, 'origin_age_divergence_stability.csv');
    fs.writeFileSync(csvPath, csvLines.join('\n') + '\n');

    // Mirror to Vite public
    const publicDir = path.join(__dirname, '../../client/public/reports');
    fs.mkdirSync(publicDir, { recursive: true });
    fs.copyFileSync(jsonPath, path.join(publicDir, 'origin_age_divergence_stability.json'));
    fs.copyFileSync(csvPath,  path.join(publicDir, 'origin_age_divergence_stability.csv'));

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
  console.error('[STABILITY] Fatal:', err.message);
  process.exit(1);
});
