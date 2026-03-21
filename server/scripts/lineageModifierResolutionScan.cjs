'use strict';

/**
 * lineageModifierResolutionScan.cjs
 *
 * LINEAGE MODIFIER RESOLUTION SCAN
 * Reads canon/reports/lineage_modifiers_derivation.json and emits a
 * per-productionAge × originEra breakdown showing:
 *   raw_relative_delta    — log10-mean-centered delta before any clamping
 *   unclamped_modifier    — raw_modifier before [0.85, 1.25] clamp
 *   clamped_modifier      — final value in LINEAGE_MODIFIERS table
 *   is_clamped            — true if clamp changed the value
 *   issue_count           — sample size that drove the derivation
 *
 * Resolution analysis per productionAge:
 *   distinct_unclamped    — unique raw_modifier values
 *   distinct_clamped      — unique clamped_modifier values
 *   resolution_lost       — distinct_unclamped > distinct_clamped
 *   pattern               — Pattern A (uniform) or Pattern B (differentiated)
 *
 * Eligible productionAges: silver, modern, independent, postmodern
 *
 * Run: node server/scripts/lineageModifierResolutionScan.cjs
 */

const fs   = require('fs');
const path = require('path');

const DERIVATION_FILE = path.join(__dirname, '../../canon/reports/lineage_modifiers_derivation.json');
const REPORT_DIR      = path.join(__dirname, '../../canon/reports');
const STATIC_DIR      = path.join(__dirname, '../../client/public/reports');

const ELIGIBLE_AGES   = ['silver', 'modern', 'independent', 'postmodern'];

// ── Load derivation ─────────────────────────────────────────────────────────
if (!fs.existsSync(DERIVATION_FILE)) {
  console.error('❌ Derivation file not found:', DERIVATION_FILE);
  process.exit(1);
}
const derivation = JSON.parse(fs.readFileSync(DERIVATION_FILE, 'utf8'));

// ── Build resolution table ──────────────────────────────────────────────────
const rows = [];   // flat rows for CSV
const byAge = {};  // nested structure for JSON

console.log('\n════════════════════════════════════════════════════════════');
console.log('  LINEAGE MODIFIER RESOLUTION SCAN');
console.log('  Clamp: [0.85, 1.25] | Derivation: log10(median_price+1) mean-centered');
console.log('════════════════════════════════════════════════════════════\n');

for (const age of ELIGIBLE_AGES) {
  const ageData = derivation.derivation[age];
  if (!ageData || !ageData._eligible) continue;

  const activeEras = Object.entries(ageData)
    .filter(([k, v]) => !k.startsWith('_') && typeof v === 'object' && v.status === 'active')
    .map(([era, v]) => ({
      era,
      issue_count:         v.issue_count,
      raw_median_price:    v.raw_median_price,
      raw_relative_delta:  v.relative_delta,
      unclamped_modifier:  v.raw_modifier,
      clamped_modifier:    v.modifier,
      is_clamped:          v.clamped === true,
    }));

  const excludedEras = Object.entries(ageData)
    .filter(([k, v]) => !k.startsWith('_') && typeof v === 'object' && v.status !== 'active')
    .map(([era, v]) => ({
      era,
      status: v.status,
      reason: v.reason,
      modifier: v.modifier,
    }));

  // Resolution analysis
  const unclampedSet = new Set(activeEras.map(r => r.unclamped_modifier.toFixed(4)));
  const clampedSet   = new Set(activeEras.map(r => r.clamped_modifier.toFixed(4)));
  const resolutionLost = unclampedSet.size > clampedSet.size;

  // Identify collapsed groups (eras that were distinct unclamped but share a clamped value)
  const collapsedGroups = [];
  const clampedGroups = {};
  for (const r of activeEras) {
    const key = r.clamped_modifier.toFixed(4);
    if (!clampedGroups[key]) clampedGroups[key] = [];
    clampedGroups[key].push(r.era);
  }
  for (const [val, eras] of Object.entries(clampedGroups)) {
    if (eras.length > 1) collapsedGroups.push({ clamped_to: parseFloat(val), eras });
  }

  // Pattern determination
  let pattern, patternNote;
  if (!resolutionLost && activeEras.length >= 3) {
    pattern = 'B';
    patternNote = 'Multiple origin eras differentiate; clamp preserves all resolution';
  } else if (resolutionLost && collapsedGroups.some(g => g.eras.length >= 2)) {
    pattern = 'A';
    patternNote = 'Clamping compresses distinct eras to same modifier — resolution lost';
  } else if (activeEras.length <= 2) {
    pattern = 'A';
    patternNote = 'Too few active eras to differentiate (sparse corpus in this productionAge)';
  } else {
    pattern = 'B';
    patternNote = 'Clamp not compressing meaningful resolution';
  }

  // Min/max range
  const minUnclamped = Math.min(...activeEras.map(r => r.unclamped_modifier));
  const maxUnclamped = Math.max(...activeEras.map(r => r.unclamped_modifier));
  const minClamped   = Math.min(...activeEras.map(r => r.clamped_modifier));
  const maxClamped   = Math.max(...activeEras.map(r => r.clamped_modifier));

  byAge[age] = {
    productionAge:         age,
    active_era_count:      activeEras.length,
    excluded_era_count:    excludedEras.length,
    distinct_unclamped:    unclampedSet.size,
    distinct_clamped:      clampedSet.size,
    resolution_lost:       resolutionLost,
    collapsed_groups:      collapsedGroups,
    unclamped_range:       { min: minUnclamped, max: maxUnclamped },
    clamped_range:         { min: minClamped, max: maxClamped },
    pattern,
    pattern_note:          patternNote,
    active_eras:           activeEras,
    excluded_eras:         excludedEras,
  };

  // Console output
  const clampedAny = activeEras.some(r => r.is_clamped);
  console.log(`── ${age.toUpperCase()} — Pattern ${pattern} ──────────────────────────────────`);
  console.log(`   Active eras: ${activeEras.length}  |  Distinct unclamped: ${unclampedSet.size}  |  Distinct clamped: ${clampedSet.size}  |  Resolution lost: ${resolutionLost ? '⚠️  YES' : '✅ NO'}`);

  const COL = { era: 13, cnt: 7, delta: 10, unc: 18, clp: 18, flag: 6 };
  const header = [
    'originEra'.padEnd(COL.era),
    'count'.padStart(COL.cnt),
    'delta'.padStart(COL.delta),
    'unclamped_mod'.padStart(COL.unc),
    'clamped_mod'.padStart(COL.clp),
    'clip?'.padStart(COL.flag),
  ].join('  ');
  console.log('   ' + header);
  console.log('   ' + '─'.repeat(header.length));

  for (const r of activeEras.sort((a, b) => b.unclamped_modifier - a.unclamped_modifier)) {
    const clipFlag = r.is_clamped ? '⚠️ ' : '   ';
    const line = [
      r.era.padEnd(COL.era),
      String(r.issue_count).padStart(COL.cnt),
      (r.raw_relative_delta >= 0 ? '+' : '') + r.raw_relative_delta.toFixed(4).padStart(COL.delta - 1),
      r.unclamped_modifier.toFixed(4).padStart(COL.unc),
      r.clamped_modifier.toFixed(4).padStart(COL.clp),
      clipFlag,
    ].join('  ');
    console.log('   ' + line);

    // Flat CSV row
    rows.push({
      productionAge:       age,
      originEra:           r.era,
      issue_count:         r.issue_count,
      raw_relative_delta:  r.raw_relative_delta,
      unclamped_modifier:  r.unclamped_modifier,
      clamped_modifier:    r.clamped_modifier,
      is_clamped:          r.is_clamped,
      resolution_lost:     resolutionLost,
      pattern,
    });
  }

  if (collapsedGroups.length > 0) {
    console.log(`\n   ⚠️  COLLAPSED GROUPS (distinct before clamp → same after):`);
    for (const g of collapsedGroups) {
      console.log(`      ${g.eras.join(', ')} → all clamped to ${g.clamped_to}`);
    }
  }

  console.log(`\n   ${patternNote}\n`);
}

