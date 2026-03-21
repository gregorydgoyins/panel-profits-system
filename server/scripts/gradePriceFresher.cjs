'use strict';

/**
 * gradePriceFresher.cjs
 *
 * Deletes and rewrites all comic_market_instrument_grade_prices rows that came
 * from PriceCharting series CSVs (source_id = 'pricecharting-series-csv').
 *
 * Run this any time the CSV slot mapping changes or after a bulk CSV update.
 * Safe to re-run — idempotent via DELETE + INSERT within transactions.
 *
 * Canonical CSV slot mapping (user-authoritative, matches PC website grade labels):
 *   loose-price        → RAW
 *   cib-price          → 4.0
 *   new-price          → 6.0
 *   graded-price       → 8.0
 *   box-only-price     → 9.2
 *   condition-17-price → 9.4
 *   condition-18-price → 9.6
 *   manual-only-price  → 9.8
 *   bgs-10-price       → 10.0
 *
 * NEVER writes to: pf_grade_prices, pf_price_history, hammer_tick_state
 * WRITES to: comic_market_instrument_grade_prices (DELETE + INSERT)
 */

const fs   = require('fs');
const path = require('path');
const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL });

const CANON_DIR   = path.join(__dirname, '../../canon/ingestion');
const BATCH_SIZE  = 500;
const LOG_EVERY   = 2500;
const SOURCE_ID   = 'pricecharting-series-csv';

// ── Correct grade label → CSV column name mapping ────────────────────────────
// Keys are the PP grade labels stored in comic_market_instrument_grade_prices.grade
// Values are the CSV column header names
const GRADE_TO_CSV_COL = {
  'RAW':  'loose-price',
  '4.0':  'cib-price',
  '6.0':  'new-price',
  '8.0':  'graded-price',
  '9.2':  'box-only-price',
  '9.4':  'condition-17-price',
  '9.6':  'condition-18-price',
  '9.8':  'manual-only-price',
  '10.0': 'bgs-10-price',
};

const GRADES = Object.keys(GRADE_TO_CSV_COL);

// ── Load all CSV files into a map keyed by PriceCharting product ID ──────────
function loadCsvMap() {
  const csvDir = path.join(CANON_DIR, 'series_csvs');
  if (!fs.existsSync(csvDir)) {
    console.error('series_csvs/ directory not found:', csvDir);
    process.exit(1);
  }
  const files = fs.readdirSync(csvDir).filter(f => f.endsWith('.csv'));
  const map = {};
  let total = 0;

  for (const file of files) {
    const lines = fs.readFileSync(path.join(csvDir, file), 'utf8').split('\n');
    if (lines.length < 2) continue;
    const headers = lines[0].split(',');
    const idx = (col) => headers.indexOf(col);

    // Column indices
    const iId          = idx('id');
    const iSalesVolume = idx('sales-volume');
    const colIndices   = {};
    for (const [grade, col] of Object.entries(GRADE_TO_CSV_COL)) {
      colIndices[grade] = idx(col);
    }

    if (iId < 0) continue;

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const cols = lines[i].split(',');
      const id = cols[iId] ? String(cols[iId]).trim() : '';
      if (!id) continue;

      const prices = {};
      for (const grade of GRADES) {
        const ci = colIndices[grade];
        if (ci >= 0 && cols[ci]) {
          const v = parseInt(cols[ci], 10);
          if (!isNaN(v) && v > 0) prices[grade] = v;
        }
      }

      let salesVolume = null;
      if (iSalesVolume >= 0 && cols[iSalesVolume]) {
        const sv = parseInt(cols[iSalesVolume], 10);
        if (!isNaN(sv) && sv > 0 && sv <= 999999) salesVolume = sv;
      }

      if (Object.keys(prices).length > 0) {
        map[id] = { prices, salesVolume };
        total++;
      }
    }
  }
  console.log(`  Loaded ${total.toLocaleString()} CSV records from ${files.length} files.`);
  return map;
}

