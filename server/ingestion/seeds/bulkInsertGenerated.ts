import pg from "pg";
import fs from "fs";

const pool = new pg.Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL, max: 5 });

const VALID_EVENT_TYPES = [
  'FIRST_APPEARANCE', 'FIRST_CAMEO', 'FIRST_COVER', 'FIRST_FULL', 'FIRST_TEAM',
  'FIRST_VILLAIN', 'FIRST_COSTUME', 'FIRST_ORIGIN', 'DEATH', 'RESURRECTION',
  'WEDDING', 'IDENTITY_REVEAL', 'CROSSOVER', 'STORY_ARC_START', 'STORY_ARC_END',
  'STORY_ARC_KEY', 'ORIGIN', 'RETCON', 'NEW_POWER', 'TITLE_CHANGE',
  'VOLUME_START', 'VOLUME_END', 'FINAL_ISSUE', 'ANNIVERSARY', 'LANDMARK_NUMBER',
  'CREATOR_RUN_START', 'CREATOR_RUN_END', 'CREATOR_FIRST_WORK', 'HISTORIC_COVER',
  'BANNED_ISSUE', 'RECALLED', 'ERROR_VARIANT', 'LOW_PRINT_RUN', 'NEWSSTAND_ONLY',
  'DIRECT_ONLY', 'CGC_CENSUS_LOW', 'MEDIA_ADAPTATION_SOURCE', 'PRICE_RECORD', 'OTHER'
];
const VALID_SIGNIFICANCE = ['MEGA_KEY', 'MAJOR_KEY', 'MINOR_KEY', 'MICRO_KEY', 'NOTABLE'];
const VALID_ERAS = ['GOLDEN_AGE', 'ATOMIC_AGE', 'SILVER_AGE', 'BRONZE_AGE', 'COPPER_AGE', 'MODERN_AGE', 'INDEPENDENT_AGE', 'POST_MODERN_AGE'];

async function main() {
  const before = await pool.query('SELECT COUNT(*) as cnt FROM key_issue_events');
  console.log(`[BULK] Starting count: ${before.rows[0].cnt}`);

  let totalInserted = 0, totalSkipped = 0, totalErrors = 0;

  for (let i = 0; i <= 13; i++) {
    const file = `/tmp/key_issues_cat_${i}.json`;
    if (!fs.existsSync(file)) { console.log(`[BULK] Skip cat ${i} — file not found`); continue; }

    let data: any[];
    try {
      const raw = fs.readFileSync(file, 'utf8');
      data = JSON.parse(raw);
      if (!Array.isArray(data) || data.length === 0) { console.log(`[BULK] Skip cat ${i} — empty`); continue; }
    } catch {
      console.log(`[BULK] Skip cat ${i} — parse error`);
      continue;
    }

    let inserted = 0, skipped = 0, errors = 0;

    for (const ki of data) {
      if (!ki.series || !ki.issue_number || !ki.publisher || !ki.cover_year || !ki.description) { errors++; continue; }
      if (!VALID_EVENT_TYPES.includes(ki.event_type)) ki.event_type = 'OTHER';
      if (!VALID_SIGNIFICANCE.includes(ki.significance)) ki.significance = 'NOTABLE';
      if (!VALID_ERAS.includes(ki.era)) {
        const y = ki.cover_year;
        if (y <= 1945) ki.era = 'GOLDEN_AGE';
        else if (y <= 1955) ki.era = 'ATOMIC_AGE';
        else if (y <= 1969) ki.era = 'SILVER_AGE';
        else if (y <= 1983) ki.era = 'BRONZE_AGE';
        else if (y <= 1991) ki.era = 'COPPER_AGE';
        else if (y <= 1999) ki.era = 'MODERN_AGE';
        else if (y <= 2010) ki.era = 'INDEPENDENT_AGE';
        else ki.era = 'POST_MODERN_AGE';
      }

      try {
        const check = await pool.query(
          `SELECT id FROM key_issue_events WHERE series = $1 AND issue_number = $2 AND event_type = $3 AND publisher = $4 LIMIT 1`,
          [ki.series, ki.issue_number, ki.event_type, ki.publisher]
        );
        if (check.rows.length > 0) { skipped++; continue; }

        await pool.query(
          `INSERT INTO key_issue_events (series, issue_number, publisher, cover_year, event_type, significance, character_name, team_name, creator_name, villain_name, story_arc_name, description, era, source_attribution, verified) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
          [ki.series, ki.issue_number, ki.publisher, ki.cover_year, ki.event_type, ki.significance, ki.character_name||null, ki.team_name||null, ki.creator_name||null, ki.villain_name||null, ki.story_arc_name||null, ki.description, ki.era, ki.source_attribution||'AI Generated', false]
        );
        inserted++;
      } catch (err: any) {
        errors++;
      }
    }

    totalInserted += inserted;
    totalSkipped += skipped;
    totalErrors += errors;
    console.log(`[BULK] Cat ${i}: +${inserted} new, ${skipped} dupes, ${errors} errors (from ${data.length})`);
  }

  const after = await pool.query('SELECT COUNT(*) as cnt FROM key_issue_events');
  const byEra = await pool.query('SELECT era, COUNT(*) as cnt FROM key_issue_events GROUP BY era ORDER BY era');
  const bySignificance = await pool.query('SELECT significance, COUNT(*) as cnt FROM key_issue_events GROUP BY significance ORDER BY cnt DESC');
  const byPublisher = await pool.query('SELECT publisher, COUNT(*) as cnt FROM key_issue_events GROUP BY publisher ORDER BY cnt DESC LIMIT 30');

  console.log(`\n[BULK] ═══ RESULTS ═══`);
  console.log(`[BULK] Inserted: ${totalInserted} | Skipped: ${totalSkipped} | Errors: ${totalErrors}`);
  console.log(`[BULK] Total in DB: ${after.rows[0].cnt}`);
  console.log(`\nBy Era:`);
  for (const r of byEra.rows) console.log(`  ${r.era}: ${r.cnt}`);
  console.log(`\nBy Significance:`);
  for (const r of bySignificance.rows) console.log(`  ${r.significance}: ${r.cnt}`);
  console.log(`\nTop Publishers:`);
  for (const r of byPublisher.rows) console.log(`  ${r.publisher}: ${r.cnt}`);

  await pool.end();
}

main().catch(e => { console.error(e); process.exit(1); });
