'use strict';

const { Pool } = require('pg');
const { resolveOriginEra } = require('../../canonical/era_definitions_cjs.cjs');

const pool = new Pool({ connectionString: process.env.SUPABASE_POOLER_URL });

async function run() {
  const client = await pool.connect();
  try {
    const { rows } = await client.query(
      'SELECT id, name, series_start_year FROM pp_series ORDER BY name ASC'
    );

    console.log(`\n  ORIGIN ERA BACKFILL`);
    console.log(`  ────────────────────────────────────────`);
    console.log(`  Total pp_series rows: ${rows.length}`);

    let updated = 0;
    let skipped = 0;

    for (const row of rows) {
      if (row.series_start_year == null) {
        console.log(`  SKIP  "${row.name}" — no series_start_year`);
        skipped++;
        continue;
      }

      const era = resolveOriginEra(row.series_start_year);
      await client.query(
        'UPDATE pp_series SET origin_era = $1 WHERE id = $2',
        [era, row.id]
      );
      updated++;
    }

    console.log(`  ────────────────────────────────────────`);
    console.log(`  Updated: ${updated}`);
    console.log(`  Skipped: ${skipped} (no series_start_year)`);
    console.log(`  ────────────────────────────────────────\n`);

  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(err => {
  console.error('[BACKFILL] Fatal error:', err.message);
  process.exit(1);
});
