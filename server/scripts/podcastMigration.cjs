'use strict';

/**
 * podcastMigration.cjs
 * Creates pp_podcast_feeds and pp_podcast_episodes tables in Supabase.
 * Run once before podcastDiscoveryEngine.cjs.
 */

const pg = require('pg');

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL || process.env.SUPABASE_DIRECT_URL,
  ssl: { rejectUnauthorized: false },
  max: 3,
});

const SQL = `
CREATE TABLE IF NOT EXISTS pp_podcast_feeds (
  id                 SERIAL PRIMARY KEY,
  itunes_id          BIGINT UNIQUE NOT NULL,
  feed_url           TEXT NOT NULL,
  name               TEXT NOT NULL,
  publisher          TEXT,
  description        TEXT,
  artwork_url        TEXT,
  genre              TEXT,
  episode_count      INTEGER,
  last_episode_date  DATE,
  country            TEXT,
  language           TEXT,
  is_active          BOOLEAN DEFAULT TRUE,
  created_at         TIMESTAMPTZ DEFAULT NOW(),
  updated_at         TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pp_podcast_episodes (
  id                 SERIAL PRIMARY KEY,
  feed_id            INTEGER REFERENCES pp_podcast_feeds(id) ON DELETE CASCADE,
  guid               TEXT UNIQUE NOT NULL,
  title              TEXT NOT NULL,
  description        TEXT,
  published_at       TIMESTAMPTZ,
  duration_seconds   INTEGER,
  audio_url          TEXT,
  episode_url        TEXT,
  episode_number     INTEGER,
  season             INTEGER,
  created_at         TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pp_podcast_episodes_feed_id ON pp_podcast_episodes(feed_id);
CREATE INDEX IF NOT EXISTS idx_pp_podcast_episodes_pub     ON pp_podcast_episodes(published_at DESC);
CREATE INDEX IF NOT EXISTS idx_pp_podcast_feeds_itunes     ON pp_podcast_feeds(itunes_id);
`;

async function run() {
  const client = await pool.connect();
  try {
    console.log('[MIGRATION] Creating podcast tables...');
    await client.query(SQL);
    console.log('[MIGRATION] pp_podcast_feeds       ✓');
    console.log('[MIGRATION] pp_podcast_episodes    ✓');
    console.log('[MIGRATION] Indexes                ✓');
    console.log('[MIGRATION] Done. Ready to run podcastDiscoveryEngine.cjs');
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(e => { console.error('[FATAL]', e.message); process.exit(1); });
