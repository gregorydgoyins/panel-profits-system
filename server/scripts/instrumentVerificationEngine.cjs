'use strict';
/**
 * INSTRUMENT VERIFICATION ENGINE
 * Scans every pf_variant for identity, cover, and pricing class integrity.
 * Writes verification_status, verification_errors, verification_run_at to comic_instrument_market_artifacts.
 * Produces: reports/instrument_verification_report_YYYYMMDD.json
 *
 * State machine: unverified → verified | warning | invalid
 * Render gate: only 'invalid' blocks ticker display.
 *
 * NEVER writes to: comic_market_instrument_grade_prices, pf_price_history, hammer_tick_state
 * Connection: SUPABASE_POOLER_URL only
 */
const pg = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 5
});

const BATCH_SIZE = 500;
const SOV_FLOOR_CENTS = 4500;   // $45 — grading economics floor
const SS_FLOOR_CENTS  = 7000;   // $70 — signature series floor
const SIG_PATTERN     = /ss|signature/i;
const ISSUE_NUM_REGEX = /#(\d+)/;          // numeric only — skips 5AU etc.
const YEAR_REGEX      = /\((\d{4})\)$/;
const COVER_WEAK_SOURCES = new Set(['wikipedia', 'unknown']);
// BASE_SET: only standard/base/regular editions carry canonical year identity
// direct editions are base issues — same as standard, never label as variant
// CPR, OTC variants have their own provenance year by design — never year-check them
const BASE_SET = new Set(['standard', 'base', 'regular', 'cover-a', 'cover-b']);

// ── Error codes ─────────────────────────────────────────────────────────────
const E = {
  ISSUE_MISMATCH:      'ISSUE_MISMATCH',
  YEAR_MISMATCH:       'YEAR_MISMATCH',
  COVER_MISSING:       'COVER_MISSING',
  COVER_WEAK:          'COVER_WEAK',
  PRICE_INCOMPLETE:    'PRICE_INCOMPLETE',
  PRICE_CLASS_ERROR:   'PRICE_CLASS_ERROR',
  CPR_PRICE_VIOLATION: 'CPR_PRICE_VIOLATION',
};

function checkInstrument(row) {
  const errors = [];

  // ── 1. ISSUE_MISMATCH ─────────────────────────────────────────────────────
  if (row.product_name) {
    const m = row.product_name.match(ISSUE_NUM_REGEX);
    if (m) {
      const parsed = m[1];
      const stored = String(row.issue_number || '');
      // Only flag if both are purely numeric (skip alphanumeric issues like 5AU)
      if (/^\d+$/.test(stored) && parsed !== stored) {
        errors.push({ code: E.ISSUE_MISMATCH, parsed, stored });
      }
    }
  }

  // ── 2. YEAR_MISMATCH — BASE_SET only ─────────────────────────────────────
  // CPR/OTC variants have their own provenance year by design; skip them.
  if (row.product_name && row.year && BASE_SET.has(row.variant_key || '')) {
    const m = row.product_name.match(YEAR_REGEX);
    if (m) {
      const parsedYear = parseInt(m[1], 10);
      const storedYear = parseInt(row.year, 10);
      if (!isNaN(parsedYear) && !isNaN(storedYear) && Math.abs(parsedYear - storedYear) > 1) {
        errors.push({ code: E.YEAR_MISMATCH, parsed_year: parsedYear, issue_year: storedYear });
      }
    }
  }

  // ── 3. COVER_MISSING / COVER_WEAK ────────────────────────────────────────
  const hasCover = row.ce_image_url || row.hqe_cover_url;
  if (!hasCover) {
    errors.push({ code: E.COVER_MISSING });
  } else if (row.ce_image_source && COVER_WEAK_SOURCES.has(row.ce_image_source)) {
    errors.push({ code: E.COVER_WEAK, source: row.ce_image_source });
  }

  // ── 4. PRICE_INCOMPLETE ──────────────────────────────────────────────────
  if (row.asset_class === 'SOV' && !row.sovereign_price_cents) {
    errors.push({ code: E.PRICE_INCOMPLETE });
  }

  // ── 5. PRICE_CLASS_ERROR ─────────────────────────────────────────────────
  // Only flag when the price evidence genuinely exceeds the SOV floor.
  // sovereign_price_cents IS NOT NULL is too broad — it fires on any issue
  // where the engine computed a 9.8 price regardless of amount.
  if (row.asset_class === 'STD') {
    if (row.sovereign_price_cents != null && row.sovereign_price_cents >= SOV_FLOOR_CENTS) {
      errors.push({ code: E.PRICE_CLASS_ERROR, reason: `STD variant carries sovereign price $${(row.sovereign_price_cents/100).toFixed(2)} >= $45 floor — classification error` });
    }
    if (row.anchor_price_cents != null && row.anchor_price_cents >= SOV_FLOOR_CENTS) {
      errors.push({ code: E.PRICE_CLASS_ERROR, reason: `STD anchor $${(row.anchor_price_cents/100).toFixed(2)} >= $45 sovereign floor — reclassify candidate` });
    }
  }

  // ── 6. CPR_PRICE_VIOLATION ───────────────────────────────────────────────
  if (row.asset_class === 'CPR' && SIG_PATTERN.test(row.variant_key || '')) {
    if (row.anchor_price_cents != null && row.anchor_price_cents < SS_FLOOR_CENTS) {
      errors.push({ code: E.CPR_PRICE_VIOLATION, price_cents: row.anchor_price_cents });
    }
  }

  return errors;
}

