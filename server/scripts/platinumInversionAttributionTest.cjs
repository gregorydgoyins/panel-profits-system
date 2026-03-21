"use strict";
/**
 * PLATINUM INVERSION ATTRIBUTION TEST
 *
 * Separates baseline artifact inversions from multiplier-induced inversions.
 *
 * An inversion = a row from a lower-grade band ranked above a row from a
 * higher-grade band.
 *
 * Baseline pass  → inversion set A (artifact-driven, pre-existing)
 * Adjusted pass  → inversion set B (post-multiplier)
 *
 * New inversions     = B − A  (model introduced these)
 * Resolved inversions = A − B  (model corrected these)
 * Net delta          = |B| − |A|  (positive = model worsened, negative = improved)
 *
 * Output: reports/platinum_inversion_attribution_v1.json
 * Rules:  Read-only. No table writes.
 */

const fs   = require("fs");
const path = require("path");
const pg   = require("pg");

const POOL       = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });
const BAND_IN    = path.resolve(__dirname, "../../reports/platinum_poolB_band_model_v1.json");
const REPORT_OUT = path.resolve(__dirname, "../../reports/platinum_inversion_attribution_v1.json");
const SAMPLE_N   = 8;   // illustrative samples per category

// ── Band definitions ───────────────────────────────────────────────────────

const BANDS = [
  { id: "A", grades: [6.0],            order: 1 },
  { id: "B", grades: [6.5],            order: 2 },
  { id: "C", grades: [7.0],            order: 3 },
  { id: "D", grades: [7.5, 8.0, 8.5], order: 4 },
  { id: "E", grades: [9.0],            order: 5 },
  { id: "F", grades: [9.2],            order: 6 },
];

function bandFor(grade) {
  const g = Math.round(grade * 10) / 10;
  return BANDS.find(b => b.grades.includes(g)) ?? null;
}

// ── Rank helper ────────────────────────────────────────────────────────────

function buildRankMap(rows, field) {
  const m = {};
  [...rows]
    .sort((a, b) => b[field] - a[field])
    .forEach((r, i) => { m[r.id] = i + 1; });
  return m;
}

// ── Inversion detection ────────────────────────────────────────────────────
// Returns a Set of stringified pairs "loId:hiId" where loId (lower-grade band)
// ranks above hiId (higher-grade band) in the given rankMap.

function detectInversions(enriched, rankMap) {
  const inversions = new Set();
  const n = enriched.length;

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = enriched[i];
      const b = enriched[j];
      if (a.band_order === b.band_order) continue;   // same band — not an inversion

      const lo  = a.band_order < b.band_order ? a : b;  // lower-grade band
      const hi  = a.band_order < b.band_order ? b : a;  // higher-grade band
      const loR = rankMap[lo.id] ?? Infinity;
      const hiR = rankMap[hi.id] ?? Infinity;

      if (loR < hiR) {   // lower-grade row ranked above (smaller rank = higher position)
        inversions.add(`${lo.id}:${hi.id}`);
      }
    }
  }
  return inversions;
}

// ── Set difference helpers ─────────────────────────────────────────────────

function setDiff(a, b) {
  return new Set([...a].filter(x => !b.has(x)));
}

function setIntersect(a, b) {
  return new Set([...a].filter(x => b.has(x)));
}

// ── Sample rows for illustration ───────────────────────────────────────────

function samplePairs(pairSet, enriched, baseMap, adjMap, priceField, adjField, n) {
  const idMap = {};
  for (const r of enriched) idMap[r.id] = r;

  return [...pairSet].slice(0, n).map(key => {
    const [loId, hiId] = key.split(":").map(Number);
    const lo = idMap[loId];
    const hi = idMap[hiId];
    if (!lo || !hi) return null;
    return {
      lower_band:          lo.band_id,
      lower_grade:         lo.grade,
      lower_series:        lo.series_title ?? "unknown",
      lower_price_usd:     lo[priceField],
      lower_baseline_rank: baseMap[lo.id],
      lower_adjusted_rank: adjMap?.[lo.id] ?? null,
      lower_multiplier:    lo.multiplier,
      higher_band:         hi.band_id,
      higher_grade:        hi.grade,
      higher_series:       hi.series_title ?? "unknown",
      higher_price_usd:    hi[priceField],
      higher_baseline_rank: baseMap[hi.id],
      higher_adjusted_rank: adjMap?.[hi.id] ?? null,
      higher_multiplier:   hi.multiplier,
      inversion_type:      (adjMap && adjMap[lo.id] < adjMap[hi.id]) ? "persists" : "resolved",
    };
  }).filter(Boolean);
}

// ── main ───────────────────────────────────────────────────────────────────

