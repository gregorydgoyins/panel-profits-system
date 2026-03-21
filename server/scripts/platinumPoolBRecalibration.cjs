"use strict";
/**
 * PLATINUM POOL B RECALIBRATION
 *
 * Re-derives grade multipliers from the competitive spine only.
 *
 * Scope: platinum_auction_realized
 *   WHERE grading_company IS NOT NULL
 *   AND grade_numeric BETWEEN 6.0 AND 9.2
 *
 * Methodology:
 *   1. Empirical ratio = median(grade) / median(CGC 6.5 anchor)
 *   2. Monotonic enforcement — no grade lower than its predecessor
 *   3. Volatility dampening — grades with CV > 0.7 penalized by (0.7 / CV)^0.5
 *   4. Stability simulation at α ∈ {0.25, 0.35} within Pool B only
 *
 * Output: reports/platinum_poolB_multiplier_v1.json
 * Rules:  Read-only. No table writes. No modifications to existing design file.
 */

const fs   = require("fs");
const path = require("path");
const pg   = require("pg");

const POOL       = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });
const REPORT_OUT = path.resolve(__dirname, "../../reports/platinum_poolB_multiplier_v1.json");
const ANCHOR_GRADE = 6.5;
const CV_DAMPEN_THRESHOLD = 0.7;

// ── Stat helpers ───────────────────────────────────────────────────────────

function median(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const n = s.length;
  return n % 2 ? s[Math.floor(n / 2)] : (s[n / 2 - 1] + s[n / 2]) / 2;
}

