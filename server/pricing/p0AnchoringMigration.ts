import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runMigration() {
  const pool = new Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL, max: 3 });

  try {
    console.log('[P0 ANCHORING MIGRATION] Starting...');

    const sqlPath = path.join(__dirname, 'p0AnchoringSchema.sql');
    const sql = fs.readFileSync(sqlPath, 'utf-8');

    await pool.query(sql);

    const tables = await pool.query(`
      SELECT table_name FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name IN ('graded_price_claims', 'p0_anchors')
      ORDER BY table_name
    `);

    for (const row of tables.rows) {
      console.log(`[P0 ANCHORING MIGRATION] ✓ Table "${row.table_name}" exists`);
    }

    if (tables.rows.length === 2) {
      console.log('[P0 ANCHORING MIGRATION] All tables created successfully.');
    } else {
      console.error('[P0 ANCHORING MIGRATION] Expected 2 tables, found', tables.rows.length);
      process.exit(1);
    }

    const indexes = await pool.query(`
      SELECT indexname FROM pg_indexes
      WHERE schemaname = 'public'
      AND tablename IN ('graded_price_claims', 'p0_anchors')
      ORDER BY indexname
    `);

    for (const row of indexes.rows) {
      console.log(`[P0 ANCHORING MIGRATION] ✓ Index "${row.indexname}"`);
    }

    console.log(`[P0 ANCHORING MIGRATION] Total indexes: ${indexes.rows.length}`);
    console.log('[P0 ANCHORING MIGRATION] Done.');
  } catch (err: any) {
    console.error('[P0 ANCHORING MIGRATION] Error:', err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

runMigration();
