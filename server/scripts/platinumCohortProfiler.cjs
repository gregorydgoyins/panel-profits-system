"use strict";

/**
 * PLATINUM COHORT EXTRACTION + BEHAVIOR PROFILER
 *
 * Phase A — Discover pre-1938 comic products from PriceCharting
 * Phase B — Ingest into canonical pp_series/pp_issues/comic_instrument_market_artifacts/pf_price_history
 * Phase C — Compute 5 behavioral metrics across platinum cohort
 * Phase D — Golden control group (1938-1945) via same pipeline
 * Phase E — Comparative statistical verdict
 *
 * Run: node server/scripts/platinumCohortProfiler.cjs
 * Flags: --skip-ingest  (run profiler only, assumes data already ingested)
 *        --skip-discovery (use existing seed file)
 *        --dry-run      (discovery only, no DB writes)
 */

const fs      = require("fs");
const path    = require("path");
const crypto  = require("crypto");
const { Pool } = require("pg");

// ── Config ────────────────────────────────────────────────────────────────────

const PC_TOKEN    = process.env.PRICECHARTING_API_TOKEN;
const DB_URL      = process.env.SUPABASE_POOLER_URL;
const OUTPUT_DIR  = path.join(__dirname, "../../canon/ingestion");
const SEED_FILE   = path.join(OUTPUT_DIR, "platinum_seed_ids.json");
const GOLDEN_FILE = path.join(OUTPUT_DIR, "golden_control_seed_ids.json");
const REPORT_FILE = path.join(OUTPUT_DIR, "platinum_cohort_report.json");

const PLATINUM_CAP  = 1000;
const GOLDEN_CAP    = 1000;
const API_DELAY_MS  = 1200;
const MIN_GRADES    = 2;       // Skip instruments with fewer grade price points
const SOURCE_ID     = "pricecharting-platinum-cohort";
const GOLDEN_SOURCE = "pricecharting-golden-control";

const SKIP_INGEST    = process.argv.includes("--skip-ingest");
const SKIP_DISCOVERY = process.argv.includes("--skip-discovery");
const DRY_RUN        = process.argv.includes("--dry-run");

// ── Known Platinum Age series (publication start pre-1938) ────────────────────

const PLATINUM_SERIES = [
  "Detective Comics",
  "More Fun Comics",
  "Adventure Comics",
  "New Fun Comics",
  "New Adventure Comics",
  "Famous Funnies",
  "Popular Comics",
  "Funny Pages",
  "King Comics",
  "The Funnies",
  "New Comics",
  "Funny Picture Stories",
  "Comics Magazine",
  "Star Comics",
  "Ace Comics",
  "Crackajack Funnies",
  "Feature Funnies",
  "Tip Top Comics",
  "Mickey Mouse Magazine",
  "Big Book of Fun Comics",
  "Century of Comics",
  "Wow What a Magazine",
  "All-American Comics",
  "Action Comics",
  "Superman",
  "Batman",
  "Flash Comics",
  "Whiz Comics",
  "All-Star Comics",
  "Marvel Comics",
  "Smash Comics",
  "Hit Comics",
  "National Comics",
  "Military Comics",
  "Police Comics",
  "Plastic Man",
  "Big Shot Comics",
  "Comic Cavalcade",
  "Sensation Comics",
  "Star Spangled Comics",
];

const GOLDEN_SERIES = [
  "Action Comics",
  "Detective Comics",
  "Superman",
  "Batman",
  "Flash Comics",
  "All-Star Comics",
  "Marvel Comics",
  "Marvel Mystery Comics",
  "Captain America Comics",
  "Wonder Woman",
  "Sensation Comics",
  "More Fun Comics",
  "Adventure Comics",
  "All-American Comics",
  "Green Lantern",
  "Comic Cavalcade",
  "Star Spangled Comics",
  "Military Comics",
  "Police Comics",
  "Plastic Man",
  "Hit Comics",
  "National Comics",
  "Smash Comics",
  "Whiz Comics",
  "Captain Marvel Adventures",
  "Wow Comics",
  "Master Comics",
  "Fawcett Comics",
  "Crime Does Not Pay",
  "Sub-Mariner Comics",
  "Human Torch",
  "All Winners Comics",
  "Young Allies",
  "Kid Komics",
  "Daring Mystery Comics",
  "Mystic Comics",
  "USA Comics",
];

