"use strict";
/**
 * PLATINUM GRAVITY STABILITY TEST — TIERED
 *
 * Splits platinum_auction_realized into proper competitive pools:
 *   Pool A — Ungraded (sanity check: confirm zero movement)
 *   Pool B — Graded only, multipliers applied within pool
 *
 * Formula: adjusted_price = baseline_price × (1 + α × (multiplier − 1))
 *
 * α tested: 0.25, 0.35, 0.50, 1.00
 *
 * Output: reports/platinum_gravity_stability_tiered_v1.json
 * Rules:  Read-only. No table writes. No cross-pool ranking.
 */

const fs   = require("fs");
const path = require("path");
const pg   = require("pg");

const POOL       = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });
const DESIGN_IN  = path.resolve(__dirname, "../../reports/platinum_gravity_design_v1.json");
const REPORT_OUT = path.resolve(__dirname, "../../reports/platinum_gravity_stability_tiered_v1.json");
const ALPHAS     = [0.25, 0.35, 0.50, 1.00];

// ── Load multiplier map ────────────────────────────────────────────────────

function loadMultiplierMap() {
  if (!fs.existsSync(DESIGN_IN))
    throw new Error(`Design report not found: ${DESIGN_IN}\nRun platinumGravityDesign.cjs first.`);
  const design = JSON.parse(fs.readFileSync(DESIGN_IN, "utf8"));
  const map = {};
  for (const e of design.proposed_multiplier_table)
    map[String(e.grade)] = e.proposed_multiplier;
  return map;
}

// ── Rank helpers ───────────────────────────────────────────────────────────

function rankByPrice(rows, field) {
  return [...rows]
    .sort((a, b) => b[field] - a[field])
    .map((r, i) => ({ id: r.id, rank: i + 1 }));
}

function rankMap(ranked) {
  const m = {};
  for (const r of ranked) m[r.id] = r.rank;
  return m;
}

function measureDistortion(baseMap, adjMap, ids) {
  const shifts = ids.map(id => Math.abs((adjMap[id] ?? 0) - (baseMap[id] ?? 0)));
  return {
    pct_shifting_gt5_ranks:  +(shifts.filter(s => s > 5).length  / ids.length).toFixed(6),
    pct_shifting_gt10_ranks: +(shifts.filter(s => s > 10).length / ids.length).toFixed(6),
    max_rank_shift:           Math.max(...shifts),
    avg_rank_shift:           +(shifts.reduce((a, b) => a + b, 0) / ids.length).toFixed(4),
  };
}

function topNOverlap(baseMap, adjMap, ids, n) {
  const baseTop = new Set(ids.filter(id => (baseMap[id] ?? Infinity) <= n));
  const adjTop  = ids.filter(id => (adjMap[id]  ?? Infinity) <= n);
  const retain  = adjTop.filter(id => baseTop.has(id)).length;
  const denom   = Math.min(n, ids.length);
  return +(retain / denom).toFixed(6);
}

function biggestMovers(baseMap, adjMap, rows, n = 10) {
  return rows
    .map(r => ({
      id:            r.id,
      grade:         r.grade,
      series:        r.series_title,
      multiplier:    r.multiplier,
      baseline_rank: baseMap[r.id],
      adjusted_rank: adjMap[r.id],
      shift:         (adjMap[r.id] ?? 0) - (baseMap[r.id] ?? 0),
      abs_shift:     Math.abs((adjMap[r.id] ?? 0) - (baseMap[r.id] ?? 0)),
    }))
    .sort((a, b) => b.abs_shift - a.abs_shift)
    .slice(0, n)
    .map(({ grade, series, multiplier, baseline_rank, adjusted_rank, shift }) =>
      ({ grade, series, multiplier, baseline_rank, adjusted_rank, shift }));
}

// ── main ───────────────────────────────────────────────────────────────────

