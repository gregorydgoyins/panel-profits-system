'use strict';

/**
 * LINEAGE MODIFIER DERIVATION SCRIPT
 *
 * Computes lineage_modifiers[productionAge][originEra] from stability-passing cohorts.
 * Eligible productionAge buckets: silver, independent, postmodern, modern.
 * Copper and bronze are excluded (only partial stability).
 *
 * Derivation method:
 *   1. For each eligible productionAge, collect surviving originEra cohorts (≥25 issues)
 *   2. Compute log10(median_price + 1) per cohort
 *   3. Mean-center: relative = (log_price - cohort_mean) / cohort_mean
 *   4. modifier = clamp(1.0 + relative, 0.85, 1.25)
 *   5. Ineligible productionAges → 1.0 for all originEras
 *   6. Missing originEras within eligible buckets → 1.0 (neutral, not enough data)
 *
 * Outputs:
 *   - canon/reports/lineage_modifiers_derivation.json  (audit trail)
 *   - canonical/lineage_modifiers.ts                   (canonical TS file)
 *   - canonical/lineage_modifiers_cjs.cjs              (CJS mirror)
 */

const { Pool } = require('pg');
const fs   = require('fs');
const path = require('path');

const pool = new Pool({ connectionString: process.env.SUPABASE_POOLER_URL });

const ELIGIBLE_AGES     = new Set(['silver', 'independent', 'postmodern', 'modern']);
const MIN_ISSUE_COUNT   = 25;
const MODIFIER_FLOOR    = 0.85;
const MODIFIER_CAP      = 1.25;
const ERA_ORDER         = ['platinum','golden','atomic','silver','bronze','copper','modern','independent','postmodern'];

function median(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[m-1]+s[m])/2 : s[m];
}
function mean(arr) {
  return arr.length ? arr.reduce((s,v)=>s+v,0)/arr.length : null;
}
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function round4(v) { return Math.round(v * 10000) / 10000; }

