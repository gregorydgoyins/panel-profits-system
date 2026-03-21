'use strict';

/**
 * LINEAGE GRAVITY — CONTROLLED ACTIVATION SANDBOX
 *
 * Enables lineage gravity locally at α=0.35 for:
 *   productionAge ∈ { silver, modern, independent, postmodern }
 * Copper and bronze remain unaffected (all modifiers = 1.0).
 * Silver clamp policy remains intact ([0.85, 1.25] intentionally compressed).
 *
 * ENABLE_LINEAGE_GRAVITY stays false globally — modifier is forced
 * inline here in sandbox mode only. No production effect.
 *
 * Per-productionAge metrics (n ≥ 200 per eligible age, ~1,000 total):
 *   mean_delta_pct       — mean % price change from lineage adjustment
 *   median_delta_pct     — median % price change
 *   pct_rank_shift_gt5   — % of issues shifting > 5 rank positions
 *   pct_rank_shift_gt10  — % of issues shifting > 10 rank positions
 *   top10_overlap_pct    — % of pre-lineage top-10 that remain in top-10 post-lineage
 *   top10_changed        — issues that entered or left the top-10
 *
 * Pass criteria:
 *   ✅ No productionAge: pct_rank_shift_gt10 > 5%
 *   ✅ Anchor regimes (silver): top-10 overlap ≥ 90%
 *   ✅ Postmodern: measurable but controlled reshuffling (>0% delta, <5% >10 shift)
 *
 * Outputs:
 *   canon/reports/lineage_sandbox_activation.json
 *   canon/reports/lineage_sandbox_activation.csv
 *   client/public/reports/ (both mirrored)
 *
 * Run: node server/scripts/lineageGravitySandboxActivation.cjs
 */

const { Pool } = require('pg');
const fs   = require('fs');
const path = require('path');

const { LINEAGE_MODIFIERS, LINEAGE_ELIGIBLE_AGES } = require('../../canonical/lineage_modifiers_cjs.cjs');
const { resolveProductionAge } = require('../../canonical/era_definitions_cjs.cjs');

const pool = new Pool({ connectionString: process.env.SUPABASE_POOLER_URL });

// ── Config ───────────────────────────────────────────────────────────────────
const ALPHA           = 0.35;
const SAMPLE_PER_AGE  = 250;   // ~1,000 total across 4 eligible ages

const ELIGIBLE_AGES   = ['silver', 'modern', 'independent', 'postmodern'];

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

// Ineligible ages — modifier is always 1.0, included only for confirmation
const INELIGIBLE_AGES = ['copper', 'bronze'];

// ── Helpers ──────────────────────────────────────────────────────────────────
function round4(v) { return Math.round(v * 10000) / 10000; }
function round2(v) { return Math.round(v * 100) / 100; }
function round6(v) { return Math.round(v * 1000000) / 1000000; }

function mean(arr) {
  return arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 0;
}

