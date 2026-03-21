'use strict';

/**
 * queueCoverResolver.cjs
 *
 * Targeted cover resolver for the current equity queue.
 * For every artifact in the live queue that lacks a cover in pf_cover_evidence,
 * this script fetches the PriceCharting product page and extracts the cover image
 * from the og:image meta tag or product image element.
 *
 * Run: node server/scripts/queueCoverResolver.cjs
 * Options:
 *   --limit=N     Process at most N uncovered artifacts (default: all)
 *   --dry-run     Print what would be fetched without writing to DB
 *   --all-ticks   Target all queue entries across all ticks, not just current
 */

const pg = require('pg');
const https = require('https');
const http = require('http');

const DRY_RUN    = process.argv.includes('--dry-run');
const ALL_TICKS  = process.argv.includes('--all-ticks');
const LIMIT_ARG  = process.argv.find(a => a.startsWith('--limit='));
const MAX_ITEMS  = LIMIT_ARG ? parseInt(LIMIT_ARG.split('=')[1], 10) : Infinity;

const DELAY_MS       = 700;   // polite rate-limit between requests
const CONCURRENCY    = 3;     // parallel fetches
const FETCH_TIMEOUT  = 12000; // ms per request

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL || process.env.SUPABASE_DIRECT_URL,
  max: CONCURRENCY + 2,
});

// ── HTTP fetch helper (no external deps) ────────────────────────────────────
function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? https : http;
    const req = mod.get(url, {
      headers: {
        'User-Agent': UA,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Cache-Control': 'no-cache',
      },
    }, (res) => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        const loc = res.headers.location;
        if (loc) return fetchUrl(loc.startsWith('http') ? loc : new URL(loc, url).href).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
      }
      let body = '';
      res.setEncoding('utf8');
      res.on('data', d => { body += d; });
      res.on('end', () => resolve(body));
    });
    req.setTimeout(FETCH_TIMEOUT, () => { req.destroy(); reject(new Error(`Timeout: ${url}`)); });
    req.on('error', reject);
  });
}

// ── Extract cover URL from PriceCharting HTML ────────────────────────────────
function extractCoverUrl(html, pageUrl) {
  // og:image is the most reliable — PriceCharting sets it to the product cover
  const ogMatch = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i)
    || html.match(/<meta[^>]+content="([^"]+)"[^>]+property="og:image"/i);
  if (ogMatch) {
    const url = ogMatch[1].trim();
    if (url && !url.includes('logo') && !url.includes('favicon') && !url.includes('placeholder')) {
      return url;
    }
  }

  // Fallback: product image element
  const imgPatterns = [
    /id="product_image"[^>]*>[\s\S]*?<img[^>]+src="([^"]+)"/i,
    /<img[^>]+id="product_image"[^>]+src="([^"]+)"/i,
    /class="product-image"[^>]*>[\s\S]*?<img[^>]+src="([^"]+)"/i,
    /<img[^>]+src="(https?:\/\/storage\.googleapis\.com\/images\.pricecharting\.com\/[^"]+)"/i,
    /<img[^>]+src="(https?:\/\/[^"]*pricecharting[^"]+\/\d+\.jpg)"/i,
  ];

  for (const pat of imgPatterns) {
    const m = html.match(pat);
    if (m) {
      const src = m[1].trim();
      if (src && !src.includes('placeholder') && !src.includes('no-image') && !src.includes('spinner')) {
        return src.startsWith('http') ? src : new URL(src, pageUrl).href;
      }
    }
  }

  return null;
}

// ── Fetch cover for one artifact ────────────────────────────────────────────
async function fetchCoverForArtifact(artifact) {
  const { id, pricecharting_id, pricecharting_slug, product_name, series_name } = artifact;

  let url;
  if (pricecharting_id) {
    url = `https://www.pricecharting.com/offers?product=${pricecharting_id}`;
  } else if (pricecharting_slug && series_name) {
    const seriesSlug = series_name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    url = `https://www.pricecharting.com/game/comic-books-${seriesSlug}/${pricecharting_slug}`;
  } else {
    return { id, url: null, error: 'no pricecharting_id or slug' };
  }

  try {
    const html = await fetchUrl(url);
    const imageUrl = extractCoverUrl(html, url);
    if (!imageUrl) {
      return { id, url: null, error: 'no image found in page' };
    }
    return { id, url: imageUrl, source: 'pricecharting', pageUrl: url };
  } catch (err) {
    return { id, url: null, error: err.message };
  }
}