async function main() {
  console.log('\n=== GRADE PRICE FRESHER ===');
  console.log('Corrects CSV column mapping for all pricecharting-series-csv grade rows.\n');

  console.log('Loading CSV files...');
  const csvMap = loadCsvMap();
  const csvIds = new Set(Object.keys(csvMap));
  console.log(`  ${csvIds.size.toLocaleString()} unique IDs in CSV map.\n`);

  console.log('Loading artifacts with pricecharting_id...');
  const { rows: artifacts } = await pool.query(`
    SELECT id AS variant_id, pricecharting_id
    FROM comic_instrument_market_artifacts
    WHERE pricecharting_id IS NOT NULL
    ORDER BY id
  `);
  console.log(`  ${artifacts.length.toLocaleString()} artifacts found.\n`);

  let processed = 0;
  let deleted   = 0;
  let inserted  = 0;
  let noMatch   = 0;
  let sovCandidates = 0;

  const chunks = [];
  for (let i = 0; i < artifacts.length; i += BATCH_SIZE) {
    chunks.push(artifacts.slice(i, i + BATCH_SIZE));
  }

  console.log(`Processing ${chunks.length.toLocaleString()} batches of up to ${BATCH_SIZE}...\n`);

  for (const batch of chunks) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const batchIds = batch.map(r => r.variant_id);

      // DELETE existing rows for this batch
      const { rowCount: delCount } = await client.query(
        `DELETE FROM comic_market_instrument_grade_prices
         WHERE variant_id = ANY($1) AND source_id = $2`,
        [batchIds, SOURCE_ID]
      );
      deleted += delCount;

      // Build INSERT rows for all artifacts in batch that have CSV data
      const insertRows = [];
      for (const row of batch) {
        const csv = csvMap[String(row.pricecharting_id)];
        if (!csv) { noMatch++; continue; }

        for (const grade of GRADES) {
          const price = csv.prices[grade];
          if (!price) continue;
          insertRows.push({ variantId: row.variant_id, grade, priceCents: price, salesVolume: csv.salesVolume });
        }

        // Track SOV candidates (9.8 price >= $45.00 = 4500 cents)
        if (csv.prices['9.8'] && csv.prices['9.8'] >= 4500) sovCandidates++;
      }

      if (insertRows.length > 0) {
        const vals   = [];
        const params = [];
        let   p      = 1;
        for (const r of insertRows) {
          vals.push(`($${p++},$${p++},$${p++},$${p++},$${p++})`);
          params.push(r.variantId, r.grade, r.priceCents, SOURCE_ID, r.salesVolume);
        }
        await client.query(
          `INSERT INTO comic_market_instrument_grade_prices (variant_id, grade, price_cents, source_id, sales_volume)
           VALUES ${vals.join(',')}`,
          params
        );
        inserted += insertRows.length;
      }

      await client.query('COMMIT');
      processed += batch.length;

      if (processed % LOG_EVERY < BATCH_SIZE || processed === artifacts.length) {
        const pct = ((processed / artifacts.length) * 100).toFixed(1);
        console.log(`  [${pct}%] ${processed.toLocaleString()} artifacts | deleted ${deleted.toLocaleString()} | inserted ${inserted.toLocaleString()} | no match ${noMatch.toLocaleString()}`);
      }
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('Batch error (rolled back):', err.message);
    } finally {
      client.release();
    }
  }

  console.log('\n=== GRADE PRICE FRESHER COMPLETE ===');
  console.log(`  Artifacts processed : ${processed.toLocaleString()}`);
  console.log(`  Grade rows deleted  : ${deleted.toLocaleString()}`);
  console.log(`  Grade rows inserted : ${inserted.toLocaleString()}`);
  console.log(`  No CSV match        : ${noMatch.toLocaleString()}`);
  console.log(`  SOV candidates (9.8 >= $45): ${sovCandidates.toLocaleString()}`);

  // Spot-check Dark Shadows #7
  const { rows: spot } = await pool.query(`
    SELECT gp.grade, gp.price_cents, gp.sales_volume
    FROM comic_market_instrument_grade_prices gp
    JOIN comic_instrument_market_artifacts a ON a.id = gp.variant_id
    WHERE a.pricecharting_id = '2453004'
    ORDER BY CASE gp.grade
      WHEN 'RAW' THEN 0 WHEN '4.0' THEN 1 WHEN '6.0' THEN 2 WHEN '8.0' THEN 3
      WHEN '9.2' THEN 4 WHEN '9.4' THEN 5 WHEN '9.6' THEN 6 WHEN '9.8' THEN 7 WHEN '10.0' THEN 8
    END
  `);
  if (spot.length > 0) {
    console.log('\nSpot-check — Dark Shadows #7 (pricecharting_id=2453004):');
    for (const r of spot) {
      const dollars = (r.price_cents / 100).toFixed(2);
      const sov = r.grade === '9.8' && r.price_cents >= 4500 ? ' ← SOV eligible ✓' : '';
      console.log(`  grade ${r.grade.padEnd(4)} = $${dollars}${sov}`);
    }
    const g80  = spot.find(r => r.grade === '8.0');
    const g92  = spot.find(r => r.grade === '9.2');
    const g98  = spot.find(r => r.grade === '9.8');
    const pass =
      g80  && g80.price_cents  === 3461  &&
      g92  && g92.price_cents  === 7271  &&
      g98  && g98.price_cents  === 41866;
    if (pass) {
      console.log('\n  ✓ PASS: 8.0=$34.61  9.2=$72.71  9.8=$418.66 (canonical)');
    } else {
      console.log(`\n  ✗ FAIL: expected 8.0=$34.61 9.2=$72.71 9.8=$418.66`);
      console.log(`          got      8.0=$${g80 ? (g80.price_cents/100).toFixed(2) : 'N/A'} 9.2=$${g92 ? (g92.price_cents/100).toFixed(2) : 'N/A'} 9.8=$${g98 ? (g98.price_cents/100).toFixed(2) : 'N/A'}`);
    }
  } else {
    console.log('\n  (Dark Shadows #7 not found — pricecharting_id may differ)');
  }

  await pool.end();
}

main().catch(err => {
  console.error('Fatal:', err.message);
  process.exit(1);
});
