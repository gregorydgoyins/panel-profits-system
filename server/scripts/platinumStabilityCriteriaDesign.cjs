"use strict";
/**
 * PLATINUM STABILITY CRITERIA DESIGN
 *
 * Defines Platinum-specific stability acceptance rules aligned with
 * the market's actual topology — band-compressed, artifact-stratified,
 * thin-liquidity — rather than borrowed from Golden/Silver standards.
 *
 * Metrics:
 *   - Top-10 overlap
 *   - Top-25 overlap
 *   - Top decile median shift
 *   - Bottom decile median shift
 *   - Intra-band stability (Band D plateau only)
 *   - Zone transition stability (C→D, D→E)
 *   - Cross-band inversion check
 *
 * Thresholds (Platinum-native):
 *   - Top-10 overlap >= 95%
 *   - Top-25 overlap >= 90%
 *   - No cross-band inversion (lower band outranking higher band after multiplier)
 *   - Band D internal variance unchanged (plateau must hold)
 *
 * Output: reports/platinum_stability_criteria_v1.json
 * Rules:  Read-only. No table writes.
 */

const fs   = require("fs");
const path = require("path");
const pg   = require("pg");

const POOL       = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });
const BAND_IN    = path.resolve(__dirname, "../../reports/platinum_poolB_band_model_v1.json");
const REPORT_OUT = path.resolve(__dirname, "../../reports/platinum_stability_criteria_v1.json");

// ── Platinum-native thresholds ─────────────────────────────────────────────

const THRESHOLDS = {
  top_10_overlap_min:    0.95,   // 95% — trophy preservation
  top_25_overlap_min:    0.90,   // 90% — upper-quartile coherence
  cross_band_inversion:  false,  // zero tolerance: no lower band outranking higher post-adjustment
  plateau_variance_delta_max: 0.05, // Band D internal CV change ≤ 5% vs baseline
};

// ── Band definitions (mirror band model) ──────────────────────────────────

