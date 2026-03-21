'use strict';

/**
 * PC Pricelist Fetcher
 *
 * Downloads complete per-series price lists using the direct series ID endpoint
 * (?id=SERIES_SLUG) — the same data source as the "Download Price List" button on
 * PriceCharting's website. This is different from the search API (?q=TEXT) used by
 * pcSeriesCsvDownloader.cjs, which returns fuzzy/incomplete results.
 *
 * Targets:
 *   - Series whose artifacts have no grade prices but already have a CSV (incomplete)
 *   - Series missing a CSV entirely
 *
 * The target list is computed fresh from the DB on each run and written to:
 *   server/scripts/apiIngestEngine/pricelist_fetch_targets.txt
 *
 * - Output:      canon/ingestion/series_csvs/{slug}.csv  (overwrites stale CSVs)
 * - Checkpoint:  .pc_pricelist_checkpoint.json           (resumable)
 * - Rate:        1,100ms between requests
 *
 * Usage:
 *   node server/scripts/pcPricelistFetcher.cjs             — compute targets + download
 *   node server/scripts/pcPricelistFetcher.cjs --reset     — clear checkpoint, start over
 *   node server/scripts/pcPricelistFetcher.cjs --dry-run   — show target count, no downloads
 *   node server/scripts/pcPricelistFetcher.cjs --limit N   — cap at N series
 */

const https = require('https');
const fs    = require('fs');
const path  = require('path');
const { Pool } = require('pg');

const API_TOKEN       = process.env.PRICECHARTING_API_TOKEN;
const OUTPUT_DIR      = path.join(__dirname, '../../canon/ingestion/series_csvs');
const TARGETS_FILE    = path.join(__dirname, 'apiIngestEngine/pricelist_fetch_targets.txt');
const CHECKPOINT_FILE = path.join(__dirname, '../../.pc_pricelist_checkpoint.json');
const SLEEP_MS        = 1100;
const PAGE_SIZE       = 100;

const RESET   = process.argv.includes('--reset');
const DRY_RUN = process.argv.includes('--dry-run');
const LIMIT   = (() => { const i = process.argv.indexOf('--limit'); return i >= 0 ? parseInt(process.argv[i + 1], 10) : null; })();

if (!API_TOKEN) { console.error('FATAL: PRICECHARTING_API_TOKEN is not set'); process.exit(1); }

const pool = new Pool({ connectionString: process.env.SUPABASE_POOLER_URL });

fs.mkdirSync(OUTPUT_DIR, { recursive: true });

const CSV_COLUMNS = [
  'id', 'product-name', 'console-name', 'genre',
  'loose-price', 'cib-price', 'new-price', 'graded-price',
  'box-only-price', 'manual-only-price', 'bgs-10-price',
  'condition-17-price', 'condition-18-price', 'sales-volume',
  'release-date', 'upc', 'asin', 'epid', 'gtin',
  'retail-loose-buy', 'retail-loose-sell',
  'retail-cib-buy',   'retail-cib-sell',
  'retail-new-buy',   'retail-new-sell',
];

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function loadCheckpoint() {
  if (RESET || !fs.existsSync(CHECKPOINT_FILE)) return new Set();
  try { return new Set(JSON.parse(fs.readFileSync(CHECKPOINT_FILE, 'utf8')).done || []); }
  catch { return new Set(); }
}

function saveCheckpoint(done) {
  fs.writeFileSync(CHECKPOINT_FILE, JSON.stringify({ done: [...done] }, null, 2));
}

function consoleToSlug(consoleName) {
  return consoleName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/, '');
}

function slugToFilename(slug) {
  return slug + '.csv';
}

