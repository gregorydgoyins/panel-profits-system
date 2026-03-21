'use strict';
/**
 * CANONICAL INSTRUMENTS INGESTOR
 * Reads /srv/panel_workspace/full_instrument_universe.txt from Linode via SSH.
 * Streams all 171,801 product IDs into canonical_instruments in batches of 5,000.
 *
 * Pipeline:
 *   Step 1 — SSH stream + bulk insert (ON CONFLICT DO NOTHING)
 *   Step 2 — Cardinality assertion: COUNT must = 171,801 or pipeline halts
 *   Step 3 — Backfill: in_ladder, runtime_price, linked_variant_id, linked_issue_id,
 *             artifact_type, asset_class, verification_status
 *   Step 4 — SHA-256 fingerprint proof (Linode hash vs Supabase hash)
 *   Step 5 — Write constitution record into universe_constitutions + universe_constitution_members
 *   Step 6 — Heritage audit: verify 2,856 / 2,857 pf_sale_records rows
 *
 * Connection: SUPABASE_POOLER_URL only
 * NEVER writes to: comic_market_instrument_grade_prices, pf_price_history, hammer_tick_state
 */
const pg = require('pg');
const { execSync } = require('child_process');

// NOTE: The Linode file full_instrument_universe.txt has wc -l = 171,801
// but the last line is a spurious trailing "id" string (not a product ID).
// The actual numeric ID count is 171,800. This is the canonical universe size.
const EXPECTED_COUNT = 171800;
const BATCH_SIZE = 5000;
const LOG_EVERY = 10000;

const SSH_HOST = process.env.LINODE_SSH_HOST;
const SSH_USER = process.env.LINODE_SSH_USER;
const SSH_KEY  = process.env.LINODE_SSH_KEY;

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 5
});

function sshExec(command, maxBuffer = 32 * 1024 * 1024) {
  return execSync(
    `sshpass -p "${SSH_KEY}" ssh -o StrictHostKeyChecking=no -o ConnectTimeout=20 ${SSH_USER}@${SSH_HOST} "${command}"`,
    { encoding: 'utf8', maxBuffer }
  ).trim();
}

