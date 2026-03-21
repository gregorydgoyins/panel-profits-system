'use strict';

const pg = require('pg');
const { getPlatinumSeries, slugify } = require('./platinumSeriesKeys.cjs');

const pool = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });
const CRAWLBASE_JS_TOKEN = process.env.CRAWLBASE_JS_TOKEN;

const REPRINT_PUBLISHERS = ['fantagraphics', 'taschen', 'dover', 'idw', 'kitchen sink', 'drawn & quarterly'];
const GIVEAWAY_INDICATORS = ['giveaway', 'premium', 'promotional', 'promo'];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function crawlbaseJsFetch(url) {
  if (!CRAWLBASE_JS_TOKEN) throw new Error('CRAWLBASE_JS_TOKEN not set');
  const apiUrl = `https://api.crawlbase.com/?token=${CRAWLBASE_JS_TOKEN}&url=${encodeURIComponent(url)}`;
  const resp = await fetch(apiUrl, { headers: { Accept: 'text/html' } });
  if (!resp.ok) throw new Error(`Crawlbase JS returned ${resp.status}`);
  return resp.text();
}

function extractPrice(text) {
  if (!text) return null;
  const m = (text || '').match(/\$?([\d,]+\.?\d*)/);
  if (!m) return null;
  const dollars = parseFloat(m[1].replace(',', ''));
  if (isNaN(dollars)) return null;
  return Math.round(dollars * 100);
}

function extractDate(text) {
  if (!text) return null;
  const patterns = [
    /(\w{3})\s+(\d{1,2}),?\s+(\d{4})/,
    /(\d{1,2})\/(\d{1,2})\/(\d{4})/,
    /(\d{4})-(\d{2})-(\d{2})/,
  ];
  for (const pat of patterns) {
    const m = (text || '').match(pat);
    if (m) {
      const d = new Date(m[0]);
      if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
    }
  }
  return null;
}

function extractGrade(title) {
  const m = title.match(/(?:CGC|CBCS|PGX)\s+(\d+\.\d+)/i);
  return m ? m[1] : null;
}

function detectGrader(title) {
  const t = title.toUpperCase();
  if (t.includes('CGC')) return 'CGC';
  if (t.includes('CBCS')) return 'CBCS';
  if (t.includes('PGX')) return 'PGX';
  return null;
}

function resolveYearFromTitle(title) {
  const m = title.match(/\b(189\d|190\d|191\d|192\d|193[0-7])\b/);
  return m ? parseInt(m[1]) : null;
}

async function resolveYearFromDB(client, seriesKey, issueNumber) {
  if (!issueNumber) return null;
  const { rows } = await client.query(
    `SELECT i.year FROM pp_issues i
     JOIN pp_series w ON w.id = i.work_id
     WHERE origin_era = 'platinum'
     AND LOWER(REPLACE(REPLACE(w.name, ' ', '-'), '--', '-')) ILIKE $1
     AND i.issue_number = $2
     LIMIT 1`,
    [seriesKey.replace(/-+/g, '-') + '%', issueNumber]
  );
  return rows.length > 0 ? rows[0].year : null;
}

function classifyArtifactFormat(title, pubYear) {
  const t = (title || '').toLowerCase();
  for (const pub of REPRINT_PUBLISHERS) {
    if (t.includes(pub)) return null; // will be rejected
  }
  if (t.includes('hard cover') || t.includes('hardcover')) {
    return pubYear && pubYear < 1938 ? 'bound_strip_collection' : 'bound_strip_collection';
  }
  if (GIVEAWAY_INDICATORS.some((g) => t.includes(g))) return 'premium_giveaway';
  return 'early_saddle_stitch';
}

function isModernReprint(title) {
  const t = (title || '').toLowerCase();
  return REPRINT_PUBLISHERS.some((p) => t.includes(p));
}

function parseEbayListings(html) {
  const items = [];
  const itemRegex = /<li[^>]*class="[^"]*s-item[^"]*"[^>]*>([\s\S]*?)<\/li>/gi;
  let match;
  while ((match = itemRegex.exec(html)) !== null) {
    const block = match[1];

    const titleMatch = block.match(/<span[^>]*class="[^"]*LIGHT_HIGHLIGHT[^"]*"[^>]*>([\s\S]*?)<\/span>/) ||
      block.match(/<h3[^>]*class="[^"]*s-item__title[^"]*"[^>]*>([\s\S]*?)<\/h3>/) ||
      block.match(/class="s-item__title[^"]*"[^>]*>\s*([\s\S]*?)\s*<\/[^>]+>/);

    const priceMatch = block.match(/class="[^"]*s-item__price[^"]*"[^>]*>\s*\$?([\d,\.]+)/);
    const dateMatch = block.match(/class="[^"]*POSITIVE[^"]*"[^>]*>([\s\S]*?)<\/span>/) ||
      block.match(/Sold\s+([\w]+ \d+, \d{4})/i);
    const urlMatch = block.match(/href="(https?:\/\/www\.ebay\.com\/itm\/[^"]+)"/);

    if (!titleMatch || !urlMatch) continue;

    const title = titleMatch[1].replace(/<[^>]+>/g, '').trim();
    if (!title || title === 'Shop on eBay') continue;

    items.push({
      title,
      priceText: priceMatch ? priceMatch[1] : null,
      dateText: dateMatch ? dateMatch[1].replace(/<[^>]+>/g, '').trim() : null,
      url: urlMatch[1].split('?')[0],
    });
  }
  return items;
}

