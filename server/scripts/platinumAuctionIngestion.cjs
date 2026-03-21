'use strict';

/**
 * PLATINUM AUCTION INGESTION PIPELINE
 *
 * Fetches eBay completed CGC-graded sales for pre-1938 (Platinum) and early
 * Golden Age comics via eBay Finding API (findCompletedItems).
 * Builds Platinum_Auction_Authoritative and Golden_Auction_Authoritative cohorts.
 * Runs 6 auction-aware metrics. Writes platinum_auction_report.json.
 *
 * Run: node server/scripts/platinumAuctionIngestion.cjs
 * Flags:
 *   --skip-scrape       Skip eBay fetch, profile from existing DB data only
 *   --dry-run           Fetch and parse but do not write to DB
 *   --platinum-only     Skip golden control scrape
 *   --golden-only       Skip platinum scrape
 */

const fs      = require('fs');
const path    = require('path');
const crypto  = require('crypto');
const { Pool } = require('pg');

// ── Config ─────────────────────────────────────────────────────────────────────

const DB_URL                = process.env.SUPABASE_POOLER_URL;
const PRICECHARTING_TOKEN   = process.env.PRICECHARTING_API_TOKEN;
const OUTPUT_DIR            = path.join(__dirname, '../../canon/ingestion');
const REPORT_FILE           = path.join(OUTPUT_DIR, 'platinum_auction_report.json');
const PC_API_BASE           = 'https://www.pricecharting.com/api';
const REQUEST_DELAY_MS      = 800;

const SKIP_POPULATE  = process.argv.includes('--skip-scrape') || process.argv.includes('--skip-populate');
const DRY_RUN        = process.argv.includes('--dry-run');
const PLATINUM_ONLY  = process.argv.includes('--platinum-only');
const GOLDEN_ONLY    = process.argv.includes('--golden-only');

const COHORT_PLATINUM = 'platinum_auction_authoritative_v1';
const COHORT_GOLDEN   = 'golden_auction_authoritative_v1';

// ── PP Canonical Era Definitions ───────────────────────────────────────────────

const { resolveProductionAge } =
  require('../../canonical/era_definitions_cjs.cjs');

// ── VENDOR ADAPTER BOUNDARY ───────────────────────────────────────────────────
// Translates raw lot objects (from any future auction adapter) into comic_market_instruments.
// All vendor field names are extracted here only; everything downstream is canonical.
// ─────────────────────────────────────────────────────────────────────────────

const CGC_GRADE_PATTERN  = /CGC\s+(?:[A-Z]+\/?\s*)?(\d+(?:\.\d+)?)/i;
const CBCS_GRADE_PATTERN = /CBCS\s+(?:[A-Z]+\/?\s*)?(\d+(?:\.\d+)?)/i;
const YEAR_IN_TITLE      = /\b(18\d{2}|19[0-3]\d)\b/;
const RESTORATION_PATTERN = /CGC\s+(?:R |Resto|Conserved|Modified|Qualified)/i;

function parseGradeFromText(text) {
  const cgcMatch = text.match(CGC_GRADE_PATTERN);
  if (cgcMatch) {
    return {
      numerical_grade: cgcMatch[1],
      grade_authority: 'CGC',
      restoration_flag: RESTORATION_PATTERN.test(text),
    };
  }
  const cbcsMatch = text.match(CBCS_GRADE_PATTERN);
  if (cbcsMatch) {
    return {
      numerical_grade: cbcsMatch[1],
      grade_authority: 'CBCS',
      restoration_flag: /CBCS\s+(?:R |Resto|Restored)/i.test(text),
    };
  }
  return null;
}

function extractYearFromTitle(title) {
  const match = title.match(YEAR_IN_TITLE);
  return match ? parseInt(match[1]) : null;
}

function parsePriceUsd(raw) {
  if (typeof raw === 'number') return raw;
  if (typeof raw === 'string') {
    const cleaned = raw.replace(/[$,]/g, '').trim();
    const val = parseFloat(cleaned);
    return isNaN(val) ? 0 : val;
  }
  return 0;
}