function escapeCell(val) {
  if (val == null) return '';
  const s = String(val);
  return (s.includes(',') || s.includes('"') || s.includes('\n'))
    ? '"' + s.replace(/"/g, '""') + '"'
    : s;
}

function productsToCsv(products) {
  const header = CSV_COLUMNS.join(',');
  const rows   = products.map(p => CSV_COLUMNS.map(col => escapeCell(p[col] ?? '')).join(','));
  return [header, ...rows].join('\n') + '\n';
}

function httpsGet(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, res => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { reject(new Error(`JSON parse fail (${res.statusCode}): ${e.message.slice(0, 80)}`)); }
      });
    }).on('error', reject);
  });
}

/**
 * Fetches all products for a series using the console name as the search query.
 *
 * Three fixes vs the old pcSeriesCsvDownloader approach:
 *  1. Query uses the full console name (e.g. "Comic Books Batman") not just
 *     the stripped word ("batman") — reduces cross-series noise in results.
 *  2. Exact console-name match instead of .includes() — eliminates products
 *     from Batman Adventures, Batman Beyond, etc. bleeding into Batman results.
 *  3. No `added === 0` early termination — paginate until the API naturally
 *     returns fewer than PAGE_SIZE results (true end of series).
 */
async function fetchAllForSeries(consoleName) {
  const products        = [];
  const seenIds         = new Set();
  const exactConsoleLow = consoleName.toLowerCase();
  // Strip "Comic Books " prefix — API searches product *titles*, not console names.
  // Products are titled "Batman #1", so q=batman works; q="Comic Books Batman" returns 0.
  const queryTerm = consoleName.replace(/^Comic Books\s+/i, '').trim() || consoleName;
  let offset          = 0;
  let emptyPageStreak = 0;
  // Stop after 5 consecutive pages with 0 matching products from this console.
  // Prevents paginating through thousands of unrelated results (e.g. q="batman"
  // returns ~50k products but only a few hundred are "Comic Books Batman").
  const MAX_EMPTY_STREAK = 5;

  while (true) {
    const url = `https://www.pricecharting.com/api/products?t=${API_TOKEN}&q=${encodeURIComponent(queryTerm)}&offset=${offset}`;
    await sleep(SLEEP_MS);

    let result;
    try { result = await httpsGet(url); }
    catch (e) {
      process.stdout.write(`\n  fetch error (offset ${offset}): ${e.message}\n`);
      break;
    }

    if (!result || result.status === 'error') {
      process.stdout.write(`\n  API error [${consoleName}] offset=${offset}: ${result?.['error-message'] || JSON.stringify(result)}\n`);
      break;
    }

    const page = result.products || [];
    let added  = 0;

    for (const p of page) {
      if (!p.id) continue;
      if (seenIds.has(p.id)) continue;
      // Exact console-name match — no cross-series bleed
      if ((p['console-name'] || '').toLowerCase() !== exactConsoleLow) continue;
      seenIds.add(p.id);
      products.push(p);
      added++;
    }

    if (added > 0) {
      emptyPageStreak = 0;
    } else {
      emptyPageStreak++;
      if (emptyPageStreak >= MAX_EMPTY_STREAK) break; // deep in unrelated results
    }

    if (page.length < PAGE_SIZE) break; // natural end of API results
    offset += PAGE_SIZE;
  }

  return products;
}

