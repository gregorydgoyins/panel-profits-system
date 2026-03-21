'use strict';

/**
 * wikiCoverResolver.cjs
 * Fetches high-quality comic cover images from Marvel Database and DC Database
 * (Fandom wikis) using their free MediaWiki API. No API key required.
 * Replaces low-quality PriceCharting 120px thumbnails in pf_cover_evidence.
 *
 * Sources:
 *   Marvel: https://marvel.fandom.com  (600-1800px covers)
 *   DC:     https://dc.fandom.com      (600-1800px covers)
 */

const pg = require('pg');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const CONCURRENCY     = parseInt(process.env.CONCURRENCY    || '4',  10);
const DELAY_MS_MIN    = parseInt(process.env.DELAY_MIN       || '400', 10);
const DELAY_MS_MAX    = parseInt(process.env.DELAY_MAX       || '900', 10);
const BATCH_LOG_INTERVAL = 20;
const REPORTS_DIR = path.join(__dirname, '../../reports');
const DRY_RUN       = process.argv.includes('--dry-run');
const SERIES_FILTER = process.argv.find(a => a.startsWith('--series='))?.split('=')[1];
const OVERWRITE     = process.argv.includes('--overwrite');

// Variant IDs permanently excluded from cover resolution — wrong image was assigned
// Add entries here whenever the resolver produces a confirmed mismatch
const BLOCKED_VARIANT_IDS = new Set([
  '0f979fc0-024e-43a7-9f5d-d6a387cb33b7', // Superman: Emperor Joker #1 — got Detective_Comics_1.jpg
]);

const pool = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL, max: CONCURRENCY + 2 });

// ── Per-wiki domain semaphore — limits concurrent requests per host ──────────
class Semaphore {
  constructor(n) { this._n = n; this._q = []; }
  acquire() {
    if (this._n > 0) { this._n--; return Promise.resolve(); }
    return new Promise(r => this._q.push(r));
  }
  release() {
    if (this._q.length > 0) { this._q.shift()(); } else { this._n++; }
  }
}
// Max 2 simultaneous requests per wiki to stay well under API rate limits
const wikiSem = { marvel: new Semaphore(2), dc: new Semaphore(2) };

// ── Wiki configuration ──────────────────────────────────────────────────────
const WIKI_MARVEL = 'marvel';
const WIKI_DC = 'dc';

/**
 * Series configuration: which wiki, which volume years, and cover file naming.
 * volMap: sorted array of [minYear, maxYear, volNum] — first match wins.
 * filePrefix: override for the file name prefix if different from series name.
 * fileVolInName: whether the file includes "Vol N" (like Marvel) or just "Name Num" (like DC Batman).
 */
