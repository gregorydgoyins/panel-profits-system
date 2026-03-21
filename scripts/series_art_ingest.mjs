import pg from "pg";
import fetch from "node-fetch";

const { Client } = pg;

const client = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

const COMICVINE_KEY = process.env.COMICVINE_API_KEY;

async function main() {
  await client.connect();
  console.log("🎨 ingesting series-level art…");

  const { rows: series } = await client.query(`
    SELECT DISTINCT series
    FROM comic_issues
    WHERE series IS NOT NULL
  `);

  let inserted = 0;

  for (const s of series) {
    const seriesKey = s.series;

    const exists = await client.query(
      `SELECT 1 FROM series_art_master WHERE series_key = $1`,
      [seriesKey]
    );
    if (exists.rowCount > 0) continue;

    const q = encodeURIComponent(seriesKey);
    const url = `https://comicvine.gamespot.com/api/search/?api_key=${COMICVINE_KEY}&format=json&query=${q}&resources=series`;

    const res = await fetch(url);
    const json = await res.json();

    const image =
      json?.results?.[0]?.image?.original_url;

    if (!image) continue;

    await client.query(
      `
      INSERT INTO series_art_master (series_key, image_url, source)
      VALUES ($1, $2, 'comicvine-series')
      `,
      [seriesKey, image]
    );

    inserted++;
    console.log("➕ series art:", seriesKey);
  }

  console.log("✅ series art inserted:", inserted);
  await client.end();
}

main().catch(err => {
  console.error("❌ failed:", err.message);
  process.exit(1);
});