function mean(arr) {
  if (!arr.length) return null;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function stddev(arr, mu) {
  if (arr.length < 2) return null;
  const m = mu ?? mean(arr);
  return Math.sqrt(arr.reduce((a, v) => a + (v - m) ** 2, 0) / (arr.length - 1));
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

function stabilityMetrics(baseMap, adjMap, ids) {
  const shifts = ids.map(id => Math.abs((adjMap[id] ?? 0) - (baseMap[id] ?? 0)));
  const n      = ids.length;
  const top10B = new Set(ids.filter(id => (baseMap[id] ?? Infinity) <= 10));
  const top10A = ids.filter(id => (adjMap[id]  ?? Infinity) <= 10);
  const top50B = new Set(ids.filter(id => (baseMap[id] ?? Infinity) <= 50));
  const top50A = ids.filter(id => (adjMap[id]  ?? Infinity) <= 50);
  return {
    pct_shifting_gt5_ranks:  +(shifts.filter(s => s > 5).length  / n).toFixed(6),
    pct_shifting_gt10_ranks: +(shifts.filter(s => s > 10).length / n).toFixed(6),
    max_rank_shift:           Math.max(...shifts),
    avg_rank_shift:           +(shifts.reduce((a, b) => a + b, 0) / n).toFixed(4),
    top_10_overlap:           +(top10A.filter(id => top10B.has(id)).length / Math.min(10, n)).toFixed(4),
    top_50_overlap:           +(top50A.filter(id => top50B.has(id)).length / Math.min(50, n)).toFixed(4),
  };
}

// ── main ───────────────────────────────────────────────────────────────────

async function main() {
  const client = await POOL.connect();

  // Pool B rows only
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
    ORDER BY grade_numeric, realized_price_usd
  `);

  client.release();
  await POOL.end();

  if (!poolBRows.length) throw new Error("No Pool B rows returned — check platinum_auction_realized.");

  // ── Group by grade ─────────────────────────────────────────────────────────

  const byGrade = {};
  for (const r of poolBRows) {
    const g = Math.round(r.grade * 10) / 10;   // snap to 1dp (6.0, 6.5, 7.0 …)
    const k = g.toFixed(1);
    if (!byGrade[k]) byGrade[k] = { grade: g, prices: [], ids: [] };
    byGrade[k].prices.push(r.price);
    byGrade[k].ids.push(r.id);
  }

  // ── Grade statistics ───────────────────────────────────────────────────────

  const gradeStats = Object.entries(byGrade)
    .sort((a, b) => parseFloat(a[0]) - parseFloat(b[0]))
    .map(([k, v]) => {
      const med = median(v.prices);
      const mu  = mean(v.prices);
      const sd  = stddev(v.prices, mu);
      const cv  = sd !== null && mu > 0 ? sd / mu : null;
      return {
        grade:      v.grade,
        key:        k,
        sale_count: v.prices.length,
        median:     med !== null ? +med.toFixed(2) : null,
        mean:       mu  !== null ? +mu.toFixed(2)  : null,
        std_dev:    sd  !== null ? +sd.toFixed(2)  : null,
        cv:         cv  !== null ? +cv.toFixed(4)   : null,
        ids:        v.ids,
      };
    });

  // Anchor row
  const anchorRow = gradeStats.find(r => r.key === ANCHOR_GRADE.toFixed(1));
  if (!anchorRow || anchorRow.median === null)
    throw new Error(`Anchor grade CGC ${ANCHOR_GRADE} has no data in Pool B.`);
  const anchorMedian = anchorRow.median;

  // ── Empirical ratios ───────────────────────────────────────────────────────

  const withRatios = gradeStats.map(r => ({
    ...r,
    empirical_ratio: r.median !== null ? +(r.median / anchorMedian).toFixed(6) : null,
  }));

  // ── Monotonic enforcement ──────────────────────────────────────────────────
  // Walk from low grade to high; each ratio must be >= prior ratio.

  let prevRatio = 0;
  const withMonotonic = withRatios.map(r => {
    if (r.empirical_ratio === null) return { ...r, monotonic_ratio: null };
    const mono = Math.max(r.empirical_ratio, prevRatio);
    prevRatio   = mono;
    return { ...r, monotonic_ratio: +mono.toFixed(6) };
  });

  // ── Volatility dampening ───────────────────────────────────────────────────
  // Grades with CV > threshold get dampened multiplier:
  //   dampen_factor = (threshold / cv) ^ 0.5   →   pulls high-CV grades back toward anchor

  const withDampened = withMonotonic.map(r => {
    if (r.monotonic_ratio === null) return { ...r, dampen_factor: null, dampened_ratio: null };
    let factor = 1.0;
    if (r.cv !== null && r.cv > CV_DAMPEN_THRESHOLD)
      factor = Math.pow(CV_DAMPEN_THRESHOLD / r.cv, 0.5);
    // Apply dampening only above anchor (below anchor: no upward correction needed)
    const dampened = r.grade <= ANCHOR_GRADE
      ? r.monotonic_ratio
      : 1.0 + (r.monotonic_ratio - 1.0) * factor;
    return {
      ...r,
      dampen_factor:  +factor.toFixed(4),
      dampened_ratio: +dampened.toFixed(6),
    };
  });

  // Final re-monotonic pass after dampening (ensure dampening didn't invert order)
  prevRatio = 0;
  const finalMultipliers = withDampened.map(r => {
    if (r.dampened_ratio === null) return { ...r, proposed_multiplier: null };
    const final = Math.max(r.dampened_ratio, prevRatio);
    prevRatio   = final;
    return { ...r, proposed_multiplier: +final.toFixed(4) };
  });

  // ── Multiplier map for stability sim ──────────────────────────────────────

  const multMap = {};
  for (const r of finalMultipliers)
    if (r.proposed_multiplier !== null) multMap[r.key] = r.proposed_multiplier;

  // Enrich Pool B rows with multipliers
  const enriched = poolBRows.map(r => {
    const k = (Math.round(r.grade * 10) / 10).toFixed(1);
    return { ...r, multiplier: multMap[k] ?? 1.0 };
  });

  // ── Stability simulation at α = 0.25 and 0.35 ─────────────────────────────

  const ids      = enriched.map(r => r.id);
  const baseMap  = rankMap(rankByPrice(enriched, "price"));
  const alphaResults = {};

  for (const alpha of [0.25, 0.35]) {
    const adjusted = enriched.map(r => ({
      ...r,
      adj: r.price * (1 + alpha * (r.multiplier - 1)),
    }));
    const adjMap  = rankMap(rankByPrice(adjusted, "adj"));
    const metrics = stabilityMetrics(baseMap, adjMap, ids);
    const stable  = metrics.pct_shifting_gt10_ranks < 0.05 && metrics.top_10_overlap >= 0.80;

    // Biggest movers
    const movers = enriched
      .map(row => ({
        grade:         row.grade,
        series:        row.series_title,
        multiplier:    row.multiplier,
        baseline_rank: baseMap[row.id],
        adjusted_rank: adjMap[row.id],
        abs_shift:     Math.abs((adjMap[row.id] ?? 0) - (baseMap[row.id] ?? 0)),
        shift:         (adjMap[row.id] ?? 0) - (baseMap[row.id] ?? 0),
      }))
      .sort((a, b) => b.abs_shift - a.abs_shift)
      .slice(0, 8)
      .map(({ grade, series, multiplier, baseline_rank, adjusted_rank, shift }) =>
        ({ grade, series, multiplier, baseline_rank, adjusted_rank, shift }));

    alphaResults[`alpha_${alpha}`] = {
      alpha,
      formula:   `adjusted = baseline × (1 + ${alpha} × (multiplier − 1))`,
      ...metrics,
      verdict:   stable ? "STABLE" : "DISTORTING",
      top_8_biggest_movers: movers,
    };
  }

  const recommendedAlpha = [0.35, 0.25].find(
    a => alphaResults[`alpha_${a}`]?.verdict === "STABLE"
  ) ?? null;

  // ── Report assembly ────────────────────────────────────────────────────────

  const report = {
    generated_at:              new Date().toISOString(),
    source_table:              "platinum_auction_realized",
    scope:                     "Pool B only — grading_company IS NOT NULL AND grade_numeric BETWEEN 6.0 AND 9.2",
    anchor_grade:              ANCHOR_GRADE,
    anchor_median_usd:         anchorMedian,
    pool_B_row_count:          poolBRows.length,
    distinct_grades:           gradeStats.length,
    read_only:                 true,
    sovereign_tables_modified: [],
    design_file_modified:      false,
    zone_C_influence:          "none — Pool C grades (>=9.4) excluded from derivation",

    methodology: {
      step_1: `Empirical ratio = median(grade) / median(CGC ${ANCHOR_GRADE})`,
      step_2: "Monotonic enforcement — each grade ratio >= prior grade ratio",
      step_3: `Volatility dampening — grades with CV > ${CV_DAMPEN_THRESHOLD}: factor = (${CV_DAMPEN_THRESHOLD}/CV)^0.5 applied to excess above 1.0`,
      step_4: "Final monotonic re-check after dampening",
      step_5: "Stability simulation at α=0.25 and α=0.35 within Pool B only",
    },

    grade_curve: finalMultipliers.map(r => ({
      grade:               r.grade,
      sale_count:          r.sale_count,
      median_usd:          r.median,
      mean_usd:            r.mean,
      cv:                  r.cv,
      empirical_ratio:     r.empirical_ratio,
      monotonic_ratio:     r.monotonic_ratio,
      dampen_factor:       r.dampen_factor,
      dampened_ratio:      r.dampened_ratio,
      proposed_multiplier: r.proposed_multiplier,
      anchor:              r.grade === ANCHOR_GRADE,
      zone:                r.grade <= 7.5 ? "A" : "B",
    })),

    stability_simulation: {
      pool:          "Pool B only — no cross-pool ranking",
      ...alphaResults,
    },

    recommended_alpha: recommendedAlpha,
    recommended_rationale: recommendedAlpha
      ? `α=${recommendedAlpha} passes <5% >10-rank shift AND top-10 overlap ≥80% within Pool B`
      : "No α met both thresholds — see grade_curve for low-count grades that may need grouping",

    design_status: "DRAFT — recalibrated from Pool B spine only. Zone C isolated. Pool A isolated. Sub-spine informational.",
  };

  fs.mkdirSync(path.dirname(REPORT_OUT), { recursive: true });
  fs.writeFileSync(REPORT_OUT, JSON.stringify(report, null, 2));

  // ── Console output ─────────────────────────────────────────────────────────

  const pad = (s, n, r = false) => r ? String(s).padStart(n) : String(s).padEnd(n);
  const pct = v => (v * 100).toFixed(1) + "%";
  const usd = v => v !== null ? "$" + Number(v).toLocaleString("en-US", { minimumFractionDigits: 2 }) : "n/a";

  console.log("\n=== PLATINUM POOL B RECALIBRATION ===");
  console.log(`Anchor: CGC ${ANCHOR_GRADE} = ${usd(anchorMedian)}  |  Pool B rows: ${poolBRows.length}  |  Distinct grades: ${gradeStats.length}\n`);

  console.log(`${pad("Grade",7)} ${pad("n",5,true)} ${pad("Median",12,true)} ${pad("CV",7,true)} ${pad("Empirical",11,true)} ${pad("Monotonic",11,true)} ${pad("Dampen",8,true)} ${pad("Final Mult",11,true)} ${pad("Zone",5)}`);
  console.log("─".repeat(86));
  for (const r of finalMultipliers) {
    const anchor = r.grade === ANCHOR_GRADE ? " ◀" : "";
    console.log(
      `${pad(r.grade.toFixed(1), 7)} ${pad(r.sale_count, 5, true)} ${pad(usd(r.median), 12, true)} ${pad(r.cv ?? "n/a", 7, true)} ${pad(r.empirical_ratio ?? "n/a", 11, true)} ${pad(r.monotonic_ratio ?? "n/a", 11, true)} ${pad(r.dampen_factor ?? "n/a", 8, true)} ${pad(r.proposed_multiplier ?? "n/a", 11, true)} ${pad((r.grade <= 7.5 ? "A" : "B") + anchor, 5)}`
    );
  }

  console.log("\nSTABILITY SIMULATION (Pool B only):");
  console.log(`${pad("α",8)} ${pad(">5 ranks",10,true)} ${pad(">10 ranks",10,true)} ${pad("Top-10",8,true)} ${pad("Top-50",8,true)} ${pad("Verdict",12,true)}`);
  console.log("─".repeat(60));
  for (const alpha of [0.25, 0.35]) {
    const r = alphaResults[`alpha_${alpha}`];
    console.log(`${pad("α=" + alpha, 8)} ${pad(pct(r.pct_shifting_gt5_ranks), 10, true)} ${pad(pct(r.pct_shifting_gt10_ranks), 10, true)} ${pad(pct(r.top_10_overlap), 8, true)} ${pad(pct(r.top_50_overlap), 8, true)} ${pad(r.verdict, 12, true)}`);
  }
  console.log(`\nRecommended α: ${recommendedAlpha ?? "none — check low-count grades"}`);

  console.log(`\nReport written: ${REPORT_OUT}`);
}

main().catch(err => { console.error("FATAL:", err.message); process.exit(1); });