const SERIES_CONFIG = {
  'Amazing Spider-Man': {
    wiki: WIKI_MARVEL,
    volMap: [[1963,1998,1],[1999,2003,2],[2014,2015,3],[2015,2018,4],[2018,2022,5],[2022,2099,6]],
    fileVolInName: true,
  },
  'Avengers': {
    wiki: WIKI_MARVEL,
    volMap: [[1963,1996,1],[1997,1998,2],[1998,2004,3],[2010,2012,4],[2012,2015,5],[2016,2018,6],[2018,2023,8],[2023,2099,9]],
    fileVolInName: true,
  },
  'Fantastic Four': {
    wiki: WIKI_MARVEL,
    volMap: [[1961,1996,1],[1997,1998,2],[1998,2003,3],[2012,2014,4],[2014,2015,5],[2018,2023,6],[2023,2099,7]],
    fileVolInName: true,
  },
  'X-Men': {
    wiki: WIKI_MARVEL,
    volMap: [[1963,1981,1],[1991,2001,2],[2001,2004,3],[2004,2008,4],[2010,2011,5],[2012,2016,6]],
    fileVolInName: true,
  },
  'Uncanny X-Men': {
    wiki: WIKI_MARVEL,
    volMap: [[1963,2011,1],[2011,2012,2],[2013,2016,3],[2018,2019,5]],
    fileVolInName: true,
  },
  'Incredible Hulk': {
    wiki: WIKI_MARVEL,
    volMap: [[1962,1963,1],[1968,1999,2],[1999,2000,3],[2000,2008,4],[2009,2010,5],[2011,2012,6]],
    fileVolInName: true,
  },
  'Hulk': {
    wiki: WIKI_MARVEL,
    volMap: [[1968,1999,2],[2008,2012,1],[2016,2023,7]],
    fileVolInName: true,
    titleOverride: 'Incredible Hulk',
  },
  'Thor': {
    wiki: WIKI_MARVEL,
    volMap: [[1966,1996,1],[1998,2004,2],[2007,2009,3],[2012,2015,4],[2014,2015,1],[2018,2023,6]],
    fileVolInName: true,
  },
  'Captain America': {
    wiki: WIKI_MARVEL,
    volMap: [[1941,1954,1],[1968,1996,1],[1996,1997,2],[1998,2002,3],[2004,2011,5],[2011,2012,6],[2012,2015,7],[2018,2021,9]],
    fileVolInName: true,
  },
  'Iron Man': {
    wiki: WIKI_MARVEL,
    volMap: [[1968,1996,1],[1996,1997,2],[1998,2004,3],[2004,2009,4],[2012,2014,5],[2015,2016,6]],
    fileVolInName: true,
  },
  'Daredevil': {
    wiki: WIKI_MARVEL,
    volMap: [[1964,1998,1],[1999,2009,2],[2011,2014,3],[2014,2015,4],[2015,2016,5],[2019,2099,6]],
    fileVolInName: true,
  },
  'Immortal Hulk': {
    wiki: WIKI_MARVEL,
    volMap: [[2018,2021,1]],
    fileVolInName: true,
  },
  'Spawn': {
    wiki: WIKI_MARVEL,
    volMap: [[1992,2099,1]],
    fileVolInName: true,
  },
  'Batman': {
    wiki: WIKI_DC,
    volMap: [[1940,2011,1],[2011,2016,2],[2016,2023,3],[2023,2099,4]],
    fileVolInName: false,
    filePrefix: 'Batman',
  },
  'Detective Comics': {
    wiki: WIKI_DC,
    volMap: [[1937,2011,1],[2011,2016,2],[2016,2023,3],[2023,2099,4]],
    fileVolInName: true,
  },
  'Action Comics': {
    wiki: WIKI_DC,
    volMap: [[1938,2011,1],[2011,2016,2],[2016,2099,3]],
    fileVolInName: true,
  },
  'Adventure Comics': {
    wiki: WIKI_DC,
    volMap: [[1939,1983,1],[2009,2011,3]],
    fileVolInName: true,
  },
  'Adventures of Superman': {
    wiki: WIKI_DC,
    volMap: [[1987,2004,1],[2013,2014,2]],
    fileVolInName: true,
  },
  'Spider-Man 2099': {
    wiki: WIKI_MARVEL,
    volMap: [[1992,1996,1],[1997,1998,2],[2009,2010,3],[2014,2015,4],[2015,2017,5]],
    fileVolInName: true,
    workName: 'Spider-Man',        // actual pp_series.name in DB
    productPattern: '%2099%',      // disambiguate from Amazing Spider-Man
  },
  'Alien': {
    wiki: WIKI_MARVEL,
    volMap: [[2021,2023,1],[2023,2099,2]],
    fileVolInName: true,
  },
  'Absolute Wonder Woman': {
    wiki: WIKI_DC,
    volMap: [[2024,2099,1]],
    fileVolInName: true,
    filePrefix: 'Absolute Wonder Woman',
  },
  'Adventure Time': {
    wiki: WIKI_MARVEL,
    volMap: [[2012,2018,1]],
    fileVolInName: true,
  },
  'West Coast Avengers': {
    wiki: WIKI_MARVEL,
    volMap: [[1984,1988,1]],
    fileVolInName: true,
    filePrefix: 'West_Coast_Avengers',
  },
  'Avengers West Coast': {
    wiki: WIKI_MARVEL,
    volMap: [[1989,1994,1]],
    fileVolInName: true,
    filePrefix: 'Avengers_West_Coast',
  },
  'New Avengers': {
    wiki: WIKI_MARVEL,
    volMap: [[2005,2010,1],[2010,2013,2],[2013,2015,3]],
    fileVolInName: true,
  },
  'Mighty Avengers': {
    wiki: WIKI_MARVEL,
    volMap: [[2007,2010,1],[2013,2014,2]],
    fileVolInName: true,
  },
};

