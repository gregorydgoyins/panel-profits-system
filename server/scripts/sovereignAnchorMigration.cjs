'use strict';
const pg = require('pg');

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 3
});

async function run() {
  console.log('=== SOVEREIGN/ANCHOR MIGRATION — additive schema changes only ===\n');

  const client = await pool.connect();
  try {
    // pp_issues additions
    console.log('Adding columns to pp_issues...');
    await client.query(`ALTER TABLE pp_issues ADD COLUMN IF NOT EXISTS anchor_grade numeric(4,1)`);
    await client.query(`ALTER TABLE pp_issues ADD COLUMN IF NOT EXISTS anchor_price_cents integer`);
    await client.query(`ALTER TABLE pp_issues ADD COLUMN IF NOT EXISTS sovereign_grade numeric(4,1)`);
    await client.query(`ALTER TABLE pp_issues ADD COLUMN IF NOT EXISTS sovereign_price_cents integer`);
    await client.query(`ALTER TABLE pp_issues ADD COLUMN IF NOT EXISTS anchor_computed_at timestamptz`);
    await client.query(`ALTER TABLE pp_issues ADD COLUMN IF NOT EXISTS sovereign_computed_at timestamptz`);
    console.log('  pp_issues: 6 columns added (or already existed)');

    // comic_instrument_market_artifacts additions
    console.log('Adding columns to comic_instrument_market_artifacts...');
    await client.query(`ALTER TABLE comic_instrument_market_artifacts ADD COLUMN IF NOT EXISTS asset_class text CHECK (asset_class IN ('SOV','CPR','STD','OTC'))`);
    await client.query(`ALTER TABLE comic_instrument_market_artifacts ADD COLUMN IF NOT EXISTS market_lane text CHECK (market_lane IN ('1','2','2.5','3','4'))`);
    console.log('  comic_instrument_market_artifacts: 2 columns added (or already existed)');

    // Create issue_market_snapshots
    console.log('Creating issue_market_snapshots table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS issue_market_snapshots (
        id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        snapshot_date         date NOT NULL,
        issue_id              varchar REFERENCES pp_issues(id),
        anchor_grade          numeric(4,1),
        anchor_price_cents    integer,
        sovereign_grade       numeric(4,1),
        sovereign_price_cents integer,
        ladder_multiple       numeric(8,4),
        notes                 text,
        created_at            timestamptz NOT NULL DEFAULT now()
      )
    `);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_ims_issue_id ON issue_market_snapshots(issue_id)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_ims_snapshot_date ON issue_market_snapshots(snapshot_date)`);
    console.log('  issue_market_snapshots: table and indexes created (or already existed)');

    // Verify
    const { rows: issuesCols } = await client.query(`
      SELECT column_name, data_type FROM information_schema.columns
      WHERE table_name = 'pp_issues'
        AND column_name IN ('anchor_grade','anchor_price_cents','sovereign_grade','sovereign_price_cents','anchor_computed_at','sovereign_computed_at')
      ORDER BY column_name
    `);
    const { rows: variantsCols } = await client.query(`
      SELECT column_name, data_type FROM information_schema.columns
      WHERE table_name = 'comic_instrument_market_artifacts'
        AND column_name IN ('asset_class','market_lane')
      ORDER BY column_name
    `);
    const { rows: snapshotTable } = await client.query(`
      SELECT table_name FROM information_schema.tables
      WHERE table_name = 'issue_market_snapshots'
    `);

    console.log('\n=== VERIFICATION ===');
    console.log(`pp_issues new columns (${issuesCols.length}/6):`);
    issuesCols.forEach(r => console.log(`  ${r.column_name}: ${r.data_type}`));
    console.log(`comic_instrument_market_artifacts new columns (${variantsCols.length}/2):`);
    variantsCols.forEach(r => console.log(`  ${r.column_name}: ${r.data_type}`));
    console.log(`issue_market_snapshots: ${snapshotTable.length > 0 ? 'EXISTS' : 'MISSING'}`);

    if (issuesCols.length === 6 && variantsCols.length === 2 && snapshotTable.length > 0) {
      console.log('\nMIGRATION COMPLETE — all schema changes applied successfully.');
    } else {
      console.error('\nMIGRATION INCOMPLETE — some columns or tables are missing.');
      process.exit(1);
    }
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(e => {
  console.error('MIGRATION ERROR:', e.message);
  process.exit(1);
});
