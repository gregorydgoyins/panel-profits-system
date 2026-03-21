'use strict';

/**
 * CGC Census Snapshot Engine — Direct API Edition
 *
 * Uses CGC's public REST API (no login, no Crawlbase):
 *   https://production.api.aws.ccg-ops.com/api/comics/research/comics/
 *
 * API structure:
 *   GET /subcategories/?researchCategoryID=1         → publisher list (for labeling)
 *   GET /groups?page={n}&pageSize=50                 → ALL series globally (subcategoryID param ignored by server)
 *   GET /population?researchGroupID={id}&page={n}   → issues + complete grade histograms
 *
 * Response field → DB column mapping:
 *   populationID      → raw_html_hash  (dedup key)
 *   issueNumber       → issue_label
 *   variant           → variant_label
 *   isBase=false      → is_variant_row=true
 *   population_Total  → total_graded
 *   population_10_0 … population_0_5 → grade_10_0 … grade_0_5
 *   population_NG     → grade_ng
 *   population_PG     → grade_pg
 *   population_CVR    → grade_cvr
 *
 * CGC TOTAL ACCOUNTING:
 *   population_Total = sum(Universal grades 10.0→0.5) + NG
 *   PG and CVR are excluded from total_graded per CGC spec.
 *
 * NEVER writes to: comic_market_instrument_grade_prices, pf_price_history, hammer_tick_state
 */

const axios = require('axios');
const pg    = require('pg');
const fs    = require('fs');
const path  = require('path');

// ── Config ────────────────────────────────────────────────────────────────────

const API_BASE        = 'https://production.api.aws.ccg-ops.com/api/comics/research/comics';
const CGC_BASE_URL    = 'https://www.cgccomics.com/population-report/comics/1';

const MIN_POPULATION  = parseInt(process.env.MIN_POPULATION  || '500',  10);
const SERIES_WORKERS  = parseInt(process.env.SERIES_WORKERS  || '4',    10);
const CALL_DELAY_MS   = parseInt(process.env.CALL_DELAY_MS   || '300',  10);
const BATCH_SIZE      = parseInt(process.env.BATCH_SIZE      || '200',  10);
const SNAPSHOT_DATE   = process.env.SNAPSHOT_DATE || new Date().toISOString().split('T')[0];

const REPORTS_DIR = path.resolve(__dirname, '../../reports');
if (!fs.existsSync(REPORTS_DIR)) fs.mkdirSync(REPORTS_DIR, { recursive: true });

if (!process.env.SUPABASE_POOLER_URL) {
  console.error('SUPABASE_POOLER_URL is not set. Aborting.');
  process.exit(1);
}

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 8,
});

const http = axios.create({
  timeout: 30000,
  headers: {
    'User-Agent':      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
    'Accept':          'application/json, text/plain, */*',
    'Accept-Language': 'en-US,en;q=0.9',
    'Origin':          'https://www.cgccomics.com',
    'Referer':         'https://www.cgccomics.com/population-report/',
  },
});

// ── Global stats ──────────────────────────────────────────────────────────────

const stats = {
  startedAt:      new Date().toISOString(),
  snapshotDate:   SNAPSHOT_DATE,
  minPopulation:  MIN_POPULATION,
  groupsTotal:    0,
  groupsSkipped:  0,
  groupsQueued:   0,
  issuesInserted: 0,
  issuesDuplicate:0,
  errors:         [],
};

// ── Utilities ─────────────────────────────────────────────────────────────────

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function apiGet(url, params, retries = 4) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await http.get(url, { params });
      return res.data;
    } catch (err) {
      const status = err.response?.status;
      if ([429, 503, 502].includes(status)) {
        const wait = 8000 * attempt;
        console.warn(`    [RATE-LIMIT ${status}] Waiting ${wait}ms…`);
        await sleep(wait);
      } else if (attempt < retries) {
        await sleep(1500 * attempt);
      } else {
        throw err;
      }
    }
  }
}

