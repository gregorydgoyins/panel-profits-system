'use strict';

/**
 * Foreign Ingest Migration
 *
 * Adds nullable foreign-edition metadata columns to pp_series and pp_issues.
 * Creates a partial unique index on pp_issues(foreign_canonical_key).
 *
 * Idempotent — uses IF NOT EXISTS throughout.
 * Safe to re-run.
 *
 * NEVER writes to: comic_market_instrument_grade_prices, pf_price_history, hammer_tick_state
 *
 * Usage:
 *   node server/scripts/foreignIngestMigration.cjs
 */

const pg = require('pg');

if (!process.env.SUPABASE_POOLER_URL) {
  console.error('SUPABASE_POOLER_URL not set. Aborting.');
  process.exit(1);
}

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 3,
});

async function main() {
  console.log('='.repeat(60));
  console.log('FOREIGN INGEST MIGRATION');
  console.log('Adds nullable columns to pp_series and pp_issues.');
  console.log('='.repeat(60));

  const migrations = [
    // pp_series additions
    `ALTER TABLE pp_series ADD COLUMN IF NOT EXISTS country VARCHAR(10)`,
    `ALTER TABLE pp_series ADD COLUMN IF NOT EXISTS language VARCHAR(50)`,

    // pp_issues additions
    `ALTER TABLE pp_issues ADD COLUMN IF NOT EXISTS format VARCHAR(20)`,
    `ALTER TABLE pp_issues ADD COLUMN IF NOT EXISTS original_series_slug VARCHAR`,
    `ALTER TABLE pp_issues ADD COLUMN IF NOT EXISTS reprint_of VARCHAR`,
    `ALTER TABLE pp_issues ADD COLUMN IF NOT EXISTS foreign_canonical_key VARCHAR`,

    // Partial unique index — prevents duplicate ingestion without affecting existing NULL rows
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_foreign_issue_key
     ON pp_issues(foreign_canonical_key)
     WHERE foreign_canonical_key IS NOT NULL`,
  ];

  for (const sql of migrations) {
    const label = sql.trim().split('\n')[0].slice(0, 80);
    try {
      await pool.query(sql);
      console.log(`  ✓ ${label}`);
    } catch (err) {
      console.error(`  ✗ ${label}`);
      console.error(`    ${err.message}`);
      throw err;
    }
  }

  // Verify
  console.log('\nVerifying pp_series additions…');
  const { rows: wCols } = await pool.query(`
    SELECT column_name, data_type
    FROM information_schema.columns
    WHERE table_name = 'pp_series' AND column_name IN ('country','language','origin_era')
    ORDER BY column_name
  `);
  wCols.forEach(r => console.log(`  pp_series.${r.column_name} (${r.data_type})`));

  console.log('\nVerifying pp_issues additions…');
  const { rows: iCols } = await pool.query(`
    SELECT column_name, data_type
    FROM information_schema.columns
    WHERE table_name = 'pp_issues'
      AND column_name IN ('format','original_series_slug','reprint_of','foreign_canonical_key')
    ORDER BY column_name
  `);
  iCols.forEach(r => console.log(`  pp_issues.${r.column_name} (${r.data_type})`));

  console.log('\nVerifying partial unique index…');
  const { rows: idx } = await pool.query(`
    SELECT indexname, indexdef
    FROM pg_indexes
    WHERE tablename = 'pp_issues' AND indexname = 'idx_foreign_issue_key'
  `);
  if (idx.length > 0) {
    console.log(`  idx_foreign_issue_key: ${idx[0].indexdef}`);
  } else {
    console.error('  idx_foreign_issue_key NOT FOUND — check manually');
  }

  console.log('\n' + '='.repeat(60));
  console.log('Migration complete.');
  console.log('='.repeat(60));

  await pool.end();
}

main().catch(err => { console.error('FATAL:', err.message); process.exit(1); });
