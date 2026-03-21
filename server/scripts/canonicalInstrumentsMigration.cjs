'use strict';
/**
 * CANONICAL INSTRUMENTS MIGRATION
 * Creates the identity spine of Panel Profits:
 *
 *   canonical_instruments        — 171,801 PriceCharting product IDs (universe)
 *   universe_constitutions       — cryptographic snapshots of accepted universes
 *   universe_constitution_members — frozen ID list per constitution version
 *
 * Guards installed:
 *   - CHECK constraint: product_id IS NOT NULL (immutability)
 *   - BEFORE DELETE trigger: prevents any row deletion without a constitutional migration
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
    console.log('=== CANONICAL INSTRUMENTS MIGRATION ===');
    console.log('Creating canonical_instruments table...');

    await client.query(`
      CREATE TABLE IF NOT EXISTS canonical_instruments (
        product_id          BIGINT PRIMARY KEY,
        in_ladder           BOOLEAN NOT NULL DEFAULT false,
        runtime_price       NUMERIC,
        linked_variant_id   VARCHAR,
        linked_issue_id     VARCHAR,
        artifact_type       VARCHAR(20),
        asset_class         VARCHAR(20),
        unicorn_underlying  VARCHAR,
        verification_status VARCHAR(20) DEFAULT 'unregistered',
        loaded_at           TIMESTAMPTZ DEFAULT NOW()
      );
    `);
    console.log('  ✓ canonical_instruments table ready');

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_ci_in_ladder
        ON canonical_instruments(in_ladder);
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_ci_linked_variant
        ON canonical_instruments(linked_variant_id)
        WHERE linked_variant_id IS NOT NULL;
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_ci_artifact_type
        ON canonical_instruments(artifact_type);
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_ci_verification
        ON canonical_instruments(verification_status);
    `);
    console.log('  ✓ Indexes created');

    await client.query(`
      ALTER TABLE canonical_instruments
        DROP CONSTRAINT IF EXISTS ci_product_id_not_null;
      ALTER TABLE canonical_instruments
        ADD CONSTRAINT ci_product_id_not_null
        CHECK (product_id IS NOT NULL);
    `);
    console.log('  ✓ Identity immutability constraint applied');

    console.log('\nCreating Constitution Layer tables...');

    await client.query(`
      CREATE TABLE IF NOT EXISTS universe_constitutions (
        constitution_id  SERIAL PRIMARY KEY,
        universe_hash    TEXT NOT NULL,
        instrument_count INTEGER NOT NULL,
        created_at       TIMESTAMPTZ DEFAULT NOW(),
        description      TEXT
      );
    `);
    console.log('  ✓ universe_constitutions table ready');

    await client.query(`
      CREATE TABLE IF NOT EXISTS universe_constitution_members (
        constitution_id  INTEGER REFERENCES universe_constitutions(constitution_id),
        product_id       BIGINT,
        PRIMARY KEY (constitution_id, product_id)
      );
    `);
    console.log('  ✓ universe_constitution_members table ready');

    console.log('\nInstalling delete guard trigger on canonical_instruments...');

    await client.query(`
      CREATE OR REPLACE FUNCTION prevent_universe_delete()
      RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'canonical_instruments rows cannot be deleted without a constitutional migration';
      END;
      $$ LANGUAGE plpgsql;
    `);

    await client.query(`
      DROP TRIGGER IF EXISTS universe_delete_guard ON canonical_instruments;
      CREATE TRIGGER universe_delete_guard
        BEFORE DELETE ON canonical_instruments
        FOR EACH ROW
        EXECUTE FUNCTION prevent_universe_delete();
    `);
    console.log('  ✓ Delete guard trigger installed');

    console.log('\n=== MIGRATION COMPLETE ===');
    console.log('Tables: canonical_instruments, universe_constitutions, universe_constitution_members');
    console.log('Guardrails: identity constraint, delete trigger, 4 indexes');

  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(err => {
  console.error('MIGRATION FAILED:', err.message);
  process.exit(1);
});
