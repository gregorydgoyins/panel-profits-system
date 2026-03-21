import pg from 'pg';

const SUPABASE_URL = process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL || '';
const pool = new pg.Pool({ connectionString: SUPABASE_URL, max: 3 });

async function migrate() {
  console.log('[MIGRATE] Creating key_issue_events table in Supabase...');
  
  await pool.query(`
    DO $$ BEGIN
      CREATE TYPE key_issue_event_type AS ENUM (
        'FIRST_APPEARANCE', 'FIRST_CAMEO', 'FIRST_COVER', 'FIRST_FULL', 'FIRST_TEAM',
        'FIRST_VILLAIN', 'FIRST_COSTUME', 'FIRST_ORIGIN', 'DEATH', 'RESURRECTION',
        'WEDDING', 'IDENTITY_REVEAL', 'CROSSOVER', 'STORY_ARC_START', 'STORY_ARC_END',
        'STORY_ARC_KEY', 'ORIGIN', 'RETCON', 'NEW_POWER', 'TITLE_CHANGE',
        'VOLUME_START', 'VOLUME_END', 'FINAL_ISSUE', 'ANNIVERSARY', 'LANDMARK_NUMBER',
        'CREATOR_RUN_START', 'CREATOR_RUN_END', 'CREATOR_FIRST_WORK', 'HISTORIC_COVER',
        'BANNED_ISSUE', 'RECALLED', 'ERROR_VARIANT', 'LOW_PRINT_RUN', 'NEWSSTAND_ONLY',
        'DIRECT_ONLY', 'CGC_CENSUS_LOW', 'MEDIA_ADAPTATION_SOURCE', 'PRICE_RECORD', 'OTHER'
      );
    EXCEPTION WHEN duplicate_object THEN null;
    END $$;
  `);
  console.log('[MIGRATE] Event type enum ready');

  await pool.query(`
    DO $$ BEGIN
      CREATE TYPE key_issue_significance AS ENUM (
        'MEGA_KEY', 'MAJOR_KEY', 'MINOR_KEY', 'MICRO_KEY', 'NOTABLE'
      );
    EXCEPTION WHEN duplicate_object THEN null;
    END $$;
  `);
  console.log('[MIGRATE] Significance enum ready');

  await pool.query(`
    CREATE TABLE IF NOT EXISTS key_issue_events (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      series VARCHAR(500) NOT NULL,
      issue_number VARCHAR(50) NOT NULL,
      publisher VARCHAR(255) NOT NULL,
      cover_year INTEGER,
      event_type key_issue_event_type NOT NULL,
      significance key_issue_significance NOT NULL,
      character_name VARCHAR(255),
      team_name VARCHAR(255),
      creator_name VARCHAR(255),
      villain_name VARCHAR(255),
      story_arc_name VARCHAR(500),
      story_arc_part_number INTEGER,
      story_arc_total_parts INTEGER,
      description TEXT NOT NULL,
      notes TEXT,
      era VARCHAR(50),
      source_attribution VARCHAR(255),
      verified BOOLEAN DEFAULT false,
      verified_by VARCHAR(100),
      golden_age_cover_id VARCHAR,
      issue_spine_id UUID,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );
  `);
  console.log('[MIGRATE] key_issue_events table created');

  await pool.query(`CREATE INDEX IF NOT EXISTS idx_kie_series_issue ON key_issue_events(series, issue_number)`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_kie_publisher ON key_issue_events(publisher)`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_kie_event_type ON key_issue_events(event_type)`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_kie_significance ON key_issue_events(significance)`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_kie_character ON key_issue_events(character_name)`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_kie_team ON key_issue_events(team_name)`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_kie_creator ON key_issue_events(creator_name)`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_kie_story_arc ON key_issue_events(story_arc_name)`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_kie_year ON key_issue_events(cover_year)`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_kie_era ON key_issue_events(era)`);
  console.log('[MIGRATE] All indexes created');

  const count = await pool.query('SELECT COUNT(*) as cnt FROM key_issue_events');
  console.log(`[MIGRATE] Table ready — ${count.rows[0].cnt} rows`);

  await pool.end();
  console.log('[MIGRATE] Done');
}

migrate().catch(e => { console.error(e); process.exit(1); });
