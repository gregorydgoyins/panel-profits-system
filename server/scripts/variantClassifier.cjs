'use strict';
/**
 * Variant Classifier — Panel Profits Sovereign Architecture
 *
 * Assigns asset_class (SOV/STD/OTC), market_lane (1/2/2.5/3/4),
 * AND artifact_type (base_issue/true_variant) to every row
 * in comic_instrument_market_artifacts.
 *
 * Binary classification — no stubs:
 *   Every artifact is either the direct/base copy of an issue, or a variant of it.
 *   There is no third category.
 *
 * artifact_type resolution:
 *   base_issue   — variant_key ∈ BASE_SET (standard/direct/base/regular),
 *                  OR no base sibling exists for the issue and it is not a
 *                  positively-identified variant (lone copy = base copy)
 *   true_variant — variant_key positively identified as a named/print/retailer
 *                  variant, OR a base sibling already exists for the issue
 *
 * Classification rules (4-class model):
 *   SOV:     base copy whose issue has sovereign_grade set AND top price ≥ $45
 *   VARIANT: true_variant artifact with top price ≥ $30 (scarcity-driven)
 *   STD:     any artifact with top-grade price $20–$44.99 AND sales_volume > 0
 *   OTC:     price < $20, sales_volume = 0/null, or no grade data at all
 *
 * VARIANT artifacts never influence sovereign_grade, anchor_grade, or sovereign pricing.
 *
 * ANCHOR is a price concept (the grade with peak transaction volume), not a class label.
 * CPR is retired — those instruments are now STD.
 * market_lane from the variant's best available grade:
 *   9.8+    → '1'  (Sovereign)
 *   9.4–9.6 → '3'  (Trophy)
 *   4.0–9.2 → '2'  (Graded Spine)
 *   <4.0    → '2.5' (Transitional)
 *   none    → '4'  (Raw / ungraded)
 *
 * GUARD: Writes only to comic_instrument_market_artifacts.asset_class,
 *        comic_instrument_market_artifacts.market_lane, and
 *        comic_instrument_market_artifacts.artifact_type.
 */

const pg = require('pg');
const fs = require('fs');
const path = require('path');

console.log('VARIANT CLASSIFIER: writes to comic_instrument_market_artifacts.asset_class, market_lane, artifact_type.\n');

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 5
});

// ── Manual editorial overrides — applied after algorithmic classification ─────
// Use sparingly: only for cases where the algorithm cannot distinguish a reprint
// or misclassified relaunch from an original sovereign instrument.
// Format: variant_id → { assetClass, marketLane, artifactType, reason }
const MANUAL_OVERRIDES = {
  // Action Comics #1 (2011) New 52 relaunch — reprint-era reuse of historic numbering, not original
  '4e67b029-a990-4aab-9e4a-a2d9c208ff0e': { assetClass: 'STD', marketLane: '2', artifactType: 'true_variant', reason: 'New 52 relaunch — reprint of Golden Age numbering, not the original 1938 instrument' },
};

// ── Base copy: the plain direct edition of the issue — no variant, no gimmick, no special cover ──
// 'standard', 'direct', 'base', 'regular' are synonyms for the same thing.
// Different publishers/distributors used different words; none of these is a variant.
// 'cover-a'/'cover-b' are alternate cover variants — NOT direct editions → true_variant.
// Rule: "A variant is anything other than a direct."
const BASE_SET = new Set(['standard', 'direct', 'base', 'regular']);

