'use strict';

/**
 * externalSalesResolver.cjs
 *
 * Finds price evidence for pp_issues that have zero confirmed PriceCharting
 * sales_volume. Evidence stored in external_grade_evidence.
 *
 * Sources (cascade — stops after first source returns data for the issue):
 *
 *   1. Hipcomic  — active marketplace listings. Grade extracted from title/slug
 *                  numeric pattern. No grade = RAW (0). Fast, server-rendered.
 *
 *   2. Heritage  — completed auction lots from comics.ha.com.
 *                  Query must include #NUMBER — critical fix.
 *                  No Referer header (triggers 403).
 *
 *   3. LiveAuctioneers — sold listings. Grade from slug (cgc-98 → 9.8).
 *                        Price from FormattedCurrency span.
 *
 * Flags:
 *   --dry-run      log only, no DB writes
 *   --limit N      cap batch size
 *   --reset        clear external_search_log before run
 *   --hc-only      Hipcomic only
 *   --ha-only      Heritage only
 *   --la-only      LiveAuctioneers only
 */

const pg    = require('pg');
const https = require('https');
const http  = require('http');

const DRY_RUN  = process.argv.includes('--dry-run');
const RESET    = process.argv.includes('--reset');
const HC_ONLY  = process.argv.includes('--hc-only');
const HA_ONLY  = process.argv.includes('--ha-only');
const LA_ONLY  = process.argv.includes('--la-only');
const LIMIT_ARG = (() => {
  const i = process.argv.indexOf('--limit');
  return i !== -1 ? parseInt(process.argv[i + 1]) : null;
})();

const DELAY_HC   = 600;
const DELAY_HA   = 900;
const DELAY_LA   = 400;
const STALE_DAYS = 30;

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL || process.env.SUPABASE_DIRECT_URL,
  max: 4,
});