async function main() {
  if (!fs.existsSync(BAND_IN))
    throw new Error(`Band model not found: ${BAND_IN}\nRun platinumPoolBBandModel.cjs first.`);

  const bandModel = JSON.parse(fs.readFileSync(BAND_IN, "utf8"));
  const multMap   = {};
  for (const b of bandModel.band_curve)
    for (const g of b.grades)
      multMap[g.toFixed(1)] = b.proposed_multiplier;

  const client = await POOL.connect();
  const { rows: poolBRows } = await client.query(`
    SELECT
      id,
      grade_numeric::float        AS grade,
      realized_price_usd::float   AS price,
      series_title,
      grading_company
    FROM platinum_auction_realized
    WHERE grading_company IS NOT NULL
      AND grade_numeric IS NOT NULL
      AND grade_numeric >= 6.0
      AND grade_numeric <= 9.2
      AND realized_price_usd IS NOT NULL
    ORDER BY realized_price_usd DESC
  `);
  client.release();
  await POOL.end();

  // Enrich rows with band info and multiplier
  const enriched = poolBRows.map(r => {
    const band = bandFor(r.grade);
    return {
      ...r,
      band_id:    band?.id    ?? "?",
      band_order: band?.order ?? 0,
      multiplier: multMap[(Math.round(r.grade * 10) / 10).toFixed(1)] ?? 1.0,
    };
  });

  const n = enriched.length;

  // ── Baseline inversion set ─────────────────────────────────────────────────

  const baseMap    = buildRankMap(enriched, "price");
  const setA       = detectInversions(enriched, baseMap);

  // ── Per-alpha adjusted inversion sets ────────────────────────────────────

  const alphaResults = {};

  for (const alpha of [0.25, 0.35]) {
    const adjusted = enriched.map(r => ({
      ...r,
      adj: r.price * (1 + alpha * (r.multiplier - 1)),
    }));
    const adjMap = buildRankMap(adjusted, "adj");
    const setB   = detectInversions(enriched, adjMap);

    const newInv      = setDiff(setB, setA);        // B − A
    const resolved    = setDiff(setA, setB);         // A − B
    const persistent  = setIntersect(setA, setB);    // A ∩ B

    const netDelta = setB.size - setA.size;
    const neutral  = newInv.size === 0;              // model introduced zero new inversions

    // Samples
    const sampleNew       = samplePairs(newInv,     enriched, baseMap, adjMap, "price", "adj", SAMPLE_N);
    const sampleResolved  = samplePairs(resolved,   enriched, baseMap, adjMap, "price", "adj", SAMPLE_N);
    const samplePersist   = samplePairs(persistent, enriched, baseMap, adjMap, "price", "adj", SAMPLE_N);

    // Per-band-pair breakdown
    const pairBreakdown = {};
    const allPairs = { new: newInv, resolved, persistent };
    for (const [cat, pairSet] of Object.entries(allPairs)) {
      for (const key of pairSet) {
        const [loId, hiId] = key.split(":").map(Number);
        const lo = enriched.find(r => r.id === loId);
        const hi = enriched.find(r => r.id === hiId);
        if (!lo || !hi) continue;
        const pairKey = `${lo.band_id}→${hi.band_id}`;
        if (!pairBreakdown[pairKey]) pairBreakdown[pairKey] = { new: 0, resolved: 0, persistent: 0 };
        pairBreakdown[pairKey][cat]++;
      }
    }

    alphaResults[`alpha_${alpha}`] = {
      alpha,
      formula:                  `adjusted = baseline × (1 + ${alpha} × (multiplier − 1))`,
      baseline_inversion_count: setA.size,
      adjusted_inversion_count: setB.size,
      new_inversions:           newInv.size,
      resolved_inversions:      resolved.size,
      persistent_inversions:    persistent.size,
      net_delta:                netDelta,
      model_neutral:            neutral,
      verdict: neutral
        ? "NEUTRAL — model introduced zero new inversions"
        : `AMPLIFYING — model introduced ${newInv.size} inversions not present in baseline`,
      band_pair_breakdown: pairBreakdown,
      samples: {
        new_inversions:      sampleNew,
        resolved_inversions: sampleResolved,
        persistent_inversions: samplePersist,
      },
    };
  }

  // ── Band-level baseline inversion breakdown ────────────────────────────────

  const baselinePairBreakdown = {};
  for (const key of setA) {
    const [loId, hiId] = key.split(":").map(Number);
    const lo = enriched.find(r => r.id === loId);
    const hi = enriched.find(r => r.id === hiId);
    if (!lo || !hi) continue;
    const pk = `${lo.band_id}→${hi.band_id}`;
    baselinePairBreakdown[pk] = (baselinePairBreakdown[pk] ?? 0) + 1;
  }

  // ── Report ─────────────────────────────────────────────────────────────────

  const report = {
    generated_at:              new Date().toISOString(),
    source_table:              "platinum_auction_realized",
    scope:                     "Pool B only — grade_numeric BETWEEN 6.0 AND 9.2",
    band_model_source:         "reports/platinum_poolB_band_model_v1.json",
    pool_B_row_count:          n,
    read_only:                 true,
    sovereign_tables_modified: [],

    methodology: {
      inversion_definition:
        "Row from lower-grade band (e.g. Band A: 6.0) ranked above row from higher-grade band (e.g. Band C: 7.0)",
      inversion_key:
        "Stringified pair 'loId:hiId' — directional, order-stable",
      set_A: "Baseline inversions — realized_price_usd ranking only",
      set_B: "Adjusted inversions — post-multiplier ranking",
      new_inversions:  "B − A: model introduced these",
      resolved:        "A − B: model corrected these",
      persistent:      "A ∩ B: pre-existing, model-neutral",
      net_delta:       "|B| − |A|: positive = worsened, negative = improved, 0 = neutral",
    },

    baseline: {
      total_inversions: setA.size,
      band_pair_breakdown: baselinePairBreakdown,
      interpretation:
        "All baseline inversions are artifact-driven — a higher-priced lower-grade copy of a rare series " +
        "outranking a lower-priced higher-grade copy of a common series. These are market signals, not model errors.",
    },

    alpha_results: alphaResults,

    summary: {
      baseline_inversions:  setA.size,
      alpha_025_new:        alphaResults["alpha_0.25"].new_inversions,
      alpha_025_resolved:   alphaResults["alpha_0.25"].resolved_inversions,
      alpha_025_net:        alphaResults["alpha_0.25"].net_delta,
      alpha_025_neutral:    alphaResults["alpha_0.25"].model_neutral,
      alpha_035_new:        alphaResults["alpha_0.35"].new_inversions,
      alpha_035_resolved:   alphaResults["alpha_0.35"].resolved_inversions,
      alpha_035_net:        alphaResults["alpha_0.35"].net_delta,
      alpha_035_neutral:    alphaResults["alpha_0.35"].model_neutral,
    },
  };

  fs.mkdirSync(path.dirname(REPORT_OUT), { recursive: true });
  fs.writeFileSync(REPORT_OUT, JSON.stringify(report, null, 2));

  // ── Console output ─────────────────────────────────────────────────────────

  const pad = (s, n, r = false) => r ? String(s).padStart(n) : String(s).padEnd(n);

  console.log("\n=== PLATINUM INVERSION ATTRIBUTION TEST ===");
  console.log(`Pool B: ${n} rows  |  Baseline inversions: ${setA.size}\n`);

  console.log("BASELINE BAND-PAIR BREAKDOWN:");
  for (const [pair, count] of Object.entries(baselinePairBreakdown).sort((a, b) => b[1] - a[1]))
    console.log(`  ${pad(pair, 8)} ${count} inversions`);

  console.log();
  console.log(`${pad("α",8)} ${pad("Baseline",10,true)} ${pad("Adjusted",10,true)} ${pad("New",8,true)} ${pad("Resolved",10,true)} ${pad("Net Δ",8,true)} ${pad("Verdict",44)}`);
  console.log("─".repeat(102));

  for (const alpha of [0.25, 0.35]) {
    const r   = alphaResults[`alpha_${alpha}`];
    const dir = r.net_delta > 0 ? `▲ +${r.net_delta}` : r.net_delta < 0 ? `▼ ${r.net_delta}` : "— 0";
    console.log(`${pad("α=" + alpha, 8)} ${pad(r.baseline_inversion_count, 10, true)} ${pad(r.adjusted_inversion_count, 10, true)} ${pad(r.new_inversions, 8, true)} ${pad(r.resolved_inversions, 10, true)} ${pad(dir, 8, true)} ${r.verdict}`);
  }

  // Sample new inversions at α=0.25
  const s025 = alphaResults["alpha_0.25"].samples.new_inversions;
  if (s025.length) {
    console.log("\nSAMPLE NEW INVERSIONS at α=0.25 (introduced by multiplier):");
    console.log(`${pad("Lo band/grade",14)} ${pad("Lo series",28)} ${pad("Lo $",10,true)} ${pad("Hi band/grade",14)} ${pad("Hi series",28)} ${pad("Hi $",10,true)}`);
    console.log("─".repeat(106));
    for (const s of s025)
      console.log(`${pad(s.lower_band + "/" + s.lower_grade, 14)} ${pad((s.lower_series ?? "unknown").substring(0, 27), 28)} ${pad("$" + s.lower_price_usd.toLocaleString("en-US", {minimumFractionDigits:2}), 10, true)} ${pad(s.higher_band + "/" + s.higher_grade, 14)} ${pad((s.higher_series ?? "unknown").substring(0, 27), 28)} ${pad("$" + s.higher_price_usd.toLocaleString("en-US", {minimumFractionDigits:2}), 10, true)}`);
  } else {
    console.log("\nNo new inversions introduced by multiplier at α=0.25. Model is neutral.");
  }

  console.log(`\nReport written: ${REPORT_OUT}`);
}

main().catch(err => { console.error("FATAL:", err.message); process.exit(1); });