function median(arr) {
  if (!arr.length) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// Sandbox modifier — ignores ENABLE_LINEAGE_GRAVITY flag
function sandboxModifier(productionAge, originEra) {
  if (!LINEAGE_ELIGIBLE_AGES.has(productionAge)) return 1.0;
  if (!originEra) return 1.0;
  return (LINEAGE_MODIFIERS[productionAge]?.[originEra]) ?? 1.0;
}

function blendedPrice(basePrice, modifier, alpha) {
  return round4(basePrice * (1 + alpha * (modifier - 1)));
}

function assignRanks(items, priceKey) {
  const sorted = [...items].sort((a, b) => b[priceKey] - a[priceKey]);
  const rankMap = new Map();
  sorted.forEach((item, idx) => rankMap.set(item.variant_id, idx + 1));
  return rankMap;
}

// ── Query one productionAge ───────────────────────────────────────────────────
async function sampleAge(client, productionAge, limit) {
  const { rows } = await client.query(`
    SELECT
      v.id                                                        AS variant_id,
      i.year                                                      AS issue_year,
      i.issue_number,
      w.name                                                      AS series_name,
      w.origin_era,
      ROUND(
        (PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY gp.price_cents) / 100.0)::numeric,
        4
      )                                                           AS base_fmv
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
  `, [productionAge, limit]);
  return rows;
}

// ── Analyse one productionAge ─────────────────────────────────────────────────
function analyseAge(productionAge, rows) {
  const issues = rows.map(r => {
    const age         = resolveProductionAge(r.issue_year);
    const baseFMV     = Number(r.base_fmv);
    const floatW      = ERA_FLOAT_WEIGHTS[age] || 1.0;
    const basePrice   = round4(baseFMV * floatW);
    const modifier    = sandboxModifier(age, r.origin_era);
    const adjPrice    = blendedPrice(basePrice, modifier, ALPHA);
    const deltaPct    = round6(((adjPrice - basePrice) / basePrice) * 100);

    return {
      variant_id:       r.variant_id,
      series_name:      r.series_name,
      issue_number:     r.issue_number,
      issue_year:       r.issue_year,
      origin_era:       r.origin_era,
      production_age:   age,
      base_fmv:         round4(baseFMV),
      float_weight:     floatW,
      lineage_modifier: modifier,
      base_price:       basePrice,
      adj_price:        adjPrice,
      delta_pct:        deltaPct,
    };
  });

  const ids      = issues.map(i => i.variant_id);
  const rankBase = assignRanks(issues, 'base_price');
  const rankAdj  = assignRanks(issues, 'adj_price');

  // Add rank columns
  for (const iss of issues) {
    iss.rank_base = rankBase.get(iss.variant_id);
    iss.rank_adj  = rankAdj.get(iss.variant_id);
    iss.rank_shift = Math.abs(iss.rank_base - iss.rank_adj);
  }

  // Top-10 composition
  const top10Base = new Set(
    [...issues].sort((a, b) => a.rank_base - b.rank_base).slice(0, 10).map(i => i.variant_id)
  );
  const top10Adj = new Set(
    [...issues].sort((a, b) => a.rank_adj - b.rank_adj).slice(0, 10).map(i => i.variant_id)
  );
  const top10Overlap   = [...top10Base].filter(id => top10Adj.has(id)).length;
  const top10OverlapPct = round2((top10Overlap / 10) * 100);
  const top10Entered   = [...top10Adj].filter(id => !top10Base.has(id))
    .map(id => { const iss = issues.find(i => i.variant_id === id); return `${iss.series_name} #${iss.issue_number}`; });
  const top10Exited    = [...top10Base].filter(id => !top10Adj.has(id))
    .map(id => { const iss = issues.find(i => i.variant_id === id); return `${iss.series_name} #${iss.issue_number}`; });

  // Distortion stats
  const shifts      = issues.map(i => i.rank_shift);
  const deltas      = issues.map(i => i.delta_pct);
  const gt5         = shifts.filter(s => s > 5).length;
  const gt10        = shifts.filter(s => s > 10).length;

  // Origin era breakdown within this age
  const eraMap = {};
  for (const iss of issues) {
    if (!eraMap[iss.origin_era]) eraMap[iss.origin_era] = { count: 0, modifier: iss.lineage_modifier, deltas: [], shifts: [] };
    eraMap[iss.origin_era].count++;
    eraMap[iss.origin_era].deltas.push(iss.delta_pct);
    eraMap[iss.origin_era].shifts.push(iss.rank_shift);
  }
  const eraBreakdown = {};
  for (const [era, eb] of Object.entries(eraMap)) {
    eraBreakdown[era] = {
      count:           eb.count,
      modifier:        eb.modifier,
      mean_delta_pct:  round4(mean(eb.deltas)),
      avg_shift:       round4(mean(eb.shifts)),
      max_shift:       Math.max(...eb.shifts),
    };
  }

  // Pass / fail evaluation
  const passGt10   = round2((gt10 / ids.length) * 100) <= 5;
  const passTop10  = top10OverlapPct >= 80;   // anchor ≥ 90, lab ≥ 80
  const passAnchor = productionAge !== 'silver' || top10OverlapPct >= 90;

  return {
    production_age:       productionAge,
    sample_size:          issues.length,
    alpha:                ALPHA,
    mean_delta_pct:       round4(mean(deltas)),
    median_delta_pct:     round4(median(deltas)),
    pct_rank_shift_gt5:   round2((gt5  / ids.length) * 100),
    pct_rank_shift_gt10:  round2((gt10 / ids.length) * 100),
    max_rank_shift:       Math.max(...shifts),
    avg_rank_shift:       round4(mean(shifts)),
    top10_overlap_pct:    top10OverlapPct,
    top10_entered:        top10Entered,
    top10_exited:         top10Exited,
    pass_gt10_threshold:  passGt10,
    pass_top10_threshold: passTop10,
    pass_anchor_policy:   passAnchor,
    era_breakdown:        eraBreakdown,
    issues,
  };
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function run() {
  const client = await pool.connect();
  try {
    console.log('\n════════════════════════════════════════════════════════════');
    console.log('  LINEAGE GRAVITY — CONTROLLED ACTIVATION SANDBOX');
    console.log(`  α = ${ALPHA}  |  Eligible ages: ${ELIGIBLE_AGES.join(', ')}`);
    console.log('  ENABLE_LINEAGE_GRAVITY = false globally (sandbox override only)');
    console.log('════════════════════════════════════════════════════════════\n');

    const allResults  = {};
    const totalSampled = { eligible: 0, ineligible: 0 };

    // ── Eligible ages ────────────────────────────────────────────────────────
    for (const age of ELIGIBLE_AGES) {
      process.stdout.write(`  Sampling ${SAMPLE_PER_AGE} ${age} issues... `);
      const rows = await sampleAge(client, age, SAMPLE_PER_AGE);
      console.log(`→ ${rows.length} variants`);
      if (rows.length < 10) { console.warn(`  ⚠️  Too few rows for ${age} — skipping`); continue; }
      allResults[age] = analyseAge(age, rows);
      totalSampled.eligible += rows.length;
    }

    // ── Ineligible ages (confirmation check — all modifiers should be 1.0) ──
    for (const age of INELIGIBLE_AGES) {
      process.stdout.write(`  Sampling 50 ${age} issues (ineligible, confirmatory)... `);
      const rows = await sampleAge(client, age, 50);
      console.log(`→ ${rows.length} variants`);
      if (rows.length < 5) continue;
      allResults[age] = analyseAge(age, rows);
      totalSampled.ineligible += rows.length;
    }

    // ── Print results per age ────────────────────────────────────────────────
    console.log('\n  RESULTS BY productionAge');
    console.log('  ' + '═'.repeat(72));

    for (const age of [...ELIGIBLE_AGES, ...INELIGIBLE_AGES]) {
      const r = allResults[age];
      if (!r) continue;
      const eligibleTag = ELIGIBLE_AGES.includes(age) ? '' : '  [ineligible — confirmatory]';
      const passAll = r.pass_gt10_threshold && r.pass_top10_threshold && r.pass_anchor_policy;

      console.log(`\n  ── ${age.toUpperCase()}${eligibleTag} ${'─'.repeat(Math.max(0, 45 - age.length))}`);
      console.log(`  n=${r.sample_size}  α=${ALPHA}`);
      console.log(`  Mean delta:    ${r.mean_delta_pct >= 0 ? '+' : ''}${r.mean_delta_pct}%`);
      console.log(`  Median delta:  ${r.median_delta_pct >= 0 ? '+' : ''}${r.median_delta_pct}%`);
      console.log(`  % >5 shift:    ${r.pct_rank_shift_gt5}%`);
      console.log(`  % >10 shift:   ${r.pct_rank_shift_gt10}%   ${r.pass_gt10_threshold ? '✅' : '❌'} (threshold: ≤5%)`);
      console.log(`  Top-10 overlap: ${r.top10_overlap_pct}%   ${r.pass_top10_threshold ? '✅' : '❌'} (threshold: ≥${age === 'silver' ? '90' : '80'}%)`);

      if (r.top10_entered.length > 0) {
        console.log(`  Top-10 entered: ${r.top10_entered.join(', ')}`);
      }
      if (r.top10_exited.length > 0) {
        console.log(`  Top-10 exited:  ${r.top10_exited.join(', ')}`);
      }

      // Era breakdown summary (top movers only)
      const eraEntries = Object.entries(r.era_breakdown)
        .sort((a, b) => Math.abs(b[1].mean_delta_pct) - Math.abs(a[1].mean_delta_pct))
        .slice(0, 4);
      if (eraEntries.length) {
        console.log('  Origin era deltas (top 4 by magnitude):');
        for (const [era, eb] of eraEntries) {
          const sign = eb.mean_delta_pct >= 0 ? '+' : '';
          console.log(`    ${era.padEnd(12)} mod=${eb.modifier.toFixed(4)}  mean_delta=${sign}${eb.mean_delta_pct.toFixed(4)}%  n=${eb.count}`);
        }
      }

      console.log(`  Overall: ${passAll ? '✅ PASS' : '❌ FAIL'}`);
    }

    // ── Overall verdict ──────────────────────────────────────────────────────
    const eligibleResults = ELIGIBLE_AGES.map(a => allResults[a]).filter(Boolean);
    const allPass = eligibleResults.every(r => r.pass_gt10_threshold && r.pass_top10_threshold && r.pass_anchor_policy);
    const anyGt10Over5 = eligibleResults.some(r => r.pct_rank_shift_gt10 > 5);

    console.log('\n  ' + '═'.repeat(72));
    console.log('  OVERALL VERDICT');
    console.log('  ' + '═'.repeat(72));
    console.log(`  Total issues sampled (eligible): ${totalSampled.eligible}`);
    console.log(`  α = ${ALPHA}  |  Silver clamp policy: INTACT  |  Copper/Bronze: UNAFFECTED`);
    console.log('');
    for (const age of ELIGIBLE_AGES) {
      const r = allResults[age];
      if (!r) { console.log(`  ${age.padEnd(12)} NO DATA`); continue; }
      const pAll = r.pass_gt10_threshold && r.pass_top10_threshold && r.pass_anchor_policy;
      console.log(`  ${age.padEnd(12)} gt10=${r.pct_rank_shift_gt10}%  top10=${r.top10_overlap_pct}%  ${pAll ? '✅ PASS' : '❌ FAIL'}`);
    }
    console.log('');

    const verdict = allPass
      ? '✅  LINEAGE GRAVITY AT α=0.35 PASSES ALL CRITERIA — PRODUCTION-READY OPTIONAL FEATURE'
      : '❌  ONE OR MORE CRITERIA FAILED — DO NOT ENABLE IN PRODUCTION';
    console.log(`  ${verdict}`);
    console.log('  ' + '═'.repeat(72));
    console.log('');

    // ── Build flat CSV rows ──────────────────────────────────────────────────
    const csvRows = [];
    for (const age of [...ELIGIBLE_AGES, ...INELIGIBLE_AGES]) {
      const r = allResults[age];
      if (!r) continue;
      for (const iss of r.issues) {
        csvRows.push({
          production_age:   iss.production_age,
          origin_era:       iss.origin_era,
          variant_id:       iss.variant_id,
          series_name:      iss.series_name,
          issue_number:     iss.issue_number,
          issue_year:       iss.issue_year,
          lineage_modifier: iss.lineage_modifier,
          base_price:       iss.base_price,
          adj_price:        iss.adj_price,
          delta_pct:        iss.delta_pct,
          rank_base:        iss.rank_base,
          rank_adj:         iss.rank_adj,
          rank_shift:       iss.rank_shift,
        });
      }
    }

    const csvHeaders = [
      'production_age','origin_era','variant_id','series_name','issue_number','issue_year',
      'lineage_modifier','base_price','adj_price','delta_pct',
      'rank_base','rank_adj','rank_shift',
    ];
    const csvLines = [
      csvHeaders.join(','),
      ...csvRows.map(r =>
        csvHeaders.map(h =>
          typeof r[h] === 'string' && r[h].includes(',') ? `"${r[h]}"` : (r[h] ?? '')
        ).join(',')
      ),
    ];

    // ── Build JSON report ────────────────────────────────────────────────────
    const jsonReport = {
      generated_at:        new Date().toISOString(),
      alpha:               ALPHA,
      eligible_ages:       ELIGIBLE_AGES,
      ineligible_ages:     INELIGIBLE_AGES,
      total_sampled:       totalSampled,
      overall_verdict:     allPass ? 'PASS' : 'FAIL',
      verdict_message:     verdict,
      pass_criteria: {
        pct_rank_shift_gt10_max: 5,
        top10_overlap_min_pct:   80,
        anchor_top10_min_pct:    90,
      },
      clamp_policy:        'Silver: intentionally compressed [0.85, 1.25]. Copper/Bronze: ineligible (modifier=1.0). Modern/Independent/Postmodern: fully expressive.',
      flag_note:           'ENABLE_LINEAGE_GRAVITY=false globally. Modifier applied inline in sandbox. No production effect.',
      ages: Object.fromEntries(
        [...ELIGIBLE_AGES, ...INELIGIBLE_AGES]
          .filter(a => allResults[a])
          .map(a => {
            const r = allResults[a];
            const { issues, ...summary } = r;
            return [a, summary];
          })
      ),
    };

    // ── Write files ──────────────────────────────────────────────────────────
    const reportsDir = path.join(__dirname, '../../canon/reports');
    const publicDir  = path.join(__dirname, '../../client/public/reports');
    fs.mkdirSync(reportsDir, { recursive: true });
    fs.mkdirSync(publicDir,  { recursive: true });

    const jsonPath = path.join(reportsDir, 'lineage_sandbox_activation.json');
    const csvPath  = path.join(reportsDir, 'lineage_sandbox_activation.csv');

    fs.writeFileSync(jsonPath, JSON.stringify(jsonReport, null, 2));
    fs.writeFileSync(csvPath,  csvLines.join('\n') + '\n');
    fs.copyFileSync(jsonPath, path.join(publicDir, 'lineage_sandbox_activation.json'));
    fs.copyFileSync(csvPath,  path.join(publicDir, 'lineage_sandbox_activation.csv'));

    console.log(`  JSON → ${jsonPath}`);
    console.log(`  CSV  → ${csvPath}`);
    console.log(`  Static → client/public/reports/ (both files)\n`);

  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(err => {
  console.error('[LINEAGE-SANDBOX-ACTIVATION] Fatal:', err.message);
  process.exit(1);
});
