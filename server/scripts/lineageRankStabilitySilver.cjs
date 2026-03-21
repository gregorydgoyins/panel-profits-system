'use strict';

/**
 * LINEAGE GRAVITY — RANK STABILITY TEST (silver productionAge only)
 *
 * Tests whether lineage gravity at various blend factors (α) disrupts
 * price rank ordering within the silver productionAge cohort.
 *
 * Scenarios:
 *   α = 0.00  → price_base  (baseline, no lineage)
 *   α = 0.35  → price_base × (1 + 0.35 × (modifier − 1))
 *   α = 0.50  → price_base × (1 + 0.50 × (modifier − 1))
 *   α = 1.00  → price_base × modifier   (full lineage)
 *
 * Rank distortion metrics per α:
 *   % issues shifting > 5 rank positions
 *   % issues shifting > 10 rank positions
 *   max absolute shift
 *   avg absolute shift
 *
 * Outputs:
 *   canon/reports/lineage_rank_stability_silver.json
 *   canon/reports/lineage_rank_stability_silver.csv
 *   client/public/reports/ (both mirrored)
 */

const { Pool } = require('pg');
const fs   = require('fs');
const path = require('path');

const { LINEAGE_MODIFIERS, LINEAGE_ELIGIBLE_AGES } = require('../../canonical/lineage_modifiers_cjs.cjs');
const { resolveProductionAge } = require('../../canonical/era_definitions_cjs.cjs');

const pool = new Pool({ connectionString: process.env.SUPABASE_POOLER_URL });

const ERA_FLOAT_WEIGHTS = {
  platinum:    1.40,
  golden:      1.40,
  atomic:      1.30,
  silver:      1.25,
  bronze:      1.15,
  copper:      1.08,
  modern:      1.00,
  independent: 1.00,
  postmodern:  1.00,
};

const ALPHAS = [
  { alpha: 0.35, key: 'alpha_35' },
  { alpha: 0.50, key: 'alpha_50' },
  { alpha: 1.00, key: 'alpha_100' },
];

const SAMPLE_SIZE = 200;
const TARGET_AGE  = 'silver';

function getModifier(productionAge, originEra) {
  if (!originEra || !LINEAGE_ELIGIBLE_AGES.has(productionAge)) return 1.0;
  return (LINEAGE_MODIFIERS[productionAge] && LINEAGE_MODIFIERS[productionAge][originEra]) || 1.0;
}

function round4(v) { return Math.round(v * 10000) / 10000; }
function round2(v) { return Math.round(v * 100) / 100; }
function mean(arr) { return arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 0; }

function assignRanks(items, priceKey) {
  const sorted = [...items].sort((a, b) => b[priceKey] - a[priceKey]);
  const rankMap = new Map();
  sorted.forEach((item, idx) => rankMap.set(item.variant_id, idx + 1));
  return rankMap;
}

function distortionStats(baseRanks, scenarioRanks, ids) {
  const shifts = ids.map(id => Math.abs(baseRanks.get(id) - scenarioRanks.get(id)));
  const gt5    = shifts.filter(s => s > 5).length;
  const gt10   = shifts.filter(s => s > 10).length;
  return {
    pct_shift_gt_5:  round2((gt5  / ids.length) * 100),
    pct_shift_gt_10: round2((gt10 / ids.length) * 100),
    max_shift:       Math.max(...shifts),
    avg_shift:       round4(mean(shifts)),
  };
}