function computeStatus(row, errors) {
  // Quarantined instruments are always invalid
  if (row.quarantined) return 'invalid';

  // COVER_MISSING on SOV or CPR blocks render
  const hasCoverMissing = errors.some(e => e.code === E.COVER_MISSING);
  if (hasCoverMissing && (row.asset_class === 'SOV' || row.asset_class === 'CPR')) {
    return 'invalid';
  }

  if (errors.length === 0) return 'verified';
  return 'warning';
}

async function run() {
  console.log('=== INSTRUMENT VERIFICATION ENGINE ===\n');
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');

  // ── Step 0: Universe totals (canonical_instruments is the spine) ─────────
  // Universe reference: canonical_instruments (171,800 product IDs)
  // All four engines must reference this table per Document 2.
  const { rows: universeStats } = await pool.query(`
    SELECT
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE linked_variant_id IS NOT NULL)::int AS linked_to_artifact,
      COUNT(*) FILTER (WHERE linked_variant_id IS NULL)::int AS unregistered,
      COUNT(*) FILTER (WHERE in_ladder = true)::int AS in_ladder
    FROM canonical_instruments
  `);
  const us = universeStats[0];
  console.log('── Section 0: Canonical Universe Totals ──');
  console.log(`  Total canonical instruments: ${us.total.toLocaleString()}`);
  console.log(`  Linked to artifact (pf_variant): ${us.linked_to_artifact.toLocaleString()}`);
  console.log(`  Unregistered (no artifact yet): ${us.unregistered.toLocaleString()}`);
  console.log(`  In ladder (priced): ${us.in_ladder.toLocaleString()}`);
  console.log('');

  // ── Step 1: Load full instrument universe ────────────────────────────────
  // Scan starts from canonical_instruments (the universe), not comic_instrument_market_artifacts.
  // Instruments with no linked pf_variant are marked 'unregistered' — they
  // exist in the universe but have not yet been ingested as artifacts.
  console.log('Loading instrument universe...');
  const { rows: allRows } = await pool.query(`
    SELECT
      ci.product_id,
      ci.linked_variant_id,
      ci.artifact_type AS ci_artifact_type,
      ci.in_ladder,
      v.id,
      v.variant_key,
      v.product_name,
      v.pricecharting_id,
      v.asset_class,
      v.quarantined,
      i.issue_number,
      i.year,
      i.anchor_price_cents,
      i.sovereign_price_cents,
      w.name AS series_title,
      w.publisher,
      ce.image_url    AS ce_image_url,
      ce.image_source AS ce_image_source,
      hqe.cover_image_url AS hqe_cover_url
    FROM canonical_instruments ci
    LEFT JOIN comic_instrument_market_artifacts v ON v.id = ci.linked_variant_id
    LEFT JOIN pp_issues i ON i.id = v.issue_id
    LEFT JOIN pp_series w ON w.id = i.work_id
    LEFT JOIN pf_cover_evidence ce ON ce.variant_id = v.id
    LEFT JOIN hammer_queue_entries hqe ON hqe.asset_id = v.id
  `);

  // Separate registered artifacts from unregistered universe slots
  const rows = allRows.filter(r => r.id !== null);
  const unregisteredCount = allRows.length - rows.length;

  console.log(`Loaded ${allRows.length.toLocaleString()} canonical instruments.`);
  console.log(`  Linked artifacts (run pipeline): ${rows.length.toLocaleString()}`);
  console.log(`  Unregistered (mark & skip): ${unregisteredCount.toLocaleString()}\n`);

  // ── Steps 2–6: Run checks per instrument ────────────────────────────────
  console.log('Running checks...');
  const results = [];
  const errorCodeCounts = {};

  for (const row of rows) {
    const errors = checkInstrument(row);
    const status = computeStatus(row, errors);

    // Tally error codes
    for (const e of errors) {
      errorCodeCounts[e.code] = (errorCodeCounts[e.code] || 0) + 1;
    }

    results.push({ row, errors, status });
  }

  // Print check summary
  console.log('Error code counts:');
  for (const [code, count] of Object.entries(errorCodeCounts).sort()) {
    console.log(`  ${code.padEnd(24)} ${count.toLocaleString()}`);
  }
  if (Object.keys(errorCodeCounts).length === 0) console.log('  (none)');

  // ── Step 7: Batch write to comic_instrument_market_artifacts via unnest bulk update ───────────
  console.log('\nWriting verification_status to comic_instrument_market_artifacts...');
  let written = 0;

  for (let i = 0; i < results.length; i += BATCH_SIZE) {
    const batch = results.slice(i, i + BATCH_SIZE);
    const ids      = batch.map(r => r.row.id);
    const statuses = batch.map(r => r.status);
    const errors   = batch.map(r => JSON.stringify(r.errors));

    await pool.query(
      `UPDATE comic_instrument_market_artifacts AS v
       SET verification_status  = u.status,
           verification_errors  = u.errors::jsonb,
           verification_run_at  = NOW()
       FROM (
         SELECT unnest($1::text[]) AS id,
                unnest($2::text[]) AS status,
                unnest($3::text[]) AS errors
       ) AS u
       WHERE v.id = u.id`,
      [ids, statuses, errors]
    );

    written += batch.length;
    process.stdout.write(`\r  [${written.toLocaleString()} / ${results.length.toLocaleString()}]`);
  }
  console.log('\n');

  // ── Step 7b: Mirror verification_status to canonical_instruments ─────────
  // Document 2: canonical_instruments is the universe spine — status must be
  // written there too, not only to comic_instrument_market_artifacts.
  console.log('Mirroring verification_status to canonical_instruments...');
  let ciWritten = 0;
  for (let i = 0; i < results.length; i += BATCH_SIZE) {
    const batch = results.slice(i, i + BATCH_SIZE);
    const variantIds = batch.map(r => r.row.id);
    const statuses   = batch.map(r => r.status);

    await pool.query(
      `UPDATE canonical_instruments ci
       SET verification_status = u.status
       FROM (
         SELECT unnest($1::text[]) AS variant_id,
                unnest($2::text[]) AS status
       ) AS u
       WHERE ci.linked_variant_id = u.variant_id`,
      [variantIds, statuses]
    );

    ciWritten += batch.length;
  }
  console.log(`  Mirrored ${ciWritten.toLocaleString()} rows to canonical_instruments\n`);

  // ── Step 8: Build and write report ──────────────────────────────────────
  const counts = { verified: 0, warning: 0, invalid: 0 };
  const flaggedInstruments = [];

  for (const { row, errors, status } of results) {
    counts[status] = (counts[status] || 0) + 1;
    if (status === 'warning' || status === 'invalid') {
      flaggedInstruments.push({
        variant_id: row.id,
        series_title: row.series_title,
        issue_number: row.issue_number,
        product_name: row.product_name,
        asset_class: row.asset_class,
        variant_key: row.variant_key,
        pricecharting_id: row.pricecharting_id,
        verification_status: status,
        errors
      });
    }
  }

  const report = {
    generated: new Date().toISOString(),
    summary: {
      total: results.length,
      verified: counts.verified || 0,
      warning: counts.warning || 0,
      invalid: counts.invalid || 0,
      error_code_counts: errorCodeCounts
    },
    flagged_instruments: flaggedInstruments
  };

  fs.mkdirSync('reports', { recursive: true });
  const reportPath = path.join('reports', `instrument_verification_report_${today}.json`);
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

  // ── Final summary ─────────────────────────────────────────────────────────
  console.log('=== COMPLETE ===');
  console.log(`  Total instruments:  ${results.length.toLocaleString()}`);
  console.log(`  Verified:           ${(counts.verified || 0).toLocaleString()}`);
  console.log(`  Warning:            ${(counts.warning || 0).toLocaleString()}`);
  console.log(`  Invalid:            ${(counts.invalid || 0).toLocaleString()}`);
  console.log(`\nReport: ${reportPath}`);

  await pool.end();
}

run().catch(e => { console.error('ENGINE ERROR:', e.message); process.exit(1); });
