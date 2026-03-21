import pg from 'pg';
import { KEY_ISSUES } from './keyIssuesSeedData.js';

const SUPABASE_URL = process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL || '';
const pool = new pg.Pool({ connectionString: SUPABASE_URL, max: 5 });

async function seed() {
  console.log(`[SEED] Starting key issue events seed — ${KEY_ISSUES.length} entries`);

  const existing = await pool.query('SELECT COUNT(*) as cnt FROM key_issue_events');
  console.log(`[SEED] Current rows: ${existing.rows[0].cnt}`);

  let inserted = 0;
  let skipped = 0;

  for (const ki of KEY_ISSUES) {
    const check = await pool.query(
      `SELECT id FROM key_issue_events WHERE series = $1 AND issue_number = $2 AND event_type = $3 AND publisher = $4 LIMIT 1`,
      [ki.series, ki.issue_number, ki.event_type, ki.publisher]
    );
    if (check.rows.length > 0) {
      skipped++;
      continue;
    }

    await pool.query(
      `INSERT INTO key_issue_events (
        series, issue_number, publisher, cover_year, event_type, significance,
        character_name, team_name, creator_name, villain_name, story_arc_name,
        description, era, source_attribution, verified
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [
        ki.series, ki.issue_number, ki.publisher, ki.cover_year,
        ki.event_type, ki.significance,
        ki.character_name || null, ki.team_name || null,
        ki.creator_name || null, ki.villain_name || null,
        ki.story_arc_name || null,
        ki.description, ki.era, ki.source_attribution, false
      ]
    );
    inserted++;
  }

  const total = await pool.query('SELECT COUNT(*) as cnt FROM key_issue_events');
  const megaKeys = await pool.query(`SELECT COUNT(*) as cnt FROM key_issue_events WHERE significance = 'MEGA_KEY'`);
  const majorKeys = await pool.query(`SELECT COUNT(*) as cnt FROM key_issue_events WHERE significance = 'MAJOR_KEY'`);
  const byPublisher = await pool.query(`SELECT publisher, COUNT(*) as cnt FROM key_issue_events GROUP BY publisher ORDER BY cnt DESC`);
  const byEra = await pool.query(`SELECT era, COUNT(*) as cnt FROM key_issue_events GROUP BY era ORDER BY cnt DESC`);

  console.log(`\n[SEED] ═══ RESULTS ═══`);
  console.log(`[SEED] Inserted: ${inserted} | Skipped (duplicates): ${skipped}`);
  console.log(`[SEED] Total rows: ${total.rows[0].cnt}`);
  console.log(`[SEED] MEGA_KEY: ${megaKeys.rows[0].cnt} | MAJOR_KEY: ${majorKeys.rows[0].cnt}`);
  console.log(`[SEED] By Publisher:`);
  for (const row of byPublisher.rows) {
    console.log(`       ${row.publisher}: ${row.cnt}`);
  }
  console.log(`[SEED] By Era:`);
  for (const row of byEra.rows) {
    console.log(`       ${row.era}: ${row.cnt}`);
  }

  await pool.end();
  console.log('[SEED] Done');
}

seed().catch(e => { console.error(e); process.exit(1); });
