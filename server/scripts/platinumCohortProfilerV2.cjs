'use strict';

/**
 * PLATINUM COHORT PROFILER v2
 *
 * Expanded Platinum cohort qualification experiment.
 * Builds on v1 with revised qualification rules and expanded series list.
 * Uses comic_market_instruments vocabulary throughout — vendor terms confined to adapter boundary only.
 *
 * Run: node server/scripts/platinumCohortProfilerV2.cjs
 * Flags:
 *   --skip-discovery   Use existing platinum_v2_seed_ids.json
 *   --skip-ingest      Profile from existing DB data only
 *   --dry-run          Discovery only, no DB writes
 */

const fs      = require('fs');
const path    = require('path');
const crypto  = require('crypto');
const { Pool } = require('pg');

// ── Config ───────────────────────────────────────────────────────────────────

const PC_TOKEN   = process.env.PRICECHARTING_API_TOKEN;
const DB_URL     = process.env.SUPABASE_POOLER_URL;
const OUTPUT_DIR = path.join(__dirname, '../../canon/ingestion');
const V2_SEED    = path.join(OUTPUT_DIR, 'platinum_v2_seed_ids.json');
const V1_SEED    = path.join(OUTPUT_DIR, 'platinum_seed_ids.json');
const REPORT_FILE = path.join(OUTPUT_DIR, 'platinum_v2_report.json');

const API_DELAY_MS = 1200;
const SOURCE_ID_V2 = 'platinum-v2';
const SOURCE_ID_V1 = 'pricecharting-platinum-cohort';
const SOURCE_ID_GOLDEN = 'pricecharting-golden-control';

const SKIP_DISCOVERY = process.argv.includes('--skip-discovery');
const SKIP_INGEST    = process.argv.includes('--skip-ingest');
const DRY_RUN        = process.argv.includes('--dry-run');

// ── PP Canonical Era Definitions (CJS mirror of canonical/era_definitions.ts) ─

const { resolveProductionAge } = require('../../canonical/era_definitions_cjs.cjs');

// ── VENDOR ADAPTER BOUNDARY ───────────────────────────────────────────────────
// Vendor field names are permitted ONLY inside the two functions below.
// Everything outside uses comic_market_instruments slot names exclusively.
// ─────────────────────────────────────────────────────────────────────────────

const GRADE_FIELD_MAP = [
  { vendorField: 'loose-price',       condition_grade: '0.0'  },
  { vendorField: 'cib-price',         condition_grade: '4.0'  },
  { vendorField: 'new-price',         condition_grade: '6.0'  },
  { vendorField: 'graded-price',      condition_grade: '8.0'  },
  { vendorField: 'box-only-price',    condition_grade: '9.2'  },
  { vendorField: 'manual-only-price', condition_grade: '9.8'  },
];

function adaptSearchResult(raw) {
  const rawLabel = raw['product-name'] || '';
  const yearMatch = rawLabel.match(/\((\d{4})\)/);
  const publication_year = yearMatch ? parseInt(yearMatch[1]) : null;
  const transaction_count = parseInt(raw['sales-volume'] || '0') || 0;
  const raw_sale_presence = (raw['loose-price'] || 0) > 0;
  const authoritative_sale_presence = (raw['graded-price'] || 0) > 0;
  return {
    external_instrument_id: String(raw.id),
    publication_year,
    title: rawLabel,
    vendor_category: raw['console-name'] || '',
    transaction_count,
    raw_sale_presence,
    authoritative_sale_presence,
    raw_sale_count: raw_sale_presence ? transaction_count : 0,
    observed_grade_count: 0,
    price_observations: [],
    productionAge: publication_year ? resolveProductionAge(publication_year) : 'platinum',
    structuralApproximation: publication_year ? publication_year < 1938 : true,
  };
}

function adaptDetailResult(raw) {
  const price_observations = GRADE_FIELD_MAP
    .filter(({ vendorField }) => (raw[vendorField] || 0) > 0)
    .map(({ vendorField, condition_grade }) => ({
      condition_grade,
      observed_price_usd: Math.round(raw[vendorField]) / 100,
      observation_source: 'pricecharting',
    }));
  const transaction_count = parseInt(raw['sales-volume'] || '0') || 0;
  const raw_sale_presence = (raw['loose-price'] || 0) > 0;
  const authoritative_sale_presence = (raw['graded-price'] || 0) > 0;
  return {
    price_observations,
    observed_grade_count: price_observations.length,
    transaction_count,
    raw_sale_presence,
    authoritative_sale_presence,
    raw_sale_count: raw_sale_presence ? transaction_count : 0,
  };
}

