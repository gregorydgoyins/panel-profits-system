'use strict';

/**
 * CGC Census Derived Metrics
 *
 * Reads issue_census_snapshots (read-only).
 * Computes float concentration, grade density, and lane eligibility counts.
 * Writes to cgc_census_derived.
 * NEVER writes to comic_market_instrument_grade_prices, pf_price_history, hammer_tick_state.
 */

const pg   = require('pg');
const fs   = require('fs');
const path = require('path');

const pool = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL, ssl: { rejectUnauthorized: false } });

console.log('='.repeat(70));
console.log('CGC CENSUS DERIVED METRICS');
console.log('NO WRITES TO: comic_market_instrument_grade_prices, pf_price_history, hammer_tick_state');
console.log('='.repeat(70));

const REPORTS_DIR = path.resolve(__dirname, '../../reports');
if (!fs.existsSync(REPORTS_DIR)) fs.mkdirSync(REPORTS_DIR, { recursive: true });

function safeDiv(num, denom) {
  if (!denom || denom === 0) return null;
  const result = num / denom;
  return isNaN(result) ? null : parseFloat(result.toFixed(4));
}

function sumGrades(row, colNames) {
  return colNames.reduce((acc, col) => acc + (parseInt(row[col] || 0, 10)), 0);
}

// Lane eligibility grade columns
const TROPHY_COLS   = ['grade_9_4', 'grade_9_6', 'grade_9_8', 'grade_9_9', 'grade_10_0'];
const SPINE_COLS    = ['grade_4_0', 'grade_4_5', 'grade_5_0', 'grade_5_5',
                       'grade_6_0', 'grade_6_5', 'grade_7_0', 'grade_7_5',
                       'grade_8_0', 'grade_8_5', 'grade_9_0', 'grade_9_2'];
const ENTRY_COLS    = ['grade_4_0', 'grade_4_5', 'grade_5_0', 'grade_5_5'];
const SUBSPINE_COLS = ['grade_0_5', 'grade_1_0', 'grade_1_5', 'grade_1_8',
                       'grade_2_0', 'grade_2_5', 'grade_3_0', 'grade_3_5',
                       'grade_ng'];
const HGDENSE_COLS  = ['grade_9_0', 'grade_9_2', 'grade_8_5', 'grade_8_0'];
const FLOAT_COLS    = ['grade_9_4', 'grade_9_6', 'grade_9_8', 'grade_9_9', 'grade_10_0'];

async function computeDerivedMetrics() {
  const client = await pool.connect();
  const report = {
    generated_at:    new Date().toISOString(),
    snapshots_read:  0,
    rows_computed:   0,
    rows_skipped:    0,
    errors:          [],
  };

  try {
    // Fetch snapshots not yet processed
    const { rows: snapshots } = await client.query(`
      SELECT s.*
      FROM issue_census_snapshots s
      LEFT JOIN cgc_census_derived d ON d.snapshot_id = s.id
      WHERE d.id IS NULL
      ORDER BY s.snapshot_date DESC, s.created_at DESC
    `);

    report.snapshots_read = snapshots.length;
    console.log(`\nUnprocessed snapshots: ${snapshots.length}`);

    for (const snap of snapshots) {
      try {
        const total = parseInt(snap.total_graded || 0, 10) || null;

        const trophyCount  = sumGrades(snap, TROPHY_COLS);
        const spineCount   = sumGrades(snap, SPINE_COLS);
        const entryCount   = sumGrades(snap, ENTRY_COLS);
        const subSpineCount = sumGrades(snap, SUBSPINE_COLS);
        const floatTopSum  = sumGrades(snap, FLOAT_COLS);
        const hgdSum       = sumGrades(snap, HGDENSE_COLS);

        await client.query(`
          INSERT INTO cgc_census_derived (
            snapshot_id, snapshot_date, issue_label, variant_label,
            float_concentration_ratio, high_grade_density,
            restoration_dilution, variant_supply_ratio,
            trophy_eligible_count, spine_eligible_count,
            entry_eligible_count, sub_spine_count
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
        `, [
          snap.id,
          snap.snapshot_date,
          snap.issue_label,
          snap.variant_label,
          safeDiv(floatTopSum, total),
          safeDiv(hgdSum, total),
          null,  // restoration_dilution — null until restoration ingestion exists
          null,  // variant_supply_ratio — null until multi-variant logic implemented
          trophyCount   || null,
          spineCount    || null,
          entryCount    || null,
          subSpineCount || null,
        ]);

        report.rows_computed++;
      } catch (err) {
        report.errors.push({ snapshot_id: snap.id, error: err.message });
        console.error(`  Error on snapshot ${snap.id}:`, err.message);
      }
    }

    console.log(`\nComputed: ${report.rows_computed} rows`);
    console.log(`Skipped:  ${report.rows_skipped}`);
    console.log(`Errors:   ${report.errors.length}`);

  } finally {
    client.release();
  }

  fs.writeFileSync(
    path.join(REPORTS_DIR, 'cgc_census_derived_report.json'),
    JSON.stringify(report, null, 2)
  );

  console.log('\nReport: reports/cgc_census_derived_report.json');
  console.log('NO WRITES TO: comic_market_instrument_grade_prices, pf_price_history, hammer_tick_state ✓');
  return report;
}

computeDerivedMetrics()
  .catch(err => { console.error('Fatal:', err.message); process.exit(1); })
  .finally(() => pool.end());
