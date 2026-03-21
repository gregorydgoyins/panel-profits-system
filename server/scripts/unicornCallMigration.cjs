'use strict';
/**
 * UNICORN_CALL MIGRATION
 * Implements Document 2 (Artifact Identity) and Document 3 (UNICORN_CALL Market Model).
 *
 * Step 1 — Add artifact_type column to comic_instrument_market_artifacts:
 *   variant_key IN BASE_SET → 'base_issue'
 *   variant_key NOT IN BASE_SET → 'true_variant'
 *
 * Step 2 — Install artifact_type immutability trigger (DB-level guard rail):
 *   Once set, artifact_type cannot be changed by any engine.
 *
 * Step 3 — Add UNICORN_CALL columns to comic_market_instrument_grade_prices:
 *   is_unicorn_call BOOLEAN
 *   unicorn_underlying VARCHAR (SOV variant_id)
 *
 * Step 4 — Classify 9.9/10.0 grade rows as UNICORN_CALL:
 *   SOV lookup requires artifact_type = 'base_issue' (Correction 1)
 *
 * Connection: SUPABASE_POOLER_URL only
 * NEVER writes to: pf_price_history, hammer_tick_state
 */
const pg = require('pg');

const BASE_SET = ['direct','standard','base','regular','cover-a','cover-b'];

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 3
});

