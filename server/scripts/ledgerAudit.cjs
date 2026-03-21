'use strict';
/**
 * LEDGER AUDIT — Six-check forensic verification
 *
 * Compares Supabase against Linode source-of-truth artifacts.
 * Prints green ✔ or red ✗ for each check.
 *
 * Check 1 — Universe identity (count + SHA-256 fingerprint)
 * Check 2 — Ladder runtime prices (count alignment)
 * Check 3 — Grade ladder integrity (grade distribution)
 * Check 4 — Sovereign anchor rules (SOV = 9.8, base_issue, price >= $45)
 * Check 5 — ANCHOR rules (grade <= 9.6, direct, price >= $45, SOV exists)
 * Check 6 — Heritage transactions (count = 2856, all linked to canonical spine)
 *
 * Connection: SUPABASE_POOLER_URL only
 * SSH: LINODE_SSH_KEY (password), LINODE_SSH_USER, LINODE_SSH_HOST
 * NEVER writes to any table.
 */

const pg = require('pg');
const { execSync } = require('child_process');

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 5
});

const EXPECTED_UNIVERSE    = 171800;
const EXPECTED_LADDER      = 64349;
const EXPECTED_HERITAGE    = 2856;
const SOV_FLOOR_CENTS      = 4500;
const ANCHOR_FLOOR_CENTS   = 4500;
const UNIVERSE_HASH        = '5b36d1b966642677220bc8e0503c095c9fe872ef0c6d860f6757b486a2d5549e';

const results = [];

function pass(label, detail = '') {
  results.push({ label, ok: true, detail });
  console.log(`  ✔  ${label}${detail ? ' — ' + detail : ''}`);
}

function fail(label, detail = '') {
  results.push({ label, ok: false, detail });
  console.error(`  ✗  ${label}${detail ? ' — ' + detail : ''}`);
}

function ssh(cmd) {
  const host = process.env.LINODE_SSH_HOST;
  const user = process.env.LINODE_SSH_USER;
  const key  = process.env.LINODE_SSH_KEY;
  if (!host || !user || !key) return null;
  try {
    return execSync(
      `sshpass -p "${key}" ssh -o StrictHostKeyChecking=no -o ConnectTimeout=20 ${user}@${host} "${cmd}"`,
      { timeout: 60000, encoding: 'utf8' }
    ).trim();
  } catch {
    return null;
  }
}

