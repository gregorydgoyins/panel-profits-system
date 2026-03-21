'use strict';

const pg = require('pg');
const fs = require('fs');
const path = require('path');
const { getPlatinumSeries } = require('./platinumSeriesKeys.cjs');

const pool = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });
const CRAWLBASE_JS_TOKEN = process.env.CRAWLBASE_JS_TOKEN;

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

function detectDataDomeBlock(html) {
  const markers = ['datadome', 'access denied', 'blocked', 'bot detection', 'captcha', 'unusual traffic'];
  const lower = html.toLowerCase();
  if (markers.some((m) => lower.includes(m))) return true;
  // Also detect if body is nearly empty (< 500 chars of actual content)
  const stripped = html.replace(/<[^>]+>/g, '').trim();
  if (stripped.length < 500) return true;
  return false;
}

function extractGrade(text) {
  const m = text.match(/(?:CGC|CBCS|PGX)\s+(\d+\.?\d*)/i);
  return m ? m[1] : null;
}

function extractPrice(text) {
  const m = text.match(/\$\s*([\d,]+\.?\d*)/);
  if (!m) return null;
  return Math.round(parseFloat(m[1].replace(',', '')) * 100);
}

function extractDate(text) {
  const m = text.match(/(\w{3,9}\s+\d{1,2},?\s+\d{4})/);
  if (!m) return null;
  const d = new Date(m[1]);
  return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

function resolveYearFromTitle(title) {
  const m = (title || '').match(/\b(189\d|190\d|191\d|192\d|193[0-7])\b/);
  return m ? parseInt(m[1]) : null;
}

function parseHeritageLots(html) {
  const lots = [];
  const lotRegex = /<div[^>]*class="[^"]*lot-item[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/gi;
  const fallbackLinkRegex = /<a[^>]*href="(https?:\/\/comics\.ha\.com\/[^"]+itm[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  const priceRegex = /<span[^>]*class="[^"]*hammer-price[^"]*"[^>]*>([\s\S]*?)<\/span>/i;
  const dateRegex = /<span[^>]*class="[^"]*sale-date[^"]*"[^>]*>([\s\S]*?)<\/span>/i;
  const titleRegex = /<h3[^>]*>([\s\S]*?)<\/h3>|<a[^>]*class="[^"]*lot-title[^"]*"[^>]*>([\s\S]*?)<\/a>/i;
  const urlRegex = /href="(https?:\/\/comics\.ha\.com\/[^"]+)"/i;

  let m;
  while ((m = lotRegex.exec(html)) !== null) {
    const block = m[1];
    const titleMatch = titleRegex.exec(block);
    const priceMatch = priceRegex.exec(block);
    const dateMatch = dateRegex.exec(block);
    const urlMatch = urlRegex.exec(block);
    if (!urlMatch) continue;
    lots.push({
      title: titleMatch ? (titleMatch[1] || titleMatch[2]).replace(/<[^>]+>/g, '').trim() : '',
      priceText: priceMatch ? priceMatch[1].replace(/<[^>]+>/g, '').trim() : null,
      dateText: dateMatch ? dateMatch[1].replace(/<[^>]+>/g, '').trim() : null,
      url: urlMatch[1],
    });
  }

  // Fallback: extract links directly
  if (lots.length === 0) {
    let fm;
    while ((fm = fallbackLinkRegex.exec(html)) !== null) {
      const url = fm[1];
      const text = fm[2].replace(/<[^>]+>/g, '').trim();
      if (text.length > 10) {
        lots.push({ title: text, priceText: null, dateText: null, url });
      }
    }
  }

  return lots;
}

