'use strict';

const path  = require('path');
const fs    = require('fs');
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 4,
});

const CSV_DIR    = path.join(__dirname, '../../canon/ingestion/series_csvs');
const BATCH_SIZE = 500;

const DRY_RUN     = process.argv.includes('--dry-run');
const RESET       = process.argv.includes('--reset');
const limitArg    = process.argv.find(a => a.startsWith('--limit='));
const LIMIT       = limitArg ? parseInt(limitArg.split('=')[1], 10) : Infinity;
const seriesArg   = process.argv.find(a => a.startsWith('--series='));
const ONLY_SERIES = seriesArg ? seriesArg.split('=')[1] : null;

function centsToDecimal(raw) {
  if (!raw || raw === '' || raw === '0') return null;
  const n = parseInt(raw, 10);
  if (isNaN(n) || n <= 0) return null;
  return (n / 100).toFixed(2);
}

function parseDate(raw) {
  if (!raw || raw.trim() === '') return null;
  const match = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const [, y, m, d] = match;
  if (parseInt(y) < 1900 || parseInt(y) > 2100) return null;
  return `${y}-${m}-${d}`;
}

function parseRow(headers, cols) {
  const get = (name) => {
    const i = headers.indexOf(name);
    return i >= 0 ? (cols[i] || '').trim() : '';
  };

  const id = get('id');
  if (!id || isNaN(parseInt(id, 10))) return null;
  const artifactStr = get('product-name');
  if (!artifactStr) return null;

  return {
    source_product_id:        parseInt(id, 10),
    series_name:              get('console-name') || null,
    artifact_identity_string: artifactStr,
    ungraded_value:           centsToDecimal(get('loose-price')),
    ungraded_buy:             centsToDecimal(get('retail-loose-buy')),
    ungraded_sell:            centsToDecimal(get('retail-loose-sell')),
    grade_4_0_value:          centsToDecimal(get('cib-price')),
    grade_4_0_buy:            centsToDecimal(get('retail-cib-buy')),
    grade_4_0_sell:           centsToDecimal(get('retail-cib-sell')),
    grade_6_0_value:          centsToDecimal(get('new-price')),
    grade_6_0_buy:            centsToDecimal(get('retail-new-buy')),
    grade_6_0_sell:           centsToDecimal(get('retail-new-sell')),
    grade_8_0_value:          centsToDecimal(get('box-only-price')),
    grade_9_2_value:          centsToDecimal(get('manual-only-price')),
    grade_9_4_value:          centsToDecimal(get('condition-17-price')),
    grade_9_6_value:          centsToDecimal(get('condition-18-price')),
    grade_9_8_value:          centsToDecimal(get('graded-price')),
    grade_10_0_value:         centsToDecimal(get('bgs-10-price')),
    liquidity_rate:           parseInt(get('sales-volume'), 10) || null,
    publication_date:         parseDate(get('release-date')),
    upc:                      get('upc') || null,
  };
}

function deduplicateBatch(batch) {
  const seen = new Map();
  for (const row of batch) seen.set(String(row.source_product_id), row);
  return Array.from(seen.values());
}

async function upsertBatch(batch) {
  if (batch.length === 0) return 0;

  const cols = [
    'source_product_id', 'series_name', 'artifact_identity_string',
    'ungraded_value', 'ungraded_buy', 'ungraded_sell',
    'grade_4_0_value', 'grade_4_0_buy', 'grade_4_0_sell',
    'grade_6_0_value', 'grade_6_0_buy', 'grade_6_0_sell',
    'grade_8_0_value',
    'grade_9_2_value',
    'grade_9_4_value',
    'grade_9_6_value',
    'grade_9_8_value',
    'grade_10_0_value',
    'liquidity_rate', 'publication_date', 'upc',
  ];

  const setClauses = cols.filter(c => c !== 'source_product_id').map(c => `${c} = EXCLUDED.${c}`).join(', ');
  const values = [];
  const placeholders = batch.map((row, ri) =>
    '(' + cols.map((col, ci) => { values.push(row[col] ?? null); return `$${ri * cols.length + ci + 1}`; }).join(', ') + ')'
  );

  await pool.query(
    `INSERT INTO comic_market_instruments (${cols.join(', ')}) VALUES ${placeholders.join(', ')} ON CONFLICT (source_product_id) DO UPDATE SET ${setClauses}`,
    values
  );
  return batch.length;
}

