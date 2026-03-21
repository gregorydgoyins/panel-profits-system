'use strict';
/**
 * PC History Ingestor
 * Scrapes the price series chart data embedded in PriceCharting product pages.
 * Each page contains 6 grade series as [timestamp_ms, price_cents] arrays
 * going back ~57 months. Writes to pf_price_history.
 *
 * Grade mapping (verified against FF#40 and 2 other issues):
 *   loose-price    → RAW
 *   cib-price      → 4.0
 *   new-price      → 6.0
 *   graded-price   → 8.0
 *   box-only-price → 9.2
 *   manual-only-price → 9.8
 *
 * The script anchors each extracted series to its grade by matching the series'
 * last value against the current API prices (within 5% tolerance).
 *
 * Safety: never writes to comic_market_instrument_grade_prices, pf_price_history for already-ingested variants.
 */

const https    = require('https');
const pg       = require('pg');
const path     = require('path');
const fs       = require('fs');

const pool  = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });
const TOKEN = process.env.PRICECHARTING_API_TOKEN;

const RATE_DELAY_MS  = 800;    // between variants (2 HTTP requests per variant)
const REPORT_EVERY   = 50;
const DRY_RUN        = process.argv.includes('--dry-run');
const FULL_RUN       = process.argv.includes('--full');  // all variants vs active queue
const BATCH_INSERT   = 500;    // rows per INSERT batch

// --limit N: process at most N variants per run (default: all)
const LIMIT_ARG = (() => {
  const i = process.argv.indexOf('--limit');
  return i !== -1 && process.argv[i + 1] ? parseInt(process.argv[i + 1], 10) : Infinity;
})();

// API field → CGC grade mapping (order matters for anchor matching)
const FIELD_GRADE_MAP = [
  { field: 'loose-price',     grade: 'RAW' },
  { field: 'cib-price',       grade: '4.0' },
  { field: 'new-price',       grade: '6.0' },
  { field: 'graded-price',    grade: '8.0' },
  { field: 'box-only-price',  grade: '9.2' },
  { field: 'manual-only-price', grade: '9.8' },
];

const SOURCE = 'pricecharting-history';

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function httpsGet(url) {
  return new Promise((resolve, reject) => {
    const opts = {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    };
    https.get(url, opts, res => {
      let body = '';
      res.on('data', c => body += c);
      res.on('end', () => resolve({ body, status: res.statusCode }));
    }).on('error', reject);
  });
}