// ── Named/retailer/print variant detection — these classify as true_variant ──────────────
// Named artist variants (retailer incentive variants).
// Each entry here represents a superstar cover artist whose name on a variant_key
// definitively marks the record as a true variant, not the base direct copy.
const ARTIST_KEYS = new Set([
  // Tier 1 — Superstar cover artists (ubiquitous in modern variant market)
  'dell\'otto', 'dell\'otto-virgin',
  'lee', 'lee-virgin',
  'young', 'young-virgin',
  'kirkham', 'kirkham-virgin',
  'campbell', 'campbell-virgin',
  'adams', 'adams-virgin',
  'brooks', 'brooks-virgin',
  'bermejo', 'bermejo-virgin',
  'mattina', 'mattina-virgin',
  'momoko', 'momoko-virgin',
  'nakayama', 'nakayama-virgin',
  'ross', 'ross-virgin',
  'dauterman', 'dauterman-virgin',
  'crain', 'crain-virgin',
  'mayhew', 'mayhew-virgin',
  'parrillo', 'parrillo-virgin',
  'jimenez', 'jimenez-virgin',
  'lim', 'lim-virgin',
  'andrews', 'andrews-virgin',
  'chew', 'chew-virgin',
  'bagley', 'bagley-virgin',
  'szerdy', 'szerdy-virgin',
  'ramos', 'ramos-virgin',
  'quesada', 'quesada-virgin',
  'cassaday', 'cassaday-virgin',
  'cho', 'cho-virgin',
  'finch', 'finch-virgin',
  'mcguinness', 'mcguinness-virgin',
  'turini', 'turini-virgin',
  'bartel', 'bartel-virgin',
  'stjepan', 'stjepan-virgin',
  'frison', 'frison-virgin',
  'granov', 'granov-virgin',
  'yu', 'yu-virgin',
  'cheung', 'cheung-virgin',
  'pham', 'pham-virgin',
  'maleev', 'maleev-virgin',
  'mcniven', 'mcniven-virgin',
  'romita', 'romita-virgin',
  'coipel', 'coipel-virgin',
  'larroca', 'larroca-virgin',
  'larocca', 'larocca-virgin',
  'buffagni', 'buffagni-virgin',
  'johnson', 'johnson-virgin',
  'land', 'land-virgin',
  'leinil', 'leinil-virgin',
  'dodson', 'dodson-virgin',
  'garney', 'garney-virgin',
  'weeks', 'weeks-virgin',
  'silvestri', 'silvestri-virgin',
  'tan', 'tan-virgin',
  'humberto', 'humberto-virgin',
  'ferry', 'ferry-virgin',
  'deodato', 'deodato-virgin',
  'epting', 'epting-virgin',
  'fiumara', 'fiumara-virgin',
  'samnee', 'samnee-virgin',
  'bachalo', 'bachalo-virgin',
  'lark', 'lark-virgin',
  'mack', 'mack-virgin',
  'chaykin', 'chaykin-virgin',
  'bisley', 'bisley-virgin',
  'sienkiewicz', 'sienkiewicz-virgin',
  'linsner', 'linsner-virgin',
  'hughes', 'hughes-virgin',
  'adam-hughes', 'j-scott-campbell',
  'frank-cho', 'frank-miller',
  'alex-ross', 'bill-sienkiewicz',
  // Tier 2 — Prominent modern cover artists added from unknown-key audit
  'tedesco', 'tedesco-virgin',       // Lucio Parrillo-era horror/fantasy specialist
  'gleason', 'gleason-virgin',       // Patrick Gleason — DC/Marvel flagship covers
  'mercado', 'mercado-virgin',       // Inhyuk Lee/Mercado — Marvel modern covers
  'artgerm', 'artgerm-virgin',       // Stanley "Artgerm" Lau — DC/Marvel superstar
  'daniel', 'daniel-virgin',         // Tony Daniel — Batman, Deathstroke
  'jones', 'jones-virgin',           // J.G. Jones, Joëlle Jones, Kelley Jones
  'bianchi', 'bianchi-virgin',       // Simone Bianchi — Marvel prestige covers
  // Additional common unknowns from classifier report
  'tedesco', 'gleason', 'artgerm',
  'combo-pack',                      // bundled variant pack
]);

// Print/edition variants
const PRINT_KEYS = new Set([
  'newsstand', '2nd-print', '3rd-print', '4th-print', '5th-print',
  '2nd-printing', '3rd-printing', '4th-printing', '5th-printing',
  'paperback', 'hardcover', 'tpb',
  'signed', 'signature', 'ss', 'convention', 'con-exclusive',
  'ratio', 'foil', 'blank', 'sketch', 'blank-sketch', 'virgin',
  'jewelers', 'whitman', 'price-variant', 'type-1', 'type-2',
  'dc-universe', 'newsstand-variant', 'direct-edition',
]);

// Generic labels that indicate a non-base variant
const GENERIC_VARIANT_KEYS = new Set(['variant', 'variant-cover']);

function isVariantEdition(variantKey) {
  if (!variantKey) return false;
  const k = variantKey.toLowerCase();
  if (PRINT_KEYS.has(k)) return true;
  if (ARTIST_KEYS.has(k)) return true;
  if (GENERIC_VARIANT_KEYS.has(k)) return true;
  if (k.endsWith('-virgin')) return true;
  if (/^\d+:\d+/.test(k)) return true;
  return false;
}

function isPcKey(variantKey) {
  return variantKey && variantKey.startsWith('pc-');
}

