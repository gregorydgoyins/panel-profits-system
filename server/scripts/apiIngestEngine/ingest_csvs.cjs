'use strict';

const fs   = require('fs');
const path = require('path');
const { Client } = require('pg');
const { scoreInstrument } = require('./liquidity_engine.js');
const { mapEra } = require('./canonical_translation.js');

const DB_URL       = process.env.SUPABASE_POOLER_URL;
const ASSETS_DIR   = path.join(__dirname, '../../../attached_assets');
const PRICECHARTING_HEADER = 'id,console-name,product-name,loose-price';

if (!DB_URL) { console.error('FATAL: SUPABASE_POOLER_URL not set'); process.exit(1); }

function parseDollar(v) {
  if (!v) return 0;
  const n = parseFloat(String(v).replace(/[$,]/g, ''));
  return isNaN(n) ? 0 : n;
}

function parseCSV(text) {
  const lines = text.split('\n');
  if (!lines.length) return [];
  const headers = lines[0].split(',');
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const vals = [];
    let cur = '';
    let inQuote = false;
    for (const ch of line) {
      if (ch === '"') { inQuote = !inQuote; }
      else if (ch === ',' && !inQuote) { vals.push(cur); cur = ''; }
      else { cur += ch; }
    }
    vals.push(cur);
    const obj = {};
    headers.forEach((h, idx) => { obj[h.trim()] = (vals[idx] || '').trim(); });
    rows.push(obj);
  }
  return rows;
}

function buildLadderJson(norm, sales, retail) {
  const BUCKETS = [
    { key: 'ungraded',     grade: '0.0', buyField: 'looseBuy', sellField: 'looseSell' },
    { key: 'cgc_90_equiv', grade: '9.0' },
    { key: 'cgc_94_equiv', grade: '9.4' },
    { key: 'cgc_98_equiv', grade: '9.8' },
  ];
  const ladder = [];
  for (const { key, grade, buyField, sellField } of BUCKETS) {
    const avg = norm[key];
    if (!avg || avg <= 0) continue;
    const buy  = (buyField && retail[buyField] > 0) ? retail[buyField] : Math.round(avg * 0.92 * 100) / 100;
    const sell = (sellField && retail[sellField] > 0) ? retail[sellField] : Math.round(avg * 1.08 * 100) / 100;
    ladder.push({ grade, avg, buy, sell, salesPerYear: sales });
  }
  return ladder;
}

function rowToDbRecord(csvRow) {
  const id = String(csvRow['id'] || '').trim();
  if (!id) return null;

  const ungraded     = parseDollar(csvRow['loose-price']);
  const cgc_90_equiv = parseDollar(csvRow['graded-price']);
  const cgc_94_equiv = parseDollar(csvRow['condition-17-price']);
  const cgc_98_equiv = parseDollar(csvRow['condition-18-price']);
  const salesVolume  = parseInt(csvRow['sales-volume'] || '0', 10) || 0;
  const releaseYear  = csvRow['release-date'] ? new Date(csvRow['release-date']).getFullYear() : null;
  const era          = releaseYear ? mapEra(releaseYear) : null;

  const instrument = {
    identity:  { era, releaseYear },
    market:    { salesVolume, liquidityBase: Math.log10(salesVolume + 1) },
    ladder:    { normalized: { ungraded, cgc_90_equiv, cgc_94_equiv, cgc_98_equiv } },
    retail: {
      looseBuy:  parseDollar(csvRow['retail-loose-buy']),
      looseSell: parseDollar(csvRow['retail-loose-sell']),
      newBuy:    parseDollar(csvRow['retail-new-buy']),
      newSell:   parseDollar(csvRow['retail-new-sell']),
    },
    anchor:   null,
    sovereign: null,
  };

  scoreInstrument(instrument);

  const sovereign = instrument.sovereign;
  if (!sovereign || sovereign.price <= 0) return null;

  const avgPrice  = Math.round(sovereign.price * 100) / 100;
  const buyPrice  = Math.round(avgPrice * 0.92 * 100) / 100;
  const sellPrice = Math.round(avgPrice * 1.08 * 100) / 100;

  const ladderJson = buildLadderJson(instrument.ladder.normalized, salesVolume, instrument.retail);
  const rawJson = {
    era:       era ? era.name : null,
    sovereign,
    anchor:    instrument.anchor || null,
    regime:    'CSV Ingest v1',
  };

  return {
    product_id:      id,
    title:           (csvRow['product-name'] || '').trim(),
    avg_price:       avgPrice,
    buy_price:       buyPrice,
    sell_price:      sellPrice,
    liquidity_score: Math.round(instrument.market.liquidityBase * 1000000) / 1000000,
    annual_turnover: salesVolume,
    ladder_json:     JSON.stringify(ladderJson),
    raw_json:        JSON.stringify(rawJson),
  };
}