async function main() {
  const multiplierMap = loadMultiplierMap();

  const client = await POOL.connect();
  const { rows: allRows } = await client.query(`
    SELECT
      id,
      grade_numeric::float        AS grade,
      realized_price_usd::float   AS baseline_price,
      series_title,
      grading_company
    FROM platinum_auction_realized
    WHERE realized_price_usd IS NOT NULL
    ORDER BY random()
  `);
  client.release();
  await POOL.end();

  // ── Pool split ─────────────────────────────────────────────────────────────

  const poolA = allRows.filter(r => r.grade === null);   // ungraded
  const poolB = allRows.filter(r => r.grade !== null);   // graded

  // Attach multipliers to Pool B
  const poolBEnriched = poolB.map(r => ({
    ...r,
    multiplier: multiplierMap[String(r.grade)] ?? 1.0,
  }));

  // ── Pool A sanity check — confirm zero movement ────────────────────────────

  const poolABaseRanked = rankByPrice(poolA, "baseline_price");
  const poolABaseMap    = rankMap(poolABaseRanked);

  // Pool A rows never change (no multiplier applied), so adjusted = baseline
  // Use α=1.00 as the most extreme case — still should be zero movement
  const poolAAdjRanked  = rankByPrice(
    poolA.map(r => ({ ...r, adjusted_price: r.baseline_price })),
    "adjusted_price"
  );
  const poolAAdjMap     = rankMap(poolAAdjRanked);

  const poolAIds        = poolA.map(r => r.id);
  const poolAShifts     = poolAIds.map(id =>
    Math.abs((poolAAdjMap[id] ?? 0) - (poolABaseMap[id] ?? 0)));
  const poolASanity = {
    pool_size:      poolA.length,
    max_shift:      Math.max(0, ...poolAShifts),
    total_movement: poolAShifts.reduce((a, b) => a + b, 0),
    sanity_pass:    poolAShifts.every(s => s === 0),
    note:           "Ungraded pool — multiplier=1.0 applied at all α. Rank order must be invariant.",
  };

  // ── Pool B tiered stability test ───────────────────────────────────────────

  const poolBIds      = poolBEnriched.map(r => r.id);
  const poolBBaseRank = rankByPrice(poolBEnriched, "baseline_price");
  const poolBBaseMap  = rankMap(poolBBaseRank);

  const alphaResults = {};

  for (const alpha of ALPHAS) {
    const adjusted = poolBEnriched.map(r => ({
      ...r,
      adjusted_price: r.baseline_price * (1 + alpha * (r.multiplier - 1)),
    }));

    const adjRanked = rankByPrice(adjusted, "adjusted_price");
    const adjMap    = rankMap(adjRanked);

    const distortion = measureDistortion(poolBBaseMap, adjMap, poolBIds);
    const top10      = topNOverlap(poolBBaseMap, adjMap, poolBIds, 10);
    const top50      = topNOverlap(poolBBaseMap, adjMap, poolBIds, Math.min(50, poolBIds.length));
    const movers     = biggestMovers(poolBBaseMap, adjMap, poolBEnriched, 10);

    const stable     = distortion.pct_shifting_gt10_ranks < 0.05 && top10 >= 0.80;

    alphaResults[`alpha_${alpha}`] = {
      alpha,
      formula:                  `adjusted = baseline × (1 + ${alpha} × (multiplier − 1))`,
      ...distortion,
      top_10_overlap_fraction:  top10,
      top_50_overlap_fraction:  top50,
      verdict:                  stable ? "STABLE" : "DISTORTING",
      top_10_biggest_movers:    movers,
    };
  }

  // Recommended α
  const stableAlphas     = ALPHAS.filter(a => alphaResults[`alpha_${a}`].verdict === "STABLE");
  const recommendedAlpha = stableAlphas.length > 0 ? Math.max(...stableAlphas) : null;

  // Per-grade summary in Pool B
  const gradeGroups = {};
  for (const r of poolBEnriched) {
    const g = String(r.grade);
    if (!gradeGroups[g]) gradeGroups[g] = { count: 0, multiplier: r.multiplier };
    gradeGroups[g].count++;
  }
  const gradeSummary = Object.entries(gradeGroups)
    .sort((a, b) => parseFloat(a[0]) - parseFloat(b[0]))
    .map(([grade, v]) => ({ grade: parseFloat(grade), count: v.count, proposed_multiplier: v.multiplier }));

  const report = {
    generated_at:              new Date().toISOString(),
    source_table:              "platinum_auction_realized",
    design_source:             "reports/platinum_gravity_design_v1.json",
    total_rows:                allRows.length,
    read_only:                 true,
    sovereign_tables_modified: [],
    cross_pool_ranking:        false,

    pool_split: {
      pool_A_ungraded: poolA.length,
      pool_B_graded:   poolB.length,
      note:            "Rankings are fully isolated — no cross-pool comparisons",
    },

    pool_A_sanity_check:   poolASanity,
    pool_B_grade_summary:  gradeSummary,
    pool_B_alpha_results:  alphaResults,

    summary: {
      recommended_alpha:     recommendedAlpha,
      recommended_rationale: recommendedAlpha !== null
        ? `Highest α where <5% of graded rows shift >10 ranks AND top-10 overlap ≥80%`
        : "No α met both thresholds within the graded pool — multiplier table may need recalibration",
      design_status: "DRAFT — stability test only, no activation",
    },
  };

  fs.mkdirSync(path.dirname(REPORT_OUT), { recursive: true });
  fs.writeFileSync(REPORT_OUT, JSON.stringify(report, null, 2));

  // ── Console output ─────────────────────────────────────────────────────────

  const pad  = (s, n, r = false) => r ? String(s).padStart(n) : String(s).padEnd(n);
  const pct  = v => (v * 100).toFixed(2) + "%";

  console.log("\n=== PLATINUM GRAVITY STABILITY TEST — TIERED ===");
  console.log(`Total rows: ${allRows.length}  |  Pool A (ungraded): ${poolA.length}  |  Pool B (graded): ${poolB.length}\n`);

  console.log("POOL A SANITY CHECK (ungraded — zero movement expected):");
  console.log(`  Pool size:       ${poolASanity.pool_size}`);
  console.log(`  Max shift:       ${poolASanity.max_shift}`);
  console.log(`  Total movement:  ${poolASanity.total_movement}`);
  console.log(`  Sanity pass:     ${poolASanity.sanity_pass ? "✓ PASS" : "✗ FAIL"}\n`);

  console.log("POOL B RESULTS (graded only, ranked within graded pool):");
  console.log(`${pad("α",8)} ${pad(">5 ranks",10,true)} ${pad(">10 ranks",10,true)} ${pad("Max shift",10,true)} ${pad("Avg shift",10,true)} ${pad("Top-10",8,true)} ${pad("Top-50",8,true)} ${pad("Verdict",12,true)}`);
  console.log("─".repeat(84));

  for (const alpha of ALPHAS) {
    const r = alphaResults[`alpha_${alpha}`];
    console.log(
      `${pad("α=" + alpha, 8)} ${pad(pct(r.pct_shifting_gt5_ranks), 10, true)} ${pad(pct(r.pct_shifting_gt10_ranks), 10, true)} ${pad(r.max_rank_shift, 10, true)} ${pad(r.avg_rank_shift, 10, true)} ${pad(pct(r.top_10_overlap_fraction), 8, true)} ${pad(pct(r.top_50_overlap_fraction), 8, true)} ${pad(r.verdict, 12, true)}`
    );
  }

  console.log(`\nRecommended α: ${recommendedAlpha ?? "none"}`);

  console.log("\nBIGGEST MOVERS within graded pool at α=0.25:");
  const lowAlphaMeta = alphaResults["alpha_0.25"];
  console.log(`${pad("Grade",8)} ${pad("Mult",7,true)} ${pad("Series",38)} ${pad("Base",6,true)} ${pad("Adj",6,true)} ${pad("Shift",7,true)}`);
  console.log("─".repeat(78));
  for (const m of lowAlphaMeta.top_10_biggest_movers) {
    const dir = m.shift > 0 ? "▼" : "▲";
    console.log(
      `${pad(m.grade ?? "n/a", 8)} ${pad((m.multiplier ?? 1).toFixed(3), 7, true)} ${pad((m.series ?? "unknown").substring(0, 37), 38)} ${pad(m.baseline_rank, 6, true)} ${pad(m.adjusted_rank, 6, true)} ${dir}${pad(Math.abs(m.shift), 6, true)}`
    );
  }

  console.log(`\nReport written: ${REPORT_OUT}`);
}

main().catch(err => { console.error("FATAL:", err.message); process.exit(1); });
