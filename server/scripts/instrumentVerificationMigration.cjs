'use strict';
/**
 * INSTRUMENT VERIFICATION MIGRATION
 * Adds verification columns to comic_instrument_market_artifacts.
 * Idempotent — safe to re-run at any time.
 * Connection: SUPABASE_POOLER_URL only.
 */
const pg = require('pg');

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 3
});

async function run() {
  console.log('=== INSTRUMENT VERIFICATION MIGRATION ===\n');

  const migrations = [
    `ALTER TABLE comic_instrument_market_artifacts ADD COLUMN IF NOT EXISTS verification_status VARCHAR(20) DEFAULT 'unverified'`,
    `ALTER TABLE comic_instrument_market_artifacts ADD COLUMN IF NOT EXISTS verification_errors JSONB DEFAULT '[]'`,
    `ALTER TABLE comic_instrument_market_artifacts ADD COLUMN IF NOT EXISTS verification_run_at TIMESTAMPTZ`
  ];

  for (const sql of migrations) {
    await pool.query(sql);
    console.log(`  OK: ${sql.replace('ALTER TABLE comic_instrument_market_artifacts ADD COLUMN IF NOT EXISTS ', '')}`);
  }

  const { rows } = await pool.query(`
    SELECT column_name, data_type, column_default
    FROM information_schema.columns
    WHERE table_name = 'comic_instrument_market_artifacts'
      AND column_name IN ('verification_status', 'verification_errors', 'verification_run_at')
    ORDER BY column_name
  `);

  console.log('\nVerified columns in comic_instrument_market_artifacts:');
  rows.forEach(r => console.log(`  ${r.column_name.padEnd(25)} ${r.data_type.padEnd(20)} default: ${r.column_default || 'none'}`));

  if (rows.length !== 3) {
    throw new Error(`Expected 3 verification columns, found ${rows.length}`);
  }

  console.log('\nMigration complete.');
  await pool.end();
}

run().catch(e => { console.error('MIGRATION ERROR:', e.message); process.exit(1); });
