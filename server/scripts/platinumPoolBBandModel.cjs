"use strict";
/**
 * PLATINUM POOL B BAND MODEL
 *
 * Re-derives Pool B multipliers using band compression.
 * Collapses the 7.5/8.0/8.5 plateau (empirically confirmed) into Band D.
 *
 * Bands:
 *   A  → 6.0
 *   B  → 6.5  (anchor, multiplier = 1.000)
 *   C  → 7.0
 *   D  → 7.5, 8.0, 8.5  (collapsed plateau — orphaned grades)
 *   E  → 9.0
 *   F  → 9.2
 *
 * Per band: median, CV, empirical ratio, dampened multiplier
 * Stability: α ∈ {0.25, 0.35} within Pool B only
 * Comparison: metrics vs platinum_poolB_multiplier_v1.json (per-grade model)
 *
 * Output: reports/platinum_poolB_band_model_v1.json
 * Rules:  Read-only. No pricing writes.
 */

const fs   = require("fs");
const path = require("path");
const pg   = require("pg");

const POOL         = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });
const PRIOR_IN     = path.resolve(__dirname, "../../reports/platinum_poolB_multiplier_v1.json");
const REPORT_OUT   = path.resolve(__dirname, "../../reports/platinum_poolB_band_model_v1.json");
const ANCHOR_BAND  = "B";
const CV_DAMPEN_THRESHOLD = 0.7;

// ── Band definitions ───────────────────────────────────────────────────────

const BANDS = [
  { id: "A", label: "6.0",          grades: [6.0],            zone: "A" },
  { id: "B", label: "6.5 (anchor)", grades: [6.5],            zone: "A", anchor: true },
  { id: "C", label: "7.0",          grades: [7.0],            zone: "A" },
  { id: "D", label: "7.5/8.0/8.5 (plateau)", grades: [7.5, 8.0, 8.5], zone: "A/B", collapsed: true },
  { id: "E", label: "9.0",          grades: [9.0],            zone: "B" },
  { id: "F", label: "9.2",          grades: [9.2],            zone: "B" },
];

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

function stddev(arr) {
  if (arr.length < 2) return null;
  const mu = mean(arr);
  return Math.sqrt(arr.reduce((a, v) => a + (v - mu) ** 2, 0) / (arr.length - 1));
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
  const overlap = (topN) => {
    const baseTop = new Set(ids.filter(id => (baseMap[id] ?? Infinity) <= topN));
    const adjTop  = ids.filter(id => (adjMap[id]  ?? Infinity) <= topN);
    return +(adjTop.filter(id => baseTop.has(id)).length / Math.min(topN, n)).toFixed(4);
  };
  return {
    pct_shifting_gt5_ranks:  +(shifts.filter(s => s > 5).length  / n).toFixed(6),
    pct_shifting_gt10_ranks: +(shifts.filter(s => s > 10).length / n).toFixed(6),
    max_rank_shift:           Math.max(...shifts),
    avg_rank_shift:           +(shifts.reduce((a, b) => a + b, 0) / n).toFixed(4),
    top_10_overlap:           overlap(10),
    top_50_overlap:           overlap(50),
  };
}

// ── main ───────────────────────────────────────────────────────────────────

