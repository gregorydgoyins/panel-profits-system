"use strict";
/**
 * PLATINUM TIER ARCHITECTURE DESIGN
 *
 * Formalizes the three-pool market segmentation derived from stability testing.
 *
 * Pool A — Ungraded          grading_company IS NULL
 * Pool B — Graded Liquid     grading_company IS NOT NULL, grade 6.0–9.2
 * Pool C — Trophy Tier       grading_company IS NOT NULL, grade >= 9.4
 *
 * Pool B: α-blended multiplier tested at 0.25 and 0.35 (Zone A/B only)
 * Pool C: ranked by realized_price_usd only — trophy_flag = true, no multiplier
 *
 * Output: reports/platinum_pool_architecture_v1.json
 * Rules:  Read-only. No pricing engine modifications. No canonical writes.
 */

const fs   = require("fs");
const path = require("path");
const pg   = require("pg");

const POOL       = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });
const DESIGN_IN  = path.resolve(__dirname, "../../reports/platinum_gravity_design_v1.json");
const REPORT_OUT = path.resolve(__dirname, "../../reports/platinum_pool_architecture_v1.json");

// ── Helpers ────────────────────────────────────────────────────────────────

function stats(prices) {
  if (!prices.length) return { count: 0, median: null, mean: null, std_dev: null, cv: null };
  const s     = [...prices].sort((a, b) => a - b);
  const n     = s.length;
  const mean  = s.reduce((a, b) => a + b, 0) / n;
  const med   = n % 2 ? s[Math.floor(n / 2)] : (s[n / 2 - 1] + s[n / 2]) / 2;
  const vari  = n > 1 ? s.reduce((a, v) => a + (v - mean) ** 2, 0) / (n - 1) : null;
  const sd    = vari !== null ? Math.sqrt(vari) : null;
  return {
    count:   n,
    median:  +med.toFixed(2),
    mean:    +mean.toFixed(2),
    std_dev: sd !== null ? +sd.toFixed(2) : null,
    cv:      sd !== null && mean > 0 ? +(sd / mean).toFixed(4) : null,
  };
}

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

function rankStabilityBaseline(rows, priceField) {
  // Internal rank stability: simulate minor ±2% price noise, measure distortion
  const noised = rows.map(r => ({ ...r, noised: r[priceField] * (1 + (Math.random() - 0.5) * 0.04) }));
  const baseMap = rankMap(rankByPrice(rows,   priceField));
  const adjMap  = rankMap(rankByPrice(noised, "noised"));
  const ids     = rows.map(r => r.id);
  const shifts  = ids.map(id => Math.abs((adjMap[id] ?? 0) - (baseMap[id] ?? 0)));
  return {
    noise_model:          "±2% uniform price jitter",
    pct_shifting_gt3_ranks: +(shifts.filter(s => s > 3).length / ids.length).toFixed(4),
    avg_shift:            +(shifts.reduce((a, b) => a + b, 0) / ids.length).toFixed(4),
    max_shift:            Math.max(...shifts),
  };
}

function distortion(baseMap, adjMap, ids) {
  const shifts = ids.map(id => Math.abs((adjMap[id] ?? 0) - (baseMap[id] ?? 0)));
  const top10Base = new Set(ids.filter(id => (baseMap[id] ?? Infinity) <= 10));
  const top10Adj  = ids.filter(id => (adjMap[id]  ?? Infinity) <= 10);
  const top10Keep = top10Adj.filter(id => top10Base.has(id)).length;
  const top50Base = new Set(ids.filter(id => (baseMap[id] ?? Infinity) <= 50));
  const top50Adj  = ids.filter(id => (adjMap[id]  ?? Infinity) <= 50);
  const top50Keep = top50Adj.filter(id => top50Base.has(id)).length;
  return {
    pct_shifting_gt5_ranks:  +(shifts.filter(s => s > 5).length  / ids.length).toFixed(6),
    pct_shifting_gt10_ranks: +(shifts.filter(s => s > 10).length / ids.length).toFixed(6),
    max_rank_shift:           Math.max(...shifts),
    avg_rank_shift:           +(shifts.reduce((a, b) => a + b, 0) / ids.length).toFixed(4),
    top_10_overlap:           +(top10Keep / Math.min(10, ids.length)).toFixed(4),
    top_50_overlap:           +(top50Keep / Math.min(50, ids.length)).toFixed(4),
  };
}

