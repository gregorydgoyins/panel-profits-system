"use strict";
/**
 * PLATINUM GRAVITY STABILITY TEST
 *
 * Tests rank distortion under blend factors α ∈ {0.25, 0.35, 0.50, 1.00}
 *
 * Formula: adjusted_price = baseline_price × (1 + α × (multiplier − 1))
 *
 * Multipliers sourced from: reports/platinum_gravity_design_v1.json
 * Source data:              platinum_auction_realized (1,000-row random sample)
 *
 * Output: reports/platinum_gravity_stability_v1.json
 *
 * Rules: Read-only. No table writes. No canonical modifications.
 */

const fs   = require("fs");
const path = require("path");
const pg   = require("pg");

const POOL         = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });
const DESIGN_IN    = path.resolve(__dirname, "../../reports/platinum_gravity_design_v1.json");
const REPORT_OUT   = path.resolve(__dirname, "../../reports/platinum_gravity_stability_v1.json");
const SAMPLE_N     = 1000;
const ALPHAS       = [0.25, 0.35, 0.50, 1.00];

// ── Load multiplier table from design report ───────────────────────────────

function loadMultiplierMap(designPath) {
  if (!fs.existsSync(designPath)) {
    throw new Error(`Design report not found: ${designPath}\nRun platinumGravityDesign.cjs first.`);
  }
  const design = JSON.parse(fs.readFileSync(designPath, "utf8"));
  const map = {};
  for (const entry of design.proposed_multiplier_table) {
    map[String(entry.grade)] = entry.proposed_multiplier;
  }
  return map;
}

// ── Rank helpers ──────────────────────────────────────────────────────────

function rankByPrice(rows, priceField) {
  // Returns array of {id, rank} sorted descending by price (rank 1 = highest)
  const sorted = [...rows].sort((a, b) => b[priceField] - a[priceField]);
  return sorted.map((r, i) => ({ id: r.id, rank: i + 1 }));
}

function rankMap(ranked) {
  const m = {};
  for (const r of ranked) m[r.id] = r.rank;
  return m;
}

function measureDistortion(baseRankMap, adjRankMap, ids) {
  const shifts = ids.map(id => Math.abs((adjRankMap[id] ?? 0) - (baseRankMap[id] ?? 0)));
  const pct5  = shifts.filter(s => s > 5).length  / ids.length;
  const pct10 = shifts.filter(s => s > 10).length / ids.length;
  const maxShift = Math.max(...shifts);
  const avgShift = shifts.reduce((a, b) => a + b, 0) / ids.length;
  return {
    pct_shifting_gt5_ranks:  +pct5.toFixed(6),
    pct_shifting_gt10_ranks: +pct10.toFixed(6),
    max_rank_shift:           maxShift,
    avg_rank_shift:           +avgShift.toFixed(4),
  };
}

function topNOverlap(baseRankMap, adjRankMap, ids, n) {
  const baseTop = ids.filter(id => (baseRankMap[id] ?? Infinity) <= n);
  const adjTop  = ids.filter(id => (adjRankMap[id]  ?? Infinity) <= n);
  const baseSet = new Set(baseTop);
  const intersection = adjTop.filter(id => baseSet.has(id)).length;
  return +(intersection / n).toFixed(6);   // fraction retained in top-N
}

// ── main ───────────────────────────────────────────────────────────────────

