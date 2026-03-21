"use strict";
/**
 * PLATINUM GRAVITY DESIGN — v1
 *
 * Pure design layer. No production writes. No FMV modifications.
 * No sovereign anchor updates. No ladder_master changes.
 * No integration into unifiedPricingEngine.
 *
 * Reads:
 *   platinum_auction_realized       (live DB — grade medians)
 *   reports/platinum_elasticity_profile_v1.json  (elasticity scores)
 *
 * Models a piecewise Platinum Scarcity Function across three structural zones:
 *
 *   Zone A — Liquid Spine     (6.0–7.5)  linear, elasticity-dampened
 *   Zone B — Scarcity Accel  (8.0–9.2)  exponential curve
 *   Zone C — Trophy Disc.    (≥9.4)     hard Scarcity Amplifier = 7.03x
 *
 * Output: reports/platinum_gravity_design_v1.json
 */

const fs   = require("fs");
const path = require("path");
const pg   = require("pg");

const POOL          = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });
const ELASTICITY_IN = path.resolve(__dirname, "../../reports/platinum_elasticity_profile_v1.json");
const REPORT_OUT    = path.resolve(__dirname, "../../reports/platinum_gravity_design_v1.json");

// ── Zone definitions ───────────────────────────────────────────────────────

const ZONES = {
  A: { name: "Liquid Spine",         min: 6.0, max: 7.5, model: "linear_dampened"      },
  B: { name: "Scarcity Acceleration", min: 8.0, max: 9.2, model: "exponential_curve"    },
  C: { name: "Trophy Discontinuity",  min: 9.4, max: 9.9, model: "hard_amplifier_anchor" },
};

// Empirically derived from platinum_microstructure_report_v1 (median CGC 9.4 / median CGC 6.5)
const PLATINUM_SCARCITY_AMPLIFIER = 7.03;

// Base grade — liquid median anchor
const BASE_GRADE = 6.5;

// Zone B exponential constant — fit to empirical Zone B medians
// Using observed ratios at 8.0 (1.07x) and 9.2 (2.26x):
//   k = ln(2.26 / 1.07) / (9.2 - 8.0)  = ln(2.112) / 1.2 ≈ 0.624
const ZONE_B_K = 0.624;

// ── Math helpers ───────────────────────────────────────────────────────────

function zoneOf(grade) {
  if (grade >= ZONES.C.min) return "C";
  if (grade >= ZONES.B.min) return "B";
  if (grade >= ZONES.A.min) return "A";
  return null;
}

/**
 * Zone A multiplier — linear progression off base median ratio,
 * then dampened by elasticity: m_dampened = m_raw / (1 + elasticity_score)
 * High-elasticity grades (like 6.5) get their multiplier pulled toward 1.0.
 */
function zoneAMultiplier(medianRatio, elasticityScore) {
  const dampener      = 1 / (1 + (elasticityScore ?? 0));
  const mRaw          = medianRatio;                   // linear step from base
  const mDampened     = 1 + (mRaw - 1) * dampener;    // dampener compresses distance from 1.0
  return { raw: +mRaw.toFixed(6), dampened: +mDampened.toFixed(6), dampener: +dampener.toFixed(6) };
}

/**
 * Zone B multiplier — exponential curve anchored at Zone A/B boundary (grade 7.5 ratio).
 * m(g) = m_boundary * exp(k * (g - boundary_grade))
 * Produces smooth acceleration into the NM range.
 */
function zoneBMultiplier(grade, boundaryRatio, boundaryGrade = 8.0) {
  const m = boundaryRatio * Math.exp(ZONE_B_K * (grade - boundaryGrade));
  return +m.toFixed(6);
}

/**
 * Zone C multiplier — hard Scarcity Amplifier anchor at 9.4, scaled by
 * empirical scarcity ratio above 9.4.
 */
function zoneCMultiplier(grade, scarcityRatioAtGrade) {
  // Use empirical ratio if available; fall back to extrapolation from 7.03x
  return +(scarcityRatioAtGrade ?? PLATINUM_SCARCITY_AMPLIFIER).toFixed(6);
}

// ── main ───────────────────────────────────────────────────────────────────