// ── Publisher index (for labeling only) ───────────────────────────────────────

async function buildPublisherIndex() {
  const data  = await apiGet(`${API_BASE}/subcategories/`, { researchCategoryID: 1 });
  const items = Array.isArray(data) ? data : (data.Items || []);
  const index = {};
  for (const p of items) index[p.subcategoryID] = p;
  return index;
}

// ── Global series collection ──────────────────────────────────────────────────
// NOTE: The API /groups?subcategoryID=X ignores the subcategoryID filter server-side.
// We must fetch all 60K+ groups globally and filter client-side.

async function collectAllQualifyingSeries() {
  const qualifying = [];
  let page = 1;
  let totalPages = null;

  process.stdout.write('Scanning series pages ');
  while (true) {
    const data = await apiGet(`${API_BASE}/groups`, { page, pageSize: 50 });

    if (totalPages === null) {
      totalPages = data.PageCount;
      stats.groupsTotal = data.TotalCount;
      process.stdout.write(`(${data.TotalCount.toLocaleString()} total series, ${totalPages} pages)\n`);
    }

    for (const g of (data.Items || [])) {
      if ((g.populationCount || 0) >= MIN_POPULATION) {
        qualifying.push(g);
      } else {
        stats.groupsSkipped++;
      }
    }

    if (!data.ShowNextPage || (data.Items || []).length === 0) break;

    if (page % 50 === 0) {
      process.stdout.write(`  … page ${page}/${totalPages} — ${qualifying.length} qualifying so far\n`);
    }
    page++;
    await sleep(CALL_DELAY_MS);
  }

  stats.groupsQueued = qualifying.length;
  return qualifying;
}

// ── Load existing populationIDs (resume / dedup) ──────────────────────────────

async function loadExistingPopulationIDs(snapshotDate) {
  const res = await pool.query(
    `SELECT raw_html_hash FROM issue_census_snapshots WHERE snapshot_date = $1 AND raw_html_hash IS NOT NULL`,
    [snapshotDate]
  );
  return new Set(res.rows.map(r => r.raw_html_hash));
}

// ── Grade mapping ─────────────────────────────────────────────────────────────

function gradeFields(item) {
  return {
    grade_10_0: item.population_10_0 ?? null,
    grade_9_9:  item.population_9_9  ?? null,
    grade_9_8:  item.population_9_8  ?? null,
    grade_9_6:  item.population_9_6  ?? null,
    grade_9_4:  item.population_9_4  ?? null,
    grade_9_2:  item.population_9_2  ?? null,
    grade_9_0:  item.population_9_0  ?? null,
    grade_8_5:  item.population_8_5  ?? null,
    grade_8_0:  item.population_8_0  ?? null,
    grade_7_5:  item.population_7_5  ?? null,
    grade_7_0:  item.population_7_0  ?? null,
    grade_6_5:  item.population_6_5  ?? null,
    grade_6_0:  item.population_6_0  ?? null,
    grade_5_5:  item.population_5_5  ?? null,
    grade_5_0:  item.population_5_0  ?? null,
    grade_4_5:  item.population_4_5  ?? null,
    grade_4_0:  item.population_4_0  ?? null,
    grade_3_5:  item.population_3_5  ?? null,
    grade_3_0:  item.population_3_0  ?? null,
    grade_2_5:  item.population_2_5  ?? null,
    grade_2_0:  item.population_2_0  ?? null,
    grade_1_8:  item.population_1_8  ?? null,
    grade_1_5:  item.population_1_5  ?? null,
    grade_1_0:  item.population_1_0  ?? null,
    grade_0_5:  item.population_0_5  ?? null,
    grade_ng:   item.population_NG   ?? null,
    grade_pg:   item.population_PG   ?? null,
    grade_cvr:  item.population_CVR  ?? null,
  };
}

// ── Batch insert ──────────────────────────────────────────────────────────────