// ── HTTP ──────────────────────────────────────────────────────────────────────
function fetchHtml(url, extraHeaders = {}, depth = 0) {
  return new Promise((resolve, reject) => {
    if (depth > 6) return reject(new Error('Too many redirects'));
    const mod = url.startsWith('https') ? https : http;
    const req = mod.get(url, {
      headers: {
        'User-Agent':      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0',
        'Accept':          'text/html,application/xhtml+xml',
        'Accept-Language': 'en-US,en;q=0.9',
        ...extraHeaders,
      },
      timeout: 16000,
    }, (res) => {
      if ([301, 302, 307, 308].includes(res.statusCode) && res.headers.location) {
        const loc = res.headers.location.startsWith('http')
          ? res.headers.location
          : new URL(res.headers.location, url).href;
        return fetchHtml(loc, extraHeaders, depth + 1).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode}`));
      }
      let body = '';
      res.setEncoding('utf8');
      res.on('data', d => { body += d; });
      res.on('end', () => resolve(body));
    });
    req.setTimeout(16000, () => { req.destroy(); reject(new Error('Timeout')); });
    req.on('error', reject);
  });
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ── Grade utilities ───────────────────────────────────────────────────────────
const VALID_GRADES = [0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5,
                      5.0, 5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0, 9.2,
                      9.4, 9.6, 9.8, 9.9, 10.0];

// Extract first numeric grade from a title or slug
// Accepts: "9.8", "9.6", "nm-96", "vf-80", "NM 9.6", "VF/NM 9.0"
// Returns null if no grade found → caller treats as RAW (0)
function extractGradeFromText(text) {
  if (!text) return null;
  const t = text.toLowerCase();

  // 1. Explicit decimal grade: 9.8, 9.6, 4.0, etc.
  const decRe = /\b(10\.0|9\.9|9\.8|9\.6|9\.4|9\.2|9\.0|8\.5|8\.0|7\.5|7\.0|6\.5|6\.0|5\.5|5\.0|4\.5|4\.0|3\.5|3\.0|2\.5|2\.0|1\.8|1\.5|1\.0|0\.5)\b/;
  const decM = decRe.exec(t);
  if (decM) {
    const g = parseFloat(decM[1]);
    return VALID_GRADES.includes(g) ? g : null;
  }

  // 2. Slug-style two/three digit: nm-96 → 9.6, vf-80 → 8.0, cgc-98 → 9.8
  const slugRe = /(?:nm|vf|fn|vg|g|fr|pr|cgc|cbcs|mt|gem)-(\d{2,3})/;
  const slugM = slugRe.exec(t);
  if (slugM) {
    const raw = slugM[1];
    const g = raw.length === 3
      ? parseFloat(raw[0] + raw[1] + '.' + raw[2])
      : parseInt(raw) > 10
        ? parseFloat(raw[0] + '.' + raw[1])
        : parseFloat(raw);
    return VALID_GRADES.includes(g) ? g : null;
  }

  return null;
}

// ── String matching ───────────────────────────────────────────────────────────
function norm(s) {
  return (s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function matchScore(candidateTitle, seriesName, issueNumber) {
  const t   = norm(candidateTitle);
  const s   = norm(seriesName);
  const iss = String(issueNumber).replace(/^0+/, '');

  const sWords = s.split(' ').filter(w => w.length > 2);
  const sMatch = sWords.length
    ? sWords.filter(w => t.includes(w)).length / sWords.length
    : 0;

  const hasIssue = t.includes(` ${iss} `) || t.includes(`#${iss}`) ||
                   t.includes(` ${iss})`) || t.endsWith(` ${iss}`);

  return sMatch * 0.7 + (hasIssue ? 0.3 : 0);
}

// ─────────────────────────────────────────────────────────────────────────────
// SOURCE 1: Hipcomic
// ─────────────────────────────────────────────────────────────────────────────
async function hcSearch(seriesName, issueNumber) {
  const q    = encodeURIComponent(`${seriesName} #${issueNumber}`);
  const url  = `https://www.hipcomic.com/search?q=${q}`;
  const body = await fetchHtml(url);

  // Each listing block has:
  //   href="/listing/SLUG/ID"  (appears 2-3x per listing block — deduplicate by ID)
  //   <h5 class="text-h5">TITLE</h5>
  //   class="text-h2 r-listing__price">$PRICE
  const listingRe = /href="\/listing\/([^"\/]+)\/(\d+)[^"]*"[\s\S]{0,1500}?<h5 class="text-h5">([\s\S]{0,300}?)<\/h5>[\s\S]{0,600}?r-listing__price">\s*([\$\d,\.]+)/g;

  const seen  = new Set();
  const items = [];
  let m;

  while ((m = listingRe.exec(body))) {
    const itemId   = m[2];
    if (seen.has(itemId)) continue;
    seen.add(itemId);

    const slug     = m[1];
    const rawTitle = m[3].replace(/<[^>]+>/g, '').trim();
    const priceStr = m[4];

    // Title must match our series + issue
    if (matchScore(rawTitle, seriesName, issueNumber) < 0.4) continue;

    const priceCents = Math.round(parseFloat(priceStr.replace(/[$,]/g, '')) * 100);
    if (!priceCents || priceCents <= 0) continue;

    // Grade: from title first, then slug — no grade = RAW (0)
    const grade = extractGradeFromText(rawTitle) ?? extractGradeFromText(slug) ?? 0;

    items.push({
      itemId,
      slug,
      title:      rawTitle,
      grade,
      priceCents,
      url: `https://www.hipcomic.com/listing/${slug}/${itemId}`,
    });
  }

  return items;
}

// ─────────────────────────────────────────────────────────────────────────────
// SOURCE 2: Heritage Auctions (completed lots)
// CRITICAL: query must include #NUMBER — without it Heritage returns noise
// No Referer header — Heritage returns 403 with it
// ─────────────────────────────────────────────────────────────────────────────
const HA_SLAB_RE = /\b(?:CGC|CBCS)\s+(?:[A-Z\/\-]+\s+)?(\d{1,2}(?:\.\d)?)\b/i;

async function haSearch(seriesName, issueNumber) {
  const q   = encodeURIComponent(`${seriesName} #${issueNumber}`);
  const url = `https://comics.ha.com/c/search/results.zx?q=${q}&status=ended&max=25`;
  const body = await fetchHtml(url);

  // Heritage lot blocks: data-item-src with lot URL, alt text with title+grade, bid-amount price
  const lotRe = /data-item-src="(https:\/\/comics\.ha\.com\/itm\/([^\/]+)\/[^"]+\/a\/([^"\.]+)\.s)"[\s\S]{0,1000}?alt="([^"]{10,300})"[\s\S]{0,800}?bid-amount">(\$[\d,]+)/g;

  const seen  = new Set();
  const items = [];
  let m;

  while ((m = lotRe.exec(body))) {
    const [, lotUrl, category, lotId, altText, priceStr] = m;

    // Comics only — Heritage URL category segment is precise
    if (!category.includes('comic')) continue;
    if (seen.has(lotId)) continue;
    seen.add(lotId);

    if (matchScore(altText, seriesName, issueNumber) < 0.4) continue;

    const grade = extractGradeFromText(altText);
    if (!grade) continue; // Heritage lots without a grade are not useful

    const priceCents = Math.round(parseFloat(priceStr.replace(/[$,]/g, '')) * 100);
    if (!priceCents || priceCents <= 0) continue;

    items.push({ lotId, lotUrl, title: altText.slice(0, 300), grade, priceCents });
  }

  return items;
}

// ─────────────────────────────────────────────────────────────────────────────
// SOURCE 3: LiveAuctioneers (sold listings)
// ─────────────────────────────────────────────────────────────────────────────
async function laSearch(seriesName, issueNumber) {
  const keyword = encodeURIComponent(`${seriesName} #${issueNumber}`);
  const url     = `https://www.liveauctioneers.com/search/?keyword=${keyword}&status=sold`;
  const body    = await fetchHtml(url);

  const itemRe = /href="\/item\/(\d+)_([^"]+)"/g;
  const seen   = new Set();
  const items  = [];
  let m;

  while ((m = itemRe.exec(body))) {
    const itemId = m[1];
    const slug   = m[2];
    if (seen.has(itemId)) continue;
    seen.add(itemId);

    // Grade from slug (cgc-98, vf-80, etc.) or RAW
    const grade = extractGradeFromText(slug) ?? 0;

    const altRe  = new RegExp(`href="/item/${itemId}_[^"]*"[\\s\\S]{0,500}?alt="([^"]{10,250})"`, '');
    const altHit = altRe.exec(body);
    const title  = altHit ? altHit[1].trim() : slug.replace(/-/g, ' ');

    if (matchScore(title, seriesName, issueNumber) < 0.35) continue;

    const afterItem  = body.slice(body.indexOf(`/item/${itemId}_`));
    const priceMatch = afterItem.match(/FormattedCurrency[^>]+>(\$[\d,]+)</);
    const priceCents = priceMatch
      ? Math.round(parseFloat(priceMatch[1].replace(/[$,]/g, '')) * 100)
      : null;

    if (priceCents && priceCents > 0) {
      items.push({ itemId, slug, title, grade, priceCents,
        url: `https://www.liveauctioneers.com/item/${itemId}_${slug}` });
    }
  }
  return items;
}