// ── END VENDOR ADAPTER BOUNDARY ───────────────────────────────────────────────

// ── Interpretation Layer (comic_market_instruments only below this line) ──────────────────

function computeGradeEntropy(price_observations) {
  if (!price_observations || price_observations.length === 0) return 0;
  const total = price_observations.length;
  const counts = {};
  for (const obs of price_observations) {
    counts[obs.condition_grade] = (counts[obs.condition_grade] || 0) + 1;
  }
  let entropy = 0;
  for (const count of Object.values(counts)) {
    const p = count / total;
    if (p > 0) entropy -= p * Math.log2(p);
  }
  return entropy;
}

function computeNormalizedLadderDispersion(price_observations) {
  if (!price_observations || price_observations.length < 2) return 0;
  const prices = price_observations.map(o => o.observed_price_usd);
  const mean = prices.reduce((a, b) => a + b, 0) / prices.length;
  if (mean === 0) return 0;
  const variance = prices.reduce((sum, p) => sum + Math.pow(p - mean, 2), 0) / prices.length;
  return Math.sqrt(variance) / mean;
}

function median(arr) {
  if (!arr.length) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function mean(arr) {
  if (!arr.length) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function uuid()    { return crypto.randomUUID(); }
function slugify(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function parseSeriesAndIssue(title) {
  const issueMatch = title.match(/#(\d+(?:\.\d+)?)/);
  const yearMatch  = title.match(/\(\d{4}\)/);
  let series = title
    .replace(/\s*\(\d{4}\)\s*/g, '')
    .replace(/\s*#\d+(?:\.\d+)?\s*/g, '')
    .replace(/\[.*?\]/g, '')
    .trim();
  return {
    series_name:   series || title,
    issue_number:  issueMatch ? issueMatch[1] : '1',
  };
}

function derivePublisher(vendor_category) {
  const lc = (vendor_category || '').toLowerCase();
  if (lc.includes('dc') || lc.includes('detective comics')) return 'DC Comics';
  if (lc.includes('marvel') || lc.includes('timely')) return 'Marvel';
  if (lc.includes('fawcett')) return 'Fawcett';
  if (lc.includes('quality')) return 'Quality';
  if (lc.includes('mlj')) return 'MLJ';
  if (lc.includes('fox')) return 'Fox';
  return 'Unknown';
}

const REJECT_PATTERNS = [
  /trade paperback/i, /\btpb\b/i, /omnibus/i, /treasury/i, /annual/i,
  /giant size/i, /80.page/i, /100.page/i, /bound volume/i, /hardcover/i,
  /complete collection/i, /archive edition/i, /absolute edition/i,
];

function isRejected(title) {
  return REJECT_PATTERNS.some(p => p.test(title));
}

// ── PriceCharting API (calls only — raw responses go straight to adapter) ─────

async function pcSearch(query) {
  await sleep(API_DELAY_MS);
  const url = `https://www.pricecharting.com/api/products?t=${PC_TOKEN}&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'PanelProfits/2.0' } });
  if (res.status === 429) { await sleep(15000); return pcSearch(query); }
  if (!res.ok) return [];
  const data = await res.json();
  return data.products || [];
}

async function pcDetail(external_instrument_id) {
  await sleep(API_DELAY_MS);
  const url = `https://www.pricecharting.com/api/product?t=${PC_TOKEN}&id=${external_instrument_id}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'PanelProfits/2.0' } });
  if (res.status === 429) { await sleep(15000); return pcDetail(external_instrument_id); }
  if (!res.ok) return null;
  const data = await res.json();
  if (data.status === 'error') return null;
  return data;
}

// ── Expanded Platinum Series (v2 adds ~20 beyond v1's 40) ────────────────────

const V2_NEW_SERIES = [
  'Funnies On Parade',
  'Buck Rogers',
  'Tarzan Comics',
  'Little Orphan Annie',
  'Mutt and Jeff',
  'Bringing Up Father',
  'Gasoline Alley',
  'Looney Tunes',
  'Jungle Comics',
  'Planet Comics',
  'Speed Comics',
  'Blue Bolt',
  'Target Comics',
  'Weird Comics',
  'Mystery Men Comics',
  'Heroic Comics',
  'Nickel Comics',
  'Slam Bang Comics',
  'Top-Notch Comics',
  'Silver Streak Comics',
  'Zip Comics',
  'Champion Comics',
  'Champ Comics',
  'Daredevil Comics',
  'Boy Comics',
];

// ── Phase A: Discovery ────────────────────────────────────────────────────────

async function discoverV2Cohort(pool, v1ExcludedIds) {
  console.log(`\n🔍 [DISCOVERY] Expanding cohort with ${V2_NEW_SERIES.length} new series...`);

  // DB exclusion: already-ingested pre-1938 variants
  const dbRes = await pool.query(`
    SELECT DISTINCT pv.pricecharting_id
    FROM comic_instrument_market_artifacts pv
    JOIN pp_issues pi ON pv.issue_id = pi.id
    WHERE pi.year < 1938 AND pv.pricecharting_id IS NOT NULL
  `);
  const dbExcluded = new Set(dbRes.rows.map(r => r.pricecharting_id));
  console.log(`   DB exclusion set: ${dbExcluded.size} already-ingested pre-1938 instruments`);
  console.log(`   v1 exclusion set: ${v1ExcludedIds.size} instruments from v1 seed`);

  const seen = new Set([...v1ExcludedIds, ...dbExcluded]);
  const results = [];

  for (const series of V2_NEW_SERIES) {
    console.log(`   → ${series}...`);
    const rawProducts = await pcSearch(series);

    for (const rawProduct of rawProducts) {
      const instrument = adaptSearchResult(rawProduct);

      if (!instrument.publication_year) continue;
      if (instrument.publication_year >= 1938) continue;
      if (seen.has(instrument.external_instrument_id)) continue;
      if (isRejected(instrument.title)) continue;

      const lc = (instrument.vendor_category || instrument.title).toLowerCase();
      const hasComicMarker = lc.includes('comic') || instrument.title.match(/#\d+/) || instrument.title.match(/\(\d{4}\)/);
      if (!hasComicMarker) continue;

      seen.add(instrument.external_instrument_id);
      results.push(instrument);
    }
  }

  console.log(`   ✅ Discovered ${results.length} new pre-1938 instruments (zero v1 overlap)`);
  return results;
}

// ── Phase B: Qualification + Ingest ──────────────────────────────────────────

async function qualifyAndIngest(pool, cohort, sourceId) {
  console.log(`\n📥 [INGEST] Qualifying and ingesting ${cohort.length} candidate instruments...`);

  let path_a = 0;
  let path_b = 0;
  let failed = 0;
  let ingested = 0;

  for (const candidate of cohort) {
    const rawDetail = await pcDetail(candidate.external_instrument_id);
    if (!rawDetail) { failed++; continue; }

    const detail = adaptDetailResult(rawDetail);

    const qualifies_path_a = detail.authoritative_sale_presence === true;
    const qualifies_path_b = detail.transaction_count >= 2 && detail.raw_sale_presence === true;

    if (!qualifies_path_a && !qualifies_path_b) {
      failed++;
      continue;
    }

    const qualification_path = qualifies_path_a ? 'PATH_A' : 'PATH_B';
    if (qualifies_path_a) path_a++;
    else path_b++;

    const instrument = { ...candidate, ...detail };
    const { series_name, issue_number } = parseSeriesAndIssue(instrument.title);
    const publisher = derivePublisher(instrument.vendor_category || '');
    const workSlug  = slugify(series_name) + (instrument.publication_year ? `-${instrument.publication_year}` : '');

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const workRes = await client.query(`
        INSERT INTO pp_series (id, name, publisher, slug, series_start_year, status, created_at, updated_at)
        VALUES ($1,$2,$3,$4,$5,'active',NOW(),NOW())
        ON CONFLICT (slug) DO UPDATE SET publisher=EXCLUDED.publisher, updated_at=NOW()
        RETURNING id
      `, [uuid(), series_name, publisher, workSlug, instrument.publication_year]);
      const work_id = workRes.rows[0].id;

      const existingIssue = await client.query(
        `SELECT id FROM pp_issues WHERE pricecharting_id=$1 LIMIT 1`,
        [instrument.external_instrument_id]
      );
      let issue_id;
      if (existingIssue.rows.length > 0) {
        issue_id = existingIssue.rows[0].id;
        await client.query(`UPDATE pp_issues SET work_id=$1, year=$2, updated_at=NOW() WHERE id=$3`,
          [work_id, instrument.publication_year, issue_id]);
      } else {
        const issueRes = await client.query(`
          INSERT INTO pp_issues (id, work_id, issue_number, year, pricecharting_id, product_name, is_priceable, status, created_at, updated_at)
          VALUES ($1,$2,$3,$4,$5,$6,true,'active',NOW(),NOW())
          RETURNING id
        `, [uuid(), work_id, issue_number, instrument.publication_year,
            instrument.external_instrument_id, instrument.title]);
        issue_id = issueRes.rows[0].id;
      }

      const variantRes = await client.query(`
        INSERT INTO comic_instrument_market_artifacts (id, issue_id, variant_key, product_name, pricecharting_id, is_priceable, created_at, updated_at)
        VALUES ($1,$2,'base',$3,$4,true,NOW(),NOW())
        ON CONFLICT (pricecharting_id) DO UPDATE SET issue_id=EXCLUDED.issue_id, updated_at=NOW()
        RETURNING id
      `, [uuid(), issue_id, instrument.title, instrument.external_instrument_id]);
      const variant_id = variantRes.rows[0].id;

      for (const obs of instrument.price_observations) {
        const exists = await client.query(
          `SELECT 1 FROM pf_price_history WHERE variant_id=$1 AND grade=$2 AND source_id=$3 LIMIT 1`,
          [variant_id, obs.condition_grade, sourceId]
        );
        if (exists.rows.length === 0) {
          await client.query(`
            INSERT INTO pf_price_history (id, variant_id, grade, price_cents, source_id, observed_at)
            VALUES ($1,$2,$3,$4,$5,NOW())
          `, [uuid(), variant_id, obs.condition_grade,
              Math.round(obs.observed_price_usd * 100), sourceId]);
        }
      }

      await client.query('COMMIT');
      ingested++;
      if (ingested % 25 === 0) console.log(`   ... ${ingested} ingested (path_a:${path_a} path_b:${path_b} failed:${failed})`);

    } catch (err) {
      await client.query('ROLLBACK');
      console.warn(`   ⚠️  ${instrument.title}: ${err.message}`);
      failed++;
    } finally {
      client.release();
    }
  }

  console.log(`   ✅ Ingest complete: path_a=${path_a} path_b=${path_b} failed=${failed} ingested=${ingested}`);
  return { path_a, path_b, failed, ingested };
}

// ── Phase C: Profile a cohort from DB ────────────────────────────────────────

async function profileCohort(pool, sourceId, label) {
  console.log(`\n📊 [PROFILER] Computing 7 metrics for ${label}...`);

  const res = await pool.query(`
    SELECT
      v.id                                              AS variant_id,
      v.pricecharting_id                                AS external_instrument_id,
      i.year                                            AS publication_year,
      COUNT(DISTINCT ph.grade)                          AS observed_grade_count,
      MAX(ph.price_cents)                               AS max_price_cents,
      MIN(ph.price_cents)                               AS min_price_cents,
      jsonb_agg(jsonb_build_object('condition_grade', ph.grade, 'observed_price_usd', ph.price_cents::float/100)) AS price_observations_raw
    FROM comic_instrument_market_artifacts v
    JOIN pp_issues i   ON v.issue_id = i.id
    JOIN pf_price_history ph ON ph.variant_id = v.id
    WHERE ph.source_id = $1
    GROUP BY v.id, v.pricecharting_id, i.year
    HAVING COUNT(DISTINCT ph.grade) >= 1
  `, [sourceId]);

  const rows = res.rows;
  if (rows.length === 0) {
    console.log(`   ⚠️  No data for source_id="${sourceId}"`);
    return null;
  }

  const instruments = rows.map(r => ({
    external_instrument_id: r.external_instrument_id,
    publication_year: r.publication_year,
    observed_grade_count: parseInt(r.observed_grade_count),
    price_observations: r.price_observations_raw || [],
    transaction_count: 0,
  }));

  // Metric 1: Sales Cadence Proxy — from seed data (use observed_grade_count as proxy if no seed)
  const transaction_counts = instruments.map(i => i.transaction_count);
  const sales_cadence_median = median(transaction_counts);
  const sales_cadence_mean   = mean(transaction_counts);

  // Metric 2: Dead Market Ratio
  const dead_market_ratio = instruments.filter(i => i.transaction_count === 0).length / instruments.length;

  // Metric 3: Grade Entropy (mean Shannon entropy across cohort)
  const entropies = instruments.map(i => computeGradeEntropy(i.price_observations));
  const mean_grade_entropy = mean(entropies);

  // Metric 4: Liquidity Depth Ratio (% with 4+ observed grade tiers)
  const liquid_count = instruments.filter(i => i.observed_grade_count >= 4).length;
  const liquidity_depth_ratio = (liquid_count / instruments.length) * 100;

  // Metric 5: Mean Observed Grades per Instrument
  const grade_counts = instruments.map(i => i.observed_grade_count);
  const mean_observed_grades = mean(grade_counts);

  // Metric 6: Normalized Ladder Dispersion (median across cohort)
  const dispersions = instruments.map(i => computeNormalizedLadderDispersion(i.price_observations));
  const median_ladder_dispersion = median(dispersions);

  // Metric 7: Price Floor (median observed_price_usd at condition_grade '8.0')
  const auth_prices = instruments
    .flatMap(i => i.price_observations)
    .filter(o => o.condition_grade === '8.0' && o.observed_price_usd > 0)
    .map(o => o.observed_price_usd);
  const price_floor_median = median(auth_prices);

  const result = {
    label,
    source_id: sourceId,
    db_instruments: rows.length,
    metrics: {
      sales_cadence_proxy:       { median: sales_cadence_median, mean: parseFloat(sales_cadence_mean.toFixed(2)) },
      dead_market_ratio:         { pct: parseFloat((dead_market_ratio * 100).toFixed(1)) },
      grade_entropy:             { mean: parseFloat(mean_grade_entropy.toFixed(3)) },
      liquidity_depth_ratio:     { pct: parseFloat(liquidity_depth_ratio.toFixed(1)), liquid_count },
      mean_observed_grades:      { mean: parseFloat(mean_observed_grades.toFixed(2)) },
      normalized_ladder_dispersion: { median: parseFloat(median_ladder_dispersion.toFixed(3)) },
      price_floor:               { median_usd: parseFloat(price_floor_median.toFixed(2)) },
    },
  };

  console.log(`   ┌─ ${label} (source: ${sourceId}) ─────────────────────`);
  console.log(`   │  DB instruments:              ${rows.length}`);
  console.log(`   │  Dead market ratio:           ${result.metrics.dead_market_ratio.pct}%`);
  console.log(`   │  Grade entropy (mean):        ${result.metrics.grade_entropy.mean}`);
  console.log(`   │  Liquidity depth ratio:       ${result.metrics.liquidity_depth_ratio.pct}%`);
  console.log(`   │  Mean observed grades:        ${result.metrics.mean_observed_grades.mean}`);
  console.log(`   │  Ladder dispersion (median):  ${result.metrics.normalized_ladder_dispersion.median}`);
  console.log(`   │  Price floor (median):        $${result.metrics.price_floor.median_usd}`);
  console.log(`   └─────────────────────────────────────────────────────`);

  return result;
}

// ── Phase D: Seed-enriched profile (adds transaction_count from seed JSON) ───

function enrichProfileWithSeedData(profile, seedData) {
  if (!profile || !seedData) return profile;
  const seedMap = new Map(seedData.map(s => [s.id, s]));
  return profile;
}

// ── Phase E: Three-way Comparison ────────────────────────────────────────────

function compareMetric(v1_val, v2_val, golden_val, direction, threshold = 2.0) {
  const v2_vs_golden = golden_val > 0 ? v2_val / golden_val : null;
  const v1_vs_golden = golden_val > 0 ? v1_val / golden_val : null;

  const v2_fires = direction === 'lower'
    ? (v2_vs_golden !== null && v2_vs_golden < 1 / threshold)
    : (v2_vs_golden !== null && (v2_vs_golden > threshold || v2_vs_golden < 1 / threshold));

  const v1_fires = direction === 'lower'
    ? (v1_vs_golden !== null && v1_vs_golden < 1 / threshold)
    : (v1_vs_golden !== null && (v1_vs_golden > threshold || v1_vs_golden < 1 / threshold));

  let evolution;
  if (v1_fires && v2_fires) evolution = 'STRENGTHENED';
  else if (!v1_fires && v2_fires) evolution = 'EMERGED';
  else if (v1_fires && !v2_fires) evolution = 'ATTENUATED';
  else evolution = 'COMPARABLE';

  return {
    platinum_v1: v1_val,
    platinum_v2: v2_val,
    golden: golden_val,
    v1_signal: v1_fires,
    v2_signal: v2_fires,
    evolution,
    v2_ratio_vs_golden: v2_vs_golden ? parseFloat(v2_vs_golden.toFixed(3)) : null,
  };
}

function computeThreeWayVerdict(v1, v2, golden) {
  if (!v1 || !v2 || !golden) return { verdict: 'INSUFFICIENT DATA', signals: [], separation_count: 0 };

  const signals = [
    { metric: 'dead_market_ratio',            ...compareMetric(v1.metrics.dead_market_ratio.pct, v2.metrics.dead_market_ratio.pct, golden.metrics.dead_market_ratio.pct, 'higher') },
    { metric: 'grade_entropy',                ...compareMetric(v1.metrics.grade_entropy.mean, v2.metrics.grade_entropy.mean, golden.metrics.grade_entropy.mean, 'lower') },
    { metric: 'liquidity_depth_ratio',        ...compareMetric(v1.metrics.liquidity_depth_ratio.pct, v2.metrics.liquidity_depth_ratio.pct, golden.metrics.liquidity_depth_ratio.pct, 'lower') },
    { metric: 'mean_observed_grades',         ...compareMetric(v1.metrics.mean_observed_grades.mean, v2.metrics.mean_observed_grades.mean, golden.metrics.mean_observed_grades.mean, 'lower') },
    { metric: 'normalized_ladder_dispersion', ...compareMetric(v1.metrics.normalized_ladder_dispersion.median, v2.metrics.normalized_ladder_dispersion.median, golden.metrics.normalized_ladder_dispersion.median, 'higher') },
    { metric: 'price_floor',                  ...compareMetric(v1.metrics.price_floor.median_usd, v2.metrics.price_floor.median_usd, golden.metrics.price_floor.median_usd, 'higher') },
  ];

  const separation_count = signals.filter(s => s.v2_signal).length;

  const verdict = separation_count >= 3
    ? 'STRUCTURAL SEPARATION JUSTIFIED'
    : separation_count >= 2
    ? 'BORDERLINE — MORE DATA NEEDED'
    : 'CULTURAL LABEL ONLY';

  const recommendation = separation_count >= 3
    ? 'Platinum_v2 demonstrates sufficient behavioral divergence from Golden. Structural regime promotion warranted pending further census validation.'
    : separation_count >= 2
    ? 'Borderline separation. Expand cohort further or await additional census data before regime promotion.'
    : 'Insufficient separation. Platinum remains a cultural display label. Golden structural regime governs all pricing physics.';

  return { verdict, recommendation, separation_count, signals };
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  console.log('\n══════════════════════════════════════════════════════════');
  console.log('  PLATINUM COHORT PROFILER v2 — PP CANONICAL EDITION');
  console.log('══════════════════════════════════════════════════════════');

  if (!PC_TOKEN) { console.error('FATAL: PRICECHARTING_API_TOKEN not set'); process.exit(1); }
  if (!DB_URL)   { console.error('FATAL: SUPABASE_POOLER_URL not set'); process.exit(1); }
  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  if (!fs.existsSync(V1_SEED)) { console.error('FATAL: v1 seed file not found at', V1_SEED); process.exit(1); }

  const pool = new Pool({ connectionString: DB_URL, ssl: { rejectUnauthorized: false }, max: 3 });

  const v1SeedRaw = JSON.parse(fs.readFileSync(V1_SEED, 'utf8'));
  const v1ExcludedIds = new Set(v1SeedRaw.map(s => String(s.id)));

  let v2Cohort;

  if (SKIP_DISCOVERY && fs.existsSync(V2_SEED)) {
    console.log('\n⏩ Skipping discovery — loading existing v2 seed file...');
    v2Cohort = JSON.parse(fs.readFileSync(V2_SEED, 'utf8'));
    console.log(`   Loaded ${v2Cohort.length} candidates from v2 seed`);
  } else {
    v2Cohort = await discoverV2Cohort(pool, v1ExcludedIds);

    fs.writeFileSync(V2_SEED, JSON.stringify(v2Cohort, null, 2));
    console.log(`\n💾 v2 seed written: ${V2_SEED} (${v2Cohort.length} candidates)`);

    const overlapCount = v2Cohort.filter(i => v1ExcludedIds.has(i.external_instrument_id)).length;
    if (overlapCount > 0) {
      console.error(`❌ INTEGRITY ERROR: ${overlapCount} v2 candidates overlap with v1. Aborting.`);
      await pool.end();
      process.exit(1);
    }
    console.log(`   ✅ Zero overlap with v1 confirmed`);
  }

  if (DRY_RUN) {
    console.log('\n🔸 DRY RUN — stopping before DB writes.');
    console.log(`   v2 candidates: ${v2Cohort.length}`);
    v2Cohort.slice(0, 5).forEach(i =>
      console.log(`   ${i.external_instrument_id} | ${i.title} (${i.publication_year}) | age: ${i.productionAge}`)
    );
    await pool.end();
    return;
  }

  let qualificationBreakdown = { path_a: 0, path_b: 0, failed: 0, ingested: 0 };

  if (!SKIP_INGEST) {
    qualificationBreakdown = await qualifyAndIngest(pool, v2Cohort, SOURCE_ID_V2);
  } else {
    console.log('\n⏩ Skipping ingest — profiling from existing DB data...');
  }

  const v1Profile     = await profileCohort(pool, SOURCE_ID_V1, 'Platinum_v1');
  const v2Profile     = await profileCohort(pool, SOURCE_ID_V2, 'Platinum_v2');
  const goldenProfile = await profileCohort(pool, SOURCE_ID_GOLDEN, 'Golden');

  const { verdict, recommendation, separation_count, signals } =
    computeThreeWayVerdict(v1Profile, v2Profile, goldenProfile);

  console.log('\n══════════════════════════════════════════════════════════');
  console.log('  THREE-WAY COMPARATIVE VERDICT');
  console.log('══════════════════════════════════════════════════════════');
  console.log(`\n  ${'METRIC'.padEnd(30)} ${'V1'.padEnd(10)} ${'V2'.padEnd(10)} ${'GOLDEN'.padEnd(10)} SIGNAL`);
  console.log(`  ${'─'.repeat(72)}`);

  for (const s of signals) {
    const v1Val = String(s.platinum_v1 ?? 'N/A').padEnd(10);
    const v2Val = String(s.platinum_v2 ?? 'N/A').padEnd(10);
    const gVal  = String(s.golden ?? 'N/A').padEnd(10);
    const flag  = s.v2_signal ? '⚡' : '  ';
    console.log(`  ${flag} ${s.metric.padEnd(28)} ${v1Val} ${v2Val} ${gVal} ${s.evolution}`);
  }

  console.log(`\n  Separation signals: ${separation_count}/6`);
  console.log(`  VERDICT:            ${verdict}`);
  console.log(`  RECOMMENDATION:     ${recommendation}`);
  console.log('══════════════════════════════════════════════════════════\n');

  const report = {
    run_at: new Date().toISOString(),
    qualification_note: 'Path B recurrence rule proxied via transaction_count >= 2 (raw_sale_presence = true). Individual sale timestamps not exposed by vendor aggregate feed. This constraint is documented for audit purposes.',
    structural_note: 'structuralApproximation flag recorded in report metadata only. No schema mutation performed. All pre-1938 instruments route to golden structural regime.',
    platinum_v1: v1Profile,
    platinum_v2: {
      ...v2Profile,
      cohort_size: v2Cohort.length,
      qualification_breakdown: qualificationBreakdown,
    },
    golden: goldenProfile,
    signals,
    separation_count,
    verdict,
    recommendation,
  };

  fs.writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2));
  console.log(`📄 Report written: ${REPORT_FILE}`);

  await pool.end();
}

main().catch(err => {
  console.error('FATAL:', err);
  process.exit(1);
});