async function main() {
  console.log('=== CSV Market Ingestor ===');
  console.log(`Mode: ${DRY_RUN ? 'DRY RUN' : 'LIVE WRITE'}`);
  if (LIMIT < Infinity) console.log(`Limit: ${LIMIT} rows`);
  if (ONLY_SERIES) console.log(`Series: ${ONLY_SERIES}`);
  console.log('');

  if (!fs.existsSync(CSV_DIR)) { console.error(`CSV dir not found: ${CSV_DIR}`); process.exit(1); }

  if (RESET && !DRY_RUN) {
    await pool.query('DELETE FROM comic_market_instruments');
    console.log('Table cleared.\n');
  }

  let files = fs.readdirSync(CSV_DIR).filter(f => f.endsWith('.csv')).sort();
  if (ONLY_SERIES) {
    files = files.filter(f => f.includes(ONLY_SERIES));
    if (!files.length) { console.error(`No CSV matching: ${ONLY_SERIES}`); process.exit(1); }
  }

  console.log(`Processing ${files.length} CSV file(s)...\n`);

  const stats = { files: 0, read: 0, written: 0, skipped: 0, errors: 0 };
  let batch = [], total = 0;

  for (const file of files) {
    if (total >= LIMIT) break;
    const lines = fs.readFileSync(path.join(CSV_DIR, file), 'utf8').split('\n');
    if (lines.length < 2) continue;
    const headers = lines[0].split(',');
    stats.files++;

    for (let i = 1; i < lines.length; i++) {
      if (total >= LIMIT) break;
      const line = lines[i].trim();
      if (!line) continue;
      stats.read++;
      const row = parseRow(headers, line.split(','));
      if (!row) { stats.skipped++; continue; }

      batch.push(row);
      total++;

      if (batch.length >= BATCH_SIZE) {
        if (!DRY_RUN) {
          try { stats.written += await upsertBatch(deduplicateBatch(batch)); }
          catch (e) { stats.errors++; if (stats.errors <= 3) console.error(`  Batch error: ${e.message}`); }
        } else { stats.written += batch.length; }
        batch = [];
        process.stdout.write(`\r  ${total.toLocaleString()} rows | written=${stats.written.toLocaleString()} | errors=${stats.errors}`);
      }
    }
  }

  if (batch.length > 0) {
    if (!DRY_RUN) {
      try { stats.written += await upsertBatch(deduplicateBatch(batch)); }
      catch (e) { stats.errors++; console.error(`\n  Final batch error: ${e.message}`); }
    } else { stats.written += batch.length; }
  }

  console.log('\n\n=== COMPLETE ===');
  console.log(`  Files:    ${stats.files.toLocaleString()}`);
  console.log(`  Read:     ${stats.read.toLocaleString()}`);
  console.log(`  Written:  ${stats.written.toLocaleString()}`);
  console.log(`  Skipped:  ${stats.skipped.toLocaleString()}`);
  console.log(`  Errors:   ${stats.errors}`);

  if (!DRY_RUN) {
    const { rows: [{ count }] } = await pool.query('SELECT COUNT(*) FROM comic_market_instruments');
    console.log(`\n  comic_market_instruments: ${parseInt(count).toLocaleString()} rows`);
    const { rows: s } = await pool.query(`
      SELECT source_product_id, artifact_identity_string,
             ungraded_value, grade_9_8_value, grade_10_0_value, liquidity_rate
      FROM comic_market_instruments ORDER BY source_product_id LIMIT 3
    `);
    s.forEach(r => console.log(`    [${r.source_product_id}] "${r.artifact_identity_string}" raw=${r.ungraded_value} 9.8=${r.grade_9_8_value} 10.0=${r.grade_10_0_value} vol=${r.liquidity_rate}`));
  }

  await pool.end();
}

main().catch(e => { console.error('\nFATAL:', e.message); process.exit(1); });
