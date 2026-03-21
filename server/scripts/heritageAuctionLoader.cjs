'use strict';

const fs   = require('fs');
const path = require('path');
const pg   = require('pg');

const FILE_PATH = process.argv[2]
  || '/srv/panel_workspace/heritage_sales/Thunderbit_d11fd3_20260303_151924.json';

const BATCH_SIZE  = 200;
const REPORTS_DIR = path.join(__dirname, '../../reports');

if (!process.env.SUPABASE_POOLER_URL) {
  console.error('SUPABASE_POOLER_URL is not set. Aborting.');
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });

// ── Helpers ────────────────────────────────────────────────────────────────

function extractNumericGrade(gradeStr) {
  if (!gradeStr || typeof gradeStr !== 'string') return null;
  const parts = gradeStr.trim().split(/\s+/);
  const last  = parts[parts.length - 1];
  return /^\d+(\.\d+)?$/.test(last) ? last : null;
}

function parseHeritageDateToISO(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const parts = dateStr.trim().split('/');
  if (parts.length !== 3) return null;
  const [mm, dd, yy] = parts;
  const year = parseInt(yy, 10) < 50 ? 2000 + parseInt(yy, 10) : 1900 + parseInt(yy, 10);
  const iso  = `${year}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}T12:00:00`;
  const d    = new Date(iso);
  return isNaN(d.getTime()) ? null : iso;
}

function parseRow(raw, idx) {
  const priceRaw = raw['Price (USD)'];
  const priceNum = parseFloat(String(priceRaw).replace(/,/g, ''));
  if (!priceRaw || isNaN(priceNum) || priceNum <= 0) {
    throw new Error(`Row ${idx}: invalid or zero price "${priceRaw}"`);
  }
  const sourceUrl = raw['Comic Book URL'];
  if (!sourceUrl) {
    throw new Error(`Row ${idx}: missing source URL`);
  }
  return {
    variant_id:       null,
    grade:            extractNumericGrade(raw['CGC Grade']),
    cert_number:      null,
    price_cents:      Math.round(priceNum * 100),
    sold_at:          parseHeritageDateToISO(raw['Published Date']),
    venue:            'heritage',
    source_url:       sourceUrl,
    image_url:        raw['Front Cover Image'] || null,
    image_width:      null,
    image_height:     null,
    confidence_score: 1,
    scraped_at:       new Date().toISOString(),
  };
}

async function ensureSchemaReady(client) {
  console.log('  Checking and adjusting schema constraints…');
  await client.query(`
    ALTER TABLE pf_sale_records
      ALTER COLUMN sold_at DROP NOT NULL,
      ALTER COLUMN confidence_score DROP NOT NULL;
  `).catch(() => {});
  console.log('  Schema ready.');
}

async function insertBatch(client, rows, batchNum) {
  if (rows.length === 0) return 0;

  const cols = [
    'variant_id','grade','cert_number','price_cents','sold_at',
    'venue','source_url','image_url','image_width','image_height',
    'confidence_score','scraped_at',
  ];

  const values = [];
  const params = [];
  let   paramIdx = 1;

  for (const row of rows) {
    const placeholders = cols.map(() => `$${paramIdx++}`).join(', ');
    values.push(`(${placeholders})`);
    params.push(...cols.map(c => row[c]));
  }

  const sql = `
    INSERT INTO pf_sale_records (${cols.join(', ')})
    VALUES ${values.join(',\n')}
    ON CONFLICT DO NOTHING
  `;

  await client.query(sql, params);
  process.stdout.write(`  Batch ${batchNum}: inserted ${rows.length} rows\n`);
  return rows.length;
}

async function run() {
  console.log('='.repeat(60));
  console.log('Heritage Auction Loader');
  console.log('='.repeat(60));
  console.log(`Source file: ${FILE_PATH}`);
  console.log(`DB: SUPABASE_POOLER_URL`);
  console.log('');

  if (!fs.existsSync(FILE_PATH)) {
    console.error(`ERROR: File not found at ${FILE_PATH}`);
    process.exit(1);
  }

  const raw  = JSON.parse(fs.readFileSync(FILE_PATH, 'utf8'));
  const rows = Array.isArray(raw) ? raw : (raw.data || raw.rows || []);
  console.log(`Loaded ${rows.length} raw rows from JSON.`);

  const valid   = [];
  const invalid = [];

  for (let i = 0; i < rows.length; i++) {
    try {
      valid.push(parseRow(rows[i], i));
    } catch (err) {
      invalid.push({ rowIndex: i, raw: rows[i], reason: err.message });
    }
  }

  console.log(`\nParsed: ${valid.length} valid | ${invalid.length} invalid`);

  const client = await pool.connect();
  let inserted = 0;
  let batchNum = 1;

  try {
    await ensureSchemaReady(client);
    await client.query('BEGIN');

    for (let offset = 0; offset < valid.length; offset += BATCH_SIZE) {
      const batch = valid.slice(offset, offset + BATCH_SIZE);
      inserted += await insertBatch(client, batch, batchNum++);
    }

    await client.query('COMMIT');
    console.log(`\nCommitted. Total rows inserted: ${inserted}`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('\nERROR — transaction rolled back:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }

  if (!fs.existsSync(REPORTS_DIR)) fs.mkdirSync(REPORTS_DIR, { recursive: true });

  const report = {
    runAt:        new Date().toISOString(),
    sourceFile:   FILE_PATH,
    totalRaw:     rows.length,
    validRows:    valid.length,
    invalidRows:  invalid.length,
    inserted,
  };

  fs.writeFileSync(
    path.join(REPORTS_DIR, 'heritage_loader_report.json'),
    JSON.stringify(report, null, 2),
  );

  if (invalid.length > 0) {
    fs.writeFileSync(
      path.join(REPORTS_DIR, 'heritage_loader_errors.json'),
      JSON.stringify(invalid, null, 2),
    );
    console.log(`\nInvalid rows logged to reports/heritage_loader_errors.json`);
  }

  console.log('\nReport written to reports/heritage_loader_report.json');
  console.log('Done.');
}

run().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