async function harvestSeries(client, series, grader, stats) {
  for (let page = 1; page <= 3; page++) {
    const query = `${series.displayName} ${grader}`;
    const ebayUrl = `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(query)}&LH_Sold=1&LH_Complete=1&_pgn=${page}`;

    process.stdout.write(`  [${grader}] p${page} "${series.displayName}"... `);

    let html;
    try {
      html = await crawlbaseJsFetch(ebayUrl);
    } catch (err) {
      console.log(`FETCH ERROR: ${err.message}`);
      await sleep(2000);
      continue;
    }

    const listings = parseEbayListings(html);
    console.log(`${listings.length} listings`);

    for (const listing of listings) {
      stats.attempted++;

      // Hard rejection: no grader in title
      const detectedGrader = detectGrader(listing.title);
      if (!detectedGrader) {
        stats.rejected_no_grader++;
        continue;
      }

      // Hard rejection: no numeric price
      const priceCents = extractPrice(listing.priceText);
      if (priceCents === null) {
        stats.rejected_no_price++;
        continue;
      }

      // Hard rejection: no sold date
      const saleDate = extractDate(listing.dateText);
      if (!saleDate) {
        stats.rejected_no_date++;
        continue;
      }

      // Modern reprint check
      if (isModernReprint(listing.title)) {
        stats.rejected_reprint++;
        continue;
      }

      const grade = extractGrade(listing.title);
      const issueMatch = listing.title.match(/#\s*(\d+)/);
      const issueNumber = issueMatch ? issueMatch[1] : null;

      // Year resolution
      let pubYear = resolveYearFromTitle(listing.title);
      if (!pubYear) pubYear = await resolveYearFromDB(client, series.seriesKey, issueNumber);

      let validationStatus = 'unverified';
      if (pubYear === null) {
        validationStatus = 'needs_year_validation';
      } else if (pubYear >= 1938) {
        validationStatus = 'rejected';
        stats.rejected_year++;
        continue;
      }

      // Artifact classification
      const artifactFormat = classifyArtifactFormat(listing.title, pubYear);
      if (artifactFormat === null) {
        // reprint publisher detected
        stats.rejected_reprint++;
        continue;
      }

      try {
        await client.query(
          `INSERT INTO platinum_pricing_staging
             (normalized_series_key, raw_title, issue_number, publication_year,
              grade, sale_price_cents, sale_date, source, artifact_format,
              provenance_url, validation_status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
           ON CONFLICT DO NOTHING`,
          [
            series.seriesKey,
            listing.title.slice(0, 500),
            issueNumber,
            pubYear,
            grade,
            priceCents,
            saleDate,
            'ebay',
            artifactFormat,
            listing.url,
            validationStatus,
          ]
        );
        stats.inserted++;
      } catch (err) {
        // duplicate provenance_url
      }
    }

    await sleep(2000);
  }
}

async function main() {
  console.log('=== PLATINUM EBAY SOLD HARVESTER ===');
  console.log('Fetching graded sold listings for all platinum series.\n');

  if (!CRAWLBASE_JS_TOKEN) {
    console.error('ERROR: CRAWLBASE_JS_TOKEN not set');
    process.exit(1);
  }

  const series = await getPlatinumSeries();
  const graders = ['CGC', 'CBCS', 'PGX'];

  const stats = {
    attempted: 0,
    inserted: 0,
    rejected_no_grader: 0,
    rejected_no_price: 0,
    rejected_no_date: 0,
    rejected_year: 0,
    rejected_reprint: 0,
  };

  const client = await pool.connect();
  try {
    for (const s of series) {
      console.log(`\n--- ${s.displayName} ---`);
      for (const grader of graders) {
        await harvestSeries(client, s, grader, stats);
      }
    }
  } finally {
    client.release();
  }

  console.log('\n=== HARVEST COMPLETE ===');
  console.log(`  Listings attempted:      ${stats.attempted}`);
  console.log(`  Rows inserted:           ${stats.inserted}`);
  console.log(`  Rejected (no grader):    ${stats.rejected_no_grader}`);
  console.log(`  Rejected (no price):     ${stats.rejected_no_price}`);
  console.log(`  Rejected (no date):      ${stats.rejected_no_date}`);
  console.log(`  Rejected (year >= 1938): ${stats.rejected_year}`);
  console.log(`  Rejected (reprint):      ${stats.rejected_reprint}`);

  const verification = await pool.query(
    'SELECT COUNT(*) FROM platinum_pricing_staging WHERE source = $1', ['ebay']
  );
  console.log(`\n  Total eBay rows in staging: ${verification.rows[0].count}`);

  process.exit(0);
}

main().catch((err) => {
  console.error('Fatal:', err);
  process.exit(1);
});
