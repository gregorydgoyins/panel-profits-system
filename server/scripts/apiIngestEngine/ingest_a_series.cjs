'use strict';

const https = require('https');
const fs    = require('fs');
const path  = require('path');
const { execSync } = require('child_process');
const { Client }   = require('pg');
const { translateProduct } = require('./canonical_translation.js');
const { scoreInstrument }  = require('./liquidity_engine.js');

const API_TOKEN      = process.env.PRICECHARTING_API_TOKEN;
const LINODE_SSH_KEY  = process.env.LINODE_SSH_KEY;
const LINODE_SSH_USER = process.env.LINODE_SSH_USER;
const LINODE_SSH_HOST = process.env.LINODE_SSH_HOST;
const DB_URL          = process.env.SUPABASE_POOLER_URL;

if (!API_TOKEN) { console.error('FATAL: PRICECHARTING_API_TOKEN not set'); process.exit(1); }
if (!DB_URL)    { console.error('FATAL: SUPABASE_POOLER_URL not set'); process.exit(1); }

const SLEEP_MS    = 1100;
const CHUNK_SIZE  = 200;
const STATE_FILE  = path.join(__dirname, 'ingest_a_series_state.json');
const LOG_FILE    = path.join(__dirname, 'ingest_a_series.log');

const CSV_COVERED = new Set([
  'amazing-spider-man',
  'action-comics',
  'adventure-comics',
  'adventures-of-superman',
  'alpha-flight',
]);

function log(msg) {
  const line = `${msg}\n`;
  process.stdout.write(line);
  fs.appendFileSync(LOG_FILE, line);
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function httpsGet(url) {
  return new Promise((resolve, reject) => {
    https.get(url, res => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { reject(new Error(`JSON parse fail: ${e.message} — snippet: ${data.slice(0,200)}`)); }
      });
    }).on('error', reject);
  });
}

function loadState() {
  if (fs.existsSync(STATE_FILE)) return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  return { lastProcessedIndex: 0 };
}

function saveState(state) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

function normalizeName(s) {
  return s.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
}

function deriveQuery(seriesPath) {
  return seriesPath
    .replace('/console/comic-books-', '')
    .replace(/-/g, ' ')
    .trim();
}

function deriveConsoleName(seriesPath) {
  return normalizeName(
    seriesPath.replace('/console/comic-books-', '').replace(/-/g, ' ')
  );
}

function extractSlug(seriesPath) {
  return seriesPath.replace('/console/comic-books-', '');
}

function readASeriesFromLinode() {
  log('Reading series_paths.txt from Linode...');
  const ssh = `sshpass -p "${LINODE_SSH_KEY}" ssh -o PreferredAuthentications=password -o StrictHostKeyChecking=no ${LINODE_SSH_USER}@${LINODE_SSH_HOST}`;
  const raw = execSync(`${ssh} "cat /srv/panel_workspace/full_catalog/series_paths.txt"`, {
    maxBuffer: 10 * 1024 * 1024,
  }).toString();
  const all = raw.split('\n').map(l => l.trim()).filter(Boolean);
  const aSeries = all.filter(l => l.match(/\/console\/comic-books-a/));
  const filtered = aSeries.filter(l => {
    const slug = extractSlug(l);
    return !CSV_COVERED.has(slug);
  });
  log(`  Total series in catalog: ${all.length}`);
  log(`  A-series found: ${aSeries.length}`);
  log(`  CSV-covered (skipped): ${CSV_COVERED.size}`);
  log(`  A-series to fetch via API: ${filtered.length}\n`);
  return filtered;
}

