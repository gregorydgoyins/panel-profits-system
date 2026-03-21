'use strict';
/**
 * DATA INTEGRITY GUARD
 * Run this after any ingestion to catch data quality issues before they reach the ticker.
 * Checks: year/era consistency, ticker product year vs issue year, quarantine enforcement, cover year alignment.
 * This script DOES delete confirmed bad entries. It NEVER writes to comic_market_instrument_grade_prices or pf_price_history.
 */
const pg = require('pg');
const fs = require('fs');
const path = require('path');
const { resolveProductionAge } = require('../../canonical/era_definitions_cjs.cjs');

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 5
});

async function run() {
  console.log('=== DATA INTEGRITY GUARD ===\n');
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const report = { generated: new Date().toISOString(), checks: {}, actions: {} };
  let totalFixed = 0;

  // ── CHECK 1: Year/era consistency across all pp_issues ──────────────────
  console.log('CHECK 1 — Year/era consistency...');
  const { rows: allIssues } = await pool.query(`
    SELECT id, issue_number, year, publication_era FROM pp_issues
    WHERE year IS NOT NULL AND publication_era IS NOT NULL
  `);

  const eraWrong = [];
  for (const issue of allIssues) {
    const expected = resolveProductionAge(issue.year);
    if (expected !== issue.publication_era) {
      eraWrong.push({ id: issue.id, issue_number: issue.issue_number, year: issue.year, current: issue.publication_era, expected });
    }
  }

  if (eraWrong.length > 0) {
    console.log(`  Found ${eraWrong.length} era mismatches — fixing...`);
    for (const issue of eraWrong) {
      await pool.query(`UPDATE pp_issues SET publication_era = $1 WHERE id = $2`, [issue.expected, issue.id]);
      console.log(`  FIXED #${issue.issue_number} (${issue.year}): ${issue.current} → ${issue.expected}`);
    }
    totalFixed += eraWrong.length;
  } else {
    console.log(`  OK — all ${allIssues.length} issues have correct era`);
  }
  report.checks.era_consistency = { checked: allIssues.length, mismatches: eraWrong.length, fixed: eraWrong.length };

  // ── CHECK 2: Ticker product year vs issue year (reprint detection) ────────
  console.log('\nCHECK 2 — Ticker product year vs issue year (reprint detection)...');
  const { rows: yearMismatches } = await pool.query(`
    SELECT e.entry_id, w.name as work_name, i.issue_number, i.year as issue_year,
           v.product_name, i.publication_era,
           (SUBSTRING(v.product_name FROM '\\((\\d{4})\\)$'))::int as product_year
    FROM hammer_queue_entries e
    JOIN comic_instrument_market_artifacts v ON v.id = e.asset_id
    JOIN pp_issues i ON i.id = v.issue_id
    JOIN pp_series w ON w.id = i.work_id
    WHERE (v.product_name ~ '\\((\\d{4})\\)$')
      AND (SUBSTRING(v.product_name FROM '\\((\\d{4})\\)$'))::int - i.year > 5
  `);

  if (yearMismatches.length > 0) {
    console.log(`  Found ${yearMismatches.length} reprint mismatches — removing from ticker...`);
    yearMismatches.forEach(r => {
      console.log(`  REMOVING [${r.publication_era}] "${r.work_name} #${r.issue_number}" issue_yr=${r.issue_year} product_yr=${r.product_year}`);
    });
    const ids = yearMismatches.map(r => r.entry_id);
    const { rowCount } = await pool.query(`DELETE FROM hammer_queue_entries WHERE entry_id = ANY($1)`, [ids]);
    console.log(`  Removed ${rowCount} entries`);
    totalFixed += rowCount;
    report.actions.reprint_purge = { count: rowCount };
  } else {
    console.log('  OK — no reprint mismatches in ticker');
  }
  report.checks.reprint_detection = { mismatches: yearMismatches.length };

  // ── CHECK 3: Quarantine enforcement — no quarantined variants in ticker ───
  console.log('\nCHECK 3 — Quarantine enforcement...');
  const { rows: quarantineLeaks } = await pool.query(`
    SELECT e.entry_id, v.variant_key, v.quarantine_reason, v.product_name
    FROM hammer_queue_entries e
    JOIN comic_instrument_market_artifacts v ON v.id = e.asset_id
    WHERE v.quarantined = true
  `);

  if (quarantineLeaks.length > 0) {
    console.log(`  Found ${quarantineLeaks.length} quarantined variants in ticker — removing...`);
    quarantineLeaks.forEach(r => console.log(`  REMOVING ${r.variant_key} (${r.quarantine_reason}): ${r.product_name}`));
    const ids = quarantineLeaks.map(r => r.entry_id);
    await pool.query(`DELETE FROM hammer_queue_entries WHERE entry_id = ANY($1)`, [ids]);
    totalFixed += quarantineLeaks.length;
  } else {
    console.log('  OK — no quarantined variants in ticker');
  }
  report.checks.quarantine_enforcement = { leaked: quarantineLeaks.length };

  // ── CHECK 4: Duplicate asset_id entries in ticker ────────────────────────
  console.log('\nCHECK 4 — Duplicate ticker entries...');
  const { rows: dupes } = await pool.query(`
    SELECT asset_id, array_agg(entry_id ORDER BY entry_id) as ids
    FROM hammer_queue_entries
    GROUP BY asset_id HAVING COUNT(*) > 1
  `);

  if (dupes.length > 0) {
    console.log(`  Found ${dupes.length} duplicate asset_ids — keeping first, removing rest...`);
    let dupeCount = 0;
    for (const d of dupes) {
      const toRemove = d.ids.slice(1);
      await pool.query(`DELETE FROM hammer_queue_entries WHERE entry_id = ANY($1)`, [toRemove]);
      dupeCount += toRemove.length;
    }
    console.log(`  Removed ${dupeCount} duplicate entries`);
    totalFixed += dupeCount;
    report.actions.duplicate_purge = { removed: dupeCount };
  } else {
    console.log('  OK — no duplicate entries');
  }
  report.checks.duplicates = { found: dupes.length };

  // ── CHECK 5: Null/zero pricing in ticker ────────────────────────────────
  console.log('\nCHECK 5 — Null/zero pricing...');
  const { rows: nullPricing } = await pool.query(`
    SELECT e.entry_id FROM hammer_queue_entries e
    WHERE e.pricing_snapshot IS NULL
       OR (e.pricing_snapshot->>'fmv_cents') IS NULL
       OR (e.pricing_snapshot->>'fmv_cents')::int = 0
  `);

  if (nullPricing.length > 0) {
    const ids = nullPricing.map(r => r.entry_id);
    await pool.query(`DELETE FROM hammer_queue_entries WHERE entry_id = ANY($1)`, [ids]);
    console.log(`  Removed ${nullPricing.length} null/zero pricing entries`);
    totalFixed += nullPricing.length;
  } else {
    console.log('  OK — no null/zero pricing');
  }
  report.checks.null_pricing = { removed: nullPricing.length };

  // ── CHECK 6: Low-price sentinel for old eras ────────────────────────────
  console.log('\nCHECK 6 — Low-price sentinel for pre-1984 eras (< $40)...');
  const { rows: lowPrice } = await pool.query(`
    SELECT e.entry_id, w.name, i.issue_number, i.year, i.publication_era,
           v.product_name, (e.pricing_snapshot->>'fmv_cents')::int as cents
    FROM hammer_queue_entries e
    JOIN comic_instrument_market_artifacts v ON v.id = e.asset_id
    JOIN pp_issues i ON i.id = v.issue_id
    JOIN pp_series w ON w.id = i.work_id
    WHERE i.publication_era IN ('silver','bronze','atomic','golden','platinum')
      AND (e.pricing_snapshot->>'fmv_cents')::int < 4000
    ORDER BY (e.pricing_snapshot->>'fmv_cents')::int ASC
  `);

  console.log(`  ${lowPrice.length} old-era entries under $40 (review only — not auto-removed):`);
  lowPrice.forEach(r => {
    console.log(`  REVIEW [${r.publication_era}] $${(r.cents/100).toFixed(2).padStart(8)} "${r.name} #${r.issue_number}" (${r.year}) → "${r.product_name}"`);
  });
  report.checks.low_price_sentinel = { count: lowPrice.length, entries: lowPrice.map(r => ({ era: r.publication_era, price: `$${(r.cents/100).toFixed(2)}`, issue: `${r.name} #${r.issue_number} (${r.year})`, product: r.product_name })) };

  // ── CHECK 7: Cover evidence linked to quarantined variants (shouldn't display) ──
  console.log('\nCHECK 7 — Cover evidence on quarantined variants...');
  const { rows: quarantinedCovers } = await pool.query(`
    SELECT v.variant_key, v.quarantine_reason, ce.image_url, ce.image_source
    FROM pf_cover_evidence ce
    JOIN comic_instrument_market_artifacts v ON v.id = ce.variant_id
    WHERE v.quarantined = true
    LIMIT 20
  `);
  console.log(`  ${quarantinedCovers.length} cover evidence entries on quarantined variants (informational — covers not displayed for these)`);
  quarantinedCovers.forEach(r => console.log(`  ${r.variant_key} (${r.quarantine_reason}): ${r.image_url?.slice(0, 60)}`));
  report.checks.cover_evidence_quarantine = { count: quarantinedCovers.length };

  // ── CHECK 8: Grade ladder anomalies ─────────────────────────────────────
  // Detects two pathologies:
  //   (a) Inversions: a numerically higher grade priced LOWER than a lower grade
  //   (b) Extreme jumps: adjacent grade price ratio > 10x (indicates bad upstream data)
  // Informational only — no auto-fix, but feeds quarantine candidates for SOV-ANCHOR spread.
  console.log('\nCHECK 8 — Grade ladder anomalies (inversions + extreme jumps)...');
  const { rows: ladderAnomalies } = await pool.query(`
    WITH grade_pairs AS (
      SELECT
        g1.variant_id,
        g1.grade AS grade_low,
        g1.price_cents AS price_low,
        g2.grade AS grade_high,
        g2.price_cents AS price_high,
        g2.price_cents::numeric / NULLIF(g1.price_cents, 0) AS ratio_high_to_low
      FROM comic_market_instrument_grade_prices g1
      JOIN comic_market_instrument_grade_prices g2
        ON g2.variant_id = g1.variant_id
        AND g2.grade::numeric > g1.grade::numeric
        AND g1.grade != 'RAW' AND g2.grade != 'RAW'
        AND g1.price_cents > 0 AND g2.price_cents > 0
      WHERE g1.grade ~ '^[0-9]' AND g2.grade ~ '^[0-9]'
    )
    SELECT
      gp.variant_id,
      v.variant_key,
      pi.product_name,
      pi.year,
      gp.grade_low, gp.price_low,
      gp.grade_high, gp.price_high,
      gp.ratio_high_to_low::numeric(10,2) AS ratio,
      CASE
        WHEN gp.ratio_high_to_low < 0.5 THEN 'inversion'
        WHEN gp.ratio_high_to_low > 10   THEN 'extreme_jump'
      END AS anomaly_type
    FROM grade_pairs gp
    JOIN comic_instrument_market_artifacts v ON v.id = gp.variant_id
    JOIN pp_issues pi ON pi.id = v.issue_id
    WHERE gp.ratio_high_to_low < 0.5 OR gp.ratio_high_to_low > 10
    ORDER BY ABS(LN(gp.ratio_high_to_low)) DESC
    LIMIT 20
  `);
  const inversions = ladderAnomalies.filter(r => r.anomaly_type === 'inversion').length;
  const extremeJumps = ladderAnomalies.filter(r => r.anomaly_type === 'extreme_jump').length;
  console.log(`  ${ladderAnomalies.length} grade ladder anomalies (${inversions} inversions, ${extremeJumps} extreme jumps — informational)`);
  ladderAnomalies.forEach(r => {
    const tag = r.anomaly_type === 'inversion' ? '[INV]' : '[JUMP]';
    console.log(`  ${tag} ${r.product_name} (${r.year}) key:${r.variant_key} | ${r.grade_low}:$${(r.price_low/100).toFixed(0)} → ${r.grade_high}:$${(r.price_high/100).toFixed(0)} (${r.ratio}x)`);
  });
  report.checks.grade_ladder_anomalies = {
    total: ladderAnomalies.length,
    inversions,
    extreme_jumps: extremeJumps,
    samples: ladderAnomalies.slice(0, 5).map(r => ({
      product_name: r.product_name,
      year: r.year,
      variant_key: r.variant_key,
      anomaly_type: r.anomaly_type,
      grade_low: r.grade_low,
      price_low: r.price_low,
      grade_high: r.grade_high,
      price_high: r.price_high,
      ratio: parseFloat(r.ratio),
    })),
  };

  // ── CHECK 9: Series identity collapse — product_name year vs issue year ──
  // product_name encodes the real publication year in trailing (YYYY).
  // If this diverges from issue.year by >10y, the series title was normalized
  // too aggressively and different series got merged (e.g. "Immortal Thor" → "Thor").
  // These variants show wrong creators and wrong covers. Flag them loudly.
  console.log('\nCHECK 9 — Series identity collapse (product year vs issue year)...');
  const { rows: yearDiverged } = await pool.query(`
    SELECT
      v.id, v.product_name, v.asset_class, v.variant_key,
      i.year as issue_year, i.publication_era,
      CAST(substring(v.product_name FROM '\\((\\d{4})\\)\\s*$') AS INTEGER) as product_year,
      ABS(CAST(substring(v.product_name FROM '\\((\\d{4})\\)\\s*$') AS INTEGER) - i.year) as year_gap,
      ce.image_url IS NOT NULL as has_cover
    FROM comic_instrument_market_artifacts v
    JOIN pp_issues i ON i.id = v.issue_id
    LEFT JOIN pf_cover_evidence ce ON ce.variant_id = v.id
    WHERE substring(v.product_name FROM '\\((\\d{4})\\)\\s*$') IS NOT NULL
      AND ABS(CAST(substring(v.product_name FROM '\\((\\d{4})\\)\\s*$') AS INTEGER) - i.year) > 10
    ORDER BY year_gap DESC
    LIMIT 25
  `);
  const withCovers = yearDiverged.filter(r => r.has_cover).length;
  if (yearDiverged.length > 0) {
    console.log(`  ⚠ ${yearDiverged.length} year-diverged variants found (${withCovers} have covers that are likely wrong)`);
    yearDiverged.slice(0, 10).forEach(r => {
      const coverTag = r.has_cover ? '[COVER]' : '[no-cover]';
      console.log(`  ${coverTag} ${r.product_name} | issue_year:${r.issue_year} | gap:${r.year_gap}y | ${r.asset_class}`);
    });
    if (yearDiverged.length > 10) console.log(`  ... and ${yearDiverged.length - 10} more`);
  } else {
    console.log('  OK — no year-diverged variants');
  }
  report.checks.series_identity_collapse = {
    total: yearDiverged.length,
    with_wrong_covers: withCovers,
    samples: yearDiverged.slice(0, 5).map(r => ({
      product_name: r.product_name, issue_year: r.issue_year,
      product_year: r.product_year, year_gap: r.year_gap, asset_class: r.asset_class,
      has_cover: r.has_cover,
    })),
  };

  // ── CHECK 10: Census year mismatch — census linked to wrong era issue ────
  // The census linker matches by series slug + issue number only.
  // ingestion_notes carries the real publication year (year=YYYY).
  // If that year diverges from pp_issues.year by >5y, the census data belongs
  // to a different series relaunch, not the issue it is currently linked to.
  // Classic trigger: "Thor" slug captures all Thor relaunches (2007, 2014, 2018, etc.)
  // which link to the 1966 silver-age pp_issues records when CGC/series slug matches.
  console.log('\nCHECK 10 — Census year mismatch (census linked to wrong era issue)...');
  const { rows: censusMislinked } = await pool.query(`
    SELECT
      ics.series_slug,
      ics.issue_label,
      ics.pf_issue_id,
      i.year AS issue_year,
      i.publication_era,
      CAST(substring(ics.ingestion_notes FROM 'year=([0-9]{4})') AS INTEGER) AS census_year,
      ABS(
        CAST(substring(ics.ingestion_notes FROM 'year=([0-9]{4})') AS INTEGER)
        - i.year
      ) AS year_gap,
      COUNT(ics.id) AS row_count
    FROM issue_census_snapshots ics
    JOIN pp_issues i ON i.id = ics.pf_issue_id
    WHERE ics.pf_issue_id IS NOT NULL
      AND ics.ingestion_notes LIKE '%year=%'
      AND substring(ics.ingestion_notes FROM 'year=([0-9]{4})') IS NOT NULL
      AND ABS(
        CAST(substring(ics.ingestion_notes FROM 'year=([0-9]{4})') AS INTEGER)
        - i.year
      ) > 5
    GROUP BY ics.series_slug, ics.issue_label, ics.pf_issue_id,
             i.year, i.publication_era,
             CAST(substring(ics.ingestion_notes FROM 'year=([0-9]{4})') AS INTEGER)
    ORDER BY row_count DESC
    LIMIT 30
  `);
  const censusMislinkedTotal = censusMislinked.reduce((s, r) => s + parseInt(r.row_count, 10), 0);
  if (censusMislinked.length > 0) {
    console.log(`  ⚠ ${censusMislinked.length} issue groups with census year mismatch (${censusMislinkedTotal} total rows)`);
    console.log(`    Run: node cgcCensusLinker.cjs --clear-mislinked to unlink`);
    censusMislinked.slice(0, 8).forEach(r =>
      console.log(`  ${r.series_slug} #${r.issue_label} censusYear:${r.census_year} issueYear:${r.issue_year} (gap:${r.year_gap}y) rows:${r.row_count}`)
    );
  } else {
    console.log('  OK — all linked census rows have matching publication years');
  }
  report.checks.census_year_mismatch = {
    mislinked_groups: censusMislinked.length,
    total_mislinked_rows: censusMislinkedTotal,
    samples: censusMislinked.slice(0, 5).map(r => ({
      series_slug: r.series_slug, issue_label: r.issue_label,
      census_year: r.census_year, issue_year: r.issue_year,
      year_gap: r.year_gap, row_count: r.row_count,
    })),
  };

  // ── FINAL SUMMARY ────────────────────────────────────────────────────────
  const { rows: finalCount } = await pool.query(`SELECT COUNT(*) FROM hammer_queue_entries`);
  const { rows: eraBreakdown } = await pool.query(`
    SELECT i.publication_era, COUNT(*) as cnt,
           ROUND(AVG((e.pricing_snapshot->>'fmv_cents')::int)/100.0, 0) as avg_price
    FROM hammer_queue_entries e
    JOIN comic_instrument_market_artifacts v ON v.id = e.asset_id
    JOIN pp_issues i ON i.id = v.issue_id
    GROUP BY i.publication_era
    ORDER BY CASE i.publication_era
      WHEN 'platinum' THEN 1 WHEN 'golden' THEN 2 WHEN 'atomic' THEN 3
      WHEN 'silver' THEN 4 WHEN 'bronze' THEN 5 WHEN 'copper' THEN 6
      WHEN 'modern' THEN 7 WHEN 'postmodern' THEN 8 WHEN 'independent' THEN 9 ELSE 10 END
  `);

  console.log(`\n=== GUARD COMPLETE — ${totalFixed} issues fixed ===`);
  console.log(`Final ticker: ${finalCount[0].count} entries`);
  eraBreakdown.forEach(r => console.log(`  ${(r.publication_era||'null').padEnd(14)} count:${String(r.cnt).padStart(4)}  avg:$${r.avg_price}`));

  report.summary = { total_fixed: totalFixed, final_ticker_count: parseInt(finalCount[0].count), era_breakdown: eraBreakdown };
  const reportPath = path.join('reports', `integrity_guard_${today}.json`);
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`\nReport: ${reportPath}`);

  await pool.end();
}

run().catch(e => { console.error('GUARD ERROR:', e.message); process.exit(1); });