// ── Summary ─────────────────────────────────────────────────────────────────
console.log('════════════════════════════════════════════════════════════');
console.log('  SUMMARY\n');
for (const age of ELIGIBLE_AGES) {
  const a = byAge[age];
  if (!a) continue;
  const lostStr = a.resolution_lost ? `⚠️  LOST (${a.distinct_unclamped} → ${a.distinct_clamped} distinct)` : `✅  PRESERVED (${a.distinct_clamped} distinct)`;
  console.log(`  ${age.padEnd(12)} Pattern ${a.pattern}  Resolution: ${lostStr}`);
}
console.log('\n  INTERPRETATION:');
console.log('  Pattern A = structurally uniform within clamped space; few distinct modifiers');
console.log('  Pattern B = origin eras differentiate; full resolution preserved through clamp');
console.log('════════════════════════════════════════════════════════════\n');

// ── Write JSON ───────────────────────────────────────────────────────────────
const jsonReport = {
  generated_at:     new Date().toISOString(),
  clamp_floor:      0.85,
  clamp_cap:        1.25,
  eligible_ages:    ELIGIBLE_AGES,
  derivation_source: 'canon/reports/lineage_modifiers_derivation.json',
  interpretation: {
    'Pattern A': 'Structurally uniform — few distinct modifiers after clamping; atomic is outlier in silver',
    'Pattern B': 'Differentiated — multiple origin eras produce meaningfully distinct modifiers; resolution preserved through clamp',
  },
  ages: byAge,
};

fs.mkdirSync(REPORT_DIR, { recursive: true });
fs.mkdirSync(STATIC_DIR, { recursive: true });

const jsonPath   = path.join(REPORT_DIR,  'lineage_modifier_resolution_by_age.json');
const csvPath    = path.join(REPORT_DIR,  'lineage_modifier_resolution_by_age.csv');
const jsonStatic = path.join(STATIC_DIR,  'lineage_modifier_resolution_by_age.json');
const csvStatic  = path.join(STATIC_DIR,  'lineage_modifier_resolution_by_age.csv');

fs.writeFileSync(jsonPath,   JSON.stringify(jsonReport, null, 2));
fs.writeFileSync(jsonStatic, JSON.stringify(jsonReport, null, 2));

// ── Write CSV ────────────────────────────────────────────────────────────────
const csvHeader = 'productionAge,originEra,issue_count,raw_relative_delta,unclamped_modifier,clamped_modifier,is_clamped,resolution_lost,pattern';
const csvLines  = rows.map(r =>
  [r.productionAge, r.originEra, r.issue_count,
   r.raw_relative_delta, r.unclamped_modifier, r.clamped_modifier,
   r.is_clamped, r.resolution_lost, r.pattern].join(',')
);
const csvContent = [csvHeader, ...csvLines].join('\n');
fs.writeFileSync(csvPath,   csvContent);
fs.writeFileSync(csvStatic, csvContent);

console.log(`JSON → ${jsonPath}`);
console.log(`CSV  → ${csvPath}`);
console.log(`Static → client/public/reports/ (both files)\n`);