// ── Utility functions ────────────────────────────────────────────────────────

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function randDelay() {
  return Math.floor(Math.random() * (DELAY_MS_MAX - DELAY_MS_MIN) + DELAY_MS_MIN);
}

function httpsGet(url) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = https.request({
      hostname: u.hostname,
      path: u.pathname + u.search,
      method: 'GET',
      headers: {
        'User-Agent': 'PanelProfits/2.0 (comic cover resolver; contact: research)',
        'Accept': 'application/json',
      },
      timeout: 12000,
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch { reject(new Error(`JSON parse error for ${url}: ${data.slice(0,100)}`)); }
      });
    });
    req.on('timeout', () => { req.destroy(); reject(new Error('Request timeout')); });
    req.on('error', reject);
    req.end();
  });
}

function fandomApiUrl(wiki, params) {
  const qs = new URLSearchParams(params).toString();
  return `https://${wiki}.fandom.com/api.php?${qs}`;
}

/**
 * Determine which volume number applies for a given series and year.
 * Returns an ordered list of volumes to try (most likely first).
 */
function getVolsToTry(config, year) {
  const candidates = [];

  if (year && config.volMap) {
    for (const [minY, maxY, vol] of config.volMap) {
      if (year >= minY && year <= maxY) {
        candidates.push(vol);
      }
    }
  }

  // Always include Vol 1 as fallback
  if (!candidates.includes(1)) candidates.push(1);
  // Add Vol 2, 3 as broader fallbacks
  if (!candidates.includes(2)) candidates.push(2);
  if (!candidates.includes(3)) candidates.push(3);

  return [...new Set(candidates)];
}

/**
 * Build candidate page titles and expected cover file names for a given issue.
 */
function buildCandidates(seriesName, issueNum, year) {
  const config = SERIES_CONFIG[seriesName];
  if (!config) return null;

  const baseName = config.titleOverride || seriesName;
  const vols = getVolsToTry(config, year);
  const candidates = [];

  for (const vol of vols) {
    const pageTitle = `${baseName} Vol ${vol} ${issueNum}`;

    let coverFileName;
    if (config.fileVolInName) {
      coverFileName = `${baseName} Vol ${vol} ${issueNum}.jpg`;
    } else {
      const prefix = config.filePrefix || baseName;
      coverFileName = `${prefix} ${issueNum}.jpg`;
    }

    candidates.push({ wiki: config.wiki, pageTitle, coverFileName, vol });
  }

  return candidates;
}

/**
 * Fetch the list of images on a Fandom wiki page.
 */
async function getPageImages(wiki, pageTitle) {
  const d = await httpsGet(fandomApiUrl(wiki, {
    action: 'query',
    titles: pageTitle,
    prop: 'images',
    imlimit: 30,
    format: 'json',
  }));

  const pages = d?.query?.pages || {};
  for (const [pid, page] of Object.entries(pages)) {
    if (pid === '-1') return null;
    return page.images?.map(i => i.title) || [];
  }
  return null;
}

/**
 * Resolve the direct image URL for a File: page on Fandom.
 */
async function resolveFileUrl(wiki, fileTitle) {
  const d = await httpsGet(fandomApiUrl(wiki, {
    action: 'query',
    titles: fileTitle,
    prop: 'imageinfo',
    iiprop: 'url|size',
    format: 'json',
  }));

  const pages = d?.query?.pages || {};
  for (const [, page] of Object.entries(pages)) {
    const ii = page.imageinfo?.[0];
    if (ii?.url) return { url: ii.url, width: ii.width, height: ii.height };
  }
  return null;
}

/**
 * Main cover resolution logic for a single issue.
 * Returns { url, width, height, source } or null.
 */