// ── Reject patterns ───────────────────────────────────────────────────────────

const REJECT_PATTERNS = [
  /trade paperback/i, /\btpb\b/i, /omnibus/i, /treasury/i, /annual/i,
  /giant size/i, /80.page/i, /100.page/i, /bound volume/i, /hardcover/i,
  /complete collection/i, /archive/i, /absolute/i, /compendium/i,
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function uuid() { return crypto.randomUUID(); }

function slugify(str) {
  return String(str).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function parseProductName(name) {
  const yearMatch  = name.match(/\((\d{4})\)/);
  const issueMatch = name.match(/#(\d+(?:\.\d+)?)/);
  let series = name
    .replace(/\s*\(\d{4}\)\s*/g, "")
    .replace(/\s*#\d+(?:\.\d+)?\s*/g, "")
    .replace(/\[.*?\]/g, "")
    .trim();
  return {
    series:  series || name,
    issue:   issueMatch ? issueMatch[1] : "1",
    year:    yearMatch  ? parseInt(yearMatch[1]) : null,
  };
}

function publisherFromConsoleName(consoleName) {
  const lc = (consoleName || "").toLowerCase();
  if (lc.includes("dc") || lc.includes("detective comics") || lc.includes("all-american")) return "DC Comics";
  if (lc.includes("marvel") || lc.includes("timely"))  return "Marvel";
  if (lc.includes("fawcett"))  return "Fawcett";
  if (lc.includes("quality"))  return "Quality";
  if (lc.includes("mlj"))      return "MLJ";
  if (lc.includes("fox"))      return "Fox";
  return "Unknown";
}

function isReject(productName) {
  return REJECT_PATTERNS.some(p => p.test(productName));
}

function isComic(product) {
  const cn = (product["console-name"] || "").toLowerCase();
  const pn = product["product-name"] || "";
  return cn.includes("comic") || pn.match(/#\d+/) || pn.match(/\(\d{4}\)/);
}

// ── PriceCharting API ─────────────────────────────────────────────────────────

async function pcSearch(query) {
  await sleep(API_DELAY_MS);
  const url = `https://www.pricecharting.com/api/products?t=${PC_TOKEN}&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { "User-Agent": "PanelProfits/1.0" } });
  if (res.status === 429) { await sleep(15000); return pcSearch(query); }
  if (!res.ok) return [];
  const data = await res.json();
  if (data.status === "error") return [];
  return data.products || [];
}

async function pcProductDetail(id) {
  await sleep(API_DELAY_MS);
  const url = `https://www.pricecharting.com/api/product?t=${PC_TOKEN}&id=${id}`;
  const res = await fetch(url, { headers: { "User-Agent": "PanelProfits/1.0" } });
  if (res.status === 429) { await sleep(15000); return pcProductDetail(id); }
  if (!res.ok) return null;
  const data = await res.json();
  if (data.status === "error") return null;
  return data;
}

// Grade ladder extraction from PriceCharting product detail
const GRADE_MAP = [
  { field: "loose-price",       grade: "0.0"  },
  { field: "cib-price",         grade: "4.0"  },
  { field: "new-price",         grade: "6.0"  },
  { field: "graded-price",      grade: "8.0"  },
  { field: "box-only-price",    grade: "9.2"  },
  { field: "manual-only-price", grade: "9.8"  },
];

function extractLadder(detail) {
  return GRADE_MAP
    .filter(g => detail[g.field] && detail[g.field] > 0)
    .map(g => ({ grade: g.grade, priceCents: Math.round(detail[g.field]) }));
}

// ── Phase A — Discovery ───────────────────────────────────────────────────────

async function discoverCohort(seriesList, yearFilter, cap, label) {
  console.log(`\n🔍 [${label}] Discovering ${cap} instruments from ${seriesList.length} series...`);
  const seen    = new Set();
  const results = [];

  for (const series of seriesList) {
    if (results.length >= cap) break;

    console.log(`   → ${series}...`);
    const products = await pcSearch(series);

    for (const p of products) {
      if (results.length >= cap) break;
      const pn = p["product-name"] || "";
      if (!isComic(p))        continue;
      if (isReject(pn))       continue;
      if (seen.has(p.id))     continue;

      const { year } = parseProductName(pn);
      if (!year || !yearFilter(year)) continue;

      seen.add(p.id);
      results.push({
        id:           p.id,
        productName:  pn,
        year,
        consoleName:  p["console-name"] || "",
        loosePrice:   p["loose-price"]   || 0,
        gradedPrice:  p["graded-price"]  || 0,
        salesVolume:  parseInt(p["sales-volume"] || "0") || 0,
      });
    }
  }

  console.log(`   ✅ ${label}: ${results.length} instruments found`);
  return results;
}

// ── Phase B — Canonical Ingest ────────────────────────────────────────────────

async function ingestCohort(pool, seedData, sourceId, label) {
  console.log(`\n📥 [${label}] Ingesting ${seedData.length} instruments into canonical pipeline...`);
  let ingested = 0;
  let skipped  = 0;

  for (const seed of seedData) {
    const detail = await pcProductDetail(seed.id);
    if (!detail) { skipped++; continue; }

    const ladder = extractLadder(detail);
    if (ladder.length < MIN_GRADES) { skipped++; continue; }

    const { series, issue, year } = parseProductName(seed.productName);
    const publisher = publisherFromConsoleName(seed.consoleName);
    const slug      = slugify(series) + (year ? `-${year}` : "");
    const workSlug  = slug;

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      // pp_series — upsert
      const workRes = await client.query(`
        INSERT INTO pp_series (id, name, publisher, slug, pricecharting_console, series_start_year, status, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, 'active', NOW(), NOW())
        ON CONFLICT (slug) DO UPDATE SET
          publisher  = EXCLUDED.publisher,
          updated_at = NOW()
        RETURNING id
      `, [uuid(), series, publisher, workSlug, seed.consoleName, year]);
      const workId = workRes.rows[0].id;

      // pp_issues — find or create (no unique constraint on pricecharting_id)
      const existingIssue = await client.query(
        `SELECT id FROM pp_issues WHERE pricecharting_id = $1 LIMIT 1`,
        [String(seed.id)]
      );
      let issueId;
      if (existingIssue.rows.length > 0) {
        issueId = existingIssue.rows[0].id;
        await client.query(
          `UPDATE pp_issues SET work_id=$1, year=$2, updated_at=NOW() WHERE id=$3`,
          [workId, year, issueId]
        );
      } else {
        const issueRes = await client.query(`
          INSERT INTO pp_issues (id, work_id, issue_number, year, pricecharting_id, product_name, is_priceable, status, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6, true, 'active', NOW(), NOW())
          RETURNING id
        `, [uuid(), workId, issue, year, String(seed.id), seed.productName]);
        issueId = issueRes.rows[0].id;
      }

      // comic_instrument_market_artifacts — upsert on pricecharting_id (has UNIQUE constraint)
      const variantRes = await client.query(`
        INSERT INTO comic_instrument_market_artifacts (id, issue_id, variant_key, product_name, pricecharting_id, is_priceable, created_at, updated_at)
        VALUES ($1, $2, 'base', $3, $4, true, NOW(), NOW())
        ON CONFLICT (pricecharting_id) DO UPDATE SET
          issue_id   = EXCLUDED.issue_id,
          updated_at = NOW()
        RETURNING id
      `, [uuid(), issueId, seed.productName, String(seed.id)]);
      const variantId = variantRes.rows[0].id;

      // pf_price_history — insert ladder, skip grades already recorded for this source
      for (const { grade, priceCents } of ladder) {
        const exists = await client.query(
          `SELECT 1 FROM pf_price_history WHERE variant_id=$1 AND grade=$2 AND source_id=$3 LIMIT 1`,
          [variantId, grade, sourceId]
        );
        if (exists.rows.length === 0) {
          await client.query(`
            INSERT INTO pf_price_history (id, variant_id, grade, price_cents, source_id, observed_at)
            VALUES ($1, $2, $3, $4, $5, NOW())
          `, [uuid(), variantId, grade, priceCents, sourceId]);
        }
      }

      await client.query("COMMIT");
      ingested++;

      if (ingested % 50 === 0) {
        console.log(`   ... ${ingested} ingested, ${skipped} skipped`);
      }
    } catch (err) {
      await client.query("ROLLBACK");
      console.error(`   ⚠️  ${seed.productName}: ${err.message}`);
      skipped++;
    } finally {
      client.release();
    }
  }

  console.log(`   ✅ ${label} ingest complete: ${ingested} ingested, ${skipped} skipped`);
  return ingested;
}

// ── Phase C/D — Behavioral Profiler ──────────────────────────────────────────

async function profileCohort(pool, seedData, yearMin, yearMax, label) {
  console.log(`\n📊 [${label}] Computing behavioral metrics (year ${yearMin}–${yearMax})...`);

  // Metric 1 — Sales Cadence (from seed data salesVolume)
  const volumes       = seedData.map(s => s.salesVolume).filter(v => v !== null);
  const deadMarketPct = volumes.length ? Math.round((volumes.filter(v => v === 0).length / volumes.length) * 100) : 0;
  const sortedVol     = [...volumes].sort((a, b) => a - b);
  const medianVolume  = sortedVol.length ? sortedVol[Math.floor(sortedVol.length / 2)] : 0;
  const meanVolume    = volumes.length ? Math.round(volumes.reduce((a, b) => a + b, 0) / volumes.length) : 0;

  // Metrics 2-5 — from pf_price_history
  const priceRes = await pool.query(`
    SELECT
      v.id                                         AS variant_id,
      v.pricecharting_id,
      COUNT(DISTINCT ph.grade)                     AS grade_count,
      MAX(ph.price_cents)                          AS max_price,
      MIN(ph.price_cents)                          AS min_price,
      MAX(CASE WHEN ph.grade = '8.0' THEN ph.price_cents END) AS graded_price
    FROM comic_instrument_market_artifacts v
    JOIN pp_issues i   ON v.issue_id  = i.id
    JOIN pp_series  w   ON i.work_id   = w.id
    JOIN pf_price_history ph ON ph.variant_id = v.id
    WHERE i.year >= $1 AND i.year ${yearMax ? '<= $2' : 'IS NOT NULL'}
      AND i.year IS NOT NULL
      AND ph.source_id LIKE 'pricecharting%'
    GROUP BY v.id, v.pricecharting_id
    HAVING COUNT(DISTINCT ph.grade) >= 1
  `, yearMax ? [yearMin, yearMax] : [yearMin]);

  const rows = priceRes.rows;
  if (rows.length === 0) {
    console.log(`   ⚠️  No price history rows found for ${label} cohort. Run ingest first.`);
    return null;
  }

  // Metric 2 — Grade Spread (max/min ratio per instrument)
  const spreads = rows
    .filter(r => r.min_price > 0)
    .map(r => parseFloat(r.max_price) / parseFloat(r.min_price));
  const sortedSpreads  = [...spreads].sort((a, b) => a - b);
  const medianSpread   = sortedSpreads.length ? sortedSpreads[Math.floor(sortedSpreads.length / 2)] : 0;
  const meanSpread     = spreads.length ? (spreads.reduce((a, b) => a + b, 0) / spreads.length) : 0;

  // Metric 3 — Liquidity Depth (% with 4+ grades priced)
  const gradeCounts    = rows.map(r => parseInt(r.grade_count));
  const liquidCount    = gradeCounts.filter(g => g >= 4).length;
  const liquidPct      = rows.length ? Math.round((liquidCount / rows.length) * 100) : 0;
  const meanGrades     = rows.length ? (gradeCounts.reduce((a, b) => a + b, 0) / rows.length).toFixed(2) : 0;

  // Metric 4 — Census Density Proxy (same as meanGrades, framed as density)
  const densityScore   = parseFloat(meanGrades);

  // Metric 5 — Price Level (median 8.0-grade price)
  const gradedPrices   = rows
    .filter(r => r.graded_price && r.graded_price > 0)
    .map(r => parseInt(r.graded_price));
  const sortedPrices   = [...gradedPrices].sort((a, b) => a - b);
  const medianGraded8  = sortedPrices.length ? sortedPrices[Math.floor(sortedPrices.length / 2)] : 0;

  const result = {
    label,
    cohortSize:         seedData.length,
    dbInstruments:      rows.length,
    salesCadence: {
      medianSalesVolume:  medianVolume,
      meanSalesVolume:    meanVolume,
      deadMarketPct:      deadMarketPct,
    },
    gradeSpread: {
      medianSpread:       parseFloat(medianSpread.toFixed(2)),
      meanSpread:         parseFloat(meanSpread.toFixed(2)),
    },
    liquidityDepth: {
      pctWith4PlusGrades: liquidPct,
      totalInstruments:   rows.length,
      liquidInstruments:  liquidCount,
    },
    censusDensity: {
      meanGradesPerInstrument: densityScore,
    },
    priceLevel: {
      medianGraded8Cents: medianGraded8,
      medianGraded8USD:   (medianGraded8 / 100).toFixed(2),
    },
  };

  // Print table
  console.log(`\n   ┌─ ${label.toUpperCase()} METRICS ─────────────────────────────`);
  console.log(`   │  Instruments in DB:        ${rows.length}`);
  console.log(`   │  Seed cohort size:         ${seedData.length}`);
  console.log(`   │  Sales cadence (median):   ${medianVolume} volume`);
  console.log(`   │  Dead market (%):          ${deadMarketPct}%`);
  console.log(`   │  Grade spread (median):    ${medianSpread.toFixed(2)}x`);
  console.log(`   │  Liquid instruments (%):   ${liquidPct}%`);
  console.log(`   │  Mean grades/instrument:   ${meanGrades}`);
  console.log(`   │  Median 8.0 price:         $${(medianGraded8 / 100).toFixed(2)}`);
  console.log(`   └──────────────────────────────────────────────────`);

  return result;
}

// ── Phase E — Comparative Verdict ─────────────────────────────────────────────

function computeVerdict(platinum, golden) {
  if (!platinum || !golden) return { verdict: "INSUFFICIENT DATA", signals: [] };

  const signals = [];

  // Sales cadence: lower volume = thinner market (platinum should be worse)
  const volRatio = golden.salesCadence.medianSalesVolume > 0
    ? platinum.salesCadence.medianSalesVolume / golden.salesCadence.medianSalesVolume
    : null;
  if (volRatio !== null && volRatio < 0.5) {
    signals.push({ metric: "sales_cadence", direction: "PLATINUM_WORSE", ratio: volRatio.toFixed(3) });
  } else {
    signals.push({ metric: "sales_cadence", direction: "COMPARABLE", ratio: volRatio?.toFixed(3) ?? "N/A" });
  }

  // Dead market: higher dead% = worse
  const deadDelta = platinum.salesCadence.deadMarketPct - golden.salesCadence.deadMarketPct;
  if (deadDelta > 20) {
    signals.push({ metric: "dead_market_pct", direction: "PLATINUM_WORSE", delta: `+${deadDelta}%` });
  } else {
    signals.push({ metric: "dead_market_pct", direction: "COMPARABLE", delta: `${deadDelta}%` });
  }

  // Grade spread: higher spread = more grade-compression distortion
  const spreadRatio = golden.gradeSpread.medianSpread > 0
    ? platinum.gradeSpread.medianSpread / golden.gradeSpread.medianSpread
    : null;
  if (spreadRatio !== null && (spreadRatio > 2.0 || spreadRatio < 0.5)) {
    signals.push({ metric: "grade_spread", direction: "PLATINUM_DIFFERENT", ratio: spreadRatio.toFixed(3) });
  } else {
    signals.push({ metric: "grade_spread", direction: "COMPARABLE", ratio: spreadRatio?.toFixed(3) ?? "N/A" });
  }

  // Liquidity depth: lower liquid% = worse
  const liquidDelta = platinum.liquidityDepth.pctWith4PlusGrades - golden.liquidityDepth.pctWith4PlusGrades;
  if (liquidDelta < -20) {
    signals.push({ metric: "liquidity_depth", direction: "PLATINUM_WORSE", delta: `${liquidDelta}%` });
  } else {
    signals.push({ metric: "liquidity_depth", direction: "COMPARABLE", delta: `${liquidDelta}%` });
  }

  // Census density: lower mean grades = sparser
  const densityRatio = golden.censusDensity.meanGradesPerInstrument > 0
    ? platinum.censusDensity.meanGradesPerInstrument / golden.censusDensity.meanGradesPerInstrument
    : null;
  if (densityRatio !== null && densityRatio < 0.5) {
    signals.push({ metric: "census_density", direction: "PLATINUM_WORSE", ratio: densityRatio.toFixed(3) });
  } else {
    signals.push({ metric: "census_density", direction: "COMPARABLE", ratio: densityRatio?.toFixed(3) ?? "N/A" });
  }

  // Price level: lower median price = different floor
  const priceRatio = golden.priceLevel.medianGraded8Cents > 0
    ? platinum.priceLevel.medianGraded8Cents / golden.priceLevel.medianGraded8Cents
    : null;
  if (priceRatio !== null && (priceRatio > 2.0 || priceRatio < 0.5)) {
    signals.push({ metric: "price_level", direction: "PLATINUM_DIFFERENT", ratio: priceRatio.toFixed(3) });
  } else {
    signals.push({ metric: "price_level", direction: "COMPARABLE", ratio: priceRatio?.toFixed(3) ?? "N/A" });
  }

  const separationCount = signals.filter(
    s => s.direction === "PLATINUM_WORSE" || s.direction === "PLATINUM_DIFFERENT"
  ).length;

  const verdict = separationCount >= 3
    ? "STRUCTURAL SEPARATION JUSTIFIED"
    : separationCount >= 2
    ? "BORDERLINE — MORE DATA NEEDED"
    : "CULTURAL LABEL ONLY";

  const recommendation = separationCount >= 3
    ? "Platinum earns its own structural regime table. Proceed with recalibration."
    : separationCount >= 2
    ? "Insufficient separation to justify regime split. Expand cohort and re-run."
    : "Platinum stays as cultural display label. Golden regime math governs it.";

  return { verdict, recommendation, separationCount, signals };
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  console.log("\n======================================================================");
  console.log("  PLATINUM COHORT EXTRACTION + BEHAVIOR PROFILER");
  console.log("======================================================================");

  if (!PC_TOKEN) { console.error("FATAL: PRICECHARTING_API_TOKEN not set"); process.exit(1); }
  if (!DB_URL)   { console.error("FATAL: SUPABASE_POOLER_URL not set"); process.exit(1); }
  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const pool = new Pool({ connectionString: DB_URL, ssl: { rejectUnauthorized: false }, max: 3 });

  // ── Phase A: Discovery ──────────────────────────────────────────────────────
  let platinumSeed, goldenSeed;

  if (SKIP_DISCOVERY && fs.existsSync(SEED_FILE) && fs.existsSync(GOLDEN_FILE)) {
    console.log("\n⏩ Skipping discovery — loading existing seed files...");
    platinumSeed = JSON.parse(fs.readFileSync(SEED_FILE, "utf8"));
    goldenSeed   = JSON.parse(fs.readFileSync(GOLDEN_FILE, "utf8"));
    console.log(`   Platinum seed: ${platinumSeed.length} products`);
    console.log(`   Golden seed:   ${goldenSeed.length} products`);
  } else {
    platinumSeed = await discoverCohort(
      PLATINUM_SERIES,
      year => year < 1938,
      PLATINUM_CAP,
      "PLATINUM"
    );
    goldenSeed = await discoverCohort(
      GOLDEN_SERIES,
      year => year >= 1938 && year <= 1945,
      GOLDEN_CAP,
      "GOLDEN"
    );

    fs.writeFileSync(SEED_FILE,   JSON.stringify(platinumSeed, null, 2));
    fs.writeFileSync(GOLDEN_FILE, JSON.stringify(goldenSeed,   null, 2));
    console.log(`\n💾 Seed files written:`);
    console.log(`   ${SEED_FILE}`);
    console.log(`   ${GOLDEN_FILE}`);
  }

  if (DRY_RUN) {
    console.log("\n🔸 DRY RUN — stopping before DB writes.");
    console.log(`   Platinum: ${platinumSeed.length} products would be ingested`);
    console.log(`   Golden:   ${goldenSeed.length} products would be ingested`);
    console.log(`\n   Sample platinum products:`);
    platinumSeed.slice(0, 10).forEach(p => console.log(`   ${p.id} | ${p.productName} (${p.year})`));
    await pool.end();
    return;
  }

  // ── Phase B: Ingest ─────────────────────────────────────────────────────────
  if (!SKIP_INGEST) {
    await ingestCohort(pool, platinumSeed, SOURCE_ID,     "PLATINUM");
    await ingestCohort(pool, goldenSeed,   GOLDEN_SOURCE, "GOLDEN");
  } else {
    console.log("\n⏩ Skipping ingest — profiling from existing DB data...");
  }

  // ── Phase C/D: Profile ──────────────────────────────────────────────────────
  const platinumProfile = await profileCohort(pool, platinumSeed, 0,    1937, "PLATINUM");
  const goldenProfile   = await profileCohort(pool, goldenSeed,   1938, 1945, "GOLDEN");

  // ── Phase E: Verdict ────────────────────────────────────────────────────────
  const { verdict, recommendation, separationCount, signals } = computeVerdict(platinumProfile, goldenProfile);

  console.log("\n======================================================================");
  console.log("  COMPARATIVE VERDICT");
  console.log("======================================================================");
  console.log(`  Separation signals: ${separationCount}/6`);
  signals.forEach(s => {
    const flag = s.direction === "COMPARABLE" ? "  " : "⚡";
    const ratio = s.ratio ? `(ratio: ${s.ratio})` : s.delta ? `(delta: ${s.delta})` : "";
    console.log(`  ${flag} ${s.metric.padEnd(22)} ${s.direction} ${ratio}`);
  });
  console.log(`\n  VERDICT:         ${verdict}`);
  console.log(`  RECOMMENDATION:  ${recommendation}`);
  console.log("======================================================================\n");

  // ── Write report ────────────────────────────────────────────────────────────
  const report = {
    run_at:               new Date().toISOString(),
    platinum_cohort_size: platinumSeed.length,
    golden_cohort_size:   goldenSeed.length,
    platinum_metrics:     platinumProfile,
    golden_metrics:       goldenProfile,
    comparative: {
      separation_signals:  separationCount,
      signals,
      verdict,
      recommendation,
    },
  };

  fs.writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2));
  console.log(`📄 Full report written to:\n   ${REPORT_FILE}`);

  await pool.end();
}

main().catch(err => {
  console.error("FATAL:", err.message);
  process.exit(1);
});
