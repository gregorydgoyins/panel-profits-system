'use strict';

const pg = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });

async function deduplicateStaging(client) {
  console.log('Running deduplication...');

  // Find duplicate groups
  const { rows: dupeGroups } = await client.query(`
    SELECT normalized_series_key, issue_number, grade, sale_date,
           array_agg(id ORDER BY LENGTH(COALESCE(raw_title, '')) DESC) AS ids
    FROM platinum_pricing_staging
    WHERE validation_status NOT IN ('rejected', 'duplicate')
    GROUP BY normalized_series_key, issue_number, grade, sale_date
    HAVING COUNT(*) > 1
  `);

  let dupeCount = 0;
  for (const group of dupeGroups) {
    const idsToMark = group.ids.slice(1); // keep first (longest title), mark rest duplicate
    if (idsToMark.length > 0) {
      await client.query(
        `UPDATE platinum_pricing_staging SET validation_status = 'duplicate' WHERE id = ANY($1)`,
        [idsToMark]
      );
      dupeCount += idsToMark.length;
    }
  }
  console.log(`  Marked ${dupeCount} rows as duplicate.`);
  return dupeCount;
}

function median(values) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

async function main() {
  console.log('=== PLATINUM QC REPORT ===\n');

  const client = await pool.connect();

  try {
    // Step 1: Deduplication
    const dupeCount = await deduplicateStaging(client);

    // Step 2: Aggregate stats
    const { rows: countRows } = await client.query(`
      SELECT
        COUNT(*) FILTER (WHERE TRUE) AS total,
        COUNT(*) FILTER (WHERE validation_status = 'unverified') AS unverified,
        COUNT(*) FILTER (WHERE validation_status = 'needs_year_validation') AS needs_year,
        COUNT(*) FILTER (WHERE validation_status = 'rejected') AS rejected,
        COUNT(*) FILTER (WHERE validation_status = 'duplicate') AS duplicate,
        COUNT(*) FILTER (WHERE validation_status = 'verified') AS verified
      FROM platinum_pricing_staging
    `);
    const counts = countRows[0];

    // Source distribution
    const { rows: sourceRows } = await client.query(`
      SELECT source, COUNT(*) AS cnt
      FROM platinum_pricing_staging
      WHERE validation_status NOT IN ('rejected', 'duplicate')
      GROUP BY source ORDER BY cnt DESC
    `);
    const sourceDistribution = {};
    for (const r of sourceRows) sourceDistribution[r.source || 'unknown'] = parseInt(r.cnt);

    // Artifact format distribution
    const { rows: formatRows } = await client.query(`
      SELECT artifact_format, COUNT(*) AS cnt
      FROM platinum_pricing_staging
      WHERE validation_status NOT IN ('rejected', 'duplicate')
      GROUP BY artifact_format ORDER BY cnt DESC
    `);
    const formatDistribution = {};
    for (const r of formatRows) formatDistribution[r.artifact_format || 'unknown'] = parseInt(r.cnt);

    // Series coverage
    const { rows: coverageRows } = await client.query(`
      SELECT normalized_series_key,
             COUNT(*) AS row_count,
             COUNT(DISTINCT issue_number) AS distinct_issues
      FROM platinum_pricing_staging
      WHERE validation_status NOT IN ('rejected', 'duplicate')
      GROUP BY normalized_series_key ORDER BY row_count DESC
    `);
    const seriesCoverage = coverageRows.map((r) => ({
      series_key: r.normalized_series_key,
      row_count: parseInt(r.row_count),
      distinct_issues: parseInt(r.distinct_issues),
    }));

    // Write summary report
    const summary = {
      generated_at: new Date().toISOString(),
      total_rows_harvested: parseInt(counts.total),
      rows_unverified: parseInt(counts.unverified),
      rows_verified: parseInt(counts.verified),
      rows_needs_year_validation: parseInt(counts.needs_year),
      rows_rejected: parseInt(counts.rejected),
      rows_duplicate: dupeCount,
      source_distribution: sourceDistribution,
      artifact_format_distribution: formatDistribution,
      series_coverage: seriesCoverage,
    };

    const summaryPath = path.join(process.cwd(), 'reports', 'platinum_sales_discovery_summary.json');
    fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));
    console.log(`\nSummary report: ${summaryPath}`);

    // Write CSV
    const { rows: csvRows } = await client.query(`
      SELECT normalized_series_key, raw_title, issue_number, publication_year,
             grade, sale_price_cents, sale_date, source, artifact_format,
             validation_status, provenance_url
      FROM platinum_pricing_staging
      WHERE validation_status NOT IN ('rejected', 'duplicate')
      ORDER BY normalized_series_key, issue_number, grade
    `);

    const csvHeader = 'normalized_series_key,raw_title,issue_number,publication_year,grade,sale_price_cents,sale_date,source,artifact_format,validation_status,provenance_url';
    const csvLines = csvRows.map((r) => {
      const esc = (v) => {
        if (v === null || v === undefined) return '';
        const s = String(v).replace(/"/g, '""');
        return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s}"` : s;
      };
      return [
        esc(r.normalized_series_key), esc(r.raw_title), esc(r.issue_number),
        esc(r.publication_year), esc(r.grade), esc(r.sale_price_cents),
        esc(r.sale_date), esc(r.source), esc(r.artifact_format),
        esc(r.validation_status), esc(r.provenance_url),
      ].join(',');
    });

    const csvPath = path.join(process.cwd(), 'reports', 'platinum_sales_discovery_issues.csv');
    fs.writeFileSync(csvPath, [csvHeader, ...csvLines].join('\n'));
    console.log(`Issues CSV: ${csvPath} (${csvRows.length} rows)`);

    // Quality report — ladder viability
    const { rows: issueStats } = await client.query(`
      SELECT normalized_series_key, issue_number,
             COUNT(DISTINCT grade) AS distinct_grades,
             COUNT(*) AS distinct_sales,
             ARRAY_AGG(DISTINCT grade) AS grades,
             STDDEV(sale_price_cents) AS price_stddev,
             AVG(sale_price_cents) AS price_avg
      FROM platinum_pricing_staging
      WHERE validation_status NOT IN ('rejected', 'duplicate')
        AND grade IS NOT NULL
      GROUP BY normalized_series_key, issue_number
    `);

    const ladderViability = issueStats.map((r) => ({
      series_key: r.normalized_series_key,
      issue_number: r.issue_number,
      distinct_grades: parseInt(r.distinct_grades),
      distinct_sales: parseInt(r.distinct_sales),
      grades_seen: r.grades,
      viable: parseInt(r.distinct_grades) >= 2 || parseInt(r.distinct_sales) >= 2,
    }));

    const viableCount = ladderViability.filter((v) => v.viable).length;

    // Median spread calculation
    const spreads = issueStats
      .filter((r) => r.price_avg && r.price_stddev)
      .map((r) => parseFloat(r.price_stddev) / parseFloat(r.price_avg));
    const medianSpread = median(spreads);

    // Unique issues count
    const { rows: uniqueIssueRows } = await client.query(`
      SELECT COUNT(DISTINCT (normalized_series_key, issue_number)) AS unique_issues
      FROM platinum_pricing_staging
      WHERE validation_status NOT IN ('rejected', 'duplicate')
    `);

    // 2+ grades count
    const issuesWith2PlusGrades = issueStats.filter((r) => parseInt(r.distinct_grades) >= 2).length;

    // Sale frequency (avg sales per issue)
    const saleFrequency = issueStats.length > 0
      ? issueStats.reduce((sum, r) => sum + parseInt(r.distinct_sales), 0) / issueStats.length
      : 0;

    const qualityReport = {
      generated_at: new Date().toISOString(),
      total_unique_issues: parseInt(uniqueIssueRows[0].unique_issues || 0),
      issues_with_2plus_grades: issuesWith2PlusGrades,
      median_spread_by_issue: parseFloat(medianSpread.toFixed(4)),
      sale_frequency: parseFloat(saleFrequency.toFixed(2)),
      artifact_format_distribution: formatDistribution,
      source_distribution: sourceDistribution,
      viable_issues: viableCount,
      total_issues_evaluated: ladderViability.length,
      ladder_viability: ladderViability,
    };

    const qualityPath = path.join(process.cwd(), 'reports', 'platinum_pricing_quality_report.json');
    fs.writeFileSync(qualityPath, JSON.stringify(qualityReport, null, 2));
    console.log(`Quality report: ${qualityPath}`);

    console.log('\n=== QC SUMMARY ===');
    console.log(`  Total rows in staging:   ${counts.total}`);
    console.log(`  Non-rejected, clean:     ${csvRows.length}`);
    console.log(`  Viable issues (ladder):  ${viableCount} of ${ladderViability.length}`);
    console.log(`  Sources: ${JSON.stringify(sourceDistribution)}`);
    console.log('\nAll three report files written successfully.');
  } finally {
    client.release();
  }

  process.exit(0);
}

main().catch((err) => {
  console.error('Fatal:', err);
  process.exit(1);
});