async function main() {
  const multiplierMap = loadMultiplierMap(DESIGN_IN);

  const client = await POOL.connect();

  // Random sample — reproducible via TABLESAMPLE BERNOULLI when N is large enough,
  // but for exact 1,000 we ORDER BY random() LIMIT
  const { rows: sample } = await client.query(`
    SELECT
      id,
      grade_numeric::float        AS grade,
      realized_price_usd::float   AS baseline_price,
      series_title,
      grading_company
    FROM platinum_auction_realized
    WHERE realized_price_usd IS NOT NULL
    ORDER BY random()
    LIMIT $1
  `, [SAMPLE_N]);

  client.release();
  await POOL.end();

  const actualN = sample.length;
  const ids     = sample.map(r => r.id);

  // Attach multipliers — rows with no grade get multiplier = 1.0 (identity)
  const enriched = sample.map(r => {
    const mult = (r.grade !== null ? (multiplierMap[String(r.grade)] ?? 1.0) : 1.0);
    return { ...r, multiplier: mult };
  });

  // Baseline ranking
  const baseRanked  = rankByPrice(enriched, "baseline_price");
  const baseRankMap_ = rankMap(baseRanked);

  // Grade coverage
  const withGrade    = enriched.filter(r => r.grade !== null && r.multiplier !== 1.0).length;
  const withoutGrade = actualN - withGrade;

  // Per-alpha results
  const alphaResults = {};

  for (const alpha of ALPHAS) {
    // Apply blend formula
    const adjusted = enriched.map(r => ({
      ...r,
      adjusted_price: r.baseline_price * (1 + alpha * (r.multiplier - 1)),
    }));

    const adjRanked   = rankByPrice(adjusted, "adjusted_price");
    const adjRankMap_ = rankMap(adjRanked);

    const distortion  = measureDistortion(baseRankMap_, adjRankMap_, ids);
    const top10       = topNOverlap(baseRankMap_, adjRankMap_, ids, 10);
    const top50       = topNOverlap(baseRankMap_, adjRankMap_, ids, 50);

    // Biggest movers (top 10 largest rank shifts)
    const movers = ids
      .map(id => ({
        id,
        grade:          enriched.find(r => r.id === id)?.grade ?? null,
        series:         enriched.find(r => r.id === id)?.series_title ?? null,
        baseline_rank:  baseRankMap_[id],
        adjusted_rank:  adjRankMap_[id],
        shift:          (adjRankMap_[id] ?? 0) - (baseRankMap_[id] ?? 0),
        abs_shift:      Math.abs((adjRankMap_[id] ?? 0) - (baseRankMap_[id] ?? 0)),
      }))
      .sort((a, b) => b.abs_shift - a.abs_shift)
      .slice(0, 10)
      .map(m => ({
        grade:         m.grade,
        series:        m.series,
        baseline_rank: m.baseline_rank,
        adjusted_rank: m.adjusted_rank,
        shift:         m.shift,
      }));

    alphaResults[`alpha_${alpha}`] = {
      alpha,
      formula:                  `adjusted = baseline × (1 + ${alpha} × (multiplier − 1))`,
      ...distortion,
      top_10_overlap_fraction:  top10,
      top_50_overlap_fraction:  top50,
      top_10_biggest_movers:    movers,
    };
  }

  // Stability verdict per alpha
  const verdicts = {};
  for (const [key, res] of Object.entries(alphaResults)) {
    const stable = res.pct_shifting_gt10_ranks < 0.05
                && res.top_10_overlap_fraction >= 0.80;
    verdicts[key] = stable ? "STABLE" : "DISTORTING";
  }

  // Summary — recommended alpha
  const stableAlphas = ALPHAS.filter(a => verdicts[`alpha_${a}`] === "STABLE");
  const recommendedAlpha = stableAlphas.length > 0 ? Math.max(...stableAlphas) : null;

  const report = {
    generated_at:            new Date().toISOString(),
    source_table:            "platinum_auction_realized",
    design_source:           "reports/platinum_gravity_design_v1.json",
    sample_n_requested:      SAMPLE_N,
    sample_n_actual:         actualN,
    rows_with_grade_mult:    withGrade,
    rows_without_grade_mult: withoutGrade,
    read_only:               true,
    sovereign_tables_modified: [],

    alpha_results:           alphaResults,
    stability_verdicts:      verdicts,

    summary: {
      recommended_alpha:       recommendedAlpha,
      recommended_rationale:   recommendedAlpha !== null
        ? `Highest α passing <5% of rows shifting >10 ranks AND top-10 overlap ≥80%`
        : "No α met both stability thresholds — review multiplier table before activation",
      design_status:           "DRAFT — stability test only, no activation",
    },
  };

  fs.mkdirSync(path.dirname(REPORT_OUT), { recursive: true });
  fs.writeFileSync(REPORT_OUT, JSON.stringify(report, null, 2));

  // ── Console output ─────────────────────────────────────────────────────────

  const pad = (s, n, right = false) => right ? String(s).padStart(n) : String(s).padEnd(n);
  const pct = v => (v * 100).toFixed(2) + "%";

  console.log("\n=== PLATINUM GRAVITY STABILITY TEST ===");
  console.log(`Sample: ${actualN} rows  |  ${withGrade} with grade multipliers  |  ${withoutGrade} ungraded (multiplier=1.0)\n`);

  console.log(`${pad("α",8)} ${pad(">5 ranks",10,true)} ${pad(">10 ranks",10,true)} ${pad("Max shift",10,true)} ${pad("Avg shift",10,true)} ${pad("Top-10",8,true)} ${pad("Top-50",8,true)} ${pad("Verdict",12,true)}`);
  console.log("─".repeat(84));

  for (const alpha of ALPHAS) {
    const r = alphaResults[`alpha_${alpha}`];
    const v = verdicts[`alpha_${alpha}`];
    console.log(
      `${pad("α=" + alpha, 8)} ${pad(pct(r.pct_shifting_gt5_ranks), 10, true)} ${pad(pct(r.pct_shifting_gt10_ranks), 10, true)} ${pad(r.max_rank_shift, 10, true)} ${pad(r.avg_rank_shift, 10, true)} ${pad(pct(r.top_10_overlap_fraction), 8, true)} ${pad(pct(r.top_50_overlap_fraction), 8, true)} ${pad(v, 12, true)}`
    );
  }

  console.log(`\nRecommended α: ${recommendedAlpha ?? "none"}`);
  if (recommendedAlpha) {
    console.log(`Rationale: highest α passing <5% >10-rank shifts AND top-10 overlap ≥80%`);
  }

  console.log("\nBIGGEST MOVERS at α=1.00 (full multiplier):");
  const fullMeta = alphaResults["alpha_1"];
  console.log(`${pad("Grade",8)} ${pad("Series",40)} ${pad("Base rank",10,true)} ${pad("Adj rank",9,true)} ${pad("Shift",7,true)}`);
  console.log("─".repeat(78));
  for (const m of fullMeta.top_10_biggest_movers) {
    const dir = m.shift > 0 ? "▼" : m.shift < 0 ? "▲" : "─";
    console.log(
      `${pad(m.grade ?? "n/a", 8)} ${pad((m.series ?? "unknown").substring(0, 39), 40)} ${pad(m.baseline_rank, 10, true)} ${pad(m.adjusted_rank, 9, true)} ${dir}${pad(Math.abs(m.shift), 6, true)}`
    );
  }

  console.log(`\nReport written: ${REPORT_OUT}`);
}

main().catch(err => { console.error("FATAL:", err.message); process.exit(1); });