function toSlug(s) {
  return (s || '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Fetch current prices from PC API — used as grade anchors */
async function fetchApiPrices(pcId) {
  const { body } = await httpsGet(
    `https://www.pricecharting.com/api/product?t=${TOKEN}&id=${encodeURIComponent(pcId)}`
  );
  try { return JSON.parse(body); } catch { return null; }
}

/** Scrape the PC product page and extract all [timestamp, price] series */
async function fetchPageSeries(consoleName, productName) {
  const cs = toSlug(consoleName);
  const ps = toSlug(productName);
  const url = `https://www.pricecharting.com/game/${cs}/${ps}`;

  const { body, status } = await httpsGet(url);
  if (status !== 200) return { series: [], url, blocked: status === 403 || status === 429 };

  // Extract all arrays of [13-digit-timestamp, integer] pairs
  const pattern = /\[\s*(?:\[\s*\d{13}\s*,\s*\d+\s*\]\s*,?\s*){3,}\]/g;
  const matches = body.match(pattern) || [];

  const series = [];
  for (const m of matches) {
    try {
      const arr = JSON.parse(m);
      if (arr.length < 6) continue; // need at least 6 data points
      series.push(arr.map(([ts, price]) => ({ ts: Number(ts), price: Number(price) })));
    } catch { /* skip malformed */ }
  }

  return { series, url, blocked: false };
}

/**
 * Match each extracted series to a grade using current API prices as anchors.
 * A series matches a grade if its last non-zero value is within 5% of the API price.
 */
function matchSeriesToGrades(series, apiData) {
  const gradeAnchors = FIELD_GRADE_MAP
    .map(({ field, grade }) => ({ grade, price: apiData[field] || 0 }))
    .filter(a => a.price > 0);

  const results = [];
  const usedGrades = new Set();

  for (const pts of series) {
    // Use the last non-zero price as the anchor value
    const lastNonZero = [...pts].reverse().find(p => p.price > 0);
    if (!lastNonZero) continue;
    const lastPrice = lastNonZero.price;

    // Find the closest matching grade anchor (within 10% tolerance)
    let best = null;
    let bestDiff = Infinity;
    for (const anchor of gradeAnchors) {
      if (usedGrades.has(anchor.grade)) continue;
      if (anchor.price === 0) continue;
      const diff = Math.abs(lastPrice - anchor.price) / anchor.price;
      if (diff < bestDiff && diff < 0.10) {
        bestDiff = diff;
        best = anchor;
      }
    }

    if (best) {
      usedGrades.add(best.grade);
      results.push({ grade: best.grade, points: pts.filter(p => p.price > 0) });
    }
  }

  return results;
}

/** Batch insert price history rows */
async function insertBatch(rows) {
  if (rows.length === 0) return 0;
  // Build parameterized insert
  const values = [];
  const params = [];
  let p = 1;
  for (const { variantId, grade, priceCents, observedAt } of rows) {
    values.push(`($${p++},$${p++},$${p++},$${p++},$${p++})`);
    params.push(variantId, grade, priceCents, observedAt, SOURCE);
  }
  await pool.query(
    `INSERT INTO pf_price_history (variant_id, grade, price_cents, observed_at, source)
     VALUES ${values.join(',')}
     ON CONFLICT DO NOTHING`,
    params
  );
  return rows.length;
}

async function run() {
  console.log(`[PC-HISTORY] Starting — ${DRY_RUN ? 'DRY RUN' : 'LIVE'} | ${FULL_RUN ? 'ALL variants' : 'Active instruments'}`);
  console.log('[PC-HISTORY] Scraping 57-month price series from PriceCharting pages');
  console.log('[PC-HISTORY] NEVER writes to comic_market_instrument_grade_prices or hammer_tick_state');

  // Load variants to process.
  // --full mode: restrict to SOV/STD artifacts only — OTC has no confirmed market data
  // and will always return noData from PriceCharting, wasting the entire run budget.
  // noData variants never land in pf_price_history so they are never skipped, causing
  // infinite re-attempts across every run. Filtering to SOV/STD eliminates that flood.
  const variantsQ = FULL_RUN
    ? `SELECT DISTINCT v.id, v.pricecharting_id
       FROM comic_instrument_market_artifacts v
       WHERE v.pricecharting_id IS NOT NULL
         AND v.asset_class IN ('SOV', 'STD')`
    : `SELECT DISTINCT v.id, v.pricecharting_id
       FROM hammer_queue_entries hqe
       JOIN comic_instrument_market_artifacts v ON v.id = hqe.asset_id
       WHERE v.pricecharting_id IS NOT NULL`;

  const { rows: variants } = await pool.query(variantsQ);
  console.log(`[PC-HISTORY] ${variants.length} variants to process`);

  // Skip variants already ingested (idempotent)
  const { rows: done } = await pool.query(
    `SELECT DISTINCT variant_id FROM pf_price_history WHERE source = $1`, [SOURCE]
  );
  const doneSet = new Set(done.map(r => r.variant_id));
  const allTodo = variants.filter(v => !doneSet.has(v.id));
  const todo = isFinite(LIMIT_ARG) ? allTodo.slice(0, LIMIT_ARG) : allTodo;
  console.log(`[PC-HISTORY] ${doneSet.size} already ingested, ${allTodo.length} remaining`);
  if (isFinite(LIMIT_ARG)) console.log(`[PC-HISTORY] --limit ${LIMIT_ARG}: processing first ${todo.length} of ${allTodo.length} remaining\n`);
  else console.log();

  const stats = { processed: 0, rowsWritten: 0, noData: 0, blocked: 0, errors: 0, noMatch: 0 };
  const startTime = Date.now();
  let insertBuffer = [];

  const flushBuffer = async () => {
    if (insertBuffer.length === 0) return;
    if (!DRY_RUN) await insertBatch(insertBuffer);
    stats.rowsWritten += insertBuffer.length;
    insertBuffer = [];
  };

  for (let i = 0; i < todo.length; i++) {
    const { id: variantId, pricecharting_id: pcId } = todo[i];

    try {
      // Step 1: get current API prices (grade anchors)
      const apiData = await fetchApiPrices(pcId);
      if (!apiData || apiData.status !== 'success') { stats.noData++; await sleep(RATE_DELAY_MS); continue; }

      // Step 2: scrape the product page for embedded series data
      const consoleName = apiData['console-name'];
      const productName = apiData['product-name'];
      if (!consoleName || !productName) { stats.noData++; await sleep(RATE_DELAY_MS); continue; }

      const { series, url, blocked } = await fetchPageSeries(consoleName, productName);

      if (blocked) {
        console.warn(`[PC-HISTORY] BLOCKED at ${url} — pausing 30s`);
        stats.blocked++;
        await sleep(30000);
        continue;
      }

      if (series.length === 0) { stats.noData++; await sleep(RATE_DELAY_MS); continue; }

      // Step 3: match series to grades
      const graded = matchSeriesToGrades(series, apiData);
      if (graded.length === 0) { stats.noMatch++; await sleep(RATE_DELAY_MS); continue; }

      // Step 4: queue rows for insert
      for (const { grade, points } of graded) {
        for (const { ts, price } of points) {
          insertBuffer.push({
            variantId,
            grade,
            priceCents: price,
            observedAt: new Date(ts).toISOString(),
          });
        }
      }

      if (DRY_RUN && i < 3) {
        console.log(`  [DRY] ${pcId} (${productName}): ${graded.length} grades matched`);
        graded.forEach(g => console.log(`    ${g.grade}: ${g.points.length} pts, last=$${(g.points[g.points.length-1]?.price/100).toFixed(2)}`));
      }

      stats.processed++;
    } catch (err) {
      stats.errors++;
      if (i < 10) console.error(`[PC-HISTORY] Error on ${pcId}:`, err.message);
    }

    // Flush in batches
    if (insertBuffer.length >= BATCH_INSERT) await flushBuffer();

    if ((i + 1) % REPORT_EVERY === 0 || i === todo.length - 1) {
      const elapsed = Math.round((Date.now() - startTime) / 1000);
      const pct = Math.round(((i + 1) / todo.length) * 100);
      const eta = elapsed > 0 ? Math.round((todo.length - i - 1) * (elapsed / (i + 1))) : '?';
      console.log(`[PC-HISTORY] ${i+1}/${todo.length} (${pct}%) | rows queued: ${stats.rowsWritten + insertBuffer.length} | errors: ${stats.errors} | ETA: ${eta}s`);
    }

    await sleep(RATE_DELAY_MS);
  }

  await flushBuffer();

  const elapsed = Math.round((Date.now() - startTime) / 1000);
  const report = {
    run_at: new Date().toISOString(),
    mode: DRY_RUN ? 'dry_run' : 'live',
    scope: FULL_RUN ? 'all' : 'active',
    variants_todo: todo.length,
    ...stats,
    elapsed_seconds: elapsed,
  };

  const reportPath = path.join(__dirname, '../../reports/pc_history_report.json');
  if (!fs.existsSync(path.dirname(reportPath))) fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

  console.log('\n[PC-HISTORY] Complete');
  console.log(JSON.stringify(report, null, 2));
  await pool.end();
}

run().catch(err => {
  console.error('[PC-HISTORY] Fatal:', err);
  process.exit(1);
});