const COLS = [
  'snapshot_date','cgc_series_url','publisher_slug','series_slug',
  'issue_label','variant_label','is_variant_row','total_graded',
  'grade_10_0','grade_9_9','grade_9_8','grade_9_6','grade_9_4','grade_9_2',
  'grade_9_0','grade_8_5','grade_8_0','grade_7_5','grade_7_0',
  'grade_6_5','grade_6_0','grade_5_5','grade_5_0','grade_4_5','grade_4_0',
  'grade_3_5','grade_3_0','grade_2_5','grade_2_0','grade_1_8','grade_1_5',
  'grade_1_0','grade_0_5','grade_ng','grade_pg','grade_cvr',
  'pf_issue_id','pf_variant_id','raw_html_hash','ingestion_notes',
];

async function insertBatch(rows) {
  if (!rows.length) return 0;
  const values = [];
  const params = [];
  let n = 1;
  for (const row of rows) {
    values.push(`(${COLS.map(() => `$${n++}`).join(',')})`);
    params.push(...COLS.map(c => row[c] ?? null));
  }
  const res = await pool.query(
    `INSERT INTO issue_census_snapshots (${COLS.join(',')}) VALUES ${values.join(',')} ON CONFLICT DO NOTHING RETURNING id`,
    params
  );
  return res.rowCount;
}

// ── Process one series ────────────────────────────────────────────────────────

async function processSeries(group, pubIndex, existingIDs) {
  const gid         = group.researchGroupID || group.groupID;
  const pub         = pubIndex[group.subcategoryID] || {};
  const pubSlug     = pub.seoName || String(group.subcategoryID);
  const seriesSlug  = group.groupSEOPath || group.seoName || '';
  const seriesUrl   = `${CGC_BASE_URL}/${pubSlug}/${group.subcategoryID}/${seriesSlug}/${gid}/`;
  const notes       = `researchGroupID=${gid};pub=${pub.name || group.publisher}`;

  let page = 1, inserted = 0, pending = [];

  const flush = async () => {
    if (!pending.length) return;
    const n = await insertBatch(pending);
    inserted += n;
    stats.issuesInserted  += n;
    stats.issuesDuplicate += pending.length - n;
    pending = [];
  };

  while (true) {
    let data;
    try {
      data = await apiGet(`${API_BASE}/population`, { researchGroupID: gid, page, pageSize: 100 });
    } catch (err) {
      stats.errors.push({ series: group.displayName, page, error: err.message });
      break;
    }

    for (const item of (data.Items || [])) {
      const key = String(item.populationID);
      if (existingIDs.has(key)) continue;
      existingIDs.add(key);

      pending.push({
        snapshot_date:  SNAPSHOT_DATE,
        cgc_series_url: seriesUrl,
        publisher_slug: pubSlug,
        series_slug:    seriesSlug,
        issue_label:    String(item.issueNumber ?? ''),
        variant_label:  item.variant || null,
        is_variant_row: !(item.isBase ?? true),
        total_graded:   item.population_Total ?? null,
        ...gradeFields(item),
        pf_issue_id:    null,
        pf_variant_id:  null,
        raw_html_hash:  key,
        ingestion_notes:`${notes};year=${item.numericYear};issueDate=${item.issueDate}`,
      });

      if (pending.length >= BATCH_SIZE) await flush();
    }

    if (!data.ShowNextPage || !(data.Items || []).length) break;
    page++;
    await sleep(CALL_DELAY_MS);
  }

  await flush();
  return inserted;
}

// ── Worker pool ───────────────────────────────────────────────────────────────