async function run() {
  const client = await pool.connect();
  try {
    console.log('\n  LINEAGE MODIFIER DERIVATION');
    console.log('  ──────────────────────────────────────────────');
    console.log('  Loading raw data...');

    const { rows } = await client.query(`
      SELECT
        w.origin_era,
        i.id        AS issue_id,
        v.id        AS variant_id,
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
    console.log(`  ${rows.length.toLocaleString()} records`);

    // Build cohorts
    const byAge = new Map();
    for (const r of rows) {
      if (!byAge.has(r.production_age)) byAge.set(r.production_age, new Map());
      const ageMap = byAge.get(r.production_age);
      if (!ageMap.has(r.origin_era)) {
        ageMap.set(r.origin_era, { issues: new Set(), prices: [] });
      }
      const c = ageMap.get(r.origin_era);
      c.issues.add(r.issue_id);
      c.prices.push(r.price_cents / 100);
    }

    // Compute log prices per surviving cohort
    const derivation = {};   // productionAge → originEra → derivation record
    const modifierTable = {}; // productionAge → originEra → modifier

    for (const age of ERA_ORDER) {
      const ageMap = byAge.get(age) || new Map();
      derivation[age] = {};
      modifierTable[age] = {};

      if (!ELIGIBLE_AGES.has(age)) {
        // Ineligible: all eras → 1.0
        derivation[age]._eligible = false;
        derivation[age]._reason   = 'productionAge did not pass stability test';
        for (const era of ERA_ORDER) modifierTable[age][era] = 1.0;
        continue;
      }

      derivation[age]._eligible = true;

      // Collect surviving cohorts
      const surviving = [];
      for (const era of ERA_ORDER) {
        const c = ageMap.get(era);
        if (!c || c.issues.size < MIN_ISSUE_COUNT) {
          derivation[age][era] = {
            status:      'excluded',
            reason:      c ? `issue_count=${c.issues.size} < ${MIN_ISSUE_COUNT}` : 'no data',
            modifier:    1.0,
          };
          modifierTable[age][era] = 1.0;
          continue;
        }
        const rawMedian   = median(c.prices);
        const logMedian   = Math.log10((rawMedian || 0) + 1);
        surviving.push({ era, rawMedian, logMedian, issueCount: c.issues.size });
      }

      if (surviving.length < 2) {
        // Too few cohorts to compute relative modifiers — all 1.0
        for (const s of surviving) {
          derivation[age][s.era] = { status: 'insufficient_cohorts', modifier: 1.0 };
          modifierTable[age][s.era] = 1.0;
        }
        continue;
      }

      const cohortMean = mean(surviving.map(s => s.logMedian));

      for (const s of surviving) {
        const relative  = (s.logMedian - cohortMean) / cohortMean;
        const raw       = 1.0 + relative;
        const modifier  = round4(clamp(raw, MODIFIER_FLOOR, MODIFIER_CAP));
        const clamped   = modifier !== round4(raw);

        derivation[age][s.era] = {
          status:           'active',
          issue_count:      s.issueCount,
          raw_median_price: round4(s.rawMedian),
          log_median_price: round4(s.logMedian),
          cohort_mean_log:  round4(cohortMean),
          relative_delta:   round4(relative),
          raw_modifier:     round4(raw),
          modifier,
          clamped,
        };
        modifierTable[age][s.era] = modifier;
      }
    }

    // Print table
    console.log('');
    console.log('  DERIVED MODIFIER TABLE');
    console.log('  ' + '─'.repeat(100));
    console.log('  ' + 'PROD AGE'.padEnd(14) + ERA_ORDER.map(e => e.substring(0,10).padStart(12)).join(''));
    console.log('  ' + '─'.repeat(100));

    for (const age of ERA_ORDER) {
      const eligible = ELIGIBLE_AGES.has(age);
      const row = ERA_ORDER.map(era => {
        const v = modifierTable[age][era];
        const s = v.toFixed(4);
        return s.padStart(12);
      }).join('');
      console.log('  ' + age.padEnd(14) + row + (eligible ? '' : '  (ineligible)'));
    }
    console.log('  ' + '─'.repeat(100));
    console.log('  Values: 1.0000 = neutral | >1 = lineage premium | <1 = lineage discount');
    console.log('  Bounds: floor=0.85, cap=1.25');
    console.log('');

    // Write derivation audit log
    const reportsDir = path.join(__dirname, '../../canon/reports');
    fs.mkdirSync(reportsDir, { recursive: true });
    const derivPath = path.join(reportsDir, 'lineage_modifiers_derivation.json');
    fs.writeFileSync(derivPath, JSON.stringify({
      generated_at:    new Date().toISOString(),
      eligible_ages:   [...ELIGIBLE_AGES],
      min_issue_count: MIN_ISSUE_COUNT,
      modifier_floor:  MODIFIER_FLOOR,
      modifier_cap:    MODIFIER_CAP,
      derivation_method: 'log10(median_price+1) per cohort, mean-centered within productionAge, clamped to [0.85,1.25]',
      derivation,
      modifier_table:  modifierTable,
    }, null, 2));

    // ── Write canonical/lineage_modifiers.ts ─────────────────────────────
    const canonDir = path.join(__dirname, '../../canonical');

    const tableLines = ERA_ORDER.map(age => {
      const eraLines = ERA_ORDER.map(era => {
        const v = modifierTable[age][era];
        return `    ${era}: ${v.toFixed(4)},`;
      }).join('\n');
      return `  ${age}: {\n${eraLines}\n  },`;
    }).join('\n');

    const tsContent = `// ── PANEL PROFITS — LINEAGE MODIFIER TABLE ────────────────────────────────
// Auto-derived by server/scripts/deriveLineageModifiers.cjs
// Derivation: log10(median_price+1), mean-centered per productionAge, clamped [0.85, 1.25]
// Eligible productionAges: silver, independent, postmodern, modern
// Ineligible ages (copper, bronze, platinum, golden, atomic): all modifiers = 1.0
// Feature flag (default OFF — sandbox only): ENABLE_LINEAGE_GRAVITY
// ─────────────────────────────────────────────────────────────────────────────

import type { OriginEra, ProductionAge } from './era_definitions.js';

// ── Feature flag ──────────────────────────────────────────────────────────────
export const ENABLE_LINEAGE_GRAVITY: boolean = false;

// ── Eligible productionAge buckets ────────────────────────────────────────────
export const LINEAGE_ELIGIBLE_AGES: ReadonlySet<ProductionAge> = new Set([
  'silver', 'independent', 'postmodern', 'modern',
] as ProductionAge[]);

// ── Modifier table ────────────────────────────────────────────────────────────
// lineage_modifiers[productionAge][originEra]
// Applies multiplicatively to price amplitude and spread curvature only.
// No effect on: liquidity depth baseline, volume modeling, scarcity math.
export const LINEAGE_MODIFIERS: Record<ProductionAge, Record<OriginEra, number>> = {
${tableLines}
};

// ── Lookup function ───────────────────────────────────────────────────────────
// Returns 1.0 if:
//   - feature flag is off
//   - productionAge is ineligible
//   - originEra is unknown
export function getLineageModifier(
  productionAge: ProductionAge | string,
  originEra: OriginEra | string | null | undefined,
): number {
  if (!ENABLE_LINEAGE_GRAVITY) return 1.0;
  if (!LINEAGE_ELIGIBLE_AGES.has(productionAge as ProductionAge)) return 1.0;
  if (!originEra) return 1.0;
  return LINEAGE_MODIFIERS[productionAge as ProductionAge]?.[originEra as OriginEra] ?? 1.0;
}
`;

    fs.writeFileSync(path.join(canonDir, 'lineage_modifiers.ts'), tsContent);

    // ── Write canonical/lineage_modifiers_cjs.cjs ─────────────────────────
    const cjsTableLines = ERA_ORDER.map(age => {
      const eraLines = ERA_ORDER.map(era => {
        const v = modifierTable[age][era];
        return `    ${era}: ${v.toFixed(4)},`;
      }).join('\n');
      return `  ${age}: {\n${eraLines}\n  },`;
    }).join('\n');

    const cjsContent = `'use strict';
// ── PANEL PROFITS — LINEAGE MODIFIER TABLE (CJS mirror) ───────────────────────
// Auto-derived by server/scripts/deriveLineageModifiers.cjs
// Mirror of canonical/lineage_modifiers.ts for CommonJS callers.
// ─────────────────────────────────────────────────────────────────────────────

const ENABLE_LINEAGE_GRAVITY = false;

const LINEAGE_ELIGIBLE_AGES = new Set(['silver', 'independent', 'postmodern', 'modern']);

const LINEAGE_MODIFIERS = {
${cjsTableLines}
};

function getLineageModifier(productionAge, originEra) {
  if (!ENABLE_LINEAGE_GRAVITY) return 1.0;
  if (!LINEAGE_ELIGIBLE_AGES.has(productionAge)) return 1.0;
  if (!originEra) return 1.0;
  return (LINEAGE_MODIFIERS[productionAge] && LINEAGE_MODIFIERS[productionAge][originEra]) || 1.0;
}

module.exports = { ENABLE_LINEAGE_GRAVITY, LINEAGE_ELIGIBLE_AGES, LINEAGE_MODIFIERS, getLineageModifier };
`;

    fs.writeFileSync(path.join(canonDir, 'lineage_modifiers_cjs.cjs'), cjsContent);

    console.log(`  Audit log → ${derivPath}`);
    console.log(`  TS file   → canonical/lineage_modifiers.ts`);
    console.log(`  CJS file  → canonical/lineage_modifiers_cjs.cjs`);
    console.log('');

  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(err => {
  console.error('[DERIVE-MODIFIERS] Fatal:', err.message);
  process.exit(1);
});
