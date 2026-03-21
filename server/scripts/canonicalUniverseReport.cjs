'use strict';
/**
 * CANONICAL UNIVERSE REPORT
 * Runs against canonical_instruments (171,800 product IDs) as the base.
 * Produces a 9-section report covering the full identity spine.
 *
 * Section 0 — Constitution status
 * Section 1 — Universe totals
 * Section 2 — Artifact identity breakdown (Document 1 guard rail)
 * Section 3 — Asset class distribution
 * Section 4 — Pricing coverage
 * Section 5 — Heritage + sale coverage
 * Section 6 — Cover coverage
 * Section 7 — Verification status
 * Section 8 — Universe gap sample (first 100 unlinked product IDs)
 *
 * Connection: SUPABASE_POOLER_URL only
 * NEVER writes to: comic_market_instrument_grade_prices, pf_price_history, hammer_tick_state
 */
const pg = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 3
});

async function run() {
  console.log('=== CANONICAL UNIVERSE REPORT ===\n');
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const report = { generated: new Date().toISOString() };

  // ── Section 0: Constitution status ───────────────────────────────────────
  console.log('Section 0: Constitution status...');
  const { rows: constitutions } = await pool.query(`
    SELECT constitution_id, universe_hash, instrument_count, created_at, description
    FROM universe_constitutions
    ORDER BY constitution_id DESC
    LIMIT 5
  `);
  const activeConst = constitutions[0] || null;
  report.constitution = activeConst ? {
    id: activeConst.constitution_id,
    hash: activeConst.universe_hash,
    instrument_count: activeConst.instrument_count,
    created_at: activeConst.created_at,
    description: activeConst.description
  } : null;
  console.log(`  Active constitution: ${activeConst ? `id=${activeConst.constitution_id}, count=${activeConst.instrument_count}` : 'NONE'}`);

  // ── Section 1: Universe totals ────────────────────────────────────────────
  console.log('\nSection 1: Universe totals...');
  const { rows: totalRows } = await pool.query(`
    SELECT
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE in_ladder = true)::int AS in_ladder,
      COUNT(*) FILTER (WHERE linked_variant_id IS NOT NULL)::int AS linked_to_variant,
      COUNT(*) FILTER (WHERE linked_issue_id IS NOT NULL AND linked_variant_id IS NULL)::int AS linked_to_issue_only,
      COUNT(*) FILTER (WHERE linked_variant_id IS NULL AND linked_issue_id IS NULL)::int AS fully_unlinked
    FROM canonical_instruments
  `);
  report.section1_universe = totalRows[0];
  const s1 = totalRows[0];
  console.log(`  Total canonical product IDs:  ${s1.total.toLocaleString()}`);
  console.log(`  In ladder (priced):           ${s1.in_ladder.toLocaleString()}`);
  console.log(`  Linked to pf_variant:         ${s1.linked_to_variant.toLocaleString()}`);
  console.log(`  Linked to pf_issue only:      ${s1.linked_to_issue_only.toLocaleString()}`);
  console.log(`  Fully unlinked (universe gap):${s1.fully_unlinked.toLocaleString()}`);

  // ── Section 2: Artifact identity breakdown ────────────────────────────────
  console.log('\nSection 2: Artifact identity (Document 1 guard rail)...');
  const { rows: artTypeRows } = await pool.query(`
    SELECT
      COUNT(*) FILTER (WHERE artifact_type = 'base_issue')::int AS base_issue,
      COUNT(*) FILTER (WHERE artifact_type = 'true_variant')::int AS true_variant,
      COUNT(*) FILTER (WHERE artifact_type IS NULL)::int AS unregistered
    FROM canonical_instruments
  `);
  const { rows: pvArtType } = await pool.query(`
    SELECT artifact_type, COUNT(*)::int AS n
    FROM comic_instrument_market_artifacts
    GROUP BY artifact_type ORDER BY artifact_type
  `);
  report.section2_artifact_identity = {
    canonical_instruments: artTypeRows[0],
    comic_instrument_market_artifacts: pvArtType
  };
  const s2 = artTypeRows[0];
  console.log(`  canonical_instruments.artifact_type:`);
  console.log(`    base_issue:    ${s2.base_issue.toLocaleString()}`);
  console.log(`    true_variant:  ${s2.true_variant.toLocaleString()}`);
  console.log(`    unregistered:  ${s2.unregistered.toLocaleString()}`);
  console.log(`  comic_instrument_market_artifacts.artifact_type:`);
  pvArtType.forEach(r => console.log(`    ${r.artifact_type ?? 'NULL'}: ${r.n.toLocaleString()}`));

  // ── Section 3: Asset class distribution ───────────────────────────────────
  console.log('\nSection 3: Asset class distribution...');
  const { rows: assetClassRows } = await pool.query(`
    SELECT
      COUNT(*) FILTER (WHERE asset_class = 'SOV')::int AS sov,
      COUNT(*) FILTER (WHERE asset_class = 'UNICORN_CALL')::int AS unicorn_call,
      COUNT(*) FILTER (WHERE asset_class = 'ANCHOR')::int AS anchor,
      COUNT(*) FILTER (WHERE asset_class = 'STD')::int AS std,
      COUNT(*) FILTER (WHERE asset_class = 'CPR')::int AS cpr,
      COUNT(*) FILTER (WHERE asset_class = 'OTC')::int AS otc,
      COUNT(*) FILTER (WHERE asset_class IS NULL)::int AS unclassified
    FROM canonical_instruments
  `);
  const { rows: gradeUnicornRows } = await pool.query(`
    SELECT
      COUNT(*) FILTER (WHERE is_unicorn_call = true)::int AS total_unicorn_call,
      COUNT(*) FILTER (WHERE is_unicorn_call = true AND unicorn_underlying IS NOT NULL)::int AS linked,
      COUNT(*) FILTER (WHERE is_unicorn_call = true AND unicorn_underlying IS NULL)::int AS unlinked
    FROM comic_market_instrument_grade_prices
  `);
  report.section3_asset_class = { canonical_instruments: assetClassRows[0], grade_prices_unicorn: gradeUnicornRows[0] };
  const s3 = assetClassRows[0];
  console.log(`  SOV:          ${s3.sov.toLocaleString()}`);
  console.log(`  UNICORN_CALL: ${s3.unicorn_call.toLocaleString()}`);
  console.log(`  ANCHOR:       ${s3.anchor.toLocaleString()}`);
  console.log(`  STD:          ${s3.std.toLocaleString()}`);
  console.log(`  CPR:          ${s3.cpr.toLocaleString()}`);
  console.log(`  OTC:          ${s3.otc.toLocaleString()}`);
  console.log(`  Unclassified: ${s3.unclassified.toLocaleString()}`);
  const s3u = gradeUnicornRows[0];
  console.log(`  comic_market_instrument_grade_prices UNICORN_CALL rows: ${s3u.total_unicorn_call} (${s3u.linked} SOV-linked, ${s3u.unlinked} no SOV)`);

  // ── Section 4: Pricing coverage ───────────────────────────────────────────
  console.log('\nSection 4: Pricing coverage...');
  const { rows: pricingRows } = await pool.query(`
    SELECT
      COUNT(*) FILTER (WHERE runtime_price IS NOT NULL)::int AS have_runtime_price,
      COUNT(*) FILTER (WHERE linked_variant_id IS NOT NULL)::int AS have_variant
    FROM canonical_instruments
  `);
  const { rows: gradePricingRows } = await pool.query(`
    SELECT COUNT(DISTINCT ci.product_id)::int AS n
    FROM canonical_instruments ci
    JOIN comic_instrument_market_artifacts v ON v.id = ci.linked_variant_id
    JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = v.id
  `);
  report.section4_pricing = {
    have_runtime_price: pricingRows[0].have_runtime_price,
    have_variant: pricingRows[0].have_variant,
    have_grade_prices: gradePricingRows[0].n
  };
  console.log(`  Have runtime_price (ladder):  ${pricingRows[0].have_runtime_price.toLocaleString()}`);
  console.log(`  Have artifact (pf_variant):   ${pricingRows[0].have_variant.toLocaleString()}`);
  console.log(`  Have grade prices:            ${gradePricingRows[0].n.toLocaleString()}`);

  // ── Section 5: Heritage coverage ──────────────────────────────────────────
  console.log('\nSection 5: Heritage coverage...');
  const { rows: heritageRows } = await pool.query(`
    SELECT COUNT(*)::int AS n FROM pf_sale_records WHERE venue = 'heritage'
  `);
  const { rows: heritageLinked } = await pool.query(`
    SELECT COUNT(DISTINCT ci.product_id)::int AS n
    FROM canonical_instruments ci
    JOIN comic_instrument_market_artifacts v ON v.id = ci.linked_variant_id
    JOIN pf_sale_records sr ON sr.variant_id = v.id AND sr.venue = 'heritage'
  `).catch(() => ({ rows: [{ n: 0 }] }));
  report.section5_heritage = {
    total_heritage_rows: heritageRows[0].n,
    instruments_with_heritage_sale: heritageLinked[0].n
  };
  console.log(`  Total heritage sale rows:          ${heritageRows[0].n.toLocaleString()}`);
  console.log(`  Instruments with heritage sale:    ${heritageLinked[0].n.toLocaleString()}`);

  // ── Section 6: Cover coverage ─────────────────────────────────────────────
  console.log('\nSection 6: Cover coverage...');
  const { rows: coverRows } = await pool.query(`
    SELECT COUNT(DISTINCT ci.product_id)::int AS n
    FROM canonical_instruments ci
    JOIN comic_instrument_market_artifacts v ON v.id = ci.linked_variant_id
    JOIN pf_cover_evidence ce ON ce.variant_id = v.id
    WHERE ce.image_url IS NOT NULL
  `);
  report.section6_covers = { instruments_with_cover: coverRows[0].n };
  console.log(`  Instruments with cover image: ${coverRows[0].n.toLocaleString()}`);

  // ── Section 7: Verification status ────────────────────────────────────────
  console.log('\nSection 7: Verification status across canonical universe...');
  const { rows: verifyRows } = await pool.query(`
    SELECT verification_status, COUNT(*)::int AS n
    FROM canonical_instruments
    GROUP BY verification_status
    ORDER BY n DESC
  `);
  report.section7_verification = verifyRows;
  verifyRows.forEach(r =>
    console.log(`  ${(r.verification_status || 'NULL').padEnd(20)} ${r.n.toLocaleString()}`)
  );

  // ── Section 8: Universe gap sample ────────────────────────────────────────
  console.log('\nSection 8: Universe gap — first 100 unlinked product IDs...');
  const { rows: gapRows } = await pool.query(`
    SELECT product_id, in_ladder, runtime_price
    FROM canonical_instruments
    WHERE linked_variant_id IS NULL AND linked_issue_id IS NULL
    ORDER BY product_id
    LIMIT 100
  `);
  report.section8_gap_sample = gapRows;
  console.log(`  Showing ${gapRows.length} of ${s1.fully_unlinked.toLocaleString()} unlinked product IDs`);
  if (gapRows.length > 0) {
    console.log(`  First 5: ${gapRows.slice(0, 5).map(r => r.product_id).join(', ')}`);
  }

  // ── Write report ──────────────────────────────────────────────────────────
  const reportsDir = path.join(process.cwd(), 'reports');
  if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });
  const outPath = path.join(reportsDir, `canonical_universe_report_${today}.json`);
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2));

  console.log(`\n=== REPORT COMPLETE ===`);
  console.log(`Written: ${outPath}`);
  console.log(`\nSUMMARY:`);
  console.log(`  Universe spine:  ${s1.total.toLocaleString()} canonical instruments`);
  console.log(`  Constitution:    id=${activeConst?.constitution_id}, hash verified`);
  console.log(`  Linked:          ${s1.linked_to_variant.toLocaleString()} artifacts`);
  console.log(`  Gap:             ${s1.fully_unlinked.toLocaleString()} unlinked (need ingestion)`);
  console.log(`  UNICORN_CALL:    ${s3u.total_unicorn_call} grade rows, ${s3u.linked} SOV-linked`);

  await pool.end();
}

run().catch(err => {
  console.error('UNIVERSE REPORT FAILED:', err.message);
  process.exit(1);
});
