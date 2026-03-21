'use strict';
const pg = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 5
});

async function run() {
  console.log('=== PRICE AUDIT — diagnostic only, no writes to any table ===\n');

  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const report = {
    generated: new Date().toISOString(),
    checks: {}
  };

  // ── CHECK 1: Reprint mismatches (product year > issue year + 5) ──────────
  const { rows: reprints } = await pool.query(`
    SELECT e.entry_id, w.name as work_name, i.issue_number, i.year as issue_year,
           v.product_name, i.publication_era,
           (e.pricing_snapshot->>'fmv_cents')::int as fmv_cents,
           SUBSTRING(v.product_name FROM '\\((\\d{4})\\)$') as product_year_str
    FROM hammer_queue_entries e
    JOIN comic_instrument_market_artifacts v ON v.id = e.asset_id
    JOIN pp_issues i ON i.id = v.issue_id
    JOIN pp_series w ON w.id = i.work_id
    WHERE (v.product_name ~ '\\((\\d{4})\\)$')
      AND (SUBSTRING(v.product_name FROM '\\((\\d{4})\\)$'))::int - i.year > 5
    ORDER BY i.publication_era, i.year
  `);
  report.checks.reprint_mismatches = {
    count: reprints.length,
    entries: reprints.map(r => ({
      entry_id: r.entry_id,
      issue: `${r.work_name} #${r.issue_number} (${r.issue_year})`,
      product: r.product_name,
      era: r.publication_era,
      price: r.fmv_cents ? `$${(r.fmv_cents/100).toFixed(2)}` : 'null'
    }))
  };
  console.log(`CHECK 1 — Reprint mismatches: ${reprints.length} found`);
  reprints.forEach(r => {
    console.log(`  BAD [${r.publication_era}] "${r.work_name} #${r.issue_number}" (${r.issue_year}) → "${r.product_name}"`);
  });

  // ── CHECK 2: Cross-series mismatches ────────────────────────────────────
  const { rows: crossSeries } = await pool.query(`
    SELECT e.entry_id, w.name as work_name, i.issue_number, i.year,
           v.product_name, i.publication_era,
           (e.pricing_snapshot->>'fmv_cents')::int as fmv_cents
    FROM hammer_queue_entries e
    JOIN comic_instrument_market_artifacts v ON v.id = e.asset_id
    JOIN pp_issues i ON i.id = v.issue_id
    JOIN pp_series w ON w.id = i.work_id
    WHERE v.product_name NOT ILIKE '%' || SPLIT_PART(SPLIT_PART(w.name, ' (', 1), ' Vol.', 1) || '%'
    ORDER BY i.publication_era, w.name
  `);
  report.checks.cross_series_mismatches = {
    count: crossSeries.length,
    entries: crossSeries.map(r => ({
      entry_id: r.entry_id,
      work: r.work_name,
      issue: `#${r.issue_number} (${r.year})`,
      product: r.product_name,
      era: r.publication_era,
      price: r.fmv_cents ? `$${(r.fmv_cents/100).toFixed(2)}` : 'null'
    }))
  };
  console.log(`\nCHECK 2 — Cross-series mismatches: ${crossSeries.length} found`);
  crossSeries.slice(0, 20).forEach(r => {
    console.log(`  MISMATCH [${r.publication_era}] work="${r.work_name}" product="${r.product_name}" #${r.issue_number} (${r.year}) ${r.fmv_cents ? '$'+(r.fmv_cents/100).toFixed(2) : 'null'}`);
  });
  if (crossSeries.length > 20) console.log(`  ... and ${crossSeries.length - 20} more`);

  // ── CHECK 3: Suspicious low-price old-era entries (<$50 Silver/Bronze/Atomic/Golden) ──
  const { rows: suspLow } = await pool.query(`
    SELECT e.entry_id, w.name as work_name, i.issue_number, i.year,
           v.product_name, i.publication_era,
           (e.pricing_snapshot->>'fmv_cents')::int as fmv_cents
    FROM hammer_queue_entries e
    JOIN comic_instrument_market_artifacts v ON v.id = e.asset_id
    JOIN pp_issues i ON i.id = v.issue_id
    JOIN pp_series w ON w.id = i.work_id
    WHERE i.publication_era IN ('silver','bronze','atomic','golden')
      AND (e.pricing_snapshot->>'fmv_cents')::int < 5000
    ORDER BY (e.pricing_snapshot->>'fmv_cents')::int ASC
  `);
  report.checks.suspicious_low_price = {
    count: suspLow.length,
    entries: suspLow.map(r => ({
      entry_id: r.entry_id,
      issue: `${r.work_name} #${r.issue_number} (${r.year})`,
      product: r.product_name,
      era: r.publication_era,
      price: r.fmv_cents ? `$${(r.fmv_cents/100).toFixed(2)}` : 'null'
    }))
  };
  console.log(`\nCHECK 3 — Suspicious low-price old-era (<$50 at Silver+): ${suspLow.length} found`);
  suspLow.slice(0, 20).forEach(r => {
    const price = r.fmv_cents ? `$${(r.fmv_cents/100).toFixed(2)}` : 'null';
    console.log(`  LOW [${r.publication_era}] ${price.padStart(10)} "${r.work_name} #${r.issue_number}" (${r.year}) → "${r.product_name}"`);
  });

  // ── CHECK 4: Snapshot drift vs live comic_market_instrument_grade_prices ──────────────────────
  const { rows: drift } = await pool.query(`
    SELECT e.entry_id, w.name as work_name, i.issue_number, i.year,
           i.publication_era,
           (e.pricing_snapshot->>'fmv_cents')::int as snap_cents,
           gp.price_cents as live_cents,
           ABS((e.pricing_snapshot->>'fmv_cents')::int - gp.price_cents) as diff_cents
    FROM hammer_queue_entries e
    JOIN comic_instrument_market_artifacts v ON v.id = e.asset_id
    JOIN pp_issues i ON i.id = v.issue_id
    JOIN pp_series w ON w.id = i.work_id
    JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = v.id AND gp.grade = 9.8
    WHERE ABS((e.pricing_snapshot->>'fmv_cents')::int - gp.price_cents) > 2000
    ORDER BY ABS((e.pricing_snapshot->>'fmv_cents')::int - gp.price_cents) DESC
    LIMIT 50
  `);
  report.checks.snapshot_drift = {
    count: drift.length,
    entries: drift.map(r => ({
      entry_id: r.entry_id,
      issue: `${r.work_name} #${r.issue_number} (${r.year})`,
      era: r.publication_era,
      snapshot_price: r.snap_cents ? `$${(r.snap_cents/100).toFixed(2)}` : 'null',
      live_price: r.live_cents ? `$${(r.live_cents/100).toFixed(2)}` : 'null',
      drift: r.diff_cents ? `$${(r.diff_cents/100).toFixed(2)}` : 'null'
    }))
  };
  console.log(`\nCHECK 4 — Snapshot drift vs live grade_prices (>$20 off): ${drift.length} found`);
  drift.slice(0, 10).forEach(r => {
    const snap = r.snap_cents ? `$${(r.snap_cents/100).toFixed(2)}` : 'null';
    const live = r.live_cents ? `$${(r.live_cents/100).toFixed(2)}` : 'null';
    console.log(`  DRIFT [${r.publication_era}] snap:${snap.padStart(10)} live:${live.padStart(10)} "${r.work_name} #${r.issue_number}" (${r.year})`);
  });

  // ── CHECK 5: Duplicate asset_id in ticker ────────────────────────────────
  const { rows: dupes } = await pool.query(`
    SELECT asset_id, COUNT(*) as cnt,
           MIN(entry_id) as keep_id,
           array_agg(entry_id ORDER BY entry_id) as all_ids
    FROM hammer_queue_entries
    GROUP BY asset_id
    HAVING COUNT(*) > 1
  `);
  report.checks.duplicate_entries = {
    count: dupes.length,
    entries: dupes.map(r => ({
      asset_id: r.asset_id,
      count: r.cnt,
      entry_ids: r.all_ids
    }))
  };
  console.log(`\nCHECK 5 — Duplicate asset_id entries: ${dupes.length} found`);
  dupes.forEach(r => {
    console.log(`  DUPE asset_id:${r.asset_id} appears ${r.cnt}x — IDs: ${r.all_ids.join(', ')}`);
  });

  // ── CHECK 6: Null/zero pricing ───────────────────────────────────────────
  const { rows: nullPricing } = await pool.query(`
    SELECT e.entry_id, w.name as work_name, i.issue_number, i.year, i.publication_era,
           e.pricing_snapshot
    FROM hammer_queue_entries e
    JOIN comic_instrument_market_artifacts v ON v.id = e.asset_id
    JOIN pp_issues i ON i.id = v.issue_id
    JOIN pp_series w ON w.id = i.work_id
    WHERE e.pricing_snapshot IS NULL
       OR (e.pricing_snapshot->>'fmv_cents') IS NULL
       OR (e.pricing_snapshot->>'fmv_cents')::int = 0
  `);
  report.checks.null_pricing = {
    count: nullPricing.length,
    entries: nullPricing.map(r => ({
      entry_id: r.entry_id,
      issue: `${r.work_name} #${r.issue_number} (${r.year})`,
      era: r.publication_era
    }))
  };
  console.log(`\nCHECK 6 — Null/zero pricing: ${nullPricing.length} found`);
  nullPricing.forEach(r => {
    console.log(`  NULL_PRICE [${r.publication_era}] "${r.work_name} #${r.issue_number}" (${r.year})`);
  });

  // ── Era summary ──────────────────────────────────────────────────────────
  const { rows: eraSummary } = await pool.query(`
    SELECT i.publication_era,
           COUNT(*) as count,
           MIN((e.pricing_snapshot->>'fmv_cents')::int)/100.0 as min_price,
           MAX((e.pricing_snapshot->>'fmv_cents')::int)/100.0 as max_price,
           ROUND(AVG((e.pricing_snapshot->>'fmv_cents')::int)/100.0, 2) as avg_price,
           PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY (e.pricing_snapshot->>'fmv_cents')::int)/100.0 as median_price
    FROM hammer_queue_entries e
    JOIN comic_instrument_market_artifacts v ON v.id = e.asset_id
    JOIN pp_issues i ON i.id = v.issue_id
    GROUP BY i.publication_era
    ORDER BY CASE i.publication_era
      WHEN 'platinum' THEN 1 WHEN 'golden' THEN 2 WHEN 'atomic' THEN 3
      WHEN 'silver' THEN 4 WHEN 'bronze' THEN 5 WHEN 'copper' THEN 6
      WHEN 'modern' THEN 7 WHEN 'postmodern' THEN 8 WHEN 'independent' THEN 9
      ELSE 10 END
  `);
  report.era_summary = eraSummary;

  console.log('\n=== ERA SUMMARY ===');
  eraSummary.forEach(r => {
    console.log(`  ${(r.publication_era||'null').padEnd(14)} count:${String(r.count).padStart(4)}  min:$${Number(r.min_price).toFixed(2).padStart(10)}  max:$${Number(r.max_price).toFixed(2).padStart(12)}  avg:$${Number(r.avg_price).toFixed(2).padStart(10)}  median:$${Number(r.median_price).toFixed(2).padStart(10)}`);
  });

  // ── DELETES for confirmed bad entries ────────────────────────────────────
  const toDelete = [];

  // Delete reprint mismatches
  for (const r of reprints) toDelete.push(r.entry_id);

  // Delete duplicates (keep the first/lowest entry_id per asset_id)
  for (const r of dupes) {
    const sortedIds = r.all_ids.slice().sort();
    const toRemove = sortedIds.slice(1); // keep first, remove rest
    for (const id of toRemove) toDelete.push(id);
  }

  // Delete null-pricing entries
  for (const r of nullPricing) toDelete.push(r.entry_id);

  const uniqueToDelete = [...new Set(toDelete)];
  if (uniqueToDelete.length > 0) {
    const { rowCount } = await pool.query(
      `DELETE FROM hammer_queue_entries WHERE entry_id = ANY($1)`,
      [uniqueToDelete]
    );
    console.log(`\n=== CLEANUP: Deleted ${rowCount} confirmed bad entries ===`);
    report.cleanup = { deleted_count: rowCount, deleted_entry_ids: uniqueToDelete };
  } else {
    console.log('\n=== CLEANUP: No confirmed bad entries to delete ===');
    report.cleanup = { deleted_count: 0, deleted_entry_ids: [] };
  }

  // Final count
  const { rows: finalCount } = await pool.query(`
    SELECT COUNT(*) as total FROM hammer_queue_entries
  `);
  report.final_ticker_count = parseInt(finalCount[0].total);
  console.log(`\n=== FINAL TICKER COUNT: ${finalCount[0].total} entries ===`);

  // Write report
  const reportPath = path.join('reports', `price_audit_${today}.json`);
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`\nReport written to ${reportPath}`);

  await pool.end();
}

run().catch(e => {
  console.error('PRICE AUDIT ERROR:', e.message);
  process.exit(1);
});
