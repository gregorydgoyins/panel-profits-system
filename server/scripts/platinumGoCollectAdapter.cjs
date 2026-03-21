'use strict';

const pg = require('pg');
const { getPlatinumSeries, slugify } = require('./platinumSeriesKeys.cjs');

const pool = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });
const GOCOLLECT_API_KEY = process.env.GOCOLLECT_API_KEY;
const BASE_URL = 'https://api.gocollect.com/api';

const REPRINT_PUBLISHERS = ['fantagraphics', 'taschen', 'dover', 'idw', 'kitchen sink'];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function gcGet(path) {
  const url = `${BASE_URL}${path}`;
  const resp = await fetch(url, {
    headers: { 'Authorization': `Bearer ${GOCOLLECT_API_KEY}`, 'Accept': 'application/json' },
  });
  if (resp.status === 404) return null;
  if (!resp.ok) throw new Error(`GoCollect API ${resp.status}: ${path}`);
  return resp.json();
}

function normalizeGrade(raw) {
  if (!raw) return null;
  const m = String(raw).match(/(\d+\.?\d*)/);
  return m ? m[1] : null;
}

function detectGrader(raw) {
  const s = (raw || '').toUpperCase();
  if (s.includes('CGC')) return 'CGC';
  if (s.includes('CBCS')) return 'CBCS';
  if (s.includes('PGX')) return 'PGX';
  return null;
}

function resolveYearFromTitle(title) {
  const m = (title || '').match(/\b(189\d|190\d|191\d|192\d|193[0-7])\b/);
  return m ? parseInt(m[1]) : null;
}

function isModernReprint(title) {
  const t = (title || '').toLowerCase();
  return REPRINT_PUBLISHERS.some((p) => t.includes(p));
}

async function resolveYearFromDB(client, issueNumber) {
  if (!issueNumber) return null;
  const { rows } = await client.query(
    `SELECT i.year FROM pp_issues i
     JOIN pp_series w ON w.id = i.work_id
     WHERE w.origin_era = 'platinum' AND i.issue_number = $1 LIMIT 1`,
    [issueNumber]
  );
  return rows.length > 0 ? rows[0].year : null;
}

async function main() {
  console.log('=== PLATINUM GOCOLLECT ADAPTER ===');

  if (!GOCOLLECT_API_KEY) {
    console.error('ERROR: GOCOLLECT_API_KEY not set');
    process.exit(1);
  }

  const series = await getPlatinumSeries();
  const client = await pool.connect();

  const stats = {
    searched: 0,
    candidates: 0,
    inserted: 0,
    rejected_no_grader: 0,
    rejected_no_price: 0,
    rejected_year: 0,
    rejected_reprint: 0,
    api_errors: 0,
  };

  try {
    for (const s of series) {
      console.log(`\n[${s.seriesKey}] Searching GoCollect for: ${s.displayName}`);
      stats.searched++;

      let searchData;
      try {
        searchData = await gcGet(`/search?q=${encodeURIComponent(s.displayName)}&key=${GOCOLLECT_API_KEY}`);
        await sleep(1000);
      } catch (err) {
        console.warn(`  Search error: ${err.message}`);
        stats.api_errors++;
        continue;
      }

      const candidates = (searchData?.results || searchData?.comics || searchData?.data || []).filter((r) => {
        const name = (r.name || r.title || r.comic_name || '').toLowerCase();
        return name.includes(s.displayName.toLowerCase().slice(0, 6));
      });

      console.log(`  ${candidates.length} candidates found`);
      stats.candidates += candidates.length;

      for (const comic of candidates.slice(0, 5)) {
        const comicId = comic.id || comic.comic_id;
        const comicName = comic.name || comic.title || comic.comic_name;
        const issueNum = comic.issue_number || comic.issue;

        if (!comicId) continue;

        let marketData;
        try {
          marketData = await gcGet(
            `/market-data?comic=${encodeURIComponent(comicName || s.displayName)}&issue=${encodeURIComponent(issueNum || '')}&key=${GOCOLLECT_API_KEY}`
          );
          await sleep(1000);
        } catch (err) {
          console.warn(`  Market data error for ID ${comicId}: ${err.message}`);
          stats.api_errors++;
          continue;
        }

        const salesList = marketData?.sales || marketData?.recent_sales || marketData?.data || [];

        for (const sale of salesList) {
          const grader = detectGrader(sale.grader || sale.certifier || comicName);
          if (!grader) { stats.rejected_no_grader++; continue; }

          const rawPrice = sale.price || sale.sale_price || sale.hammer_price;
          if (!rawPrice) { stats.rejected_no_price++; continue; }
          const priceCents = Math.round(parseFloat(String(rawPrice).replace(/[^0-9.]/g, '')) * 100);
          if (isNaN(priceCents) || priceCents <= 0) { stats.rejected_no_price++; continue; }

          const grade = normalizeGrade(sale.grade || sale.condition);
          const saleDate = sale.date || sale.sale_date;
          const rawTitle = comicName || s.displayName;
          const issueNumber = sale.issue_number || issueNum;

          if (isModernReprint(rawTitle)) { stats.rejected_reprint++; continue; }

          let pubYear = resolveYearFromTitle(rawTitle);
          if (!pubYear) pubYear = await resolveYearFromDB(client, issueNumber);

          let validationStatus = 'unverified';
          if (pubYear === null) {
            validationStatus = 'needs_year_validation';
          } else if (pubYear >= 1938) {
            stats.rejected_year++;
            continue;
          }

          const provenanceUrl = sale.url || sale.listing_url || `https://gocollect.com/comics/${comicId}`;

          try {
            await client.query(
              `INSERT INTO platinum_pricing_staging
                 (normalized_series_key, raw_title, issue_number, publication_year,
                  grade, sale_price_cents, sale_date, source,
                  artifact_format, provenance_url, validation_status)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
               ON CONFLICT DO NOTHING`,
              [
                s.seriesKey, rawTitle.slice(0, 500), issueNumber, pubYear,
                grade, priceCents, saleDate || null, 'gocollect',
                'early_saddle_stitch', provenanceUrl, validationStatus,
              ]
            );
            stats.inserted++;
            process.stdout.write('.');
          } catch {
            // duplicate
          }
        }
      }
    }
  } finally {
    client.release();
  }

  console.log('\n\n=== GOCOLLECT ADAPTER COMPLETE ===');
  console.log(`  Series searched:         ${stats.searched}`);
  console.log(`  Candidates examined:     ${stats.candidates}`);
  console.log(`  Rows inserted:           ${stats.inserted}`);
  console.log(`  Rejected (no grader):    ${stats.rejected_no_grader}`);
  console.log(`  Rejected (no price):     ${stats.rejected_no_price}`);
  console.log(`  Rejected (year >= 1938): ${stats.rejected_year}`);
  console.log(`  Rejected (reprint):      ${stats.rejected_reprint}`);
  console.log(`  API errors:              ${stats.api_errors}`);

  const { rows } = await pool.query(
    `SELECT COUNT(*) FROM platinum_pricing_staging WHERE source = 'gocollect'`
  );
  console.log(`\n  Total GoCollect rows in staging: ${rows[0].count}`);

  process.exit(0);
}

main().catch((err) => {
  console.error('Fatal:', err);
  process.exit(1);
});