async function run() {
  const client = await pool.connect();
  try {
    console.log('=== UNICORN_CALL MIGRATION ===');

    // ── Step 1: Add artifact_type to comic_instrument_market_artifacts ──────────────────────────
    console.log('\nStep 1: Adding artifact_type to comic_instrument_market_artifacts...');

    await client.query(`
      ALTER TABLE comic_instrument_market_artifacts
        ADD COLUMN IF NOT EXISTS artifact_type VARCHAR(20)
    `);
    console.log('  Column artifact_type added (or already exists)');

    const placeholders = BASE_SET.map((_, i) => `$${i + 1}`).join(',');

    const { rowCount: baseRows } = await client.query(`
      UPDATE comic_instrument_market_artifacts
      SET artifact_type = 'base_issue'
      WHERE variant_key IN (${placeholders})
    `, BASE_SET);
    console.log(`  artifact_type = 'base_issue': ${baseRows} rows`);

    const { rowCount: trueRows } = await client.query(`
      UPDATE comic_instrument_market_artifacts
      SET artifact_type = 'true_variant'
      WHERE variant_key NOT IN (${placeholders})
        AND artifact_type IS NULL
    `, BASE_SET);
    console.log(`  artifact_type = 'true_variant': ${trueRows} rows`);

    const { rows: nullCheck } = await client.query(`
      SELECT COUNT(*)::int AS n FROM comic_instrument_market_artifacts WHERE artifact_type IS NULL
    `);
    console.log(`  artifact_type NULL remaining: ${nullCheck[0].n}`);

    // ── Step 2: Install immutability trigger ──────────────────────────────
    console.log('\nStep 2: Installing artifact_type immutability trigger...');

    await client.query(`
      CREATE OR REPLACE FUNCTION prevent_artifact_type_update()
      RETURNS trigger AS $$
      BEGIN
        IF OLD.artifact_type IS NOT NULL AND NEW.artifact_type IS DISTINCT FROM OLD.artifact_type THEN
          RAISE EXCEPTION
            'artifact_type is immutable once set. variant_key = direct rows cannot be reclassified. Attempted change: % → %',
            OLD.artifact_type, NEW.artifact_type;
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);

    await client.query(`
      DROP TRIGGER IF EXISTS artifact_type_guard ON comic_instrument_market_artifacts;
      CREATE TRIGGER artifact_type_guard
        BEFORE UPDATE ON comic_instrument_market_artifacts
        FOR EACH ROW
        EXECUTE FUNCTION prevent_artifact_type_update();
    `);
    console.log('  ✓ artifact_type_guard trigger installed on comic_instrument_market_artifacts');

    // ── Step 3: Add UNICORN_CALL columns to comic_market_instrument_grade_prices ──────────────
    console.log('\nStep 3: Adding UNICORN_CALL columns to comic_market_instrument_grade_prices...');

    await client.query(`
      ALTER TABLE comic_market_instrument_grade_prices
        ADD COLUMN IF NOT EXISTS is_unicorn_call BOOLEAN DEFAULT false;
      ALTER TABLE comic_market_instrument_grade_prices
        ADD COLUMN IF NOT EXISTS unicorn_underlying VARCHAR;
    `);
    console.log('  ✓ is_unicorn_call, unicorn_underlying columns added to comic_market_instrument_grade_prices');

    // ── Step 4: Classify 9.9/10.0 rows as UNICORN_CALL ───────────────────
    console.log('\nStep 4: Classifying 9.9/10.0 grade rows as UNICORN_CALL...');
    console.log('  Step 4a: Mark ALL 9.9/10.0 rows as is_unicorn_call = true first...');

    const { rowCount: allUnicornRows } = await client.query(`
      UPDATE comic_market_instrument_grade_prices
      SET is_unicorn_call = true
      WHERE grade IN ('9.9', '10.0')
    `);
    console.log(`  Marked ${allUnicornRows} grade rows as UNICORN_CALL`);

    console.log('  Step 4b: Link unicorn_underlying → SOV (artifact_type = base_issue required)...');

    const { rowCount: unicornRows } = await client.query(`
      UPDATE comic_market_instrument_grade_prices gp
      SET unicorn_underlying = sov.id
      FROM comic_instrument_market_artifacts target_v
      JOIN comic_instrument_market_artifacts sov
        ON sov.issue_id = target_v.issue_id
        AND sov.asset_class = 'SOV'
        AND sov.artifact_type = 'base_issue'
      WHERE gp.grade IN ('9.9', '10.0')
        AND gp.variant_id = target_v.id
        AND gp.unicorn_underlying IS NULL
    `);
    console.log(`  unicorn_underlying linked: ${unicornRows} rows (Correction 1 applied: SOV must be base_issue)`);

    const { rows: unicornNoLink } = await client.query(`
      SELECT COUNT(*)::int AS n
      FROM comic_market_instrument_grade_prices
      WHERE grade IN ('9.9', '10.0')
        AND unicorn_underlying IS NULL
    `);
    if (unicornNoLink[0].n > 0) {
      console.log(`  WARNING: ${unicornNoLink[0].n} UNICORN_CALL rows have no SOV link (no base_issue SOV exists for their issue)`);
    }

    const { rows: sovCheck } = await client.query(`
      SELECT COUNT(*)::int AS n
      FROM comic_market_instrument_grade_prices
      WHERE grade = '9.8'
        AND is_unicorn_call = true
    `);
    if (sovCheck[0].n > 0) {
      console.error(`  FATAL: ${sovCheck[0].n} grade 9.8 rows were marked UNICORN_CALL — this must never happen. Aborting.`);
      process.exit(1);
    }
    console.log('  ✓ Grade 9.8 sovereign anchor integrity confirmed (no 9.8 rows marked UNICORN_CALL)');

    // ── Step 5: Report ────────────────────────────────────────────────────
    console.log('\n=== UNICORN_CALL MIGRATION REPORT ===');

    const { rows: variantReport } = await client.query(`
      SELECT artifact_type, COUNT(*)::int AS n
      FROM comic_instrument_market_artifacts
      GROUP BY artifact_type
      ORDER BY artifact_type
    `);
    console.log('\ncomic_instrument_market_artifacts artifact_type breakdown:');
    variantReport.forEach(r => console.log(`  ${r.artifact_type ?? 'NULL'}: ${r.n.toLocaleString()}`));

    const { rows: unicornReport } = await client.query(`
      SELECT
        COUNT(*) FILTER (WHERE is_unicorn_call = true)::int AS total_unicorn,
        COUNT(*) FILTER (WHERE is_unicorn_call = true AND unicorn_underlying IS NOT NULL)::int AS linked,
        COUNT(*) FILTER (WHERE is_unicorn_call = true AND unicorn_underlying IS NULL)::int AS unlinked
      FROM comic_market_instrument_grade_prices
    `);
    console.log('\ncomic_market_instrument_grade_prices UNICORN_CALL breakdown:');
    console.log(`  Total UNICORN_CALL rows: ${unicornReport[0].total_unicorn}`);
    console.log(`  With SOV link:           ${unicornReport[0].linked}`);
    console.log(`  Without SOV link:        ${unicornReport[0].unlinked}`);

    console.log('\n=== MIGRATION COMPLETE ===');

  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(err => {
  console.error('UNICORN_CALL MIGRATION FAILED:', err.message);
  process.exit(1);
});