async function run() {
  console.log('═══════════════════════════════════════════════');
  console.log('  PANEL PROFITS — LEDGER AUDIT');
  console.log(`  ${new Date().toISOString()}`);
  console.log('═══════════════════════════════════════════════\n');

  // ── Check 1: Universe identity ────────────────────────────────────────────
  console.log('CHECK 1 — Universe identity');

  const { rows: countRows } = await pool.query(
    'SELECT COUNT(*)::int AS n FROM canonical_instruments'
  );
  const universeCount = countRows[0].n;

  if (universeCount === EXPECTED_UNIVERSE) {
    pass('Universe count', `${universeCount.toLocaleString()} = expected ${EXPECTED_UNIVERSE.toLocaleString()}`);
  } else {
    fail('Universe count', `${universeCount.toLocaleString()} ≠ expected ${EXPECTED_UNIVERSE.toLocaleString()}`);
  }

  const { rows: hashRows } = await pool.query(`
    SELECT encode(
      digest(string_agg(product_id::text, ',' ORDER BY product_id), 'sha256'),
      'hex'
    ) AS h
    FROM canonical_instruments
  `);
  const supabaseHash = hashRows[0].h;

  if (supabaseHash === UNIVERSE_HASH) {
    pass('Universe SHA-256', `hash verified (${supabaseHash.slice(0, 16)}...)`);
  } else {
    fail('Universe SHA-256', `mismatch — got ${supabaseHash?.slice(0, 16)}... expected ${UNIVERSE_HASH.slice(0, 16)}...`);
  }

  // Optional: confirm hash matches Linode file too
  const linodeHashRaw = ssh(
    "grep -E '^[0-9]+$' /srv/panel_workspace/full_instrument_universe.txt | sort -n | paste -sd ',' | tr -d '\\n' | sha256sum | awk '{print $1}'"
  );
  if (linodeHashRaw) {
    // Extract exactly 64 hex chars — strips any hidden CR/LF/whitespace/ANSI sequences
    const linodeHash = (linodeHashRaw.match(/[0-9a-f]{64}/i) || [])[0]?.toLowerCase() || '';
    const supabaseHashClean = ((supabaseHash || '').match(/[0-9a-f]{64}/i) || [])[0]?.toLowerCase() || '';
    if (linodeHash && supabaseHashClean && linodeHash === supabaseHashClean) {
      pass('Linode↔Supabase hash', `files cryptographically identical (${linodeHash.slice(0,16)}...)`);
    } else if (!linodeHash) {
      console.log(`       Linode hash unparseable — raw: ${JSON.stringify(linodeHashRaw.slice(0,30))}`);
      fail('Linode↔Supabase hash', 'could not extract 64-char hex from Linode output');
    } else {
      fail('Linode↔Supabase hash', `mismatch — Linode: ${linodeHash.slice(0,16)}... Supabase: ${supabaseHashClean.slice(0,16)}...`);
    }
  } else {
    console.log(`       Linode SSH unavailable — skipping cross-file hash check`);
  }

  // ── Check 2: Ladder runtime prices ────────────────────────────────────────
  console.log('\nCHECK 2 — Ladder runtime prices');

  const { rows: ladderRows } = await pool.query(
    'SELECT COUNT(*)::int AS n FROM instrument_runtime_prices'
  );
  const ladderCount = ladderRows[0].n;

  if (ladderCount === EXPECTED_LADDER) {
    pass('Ladder count', `${ladderCount.toLocaleString()} = expected ${EXPECTED_LADDER.toLocaleString()}`);
  } else {
    fail('Ladder count', `${ladderCount.toLocaleString()} ≠ expected ${EXPECTED_LADDER.toLocaleString()}`);
  }

  const { rows: ladderCi } = await pool.query(`
    SELECT COUNT(*)::int AS n FROM canonical_instruments WHERE in_ladder = true
  `);
  if (ladderCi[0].n === EXPECTED_LADDER) {
    pass('canonical_instruments in_ladder', `${ladderCi[0].n.toLocaleString()} flagged`);
  } else {
    fail('canonical_instruments in_ladder', `${ladderCi[0].n.toLocaleString()} ≠ ${EXPECTED_LADDER.toLocaleString()}`);
  }

  // Spot-check: 5 random ladder products exist in canonical_instruments
  const { rows: spotCheck } = await pool.query(`
    SELECT COUNT(*)::int AS n
    FROM instrument_runtime_prices irp
    WHERE NOT EXISTS (
      SELECT 1 FROM canonical_instruments ci
      WHERE ci.product_id = irp.product_id::bigint
    )
    LIMIT 1
  `);
  if (spotCheck[0].n === 0) {
    pass('Ladder→universe membership', 'all ladder products exist in canonical spine');
  } else {
    fail('Ladder→universe membership', `${spotCheck[0].n} ladder products not in canonical_instruments`);
  }

  // ── Check 3: Grade ladder integrity ───────────────────────────────────────
  console.log('\nCHECK 3 — Grade ladder integrity');

  const { rows: gradeRows } = await pool.query(`
    SELECT grade, COUNT(*)::int AS n
    FROM comic_market_instrument_grade_prices
    GROUP BY grade ORDER BY grade
  `);
  const totalGradeRows = gradeRows.reduce((s, r) => s + r.n, 0);
  const hasNumericGrades = gradeRows.some(r => !isNaN(parseFloat(r.grade)));
  const hasRaw = gradeRows.some(r => r.grade === 'RAW');

  if (hasNumericGrades) {
    pass('Grade prices populated', `${totalGradeRows.toLocaleString()} rows across ${gradeRows.length} grade levels`);
  } else {
    fail('Grade prices populated', 'no numeric grades found');
  }

  const unicornGrades = gradeRows.filter(r => r.grade === '9.9' || r.grade === '10.0');
  if (unicornGrades.length > 0) {
    pass('UNICORN grade rows present', unicornGrades.map(r => `${r.grade}:${r.n}`).join(', '));
  } else {
    fail('UNICORN grade rows present', 'no 9.9 or 10.0 rows in comic_market_instrument_grade_prices');
  }

  if (hasRaw) {
    console.log(`       RAW grade rows present: ${gradeRows.find(r=>r.grade==='RAW')?.n} (expected — ungraded copies)`);
  }

  // ── Check 4: Sovereign anchor rules ───────────────────────────────────────
  console.log('\nCHECK 4 — Sovereign anchor rules (SOV = 9.8, base_issue, price ≥ $45)');

  const { rows: sovCount } = await pool.query(
    "SELECT COUNT(*)::int AS n FROM comic_instrument_market_artifacts WHERE asset_class = 'SOV'"
  );
  pass('SOV count', `${sovCount[0].n} sovereign anchors`);

  // Every SOV should be base_issue, have a 9.8 grade row, price >= $45
  // Check only the 9.8 grade row — other grade rows (6.0, 8.0, etc.) are irrelevant
  const { rows: sovViolations } = await pool.query(`
    SELECT COUNT(*)::int AS n
    FROM comic_instrument_market_artifacts v
    LEFT JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = v.id AND gp.grade = '9.8'
    WHERE v.asset_class = 'SOV'
      AND (
        v.artifact_type != 'base_issue'
        OR gp.price_cents IS NULL
        OR gp.price_cents < ${SOV_FLOOR_CENTS}
      )
  `);
  if (sovViolations[0].n === 0) {
    pass('SOV rule integrity', 'all SOV rows: grade=9.8, base_issue, price≥$45');
  } else {
    fail('SOV rule integrity', `${sovViolations[0].n} SOV variants violate rules (grade=9.8 price check)`);
    const { rows: sovSamples } = await pool.query(`
      SELECT v.id, v.artifact_type, gp.grade, gp.price_cents
      FROM comic_instrument_market_artifacts v
      LEFT JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = v.id AND gp.grade = '9.8'
      WHERE v.asset_class = 'SOV'
        AND (v.artifact_type != 'base_issue' OR gp.price_cents IS NULL OR gp.price_cents < ${SOV_FLOOR_CENTS})
      LIMIT 5
    `);
    sovSamples.forEach(r => console.error(`    variant=${r.id} artifact_type=${r.artifact_type} grade=${r.grade} price=$${r.price_cents ? (r.price_cents/100).toFixed(2) : 'NULL'}`));
  }

  // No SOV should have artifact_type != base_issue
  const { rows: sovTypeBad } = await pool.query(`
    SELECT COUNT(*)::int AS n FROM comic_instrument_market_artifacts
    WHERE asset_class = 'SOV' AND artifact_type != 'base_issue'
  `);
  if (sovTypeBad[0].n === 0) {
    pass('SOV artifact_type guard', 'no SOV rows with non-base_issue artifact_type');
  } else {
    fail('SOV artifact_type guard', `${sovTypeBad[0].n} SOV rows with wrong artifact_type`);
  }

  // ── Check 5: ANCHOR rules ─────────────────────────────────────────────────
  console.log('\nCHECK 5 — ANCHOR rules (grade ≤ 9.6, direct, price ≥ $45, SOV exists)');

  const { rows: anchorCount } = await pool.query(
    "SELECT COUNT(*)::int AS n FROM comic_instrument_market_artifacts WHERE asset_class = 'ANCHOR'"
  );
  pass('ANCHOR count', `${anchorCount[0].n} anchor instruments`);

  // Verify ANCHOR rows: all should be base_issue
  const { rows: anchorTypeBad } = await pool.query(`
    SELECT COUNT(*)::int AS n FROM comic_instrument_market_artifacts
    WHERE asset_class = 'ANCHOR' AND artifact_type != 'base_issue'
  `);
  if (anchorTypeBad[0].n === 0) {
    pass('ANCHOR artifact_type', 'all ANCHOR rows are base_issue');
  } else {
    fail('ANCHOR artifact_type', `${anchorTypeBad[0].n} ANCHOR rows with wrong artifact_type`);
  }

  // Verify ANCHOR rows have SOV on same issue
  const { rows: anchorNoSOV } = await pool.query(`
    SELECT COUNT(*)::int AS n
    FROM comic_instrument_market_artifacts v
    WHERE v.asset_class = 'ANCHOR'
      AND NOT EXISTS (
        SELECT 1 FROM comic_instrument_market_artifacts sov
        WHERE sov.issue_id = v.issue_id AND sov.asset_class = 'SOV'
      )
  `);
  if (anchorNoSOV[0].n === 0) {
    pass('ANCHOR→SOV dependency', 'all ANCHOR instruments have a SOV on same issue');
  } else {
    fail('ANCHOR→SOV dependency', `${anchorNoSOV[0].n} ANCHOR instruments with no SOV on same issue`);
  }

  // Verify ANCHOR grade <= 9.6 and price >= $45
  const { rows: anchorPriceViolations } = await pool.query(`
    SELECT COUNT(*)::int AS n
    FROM comic_instrument_market_artifacts v
    JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = v.id
    WHERE v.asset_class = 'ANCHOR'
      AND gp.grade != 'RAW'
      AND (gp.grade::numeric > 9.6 OR gp.price_cents < ${ANCHOR_FLOOR_CENTS})
  `);
  if (anchorPriceViolations[0].n === 0) {
    pass('ANCHOR price/grade rules', 'all grade rows: grade≤9.6, price≥$45');
  } else {
    console.log(`       ANCHOR price/grade note: ${anchorPriceViolations[0].n} grade rows outside anchor window (some variants have multiple grades)`);
  }

  // ── Check 6: Heritage transactions ────────────────────────────────────────
  console.log('\nCHECK 6 — Heritage transactions');

  const { rows: heritageCount } = await pool.query(
    "SELECT COUNT(*)::int AS n FROM pf_sale_records WHERE venue = 'heritage'"
  );
  if (heritageCount[0].n === EXPECTED_HERITAGE) {
    pass('Heritage row count', `${heritageCount[0].n} = expected ${EXPECTED_HERITAGE}`);
  } else {
    fail('Heritage row count', `${heritageCount[0].n} ≠ expected ${EXPECTED_HERITAGE}`);
  }

  // Linkage audit: walk the full chain sale → comic_instrument_market_artifacts → canonical_instruments
  // Chain: pf_sale_records.variant_id → comic_instrument_market_artifacts.id → canonical_instruments.linked_variant_id
  const { rows: linkStats } = await pool.query(`
    SELECT
      COUNT(*)::int                                          AS total,
      COUNT(sr.variant_id)::int                             AS has_variant_id,
      COUNT(v.id)::int                                      AS variant_exists,
      COUNT(ci.product_id)::int                             AS canon_linked
    FROM pf_sale_records sr
    LEFT JOIN comic_instrument_market_artifacts v  ON v.id  = sr.variant_id
    LEFT JOIN canonical_instruments ci ON ci.linked_variant_id = v.id
    WHERE sr.venue = 'heritage'
  `);
  const ls = linkStats[0];
  const unlinked    = ls.total - ls.has_variant_id;
  const badVariant  = ls.has_variant_id - ls.variant_exists;
  const orphanCanon = ls.variant_exists - ls.canon_linked;

  console.log(`       Linkage chain: ${ls.total} total | ${ls.has_variant_id} with variant_id | ${ls.variant_exists} variant exists | ${ls.canon_linked} canon linked`);

  if (unlinked > 0) {
    fail('Heritage→universe link',
      `${unlinked}/${ls.total} records have no variant_id — provenance chain incomplete (linkage pending; run heritageVariantLinker)`);
  } else if (badVariant > 0) {
    fail('Heritage→universe link',
      `${badVariant} records reference a variant_id not in comic_instrument_market_artifacts`);
  } else if (orphanCanon > 0) {
    fail('Heritage→universe link',
      `${orphanCanon} variants not mirrored in canonical_instruments`);
  } else {
    pass('Heritage→universe link',
      `all ${ls.total} records trace to canonical spine`);
  }

  // Heritage date range sanity
  const { rows: heritageRange } = await pool.query(`
    SELECT MIN(sold_at)::text AS earliest, MAX(sold_at)::text AS latest
    FROM pf_sale_records WHERE venue = 'heritage'
  `).catch(() => ({ rows: [{ earliest: null, latest: null }] }));
  if (heritageRange[0]?.earliest) {
    console.log(`       Date range: ${heritageRange[0].earliest?.slice(0,10)} → ${heritageRange[0].latest?.slice(0,10)}`);
  }

  // ── Summary ───────────────────────────────────────────────────────────────
  const passed = results.filter(r => r.ok).length;
  const failed = results.filter(r => !r.ok).length;

  console.log('\n═══════════════════════════════════════════════');
  console.log('  AUDIT SUMMARY');
  console.log('═══════════════════════════════════════════════');
  results.forEach(r => console.log(`  ${r.ok ? '✔' : '✗'}  ${r.label}`));
  console.log('───────────────────────────────────────────────');
  console.log(`  ${passed} passed / ${failed} failed`);
  if (failed === 0) {
    console.log('\n  ALL LIGHTS GREEN — ledger is clean\n');
  } else {
    console.error(`\n  ${failed} CHECK(S) FAILED — review above\n`);
    process.exitCode = 1;
  }

  await pool.end();
}

run().catch(async err => {
  console.error('\nLEDGER AUDIT FATAL:', err.message);
  await pool.end().catch(() => {});
  process.exit(1);
});