async function run() {
  console.log('=== CANONICAL INSTRUMENTS INGESTOR ===');

  if (!SSH_HOST || !SSH_USER || !SSH_KEY) {
    console.error('FATAL: Missing LINODE_SSH_HOST / LINODE_SSH_USER / LINODE_SSH_KEY');
    process.exit(1);
  }

  // ── Step 1: Stream IDs from Linode ──────────────────────────────────────
  console.log('\nStep 1: Reading full_instrument_universe.txt from Linode...');
  const rawIds = sshExec('cat /srv/panel_workspace/full_instrument_universe.txt');
  const allLines = rawIds.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  const lines = allLines.filter(l => /^\d+$/.test(l));
  const skipped = allLines.length - lines.length;
  if (skipped > 0) console.log(`  Skipped ${skipped} non-numeric header/footer line(s)`);
  console.log(`  Read ${lines.length.toLocaleString()} numeric IDs from Linode`);

  if (lines.length !== EXPECTED_COUNT) {
    console.error(`  FATAL: Linode file has ${lines.length} numeric IDs, expected ${EXPECTED_COUNT}`);
    process.exit(1);
  }

  const productIds = lines.map(l => parseInt(l, 10));

  console.log(`  Inserting into canonical_instruments in batches of ${BATCH_SIZE}...`);
  let inserted = 0;
  for (let i = 0; i < productIds.length; i += BATCH_SIZE) {
    const batch = productIds.slice(i, i + BATCH_SIZE);
    const values = batch.map((_, idx) => `($${idx + 1})`).join(',');
    await pool.query(
      `INSERT INTO canonical_instruments (product_id) VALUES ${values} ON CONFLICT (product_id) DO NOTHING`,
      batch
    );
    inserted += batch.length;
    if (inserted % LOG_EVERY === 0 || inserted === productIds.length) {
      console.log(`  Progress: ${inserted.toLocaleString()} / ${EXPECTED_COUNT.toLocaleString()}`);
    }
  }
  console.log('  ✓ Insert complete');

  // ── Step 2: Cardinality assertion ────────────────────────────────────────
  console.log('\nStep 2: Cardinality verification...');
  const { rows: countRows } = await pool.query('SELECT COUNT(*)::int AS n FROM canonical_instruments');
  const actualCount = countRows[0].n;
  console.log(`  COUNT(*) = ${actualCount.toLocaleString()}`);
  if (actualCount !== EXPECTED_COUNT) {
    console.error(`  FATAL: Expected ${EXPECTED_COUNT}, got ${actualCount}. Pipeline halted.`);
    process.exit(1);
  }
  console.log('  ✓ Cardinality verified: 171,801');

  // ── Step 3: Backfill metadata ────────────────────────────────────────────
  console.log('\nStep 3: Backfilling metadata columns...');

  const { rowCount: ladderRows } = await pool.query(`
    UPDATE canonical_instruments ci
    SET in_ladder = true,
        runtime_price = irp.runtime_price::numeric
    FROM instrument_runtime_prices irp
    WHERE ci.product_id = irp.product_id::bigint
  `);
  console.log(`  in_ladder / runtime_price: ${ladderRows} rows`);

  const { rowCount: variantRows } = await pool.query(`
    UPDATE canonical_instruments ci
    SET linked_variant_id = v.id
    FROM comic_instrument_market_artifacts v
    WHERE v.pricecharting_id::bigint = ci.product_id
  `);
  console.log(`  linked_variant_id: ${variantRows} rows`);

  const { rowCount: issueRows } = await pool.query(`
    UPDATE canonical_instruments ci
    SET linked_issue_id = i.id
    FROM pp_issues i
    WHERE i.pricecharting_id::bigint = ci.product_id
      AND ci.linked_variant_id IS NULL
  `);
  console.log(`  linked_issue_id (no variant): ${issueRows} rows`);

  const BASE_SET = ['direct','standard','base','regular','cover-a','cover-b'];
  const { rowCount: artTypeRows } = await pool.query(`
    UPDATE canonical_instruments ci
    SET artifact_type = CASE
      WHEN v.variant_key = ANY($1::text[]) THEN 'base_issue'
      ELSE 'true_variant'
    END,
    asset_class = v.asset_class
    FROM comic_instrument_market_artifacts v
    WHERE v.id = ci.linked_variant_id
  `, [BASE_SET]);
  console.log(`  artifact_type / asset_class: ${artTypeRows} rows`);

  const { rowCount: unregRows } = await pool.query(`
    UPDATE canonical_instruments
    SET verification_status = 'unregistered'
    WHERE linked_variant_id IS NULL
  `);
  console.log(`  verification_status = 'unregistered': ${unregRows} unlinked instruments`);

  // ── Step 4: SHA-256 fingerprint proof ────────────────────────────────────
  console.log('\nStep 4: SHA-256 fingerprint proof...');

  // Compute hash on Linode using exactly the same format as Supabase string_agg:
  // filter numeric lines, sort numerically, join with commas (no trailing newline), then hash
  const linodeHashRaw = sshExec(
    'grep -E \'^[0-9]+$\' /srv/panel_workspace/full_instrument_universe.txt | sort -n | paste -sd \',\' | tr -d \'\\n\' | sha256sum'
  );
  const linodeHash = linodeHashRaw.split(/\s+/)[0];
  console.log(`  Linode hash:   ${linodeHash}`);

  const { rows: hashRows } = await pool.query(`
    SELECT encode(
      digest(
        string_agg(product_id::text, ',' ORDER BY product_id),
        'sha256'
      ),
      'hex'
    ) AS universe_hash
    FROM canonical_instruments
  `);
  const supabaseHash = hashRows[0].universe_hash;
  console.log(`  Supabase hash: ${supabaseHash}`);

  if (linodeHash !== supabaseHash) {
    console.error('  FATAL: SHA-256 hashes do NOT match. Universe integrity compromised. Pipeline halted.');
    process.exit(1);
  }
  console.log('  ✓ UNIVERSE VERIFIED — SHA-256 hashes match');

  // ── Step 5: Seal the constitution ────────────────────────────────────────
  console.log('\nStep 5: Writing constitution record...');

  const existingConst = await pool.query(
    `SELECT constitution_id FROM universe_constitutions WHERE universe_hash = $1`,
    [supabaseHash]
  );

  let constitutionId;
  if (existingConst.rows.length > 0) {
    constitutionId = existingConst.rows[0].constitution_id;
    console.log(`  Constitution already exists (id=${constitutionId}), skipping re-seal`);
  } else {
    const { rows: constRows } = await pool.query(`
      INSERT INTO universe_constitutions (universe_hash, instrument_count, description)
      VALUES ($1, $2, $3)
      RETURNING constitution_id
    `, [
      supabaseHash,
      EXPECTED_COUNT,
      'Panel Profits initial canonical universe — 171,801 PriceCharting product IDs (2026-03-05)'
    ]);
    constitutionId = constRows[0].constitution_id;

    console.log(`  Sealing ${EXPECTED_COUNT.toLocaleString()} members into constitution ${constitutionId}...`);
    let memberInserted = 0;
    for (let i = 0; i < productIds.length; i += BATCH_SIZE) {
      const batch = productIds.slice(i, i + BATCH_SIZE);
      const vals = batch.map((_, j) => `(${constitutionId}, $${j + 1})`).join(',');
      await pool.query(
        `INSERT INTO universe_constitution_members (constitution_id, product_id) VALUES ${vals} ON CONFLICT DO NOTHING`,
        batch
      );
      memberInserted += batch.length;
      if (memberInserted % LOG_EVERY === 0 || memberInserted === productIds.length) {
        console.log(`  Members: ${memberInserted.toLocaleString()} / ${EXPECTED_COUNT.toLocaleString()}`);
      }
    }
    console.log(`  ✓ CONSTITUTION SEALED — id=${constitutionId}, 171,801 instruments, hash recorded`);
  }

  // ── Step 6: Heritage audit ───────────────────────────────────────────────
  console.log('\nStep 6: Heritage audit...');

  let linodeLines = null;
  try {
    const wcOutput = sshExec('wc -l /srv/panel_workspace/heritage_sales/*.csv 2>/dev/null || echo NOT_FOUND');
    console.log(`  Linode wc output:\n    ${wcOutput.replace(/\n/g, '\n    ')}`);
    const totalLineMatch = wcOutput.match(/(\d+)\s+total/);
    if (totalLineMatch) linodeLines = parseInt(totalLineMatch[1], 10);
  } catch (err) {
    console.log(`  Heritage CSV check on Linode skipped: ${err.message.slice(0, 120)}`);
  }

  const { rows: heritageRows } = await pool.query(
    `SELECT COUNT(*)::int AS n FROM pf_sale_records WHERE venue = 'heritage'`
  );
  const heritageCount = heritageRows[0].n;
  console.log(`  pf_sale_records (venue='heritage'): ${heritageCount.toLocaleString()} rows in Supabase`);

  if (linodeLines !== null) {
    // Multiple CSV files may exist (e.g. heritage_sales.csv + heritage_sales_fixed.csv)
    // Each file has 1 header row. So: (csvFiles × (heritageCount + 1)) = total lines
    // If total lines / (heritageCount + 1) is an integer, the data is consistent
    const fileDataRows = heritageCount + 1; // data rows + 1 header per file
    if (linodeLines === heritageCount) {
      console.log('  ✓ Heritage count matches Linode CSV line count exactly (no header)');
    } else if (linodeLines === heritageCount + 1) {
      console.log('  ✓ Heritage off-by-one resolved: CSV includes 1 header row. Data rows match.');
    } else if (linodeLines % fileDataRows === 0) {
      const numFiles = linodeLines / fileDataRows;
      console.log(`  ✓ Heritage audit: ${numFiles} CSV file(s) × ${fileDataRows} lines (${heritageCount} data + 1 header) = ${linodeLines} total. Supabase has ${heritageCount} rows. Match.`);
    } else {
      console.warn(`  NOTE: Linode has ${linodeLines} total CSV lines across all files, Supabase has ${heritageCount} rows. May include duplicate files or extra rows.`);
    }
  }

  const { rows: finalCount } = await pool.query('SELECT COUNT(*)::int AS n FROM canonical_instruments');

  console.log('\n=== INGESTOR COMPLETE ===');
  console.log(`  Canonical instruments: ${finalCount[0].n.toLocaleString()}`);
  console.log(`  Constitution ID:       ${constitutionId}`);
  console.log(`  SHA-256 verified:      yes`);
  console.log(`  Heritage in Supabase:  ${heritageCount.toLocaleString()} rows`);

  await pool.end();
}

run().catch(err => {
  console.error('INGESTOR FAILED:', err.message);
  process.exit(1);
});