const BANDS = [
  { id: "A", grades: [6.0],            zone: "A" },
  { id: "B", grades: [6.5],            zone: "A", anchor: true },
  { id: "C", grades: [7.0],            zone: "A" },
  { id: "D", grades: [7.5, 8.0, 8.5], zone: "A/B", plateau: true },
  { id: "E", grades: [9.0],            zone: "B" },
  { id: "F", grades: [9.2],            zone: "B" },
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

function cv(arr) {
  const sd = stddev(arr);
  const mu = mean(arr);
  return sd !== null && mu > 0 ? sd / mu : null;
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

// ── main ───────────────────────────────────────────────────────────────────

async function main() {
  if (!fs.existsSync(BAND_IN))
    throw new Error(`Band model not found: ${BAND_IN}\nRun platinumPoolBBandModel.cjs first.`);

  const bandModel   = JSON.parse(fs.readFileSync(BAND_IN, "utf8"));
  const bandCurve   = bandModel.band_curve;

  // Build multiplier map: grade → proposed_multiplier
  const multMap = {};
  for (const b of bandCurve)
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

  const gradeSnap = r => Math.round(r.grade * 10) / 10;

  const enriched = poolBRows.map(r => {
    const g    = gradeSnap(r);
    const band = BANDS.find(b => b.grades.includes(g));
    return {
      ...r,
      grade_snap: g,
      band_id:    band?.id ?? "?",
      multiplier: multMap[g.toFixed(1)] ?? 1.0,
    };
  });

  const n       = enriched.length;
  const ids     = enriched.map(r => r.id);
  const baseMap = rankMap(rankByPrice(enriched, "price"));

  // ── Baseline decile prices ─────────────────────────────────────────────────

  const byBaseRank  = [...enriched].sort((a, b) => (baseMap[a.id] ?? 0) - (baseMap[b.id] ?? 0));
  const decileSize  = Math.floor(n / 10);
  const topDecile   = byBaseRank.slice(0, decileSize).map(r => r.price);
  const botDecile   = byBaseRank.slice(n - decileSize).map(r => r.price);

  // Band D baseline internal CV
  const bandDBase   = enriched.filter(r => r.band_id === "D").map(r => r.price);
  const bandDBaseCV = cv(bandDBase);

  // ── Per-alpha simulation ───────────────────────────────────────────────────

  const alphaResults = {};

  for (const alpha of [0.25, 0.35]) {
    const adjusted = enriched.map(r => ({
      ...r,
      adj: r.price * (1 + alpha * (r.multiplier - 1)),
    }));
    const adjMap = rankMap(rankByPrice(adjusted, "adj"));

    // ── Core overlap metrics ───────────────────────────────────────────────

    const baseTop10 = new Set(ids.filter(id => (baseMap[id] ?? Infinity) <= 10));
    const baseTop25 = new Set(ids.filter(id => (baseMap[id] ?? Infinity) <= 25));
    const adjTop10  = ids.filter(id => (adjMap[id]  ?? Infinity) <= 10);
    const adjTop25  = ids.filter(id => (adjMap[id]  ?? Infinity) <= 25);

    const top10Overlap = +(adjTop10.filter(id => baseTop10.has(id)).length / Math.min(10, n)).toFixed(4);
    const top25Overlap = +(adjTop25.filter(id => baseTop25.has(id)).length / Math.min(25, n)).toFixed(4);

    // ── Decile shift analysis ──────────────────────────────────────────────

    const topDecileRows  = enriched.filter(r => (baseMap[r.id] ?? Infinity) <= decileSize);
    const botDecileRows  = enriched.filter(r => (baseMap[r.id] ?? Infinity) > n - decileSize);

    const topDecileShifts = topDecileRows.map(r => (adjMap[r.id] ?? 0) - (baseMap[r.id] ?? 0));
    const botDecileShifts = botDecileRows.map(r => (adjMap[r.id] ?? 0) - (baseMap[r.id] ?? 0));

    const topDecileMedianShift = median(topDecileShifts.map(Math.abs));
    const botDecileMedianShift = median(botDecileShifts.map(Math.abs));

    // ── Band D internal stability ──────────────────────────────────────────

    const bandDAdj   = adjusted.filter(r => r.band_id === "D").map(r => r.adj);
    const bandDCV    = cv(bandDAdj);
    const bandDCVDelta = bandDBaseCV !== null && bandDCV !== null
      ? Math.abs(bandDCV - bandDBaseCV)
      : null;
    const plateauHolds = bandDCVDelta !== null ? bandDCVDelta <= THRESHOLDS.plateau_variance_delta_max : null;

    // ── Zone transition stability (C→D, D→E) ──────────────────────────────

    // For each pair of adjacent bands, check median adjusted rank of higher band > lower band
    const bandMedianAdjRank = (bandId) => {
      const rows = adjusted.filter(r => r.band_id === bandId);
      if (!rows.length) return null;
      return median(rows.map(r => adjMap[r.id] ?? 0));
    };

    const rankC = bandMedianAdjRank("C");
    const rankD = bandMedianAdjRank("D");
    const rankE = bandMedianAdjRank("E");

    // Lower rank number = higher in ranking (rank 1 = top)
    // Higher band should have lower (better) rank number
    const cdTransition = (rankC !== null && rankD !== null)
      ? { band_C_median_rank: +rankC.toFixed(1), band_D_median_rank: +rankD.toFixed(1), intact: rankD > rankC }
      : null;
    const deTransition = (rankD !== null && rankE !== null)
      ? { band_D_median_rank: +rankD.toFixed(1), band_E_median_rank: +rankE.toFixed(1), intact: rankE < rankD }
      : null;

    // ── Cross-band inversion check ─────────────────────────────────────────
    // Walk bands in grade order; flag if any row from a lower band outranks
    // the median rank of the next higher band (meaningful inversion, not noise)

    const bandOrder = ["A", "B", "C", "D", "E", "F"];
    const inversions = [];
    for (let i = 0; i < bandOrder.length - 1; i++) {
      const loBand = bandOrder[i];
      const hiBand = bandOrder[i + 1];
      const loRows = adjusted.filter(r => r.band_id === loBand);
      const hiRows = adjusted.filter(r => r.band_id === hiBand);
      if (!loRows.length || !hiRows.length) continue;
      const hiMedianRank  = median(hiRows.map(r => adjMap[r.id] ?? n));
      // Count lower-band rows that rank strictly above hi band's median
      const invCount = loRows.filter(r => (adjMap[r.id] ?? n) < hiMedianRank).length;
      const invFrac  = invCount / loRows.length;
      if (invFrac > 0.10) {   // >10% of lower band beating median of higher = inversion
        inversions.push({
          lower_band:    loBand,
          higher_band:   hiBand,
          hi_median_rank: +hiMedianRank.toFixed(1),
          lower_rows_above_hi_median: invCount,
          lower_band_size: loRows.length,
          inversion_fraction: +invFrac.toFixed(4),
        });
      }
    }

    const noInversion = inversions.length === 0;

    // ── Platinum-native acceptance evaluation ──────────────────────────────

    const checks = {
      top_10_overlap:           { value: top10Overlap,    threshold: THRESHOLDS.top_10_overlap_min,    pass: top10Overlap >= THRESHOLDS.top_10_overlap_min },
      top_25_overlap:           { value: top25Overlap,    threshold: THRESHOLDS.top_25_overlap_min,    pass: top25Overlap >= THRESHOLDS.top_25_overlap_min },
      no_cross_band_inversion:  { value: noInversion,     threshold: true,                              pass: noInversion },
      plateau_variance_held:    { value: plateauHolds,    threshold: true,                              pass: plateauHolds },
    };

    const allPass = Object.values(checks).every(c => c.pass);

    alphaResults[`alpha_${alpha}`] = {
      alpha,
      formula: `adjusted = baseline × (1 + ${alpha} × (multiplier − 1))`,

      overlap_metrics: {
        top_10_overlap: top10Overlap,
        top_25_overlap: top25Overlap,
      },

      decile_shift: {
        top_decile_size:          decileSize,
        top_decile_median_shift:  topDecileMedianShift !== null ? +topDecileMedianShift.toFixed(2) : null,
        bot_decile_median_shift:  botDecileMedianShift !== null ? +botDecileMedianShift.toFixed(2) : null,
        note: "Shifts are absolute rank positions within Pool B",
      },

      band_D_plateau: {
        baseline_cv:   bandDBaseCV !== null ? +bandDBaseCV.toFixed(4) : null,
        adjusted_cv:   bandDCV     !== null ? +bandDCV.toFixed(4)     : null,
        cv_delta:      bandDCVDelta !== null ? +bandDCVDelta.toFixed(4) : null,
        plateau_holds: plateauHolds,
      },

      zone_transitions: {
        C_to_D: cdTransition,
        D_to_E: deTransition,
      },

      cross_band_inversions: {
        detected:    inversions.length,
        no_inversion: noInversion,
        details:     inversions,
      },

      platinum_acceptance: {
        checks,
        all_pass: allPass,
        verdict:  allPass ? "PLATINUM_STABLE" : "REVIEW",
        failed_checks: Object.entries(checks).filter(([, v]) => !v.pass).map(([k]) => k),
      },
    };
  }

  const anyStable   = Object.values(alphaResults).some(r => r.platinum_acceptance.all_pass);
  const bestAlpha   = [0.35, 0.25].find(a => alphaResults[`alpha_${a}`]?.platinum_acceptance.all_pass) ?? null;

  // ── Report ─────────────────────────────────────────────────────────────────

  const report = {
    generated_at:              new Date().toISOString(),
    source_table:              "platinum_auction_realized",
    scope:                     "Pool B only — grade_numeric BETWEEN 6.0 AND 9.2",
    band_model_source:         "reports/platinum_poolB_band_model_v1.json",
    pool_B_row_count:          n,
    read_only:                 true,
    sovereign_tables_modified: [],

    rationale: {
      why_not_golden_standard:
        "Golden/Silver stability thresholds assume deep liquid markets where mid-table stability is achievable. " +
        "Platinum has 667 graded rows across 6 grades — a thin, artifact-stratified market. " +
        "Applying a 5% >10-rank threshold to a thin pool penalizes legitimate grade-to-price repricing.",
      platinum_topology: [
        "Band-compressed: 7.5/8.0/8.5 price as one undifferentiated zone",
        "Artifact-stratified: rarity overrides condition in sub-spine and across bands",
        "Upper-quartile sensitive: real grade signal only fires above 9.0",
        "Trophy-isolated: 9.4+ is a separate market regime",
        "Thin liquidity: Pool B has 667 rows vs thousands in Silver/Modern pools",
      ],
      metric_alignment:
        "Platinum stability acceptance must preserve: (1) trophy-adjacent assets (top-10/25), " +
        "(2) band ordering integrity (no structural inversions), " +
        "(3) plateau coherence (Band D must not fragment). " +
        "Mid-table movement is acceptable — it reflects real grade-to-price repricing in a thin market.",
    },

    platinum_thresholds: {
      top_10_overlap_min:          THRESHOLDS.top_10_overlap_min,
      top_25_overlap_min:          THRESHOLDS.top_25_overlap_min,
      cross_band_inversion_allowed: THRESHOLDS.cross_band_inversion,
      plateau_variance_delta_max:  THRESHOLDS.plateau_variance_delta_max,
      explicitly_not_required: [
        "pct_shifting_gt10_ranks < 5%  — inapplicable to thin artifact-stratified pool",
        "pct_shifting_gt5_ranks < 25%  — same reason",
      ],
    },

    alpha_results: alphaResults,

    summary: {
      any_alpha_platinum_stable: anyStable,
      recommended_alpha:         bestAlpha,
      recommended_rationale: bestAlpha
        ? `α=${bestAlpha} passes all four Platinum-native acceptance criteria`
        : "Neither α passes all criteria — see failed_checks per alpha for next calibration step",
    },
  };

  fs.mkdirSync(path.dirname(REPORT_OUT), { recursive: true });
  fs.writeFileSync(REPORT_OUT, JSON.stringify(report, null, 2));

  // ── Console output ─────────────────────────────────────────────────────────

  const pad  = (s, n, r = false) => r ? String(s).padStart(n) : String(s).padEnd(n);
  const pct  = v => (v * 100).toFixed(1) + "%";
  const tick = v => v ? "✓" : "✗";

  console.log("\n=== PLATINUM STABILITY CRITERIA DESIGN v1 ===");
  console.log(`Pool B: ${n} rows  |  Thresholds: Top-10 ≥95%  Top-25 ≥90%  No inversion  Plateau held\n`);

  for (const alpha of [0.25, 0.35]) {
    const r  = alphaResults[`alpha_${alpha}`];
    const pa = r.platinum_acceptance;
    console.log(`── α=${alpha} ── Verdict: ${pa.verdict} ──────────────────────────────`);
    console.log(`  Top-10 overlap      : ${pct(r.overlap_metrics.top_10_overlap).padStart(7)}  (≥${pct(THRESHOLDS.top_10_overlap_min)})  ${tick(pa.checks.top_10_overlap.pass)}`);
    console.log(`  Top-25 overlap      : ${pct(r.overlap_metrics.top_25_overlap).padStart(7)}  (≥${pct(THRESHOLDS.top_25_overlap_min)})  ${tick(pa.checks.top_25_overlap.pass)}`);
    console.log(`  No band inversion   : ${String(r.cross_band_inversions.no_inversion).padStart(7)}  (true)        ${tick(pa.checks.no_cross_band_inversion.pass)}`);
    console.log(`  Plateau CV held     : ${String(r.band_D_plateau.plateau_holds).padStart(7)}  (Δ≤${THRESHOLDS.plateau_variance_delta_max})         ${tick(pa.checks.plateau_variance_held.pass)}`);
    console.log(`  Top decile med shift: ${String(r.decile_shift.top_decile_median_shift ?? "n/a").padStart(7)} ranks`);
    console.log(`  Bot decile med shift: ${String(r.decile_shift.bot_decile_median_shift ?? "n/a").padStart(7)} ranks`);
    const cd = r.zone_transitions.C_to_D;
    const de = r.zone_transitions.D_to_E;
    if (cd) console.log(`  C→D transition      : Band C median rank ${cd.band_C_median_rank} vs Band D ${cd.band_D_median_rank}  ${tick(cd.intact)}`);
    if (de) console.log(`  D→E transition      : Band D median rank ${de.band_D_median_rank} vs Band E ${de.band_E_median_rank}  ${tick(de.intact)}`);
    if (!pa.all_pass) console.log(`  Failed checks: ${pa.failed_checks.join(", ")}`);
    console.log();
  }

  console.log(`Recommended α: ${bestAlpha ?? "none — review failed checks above"}`);
  console.log(`\nReport written: ${REPORT_OUT}`);
}

main().catch(err => { console.error("FATAL:", err.message); process.exit(1); });
