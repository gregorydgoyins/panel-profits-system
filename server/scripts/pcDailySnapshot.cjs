'use strict';
/**
 * PC Daily Snapshot Engine
 * Fetches current prices from PriceCharting API for all active instruments
 * and writes a dated price record to pf_price_history.
 * Run daily to build a 120-day price chart history.
 *
 * Grade mapping:
 *   loose-price  → RAW
 *   graded-price → 9.8  (PC "graded" is the highest-value graded price)
 *   new-price    → 9.2  (near-mint equivalent)
 *
 * Safety: NEVER touches comic_market_instrument_grade_prices, pf_price_history for today if already snapshotted.
 */

const https   = require('https');
const pg      = require('pg');
const path    = require('path');
const fs      = require('fs');

const pool = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });
const TOKEN = process.env.PRICECHARTING_API_TOKEN;

const RATE_DELAY_MS = 500;     // 2 req/sec — polite rate limit
const REPORT_EVERY  = 100;
const DRY_RUN       = process.argv.includes('--dry-run');
const FULL_RUN      = process.argv.includes('--full'); // all 16,663 variants vs only active 2,482

// Grade → PC field mapping (verified against FF#40 and 2 other issues)
const GRADE_MAP = [
  { grade: 'RAW', field: 'loose-price'      },
  { grade: '4.0', field: 'cib-price'        },
  { grade: '6.0', field: 'new-price'        },
  { grade: '8.0', field: 'graded-price'     },
  { grade: '9.2', field: 'box-only-price'   },
  { grade: '9.8', field: 'manual-only-price' },
];

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function fetchPC(id) {
  return new Promise((resolve, reject) => {
    const url = `https://www.pricecharting.com/api/product?t=${TOKEN}&id=${encodeURIComponent(id)}`;
    https.get(url, { headers: { 'User-Agent': 'PanelProfits/1.0' } }, res => {
      let body = '';
      res.on('data', c => body += c);
      res.on('end', () => {
        try { resolve(JSON.parse(body)); }
        catch { resolve(null); }
      });
    }).on('error', reject);
  });
}

async function run() {
  console.log(`[PC-SNAPSHOT] Starting — ${DRY_RUN ? 'DRY RUN' : 'LIVE'} | ${FULL_RUN ? 'ALL variants' : 'Active instruments only'}`);
  console.log('[PC-SNAPSHOT] NEVER writes to comic_market_instrument_grade_prices or hammer_tick_state');

  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD

  // Load variants to process
  const variantsQ = FULL_RUN
    ? `SELECT DISTINCT v.id, v.pricecharting_id
       FROM comic_instrument_market_artifacts v
       WHERE v.pricecharting_id IS NOT NULL`
    : `SELECT DISTINCT v.id, v.pricecharting_id
       FROM hammer_queue_entries hqe
       JOIN comic_instrument_market_artifacts v ON v.id = hqe.asset_id
       WHERE v.pricecharting_id IS NOT NULL`;

  const { rows: variants } = await pool.query(variantsQ);
  console.log(`[PC-SNAPSHOT] ${variants.length} variants to process | today: ${today}`);

  // Load variant IDs that already have a snapshot today (idempotent)
  const { rows: alreadyDone } = await pool.query(
    `SELECT DISTINCT variant_id FROM pf_price_history
     WHERE observed_at::date = $1::date AND source = 'pricecharting'`,
    [today]
  );
  const doneSet = new Set(alreadyDone.map(r => r.variant_id));
  console.log(`[PC-SNAPSHOT] ${doneSet.size} variants already snapshotted today — skipping`);

  const todo = variants.filter(v => !doneSet.has(v.id));
  console.log(`[PC-SNAPSHOT] ${todo.length} remaining to fetch`);

  const stats = { fetched: 0, written: 0, skipped: 0, errors: 0, noData: 0 };
  const startTime = Date.now();

  for (let i = 0; i < todo.length; i++) {
    const { id: variantId, pricecharting_id: pcId } = todo[i];

    let data;
    try {
      data = await fetchPC(pcId);
    } catch (err) {
      stats.errors++;
      continue;
    }

    if (!data || data.status !== 'success') {
      stats.noData++;
      continue;
    }

    stats.fetched++;

    if (!DRY_RUN) {
      for (const { grade, field } of GRADE_MAP) {
        const priceCents = data[field];
        if (!priceCents || priceCents === 0) continue;

        await pool.query(
          `INSERT INTO pf_price_history (variant_id, grade, price_cents, observed_at, source)
           VALUES ($1, $2, $3, NOW(), 'pricecharting')
           ON CONFLICT DO NOTHING`,
          [variantId, grade, priceCents]
        );
        stats.written++;
      }
    } else {
      const prices = GRADE_MAP
        .filter(m => data[m.field] > 0)
        .map(m => `${m.grade}=$${(data[m.field] / 100).toFixed(2)}`)
        .join(' | ');
      if (i < 5) console.log(`  [DRY] ${pcId} → ${prices}`);
    }

    if ((i + 1) % REPORT_EVERY === 0 || i === todo.length - 1) {
      const elapsed = Math.round((Date.now() - startTime) / 1000);
      const pct = Math.round(((i + 1) / todo.length) * 100);
      const eta = elapsed > 0 ? Math.round((todo.length - i - 1) * (elapsed / (i + 1))) : '?';
      console.log(`[PC-SNAPSHOT] ${i + 1}/${todo.length} (${pct}%) | written: ${stats.written} | errors: ${stats.errors} | ETA: ${eta}s`);
    }

    await sleep(RATE_DELAY_MS);
  }

  const elapsed = Math.round((Date.now() - startTime) / 1000);
  const report = {
    run_at: new Date().toISOString(),
    snapshot_date: today,
    mode: DRY_RUN ? 'dry_run' : 'live',
    scope: FULL_RUN ? 'all' : 'active',
    variants_processed: todo.length,
    ...stats,
    elapsed_seconds: elapsed,
  };

  const reportPath = path.join(__dirname, '../../reports/pc_snapshot_report.json');
  if (!fs.existsSync(path.dirname(reportPath))) fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

  console.log('\n[PC-SNAPSHOT] Complete');
  console.log(JSON.stringify(report, null, 2));
  await pool.end();
}

run().catch(err => {
  console.error('[PC-SNAPSHOT] Fatal:', err);
  process.exit(1);
});
