'use strict';

const fs   = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { Client }   = require('pg');
const { translateProduct } = require('./canonical_translation.js');

const LINODE_SSH_KEY  = process.env.LINODE_SSH_KEY;
const LINODE_SSH_USER = process.env.LINODE_SSH_USER;
const LINODE_SSH_HOST = process.env.LINODE_SSH_HOST;
const DB_URL          = process.env.SUPABASE_POOLER_URL;

const LOCAL_OUTPUT_DIR = path.join(__dirname, '../../../canon/ingestion/api_ingest');

const args        = process.argv.slice(2);
const dryRun      = args.includes('--dry-run');
const batchFlag   = args.find(a => a.startsWith('--batch'));
let batchNumber   = 1;
if (batchFlag) {
  const val = batchFlag.includes('=') ? batchFlag.split('=')[1] : args[args.indexOf(batchFlag) + 1];
  batchNumber = parseInt(val, 10) || 1;
}

const STATE_FILE = path.join(__dirname, `load_state_batch_${batchNumber}.json`);
const DB_CHUNK   = 200;

if (!DB_URL) { console.error('FATAL: SUPABASE_POOLER_URL is not set'); process.exit(1); }

function loadCheckpoint() {
  if (fs.existsSync(STATE_FILE)) return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  return { lastLoadedIndex: 0 };
}

function saveCheckpoint(state) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

function readRawBatch(batchNum) {
  const localPath = path.join(LOCAL_OUTPUT_DIR, `raw_batch_${batchNum}.json`);
  if (fs.existsSync(localPath)) {
    console.log(`Reading from local: ${localPath}`);
    return JSON.parse(fs.readFileSync(localPath, 'utf8'));
  }

  if (LINODE_SSH_KEY && LINODE_SSH_USER && LINODE_SSH_HOST) {
    console.log(`Reading from Linode: /srv/panel_workspace/raw_batch_${batchNum}.json`);
    const ssh = `sshpass -p "${LINODE_SSH_KEY}" ssh -o PreferredAuthentications=password -o StrictHostKeyChecking=no ${LINODE_SSH_USER}@${LINODE_SSH_HOST}`;
    const raw = execSync(`${ssh} "cat /srv/panel_workspace/raw_batch_${batchNum}.json"`, {
      maxBuffer: 100 * 1024 * 1024,
    }).toString();
    return JSON.parse(raw);
  }

  throw new Error(`raw_batch_${batchNum}.json not found locally or on Linode`);
}

function buildLadderJson(norm, sales, retail) {
  const ladder = [];
  const BUCKETS = [
    { key: 'ungraded',     grade: '0.0', buyField: 'looseBuy', sellField: 'looseSell' },
    { key: 'cgc_90_equiv', grade: '9.0', buyField: null, sellField: null },
    { key: 'cgc_94_equiv', grade: '9.4', buyField: null, sellField: null },
    { key: 'cgc_98_equiv', grade: '9.8', buyField: null, sellField: null },
  ];
  for (const { key, grade, buyField, sellField } of BUCKETS) {
    const avg = norm[key];
    if (!avg || avg <= 0) continue;
    const buy  = (buyField && retail[buyField] > 0) ? retail[buyField] : Math.round(avg * 0.92 * 100) / 100;
    const sell = (sellField && retail[sellField] > 0) ? retail[sellField] : Math.round(avg * 1.08 * 100) / 100;
    ladder.push({ grade, avg, buy, sell, salesPerYear: sales });
  }
  return ladder;
}

function rawToRow(raw) {
  const instrument = translateProduct(raw);

  const norm   = instrument.ladder.normalized;
  const retail = instrument.retail || {};
  const sales  = instrument.market ? instrument.market.salesVolume : 0;

  const sovereign = instrument.sovereign;
  if (!sovereign || sovereign.price <= 0) return null;

  const avgPrice  = Math.round(sovereign.price * 100) / 100;
  const buyPrice  = Math.round(avgPrice * 0.92 * 100) / 100;
  const sellPrice = Math.round(avgPrice * 1.08 * 100) / 100;

  const ladderJson = buildLadderJson(norm, sales, retail);
  const rawJson = {
    era:       instrument.identity.era ? instrument.identity.era.name : null,
    sovereign,
    anchor:    instrument.anchor || null,
    regime:    'Raw Ingest v2',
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

async function run() {
  console.log(`\nPanel Profits — DB Loader (raw mode)`);
  console.log(`Batch: ${batchNumber}${dryRun ? ' [DRY RUN]' : ''}`);

  const rawProducts = readRawBatch(batchNumber);
  console.log(`Raw products in batch: ${rawProducts.length}`);

  const checkpoint = loadCheckpoint();
  const startIdx   = checkpoint.lastLoadedIndex;
  const remaining  = rawProducts.slice(startIdx);

  if (remaining.length === 0) {
    console.log('All products in this batch already loaded.');
    return;
  }

  console.log(`Starting from index ${startIdx} — ${remaining.length} remaining\n`);

  const client = new Client({ connectionString: DB_URL });
  if (!dryRun) await client.connect();

  let attempted = 0;
  let inserted  = 0;
  let skipped   = 0;
  let noPrice   = 0;
  let errors    = 0;

  for (let i = 0; i < remaining.length; i += DB_CHUNK) {
    const chunk = remaining.slice(i, i + DB_CHUNK);
    const rows  = [];

    for (const raw of chunk) {
      if (!raw.id) { errors++; continue; }
      try {
        const row = rawToRow(raw);
        if (!row) { noPrice++; continue; }
        rows.push(row);
        attempted++;
      } catch (e) {
        console.warn(`  Translate error for ${raw.id}: ${e.message}`);
        errors++;
      }
    }

    if (dryRun) {
      console.log(`[DRY RUN] Would insert ${rows.length} rows (sample 2):`);
      for (const r of rows.slice(0, 2)) {
        console.log(JSON.stringify({ ...r, ladder_json: JSON.parse(r.ladder_json), raw_json: JSON.parse(r.raw_json) }, null, 2));
      }
      inserted += rows.length;
      continue;
    }

    if (rows.length === 0) { saveCheckpoint({ lastLoadedIndex: startIdx + i + chunk.length }); continue; }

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

    try {
      const res = await client.query(sql, values);
      inserted += res.rowCount || 0;
      skipped  += rows.length - (res.rowCount || 0);
      process.stdout.write(`  [${startIdx + i + chunk.length}/${rawProducts.length}] +${inserted} total inserted\r`);
    } catch (e) {
      console.error(`\n  INSERT error: ${e.message}`);
      errors += rows.length;
    }

    saveCheckpoint({ lastLoadedIndex: startIdx + i + chunk.length });
  }

  if (!dryRun) {
    await client.end();
    saveCheckpoint({ lastLoadedIndex: rawProducts.length });
  }

  console.log('\n');
  console.log('═══════════════════════════════════════════');
  console.log(`LOAD BATCH ${batchNumber} SUMMARY${dryRun ? ' [DRY RUN]' : ''}`);
  console.log('═══════════════════════════════════════════');
  console.log(`Raw products:  ${rawProducts.length}`);
  console.log(`Attempted:     ${attempted}`);
  console.log(`Inserted/Upd:  ${inserted}`);
  console.log(`No price:      ${noPrice}  (zero sovereign — skipped)`);
  console.log(`Errors:        ${errors}`);
  console.log('═══════════════════════════════════════════');
}

run().catch(err => { console.error('FATAL:', err); process.exit(1); });
