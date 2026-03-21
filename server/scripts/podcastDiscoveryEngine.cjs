'use strict';

/**
 * podcastDiscoveryEngine.cjs
 * ─────────────────────────────────────────────────────────────────────────────
 * Discovers and indexes comic-book-specific podcasts.
 *
 * Pipeline:
 *   1. Query iTunes Search API across multiple comic-focused terms
 *   2. De-duplicate by iTunes collectionId; filter by relevance keywords
 *   3. Fetch each feed's RSS to pull episode list
 *   4. Upsert into pp_podcast_feeds + pp_podcast_episodes (Supabase via pg)
 *
 * Flags:
 *   --dry-run       Print what would be written, write nothing
 *   --limit N       Cap total feeds processed (default 200)
 *   --episodes N    Max episodes per feed (default 50)
 *   --reset         Truncate both tables before running
 *   --feeds-only    Discover feeds but skip episode ingestion
 * ─────────────────────────────────────────────────────────────────────────────
 */

const axios         = require('axios');
const pg            = require('pg');
const { XMLParser } = require('fast-xml-parser');

// ── CLI flags ──────────────────────────────────────────────────────────────
const args        = process.argv.slice(2);
const DRY_RUN     = args.includes('--dry-run');
const FEEDS_ONLY  = args.includes('--feeds-only');
const RESET       = args.includes('--reset');
const FEED_LIMIT  = parseInt(args[args.indexOf('--limit')   + 1] || '200', 10);
const EP_LIMIT    = parseInt(args[args.indexOf('--episodes') + 1] || '50',  10);

// ── DB ─────────────────────────────────────────────────────────────────────
const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL || process.env.SUPABASE_DIRECT_URL,
  ssl: { rejectUnauthorized: false },
  max: 5,
});

// ── iTunes search terms ───────────────────────────────────────────────────
const SEARCH_TERMS = [
  'comic books',
  'comic book podcast',
  'marvel comics',
  'dc comics',
  'graphic novels',
  'comic collecting',
  'cgc comics',
  'superhero comics',
  'comics history',
  'comic book collecting',
  'comics culture',
  'indie comics',
  'manga podcast',
  'comic book review',
  'key comics',
];

// ── Relevance: feed name or description must contain at least one ─────────
const RELEVANCE_KEYWORDS = [
  'comic', 'comics', 'graphic novel', 'marvel', 'dc comics', 'batman',
  'spider-man', 'superhero', 'manga', 'cgc', 'cbcs', 'collecting',
  'comic book', 'indie comics', 'trade paperback', 'comicbook',
  'comic-book', 'illustrated', 'issue', 'panel', 'variant',
];

// ── Blocklist: if ALL words in a phrase appear in the text, reject ────────
const BLOCKLIST_PHRASES = [
  'stand-up comedy', 'stand up comedy', 'comedy special', 'late night comedy',
];

// ── XML parser ─────────────────────────────────────────────────────────────
const xmlParser = new XMLParser({
  ignoreAttributes:     false,
  attributeNamePrefix:  '@_',
  allowBooleanAttributes: true,
  parseAttributeValue:  true,
  trimValues:           true,
  isArray: (name) => ['item', 'category'].includes(name),
});

// ── Helpers ────────────────────────────────────────────────────────────────
function isRelevant(name = '', description = '') {
  const text = `${name} ${description}`.toLowerCase();
  if (BLOCKLIST_PHRASES.some(phrase => text.includes(phrase))) return false;
  return RELEVANCE_KEYWORDS.some(kw => text.includes(kw));
}

function parseDuration(raw) {
  if (!raw) return null;
  const s = String(raw).trim();
  if (/^\d+$/.test(s)) return parseInt(s, 10);
  const parts = s.split(':').map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return null;
}

function stripHtml(str = '') {
  return String(str)
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')
    .trim();
}