async function insertChunk(client, rows) {
  if (!rows.length) return { inserted: 0, skipped: 0 };
  const placeholders = rows.map((_, ri) => {
    const b = ri * 9;
    return `($${b+1},$${b+2},$${b+3},$${b+4},$${b+5},$${b+6},$${b+7},$${b+8}::jsonb,$${b+9}::jsonb)`;
  }).join(',');
  const values = rows.flatMap(r => [
    r.product_id, r.title, r.avg_price, r.buy_price, r.sell_price,
    r.liquidity_score, r.annual_turnover, r.ladder_json, r.raw_json,
  ]);
  const sql = `
    INSERT INTO pf_products
      (product_id, title, avg_price, buy_price, sell_price, liquidity_score, annual_turnover, ladder_json, raw_json)
    VALUES ${placeholders}
    ON CONFLICT (product_id) DO NOTHING
  `;
  const res = await client.query(sql, values);
  const inserted = res.rowCount || 0;
  return { inserted, skipped: rows.length - inserted };
}

async function run() {
  console.log('\nPanel Profits — CSV Ingest');
  console.log('═══════════════════════════════════════════');

  const csvFiles = fs.readdirSync(ASSETS_DIR)
    .filter(f => f.startsWith('price-guide_') && f.endsWith('.csv'))
    .map(f => path.join(ASSETS_DIR, f))
    .sort();

  console.log(`Found ${csvFiles.length} PriceCharting CSV files\n`);

  const client = new Client({ connectionString: DB_URL });
  await client.connect();

  const seenProductIds = new Set();
  let grandTotal     = 0;
  let grandInserted  = 0;
  let grandSkipped   = 0;
  let grandNoPrice   = 0;
  let seriesCount    = 0;
  const seriesSeen   = new Set();

  for (const filePath of csvFiles) {
    const text = fs.readFileSync(filePath, 'utf8');
    if (!text.startsWith(PRICECHARTING_HEADER)) {
      console.log(`  SKIP (not PriceCharting format): ${path.basename(filePath)}`);
      continue;
    }

    const rows     = parseCSV(text);
    if (!rows.length) continue;
    const seriesId = rows[0]['console-name'] || path.basename(filePath);

    if (seriesSeen.has(seriesId)) {
      console.log(`  SKIP (duplicate series): ${seriesId}`);
      continue;
    }
    seriesSeen.add(seriesId);
    seriesCount++;

    let attempted = 0;
    let noPrice   = 0;
    const dbRows  = [];

    for (const row of rows) {
      const pid = String(row['id'] || '').trim();
      if (!pid) continue;
      if (seenProductIds.has(pid)) continue;
      seenProductIds.add(pid);
      attempted++;
      const rec = rowToDbRecord(row);
      if (!rec) { noPrice++; continue; }
      dbRows.push(rec);
    }

    let inserted = 0;
    let skipped  = 0;
    const CHUNK  = 200;
    for (let i = 0; i < dbRows.length; i += CHUNK) {
      const res = await insertChunk(client, dbRows.slice(i, i + CHUNK));
      inserted += res.inserted;
      skipped  += res.skipped;
    }

    grandTotal    += attempted;
    grandInserted += inserted;
    grandSkipped  += skipped;
    grandNoPrice  += noPrice;

    console.log(`  [${String(seriesCount).padStart(2)}] ${seriesId}`);
    console.log(`       rows=${attempted} | inserted=${inserted} | skipped=${skipped} | no-price=${noPrice}`);
  }

  await client.end();

  console.log('\n═══════════════════════════════════════════');
  console.log('CSV INGEST SUMMARY');
  console.log('═══════════════════════════════════════════');
  console.log(`Series processed:  ${seriesCount}`);
  console.log(`Total rows:        ${grandTotal}`);
  console.log(`Inserted:          ${grandInserted}`);
  console.log(`Skipped (dup):     ${grandSkipped}`);
  console.log(`No price (skip):   ${grandNoPrice}`);
  console.log('═══════════════════════════════════════════');
}

run().catch(err => { console.error('FATAL:', err); process.exit(1); });