function isBaseSet(variantKey) {
  if (!variantKey) return false;
  return BASE_SET.has(variantKey.toLowerCase());
}

function gradeToLane(gradeFloat) {
  if (gradeFloat === null || gradeFloat === undefined) return '4';
  if (gradeFloat >= 9.8) return '1';
  if (gradeFloat >= 9.4) return '3';
  if (gradeFloat >= 4.0) return '2';
  if (gradeFloat > 0) return '2.5';
  return '4';
}

async function run() {
  const startTime = Date.now();

  // ── Load all variants ────────────────────────────────────────────────────
  //
  // top_price_cents  — price at the highest non-UNICORN grade with price_cents > 0
  // top_grade        — that grade (numeric), used for market_lane assignment
  //                    Excludes 9.9 and 10.0 so UNICORN_CALL rows never shadow the
  //                    sovereign grade in STD/OTC threshold logic.
  //
  // has_base_sibling — true when another artifact for the same issue already has a
  //                    BASE_SET variant_key. Used to determine if a null-key stub
  //                    is truly the lone base copy (eligible for SOV) or a secondary
  //                    record that should stay stub.

  const { rows: variants } = await pool.query(`
    SELECT
      pv.id,
      pv.variant_key,
      pv.issue_id,
      pv.artifact_type,
      pi.anchor_grade,
      pi.sovereign_grade,
      top_gp.price_cents        AS top_price_cents,
      top_gp.grade::numeric     AS top_grade,
      top_gp.sales_volume       AS top_sales_volume,
      (base_sib.id IS NOT NULL) AS has_base_sibling
    FROM comic_instrument_market_artifacts pv
    LEFT JOIN pp_issues pi ON pi.id = pv.issue_id
    LEFT JOIN LATERAL (
      SELECT grade, price_cents, sales_volume
      FROM comic_market_instrument_grade_prices
      WHERE variant_id = pv.id
        AND price_cents > 0
        AND grade ~ '^[0-9]+(\\.[0-9]+)?$'
        AND grade::numeric < 9.9
      ORDER BY price_cents DESC
      LIMIT 1
    ) top_gp ON true
    LEFT JOIN LATERAL (
      SELECT v2.id
      FROM comic_instrument_market_artifacts v2
      WHERE v2.issue_id = pv.issue_id
        AND v2.id <> pv.id
        AND v2.variant_key IN ('standard','direct','base','regular')
      LIMIT 1
    ) base_sib ON true
    ORDER BY pv.id
  `);
  console.log(`Loaded ${variants.length} variants.`);

  // ── Classify each variant ────────────────────────────────────────────────
  const updates = [];
  const report = {
    total: variants.length,
    byClass: { SOV: 0, VARIANT: 0, STD: 0, OTC: 0 },
    byLane: { '1': 0, '2': 0, '2.5': 0, '3': 0, '4': 0 },
    byArtifactType: { base_issue: 0, true_variant: 0 },
    promotedToBase: 0,
    newlyIdentifiedVariants: 0,
    unknownKeysSeen: {},
    samples: { SOV: [], VARIANT: [], STD: [], OTC: [] }
  };

  for (const v of variants) {
    const key = v.variant_key || '';

    const topGrade       = v.top_grade       ? parseFloat(v.top_grade)      : null;
    const topPriceCents  = v.top_price_cents  ? parseInt(v.top_price_cents)  : null;
    const topSalesVolume = v.top_sales_volume ? parseInt(v.top_sales_volume) : 0;

    // ── Binary classification — no stubs ──────────────────────────────────
    //
    // Rule 1 — Explicit base copy: variant_key is in BASE_SET
    //          → artifact_type = base_issue
    //
    // Rule 2 — Positively identified variant: artist/print/ratio/incentive key
    //          → artifact_type = true_variant
    //
    // Rule 3 — Unknown key with no base sibling: this IS the base copy of its issue.
    //          No other record has a standard/direct/base/regular key for the same issue,
    //          so this record is the direct/base edition regardless of its key label.
    //          → artifact_type = base_issue
    //
    // Rule 4 — Unknown key WITH a base sibling: a base copy already exists for this
    //          issue. This record is therefore a second copy = variant.
    //          → artifact_type = true_variant
    //
    // SOV requires base copy + sovereign_grade set + top price ≥ $45.
    // STD requires top-grade price $20–$44.99 AND confirmed sales_volume > 0.
    // OTC is everything else.
    // ─────────────────────────────────────────────────────────────────────

    const SOV_FLOOR     = 4500;  // $45.00 in cents
    const VARIANT_FLOOR = 3000;  // $30.00 in cents
    const STD_FLOOR     = 2000;  // $20.00 in cents

    const stdOrOtc = () =>
      (topPriceCents !== null && topPriceCents >= STD_FLOOR && topSalesVolume > 0)
        ? 'STD'
        : 'OTC';

    // For true_variant artifacts: VARIANT at ≥$30, STD for any priced book below that,
    // OTC only when there is no price data at all. Variants are never SOV.
    const variantOrTiered = () => {
      if (topPriceCents !== null && topPriceCents >= VARIANT_FLOOR) return 'VARIANT';
      if (topPriceCents !== null && topPriceCents > 0) return 'STD';
      return 'OTC';
    };

    // Determine artifact_type first — it drives whether SOV is possible
    let artifactType;
    if (isBaseSet(key)) {
      artifactType = 'base_issue';
    } else if (isVariantEdition(key)) {
      artifactType = 'true_variant';
      report.newlyIdentifiedVariants++;
    } else if (!v.has_base_sibling) {
      // Lone copy of the issue — it IS the base/direct copy
      artifactType = 'base_issue';
      report.promotedToBase++;
      if (key) report.unknownKeysSeen[key] = (report.unknownKeysSeen[key] || 0) + 1;
    } else {
      // A base copy already exists for this issue — this is a variant
      artifactType = 'true_variant';
      if (key) report.unknownKeysSeen[key] = (report.unknownKeysSeen[key] || 0) + 1;
    }

    // Determine asset_class based on artifact_type
    let assetClass;
    let marketLane;

    if (artifactType === 'base_issue') {
      const isSOV = (
        v.sovereign_grade !== null &&
        topPriceCents     !== null &&
        topPriceCents     >= SOV_FLOOR
      );
      assetClass = isSOV ? 'SOV' : stdOrOtc();
    } else {
      // true_variant: VARIANT if ≥$30, else STD/OTC
      assetClass = variantOrTiered();
    }
    marketLane = gradeToLane(topGrade);

    // No grade data at all → Lane 4
    if (topGrade === null) marketLane = '4';

    // Apply manual editorial overrides (preserved across classifier re-runs)
    if (MANUAL_OVERRIDES[v.id]) {
      const ov = MANUAL_OVERRIDES[v.id];
      assetClass   = ov.assetClass;
      marketLane   = ov.marketLane;
      artifactType = ov.artifactType || artifactType;
    }

    updates.push({ id: v.id, assetClass, marketLane, artifactType });
    report.byClass[assetClass]++;
    report.byLane[marketLane] = (report.byLane[marketLane] || 0) + 1;
    report.byArtifactType[artifactType] = (report.byArtifactType[artifactType] || 0) + 1;

    if (report.samples[assetClass] && report.samples[assetClass].length < 5) {
      report.samples[assetClass].push({ id: v.id, key, topGrade, topPriceCents, sovereignGrade: v.sovereign_grade, marketLane, artifactType });
    }
  }

  console.log('Classification complete. Writing to comic_instrument_market_artifacts...');
  console.log('  Asset class dist:', report.byClass);
  console.log('  Artifact type dist:', report.byArtifactType);
  console.log('  Lanes:', report.byLane);
  console.log(`  Lone stubs promoted to base_issue: ${report.loneStubsPromoted}`);

  // ── Batch write ──────────────────────────────────────────────────────────
  const BATCH = 500;
  let written = 0;

  for (let i = 0; i < updates.length; i += BATCH) {
    const batch = updates.slice(i, i + BATCH);

    const values = [];
    const params = [];
    let pIdx = 1;

    for (const u of batch) {
      values.push(`($${pIdx++}::varchar, $${pIdx++}::text, $${pIdx++}::text, $${pIdx++}::text)`);
      params.push(u.id, u.assetClass, u.marketLane, u.artifactType);
    }

    await pool.query(`
      UPDATE comic_instrument_market_artifacts AS pv
      SET asset_class   = v.ac::text,
          market_lane   = v.ml::text,
          artifact_type = CASE
            WHEN pv.artifact_type IS NULL OR pv.artifact_type = 'stub'
            THEN v.at::text
            ELSE pv.artifact_type
          END
      FROM (VALUES ${values.join(',')}) AS v(id, ac, ml, at)
      WHERE pv.id = v.id
    `, params);

    written += batch.length;
    process.stdout.write(`  ${written}/${updates.length} written...\r`);
  }

  console.log(`\n✓ ${written} variants updated in comic_instrument_market_artifacts.\n`);

  // ── UNICORN_CALL SOV re-linker ────────────────────────────────────────────
  console.log('UNICORN_CALL re-linker: finding newly-linkable rows...');
  const { rowCount: unicornLinked } = await pool.query(`
    UPDATE comic_market_instrument_grade_prices gp
    SET unicorn_underlying = sov.id
    FROM comic_instrument_market_artifacts v
    JOIN comic_instrument_market_artifacts sov
      ON sov.issue_id = v.issue_id
      AND sov.asset_class = 'SOV'
      AND sov.artifact_type = 'base_issue'
    WHERE gp.variant_id = v.id
      AND gp.is_unicorn_call = true
      AND gp.unicorn_underlying IS NULL
  `);
  console.log(`✓ UNICORN_CALL rows newly linked to SOV: ${unicornLinked}`);

  const { rows: unicornStats } = await pool.query(`
    SELECT
      COUNT(*) FILTER (WHERE is_unicorn_call = true)::int AS total,
      COUNT(*) FILTER (WHERE is_unicorn_call = true AND unicorn_underlying IS NOT NULL)::int AS linked,
      COUNT(*) FILTER (WHERE is_unicorn_call = true AND unicorn_underlying IS NULL)::int AS still_unlinked
    FROM comic_market_instrument_grade_prices
  `);
  console.log(`  Total UNICORN_CALL rows:    ${unicornStats[0].total}`);
  console.log(`  SOV-linked:                 ${unicornStats[0].linked}`);
  console.log(`  Still awaiting SOV:         ${unicornStats[0].still_unlinked}\n`);

  // ── Write report ─────────────────────────────────────────────────────────
  const reportsDir = path.join(__dirname, '../../reports');
  if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });

  const reportPath = path.join(reportsDir, 'variant_classifier_report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`✓ Report written to ${reportPath}`);

  // Console summary
  console.log('\n── VARIANT CLASSIFIER SUMMARY ─────────────────────────────────────');
  console.log(`  Total variants:                 ${report.total}`);
  console.log(`  SOV:                            ${report.byClass.SOV}`);
  console.log(`  VARIANT:                        ${report.byClass.VARIANT}`);
  console.log(`  STD:                            ${report.byClass.STD}`);
  console.log(`  OTC:                            ${report.byClass.OTC}`);
  console.log(`  base_issue:                     ${report.byArtifactType.base_issue}`);
  console.log(`  true_variant:                   ${report.byArtifactType.true_variant}`);
  console.log(`  Lone copies → base_issue:       ${report.promotedToBase}`);
  console.log(`  Newly identified true_variants: ${report.newlyIdentifiedVariants}`);
  console.log('  Lane dist:                      ', report.byLane);
  if (Object.keys(report.unknownKeysSeen).length > 0) {
    const topUnknown = Object.entries(report.unknownKeysSeen).sort((a,b)=>b[1]-a[1]).slice(0,10);
    console.log('  Unknown keys (classified by lone-copy rule):', topUnknown.map(([k,n])=>`${k}(${n})`).join(', '));
  }
  console.log('──────────────────────────────────────────────────────────────────');
  console.log('\nSOV samples:');
  report.samples.SOV.forEach(s => console.log(`  ${(s.key||'(lone-copy)').padEnd(16)} sov:${s.sovereignGrade} topPrice:$${s.topPriceCents ? (s.topPriceCents/100).toFixed(2) : '—'} topGrade:${s.topGrade} lane:${s.marketLane} type:${s.artifactType}`));
  console.log('\nVARIANT samples:');
  report.samples.VARIANT.forEach(s => console.log(`  ${(s.key||'(lone-copy)').padEnd(16)} topPrice:$${s.topPriceCents ? (s.topPriceCents/100).toFixed(2) : '—'} topGrade:${s.topGrade} lane:${s.marketLane} type:${s.artifactType}`));
  console.log('\nSTD samples:');
  report.samples.STD.forEach(s => console.log(`  ${(s.key||'(lone-copy)').padEnd(16)} topGrade:${s.topGrade} topPrice:$${s.topPriceCents ? (s.topPriceCents/100).toFixed(2) : '—'} lane:${s.marketLane} type:${s.artifactType}`));
  console.log(`\nCompleted in ${((Date.now() - startTime) / 1000).toFixed(1)}s`);

  await pool.end();
}

run().catch(async (err) => {
  console.error('\nVARIANT CLASSIFIER FATAL ERROR:', err.message);
  await pool.end().catch(() => {});
  process.exit(1);
});