// ── main ───────────────────────────────────────────────────────────────────

async function main() {
  // Load multiplier map
  if (!fs.existsSync(DESIGN_IN))
    throw new Error(`Design report not found: ${DESIGN_IN}\nRun platinumGravityDesign.cjs first.`);
  const design      = JSON.parse(fs.readFileSync(DESIGN_IN, "utf8"));
  const multiplierMap = {};
  for (const e of design.proposed_multiplier_table)
    multiplierMap[String(e.grade)] = e.proposed_multiplier;

  // Fetch all rows
  const client = await POOL.connect();
  const { rows: all } = await client.query(`
    SELECT
      id,
      grade_numeric::float        AS grade,
      realized_price_usd::float   AS price,
      series_title,
      grading_company,
      publication_year,
      realized_date
    FROM platinum_auction_realized
    WHERE realized_price_usd IS NOT NULL
    ORDER BY realized_price_usd DESC
  `);
  client.release();
  await POOL.end();

  // ── Pool assignment ────────────────────────────────────────────────────────

  const poolA = all.filter(r => !r.grading_company);
  const poolB = all.filter(r => r.grading_company && r.grade !== null && r.grade >= 6.0 && r.grade <= 9.2);
  const poolC = all.filter(r => r.grading_company && r.grade !== null && r.grade >= 9.4);
  // Below-spine graded (grade < 6.0) — documented separately, not in A/B/C
  const subSpine = all.filter(r => r.grading_company && r.grade !== null && r.grade < 6.0);

  const totalAssigned = poolA.length + poolB.length + poolC.length + subSpine.length;

  // ── Pool A profile ─────────────────────────────────────────────────────────

  const poolAStats    = stats(poolA.map(r => r.price));
  const poolAStability = poolA.length >= 10 ? rankStabilityBaseline(poolA, "price") : null;

  // ── Pool B profile + α-blend stability ────────────────────────────────────

  const poolBEnriched = poolB.map(r => ({
    ...r,
    multiplier: multiplierMap[String(r.grade)] ?? 1.0,
  }));
  const poolBStats    = stats(poolB.map(r => r.price));
  const poolBStability = poolB.length >= 10 ? rankStabilityBaseline(poolBEnriched, "price") : null;

  const poolBIds    = poolBEnriched.map(r => r.id);
  const bBaseMap    = rankMap(rankByPrice(poolBEnriched, "price"));

  const poolBAlpha = {};
  for (const alpha of [0.25, 0.35]) {
    const adjusted = poolBEnriched.map(r => ({
      ...r,
      adj: r.price * (1 + alpha * (r.multiplier - 1)),
    }));
    const adjMap   = rankMap(rankByPrice(adjusted, "adj"));
    const dist     = distortion(bBaseMap, adjMap, poolBIds);
    const stable   = dist.pct_shifting_gt10_ranks < 0.05 && dist.top_10_overlap >= 0.80;
    poolBAlpha[`alpha_${alpha}`] = { alpha, ...dist, verdict: stable ? "STABLE" : "DISTORTING" };
  }

  const recommendedAlpha = [0.35, 0.25].find(
    a => poolBAlpha[`alpha_${a}`]?.verdict === "STABLE"
  ) ?? null;

  // Grade breakdown within Pool B
  const bByGrade = {};
  for (const r of poolBEnriched) {
    const g = String(r.grade);
    if (!bByGrade[g]) bByGrade[g] = { count: 0, prices: [], multiplier: r.multiplier };
    bByGrade[g].count++;
    bByGrade[g].prices.push(r.price);
  }
  const poolBGradeBreakdown = Object.entries(bByGrade)
    .sort((a, b) => parseFloat(a[0]) - parseFloat(b[0]))
    .map(([grade, v]) => ({
      grade:               parseFloat(grade),
      sale_count:          v.count,
      median_price:        stats(v.prices).median,
      proposed_multiplier: v.multiplier,
      zone:                parseFloat(grade) <= 7.5 ? "A" : "B",
    }));

  // ── Pool C profile ─────────────────────────────────────────────────────────

  const poolCStats    = stats(poolC.map(r => r.price));
  const poolCStability = poolC.length >= 5 ? rankStabilityBaseline(poolC, "price") : null;

  // Pool C ranked by price only, trophy_flag = true
  const poolCRanked = [...poolC]
    .sort((a, b) => b.price - a.price)
    .map((r, i) => ({
      rank:          i + 1,
      grade:         r.grade,
      series:        r.series_title,
      price_usd:     r.price,
      trophy_flag:   true,
      multiplier_applied: false,
    }));

  const poolCGradeBreakdown = {};
  for (const r of poolC) {
    const g = String(r.grade);
    if (!poolCGradeBreakdown[g]) poolCGradeBreakdown[g] = { count: 0, prices: [] };
    poolCGradeBreakdown[g].count++;
    poolCGradeBreakdown[g].prices.push(r.price);
  }
  const poolCGradeSummary = Object.entries(poolCGradeBreakdown)
    .sort((a, b) => parseFloat(a[0]) - parseFloat(b[0]))
    .map(([grade, v]) => ({
      grade:        parseFloat(grade),
      sale_count:   v.count,
      median_price: stats(v.prices).median,
      trophy_flag:  true,
    }));

  // ── Sub-spine summary (informational) ─────────────────────────────────────

  const subSpineStats = stats(subSpine.map(r => r.price));

  // ── Report assembly ────────────────────────────────────────────────────────

  const report = {
    generated_at:              new Date().toISOString(),
    source_table:              "platinum_auction_realized",
    design_source:             "reports/platinum_gravity_design_v1.json",
    total_rows:                all.length,
    total_assigned_to_pools:   totalAssigned,
    read_only:                 true,
    sovereign_tables_modified: [],
    pricing_engine_modified:   false,

    pool_definitions: {
      A: {
        name:        "Ungraded Raw Market",
        rule:        "grading_company IS NULL",
        description: "Unslabbed Platinum — anchors base demand. The slab defines the ceiling, not the floor.",
        ranking:     "realized_price_usd descending",
        multiplier:  "none — identity only",
      },
      B: {
        name:        "Graded Liquid Spine",
        rule:        "grading_company IS NOT NULL AND grade_numeric BETWEEN 6.0 AND 9.2",
        description: "The competitive graded market. Zone A (6.0–7.5) is liquid and elastic. Zone B (8.0–9.2) accelerates exponentially.",
        ranking:     "α-blended adjusted_price descending",
        multiplier:  "platinum_gravity_design_v1.json Zone A/B proposed multipliers",
      },
      C: {
        name:        "Trophy Discontinuity Tier",
        rule:        "grading_company IS NOT NULL AND grade_numeric >= 9.4",
        description: "Discontinuous from Pool B. Trophy logic — demand driven by scarcity, not grade incrementalism. Ranked by realized price only.",
        ranking:     "realized_price_usd descending",
        multiplier:  "none — 7.03x amplifier is a tier marker, not a blending coefficient",
        trophy_flag: true,
      },
      sub_spine: {
        name:        "Below Liquid Spine (Informational)",
        rule:        "grading_company IS NOT NULL AND grade_numeric < 6.0",
        description: "Graded but below the liquid zone. Not included in Pool B ranking — documented for completeness.",
        ranking:     "not ranked in v1",
        multiplier:  "none in v1",
      },
    },

    pool_A: {
      ...poolAStats,
      liquidity_weight: +(poolA.length / all.length).toFixed(6),
      internal_stability_baseline: poolAStability,
    },

    pool_B: {
      ...poolBStats,
      liquidity_weight:     +(poolB.length / all.length).toFixed(6),
      grade_breakdown:      poolBGradeBreakdown,
      internal_stability_baseline: poolBStability,
      alpha_stability_tests: poolBAlpha,
      recommended_alpha:    recommendedAlpha,
      recommended_rationale: recommendedAlpha
        ? `α=${recommendedAlpha} passes <5% >10-rank shift threshold AND top-10 overlap ≥80% within Pool B`
        : "No α met both thresholds — Pool B multipliers may need recalibration before activation",
    },

    pool_C: {
      ...poolCStats,
      liquidity_weight:         +(poolC.length / all.length).toFixed(6),
      trophy_flag:               true,
      multiplier_applied:        false,
      scarcity_amplifier_role:  "tier classifier only — not blended into price",
      grade_breakdown:           poolCGradeSummary,
      internal_stability_baseline: poolCStability,
      top_realized:             poolCRanked.slice(0, 10),
    },

    sub_spine_informational: {
      sale_count:      subSpine.length,
      ...subSpineStats,
      note: "Graded rows below 6.0 — insufficient volume for stable Pool B inclusion in v1",
    },

    architecture_principles: [
      "Platinum does not want a single ladder — it wants stratified markets.",
      "Pool A anchors base demand. Ungraded Platinum is surprisingly stable (CV 0.30 vs graded 2.70).",
      "Pool B is the competitive graded market. Zone A/B multipliers apply within this pool only.",
      "Pool C is isolated by design. The 9.2→9.4 cliff is not distortion — it is segmentation.",
      "The Platinum Scarcity Amplifier (7.03x) marks Pool C's existence, not its internal pricing.",
      "Cross-pool ranking is architecturally prohibited. Incompatible groups do not share a ranking universe.",
    ],
  };

  fs.mkdirSync(path.dirname(REPORT_OUT), { recursive: true });
  fs.writeFileSync(REPORT_OUT, JSON.stringify(report, null, 2));

  // ── Console output ─────────────────────────────────────────────────────────

  const pad = (s, n, r = false) => r ? String(s).padStart(n) : String(s).padEnd(n);
  const pct = v => (v * 100).toFixed(1) + "%";
  const usd = v => "$" + Number(v).toLocaleString("en-US", { minimumFractionDigits: 2 });

  console.log("\n=== PLATINUM TIER ARCHITECTURE DESIGN v1 ===\n");

  console.log(`${pad("Pool",8)} ${pad("Name",30)} ${pad("Size",7,true)} ${pad("Median",12,true)} ${pad("CV",8,true)} ${pad("Liq Wt",8,true)}`);
  console.log("─".repeat(80));

  const pools = [
    { label: "A", name: "Ungraded Raw Market",       s: poolAStats,    n: poolA.length },
    { label: "B", name: "Graded Liquid Spine",        s: poolBStats,    n: poolB.length },
    { label: "C", name: "Trophy Discontinuity",       s: poolCStats,    n: poolC.length },
    { label: "sub", name: "Below Spine (info only)",  s: subSpineStats, n: subSpine.length },
  ];
  for (const p of pools) {
    const lw = (p.n / all.length * 100).toFixed(1) + "%";
    console.log(`${pad("Pool " + p.label, 8)} ${pad(p.name, 30)} ${pad(p.n, 7, true)} ${pad(p.s.median ? usd(p.s.median) : "n/a", 12, true)} ${pad(p.s.cv ?? "n/a", 8, true)} ${pad(lw, 8, true)}`);
  }

  console.log("\nPOOL B — α STABILITY (graded spine, within-pool only):");
  console.log(`${pad("α",8)} ${pad(">5 ranks",10,true)} ${pad(">10 ranks",10,true)} ${pad("Top-10",8,true)} ${pad("Top-50",8,true)} ${pad("Verdict",12,true)}`);
  console.log("─".repeat(60));
  for (const alpha of [0.25, 0.35]) {
    const r = poolBAlpha[`alpha_${alpha}`];
    console.log(`${pad("α=" + alpha, 8)} ${pad(pct(r.pct_shifting_gt5_ranks), 10, true)} ${pad(pct(r.pct_shifting_gt10_ranks), 10, true)} ${pad(pct(r.top_10_overlap), 8, true)} ${pad(pct(r.top_50_overlap), 8, true)} ${pad(r.verdict, 12, true)}`);
  }
  console.log(`  Recommended α: ${recommendedAlpha ?? "none — recalibration needed"}`);

  console.log("\nPOOL C — TOP 10 REALIZED (trophy tier, no multiplier):");
  console.log(`${pad("Rank",5)} ${pad("Grade",7)} ${pad("Series",36)} ${pad("Price",14,true)}`);
  console.log("─".repeat(66));
  for (const r of poolCRanked.slice(0, 10)) {
    console.log(`${pad(r.rank, 5, true)} ${pad(r.grade ?? "?", 7)} ${pad((r.series ?? "unknown").substring(0, 35), 36)} ${pad(usd(r.price_usd), 14, true)}`);
  }

  console.log(`\nPool C isolated: ✓  |  trophy_flag=true on all ${poolC.length} rows`);
  console.log(`Cross-pool ranking: prohibited`);
  console.log(`\nReport written: ${REPORT_OUT}`);
}

main().catch(err => { console.error("FATAL:", err.message); process.exit(1); });
