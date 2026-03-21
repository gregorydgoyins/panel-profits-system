'use strict';

/**
 * LINEAGE SANDBOX DISTRIBUTION TEST
 *
 * Runs lineage modifier effect across 50 issues each for:
 *   silver / postmodern / modern / copper production ages
 *
 * Copper must show 0% delta (ineligible productionAge).
 * Silver should show measurable shift.
 * Postmodern/modern moderate shift.
 *
 * Uses the FORCED modifier path (no flag dependency).
 * Output: canon/reports/lineage_sandbox_effect.json
 *         client/public/reports/lineage_sandbox_effect.json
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
  post_modern: 1.00,
};

function forceModifier(productionAge, originEra) {
  if (!originEra || !LINEAGE_ELIGIBLE_AGES.has(productionAge)) return 1.0;
  return (LINEAGE_MODIFIERS[productionAge] && LINEAGE_MODIFIERS[productionAge][originEra]) || 1.0;
}

function median(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[m-1]+s[m])/2 : s[m];
}
function mean(arr) { return arr.length ? arr.reduce((s,v)=>s+v,0)/arr.length : null; }
function round2(v) { return v != null ? Math.round(v*100)/100 : null; }

const TARGET_AGES = ['silver', 'postmodern', 'modern', 'copper'];
const SAMPLE_SIZE = 50;

async function run() {
  const client = await pool.connect();
  try {
    console.log('\n  LINEAGE SANDBOX DISTRIBUTION TEST');
    console.log('  ─────────────────────────────────────────────────');

    const allResults = {};
    const allRows = [];

    for (const targetAge of TARGET_AGES) {
      console.log(`\n  Sampling ${SAMPLE_SIZE} issues for productionAge=${targetAge}...`);

      const { rows } = await client.query(`
        SELECT
          v.id                                                      AS variant_id,
          i.year                                                    AS issue_year,
          i.issue_number,
          w.name AS series_title,
          w.origin_era,
          ROUND(
            (PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY gp.price_cents) / 100.0)::numeric,
            2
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
      `, [targetAge, SAMPLE_SIZE]);

      console.log(`  → ${rows.length} variants sampled`);

      const samples = [];

      for (const r of rows) {
        const productionAge       = resolveProductionAge(r.issue_year);
        const baseFMV             = Number(r.base_fmv);
        const floatWeight         = ERA_FLOAT_WEIGHTS[productionAge] || 1.00;
        const baseProductionPrice = baseFMV * floatWeight;
        const lineageModifier     = forceModifier(productionAge, r.origin_era);
        const adjustedPrice       = baseProductionPrice * lineageModifier;
        const deltaPercent        = round2((lineageModifier - 1) * 100);

        samples.push({
          variant_id:            r.variant_id,
          series_title:          r.series_title,
          issue_number:          r.issue_number,
          issue_year:            r.issue_year,
          production_age:        productionAge,
          origin_era:            r.origin_era,
          base_fmv:              round2(baseFMV),
          float_weight:          floatWeight,
          base_production_price: round2(baseProductionPrice),
          lineage_modifier:      lineageModifier,
          adjusted_price:        round2(adjustedPrice),
          delta_percent:         deltaPercent,
        });
        allRows.push({ production_age: productionAge, delta_percent: deltaPercent });
      }

      // Compute aggregate stats for this productionAge
      const deltas = samples.map(s => s.delta_percent);
      const meanDelta   = round2(mean(deltas));
      const medianDelta = round2(median(deltas));
      const maxDelta    = round2(Math.max(...deltas));
      const minDelta    = round2(Math.min(...deltas));
      const nonZero     = deltas.filter(d => d !== 0).length;

      const uniqueModifiers = [...new Set(samples.map(s => s.lineage_modifier))].sort((a,b)=>a-b);

      allResults[targetAge] = {
        production_age:    targetAge,
        eligible:          LINEAGE_ELIGIBLE_AGES.has(targetAge),
        sample_size:       samples.length,
        aggregate: {
          mean_delta_pct:   meanDelta,
          median_delta_pct: medianDelta,
          max_delta_pct:    maxDelta,
          min_delta_pct:    minDelta,
          non_zero_samples: nonZero,
          pct_affected:     round2((nonZero / samples.length) * 100),
        },
        unique_modifiers:  uniqueModifiers,
        samples,
      };

      // Print summary line
      const eligible = LINEAGE_ELIGIBLE_AGES.has(targetAge);
      console.log(`  ┌─ productionAge: ${targetAge} (${eligible ? 'ELIGIBLE' : 'INELIGIBLE'})`);
      console.log(`  │  mean Δ%:   ${meanDelta}%`);
      console.log(`  │  median Δ%: ${medianDelta}%`);
      console.log(`  │  max Δ%:    ${maxDelta}%`);
      console.log(`  │  min Δ%:    ${minDelta}%`);
      console.log(`  │  affected:  ${nonZero}/${samples.length} samples (${round2((nonZero/samples.length)*100)}%)`);
      console.log(`  └─ unique modifiers: ${uniqueModifiers.join(', ')}`);
    }

    // Validation check
    console.log('\n  VALIDATION CHECKS');
    console.log('  ─────────────────────────────────────────────────');
    const copperMean = allResults['copper']?.aggregate.mean_delta_pct;
    const silverMean = allResults['silver']?.aggregate.mean_delta_pct;
    const postMean   = allResults['postmodern']?.aggregate.mean_delta_pct;
    const modMean    = allResults['modern']?.aggregate.mean_delta_pct;

    const copperClean  = copperMean === 0;
    const silverShifts = silverMean !== 0;
    const postShifts   = postMean   !== 0;

    console.log(`  ✓ Copper = 0%:         ${copperClean  ? '✅ PASS' : `❌ FAIL (got ${copperMean}%)`}`);
    console.log(`  ✓ Silver shifts:       ${silverShifts ? `✅ PASS (${silverMean}%)` : '❌ FAIL'}`);
    console.log(`  ✓ Postmodern shifts:   ${postShifts   ? `✅ PASS (${postMean}%)` : '❌ FAIL'}`);
    console.log(`  ✓ Modern shifts:       ${modMean !== 0 ? `✅ PASS (${modMean}%)` : '❌ FAIL'}`);

    // Write output
    const report = {
      generated_at:     new Date().toISOString(),
      description:      'Lineage gravity sandbox distribution test — ENABLE_LINEAGE_GRAVITY=false globally, forced locally for observation only',
      sample_size_each: SAMPLE_SIZE,
      target_ages:      TARGET_AGES,
      validation: {
        copper_zero_delta:    copperClean,
        silver_nonzero_delta: silverShifts,
        postmodern_nonzero:   postShifts,
        modern_nonzero:       modMean !== 0,
      },
      results: allResults,
    };

    const reportsDir  = path.join(__dirname, '../../canon/reports');
    const publicDir   = path.join(__dirname, '../../client/public/reports');
    fs.mkdirSync(reportsDir, { recursive: true });
    fs.mkdirSync(publicDir,  { recursive: true });

    const jsonPath   = path.join(reportsDir, 'lineage_sandbox_effect.json');
    const publicPath = path.join(publicDir,  'lineage_sandbox_effect.json');
    fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2));
    fs.copyFileSync(jsonPath, publicPath);

    console.log(`\n  JSON → ${jsonPath}`);
    console.log(`  Static → ${publicPath}`);
    console.log('');

  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(err => {
  console.error('[LINEAGE-SANDBOX] Fatal:', err.message);
  process.exit(1);
});
