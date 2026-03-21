'use strict';

const fs   = require('fs');
const path = require('path');
const { Client } = require('pg');
const cheerio = require('cheerio');

const DB_URL       = process.env.SUPABASE_POOLER_URL;
const CONCURRENCY  = 4;
const DELAY_MS     = 600;
const UA           = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const OUTPUT_DIR   = path.join(__dirname, '../../../canon/ingestion/api_ingest');

const SELECTORS = [
  '#product_image img',
  '.product-image img',
  '#game_image',
  '.cover img',
  'img[src*="images.pricecharting"]',
  'img[src*="commondatastorage"]',
];

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function scrapeImageUrl(productId) {
  const url = `https://www.pricecharting.com/offers?product=${productId}`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'text/html' },
      signal: AbortSignal.timeout(10000),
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

async function run(batchNumber) {
  const batchFile = path.join(OUTPUT_DIR, `raw_batch_${batchNumber}.json`);
  if (!fs.existsSync(batchFile)) {
    console.log(`[COVER] No batch file for batch ${batchNumber}, skipping.`);
    return;
  }

  const products   = JSON.parse(fs.readFileSync(batchFile, 'utf8'));
  const productIds = products.map(p => String(p.id)).filter(Boolean);

  if (productIds.length === 0) {
    console.log(`[COVER] Batch ${batchNumber}: no instrument IDs, skipping.`);
    return;
  }

  const client = new Client({ connectionString: DB_URL });
  await client.connect();

  const existing = await client.query(
    `SELECT product_id FROM pf_products WHERE product_id = ANY($1) AND cover_url IS NOT NULL`,
    [productIds]
  );
  const alreadyHaveUrl = new Set(existing.rows.map(r => r.product_id));
  const toScrape = productIds.filter(id => !alreadyHaveUrl.has(id));

  console.log(`[COVER] Batch ${batchNumber}: ${toScrape.length} to scrape (${alreadyHaveUrl.size} already have covers)`);

  let resolved = 0;
  let failed   = 0;

  for (let i = 0; i < toScrape.length; i += CONCURRENCY) {
    const chunk = toScrape.slice(i, i + CONCURRENCY);
    const results = await Promise.allSettled(
      chunk.map(id => scrapeImageUrl(id).then(url => ({ id, url })))
    );

    for (const r of results) {
      if (r.status === 'rejected' || !r.value.url) { failed++; continue; }
      const { id, url } = r.value;
      try {
        await client.query(
          `UPDATE pf_products SET cover_url = $1 WHERE product_id = $2`,
          [url, id]
        );
        resolved++;
      } catch {
        failed++;
      }
    }

    const done = Math.min(i + CONCURRENCY, toScrape.length);
    process.stdout.write(`\r[COVER] ${done}/${toScrape.length} scraped | ok:${resolved} fail:${failed}`);
    await sleep(DELAY_MS);
  }

  await client.end();
  console.log(`\n[COVER] Batch ${batchNumber} done: ${resolved} covers saved, ${failed} not found`);
}

const batchArg = process.argv.find(a => a.startsWith('--batch='));
const batchNumber = batchArg ? parseInt(batchArg.split('=')[1], 10) : 1;
run(batchNumber).catch(err => { console.error('[COVER] Fatal:', err.message); process.exit(1); });