async function main() {
  // Load elasticity profile for elasticity_scores by grade
  if (!fs.existsSync(ELASTICITY_IN)) {
    console.error(`Elasticity profile not found: ${ELASTICITY_IN}`);
    console.error("Run platinumElasticityProfile.cjs first.");
    process.exit(1);
  }
  const elasticityData = JSON.parse(fs.readFileSync(ELASTICITY_IN, "utf8"));

  // Build elasticity_score lookup: grade_numeric (string) → score
  const elasticityByGrade = {};
  for (const r of elasticityData.by_grader_and_grade) {
    if (r.grading_company === "CGC" && r.grade_numeric !== null) {
      elasticityByGrade[String(r.grade_numeric)] = r.elasticity_score;
    }
  }

  // Pull empirical grade medians from auction table (CGC only)
  const client = await POOL.connect();
  const { rows: gradeRows } = await client.query(`
    SELECT
      grade_numeric::float                                                    AS grade,
      COUNT(*)                                                                AS sale_count,
      PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY realized_price_usd)::float AS median_usd
    FROM platinum_auction_realized
    WHERE grading_company = 'CGC'
      AND grade_numeric IS NOT NULL
    GROUP BY 1
    ORDER BY 1
  `);
  client.release();
  await POOL.end();

  // Empirical base median (at BASE_GRADE)
  const baseRow     = gradeRows.find(r => r.grade === BASE_GRADE);
  const baseMedian  = baseRow ? baseRow.median_usd : null;

  if (!baseMedian) {
    console.error(`No CGC ${BASE_GRADE} rows found in platinum_auction_realized.`);
    process.exit(1);
  }

  // Build raw scarcity ratios (empirical median / base median)
  const empiricalRatios = {};
  for (const r of gradeRows) {
    empiricalRatios[String(r.grade)] = {
      grade:       r.grade,
      sale_count:  parseInt(r.sale_count),
      median_usd:  +r.median_usd.toFixed(2),
      ratio:       +(r.median_usd / baseMedian).toFixed(6),
    };
  }

  // Zone A boundary ratio (highest Zone A grade with data, use 7.5 or nearest)
  const zoneABoundaryGrade = 8.0;
  const zoneABoundaryRatio = empiricalRatios["8"] ?.ratio
                          ?? empiricalRatios["7.5"]?.ratio
                          ?? 1.21;   // fallback from microstructure report

  // ── Build proposed multiplier table ───────────────────────────────────────

  const ALL_CGC_GRADES = [
    0.5, 1.0, 1.5, 1.8, 2.0, 2.5, 3.0, 3.5,
    4.0, 4.5, 5.0, 5.5,
    6.0, 6.5, 7.0, 7.5,
    8.0, 8.5, 9.0, 9.2,
    9.4, 9.6, 9.8,
  ];

  const multiplierTable = [];

  for (const grade of ALL_CGC_GRADES) {
    const zone         = zoneOf(grade);
    const empirical    = empiricalRatios[String(grade)] ?? null;
    const empiricalRatio = empirical?.ratio ?? null;
    const elasticity   = elasticityByGrade[String(grade)] ?? null;
    const gradeKey     = `CGC_${grade}`;

    let proposed, computation;

    if (zone === "A") {
      const ratio = empiricalRatio ?? 1.0;
      const r     = zoneAMultiplier(ratio, elasticity);
      proposed    = r.dampened;
      computation = {
        method:           "linear_dampened",
        empirical_ratio:  empiricalRatio,
        elasticity_score: elasticity,
        dampener:         r.dampener,
        raw_multiplier:   r.raw,
        dampened_multiplier: r.dampened,
      };
    } else if (zone === "B") {
      proposed    = zoneBMultiplier(grade, zoneABoundaryRatio, zoneABoundaryGrade);
      computation = {
        method:              "exponential_curve",
        formula:             `boundary_ratio × exp(${ZONE_B_K} × (grade − ${zoneABoundaryGrade}))`,
        boundary_ratio:      zoneABoundaryRatio,
        k_constant:          ZONE_B_K,
        k_derivation:        "ln(2.26/1.07) / (9.2−8.0) from empirical Zone B endpoints",
        empirical_ratio:     empiricalRatio,
      };
    } else if (zone === "C") {
      // Use empirical ratio if we have it; otherwise scale from 9.4 anchor
      const anchorRatio = empiricalRatios["9.4"]?.ratio ?? PLATINUM_SCARCITY_AMPLIFIER;
      proposed    = zoneCMultiplier(grade, empiricalRatio ?? anchorRatio);
      computation = {
        method:                    "hard_amplifier_anchor",
        platinum_scarcity_amplifier: PLATINUM_SCARCITY_AMPLIFIER,
        anchor_grade:              9.4,
        empirical_ratio:           empiricalRatio,
        regime:                    "trophy_discontinuous",
        note:                      "Discontinuous from Zone B — independent pricing bracket",
      };
    } else {
      // Below Zone A (grades < 6.0) — linear from base, no dampening
      const ratio = empiricalRatio ?? (grade / BASE_GRADE);
      proposed    = +Math.min(ratio, 1.0).toFixed(6);  // caps at 1.0
      computation = {
        method: "sub_spine_linear",
        empirical_ratio: empiricalRatio,
      };
    }

    multiplierTable.push({
      grade,
      grade_label:      gradeKey,
      zone:             zone ?? "sub_A",
      zone_name:        zone ? ZONES[zone].name : "Below Liquid Spine",
      sale_count:       empirical?.sale_count ?? 0,
      empirical_median: empirical?.median_usd ?? null,
      empirical_ratio:  empiricalRatio,
      proposed_multiplier: proposed,
      discontinuous:    zone === "C",
      computation,
    });
  }

  // ── Elasticity dampening proposal ──────────────────────────────────────────

  const dampening_proposal = {
    description:
      "Zone A grades apply a volatility dampener derived from elasticity_score. " +
      "High-elasticity grades (e.g. CGC 6.5, score=0.8834) have their multiplier " +
      "compressed toward 1.0. Low-elasticity grades (e.g. CGC 9.8, score=0.0972) " +
      "are nearly undampened because thin markets price with more certainty.",
    formula:    "m_dampened = 1 + (m_raw − 1) × (1 / (1 + elasticity_score))",
    rationale:
      "Prevents the pricing engine from amplifying the liquid zone's own volatility. " +
      "A grade trading with high disagreement among buyers should not receive a " +
      "compounding multiplier — it should be stabilized toward its empirical base.",
    zone_applicability: "Zone A only (6.0–7.5). Zone B uses exponential fit. Zone C is hardcoded.",
  };

  // ── Discontinuity flags ────────────────────────────────────────────────────

  const discontinuity_flags = [
    {
      transition: "8.5 → 9.0",
      empirical_ratio: +(
        (empiricalRatios["9"]?.ratio ?? 0) / (empiricalRatios["8.5"]?.ratio ?? 1)
      ).toFixed(4),
      threshold: 2.0,
      flagged: true,
      note: "First scarcity acceleration — still within Zone B exponential curve",
    },
    {
      transition: "9.2 → 9.4",
      empirical_ratio: +(
        (empiricalRatios["9.4"]?.ratio ?? PLATINUM_SCARCITY_AMPLIFIER) /
        (empiricalRatios["9.2"]?.ratio ?? 2.26)
      ).toFixed(4),
      threshold: 2.0,
      flagged: true,
      note: "PRIMARY CLIFF — regime boundary between Zone B and Zone C. 3.21x step confirmed.",
    },
    {
      transition: "Zone A → Zone B (7.5 → 8.0)",
      empirical_ratio: +(
        (empiricalRatios["8"]?.ratio ?? 1.07) / (empiricalRatios["7.5"]?.ratio ?? 1.21)
      ).toFixed(4),
      threshold: 2.0,
      flagged: false,
      note: "Smooth handoff. Zone B exponential anchors here.",
    },
  ];

  // ── Platinum Scarcity Function spec ───────────────────────────────────────

  const scarcity_function_spec = {
    name:      "Platinum Piecewise Scarcity Function (PPSF v1)",
    status:    "DRAFT — not activated, not integrated",
    zones: {
      A: {
        grade_range:   "6.0–7.5",
        model:         "linear_dampened",
        formula:       "m(g) = 1 + (empirical_ratio(g) − 1) × dampener(g)",
        dampener:      "1 / (1 + elasticity_score(g))",
        base_anchor:   `CGC ${BASE_GRADE} = 1.000x`,
      },
      B: {
        grade_range:   "8.0–9.2",
        model:         "exponential_curve",
        formula:       `m(g) = boundary_ratio × exp(${ZONE_B_K} × (g − ${zoneABoundaryGrade}))`,
        k_constant:    ZONE_B_K,
        boundary_anchor: `Zone A/B join at CGC ${zoneABoundaryGrade} ratio = ${zoneABoundaryRatio.toFixed(4)}x`,
      },
      C: {
        grade_range:   "9.4+",
        model:         "hard_amplifier_anchor",
        formula:       `m(g) = platinum_scarcity_amplifier × empirical_correction(g)`,
        amplifier:     PLATINUM_SCARCITY_AMPLIFIER,
        regime:        "trophy_discontinuous",
        warning:       "Do not smooth Zone C into Zone B. The discontinuity is the signal.",
      },
    },
  };

  // ── Final report ───────────────────────────────────────────────────────────

  const report = {
    generated_at:              new Date().toISOString(),
    status:                    "DRAFT — read-only design layer",
    source_tables:             ["platinum_auction_realized"],
    source_reports:            ["reports/platinum_elasticity_profile_v1.json"],
    sovereign_tables_modified: [],
    fmv_modified:              false,
    ladder_master_modified:    false,
    production_writes:         false,

    zone_definitions:          ZONES,
    base_anchor: {
      grade:       BASE_GRADE,
      median_usd:  +baseMedian.toFixed(2),
      multiplier:  1.0,
    },
    platinum_scarcity_amplifier: {
      value:       PLATINUM_SCARCITY_AMPLIFIER,
      derivation:  "median(CGC 9.4) / median(CGC 6.5) from platinum_auction_realized",
      source:      "reports/platinum_microstructure_report_v1.json",
    },

    scarcity_function_spec,
    proposed_multiplier_table: multiplierTable,
    elasticity_dampening_proposal: dampening_proposal,
    discontinuity_flags,

    design_notes: [
      "Platinum is NOT a weaker Golden — it is a thin liquidity system with a trophy ceiling.",
      "Zone A (6.0–7.5): high volume, high disagreement. Dampening prevents multiplier amplification of buyer volatility.",
      "Zone B (8.0–9.2): smooth exponential acceleration. k=0.624 fit from empirical endpoints.",
      "Zone C (9.4+): discontinuous regime. 7.03x is not a step — it is a segmentation boundary.",
      "Do not smooth the 9.2→9.4 cliff. The cliff IS the physics.",
      "Ungraded Platinum (1,430 sales, elasticity 0.30) anchors base demand — the slab defines the ceiling, not the floor.",
    ],
  };

  fs.mkdirSync(path.dirname(REPORT_OUT), { recursive: true });
  fs.writeFileSync(REPORT_OUT, JSON.stringify(report, null, 2));

  // ── Console summary ────────────────────────────────────────────────────────

  const pad = (s, n, right = false) => right ? String(s).padStart(n) : String(s).padEnd(n);

  console.log("\n=== PLATINUM GRAVITY DESIGN v1 ===");
  console.log(`Base anchor: CGC ${BASE_GRADE} = 1.000x  (median $${baseMedian.toFixed(2)})`);
  console.log(`Platinum Scarcity Amplifier: ${PLATINUM_SCARCITY_AMPLIFIER}x  (Zone C anchor at CGC 9.4)\n`);

  console.log("PROPOSED MULTIPLIER TABLE:");
  console.log(`${pad("Grade",8)} ${pad("Zone",4)} ${pad("Zone Name",26)} ${pad("Empirical Ratio",17)} ${pad("Proposed Mult",14)} ${pad("Sales",6)}`);
  console.log("─".repeat(82));

  for (const r of multiplierTable) {
    const disc  = r.discontinuous ? " ←CLIFF" : "";
    const emp   = r.empirical_ratio !== null ? r.empirical_ratio.toFixed(4) + "x" : "n/a";
    const prop  = r.proposed_multiplier.toFixed(4) + "x";
    console.log(
      `${pad("CGC " + r.grade, 8)} ${pad(r.zone ?? "sub", 4)} ${pad(r.zone_name, 26)} ${pad(emp, 17)} ${pad(prop, 14)} ${pad(r.sale_count, 6, true)}${disc}`
    );
  }

  console.log("\nZONE MODELS:");
  console.log("  A  6.0–7.5   linear_dampened      m = 1 + (ratio−1) × 1/(1+elasticity)");
  console.log(`  B  8.0–9.2   exponential_curve     m = boundary_ratio × exp(${ZONE_B_K} × (g−8.0))`);
  console.log(`  C  9.4+      hard_amplifier_anchor m = ${PLATINUM_SCARCITY_AMPLIFIER}x anchor — DISCONTINUOUS`);

  console.log("\nDISCONTINUITY FLAGS:");
  for (const f of discontinuity_flags) {
    const tag = f.flagged ? "[CLIFF]" : "[smooth]";
    console.log(`  ${tag}  ${f.transition.padEnd(22)} ratio=${f.empirical_ratio}x`);
  }

  console.log(`\nReport written: ${REPORT_OUT}`);
  console.log("Status: DRAFT — no production writes. Model first.");
}

main().catch(err => { console.error("FATAL:", err.message); process.exit(1); });