async function main() {
  // Load prior per-grade model for comparison
  let priorModel = null;
  if (fs.existsSync(PRIOR_IN)) {
    priorModel = JSON.parse(fs.readFileSync(PRIOR_IN, "utf8"));
  }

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
    ORDER BY grade_numeric, realized_price_usd
  `);
  client.release();
  await POOL.end();

  if (!poolBRows.length) throw new Error("No Pool B rows returned.");

  // ── Assign rows to bands ───────────────────────────────────────────────────

  const gradeSnap = r => Math.round(r.grade * 10) / 10;

  const bandData = {};
  for (const b of BANDS) bandData[b.id] = { ...b, prices: [], ids: [] };

  for (const r of poolBRows) {
    const g = gradeSnap(r);
    const band = BANDS.find(b => b.grades.includes(g));
    if (band) {
      bandData[band.id].prices.push(r.price);
      bandData[band.id].ids.push(r.id);
    }
  }

  // ── Per-band statistics ────────────────────────────────────────────────────

  const bandStats = BANDS.map(b => {
    const d    = bandData[b.id];
    const med  = median(d.prices);
    const mu   = mean(d.prices);
    const sd   = stddev(d.prices);
    const cv   = sd !== null && mu > 0 ? sd / mu : null;
    return { ...b, sale_count: d.prices.length, median: med, mean: mu ? +mu.toFixed(2) : null, std_dev: sd ? +sd.toFixed(2) : null, cv: cv ? +cv.toFixed(4) : null };
  });

  // Anchor median
  const anchorStat   = bandStats.find(b => b.anchor);
  const anchorMedian = anchorStat?.median;
  if (!anchorMedian) throw new Error("Anchor band B (CGC 6.5) has no data.");

  // ── Empirical ratios ───────────────────────────────────────────────────────

  let prevRatio = 0;
  const withMultipliers = bandStats.map(b => {
    const empirical  = b.median !== null ? +(b.median / anchorMedian).toFixed(6) : null;
    const monotonic  = empirical !== null ? Math.max(empirical, prevRatio) : null;
    if (monotonic !== null) prevRatio = monotonic;

    // Dampening — penalize bands with CV > threshold
    let dampen_factor = 1.0;
    if (b.cv !== null && b.cv > CV_DAMPEN_THRESHOLD && !b.anchor) {
      dampen_factor = Math.pow(CV_DAMPEN_THRESHOLD / b.cv, 0.5);
    }
    const dampened = monotonic !== null
      ? (b.anchor ? 1.0 : 1.0 + (monotonic - 1.0) * dampen_factor)
      : null;

    return {
      ...b,
      empirical_ratio:     empirical,
      monotonic_ratio:     monotonic,
      dampen_factor:       +dampen_factor.toFixed(4),
      dampened_ratio:      dampened !== null ? +dampened.toFixed(6) : null,
      proposed_multiplier: dampened !== null ? +dampened.toFixed(4) : null,
    };
  });

  // Final monotonic re-check after dampening
  prevRatio = 0;
  const finalBands = withMultipliers.map(b => {
    if (b.proposed_multiplier === null) return b;
    const final = Math.max(b.proposed_multiplier, prevRatio);
    prevRatio   = final;
    return { ...b, proposed_multiplier: +final.toFixed(4) };
  });

  // ── Build row-level multiplier map (grade → band multiplier) ───────────────

  const gradeToMult = {};
  for (const b of finalBands) {
    if (b.proposed_multiplier !== null)
      for (const g of b.grades)
        gradeToMult[g.toFixed(1)] = b.proposed_multiplier;
  }

  const enriched = poolBRows.map(r => ({
    ...r,
    multiplier: gradeToMult[(gradeSnap(r)).toFixed(1)] ?? 1.0,
  }));

  // ── Stability simulation ───────────────────────────────────────────────────

  const ids     = enriched.map(r => r.id);
  const baseMap = rankMap(rankByPrice(enriched, "price"));

  const alphaResults = {};
  for (const alpha of [0.25, 0.35]) {
    const adjusted = enriched.map(r => ({
      ...r,
      adj: r.price * (1 + alpha * (r.multiplier - 1)),
    }));
    const adjMap  = rankMap(rankByPrice(adjusted, "adj"));
    const metrics = stabilityMetrics(baseMap, adjMap, ids);
    const stable  = metrics.pct_shifting_gt10_ranks < 0.05 && metrics.top_10_overlap >= 0.80;

    const movers = enriched
      .map(row => ({
        grade:         row.grade,
        band:          BANDS.find(b => b.grades.includes(gradeSnap(row)))?.id ?? "?",
        series:        row.series_title,
        multiplier:    row.multiplier,
        baseline_rank: baseMap[row.id],
        adjusted_rank: adjMap[row.id],
        abs_shift:     Math.abs((adjMap[row.id] ?? 0) - (baseMap[row.id] ?? 0)),
        shift:         (adjMap[row.id] ?? 0) - (baseMap[row.id] ?? 0),
      }))
      .sort((a, b) => b.abs_shift - a.abs_shift)
      .slice(0, 8)
      .map(({ grade, band, series, multiplier, baseline_rank, adjusted_rank, shift }) =>
        ({ grade, band, series, multiplier, baseline_rank, adjusted_rank, shift }));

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

  // ── Comparison with prior per-grade model ─────────────────────────────────

  const comparison = {};
  if (priorModel) {
    for (const alpha of [0.25, 0.35]) {
      const key   = `alpha_${alpha}`;
      const prior = priorModel.stability_simulation?.[key];
      const curr  = alphaResults[key];
      if (prior && curr) {
        comparison[key] = {
          alpha,
          prior_pct_gt10:   prior.pct_shifting_gt10_ranks,
          band_pct_gt10:    curr.pct_shifting_gt10_ranks,
          delta_gt10:       +(curr.pct_shifting_gt10_ranks - prior.pct_shifting_gt10_ranks).toFixed(6),
          prior_top10:      prior.top_10_overlap,
          band_top10:       curr.top_10_overlap,
          delta_top10:      +(curr.top_10_overlap - prior.top_10_overlap).toFixed(4),
          prior_max_shift:  prior.max_rank_shift,
          band_max_shift:   curr.max_rank_shift,
          prior_verdict:    prior.verdict,
          band_verdict:     curr.verdict,
          improved:         curr.pct_shifting_gt10_ranks < prior.pct_shifting_gt10_ranks,
        };
      }
    }
  }

  // ── Report ─────────────────────────────────────────────────────────────────

  const report = {
    generated_at:              new Date().toISOString(),
    source_table:              "platinum_auction_realized",
    scope:                     "Pool B only — grading_company IS NOT NULL AND grade_numeric BETWEEN 6.0 AND 9.2",
    model:                     "band_compression",
    prior_model:               "per_grade (platinum_poolB_multiplier_v1.json)",
    anchor_band:               ANCHOR_BAND,
    anchor_grade:              6.5,
    anchor_median_usd:         anchorMedian,
    pool_B_row_count:          poolBRows.length,
    cv_dampen_threshold:       CV_DAMPEN_THRESHOLD,
    read_only:                 true,
    sovereign_tables_modified: [],
    pricing_engine_modified:   false,

    band_definitions: BANDS.map(b => ({
      band_id:   b.id,
      grades:    b.grades,
      label:     b.label,
      zone:      b.zone,
      collapsed: b.collapsed ?? false,
      anchor:    b.anchor ?? false,
    })),

    band_curve: finalBands.map(b => ({
      band_id:             b.id,
      label:               b.label,
      grades:              b.grades,
      zone:                b.zone,
      collapsed:           b.collapsed ?? false,
      sale_count:          b.sale_count,
      median_usd:          b.median !== null ? +b.median.toFixed(2) : null,
      mean_usd:            b.mean,
      cv:                  b.cv,
      empirical_ratio:     b.empirical_ratio,
      monotonic_ratio:     b.monotonic_ratio,
      dampen_factor:       b.dampen_factor,
      proposed_multiplier: b.proposed_multiplier,
      anchor:              b.anchor ?? false,
    })),

    stability_simulation: {
      pool:    "Pool B only — no cross-pool ranking",
      ...alphaResults,
    },

    vs_prior_grade_model: Object.keys(comparison).length ? comparison : { note: "Prior model not found — no comparison available" },

    recommended_alpha:    recommendedAlpha,
    recommended_rationale: recommendedAlpha
      ? `α=${recommendedAlpha} passes <5% >10-rank shift AND top-10 overlap ≥80% within Pool B`
      : "No α met both thresholds — band model result documents plateau compression effect",

    design_status: "DRAFT — band model. Zone C isolated. Pool A isolated. Sub-spine informational.",
  };

  fs.mkdirSync(path.dirname(REPORT_OUT), { recursive: true });
  fs.writeFileSync(REPORT_OUT, JSON.stringify(report, null, 2));

  // ── Console output ─────────────────────────────────────────────────────────

  const pad = (s, n, r = false) => r ? String(s).padStart(n) : String(s).padEnd(n);
  const pct = v => (v * 100).toFixed(1) + "%";
  const usd = v => v !== null ? "$" + Number(v).toLocaleString("en-US", { minimumFractionDigits: 2 }) : "n/a";
  const dir = (d) => d > 0 ? `▲ +${(d*100).toFixed(1)}pp` : d < 0 ? `▼ ${(d*100).toFixed(1)}pp` : "— 0.0pp";

  console.log("\n=== PLATINUM POOL B BAND MODEL v1 ===");
  console.log(`Anchor: CGC 6.5 = ${usd(anchorMedian)}  |  Pool B rows: ${poolBRows.length}  |  6 bands\n`);

  console.log(`${pad("Band",6)} ${pad("Grades",20)} ${pad("n",5,true)} ${pad("Median",12,true)} ${pad("CV",7,true)} ${pad("Empirical",11,true)} ${pad("Dampen",8,true)} ${pad("Final Mult",11,true)}`);
  console.log("─".repeat(88));
  for (const b of finalBands) {
    const gradeStr = b.grades.length > 1 ? b.grades.join("/") : b.grades[0].toFixed(1);
    const anchor   = b.anchor ? " ◀" : "";
    const coll     = b.collapsed ? " [collapsed]" : "";
    console.log(
      `${pad(b.id, 6)} ${pad(gradeStr + coll, 20)} ${pad(b.sale_count, 5, true)} ${pad(usd(b.median), 12, true)} ${pad(b.cv ?? "n/a", 7, true)} ${pad(b.empirical_ratio ?? "n/a", 11, true)} ${pad(b.dampen_factor, 8, true)} ${pad(b.proposed_multiplier ?? "n/a", 11, true)}${anchor}`
    );
  }

  console.log("\nSTABILITY SIMULATION (Pool B only):");
  console.log(`${pad("α",8)} ${pad(">5 ranks",10,true)} ${pad(">10 ranks",10,true)} ${pad("Top-10",8,true)} ${pad("Top-50",8,true)} ${pad("Verdict",12,true)}`);
  console.log("─".repeat(60));
  for (const alpha of [0.25, 0.35]) {
    const r = alphaResults[`alpha_${alpha}`];
    console.log(`${pad("α=" + alpha, 8)} ${pad(pct(r.pct_shifting_gt5_ranks), 10, true)} ${pad(pct(r.pct_shifting_gt10_ranks), 10, true)} ${pad(pct(r.top_10_overlap), 8, true)} ${pad(pct(r.top_50_overlap), 8, true)} ${pad(r.verdict, 12, true)}`);
  }

  if (Object.keys(comparison).length) {
    console.log("\nVS PRIOR PER-GRADE MODEL:");
    console.log(`${pad("α",8)} ${pad(">10 shift prior",17,true)} ${pad(">10 shift band",16,true)} ${pad("Δ",14,true)} ${pad("Top-10 prior",13,true)} ${pad("Top-10 band",12,true)} ${pad("Improved?",10,true)}`);
    console.log("─".repeat(96));
    for (const alpha of [0.25, 0.35]) {
      const c = comparison[`alpha_${alpha}`];
      if (!c) continue;
      console.log(
        `${pad("α=" + alpha, 8)} ${pad(pct(c.prior_pct_gt10), 17, true)} ${pad(pct(c.band_pct_gt10), 16, true)} ${pad(dir(c.delta_gt10), 14, true)} ${pad(pct(c.prior_top10), 13, true)} ${pad(pct(c.band_top10), 12, true)} ${pad(c.improved ? "✓ YES" : "✗ NO", 10, true)}`
      );
    }
  }

  console.log(`\nRecommended α: ${recommendedAlpha ?? "none"}`);
  console.log(`\nReport written: ${REPORT_OUT}`);
}

main().catch(err => { console.error("FATAL:", err.message); process.exit(1); });