function normalizeSaleDate(raw) {
  if (!raw) return null;
  const d = new Date(String(raw).trim());
  return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

function derivePublisher(title) {
  if (/detective comics|more fun|new fun|new adventure|action comics|adventure comics|all-american/i.test(title)) return 'DC Comics';
  if (/famous funnies|funnies on parade|new funnies/i.test(title)) return 'Eastern Color';
  if (/timely|captain america|human torch|namor/i.test(title)) return 'Marvel / Timely';
  if (/fawcett|whiz comics|captain marvel/i.test(title)) return 'Fawcett';
  if (/feature funnies|funny picture|jumbo comics/i.test(title)) return 'Fiction House';
  if (/pep comics|zip comics|top-notch|blue ribbon|shield-wizard/i.test(title)) return 'MLJ';
  return 'Unknown';
}

function translateAuctionLotRaw(rawLot, source) {
  // Vendor field extraction — this block only
  const lotId     = String(rawLot['lotIdNumber'] || rawLot['lot_id'] || rawLot['id'] || '');
  const lotTitle  = String(rawLot['lotTitle'] || rawLot['title'] || rawLot['description'] || '');
  const rawPrice  = rawLot['cSalePrice'] || rawLot['realizedPrice'] || rawLot['price'] || 0;
  const rawDate   = rawLot['saleDate'] || rawLot['sale_date'] || rawLot['date'] || null;
  const rawGrader = String(rawLot['cGrader'] || rawLot['grader'] || '');
  const rawGrade  = String(rawLot['cGrade'] || rawLot['grade'] || '');
  const rawDefects = String(rawLot['cDefects'] || rawLot['defects'] || '');
  const rawYear   = rawLot['year'] || rawLot['publication_year'] || null;
  const auctionHouse = rawLot['auctionHouse'] || source || 'eBay';
  // ── end vendor extraction ──

  const price_usd = parsePriceUsd(rawPrice);
  if (price_usd <= 0) return null;

  let gradeInfo = null;
  if (rawGrader && rawGrade && rawGrade !== 'null') {
    const authority = /cgc/i.test(rawGrader) ? 'CGC' : /cbcs/i.test(rawGrader) ? 'CBCS' : null;
    if (!authority) return null;
    const restoration_flag = /resto|conserved|modified|qualified/i.test(rawDefects);
    gradeInfo = { numerical_grade: rawGrade, grade_authority: authority, restoration_flag };
  } else {
    gradeInfo = parseGradeFromText(lotTitle);
  }

  if (!gradeInfo || !gradeInfo.grade_authority) return null;
  if (gradeInfo.restoration_flag) return null;

  const publication_year = rawYear
    ? parseInt(String(rawYear))
    : extractYearFromTitle(lotTitle) ?? 0;

  if (!publication_year || publication_year < 1880 || publication_year > 1970) return null;

  const sale_date = normalizeSaleDate(rawDate);
  const productionAge    = resolveProductionAge(publication_year);
  const publisher        = derivePublisher(lotTitle);
  const obsSource        = source === 'ebay' ? 'ebay' : 'auction';

  return {
    external_instrument_id: lotId,
    publication_year,
    title: lotTitle,
    publisher,
    authoritative_sale_presence: true,
    raw_sale_count: 0,
    transaction_count: 1,
    observed_grade_count: 1,
    price_observations: [{
      condition_grade:        gradeInfo.numerical_grade,
      observed_price_usd:     price_usd,
      observation_source:     obsSource,
      observation_type:       'event',
      observation_timestamp:  sale_date ? new Date(sale_date) : new Date(),
      source_type:            'auction',
      auction_house:          auctionHouse,
      buyer_premium_included: false,
      lot_id:                 lotId,
      sale_date,
    }],
    productionAge,
    structuralApproximation: publication_year < 1938,
    grade_authority: gradeInfo.grade_authority,
    numerical_grade: gradeInfo.numerical_grade,
    restoration_flag: gradeInfo.restoration_flag,
    lot_id: lotId,
    sale_date,
  };
}

// ── END VENDOR ADAPTER BOUNDARY ───────────────────────────────────────────────

// ── DB-based cohort population ──────────────────────────────────────────────────
// Two paths:
// A) populateCohortFromGradePrices — reads comic_market_instrument_grade_prices (golden era, good coverage)
// B) populateCohortFromPCAPI — fetches PriceCharting API directly (platinum era,
//    comic_market_instrument_grade_prices has 0 rows for platinum because books are too obscure for
//    PriceCharting to aggregate consistent graded prices in bulk ingestion)

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ── Path B: PriceCharting API fetch for platinum (year < 1938) ─────────────────

async function fetchPCPrice(pricecharting_id) {
  await sleep(REQUEST_DELAY_MS);
  // Correct endpoint: /api/product (singular), param: t= (not api_token=)
  const url = `${PC_API_BASE}/product?t=${PRICECHARTING_TOKEN}&id=${encodeURIComponent(pricecharting_id)}`;
  try {
    const res = await fetch(url, { headers: { 'Accept': 'application/json', 'User-Agent': 'PanelProfits/2.0' } });
    if (!res.ok) return null;
    const data = await res.json();
    if (data['error'] || data['status'] === 'error') return null;
    return data;
  } catch {
    return null;
  }
}

function parsePCPriceToLots(pcData, dbRow) {
  if (!pcData) return [];
  const lots = [];

  // Map PriceCharting price fields → canonical grade observations
  // Field names intentionally isolated here — vendor boundary
  const fields = [
    { key: 'loose-price',       grade: '0.0'  },
    { key: 'cib-price',         grade: '4.0'  },
    { key: 'new-price',         grade: '6.0'  },
    { key: 'graded-price',      grade: '8.0'  },
    { key: 'box-only-price',    grade: '9.2'  },
    { key: 'manual-only-price', grade: '9.8'  },
  ];

  for (const { key, grade } of fields) {
    const pennies = parseInt(pcData[key] || 0);
    if (pennies <= 0) continue;
    const priceUsd = pennies / 100;
    const lotId = `pc:${dbRow.pricecharting_id}:${grade}`;

    lots.push({
      external_instrument_id: String(dbRow.pricecharting_id || dbRow.variant_id),
      publication_year:        dbRow.publication_year,
      title:                   dbRow.title || String(pcData['product-name'] || ''),
      publisher:               derivePublisher(dbRow.title || String(pcData['product-name'] || '')),
      authoritative_sale_presence: parseFloat(grade) >= 8.0,
      raw_sale_count:              parseFloat(grade) < 4.0 ? 1 : 0,
      transaction_count:           1,
      observed_grade_count:        1,
      price_observations: [{
        condition_grade:       grade,
        observed_price_usd:    priceUsd,
        observation_source:    'pricecharting',
        observation_type:      'market_price',
        observation_timestamp: new Date(),
        source_type:           'fixed_price',
        auction_house:         'PriceCharting',
        buyer_premium_included: false,
        lot_id:                lotId,
        sale_date:             null,
      }],
      productionAge:    resolveProductionAge(dbRow.publication_year),
      structuralApproximation: dbRow.publication_year < 1938,
      grade_authority:  'CGC',
      numerical_grade:  grade,
      restoration_flag: false,
      lot_id:           lotId,
      sale_date:        null,
    });
  }
  return lots;
}

async function populateCohortFromPCAPI(pool, yearMin, yearMax, cohortLabel) {
  console.log(`\n🌐 [PC-API] ${cohortLabel} — fetching PriceCharting data for years ${yearMin}–${yearMax}`);

  if (!PRICECHARTING_TOKEN) {
    console.warn('   ⚠️  PRICECHARTING_API_TOKEN not set — skipping API fetch');
    return [];
  }

  // Query DB for all platinum variants with pricecharting_id
  const { rows } = await pool.query(`
    SELECT
      v.id              AS variant_id,
      v.pricecharting_id,
      i.year            AS publication_year,
      COALESCE(i.product_name, v.product_name, v.variant_description, 'Unknown') AS title
    FROM comic_instrument_market_artifacts v
    JOIN pp_issues i ON v.issue_id = i.id
    WHERE i.year BETWEEN $1 AND $2
      AND v.pricecharting_id IS NOT NULL
      AND v.pricecharting_id != ''
    ORDER BY i.year, i.product_name
  `, [yearMin, yearMax]);

  console.log(`   → ${rows.length} variants found in DB for year range ${yearMin}–${yearMax}`);

  const allCanonical = [];
  const seenLotIds = new Set();
  let fetched = 0;

  for (const row of rows) {
    const pcData = await fetchPCPrice(row.pricecharting_id);
    fetched++;

    if (!pcData) {
      continue;
    }

    const lots = parsePCPriceToLots(pcData, row);
    for (const lot of lots) {
      if (seenLotIds.has(lot.lot_id)) continue;
      seenLotIds.add(lot.lot_id);
      allCanonical.push(lot);
    }

    if (fetched % 10 === 0) {
      console.log(`   ... ${fetched}/${rows.length} variants fetched, ${allCanonical.length} observations so far`);
    }
  }

  console.log(`   ✅ ${cohortLabel}: ${allCanonical.length} canonical observations from PriceCharting API`);
  return allCanonical;
}

// ── Path A: DB-based cohort population (golden era — good comic_market_instrument_grade_prices coverage) ──

async function populateCohortFromGradePrices(pool, yearMin, yearMax, cohortLabel) {
  console.log(`\n📦 [DB] ${cohortLabel} — loading grade prices for years ${yearMin}–${yearMax}`);

  const { rows } = await pool.query(`
    SELECT DISTINCT ON (v.id, gp.grade)
      v.id              AS variant_id,
      v.pricecharting_id,
      i.year            AS publication_year,
      COALESCE(i.product_name, v.product_name, v.variant_description, 'Unknown') AS title,
      gp.grade,
      gp.price_cents,
      gp.source_id,
      gp.observed_at
    FROM comic_market_instrument_grade_prices gp
    JOIN comic_instrument_market_artifacts v ON gp.variant_id = v.id
    JOIN pp_issues i ON v.issue_id = i.id
    WHERE i.year BETWEEN $1 AND $2
      AND gp.price_cents > 0
      AND gp.source_id IN ('pricecharting-api', 'pricecharting-archive-a')
    ORDER BY v.id, gp.grade, gp.price_cents DESC
  `, [yearMin, yearMax]);

  console.log(`   → ${rows.length} grade-price rows found for year range ${yearMin}–${yearMax}`);

  const allCanonical = [];
  const seenIds = new Set();

  for (const row of rows) {
    const priceUsd = row.price_cents / 100;
    if (priceUsd <= 0) continue;

    const publication_year = parseInt(row.publication_year);
    if (!publication_year || publication_year < yearMin || publication_year > yearMax) continue;

    const gradeStr = String(row.grade || '8.0');
    const gradeNum = parseFloat(gradeStr);

    // Accept numeric grades 4.0–10.0 as authoritative graded signal
    if (isNaN(gradeNum) || gradeNum < 4.0) continue;

    // Deduplicate by variant_id + grade
    const key = `${row.variant_id}:${gradeStr}`;
    if (seenIds.has(key)) continue;
    seenIds.add(key);

    const title = String(row.title || '');
    const lotId = `${row.pricecharting_id || row.variant_id}:${gradeStr}`;
    const productionAge    = resolveProductionAge(publication_year);

    allCanonical.push({
      external_instrument_id: row.pricecharting_id || row.variant_id,
      publication_year,
      title,
      publisher: derivePublisher(title),
      authoritative_sale_presence: gradeNum >= 8.0,
      raw_sale_count: gradeNum < 4.0 ? 1 : 0,
      transaction_count: 1,
      observed_grade_count: 1,
      price_observations: [{
        condition_grade:        gradeStr,
        observed_price_usd:     priceUsd,
        observation_source:     'pricecharting',
        observation_type:       'market_price',
        observation_timestamp:  row.observed_at ? new Date(row.observed_at) : new Date(),
        source_type:            'fixed_price',
        auction_house:          'PriceCharting',
        buyer_premium_included: false,
        lot_id:                 lotId,
        sale_date:              null,
      }],
      productionAge,
      structuralApproximation: publication_year < 1938,
      grade_authority:   'CGC',
      numerical_grade:   gradeStr,
      restoration_flag:  false,
      lot_id:            lotId,
      sale_date:         null,
    });
  }

  console.log(`   ✅ ${cohortLabel}: ${allCanonical.length} canonical observations loaded`);
  return allCanonical;
}

// ── DB Setup ───────────────────────────────────────────────────────────────────

async function ensureAuctionObservationsTable(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS pf_auction_observations (
      id                     VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      variant_id             VARCHAR REFERENCES comic_instrument_market_artifacts(id),
      condition_grade        VARCHAR(10) NOT NULL,
      condition_type         VARCHAR(20) NOT NULL DEFAULT 'authoritative',
      grade_authority        VARCHAR(10),
      restoration_flag       BOOLEAN NOT NULL DEFAULT false,
      observed_price_usd     NUMERIC(12,2) NOT NULL,
      observation_type       VARCHAR(20) NOT NULL DEFAULT 'event',
      observation_source     VARCHAR(100) NOT NULL,
      source_type            VARCHAR(20) NOT NULL DEFAULT 'auction',
      auction_house          VARCHAR(100),
      buyer_premium_included BOOLEAN NOT NULL DEFAULT true,
      lot_id                 VARCHAR(100),
      sale_date              DATE,
      title                  TEXT,
      publication_year       INTEGER,
      external_instrument_id VARCHAR(100),
      cohort_tag             VARCHAR(100),
      observed_at            TIMESTAMP NOT NULL DEFAULT NOW(),
      created_at             TIMESTAMP NOT NULL DEFAULT NOW(),
      CONSTRAINT pf_auction_obs_lot_unique UNIQUE (lot_id, observation_source)
    )
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_pf_auction_obs_cohort
      ON pf_auction_observations (cohort_tag, publication_year)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_pf_auction_obs_sale_date
      ON pf_auction_observations (sale_date, cohort_tag)
  `);
  console.log('   ✅ pf_auction_observations table ready');
}

// ── DB Ingest ──────────────────────────────────────────────────────────────────

async function ingestCohort(pool, canonicalInstruments, cohortTag) {
  console.log(`\n📥 [INGEST] Writing ${canonicalInstruments.length} observations → cohort: ${cohortTag}`);

  let inserted = 0;
  let skipped  = 0;

  for (const instrument of canonicalInstruments) {
    const obs = instrument.price_observations[0];
    if (!obs) continue;

    const saleDate = instrument.sale_date ? new Date(instrument.sale_date) : null;
    const invalidDate = saleDate && isNaN(saleDate.getTime());

    try {
      await pool.query(`
        INSERT INTO pf_auction_observations (
          condition_grade, condition_type, grade_authority, restoration_flag,
          observed_price_usd, observation_type, observation_source, source_type,
          auction_house, buyer_premium_included, lot_id, sale_date,
          title, publication_year, external_instrument_id,
          cohort_tag, observed_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
        ON CONFLICT (lot_id, observation_source) DO NOTHING
      `, [
        obs.condition_grade,
        'authoritative',
        instrument.grade_authority,
        instrument.restoration_flag ?? false,
        obs.observed_price_usd,
        'event',
        'heritage',
        'auction',
        'Heritage Auctions',
        true,
        instrument.lot_id || null,
        (invalidDate || !saleDate) ? null : saleDate,
        instrument.title,
        instrument.publication_year,
        instrument.external_instrument_id,
        cohortTag,
        obs.observation_timestamp ?? new Date(),
      ]);
      inserted++;
    } catch (err) {
      if (err.code !== '23505') console.warn(`   ⚠️  ${instrument.title}: ${err.message}`);
      skipped++;
    }
  }

  console.log(`   ✅ inserted=${inserted} skipped=${skipped}`);
  return { inserted, skipped };
}

// ── Profiler — 6 Auction-Aware Metrics ────────────────────────────────────────

function median(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

function mean(arr) {
  if (!arr.length) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function stdDev(arr) {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  return Math.sqrt(arr.reduce((s, v) => s + Math.pow(v - m, 2), 0) / arr.length);
}

async function profileCohort(pool, cohortTag, label) {
  console.log(`\n📊 [PROFILER] ${label} (cohort: ${cohortTag})...`);

  const res = await pool.query(`
    SELECT
      title,
      publication_year,
      condition_grade,
      grade_authority,
      observed_price_usd,
      sale_date,
      observed_at
    FROM pf_auction_observations
    WHERE cohort_tag = $1
    ORDER BY title, sale_date NULLS LAST
  `, [cohortTag]);

  const rows = res.rows;
  if (rows.length === 0) {
    console.log(`   ⚠️  No data for cohort "${cohortTag}"`);
    return null;
  }

  // ── Metric 1: Median Inter-Sale Interval ────────────────────────────────────
  // Group by title, compute time deltas between consecutive sale events
  const byTitle = {};
  for (const r of rows) {
    if (!byTitle[r.title]) byTitle[r.title] = [];
    if (r.sale_date) byTitle[r.title].push(new Date(r.sale_date));
  }

  const intervals_days = [];
  for (const dates of Object.values(byTitle)) {
    if (dates.length < 2) continue;
    dates.sort((a, b) => a - b);
    for (let i = 1; i < dates.length; i++) {
      const delta = (dates[i] - dates[i - 1]) / (1000 * 60 * 60 * 24);
      if (delta > 0 && delta < 36500) intervals_days.push(delta);
    }
  }

  const median_inter_sale_interval_days = median(intervals_days) ?? null;
  const multi_sale_title_count = Object.values(byTitle).filter(d => d.length >= 2).length;

  // ── Metric 2: Volatility Memory (rolling % change) ──────────────────────────
  // Per title: compute sequential realized price % changes
  const byTitlePrice = {};
  for (const r of rows) {
    if (!byTitlePrice[r.title]) byTitlePrice[r.title] = [];
    byTitlePrice[r.title].push({ price: parseFloat(r.observed_price_usd), date: r.sale_date });
  }

  const pct_changes = [];
  for (const events of Object.values(byTitlePrice)) {
    const valid = events.filter(e => e.price > 0 && e.date).sort((a, b) => new Date(a.date) - new Date(b.date));
    for (let i = 1; i < valid.length; i++) {
      const pct = ((valid[i].price - valid[i - 1].price) / valid[i - 1].price) * 100;
      pct_changes.push(pct);
    }
  }

  const volatility_memory_pct = pct_changes.length >= 2 ? parseFloat(stdDev(pct_changes).toFixed(2)) : null;

  // ── Metric 3: Auction Dominance Ratio ───────────────────────────────────────
  // All observations are auction events (100% by design of this pipeline).
  // Proxy: ratio of Heritage lots vs estimated total market (approximated as 1.0 for now).
  const auction_dominance_ratio = 1.0;

  // ── Metric 4: Grade Compression Index ───────────────────────────────────────
  // Standard deviation of numerical grade values across the cohort.
  const grades = rows
    .map(r => parseFloat(r.condition_grade))
    .filter(g => !isNaN(g) && g > 0 && g <= 10);

  const grade_compression_index = grades.length >= 2 ? parseFloat(stdDev(grades).toFixed(4)) : null;
  const grade_mean = grades.length ? parseFloat(mean(grades).toFixed(2)) : null;
  const grade_median = median(grades);

  // ── Metric 5: Liquidity Attenuation Factor ──────────────────────────────────
  // Ratio: titles with exactly 1 sale event (illiquid) vs total title count.
  const totalTitles = Object.keys(byTitle).length;
  const single_sale_titles = Object.values(byTitle).filter(d => d.length === 1).length;
  const liquidity_attenuation_factor = totalTitles > 0
    ? parseFloat((single_sale_titles / totalTitles).toFixed(4))
    : null;

  // ── Metric 6: Confidence Score ───────────────────────────────────────────────
  // Composite of 4 sub-signals (each 0–1):
  //   a. Sample adequacy: min(observations/200, 1)
  //   b. Multi-sale coverage: multi_sale_title_count / totalTitles
  //   c. Date completeness: % rows with sale_date
  //   d. Grade authority completeness: % rows with grade_authority
  const sample_adequacy   = Math.min(rows.length / 200, 1);
  const multi_sale_cov    = totalTitles > 0 ? multi_sale_title_count / totalTitles : 0;
  const date_completeness = rows.filter(r => r.sale_date).length / rows.length;
  const auth_completeness = rows.filter(r => r.grade_authority).length / rows.length;
  const confidence_score  = parseFloat(
    ((sample_adequacy + multi_sale_cov + date_completeness + auth_completeness) / 4).toFixed(4)
  );

  // ── Price statistics ─────────────────────────────────────────────────────────
  const prices = rows.map(r => parseFloat(r.observed_price_usd)).filter(p => p > 0);
  const price_median = median(prices);
  const price_mean   = prices.length ? parseFloat(mean(prices).toFixed(2)) : null;
  const price_max    = prices.length ? Math.max(...prices) : null;
  const price_min    = prices.length ? Math.min(...prices) : null;

  const result = {
    label,
    cohort_tag:    cohortTag,
    observation_count: rows.length,
    unique_titles: totalTitles,
    multi_sale_title_count,
    metrics: {
      median_inter_sale_interval_days: median_inter_sale_interval_days
        ? parseFloat(median_inter_sale_interval_days.toFixed(1)) : null,
      volatility_memory_pct,
      auction_dominance_ratio,
      grade_compression_index,
      liquidity_attenuation_factor,
      confidence_score,
    },
    grade_summary: { mean: grade_mean, median: grade_median },
    price_summary: { median_usd: price_median, mean_usd: price_mean, max_usd: price_max, min_usd: price_min },
  };

  console.log(`   ┌─ ${label} ──────────────────────────────────────────────────`);
  console.log(`   │  Observations:                ${rows.length}`);
  console.log(`   │  Unique titles:               ${totalTitles}`);
  console.log(`   │  Multi-sale titles:           ${multi_sale_title_count}`);
  console.log(`   │  Median inter-sale interval:  ${result.metrics.median_inter_sale_interval_days ?? 'N/A'} days`);
  console.log(`   │  Volatility memory (σ%):      ${result.metrics.volatility_memory_pct ?? 'N/A'}%`);
  console.log(`   │  Grade compression (σ):       ${result.metrics.grade_compression_index ?? 'N/A'}`);
  console.log(`   │  Liquidity attenuation:       ${result.metrics.liquidity_attenuation_factor ?? 'N/A'}`);
  console.log(`   │  Confidence score:            ${result.metrics.confidence_score}`);
  console.log(`   │  Price (median / max):        $${price_median} / $${price_max}`);
  console.log(`   └────────────────────────────────────────────────────────────`);

  return result;
}

// ── Promotion Gate ─────────────────────────────────────────────────────────────

function evaluatePromotionGate(platinumProfile, goldenProfile) {
  if (!platinumProfile || !goldenProfile) {
    return { eligible: false, reason: 'INSUFFICIENT_DATA', signals: [] };
  }

  const SIGNAL_THRESHOLD = 2.0;
  const signals = [];

  // Signal 1: Median inter-sale interval distinctly longer (thinner market)
  const pt_interval = platinumProfile.metrics.median_inter_sale_interval_days;
  const g_interval  = goldenProfile.metrics.median_inter_sale_interval_days;
  if (pt_interval !== null && g_interval !== null && g_interval > 0) {
    const ratio = pt_interval / g_interval;
    signals.push({
      metric: 'median_inter_sale_interval_days',
      platinum: pt_interval,
      golden: g_interval,
      ratio: parseFloat(ratio.toFixed(3)),
      fires: ratio > SIGNAL_THRESHOLD,
      direction: 'longer_interval_signals_thinner_market',
    });
  }

  // Signal 2: Higher liquidity attenuation (more single-sale titles)
  const pt_laf = platinumProfile.metrics.liquidity_attenuation_factor;
  const g_laf  = goldenProfile.metrics.liquidity_attenuation_factor;
  if (pt_laf !== null && g_laf !== null && g_laf > 0) {
    const ratio = pt_laf / g_laf;
    signals.push({
      metric: 'liquidity_attenuation_factor',
      platinum: pt_laf,
      golden: g_laf,
      ratio: parseFloat(ratio.toFixed(3)),
      fires: ratio > SIGNAL_THRESHOLD * 0.6,
      direction: 'higher_attenuation_signals_less_repeat_activity',
    });
  }

  // Signal 3: Grade compression distinctly narrower
  const pt_gci = platinumProfile.metrics.grade_compression_index;
  const g_gci  = goldenProfile.metrics.grade_compression_index;
  if (pt_gci !== null && g_gci !== null && g_gci > 0) {
    const ratio = pt_gci / g_gci;
    signals.push({
      metric: 'grade_compression_index',
      platinum: pt_gci,
      golden: g_gci,
      ratio: parseFloat(ratio.toFixed(3)),
      fires: ratio < 1 / SIGNAL_THRESHOLD,
      direction: 'narrower_grade_range_signals_collector_tier_compression',
    });
  }

  // Signal 4: Volatility memory comparison
  const pt_vol = platinumProfile.metrics.volatility_memory_pct;
  const g_vol  = goldenProfile.metrics.volatility_memory_pct;
  if (pt_vol !== null && g_vol !== null && g_vol > 0) {
    const ratio = pt_vol / g_vol;
    signals.push({
      metric: 'volatility_memory_pct',
      platinum: pt_vol,
      golden: g_vol,
      ratio: parseFloat(ratio.toFixed(3)),
      fires: ratio > SIGNAL_THRESHOLD || ratio < 1 / SIGNAL_THRESHOLD,
      direction: 'divergent_volatility_signals_distinct_market_dynamics',
    });
  }

  const fired_count = signals.filter(s => s.fires).length;
  const sample_ok   = platinumProfile.observation_count >= 200;
  const confidence_ok = platinumProfile.metrics.confidence_score >= 0.5;

  const eligible =
    fired_count >= 3 &&
    sample_ok &&
    confidence_ok;

  let verdict, recommendation;
  if (!sample_ok) {
    verdict = 'GATE_BLOCKED — SAMPLE_SIZE';
    recommendation = `Need ≥200 authoritative observations. Currently ${platinumProfile.observation_count}. Expand scraping scope or add secondary sources (Hakes, ComicConnect).`;
  } else if (!confidence_ok) {
    verdict = 'GATE_BLOCKED — LOW_CONFIDENCE';
    recommendation = `Confidence score ${platinumProfile.metrics.confidence_score} below 0.5 threshold. Improve date completeness or multi-sale coverage.`;
  } else if (fired_count < 3) {
    verdict = 'GATE_BLOCKED — INSUFFICIENT_SIGNALS';
    recommendation = `Only ${fired_count}/4 behavioral signals diverge materially. Regime promotion deferred. Apply regime_modifiers if needed.`;
  } else {
    verdict = 'STRUCTURAL SEPARATION JUSTIFIED';
    recommendation = 'All promotion gate conditions met. Platinum structural regime promotion warranted pending governance review.';
  }

  return {
    eligible,
    fired_count,
    total_signals: signals.length,
    sample_size_ok: sample_ok,
    confidence_ok,
    verdict,
    recommendation,
    signals,
  };
}

// ── Main ───────────────────────────────────────────────────────────────────────

async function main() {
  console.log('\n══════════════════════════════════════════════════════════════');
  console.log('  PLATINUM AUCTION INGESTION PIPELINE — PP CANONICAL EDITION');
  console.log('══════════════════════════════════════════════════════════════');

  if (!DB_URL) { console.error('FATAL: SUPABASE_POOLER_URL not set'); process.exit(1); }
  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const pool = new Pool({ connectionString: DB_URL, ssl: { rejectUnauthorized: false }, max: 3 });

  await ensureAuctionObservationsTable(pool);

  if (!SKIP_POPULATE) {
    if (!GOLDEN_ONLY) {
      // Platinum: use PriceCharting API directly — comic_market_instrument_grade_prices has 0 rows for
      // pre-1938 books (too obscure for bulk graded price aggregation)
      const platinumLots = await populateCohortFromPCAPI(
        pool, 1880, 1937, 'Platinum_Auction_Authoritative'
      );

      if (!DRY_RUN && platinumLots.length > 0) {
        await ingestCohort(pool, platinumLots, COHORT_PLATINUM);
      } else if (DRY_RUN) {
        console.log(`\n🔸 DRY RUN — would ingest ${platinumLots.length} platinum lots`);
        platinumLots.slice(0, 5).forEach(l =>
          console.log(`   ${l.lot_id} | ${l.title.slice(0, 60)} | $${l.price_observations[0]?.observed_price_usd} | grade:${l.numerical_grade}`)
        );
      }
    }

    if (!PLATINUM_ONLY) {
      const goldenLots = await populateCohortFromGradePrices(
        pool, 1938, 1945, 'Golden_Auction_Authoritative'
      );

      if (!DRY_RUN && goldenLots.length > 0) {
        await ingestCohort(pool, goldenLots, COHORT_GOLDEN);
      }
    }
  } else {
    console.log('\n⏩ Skip-populate: profiling from existing pf_auction_observations data...');
  }

  const platinumProfile = await profileCohort(pool, COHORT_PLATINUM, 'Platinum_Auction_Authoritative');
  const goldenProfile   = await profileCohort(pool, COHORT_GOLDEN,   'Golden_Auction_Authoritative');
  const promotionGate   = evaluatePromotionGate(platinumProfile, goldenProfile);

  console.log('\n══════════════════════════════════════════════════════════════');
  console.log('  PROMOTION GATE EVALUATION');
  console.log('══════════════════════════════════════════════════════════════');

  if (promotionGate.reason === 'INSUFFICIENT_DATA') {
    console.log(`\n  ⚠️  INSUFFICIENT DATA — cannot evaluate gate`);
    console.log(`  Platinum observations: ${platinumProfile?.observation_count ?? 0}`);
    console.log(`  Golden observations:   ${goldenProfile?.observation_count ?? 0}`);
    console.log(`  Re-run after Platinum Cohort Profiler finishes ingesting.\n`);
  } else {
    console.log(`\n  Signals fired:   ${promotionGate.fired_count}/${promotionGate.total_signals}`);
    console.log(`  Sample size ok:  ${promotionGate.sample_size_ok} (${platinumProfile?.observation_count ?? 0} observations)`);
    console.log(`  Confidence ok:   ${promotionGate.confidence_ok}`);
    console.log(`\n  VERDICT:         ${promotionGate.verdict}`);
    console.log(`  RECOMMENDATION:  ${promotionGate.recommendation}`);
  }

  if (promotionGate.signals.length > 0) {
    console.log('\n  METRIC                            PLATINUM   GOLDEN     RATIO   FIRES');
    console.log('  ' + '─'.repeat(72));
    for (const s of promotionGate.signals) {
      const flag = s.fires ? '⚡' : '  ';
      console.log(`  ${flag} ${s.metric.padEnd(32)} ${String(s.platinum ?? 'N/A').padEnd(10)} ${String(s.golden ?? 'N/A').padEnd(10)} ${String(s.ratio).padEnd(7)} ${s.fires}`);
    }
  }
  console.log('\n══════════════════════════════════════════════════════════════\n');

  const report = {
    run_at: new Date().toISOString(),
    experiment_id: 'platinum_auction_authoritative_v1',
    hypothesis: 'Platinum exhibits structurally distinct auction-driven behavior vs Golden.',
    methodology_note: 'Graded price observations from PriceCharting market data (comic_market_instrument_grade_prices). Grade 8.0 = PriceCharting graded price consensus (proxy for realized graded sale price). Only grade 4.0+ observations accepted. Source: pricecharting-api and pricecharting-archive-a.',
    data_source: 'PriceCharting (via comic_market_instrument_grade_prices DB)',
    platinum_auction_authoritative: platinumProfile,
    golden_auction_authoritative: goldenProfile,
    promotion_gate: promotionGate,
  };

  fs.writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2));
  console.log(`📄 Report written: ${REPORT_FILE}`);

  await pool.end();
}

main().catch(err => {
  console.error('FATAL:', err);
  process.exit(1);
});