function safeStr(val, maxLen = 2000) {
  if (val === null || val === undefined) return null;
  return String(val).slice(0, maxLen) || null;
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ── Step 1: Query iTunes ───────────────────────────────────────────────────
async function searchItunes(term) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=podcast&limit=100&country=us`;
  try {
    const res = await axios.get(url, { timeout: 15000 });
    return res.data?.results || [];
  } catch (e) {
    console.warn(`  [iTunes] Search failed for "${term}": ${e.message}`);
    return [];
  }
}

async function discoverFeeds() {
  console.log(`[DISCOVER] Querying iTunes across ${SEARCH_TERMS.length} terms...`);
  const seen = new Map();

  for (const term of SEARCH_TERMS) {
    const results = await searchItunes(term);
    let added = 0;
    for (const r of results) {
      if (!r.collectionId || seen.has(r.collectionId)) continue;
      if (!r.feedUrl) continue;
      const name = r.collectionName || r.trackName || '';
      const desc = r.description || '';
      if (!isRelevant(name, desc)) continue;
      seen.set(r.collectionId, {
        itunes_id:    r.collectionId,
        feed_url:     r.feedUrl,
        name:         safeStr(name, 300),
        publisher:    safeStr(r.artistName, 300),
        description:  safeStr(stripHtml(desc), 2000),
        artwork_url:  r.artworkUrl600 || r.artworkUrl100 || null,
        genre:        safeStr((r.genres || []).find(g => g !== 'Podcasts') || r.genres?.[0], 100),
        episode_count: r.trackCount || null,
        country:      r.country || null,
        language:     null,
        last_episode_date: null,
      });
      added++;
    }
    console.log(`  [iTunes] "${term}" → ${results.length} results, ${added} relevant new`);
    await sleep(350);
  }

  const feeds = [...seen.values()];
  console.log(`[DISCOVER] Total unique relevant feeds: ${feeds.length}`);
  return feeds.slice(0, FEED_LIMIT);
}

// ── Step 2: Fetch + parse RSS ──────────────────────────────────────────────
async function fetchRss(feedUrl) {
  try {
    const res = await axios.get(feedUrl, {
      timeout: 20000,
      headers: { 'User-Agent': 'PanelProfits/1.0 PodcastIndexer' },
      maxContentLength: 10 * 1024 * 1024,
    });
    return res.data;
  } catch {
    return null;
  }
}

function parseRss(xml, feedRecord) {
  try {
    const doc     = xmlParser.parse(xml);
    const channel = doc?.rss?.channel || {};
    const items   = channel.item || [];

    const lang = safeStr(channel.language, 10);
    if (lang) feedRecord.language = lang;

    const lastPubRaw = channel.lastBuildDate || channel.pubDate || null;
    if (lastPubRaw) {
      const d = new Date(lastPubRaw);
      if (!isNaN(d.getTime())) feedRecord.last_episode_date = d.toISOString().slice(0, 10);
    }

    return items.slice(0, EP_LIMIT).map(item => {
      const enclosure = item.enclosure || {};
      const audioUrl  = enclosure['@_url'] || null;

      const pubRaw = item.pubDate || item.published || null;
      let publishedAt = null;
      if (pubRaw) {
        const d = new Date(pubRaw);
        if (!isNaN(d.getTime())) publishedAt = d.toISOString();
      }

      const durRaw  = item['itunes:duration'] || null;
      const epNum   = item['itunes:episode']  || null;
      const season  = item['itunes:season']   || null;
      const desc    = stripHtml(item['itunes:summary'] || item.description || item.summary || '');
      const guid    = item.guid?.['#text'] ?? item.guid ?? item.id ?? null;
      const link    = item.link ?? null;

      return {
        guid:             safeStr(guid, 500),
        title:            safeStr(stripHtml(item.title || ''), 500),
        description:      safeStr(desc, 3000),
        published_at:     publishedAt,
        duration_seconds: parseDuration(durRaw),
        audio_url:        safeStr(audioUrl, 1000),
        episode_url:      safeStr(link, 1000),
        episode_number:   epNum ? (parseInt(String(epNum), 10) || null) : null,
        season:           season ? (parseInt(String(season), 10) || null) : null,
      };
    }).filter(ep => ep.title && ep.guid);
  } catch (e) {
    console.warn(`  [RSS] Parse error: ${e.message}`);
    return [];
  }
}

// ── Step 3: Upsert feed ────────────────────────────────────────────────────
async function upsertFeed(client, feed) {
  const res = await client.query(`
    INSERT INTO pp_podcast_feeds
      (itunes_id, feed_url, name, publisher, description, artwork_url,
       genre, episode_count, last_episode_date, country, language, is_active, updated_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,true,NOW())
    ON CONFLICT (itunes_id) DO UPDATE SET
      feed_url          = EXCLUDED.feed_url,
      name              = EXCLUDED.name,
      publisher         = EXCLUDED.publisher,
      description       = EXCLUDED.description,
      artwork_url       = EXCLUDED.artwork_url,
      genre             = EXCLUDED.genre,
      episode_count     = EXCLUDED.episode_count,
      last_episode_date = COALESCE(EXCLUDED.last_episode_date, pp_podcast_feeds.last_episode_date),
      country           = EXCLUDED.country,
      language          = COALESCE(EXCLUDED.language, pp_podcast_feeds.language),
      updated_at        = NOW()
    RETURNING id
  `, [
    feed.itunes_id, feed.feed_url, feed.name, feed.publisher,
    feed.description, feed.artwork_url, feed.genre, feed.episode_count,
    feed.last_episode_date, feed.country, feed.language,
  ]);
  return res.rows[0]?.id || null;
}

// ── Step 4: Upsert episodes ────────────────────────────────────────────────
async function upsertEpisodes(client, feedId, episodes) {
  if (!episodes.length) return 0;
  let written = 0;
  for (const ep of episodes) {
    try {
      await client.query(`
        INSERT INTO pp_podcast_episodes
          (feed_id, guid, title, description, published_at,
           duration_seconds, audio_url, episode_url, episode_number, season)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        ON CONFLICT (guid) DO NOTHING
      `, [
        feedId, ep.guid, ep.title, ep.description, ep.published_at,
        ep.duration_seconds, ep.audio_url, ep.episode_url,
        ep.episode_number, ep.season,
      ]);
      written++;
    } catch { /* skip bad rows */ }
  }
  return written;
}

// ── Main ───────────────────────────────────────────────────────────────────
async function main() {
  const t0 = Date.now();
  console.log('═══════════════════════════════════════════════════════════');
  console.log(' Panel Profits — Podcast Discovery Engine');
  console.log(`  DRY_RUN=${DRY_RUN}  FEED_LIMIT=${FEED_LIMIT}  EP_LIMIT=${EP_LIMIT}  FEEDS_ONLY=${FEEDS_ONLY}`);
  console.log('═══════════════════════════════════════════════════════════');

  // 1. Discover feeds
  const feeds = await discoverFeeds();

  if (DRY_RUN) {
    console.log('\n[DRY-RUN] Would process these feeds:');
    feeds.forEach((f, i) =>
      console.log(`  ${String(i + 1).padStart(3)}. ${f.name} — ${f.publisher} [${f.genre}]`)
    );
    console.log(`\n[DRY-RUN] Total: ${feeds.length} feeds`);
    return;
  }

  const client = await pool.connect();
  try {
    if (RESET) {
      console.log('[RESET] Truncating tables...');
      await client.query('TRUNCATE pp_podcast_episodes CASCADE');
      await client.query('TRUNCATE pp_podcast_feeds CASCADE');
      console.log('[RESET] Done.');
    }

    let feedsWritten = 0, feedErrors = 0, episodesWritten = 0;

    for (let i = 0; i < feeds.length; i++) {
      const feed = feeds[i];
      process.stdout.write(`  [${String(i + 1).padStart(3)}/${feeds.length}] ${feed.name.slice(0, 55).padEnd(55)} ... `);

      let feedId;
      try {
        feedId = await upsertFeed(client, feed);
      } catch (e) {
        process.stdout.write(`FEED_ERROR: ${e.message}\n`);
        feedErrors++;
        continue;
      }

      if (!feedId) { process.stdout.write('NO_ID\n'); feedErrors++; continue; }
      feedsWritten++;

      if (FEEDS_ONLY) { process.stdout.write(`id=${feedId}\n`); continue; }

      const xml = await fetchRss(feed.feed_url);
      if (!xml) { process.stdout.write(`id=${feedId} RSS_FAIL\n`); continue; }

      const episodes = parseRss(xml, feed);
      const epCount  = await upsertEpisodes(client, feedId, episodes);
      episodesWritten += epCount;

      process.stdout.write(`id=${feedId}, ${epCount} eps\n`);
      await sleep(150);
    }

    const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
    console.log('\n═══════════════════════════════════════════════════════════');
    console.log(` COMPLETE — ${elapsed}s`);
    console.log(`   Feeds written:    ${feedsWritten}`);
    console.log(`   Feed errors:      ${feedErrors}`);
    console.log(`   Episodes written: ${episodesWritten}`);
    console.log('═══════════════════════════════════════════════════════════');
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch(e => { console.error('[FATAL]', e.message); process.exit(1); });
