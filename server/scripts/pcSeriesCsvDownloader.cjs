'use strict';

/**
 * PC Series CSV Downloader
 *
 * Downloads the complete product price list for every series in series_paths.txt
 * and saves each as an individual CSV file.
 *
 * - Source:   server/scripts/apiIngestEngine/series_paths.txt  (5,562 slugs)
 * - Output:   canon/ingestion/series_csvs/{slug}.csv
 * - Checkpoint: .pc_csv_checkpoint.json  (resumable — safe to kill and restart)
 * - Rate:     1,100ms between API requests
 *
 * Usage:
 *   node server/scripts/pcSeriesCsvDownloader.cjs
 *   node server/scripts/pcSeriesCsvDownloader.cjs --reset   (start over)
 */

const https      = require('https');
const fs         = require('fs');
const path       = require('path');

const API_TOKEN       = process.env.PRICECHARTING_API_TOKEN;
const SERIES_PATHS    = path.join(__dirname, 'apiIngestEngine/series_paths.txt');
const OUTPUT_DIR      = path.join(__dirname, '../../canon/ingestion/series_csvs');
const CHECKPOINT_FILE = path.join(__dirname, '../../.pc_csv_checkpoint.json');
const SLEEP_MS        = 1100;
const PAGE_SIZE       = 100;

const RESET = process.argv.includes('--reset');

if (!API_TOKEN) {
  console.error('FATAL: PRICECHARTING_API_TOKEN is not set');
  process.exit(1);
}

fs.mkdirSync(OUTPUT_DIR, { recursive: true });

const CSV_COLUMNS = [
  'id',
  'product-name',
  'console-name',
  'genre',
  'loose-price',
  'cib-price',
  'new-price',
  'graded-price',
  'box-only-price',
  'manual-only-price',
  'bgs-10-price',
  'condition-17-price',
  'condition-18-price',
  'sales-volume',
  'release-date',
  'upc',
  'asin',
  'epid',
  'gtin',
  'retail-loose-buy',
  'retail-loose-sell',
  'retail-cib-buy',
  'retail-cib-sell',
  'retail-new-buy',
  'retail-new-sell',
];

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function loadCheckpoint() {
  if (RESET || !fs.existsSync(CHECKPOINT_FILE)) return new Set();
  try {
    const raw = JSON.parse(fs.readFileSync(CHECKPOINT_FILE, 'utf8'));
    return new Set(raw.done || []);
  } catch {
    return new Set();
  }
}

function saveCheckpoint(done) {
  fs.writeFileSync(CHECKPOINT_FILE, JSON.stringify({ done: [...done] }, null, 2));
}

function httpsGet(url) {
  return new Promise((resolve, reject) => {
    https.get(url, res => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { reject(new Error(`JSON parse fail for ${url}: ${e.message}`)); }
      });
    }).on('error', reject);
  });
}

function slugToQuery(seriesPath) {
  return seriesPath
    .replace('/console/', '')
    .replace('comic-books-', '')
    .replace(/-/g, ' ')
    .trim();
}

function slugToConsoleName(seriesPath) {
  return seriesPath
    .replace('/console/comic-books-', '')
    .replace(/-/g, ' ')
    .trim()
    .toLowerCase();
}

function slugToFilename(seriesPath) {
  return seriesPath.replace('/console/', '').replace(/[^a-z0-9-]/g, '-') + '.csv';
}

function escapeCell(val) {
  if (val == null) return '';
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

function productsToCsv(products) {
  const header = CSV_COLUMNS.join(',');
  const rows = products.map(p =>
    CSV_COLUMNS.map(col => escapeCell(p[col] ?? '')).join(',')
  );
  return [header, ...rows].join('\n') + '\n';
}

async function fetchAllForSeries(seriesPath) {
  const query       = slugToQuery(seriesPath);
  const consoleName = slugToConsoleName(seriesPath);
  const products    = [];
  const seenIds     = new Set();
  let offset        = 0;

  while (true) {
    const url = `https://www.pricecharting.com/api/products?t=${API_TOKEN}&q=${encodeURIComponent(query)}&offset=${offset}`;
    await sleep(SLEEP_MS);

    let result;
    try {
      result = await httpsGet(url);
    } catch (e) {
      console.error(`  fetch error (offset ${offset}): ${e.message}`);
      break;
    }

    const page = result.products || [];
    let added  = 0;

    for (const p of page) {
      if (!p.id) continue;
      if (p.genre !== 'Comic Book') continue;
      const cn = (p['console-name'] || '').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
      if (!cn.includes(consoleName)) continue;
      if (seenIds.has(p.id)) continue;
      seenIds.add(p.id);
      products.push(p);
      added++;
    }

    if (page.length < PAGE_SIZE) break;
    if (added === 0) break;
    offset += PAGE_SIZE;
  }

  return products;
}

async function main() {
  const allSlugs = fs.readFileSync(SERIES_PATHS, 'utf8')
    .split('\n').map(l => l.trim()).filter(Boolean);

  const done    = loadCheckpoint();
  const pending = allSlugs.filter(s => !done.has(s));

  console.log('=== PC Series CSV Downloader ===');
  console.log(`Total series:    ${allSlugs.length.toLocaleString()}`);
  console.log(`Already done:    ${done.size.toLocaleString()}`);
  console.log(`To download:     ${pending.length.toLocaleString()}`);
  console.log(`Output dir:      ${OUTPUT_DIR}`);
  console.log(`Rate limit:      ${SLEEP_MS}ms per request\n`);

  let downloaded = 0;
  let totalRows  = 0;
  let empty      = 0;
  let errors     = 0;

  for (let i = 0; i < pending.length; i++) {
    const slug     = pending[i];
    const filename = slugToFilename(slug);
    const outPath  = path.join(OUTPUT_DIR, filename);

    process.stdout.write(`\r[${i + 1}/${pending.length}] ${slug.padEnd(55)} rows=`);

    try {
      const products = await fetchAllForSeries(slug);

      if (products.length === 0) {
        empty++;
        fs.writeFileSync(outPath, CSV_COLUMNS.join(',') + '\n');
      } else {
        fs.writeFileSync(outPath, productsToCsv(products));
        totalRows += products.length;
      }

      process.stdout.write(`${products.length}`);

      done.add(slug);
      downloaded++;

      if (downloaded % 50 === 0) {
        saveCheckpoint(done);
        console.log(`\n  Checkpoint saved. Total rows so far: ${totalRows.toLocaleString()}`);
      }

    } catch (e) {
      errors++;
      console.error(`\n  ERROR [${slug}]: ${e.message}`);
    }
  }

  saveCheckpoint(done);

  console.log('\n\n=== Complete ===');
  console.log(`Downloaded:  ${downloaded.toLocaleString()} series`);
  console.log(`Total rows:  ${totalRows.toLocaleString()} products`);
  console.log(`Empty:       ${empty.toLocaleString()} series (no products returned)`);
  console.log(`Errors:      ${errors}`);
  console.log(`Output:      ${OUTPUT_DIR}`);
}

main().catch(e => {
  console.error('\nFATAL:', e.message);
  process.exit(1);
});
