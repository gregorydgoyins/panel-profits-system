import fs from "node:fs";
import Parser from "rss-parser";
import pg from "pg";
const { Pool } = pg;

const pool = new Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL });
const parser = new Parser({ timeout: 20000 });

function sources() {
  const f = "server/ingest/feeds_video.valid.txt";
  return fs.existsSync(f) ? fs.readFileSync(f, "utf8").trim().split(/\r?\n/).filter(Boolean) : [];
}

function extractVideoId(link) {
  const m = String(link || "").match(/[?&]v=([^&]+)/);
  return m ? m[1] : null;
}

async function upsert(item, channelTitle) {
  const link = item.link || null;
  const videoId = extractVideoId(link) || item.id || item.guid || null;
  if (!videoId || !videoId.match(/^[A-Za-z0-9_-]{8,15}$/)) return;
  const title = (item.title || "").slice(0, 200);
  const publishedAt = item.isoDate || item.pubDate || null;
  const description = (item.contentSnippet || item.summary || "").slice(0, 500);
  const thumbnailUrl = `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
  try {
    await pool.query(
      `INSERT INTO video_items (video_id, title, channel_title, published_at, description, thumbnail_url)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (video_id) DO UPDATE SET
         title=EXCLUDED.title, channel_title=EXCLUDED.channel_title,
         published_at=EXCLUDED.published_at, description=EXCLUDED.description,
         thumbnail_url=EXCLUDED.thumbnail_url`,
      [videoId, title, channelTitle, publishedAt, description, thumbnailUrl]
    );
  } catch (err) {
    console.error(`  x ${videoId}: ${err.message}`);
  }
}

const list = sources();
console.log(`Video ingest: ${list.length} feeds`);
let total = 0;
for (const url of list) {
  try {
    const feed = await parser.parseURL(url);
    const ch = (feed.title || url).slice(0, 100);
    const items = (feed.items || []).slice(0, 20);
    for (const item of items) { await upsert(item, ch); total++; }
    console.log(`  ok ${ch} — ${items.length}`);
  } catch (err) {
    console.error(`  x ${url}: ${err.message}`);
  }
}
await pool.end();
console.log(`Done — ${total} items`);