async function resolveCover(seriesName, issueNum, year) {
  const candidates = buildCandidates(seriesName, issueNum, year);
  if (!candidates) return null;

  for (const { wiki, pageTitle, coverFileName, vol } of candidates) {
    try {
      const images = await getPageImages(wiki, pageTitle);
      await sleep(randDelay());

      if (!images) continue;

      // Strategy 1: exact match with expected cover file name
      const expectedFile = `File:${coverFileName}`;
      if (images.includes(expectedFile)) {
        const info = await resolveFileUrl(wiki, expectedFile);
        await sleep(randDelay());
        if (info?.url) {
          return { ...info, source: `${wiki}_fandom_vol${vol}`, pageTitle };
        }
      }

      // Strategy 2: find first .jpg on page whose name contains the series name
      // and issue number, but NOT character names (avoid portrait images)
      const seriesSlug = seriesName.replace(/\s+/g, '_');
      const fallbackFile = images.find(img => {
        if (!img.toLowerCase().endsWith('.jpg')) return false;
        const n = img.replace('File:', '');
        // Must contain series reference OR issue number
        const hasSeriesRef = n.includes(seriesSlug) || n.includes(seriesName.replace(/\s+/g, ' '));
        const hasIssueNum = n.includes(` ${issueNum}`) || n.includes(`_${issueNum}`);
        // Must not be a character portrait or story panel
        const isPortrait = /Earth[-_](One|Two|Three|\d+)|Earth\d|Vintage|NFT|Sketch|Blank|Facsimile/i.test(n);
        return (hasSeriesRef || hasIssueNum) && !isPortrait;
      });

      if (fallbackFile) {
        const info = await resolveFileUrl(wiki, fallbackFile);
        await sleep(randDelay());
        if (info?.url) {
          return { ...info, source: `${wiki}_fandom_vol${vol}_fallback`, pageTitle };
        }
      }

    } catch (err) {
      console.warn(`  [WIKI] Error for "${pageTitle}": ${err.message}`);
    }
  }

  return null;
}

// ── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('[WIKI-COVER] Starting Fandom wiki cover resolver');
  console.log(`[WIKI-COVER] Mode: ${DRY_RUN ? 'DRY RUN' : 'LIVE'} | Overwrite: ${OVERWRITE} | Series filter: ${SERIES_FILTER || 'ALL'}`);

  if (!fs.existsSync(REPORTS_DIR)) fs.mkdirSync(REPORTS_DIR, { recursive: true });

  const startTime = Date.now();
  const stats = { resolved: 0, failed: 0, skipped: 0, noConfig: 0, notFound: 0 };

  const targetSeries = SERIES_FILTER
    ? [SERIES_FILTER]
    : Object.keys(SERIES_CONFIG);

  // Split series into: standard (w.name matches config key) vs overrides (workName+productPattern)
  const standardSeries = targetSeries.filter(s => !SERIES_CONFIG[s]?.workName);
  const overrideSeries = targetSeries.filter(s =>  SERIES_CONFIG[s]?.workName);

  const overwriteClause = OVERWRITE ? '' : `
    AND NOT EXISTS (
      SELECT 1 FROM pf_cover_evidence ce
      JOIN comic_instrument_market_artifacts vv ON vv.id = ce.variant_id
      WHERE vv.issue_id = i.id
      AND (ce.image_source ILIKE '%fandom%' OR ce.image_source ILIKE '%wiki%')
      AND ce.image_url IS NOT NULL
      LIMIT 1
    )`;

  // Standard query: work name matches series config key directly
  let issues = [];
  if (standardSeries.length > 0) {
    const res = await pool.query(`
      SELECT i.id as issue_id, i.issue_number, i.year,
             w.name as series_name,
             array_agg(v.id) as variant_ids
      FROM pp_issues i
      JOIN pp_series w ON w.id = i.work_id
      JOIN comic_instrument_market_artifacts v ON v.issue_id = i.id
      WHERE w.name = ANY($1::text[])
      ${overwriteClause}
      GROUP BY i.id, i.issue_number, i.year, w.name
      ORDER BY w.name, i.year, i.issue_number
    `, [standardSeries]);
    issues = issues.concat(res.rows);
  }

  // Override query: series stored under a different work name — use productPattern to disambiguate
  for (const seriesKey of overrideSeries) {
    const cfg = SERIES_CONFIG[seriesKey];
    const res = await pool.query(`
      SELECT i.id as issue_id, i.issue_number, i.year,
             $2::text as series_name,
             array_agg(DISTINCT v.id) as variant_ids
      FROM pp_issues i
      JOIN pp_series w ON w.id = i.work_id
      JOIN comic_instrument_market_artifacts v ON v.issue_id = i.id
      WHERE w.name = $1
        AND v.product_name ILIKE $3
      ${overwriteClause}
      GROUP BY i.id, i.issue_number, i.year
      ORDER BY i.year, i.issue_number
    `, [cfg.workName, seriesKey, cfg.productPattern]);
    issues = issues.concat(res.rows);
  }

  console.log(`[WIKI-COVER] ${issues.length} unique issues to process across ${targetSeries.length} series`);

  const failLog  = [];
  const queue    = [...issues]; // shared work queue (JS is single-threaded — safe to shift())
  let  processed = 0;

  // One worker: pulls issues from the queue, resolves cover, writes to DB
  const runWorker = async (workerId) => {
    while (true) {
      const iss = queue.shift();
      if (!iss) return; // queue exhausted

      const { issue_id, series_name, issue_number, year, variant_ids } = iss;

      if (!SERIES_CONFIG[series_name]) {
        stats.noConfig++;
        processed++;
        continue;
      }

      // Acquire per-wiki semaphore before making API requests
      const cfg   = SERIES_CONFIG[series_name];
      const sem   = wikiSem[cfg.wiki] || wikiSem.marvel;
      await sem.acquire();

      try {
        const result = await resolveCover(series_name, issue_number, year);

        if (!result) {
          stats.notFound++;
          failLog.push({ issue_id, series_name, issue_number, year, reason: 'not_found' });
        } else if (!DRY_RUN) {
          for (const variant_id of variant_ids) {
            if (BLOCKED_VARIANT_IDS.has(variant_id)) {
              console.log(`  [BLOCKED] ${variant_id} — skipped per BLOCKED_VARIANT_IDS`);
              continue;
            }
            await pool.query(
              `INSERT INTO pf_cover_evidence (variant_id, image_url, image_source, status)
               VALUES ($1, $2, $3, 'resolved')
               ON CONFLICT (variant_id) DO UPDATE
                 SET image_url = $2, image_source = $3, status = 'resolved'`,
              [variant_id, result.url, result.source]
            );
          }
          stats.resolved++;
        } else {
          console.log(`  [DRY w${workerId}] ${series_name} #${issue_number} (${year}): ${result.url.slice(0,70)} → ${variant_ids.length} variants`);
          stats.resolved++;
        }
      } catch (err) {
        stats.failed++;
        failLog.push({ issue_id, series_name, issue_number, year, reason: err.message });
      } finally {
        sem.release();
      }

      processed++;
      if (processed % BATCH_LOG_INTERVAL === 0 || processed === issues.length) {
        const pct = Math.round((processed / issues.length) * 100);
        console.log(`[WIKI-COVER] ${processed}/${issues.length} (${pct}%) | resolved: ${stats.resolved} | not_found: ${stats.notFound} | failed: ${stats.failed} | workers: ${CONCURRENCY}`);
      }
    }
  };

  console.log(`[WIKI-COVER] Running ${CONCURRENCY} parallel workers (marvel: 2 slots, dc: 2 slots)`);
  await Promise.all(Array.from({ length: CONCURRENCY }, (_, i) => runWorker(i + 1)));

  const elapsed = Math.round((Date.now() - startTime) / 1000);
  const report = {
    run_at: new Date().toISOString(),
    dry_run: DRY_RUN,
    series_filter: SERIES_FILTER || 'ALL',
    elapsed_seconds: elapsed,
    stats,
    fail_log: failLog.slice(0, 100),
  };

  const reportPath = path.join(REPORTS_DIR, 'wiki_cover_report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

  console.log('[WIKI-COVER] Complete!');
  console.log(`  resolved: ${stats.resolved} | not_found: ${stats.notFound} | failed: ${stats.failed} | no_config: ${stats.noConfig}`);
  console.log(`  elapsed: ${elapsed}s | report: ${reportPath}`);

  await pool.end();
}

main().catch(err => {
  console.error('[WIKI-COVER] Fatal:', err.message);
  process.exit(1);
});