async function run() {
  const client = await pool.connect();
  try {
    console.log('\n  LINEAGE RANK STABILITY TEST — silver productionAge');
    console.log('  ─────────────────────────────────────────────────────');
    console.log(`  Sampling ${SAMPLE_SIZE} silver-production issues...`);

    const { rows } = await client.query(`
      SELECT
        v.id                                                      AS variant_id,
        i.year                                                    AS issue_year,
        i.issue_number,
        w.name                                                    AS series_name,
        w.origin_era,
        ROUND(
          (PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY gp.price_cents) / 100.0)::numeric,
          4
        )                                                         AS base_fmv
      FROM comic_instrument_market_artifacts v
      JOIN pp_issues   i  ON i.id  = v.issue_id AND i.year IS NOT NULL
      JOIN pp_series    w  ON w.id  = i.work_id  AND w.origin_era IS NOT NULL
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
      GROUP BY v.id, i.year, i.issue_number, w.name, w.origin_era
      HAVING PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY gp.price_cents) > 0
      ORDER BY RANDOM()
      LIMIT $2
    `, [TARGET_AGE, SAMPLE_SIZE]);

    console.log(`  → ${rows.length} variants sampled`);

    if (rows.length < 10) {
      console.error('  ✗ Insufficient data — aborting');
      process.exit(1);
    }

    // Build enriched issue list
    const issues = rows.map(r => {
      const productionAge     = resolveProductionAge(r.issue_year);
      const baseFMV           = Number(r.base_fmv);
      const floatWeight       = ERA_FLOAT_WEIGHTS[productionAge] || 1.0;
      const baseProductionPrice = round4(baseFMV * floatWeight);
      const lineageModifier   = getModifier(productionAge, r.origin_era);

      const prices = { base: baseProductionPrice };
      for (const { alpha, key } of ALPHAS) {
        prices[key] = round4(baseProductionPrice * (1 + alpha * (lineageModifier - 1)));
      }

      return {
        variant_id:   r.variant_id,
        series_name:  r.series_name,
        issue_number: r.issue_number,
        issue_year:   r.issue_year,
        origin_era:   r.origin_era,
        production_age: productionAge,
        base_fmv:     round4(baseFMV),
        float_weight: floatWeight,
        lineage_modifier: lineageModifier,
        ...prices,
      };
    });

    const ids = issues.map(i => i.variant_id);

    // Rank all scenarios
    const rankBase    = assignRanks(issues, 'base');
    const ranksByKey  = {};
    for (const { key } of ALPHAS) {
      ranksByKey[key] = assignRanks(issues, key);
    }

    // Add rank columns to each issue
    for (const issue of issues) {
      issue.rank_base = rankBase.get(issue.variant_id);
      for (const { key } of ALPHAS) {
        issue[`rank_${key}`] = ranksByKey[key].get(issue.variant_id);
        issue[`shift_${key}`] = Math.abs(issue.rank_base - issue[`rank_${key}`]);
      }
    }

    // Compute distortion stats
    const distortionResults = {};
    for (const { alpha, key } of ALPHAS) {
      distortionResults[key] = {
        alpha,
        ...distortionStats(rankBase, ranksByKey[key], ids),
      };
    }

    // Print summary table
    console.log('');
    console.log('  RANK DISTORTION SUMMARY');
    console.log('  ' + '─'.repeat(70));
    console.log(
      '  ' +
      'ALPHA'.padEnd(10) +
      '% >5 shift'.padStart(12) +
      '% >10 shift'.padStart(13) +
      'Max shift'.padStart(11) +
      'Avg shift'.padStart(11)
    );
    console.log('  ' + '─'.repeat(70));

    for (const { key } of ALPHAS) {
      const d = distortionResults[key];
      const verdict =
        d.pct_shift_gt_10 < 5  ? '  ✅ LOW' :
        d.pct_shift_gt_10 < 15 ? '  ⚠  MODERATE' : '  ✗  HIGH';
      console.log(
        '  ' +
        `α=${d.alpha.toFixed(2)}`.padEnd(10) +
        `${d.pct_shift_gt_5}%`.padStart(12) +
        `${d.pct_shift_gt_10}%`.padStart(13) +
        String(d.max_shift).padStart(11) +
        String(d.avg_shift).padStart(11) +
        verdict
      );
    }
    console.log('  ' + '─'.repeat(70));

    // Origin era breakdown for the sample
    const eraBreakdown = {};
    for (const issue of issues) {
      eraBreakdown[issue.origin_era] = (eraBreakdown[issue.origin_era] || 0) + 1;
    }

    // Print origin era breakdown
    console.log('');
    console.log('  SAMPLE ORIGIN ERA BREAKDOWN');
    for (const [era, count] of Object.entries(eraBreakdown).sort((a,b)=>b[1]-a[1])) {
      const mod = getModifier(TARGET_AGE, era);
      console.log(`  ${era.padEnd(14)} ${String(count).padStart(3)} issues   modifier=${mod}`);
    }
    console.log('');

    // Candidate alpha verdict
    const a35 = distortionResults['alpha_35'];
    const a100 = distortionResults['alpha_100'];
    const candidateVerdict = a35.pct_shift_gt_10 < 5
      ? `α=0.35 CANDIDATE — only ${a35.pct_shift_gt_10}% of issues shift >10 positions`
      : `α=0.35 NOT yet stable — ${a35.pct_shift_gt_10}% of issues shift >10 positions`;

    console.log(`  → ${candidateVerdict}`);
    console.log(`  → Full lineage (α=1.0): ${a100.pct_shift_gt_10}% shift >10 positions`);
    console.log('');

    // Build JSON output
    const report = {
      generated_at:       new Date().toISOString(),
      production_age:     TARGET_AGE,
      sample_size:        issues.length,
      description:        'Rank stability test for lineage gravity blend factors within silver productionAge. ENABLE_LINEAGE_GRAVITY=false globally — observation only.',
      alphas_tested:      ALPHAS.map(a => a.alpha),
      candidate_alpha:    a35.pct_shift_gt_10 < 5 ? 0.35 : null,
      candidate_verdict:  candidateVerdict,
      origin_era_breakdown: eraBreakdown,
      distortion: distortionResults,
      issues: issues.map(iss => ({
        variant_id:       iss.variant_id,
        series_name:      iss.series_name,
        issue_number:     iss.issue_number,
        issue_year:       iss.issue_year,
        origin_era:       iss.origin_era,
        lineage_modifier: iss.lineage_modifier,
        base_fmv:         iss.base_fmv,
        base_production_price: iss.base,
        price_alpha_35:   iss.alpha_35,
        price_alpha_50:   iss.alpha_50,
        price_alpha_100:  iss.alpha_100,
        rank_base:        iss.rank_base,
        rank_alpha_35:    iss.rank_alpha_35,
        rank_alpha_50:    iss.rank_alpha_50,
        rank_alpha_100:   iss.rank_alpha_100,
        shift_alpha_35:   iss.shift_alpha_35,
        shift_alpha_50:   iss.shift_alpha_50,
        shift_alpha_100:  iss.shift_alpha_100,
      })),
    };

    // Build CSV
    const csvHeaders = [
      'variant_id', 'series_name', 'issue_number', 'issue_year',
      'origin_era', 'lineage_modifier',
      'base_fmv', 'base_production_price',
      'price_alpha_35', 'price_alpha_50', 'price_alpha_100',
      'rank_base', 'rank_alpha_35', 'rank_alpha_50', 'rank_alpha_100',
      'shift_alpha_35', 'shift_alpha_50', 'shift_alpha_100',
    ];
    const csvLines = [
      csvHeaders.join(','),
      ...report.issues.map(r =>
        csvHeaders.map(h =>
          typeof r[h] === 'string' && r[h].includes(',') ? `"${r[h]}"` : (r[h] ?? '')
        ).join(',')
      ),
    ];

    // Write files
    const reportsDir = path.join(__dirname, '../../canon/reports');
    const publicDir  = path.join(__dirname, '../../client/public/reports');
    fs.mkdirSync(reportsDir, { recursive: true });
    fs.mkdirSync(publicDir,  { recursive: true });

    const jsonPath   = path.join(reportsDir, 'lineage_rank_stability_silver.json');
    const csvPath    = path.join(reportsDir, 'lineage_rank_stability_silver.csv');

    fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2));
    fs.writeFileSync(csvPath,  csvLines.join('\n') + '\n');
    fs.copyFileSync(jsonPath, path.join(publicDir, 'lineage_rank_stability_silver.json'));
    fs.copyFileSync(csvPath,  path.join(publicDir, 'lineage_rank_stability_silver.csv'));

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
  console.error('[RANK-STABILITY] Fatal:', err.message);
  process.exit(1);
});
