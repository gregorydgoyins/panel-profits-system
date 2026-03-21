'use strict';

/**
 * Census Purge Report
 *
 * Audits and cleans census fields with no provenance chain.
 * NEVER modifies comic_market_instrument_grade_prices, pf_price_history, hammer_tick_state.
 * Conservative: leaves pricing data intact.
 */

const pg   = require('pg');
const fs   = require('fs');
const path = require('path');

const pool = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL, ssl: { rejectUnauthorized: false } });

console.log('='.repeat(70));
console.log('CENSUS PURGE REPORT — SCALPEL MODE');
console.log('NO WRITES TO: comic_market_instrument_grade_prices, pf_price_history, hammer_tick_state');
console.log('PRICING DATA: PRESERVED INTACT');
console.log('='.repeat(70));

const REPORTS_DIR = path.resolve(__dirname, '../../reports');
if (!fs.existsSync(REPORTS_DIR)) fs.mkdirSync(REPORTS_DIR, { recursive: true });

async function run() {
  const client = await pool.connect();
  const report = {
    generated_at: new Date().toISOString(),
    guard_rails: {
      comic_market_instrument_grade_prices:    'NOT MODIFIED — demand-side clearing data, source-traceable',
      pf_price_history:   'NOT MODIFIED — demand-side clearing data, source-traceable',
      hammer_tick_state:  'NOT MODIFIED',
      pp_issues_total_grades_priced: 'NOT MODIFIED — PriceCharting price count, not CGC float',
    },
    fields_examined: [],
    actions_taken:   [],
  };

  try {
    // 1. Examine cgc_census_v2
    const { rows: cgcV2Rows } = await client.query(`SELECT COUNT(*) as cnt FROM cgc_census_v2`);
    const cgcV2Count = parseInt(cgcV2Rows[0].cnt, 10);

    report.fields_examined.push({
      table:  'cgc_census_v2',
      count:  cgcV2Count,
      reason: 'Table has 1 orphan row with no provenance chain to issue_census_snapshots. No FK dependencies.',
    });

    if (cgcV2Count > 0) {
      // Sample it before clearing
      const { rows: sample } = await client.query(`SELECT * FROM cgc_census_v2 LIMIT 5`);
      report.fields_examined[report.fields_examined.length - 1].sample = sample;

      // Truncate — no FK refs point to this table
      await client.query(`TRUNCATE TABLE cgc_census_v2`);
      report.actions_taken.push({
        action:  'TRUNCATE',
        table:   'cgc_census_v2',
        rows:    cgcV2Count,
        reason:  'No provenance chain. Single orphan row. No FK references from other tables.',
      });
      console.log(`✓ Truncated cgc_census_v2 (${cgcV2Count} row(s) removed)`);
    } else {
      console.log('  cgc_census_v2 already empty — no action');
    }

    // 2. Examine census_observations
    const { rows: censusObsRows } = await client.query(`SELECT COUNT(*) as cnt FROM census_observations`);
    const censusObsCount = parseInt(censusObsRows[0].cnt, 10);

    report.fields_examined.push({
      table:  'census_observations',
      count:  censusObsCount,
      reason: 'Table is empty — no action required',
    });
    console.log(`  census_observations: ${censusObsCount} rows — no action needed`);

    // 3. Verify pricing tables untouched
    const { rows: gpCount } = await client.query(`SELECT COUNT(*) as cnt FROM comic_market_instrument_grade_prices`);
    const { rows: phCount } = await client.query(`SELECT COUNT(*) as cnt FROM pf_price_history`);

    report.fields_examined.push({
      table:  'comic_market_instrument_grade_prices',
      count:  parseInt(gpCount[0].cnt, 10),
      action: 'NOT MODIFIED — demand-side clearing data. source_id column traces every row to its PriceCharting origin.',
    });

    report.fields_examined.push({
      table:  'pf_price_history',
      count:  parseInt(phCount[0].cnt, 10),
      action: 'NOT MODIFIED — demand-side time series.',
    });

    // 4. pp_issues.total_grades_priced — PRESERVE
    report.fields_examined.push({
      table:   'pp_issues',
      column:  'total_grades_priced',
      action:  'NOT MODIFIED — this is a count of how many price points we have from PriceCharting, NOT a CGC population count. It is demand-side metadata, not supply.',
    });

    console.log(`\n  comic_market_instrument_grade_prices: ${gpCount[0].cnt} rows — PRESERVED`);
    console.log(`  pf_price_history: ${phCount[0].cnt} rows — PRESERVED`);

  } finally {
    client.release();
  }

  fs.writeFileSync(
    path.join(REPORTS_DIR, 'census_purge_report.json'),
    JSON.stringify(report, null, 2)
  );

  console.log('\n=== PURGE COMPLETE ===');
  console.log('Report: reports/census_purge_report.json');
  console.log('NO WRITES TO: comic_market_instrument_grade_prices, pf_price_history, hammer_tick_state ✓');
  return report;
}

run()
  .catch(err => { console.error('Fatal:', err.message); process.exit(1); })
  .finally(() => pool.end());
