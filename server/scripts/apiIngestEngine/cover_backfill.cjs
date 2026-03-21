'use strict';

const { Client }  = require('pg');
const cheerio     = require('cheerio');

const DB_URL      = process.env.SUPABASE_POOLER_URL;
const CONCURRENCY = 5;
const DELAY_MS    = 500;
const UA          = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const SELECTORS = [
  '#product_image img',
  '.product-image img',
  '#game_image',
  '.cover img',
  'img[src*="images.pricecharting"]',
  'img[src*="commondatastorage"]',
  'img[src*="storage.googleapis"]',
];

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function scrapeImageUrl(productId) {
  const url = `https://www.pricecharting.com/offers?product=${productId}`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'text/html' },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return null;
    const html = await res.text();

    const $ = cheerio.load(html);

    for (const sel of SELECTORS) {
      const img = $(sel).first();
      const src = img.attr('src') || img.attr('data-src');
      if (src && !src.includes('placeholder') && !src.includes('no-image') && !src.includes('loading') && !src.includes('spinner')) {
        return src.startsWith('http') ? src : `https://www.pricecharting.com${src}`;
      }
    }

    const og = $('meta[property="og:image"]').attr('content');
    if (og && !og.includes('placeholder') && !og.includes('logo')) return og;

    return null;
  } catch {
    return null;
  }
}

async function runPhase1(client) {
  console.log('\n=== PHASE 1: Copy covers from base issues → variants ===');
  const result = await client.query(`
    UPDATE pf_products p1
    SET cover_url = p2.cover_url
    FROM pf_products p2
    WHERE p1.title LIKE '%[%]%'
      AND (p1.cover_url IS NULL OR p1.cover_url = '')
      AND REGEXP_REPLACE(p1.title, ' \\[[^\\]]*\\]', '', 'g') = p2.title
      AND p2.cover_url IS NOT NULL
      AND p2.cover_url != ''
      AND p2.title NOT LIKE '%[%]%'
  `);
  console.log(`  Updated ${result.rowCount} variant rows from base issue covers.`);
}

async function runPhase2(client) {
  console.log('\n=== PHASE 2: Scrape base issues missing covers ===');

  const { rows } = await client.query(`
    SELECT product_id, title
    FROM pf_products
    WHERE (cover_url IS NULL OR cover_url = '')
      AND title NOT LIKE '%[%]%'
    ORDER BY product_id ASC
  `);

  console.log(`  ${rows.length} base issues missing covers. Starting scrape...\n`);

  let done = 0;
  let found = 0;
  let notFound = 0;

  for (let i = 0; i < rows.length; i += CONCURRENCY) {
    const chunk = rows.slice(i, i + CONCURRENCY);

    await Promise.all(chunk.map(async (row) => {
      const url = await scrapeImageUrl(row.product_id);
      if (url) {
        await client.query(
          `UPDATE pf_products SET cover_url = $1 WHERE product_id = $2`,
          [url, row.product_id]
        );
        found++;
      } else {
        notFound++;
      }
      done++;

      if (done % 100 === 0) {
        const pct = ((done / rows.length) * 100).toFixed(1);
        console.log(`  [${done}/${rows.length}] ${pct}% | found: ${found} | blank: ${notFound} | ${new Date().toISOString()}`);
      }
    }));

    await sleep(DELAY_MS);
  }

  console.log(`\n  Phase 2 complete. found: ${found} | blank: ${notFound} | total processed: ${done}`);
}

async function runPhase3(client) {
  console.log('\n=== PHASE 3: Cascade — copy newly found base covers → remaining variants ===');
  const result = await client.query(`
    UPDATE pf_products p1
    SET cover_url = p2.cover_url
    FROM pf_products p2
    WHERE p1.title LIKE '%[%]%'
      AND (p1.cover_url IS NULL OR p1.cover_url = '')
      AND REGEXP_REPLACE(p1.title, ' \\[[^\\]]*\\]', '', 'g') = p2.title
      AND p2.cover_url IS NOT NULL
      AND p2.cover_url != ''
      AND p2.title NOT LIKE '%[%]%'
  `);
  console.log(`  Cascaded ${result.rowCount} more variant rows.`);
}

async function main() {
  console.log('Panel Profits — Cover Backfill');
  console.log('Started:', new Date().toISOString());

  const client = new Client({ connectionString: DB_URL });
  await client.connect();

  try {
    const before = await client.query(`SELECT COUNT(*) FROM pf_products WHERE cover_url IS NOT NULL AND cover_url != ''`);
    console.log(`\nCover count before: ${before.rows[0].count}`);

    await runPhase1(client);
    await runPhase2(client);
    await runPhase3(client);

    const after = await client.query(`SELECT COUNT(*) FROM pf_products WHERE cover_url IS NOT NULL AND cover_url != ''`);
    console.log(`\nCover count after:  ${after.rows[0].count}`);
    console.log('Finished:', new Date().toISOString());
  } finally {
    await client.end();
  }
}

main().catch(err => { console.error('FATAL:', err); process.exit(1); });
