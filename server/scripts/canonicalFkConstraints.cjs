'use strict';
/**
 * CANONICAL FK CONSTRAINTS
 * Enforces referential integrity from downstream tables to canonical_instruments.
 *
 * Document 4 — Guardrail 2: Once canonical_instruments exists, downstream tables
 * must reference it. Orphan rows (artifacts not in the universe) are prohibited.
 *
 * FK approach: comic_instrument_market_artifacts.pricecharting_id is VARCHAR, canonical_instruments.product_id
 * is BIGINT. Postgres cannot create FK with a cast expression.
 * Solution (Correction 3): Add generated column pricecharting_id_bigint BIGINT
 * GENERATED ALWAYS AS (pricecharting_id::bigint) STORED, then FK that column.
 *
 * If FK fails due to orphan pricecharting_ids (not in canonical_instruments):
 * report the orphan count and provide a list of samples. Document the constraint
 * as "integrity check" rather than DB-level FK.
 *
 * Connection: SUPABASE_POOLER_URL only
 * NEVER writes to: comic_market_instrument_grade_prices, pf_price_history, hammer_tick_state
 */
const pg = require('pg');

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 3
});

async function run() {
  const client = await pool.connect();
  try {
    console.log('=== CANONICAL FK CONSTRAINTS ===');
    console.log('Enforcing referential integrity: downstream tables → canonical_instruments\n');

    // ── Step 1: Add generated column to comic_instrument_market_artifacts ───────────────────────
    console.log('Step 1: Adding pricecharting_id_bigint generated column to comic_instrument_market_artifacts...');

    let generatedColExists = false;
    try {
      await client.query(`
        ALTER TABLE comic_instrument_market_artifacts
          ADD COLUMN pricecharting_id_bigint BIGINT
          GENERATED ALWAYS AS (pricecharting_id::bigint) STORED
      `);
      console.log('  ✓ pricecharting_id_bigint generated column added');
      generatedColExists = true;
    } catch (err) {
      if (err.message.includes('already exists')) {
        console.log('  Column pricecharting_id_bigint already exists, skipping');
        generatedColExists = true;
      } else if (err.message.includes('cannot cast') || err.message.includes('invalid input')) {
        console.warn(`  WARNING: Cannot create generated column — some pricecharting_id values are non-numeric: ${err.message.slice(0, 120)}`);
      } else {
        console.warn(`  WARNING: Generated column failed: ${err.message.slice(0, 120)}`);
      }
    }

    // ── Step 2: Pre-check for orphan rows ─────────────────────────────────
    console.log('\nStep 2: Checking for comic_instrument_market_artifacts orphans (pricecharting_id not in canonical_instruments)...');

    const { rows: nullCheck } = await client.query(`
      SELECT COUNT(*)::int AS n FROM comic_instrument_market_artifacts WHERE pricecharting_id IS NULL
    `);
    console.log(`  comic_instrument_market_artifacts with NULL pricecharting_id: ${nullCheck[0].n}`);

    const { rows: nonNumericCheck } = await client.query(`
      SELECT COUNT(*)::int AS n FROM comic_instrument_market_artifacts
      WHERE pricecharting_id IS NOT NULL
        AND pricecharting_id !~ '^[0-9]+$'
    `);
    console.log(`  comic_instrument_market_artifacts with non-numeric pricecharting_id: ${nonNumericCheck[0].n}`);

    const { rows: orphanRows } = await client.query(`
      SELECT COUNT(*)::int AS n
      FROM comic_instrument_market_artifacts v
      WHERE v.pricecharting_id IS NOT NULL
        AND v.pricecharting_id ~ '^[0-9]+$'
        AND NOT EXISTS (
          SELECT 1 FROM canonical_instruments ci
          WHERE ci.product_id = v.pricecharting_id::bigint
        )
    `);
    const orphanCount = orphanRows[0].n;
    console.log(`  comic_instrument_market_artifacts not in canonical_instruments: ${orphanCount}`);

    if (orphanCount > 0) {
      const { rows: orphanSample } = await client.query(`
        SELECT v.id, v.pricecharting_id, v.product_name, v.variant_key, v.asset_class
        FROM comic_instrument_market_artifacts v
        WHERE v.pricecharting_id IS NOT NULL
          AND v.pricecharting_id ~ '^[0-9]+$'
          AND NOT EXISTS (
            SELECT 1 FROM canonical_instruments ci
            WHERE ci.product_id = v.pricecharting_id::bigint
          )
        LIMIT 10
      `);
      console.log('  Orphan sample (up to 10):');
      orphanSample.forEach(r =>
        console.log(`    pricecharting_id=${r.pricecharting_id} | ${r.product_name || 'no name'} | ${r.variant_key} | ${r.asset_class}`)
      );
    }

    // ── Step 3: Attempt FK constraint ─────────────────────────────────────
    console.log('\nStep 3: Attempting FK constraint...');

    if (orphanCount > 0 || nullCheck[0].n > 0 || nonNumericCheck[0].n > 0) {
      console.log(`  SKIPPING FK: ${orphanCount} orphan rows / ${nullCheck[0].n} NULL / ${nonNumericCheck[0].n} non-numeric rows exist.`);
      console.log('  FK constraint requires ALL rows to have a canonical_instruments match.');
      console.log('  Integrity enforced at application layer (ticker canonical gate in hammerApi.mjs).');
    } else if (generatedColExists) {
      try {
        await client.query(`
          ALTER TABLE comic_instrument_market_artifacts
            DROP CONSTRAINT IF EXISTS fk_variant_canonical;
          ALTER TABLE comic_instrument_market_artifacts
            ADD CONSTRAINT fk_variant_canonical
            FOREIGN KEY (pricecharting_id_bigint)
            REFERENCES canonical_instruments(product_id)
            NOT VALID
        `);
        console.log('  ✓ FK constraint fk_variant_canonical added (NOT VALID — validate separately)');

        console.log('  Validating FK constraint (this may take a moment)...');
        await client.query(`ALTER TABLE comic_instrument_market_artifacts VALIDATE CONSTRAINT fk_variant_canonical`);
        console.log('  ✓ FK constraint validated');
      } catch (fkErr) {
        console.warn(`  WARNING: FK constraint failed: ${fkErr.message.slice(0, 200)}`);
        console.log('  Integrity enforced at application layer instead.');
      }
    } else {
      console.log('  SKIPPING FK: Generated column not available.');
    }

    // ── Step 4: pf_sale_records integrity check ────────────────────────────
    console.log('\nStep 4: pf_sale_records integrity check (via variant_id → comic_instrument_market_artifacts)...');

    const { rows: saleOrphanRows } = await client.query(`
      SELECT COUNT(*)::int AS n
      FROM pf_sale_records sr
      WHERE sr.variant_id IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM comic_instrument_market_artifacts v WHERE v.id = sr.variant_id
        )
    `).catch(() => ({ rows: [{ n: 'N/A (schema mismatch)' }] }));
    console.log(`  pf_sale_records with orphan variant_id (no pf_variant match): ${saleOrphanRows[0].n}`);

    console.log('\n=== FK CONSTRAINTS COMPLETE ===');

  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(err => {
  console.error('FK CONSTRAINTS FAILED:', err.message);
  process.exit(1);
});