async function runWorkerPool(queue, pubIndex, existingIDs, concurrency) {
  let processed = 0;
  const total   = queue.length;

  const work = async () => {
    while (true) {
      let group;
      // pull next item (simple mutex-free approach since JS is single-threaded)
      group = queue.shift();
      if (!group) return;

      processed++;
      const pct = ((processed / total) * 100).toFixed(1);
      process.stdout.write(`[${processed}/${total} ${pct}%] ${group.publisher} — ${group.displayName} (${group.populationCount.toLocaleString()}) … `);

      try {
        const n = await processSeries(group, pubIndex, existingIDs);
        console.log(`+${n}`);
      } catch (err) {
        console.log(`ERROR: ${err.message}`);
        stats.errors.push({ series: group.displayName, error: err.message });
      }

      await sleep(CALL_DELAY_MS);
    }
  };

  await Promise.all(Array.from({ length: concurrency }, work));
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  console.log('='.repeat(70));
  console.log('CGC CENSUS SNAPSHOT ENGINE — Direct JSON API');
  console.log('NO WRITES TO: comic_market_instrument_grade_prices, pf_price_history, hammer_tick_state');
  console.log('='.repeat(70));
  console.log(`Snapshot date:    ${SNAPSHOT_DATE}`);
  console.log(`Min population:   ${MIN_POPULATION}`);
  console.log(`Series workers:   ${SERIES_WORKERS}`);
  console.log(`Call delay:       ${CALL_DELAY_MS}ms`);
  console.log(`Batch size:       ${BATCH_SIZE}`);
  console.log('');

  console.log('Step 1: Loading publisher index…');
  const pubIndex = await buildPublisherIndex();
  console.log(`  ${Object.keys(pubIndex).length} publishers indexed`);
  await sleep(CALL_DELAY_MS);

  console.log('\nStep 2: Loading existing populationIDs for resume/dedup…');
  const existingIDs = await loadExistingPopulationIDs(SNAPSHOT_DATE);
  console.log(`  ${existingIDs.size.toLocaleString()} records already in DB for ${SNAPSHOT_DATE}`);
  await sleep(CALL_DELAY_MS);

  console.log(`\nStep 3: Scanning all series (threshold: pop >= ${MIN_POPULATION})…`);
  const qualifying = await collectAllQualifyingSeries();
  console.log(`  ${stats.groupsTotal.toLocaleString()} total series scanned`);
  console.log(`  ${qualifying.length.toLocaleString()} qualifying (pop >= ${MIN_POPULATION})`);
  console.log(`  ${stats.groupsSkipped.toLocaleString()} skipped (below threshold)`);

  // Sort: highest population first (most important series processed first)
  qualifying.sort((a, b) => b.populationCount - a.populationCount);

  // Publisher breakdown
  const byPub = {};
  for (const g of qualifying) {
    const pub = pubIndex[g.subcategoryID]?.name || String(g.subcategoryID);
    byPub[pub] = (byPub[pub] || 0) + 1;
  }
  console.log('\n  Series by publisher:');
  Object.entries(byPub).sort((a,b) => b[1]-a[1]).forEach(([p,n]) => console.log(`    ${n.toString().padStart(5)}  ${p}`));

  console.log(`\nStep 4: Processing ${qualifying.length} series with ${SERIES_WORKERS} workers…\n`);
  await runWorkerPool(qualifying, pubIndex, existingIDs, SERIES_WORKERS);

  stats.finishedAt  = new Date().toISOString();
  stats.durationMin = Math.round((Date.now() - new Date(stats.startedAt).getTime()) / 60000);

  console.log('\n' + '='.repeat(70));
  console.log('COMPLETE');
  console.log(`  Issues inserted:   ${stats.issuesInserted.toLocaleString()}`);
  console.log(`  Issues duplicate:  ${stats.issuesDuplicate.toLocaleString()}`);
  console.log(`  API errors:        ${stats.errors.length}`);
  console.log(`  Duration:          ${stats.durationMin}m`);
  console.log('='.repeat(70));

  fs.writeFileSync(path.join(REPORTS_DIR, 'cgc_census_run_report.json'), JSON.stringify(stats, null, 2));
  if (stats.errors.length) {
    fs.writeFileSync(path.join(REPORTS_DIR, 'cgc_census_errors.json'), JSON.stringify(stats.errors, null, 2));
  }

  await pool.end();
}

main().catch(err => { console.error('FATAL:', err); process.exit(1); });
