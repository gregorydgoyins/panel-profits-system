'use strict';

const pg = require('pg');

const pool = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });

const REPRINT_PUBLISHERS = ['fantagraphics', 'taschen', 'dover', 'idw', 'kitchen sink', 'drawn & quarterly'];

function resolveYearFromTitle(title) {
  const m = (title || '').match(/\b(189\d|190\d|191\d|192\d|193[0-7])\b/);
  return m ? parseInt(m[1]) : null;
}

function isModernReprint(title) {
  const t = (title || '').toLowerCase();
  return REPRINT_PUBLISHERS.some((p) => t.includes(p));
}

async function main() {
  console.log('=== PLATINUM YEAR RESOLVER ===');
  console.log('Resolving publication years for unresolved staging rows.\n');

  const client = await pool.connect();
  try {
    const { rows: unresolved } = await client.query(`
      SELECT id, normalized_series_key, raw_title, issue_number
      FROM platinum_pricing_staging
      WHERE publication_year IS NULL AND validation_status != 'rejected'
    `);

    console.log(`Found ${unresolved.length} rows needing year resolution.`);

    const stats = { processed: 0, resolved: 0, needs_validation: 0, rejected: 0 };

    for (const row of unresolved) {
      stats.processed++;

      // Check for modern reprint
      if (isModernReprint(row.raw_title)) {
        await client.query(
          `UPDATE platinum_pricing_staging SET validation_status = 'rejected' WHERE id = $1`,
          [row.id]
        );
        stats.rejected++;
        continue;
      }

      // Step 1: regex on title
      let pubYear = resolveYearFromTitle(row.raw_title);

      // Step 2: DB lookup via pp_issues
      if (!pubYear && row.issue_number) {
        const { rows: issueRows } = await client.query(
          `SELECT i.year FROM pp_issues i
           JOIN pp_series w ON w.id = i.work_id
           WHERE w.origin_era = 'platinum'
             AND i.issue_number = $1
           LIMIT 1`,
          [row.issue_number]
        );
        if (issueRows.length > 0 && issueRows[0].year) {
          pubYear = issueRows[0].year;
        }
      }

      if (pubYear) {
        if (pubYear >= 1938) {
          await client.query(
            `UPDATE platinum_pricing_staging SET publication_year = $1, validation_status = 'rejected' WHERE id = $2`,
            [pubYear, row.id]
          );
          stats.rejected++;
        } else {
          await client.query(
            `UPDATE platinum_pricing_staging SET publication_year = $1 WHERE id = $2`,
            [pubYear, row.id]
          );
          stats.resolved++;
        }
      } else {
        await client.query(
          `UPDATE platinum_pricing_staging SET validation_status = 'needs_year_validation' WHERE id = $1`,
          [row.id]
        );
        stats.needs_validation++;
      }
    }

    // Hard filter: any row that somehow got pub_year >= 1938 without rejected status
    const { rowCount } = await client.query(`
      UPDATE platinum_pricing_staging
      SET validation_status = 'rejected'
      WHERE publication_year >= 1938 AND validation_status != 'rejected'
    `);
    if (rowCount > 0) {
      console.log(`  [HARD FILTER] Rejected ${rowCount} additional rows with pub_year >= 1938`);
      stats.rejected += rowCount;
    }

    console.log('\n=== YEAR RESOLUTION SUMMARY ===');
    console.log(`  Processed:             ${stats.processed}`);
    console.log(`  Resolved:              ${stats.resolved}`);
    console.log(`  Needs year validation: ${stats.needs_validation}`);
    console.log(`  Rejected:              ${stats.rejected}`);

    // Verify guard rail
    const { rows: leaks } = await client.query(`
      SELECT COUNT(*) FROM platinum_pricing_staging
      WHERE publication_year >= 1938 AND validation_status != 'rejected'
    `);
    const leakCount = parseInt(leaks[0].count);
    if (leakCount > 0) {
      console.error(`\nERROR: ${leakCount} rows with pub_year >= 1938 are NOT rejected. Guard rail failed.`);
      process.exit(1);
    } else {
      console.log('\n  Guard rail OK: zero non-rejected rows with pub_year >= 1938');
    }
  } finally {
    client.release();
  }

  process.exit(0);
}

main().catch((err) => {
  console.error('Fatal:', err);
  process.exit(1);
});