// ── DB writes ─────────────────────────────────────────────────────────────────
async function upsertEvidence(client, rows) {
  let inserted = 0;
  for (const r of rows) {
    try {
      const res = await client.query(`
        INSERT INTO external_grade_evidence
          (issue_id, source, source_item_id, listing_title, grade_raw,
           grade_numeric, sale_price_cents, sale_date, listing_url)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        ON CONFLICT (source, source_item_id) DO NOTHING
      `, [r.issueId, r.source, r.sourceItemId, r.title,
          r.grade === 0 ? 'RAW' : String(r.grade),
          r.grade, r.priceCents, null, r.url || null]);
      if (res.rowCount > 0) inserted++;
    } catch (err) {
      if (!err.message.includes('unique')) console.error(`  [EXT] DB err: ${err.message}`);
    }
  }
  return inserted;
}

async function markSearched(client, issueId, count, source) {
  await client.query(`
    INSERT INTO external_search_log (issue_id, last_searched_at, listings_found, source)
    VALUES ($1, now(), $2, $3)
    ON CONFLICT (issue_id) DO UPDATE
      SET last_searched_at = now(),
          listings_found   = GREATEST(external_search_log.listings_found, $2),
          source           = $3
  `, [issueId, count, source]);
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  const client = await pool.connect();

  if (RESET && !DRY_RUN) {
    await client.query('DELETE FROM external_search_log');
    console.log('[EXT] Search log cleared.');
  }

  const sourceLabel = HC_ONLY ? 'Hipcomic only'
    : HA_ONLY ? 'Heritage only'
    : LA_ONLY ? 'LiveAuctioneers only'
    : 'Hipcomic → Heritage → LiveAuctioneers';

  const { rows: issues } = await client.query(`
    SELECT pi.id, pi.product_name, pi.issue_number, s.name AS series_name
    FROM pp_issues pi
    JOIN pp_series s ON s.id = pi.work_id
    WHERE pi.is_priceable = true
      AND NOT EXISTS (
        SELECT 1
        FROM comic_instrument_market_artifacts a
        JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = a.id
        WHERE a.issue_id = pi.id AND COALESCE(gp.sales_volume, 0) > 0
      )
      AND NOT EXISTS (
        SELECT 1 FROM external_search_log esl
        WHERE esl.issue_id = pi.id
          AND esl.last_searched_at > now() - interval '${STALE_DAYS} days'
      )
    ORDER BY pi.id
    ${LIMIT_ARG ? `LIMIT ${LIMIT_ARG}` : ''}
  `);

  console.log(`[EXT] ${issues.length} issues to search${DRY_RUN ? ' (dry-run)' : ''} | ${sourceLabel}`);

  const report = { searched: 0, hcFound: 0, haFound: 0, laFound: 0, inserted: 0, errors: 0 };

  for (let i = 0; i < issues.length; i++) {
    const issue = issues[i];
    const label = `${issue.series_name} #${issue.issue_number}`;

    if (DRY_RUN) {
      console.log(`  [${i + 1}/${issues.length}] ${label}`);
      report.searched++;
      continue;
    }

    let totalFound    = 0;
    let evidenceSource = 'none';

    // ── 1. Hipcomic ───────────────────────────────────────────────────────
    if (!HA_ONLY && !LA_ONLY) {
      try {
        const items = await hcSearch(issue.series_name, issue.issue_number);
        await sleep(DELAY_HC);
        if (items.length > 0) {
          const rows = items.map(it => ({
            issueId:      issue.id,
            source:       'hipcomic',
            sourceItemId: `hc-${it.itemId}-grade-${it.grade}`,
            title:        it.title,
            grade:        it.grade,
            priceCents:   it.priceCents,
            url:          it.url,
          }));
          const ins = await upsertEvidence(client, rows);
          report.inserted   += ins;
          report.hcFound    += items.length;
          totalFound        += items.length;
          evidenceSource     = 'hipcomic';
          console.log(`  [${i + 1}/${issues.length}] HC ✓  ${label} → ${items.length} listings (${ins} new)`);
        }
      } catch (err) {
        const silent = err.message.includes('404') || err.message.includes('Timeout');
        if (!silent) { console.error(`  [EXT] HC error ${label}: ${err.message}`); report.errors++; }
      }
    }

    // ── 2. Heritage ───────────────────────────────────────────────────────
    if (!HC_ONLY && !LA_ONLY && totalFound === 0) {
      try {
        const items = await haSearch(issue.series_name, issue.issue_number);
        await sleep(DELAY_HA);
        if (items.length > 0) {
          const rows = items.map(it => ({
            issueId:      issue.id,
            source:       'heritage',
            sourceItemId: `ha-${it.lotId}-grade-${it.grade}`,
            title:        it.title,
            grade:        it.grade,
            priceCents:   it.priceCents,
            url:          it.lotUrl,
          }));
          const ins = await upsertEvidence(client, rows);
          report.inserted   += ins;
          report.haFound    += items.length;
          totalFound        += items.length;
          evidenceSource     = 'heritage';
          console.log(`  [${i + 1}/${issues.length}] HA ✓  ${label} → ${items.length} lots (${ins} new)`);
        }
      } catch (err) {
        const silent = err.message.includes('403') || err.message.includes('404') || err.message.includes('Timeout');
        if (!silent) { console.error(`  [EXT] HA error ${label}: ${err.message}`); report.errors++; }
      }
    }

    // ── 3. LiveAuctioneers ────────────────────────────────────────────────
    if (!HC_ONLY && !HA_ONLY && totalFound === 0) {
      try {
        const items = await laSearch(issue.series_name, issue.issue_number);
        await sleep(DELAY_LA);
        if (items.length > 0) {
          const rows = items.map(it => ({
            issueId:      issue.id,
            source:       'liveauctioneers',
            sourceItemId: `la-${it.itemId}-grade-${it.grade}`,
            title:        it.title,
            grade:        it.grade,
            priceCents:   it.priceCents,
            url:          it.url,
          }));
          const ins = await upsertEvidence(client, rows);
          report.inserted   += ins;
          report.laFound    += items.length;
          totalFound        += items.length;
          evidenceSource     = 'liveauctioneers';
          console.log(`  [${i + 1}/${issues.length}] LA ✓  ${label} → ${items.length} listings (${ins} new)`);
        }
      } catch (err) {
        const silent = err.message.includes('404') || err.message.includes('Timeout');
        if (!silent) { console.error(`  [EXT] LA error ${label}: ${err.message}`); report.errors++; }
      }
    }

    await markSearched(client, issue.id, totalFound, evidenceSource);
    report.searched++;

    if ((i + 1) % 50 === 0) {
      console.log(`[EXT] ── Progress ${i + 1}/${issues.length} | HC:${report.hcFound} HA:${report.haFound} LA:${report.laFound} | inserted:${report.inserted} ──`);
    }
  }

  client.release();
  await pool.end();

  console.log(`
── EXTERNAL SALES RESOLVER SUMMARY ─────────────────────────────
  Issues searched:      ${report.searched}
  Hipcomic found:       ${report.hcFound}
  Heritage found:       ${report.haFound}
  LiveAuctioneers found:${report.laFound}
  Rows inserted:        ${report.inserted}
  Errors:               ${report.errors}
─────────────────────────────────────────────────────────────────`);
}

main().catch(err => { console.error('[EXT] Fatal:', err); process.exit(1); });