// ── Concurrency pool ─────────────────────────────────────────────────────────
async function processBatch(items, processor, concurrency, delayMs) {
  const results = [];
  let idx = 0;

  async function worker() {
    while (idx < items.length) {
      const item = items[idx++];
      const result = await processor(item);
      results.push(result);
      if (idx < items.length) await new Promise(r => setTimeout(r, delayMs));
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, worker);
  await Promise.all(workers);
  return results;
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  const client = await pool.connect();

  try {
    console.log('\n=== Queue Cover Resolver ===\n');
    console.log(`Mode: ${DRY_RUN ? 'DRY RUN' : 'LIVE'}`);
    console.log(`Scope: ${ALL_TICKS ? 'all ticks' : 'current tick only'}`);

    // ── 1. Find current tick ──────────────────────────────────────────────
    const tickRes = await client.query('SELECT current_tick FROM hammer_tick_state WHERE id = 1');
    const currentTick = tickRes.rows[0]?.current_tick ?? 0;
    console.log(`Current tick: ${currentTick}\n`);

    // ── 2. Get queue artifacts missing covers ─────────────────────────────
    const tickFilter = ALL_TICKS ? '' : `AND q.tick_id = ${currentTick}`;

    const artifactsRes = await client.query(`
      SELECT DISTINCT
        a.id,
        a.pricecharting_id,
        a.pricecharting_slug,
        a.product_name,
        w.name AS series_name,
        i.issue_number,
        w.publisher
      FROM hammer_queue_entries e
      JOIN hammer_market_queues q ON q.queue_id = e.queue_id
      JOIN comic_instrument_market_artifacts a ON a.id = e.asset_id
      JOIN pp_issues i ON i.id = a.issue_id
      JOIN pp_series w ON w.id = i.work_id
      WHERE q.surface_type = 'EQUITY'
        ${tickFilter}
        AND NOT EXISTS (
          SELECT 1 FROM pf_cover_evidence ce WHERE ce.variant_id = a.id
        )
        AND (a.pricecharting_id IS NOT NULL OR a.pricecharting_slug IS NOT NULL)
      ORDER BY a.pricecharting_id
    `);

    let artifacts = artifactsRes.rows;
    const totalMissing = artifacts.length;
    console.log(`Artifacts missing covers: ${totalMissing}`);

    if (MAX_ITEMS < Infinity) {
      artifacts = artifacts.slice(0, MAX_ITEMS);
      console.log(`Processing first ${artifacts.length} (--limit=${MAX_ITEMS})`);
    }

    if (artifacts.length === 0) {
      console.log('\nAll queue artifacts already have cover evidence. Done.');
      return;
    }

    console.log('\nSamples:');
    artifacts.slice(0, 5).forEach(a => {
      console.log(`  ${a.series_name} #${a.issue_number} | pc_id=${a.pricecharting_id}`);
    });
    console.log('\nFetching covers...\n');

    // ── 3. Fetch covers ───────────────────────────────────────────────────
    let resolved = 0;
    let failed   = 0;
    let written  = 0;

    const results = await processBatch(artifacts, fetchCoverForArtifact, CONCURRENCY, DELAY_MS);

    // ── 4. Write results ──────────────────────────────────────────────────
    for (const result of results) {
      if (result.url) {
        resolved++;
        if (!DRY_RUN) {
          try {
            await client.query(`
              INSERT INTO pf_cover_evidence (variant_id, image_url, image_source, status)
              VALUES ($1, $2, $3, 'verified')
              ON CONFLICT (variant_id) DO UPDATE SET
                image_url    = EXCLUDED.image_url,
                image_source = EXCLUDED.image_source,
                status       = 'verified'
            `, [result.id, result.url, result.source]);
            written++;
          } catch (err) {
            console.error(`  DB write failed for ${result.id}: ${err.message}`);
          }
        } else {
          console.log(`  [DRY] Would write: ${result.id.substring(0, 8)}... → ${result.url.substring(0, 70)}`);
        }
      } else {
        failed++;
        if (process.env.VERBOSE) {
          console.log(`  MISS: ${result.id.substring(0, 8)}... — ${result.error}`);
        }
      }

      const done = resolved + failed;
      if (done % 10 === 0 || done === artifacts.length) {
        process.stdout.write(`\r  Progress: ${done}/${artifacts.length} | Found: ${resolved} | Miss: ${failed}`);
      }
    }

    console.log('\n');
    console.log('─── Results ─────────────────────────────────────────────────');
    console.log(`  Total processed : ${artifacts.length}`);
    console.log(`  Covers found    : ${resolved}`);
    console.log(`  Not found       : ${failed}`);
    if (!DRY_RUN) {
      console.log(`  Written to DB   : ${written}`);
    }
    console.log(`  Hit rate        : ${((resolved / artifacts.length) * 100).toFixed(1)}%`);
    console.log('─────────────────────────────────────────────────────────────\n');

    if (resolved > 0 && !DRY_RUN) {
      console.log(`✓ ${written} new covers stored in pf_cover_evidence`);
      console.log('  The equity ticker API will serve these immediately (live JOIN).');
    }

  } finally {
    client.release();
    await pool.end();
  }
}

main().catch(err => {
  console.error('Fatal:', err.message);
  process.exit(1);
});