async function fetchSeries(query, consoleName, seenIds) {
  const rows = [];
  let offset = 0;

  while (true) {
    const url = `https://www.pricecharting.com/api/products?t=${API_TOKEN}&q=${encodeURIComponent(query)}&offset=${offset}`;
    await sleep(SLEEP_MS);

    let result;
    try { result = await httpsGet(url); }
    catch (e) { log(`    fetch error at offset ${offset}: ${e.message}`); break; }

    const products = result.products || [];
    let addedFromPage = 0;

    for (const p of products) {
      if (p.genre !== 'Comic Book' || !p.id) continue;
      const series_name = normalizeName(p['console-name'] || '');
      if (!series_name.includes(consoleName)) continue;
      if (seenIds.has(p.id)) continue;
      seenIds.add(p.id);
      rows.push(p);
      addedFromPage++;
    }

    if (products.length < 100) break;
    if (addedFromPage === 0) break;
    offset += 100;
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

function productToDbRecord(raw) {
  const instrument = translateProduct(raw);
  scoreInstrument(instrument);

  const sovereign = instrument.sovereign;
  if (!sovereign || sovereign.price <= 0) return null;

  const norm      = instrument.ladder.normalized;
  const retail    = instrument.retail || {};
  const sales     = instrument.market ? instrument.market.salesVolume : 0;
  const avgPrice  = Math.round(sovereign.price * 100) / 100;
  const buyPrice  = Math.round(avgPrice * 0.92 * 100) / 100;
  const sellPrice = Math.round(avgPrice * 1.08 * 100) / 100;

  const ladderJson = buildLadderJson(norm, sales, retail);
  const rawJson = {
    era:       instrument.identity.era ? instrument.identity.era.name : null,
    sovereign,
    anchor:    instrument.anchor || null,
    regime:    'A-Series API Ingest v1',
  };

  return {
    product_id:      String(instrument.instrumentId),
    title:           instrument.identity.productName,
    avg_price:       avgPrice,
    buy_price:       buyPrice,
    sell_price:      sellPrice,
    liquidity_score: instrument.market ? Math.round(instrument.market.liquidityBase * 1000000) / 1000000 : 0,
    annual_turnover: sales,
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
  fs.writeFileSync(LOG_FILE, '');
  log('\nPanel Profits — A-Series API Ingest');
  log('═══════════════════════════════════════════');

  const seriesList = readASeriesFromLinode();
  const state      = loadState();
  const startIdx   = state.lastProcessedIndex;

  if (startIdx >= seriesList.length) {
    log('All A-series already processed. Delete ingest_a_series_state.json to restart.');
    return;
  }

  log(`Resuming from index ${startIdx} (${seriesList.length - startIdx} series remaining)\n`);

  const client = new Client({ connectionString: DB_URL });
  await client.connect();

  const seenIds = new Set();
  let grandInserted = 0;
  let grandSkipped  = 0;
  let grandNoPrice  = 0;
  let grandFetched  = 0;
  let seriesIdx     = startIdx;

  for (; seriesIdx < seriesList.length; seriesIdx++) {
    const seriesPath  = seriesList[seriesIdx];
    const slug        = extractSlug(seriesPath);
    const query       = deriveQuery(seriesPath);
    const consoleName = deriveConsoleName(seriesPath);
    const label       = `[${String(seriesIdx + 1).padStart(3)}/${seriesList.length}]`;

    log(`${label} ${slug}`);

    const products = await fetchSeries(query, consoleName, seenIds);

    const dbRows = [];
    let noPrice  = 0;

    for (const p of products) {
      const rec = productToDbRecord(p);
      if (!rec) { noPrice++; continue; }
      dbRows.push(rec);
    }

    let inserted = 0;
    let skipped  = 0;
    for (let i = 0; i < dbRows.length; i += CHUNK_SIZE) {
      const res = await insertChunk(client, dbRows.slice(i, i + CHUNK_SIZE));
      inserted += res.inserted;
      skipped  += res.skipped;
    }

    grandFetched  += products.length;
    grandInserted += inserted;
    grandSkipped  += skipped;
    grandNoPrice  += noPrice;

    const truncFlag = products.length >= 200 ? ' ⚠ POSSIBLY TRUNCATED' : '';
    log(`       fetched=${products.length} | inserted=${inserted} | skipped=${skipped} | no-price=${noPrice}${truncFlag}`);

    saveState({ lastProcessedIndex: seriesIdx + 1 });
  }

  await client.end();

  log('\n═══════════════════════════════════════════');
  log('A-SERIES API INGEST SUMMARY');
  log('═══════════════════════════════════════════');
  log(`Series processed:  ${seriesList.length - startIdx}`);
  log(`Total API rows:    ${grandFetched}`);
  log(`Inserted:          ${grandInserted}`);
  log(`Skipped (dup):     ${grandSkipped}`);
  log(`No price (skip):   ${grandNoPrice}`);
  log('═══════════════════════════════════════════');
}

run().catch(err => { console.error('FATAL:', err); process.exit(1); });
