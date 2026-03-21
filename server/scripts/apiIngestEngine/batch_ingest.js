'use strict';

const https = require('https');
const fs    = require('fs');
const path  = require('path');
const { execSync } = require('child_process');

const API_TOKEN = process.env.PRICECHARTING_API_TOKEN;
if (!API_TOKEN) { console.error('FATAL: PRICECHARTING_API_TOKEN is not set'); process.exit(1); }

const LINODE_SSH_KEY  = process.env.LINODE_SSH_KEY;
const LINODE_SSH_USER = process.env.LINODE_SSH_USER;
const LINODE_SSH_HOST = process.env.LINODE_SSH_HOST;

const BATCH_SIZE    = 100;
const SLEEP_MS      = 1100;
const STATE_FILE    = path.join(__dirname, 'batch_state.json');
const PROGRESS_FILE = path.join(__dirname, 'progress.log');
const OUTPUT_DIR    = path.join(__dirname, '../../../canon/ingestion/api_ingest');
const LINODE_OUT    = '/srv/panel_workspace';

function log(msg) {
  const line = msg + '\n';
  process.stdout.write(line);
  fs.appendFileSync(PROGRESS_FILE, line);
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function httpsGet(url) {
  return new Promise((resolve, reject) => {
    https.get(url, res => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { reject(new Error(`JSON parse fail: ${e.message}`)); }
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

function readSeriesFromLinode() {
  log('Reading series_paths.txt from Linode...');
  const ssh = `sshpass -p "${LINODE_SSH_KEY}" ssh -o PreferredAuthentications=password -o StrictHostKeyChecking=no ${LINODE_SSH_USER}@${LINODE_SSH_HOST}`;
  const raw = execSync(`${ssh} "cat /srv/panel_workspace/full_catalog/series_paths.txt"`, {
    maxBuffer: 10 * 1024 * 1024,
  }).toString();
  const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
  log(`  Loaded ${lines.length} series paths from Linode`);
  return lines;
}

function normalizeName(s) {
  return s.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
}

function deriveQuery(seriesPath) {
  return seriesPath.replace('/console/', '').replace('comic-books-', '').replace(/-/g, ' ').trim();
}

function deriveConsoleName(seriesPath) {
  return normalizeName(seriesPath.replace('/console/comic-books-', '').replace(/-/g, ' '));
}

async function fetchSeriesProducts(query, consoleName, seenIds) {
  const rows = [];
  let offset = 0;

  while (true) {
    const url = `https://www.pricecharting.com/api/products?t=${API_TOKEN}&q=${encodeURIComponent(query)}&offset=${offset}`;
    await sleep(SLEEP_MS);

    let result;
    try { result = await httpsGet(url); }
    catch (e) { log(`  fetch error at offset ${offset}: ${e.message}`); break; }

    const products = result.products || [];
    let addedFromPage = 0;

    for (const p of products) {
      if (p.genre !== 'Comic Book' || !p.id) continue;
      const cn = normalizeName(p['console-name'] || '');
      if (!cn.includes(consoleName)) continue;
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

function writeToLinode(batchNumber, data) {
  const localPath = path.join(OUTPUT_DIR, `raw_batch_${batchNumber}.json`);
  fs.writeFileSync(localPath, JSON.stringify(data, null, 2));
  log(`  Written locally: ${localPath} (${data.length} rows)`);

  if (LINODE_SSH_KEY && LINODE_SSH_USER && LINODE_SSH_HOST) {
    try {
      const remotePath = `${LINODE_OUT}/raw_batch_${batchNumber}.json`;
      execSync(
        `sshpass -p "${LINODE_SSH_KEY}" scp -o PreferredAuthentications=password -o StrictHostKeyChecking=no ${localPath} ${LINODE_SSH_USER}@${LINODE_SSH_HOST}:${remotePath}`,
        { stdio: 'inherit' }
      );
      log(`  Copied to Linode: ${remotePath}`);
    } catch (e) {
      log(`  Linode SCP failed (local copy kept): ${e.message}`);
    }
  }
}

async function run() {
  fs.writeFileSync(PROGRESS_FILE, '');

  const state = loadState();
  const startIndex  = state.lastProcessedIndex;
  const batchNumber = Math.floor(startIndex / BATCH_SIZE) + 1;

  log(`\nPanel Profits — Raw Ingest Engine`);
  log(`Batch ${batchNumber} | Series ${startIndex + 1}–${startIndex + BATCH_SIZE}`);
  log(`Started: ${new Date().toISOString()}\n`);

  const seriesList = readSeriesFromLinode();

  if (startIndex >= seriesList.length) {
    log('All series have been processed.');
    return;
  }

  const batch   = seriesList.slice(startIndex, startIndex + BATCH_SIZE);
  const allRows = [];
  const seenIds = new Set();

  for (let si = 0; si < batch.length; si++) {
    const seriesPath  = batch[si];
    const query       = deriveQuery(seriesPath);
    const consoleName = deriveConsoleName(seriesPath);
    const label       = `[${String(si + 1).padStart(3)}/${batch.length}]`;

    log(`${label} ${seriesPath}`);
    log(`         q="${query}" | fetching all rows...`);

    const rows = await fetchSeriesProducts(query, consoleName, seenIds);
    allRows.push(...rows);

    log(`         ${rows.length} rows | batch total: ${allRows.length} | seen: ${seenIds.size} | ${new Date().toISOString()}\n`);
  }

  writeToLinode(batchNumber, allRows);

  log('\n═══════════════════════════════════════════');
  log(`BATCH ${batchNumber} COMPLETE`);
  log('═══════════════════════════════════════════');
  log(`Series processed: ${batch.length}`);
  log(`Total rows:       ${allRows.length}`);
  log(`Unique IDs seen:  ${seenIds.size}`);
  log('═══════════════════════════════════════════');

  state.lastProcessedIndex = startIndex + batch.length;
  saveState(state);

  log(`\nbatch_state.json updated: lastProcessedIndex = ${state.lastProcessedIndex}`);
  log(`Next batch run will start at series index ${state.lastProcessedIndex}`);
  log(`Finished: ${new Date().toISOString()}`);
}

run().catch(err => { console.error('FATAL:', err); process.exit(1); });