async function main() {
  console.log('=== PLATINUM HERITAGE ADAPTER ===');
  console.log('Attempting Heritage Auctions via Crawlbase JS token.\n');

  if (!CRAWLBASE_JS_TOKEN) {
    console.error('ERROR: CRAWLBASE_JS_TOKEN not set');
    process.exit(1);
  }

  const series = await getPlatinumSeries();
  const client = await pool.connect();

  const blockReport = {
    status: 'pending',
    detected_at: null,
    series_attempted: [],
    series_blocked: [],
    series_succeeded: [],
    crawlbase_token_used: 'JS',
  };

  const stats = { inserted: 0, rejected: 0, blocked: 0 };

  try {
    for (const s of series) {
      const searchUrl = `https://comics.ha.com/c/search-results.zx?q=${encodeURIComponent(s.displayName + ' CGC')}&status=s`;
      console.log(`\n[${s.seriesKey}] Heritage search...`);
      blockReport.series_attempted.push(s.seriesKey);

      let html;
      try {
        html = await crawlbaseJsFetch(searchUrl);
        await sleep(3000);
      } catch (err) {
        console.warn(`  Fetch error: ${err.message}`);
        blockReport.series_blocked.push({ seriesKey: s.seriesKey, reason: err.message });
        stats.blocked++;
        continue;
      }

      if (detectDataDomeBlock(html)) {
        console.log(`  BLOCKED: DataDome detected for ${s.seriesKey}`);
        blockReport.series_blocked.push({ seriesKey: s.seriesKey, reason: 'DataDome block detected' });
        stats.blocked++;
        continue;
      }

      const lots = parseHeritageLots(html);
      console.log(`  ${lots.length} lots found`);

      if (lots.length === 0) {
        blockReport.series_blocked.push({ seriesKey: s.seriesKey, reason: 'Zero results — possible soft block' });
        continue;
      }

      blockReport.series_succeeded.push(s.seriesKey);

      for (const lot of lots) {
        const grade = extractGrade(lot.title);
        const priceCents = extractPrice(lot.priceText || lot.title);
        const saleDate = extractDate(lot.dateText || lot.title);
        const pubYear = resolveYearFromTitle(lot.title);

        if (pubYear !== null && pubYear >= 1938) {
          stats.rejected++;
          continue;
        }

        const validationStatus = pubYear === null ? 'needs_year_validation' : 'unverified';

        try {
          await client.query(
            `INSERT INTO platinum_pricing_staging
               (normalized_series_key, raw_title, publication_year, grade,
                sale_price_cents, sale_date, source, artifact_format,
                provenance_url, validation_status)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
             ON CONFLICT DO NOTHING`,
            [
              s.seriesKey, lot.title.slice(0, 500), pubYear, grade,
              priceCents, saleDate, 'heritage', 'early_saddle_stitch',
              lot.url, validationStatus,
            ]
          );
          stats.inserted++;
        } catch {
          // duplicate
        }
      }
    }
  } finally {
    client.release();
  }

  // Determine final status
  if (blockReport.series_blocked.length === blockReport.series_attempted.length) {
    blockReport.status = 'fully_blocked';
  } else if (blockReport.series_blocked.length > 0) {
    blockReport.status = 'partially_blocked';
  } else {
    blockReport.status = 'succeeded';
  }
  blockReport.detected_at = new Date().toISOString();

  // Always write the block report for audit trail
  const reportPath = path.join(process.cwd(), 'reports', 'heritage_block_report.json');
  fs.writeFileSync(reportPath, JSON.stringify(blockReport, null, 2));
  console.log(`\n\nHeritage status: ${blockReport.status.toUpperCase()}`);
  console.log(`Block report: ${reportPath}`);
  console.log(`  Series attempted:  ${blockReport.series_attempted.length}`);
  console.log(`  Series succeeded:  ${blockReport.series_succeeded.length}`);
  console.log(`  Series blocked:    ${blockReport.series_blocked.length}`);
  console.log(`  Rows inserted:     ${stats.inserted}`);
  console.log(`  Rows rejected:     ${stats.rejected}`);

  process.exit(0);
}

main().catch((err) => {
  console.error('Fatal:', err);
  process.exit(1);
});
