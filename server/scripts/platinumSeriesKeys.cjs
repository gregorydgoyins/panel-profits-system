'use strict';

const pg = require('pg');

const pool = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });

function slugify(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function getPlatinumSeries() {
  const client = await pool.connect();
  try {
    const { rows } = await client.query(`
      SELECT DISTINCT name, series_start_year
      FROM pp_series
      WHERE origin_era = 'platinum'
      ORDER BY name
    `);

    const seen = new Set();
    const series = [];
    for (const row of rows) {
      const key = slugify(row.name);
      if (!seen.has(key)) {
        seen.add(key);
        series.push({
          seriesKey: key,
          displayName: row.name,
          seriesStartYear: row.series_start_year,
        });
      }
    }
    return series;
  } finally {
    client.release();
  }
}

function buildQueryVariants(seriesName) {
  return [
    `"${seriesName}" CGC sold`,
    `"${seriesName}" CBCS sold`,
    `"${seriesName}" PGX sold`,
    `"${seriesName}" graded auction`,
    `"${seriesName}" CGC heritage`,
    `"${seriesName}" CGC sold ebay`,
  ];
}

module.exports = { getPlatinumSeries, buildQueryVariants, slugify };

if (require.main === module) {
  getPlatinumSeries()
    .then((series) => {
      console.log(`\nPlatinum Series (${series.length} distinct):\n`);
      const col1 = 'Series Key'.padEnd(35);
      const col2 = 'Display Name'.padEnd(35);
      const col3 = 'Start Year';
      console.log(`${col1} ${col2} ${col3}`);
      console.log('-'.repeat(80));
      for (const s of series) {
        console.log(
          `${s.seriesKey.padEnd(35)} ${s.displayName.padEnd(35)} ${s.seriesStartYear || 'N/A'}`
        );
      }
    })
    .catch(console.error)
    .finally(() => pool.end());
}