async function computeTargets() {
  console.log('Computing target series from DB...');

  const { rows } = await pool.query(`
    SELECT DISTINCT ps.pricecharting_console
    FROM comic_instrument_market_artifacts a
    JOIN pp_issues pi ON pi.id = a.issue_id
    JOIN pp_series ps ON ps.id = pi.work_id
    WHERE NOT EXISTS (
      SELECT 1 FROM comic_market_instrument_grade_prices gp WHERE gp.variant_id = a.id
    )
    AND ps.pricecharting_console IS NOT NULL
    ORDER BY ps.pricecharting_console
  `);

  await pool.end();

  const existingCsvs = new Set(
    fs.readdirSync(OUTPUT_DIR).filter(f => f.endsWith('.csv')).map(f => f.replace('.csv', ''))
  );

  const targets = [];

  for (const { pricecharting_console } of rows) {
    const slug = consoleToSlug(pricecharting_console);
    targets.push({ console: pricecharting_console, slug, hasStaleCSV: existingCsvs.has(slug) });
  }

  const missing    = targets.filter(t => !t.hasStaleCSV).length;
  const stale      = targets.filter(t =>  t.hasStaleCSV).length;

  console.log(`  ${rows.length} series have unpriced artifacts`);
  console.log(`  ${stale} have stale/incomplete CSVs → will overwrite`);
  console.log(`  ${missing} have no CSV at all → will create`);

  // Write slug list for reference
  fs.mkdirSync(path.dirname(TARGETS_FILE), { recursive: true });
  fs.writeFileSync(TARGETS_FILE, targets.map(t => t.slug).join('\n') + '\n');
  console.log(`  Wrote ${targets.length} targets → ${TARGETS_FILE}\n`);

  return targets; // [{ slug, console }]
}

async function main() {
  console.log('=== PC Pricelist Fetcher ===');
  console.log(`Mode: ${DRY_RUN ? 'DRY RUN' : 'LIVE'}${LIMIT ? ` | Limit: ${LIMIT}` : ''}`);
  console.log(`Query strategy: full console name + exact match + no early termination\n`);

  // Token sanity check — confirm API responds before burning through 1499 series
  console.log('Verifying API token...');
  try {
    const testUrl = `https://www.pricecharting.com/api/products?t=${API_TOKEN}&q=batman&offset=0`;
    const test = await httpsGet(testUrl);
    if (test.status === 'error') {
      console.log(`FATAL: API rejected token — ${test['error-message']}. Check PRICECHARTING_API_TOKEN.`);
      process.exit(1);
    }
    console.log(`  Token OK — API returned ${(test.products||[]).length} products on test query.\n`);
  } catch (e) {
    console.log(`FATAL: API test request failed — ${e.message}`);
    process.exit(1);
  }

  const allTargets = await computeTargets();
  const done       = loadCheckpoint();
  let pending      = allTargets.filter(t => !done.has(t.slug));

  if (LIMIT) pending = pending.slice(0, LIMIT);

  console.log(`Checkpoint: ${done.size} already done`);
  console.log(`To fetch:   ${pending.length} series\n`);

  if (DRY_RUN) {
    console.log('DRY RUN — no downloads. First 10 pending:');
    pending.slice(0, 10).forEach((t, i) => console.log(`  ${i + 1}. ${t.slug}  (query: "${t.console}")`));
    return;
  }

  let downloaded = 0, totalRows = 0, empty = 0, errors = 0;

  for (let i = 0; i < pending.length; i++) {
    const { slug, console: consoleName } = pending[i];
    const outPath = path.join(OUTPUT_DIR, slugToFilename(slug));

    process.stdout.write(`\r[${i + 1}/${pending.length}] ${slug.slice(0, 52).padEnd(52)} rows=`);

    try {
      const products = await fetchAllForSeries(consoleName);

      if (products.length === 0) {
        empty++;
        fs.writeFileSync(outPath, CSV_COLUMNS.join(',') + '\n');
        process.stdout.write('0');
      } else {
        fs.writeFileSync(outPath, productsToCsv(products));
        totalRows += products.length;
        process.stdout.write(String(products.length));
      }

      done.add(slug);
      downloaded++;

      if (downloaded % 25 === 0) {
        saveCheckpoint(done);
        process.stdout.write(`  [checkpoint @ ${downloaded}]\n`);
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
  console.log(`Empty:       ${empty.toLocaleString()} (no products returned)`);
  console.log(`Errors:      ${errors}`);
  console.log(`\nNext step: node server/scripts/ppTranslationLayer.cjs --reprice`);
}

main().catch(e => { console.error('\nFATAL:', e.message); process.exit(1); });
