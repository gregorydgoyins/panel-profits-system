"use strict";
/**
 * PLATINUM ELASTICITY PROFILER
 * Read-only analytical script — queries platinum_auction_realized only.
 * No writes to pricing tables, canonical FMV, or any existing data.
 *
 * Output: reports/platinum_elasticity_profile_v1.json
 */

const fs   = require("fs");
const path = require("path");
const pg   = require("pg");

const POOL = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });
const REPORT_PATH = path.resolve(__dirname, "../../reports/platinum_elasticity_profile_v1.json");

// ── helpers ────────────────────────────────────────────────────────────────

function median(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function stddev(arr) {
  if (arr.length < 2) return null;
  const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
  const variance = arr.reduce((s, v) => s + (v - mean) ** 2, 0) / (arr.length - 1);
  return Math.sqrt(variance);
}

function cv(arr) {
  if (arr.length < 2) return null;
  const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
  if (mean === 0) return null;
  return stddev(arr) / mean;
}

function elasticityScore(cvVal, count) {
  // elasticity_score = CV / log(sale_count)  — higher = more elastic/volatile
  if (cvVal === null || count < 2) return null;
  const logN = Math.log(count);
  if (logN <= 0) return null;
  return cvVal / logN;
}

function gradeBand(g) {
  if (g === null) return "ungraded";
  if (g <= 2.0)  return "0.5–2.0 (Poor–Fair)";
  if (g <= 4.0)  return "2.5–4.0 (Good–VG)";
  if (g <= 6.0)  return "4.5–6.0 (FN range)";
  if (g <= 7.5)  return "6.5–7.5 (FN/VF range)";
  if (g <= 9.0)  return "8.0–9.0 (VF/NM range)";
  return "9.2+ (Near Mint+)";
}

function decadeBucket(year) {
  if (!year) return "unknown";
  if (year < 1900) return "1800s";
  if (year < 1910) return "1900s";
  if (year < 1920) return "1910s";
  if (year < 1930) return "1920s";
  return "1930s";
}

// ── main ───────────────────────────────────────────────────────────────────

async function main() {
  const client = await POOL.connect();

  // Pull all realized rows with grade
  const { rows: allRows } = await client.query(`
    SELECT
      grading_company,
      grade_numeric::float     AS grade,
      realized_price_usd::float AS price,
      publication_year,
      series_title,
      realized_date
    FROM platinum_auction_realized
    WHERE realized_price_usd IS NOT NULL
    ORDER BY grade_numeric, realized_date
  `);

  const totalSales = allRows.length;

  // ── 1. By grading_company + grade_numeric ────────────────────────────────

  const byGraderGrade = {};
  for (const r of allRows) {
    const key = `${r.grading_company || "unknown"}||${r.grade ?? "null"}`;
    if (!byGraderGrade[key]) byGraderGrade[key] = { grading_company: r.grading_company, grade: r.grade, prices: [] };
    byGraderGrade[key].prices.push(r.price);
  }

  const graderGradeProfile = Object.values(byGraderGrade).map(({ grading_company, grade, prices }) => {
    const count    = prices.length;
    const med      = median(prices);
    const sd       = stddev(prices);
    const mean     = prices.reduce((a, b) => a + b, 0) / count;
    const cvVal    = cv(prices);
    const elScore  = elasticityScore(cvVal, count);
    const liqWeight = count / totalSales;
    return {
      grading_company:      grading_company || "unknown",
      grade_numeric:        grade,
      sale_count:           count,
      median_price:         med !== null ? +med.toFixed(2) : null,
      price_std_dev:        sd  !== null ? +sd.toFixed(2)  : null,
      coefficient_of_variation: cvVal !== null ? +cvVal.toFixed(4) : null,
      liquidity_weight:     +liqWeight.toFixed(6),
      elasticity_score:     elScore !== null ? +elScore.toFixed(6) : null,
    };
  }).sort((a, b) => (a.grade_numeric ?? 99) - (b.grade_numeric ?? 99) || a.grading_company.localeCompare(b.grading_company));

  // ── 2. By grade band ─────────────────────────────────────────────────────

  const byBand = {};
  for (const r of allRows) {
    const band = gradeBand(r.grade);
    if (!byBand[band]) byBand[band] = [];
    byBand[band].push(r.price);
  }

  const gradeBandProfile = Object.entries(byBand).map(([band, prices]) => {
    const count  = prices.length;
    const cvVal  = cv(prices);
    const elScore = elasticityScore(cvVal, count);
    return {
      grade_band:               band,
      sale_count:               count,
      median_price:             +median(prices).toFixed(2),
      price_std_dev:            stddev(prices) !== null ? +stddev(prices).toFixed(2) : null,
      coefficient_of_variation: cvVal   !== null ? +cvVal.toFixed(4)   : null,
      elasticity_score:         elScore !== null ? +elScore.toFixed(6) : null,
      liquidity_weight:         +(count / totalSales).toFixed(6),
    };
  }).sort((a, b) => b.sale_count - a.sale_count);

  // ── 3. By decade ─────────────────────────────────────────────────────────

  const byDecade = {};
  for (const r of allRows) {
    const dec = decadeBucket(r.publication_year);
    if (!byDecade[dec]) byDecade[dec] = [];
    byDecade[dec].push(r.price);
  }

  const decadeProfile = Object.entries(byDecade).map(([decade, prices]) => {
    const count  = prices.length;
    const cvVal  = cv(prices);
    return {
      decade,
      sale_count:               count,
      median_price:             +median(prices).toFixed(2),
      coefficient_of_variation: cvVal !== null ? +cvVal.toFixed(4) : null,
      liquidity_weight:         +(count / totalSales).toFixed(6),
    };
  }).sort((a, b) => a.decade.localeCompare(b.decade));

  // ── 4. By series (sale_count >= 5) ───────────────────────────────────────

  const bySeries = {};
  for (const r of allRows) {
    if (!r.series_title) continue;
    if (!bySeries[r.series_title]) bySeries[r.series_title] = [];
    bySeries[r.series_title].push(r.price);
  }

  const seriesProfile = Object.entries(bySeries)
    .filter(([, prices]) => prices.length >= 5)
    .map(([series, prices]) => {
      const count  = prices.length;
      const cvVal  = cv(prices);
      const elScore = elasticityScore(cvVal, count);
      return {
        series_title:             series,
        sale_count:               count,
        median_price:             +median(prices).toFixed(2),
        price_std_dev:            stddev(prices) !== null ? +stddev(prices).toFixed(2) : null,
        coefficient_of_variation: cvVal   !== null ? +cvVal.toFixed(4)   : null,
        elasticity_score:         elScore !== null ? +elScore.toFixed(6) : null,
        liquidity_weight:         +(count / totalSales).toFixed(6),
      };
    })
    .sort((a, b) => (b.elasticity_score ?? 0) - (a.elasticity_score ?? 0));

  // ── 5. Structural discontinuity detection ────────────────────────────────

  // CGC grades only, ordered ascending
  const cgcByGrade = graderGradeProfile
    .filter(r => r.grading_company === "CGC" && r.grade_numeric !== null && r.median_price !== null)
    .sort((a, b) => a.grade_numeric - b.grade_numeric);

  const discontinuities = [];
  for (let i = 1; i < cgcByGrade.length; i++) {
    const prev = cgcByGrade[i - 1];
    const curr = cgcByGrade[i];
    if (!prev.median_price || !curr.median_price) continue;
    const ratio = curr.median_price / prev.median_price;
    const isCliff = ratio > 2.0;
    discontinuities.push({
      from_grade:    prev.grade_numeric,
      to_grade:      curr.grade_numeric,
      from_median:   prev.median_price,
      to_median:     curr.median_price,
      ratio:         +ratio.toFixed(4),
      is_cliff:      isCliff,
      cliff_confirmed: isCliff && prev.grade_numeric >= 9.0,
    });
  }

  const cliffs = discontinuities.filter(d => d.is_cliff);
  const ninetyTwo_to_ninetyFour = discontinuities.find(
    d => d.from_grade === 9.2 && d.to_grade === 9.4
  );

  // ── 6. Summary stats ─────────────────────────────────────────────────────

  const cgcGradesSorted = cgcByGrade.filter(r => r.elasticity_score !== null);
  const mostStable   = cgcGradesSorted.slice().sort((a, b) => (a.elasticity_score ?? 999) - (b.elasticity_score ?? 999))[0];
  const mostElastic  = cgcGradesSorted.slice().sort((a, b) => (b.elasticity_score ?? 0) - (a.elasticity_score ?? 0))[0];
  const top10Volatile = seriesProfile.slice(0, 10);

  const report = {
    generated_at:           new Date().toISOString(),
    source_table:           "platinum_auction_realized",
    total_rows_analyzed:    totalSales,
    read_only:              true,
    sovereign_tables_modified: [],

    by_grader_and_grade:    graderGradeProfile,
    by_grade_band:          gradeBandProfile,
    by_decade:              decadeProfile,
    by_series_min5_sales:   seriesProfile,

    structural_discontinuity: {
      description:          "Adjacent CGC grade pairs where median_price ratio > 2.0x",
      total_cliffs_detected: cliffs.length,
      cliff_92_to_94: ninetyTwo_to_ninetyFour ?? null,
      all_transitions: discontinuities,
    },

    summary: {
      most_stable_grade:   mostStable  ? { grade: mostStable.grade_numeric,  elasticity_score: mostStable.elasticity_score }  : null,
      most_elastic_grade:  mostElastic ? { grade: mostElastic.grade_numeric, elasticity_score: mostElastic.elasticity_score } : null,
      elasticity_cliff_confirmed: cliffs.some(d => d.from_grade >= 9.0 && d.to_grade <= 9.4),
      top10_most_volatile_series: top10Volatile.map(s => ({
        series:           s.series_title,
        sales:            s.sale_count,
        elasticity_score: s.elasticity_score,
        cv:               s.coefficient_of_variation,
        median_usd:       s.median_price,
      })),
    },
  };

  fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));

  // ── Console output ─────────────────────────────────────────────────────────

  console.log("\n=== PLATINUM ELASTICITY PROFILE v1 ===");
  console.log(`Rows analyzed: ${totalSales}  |  Report: ${REPORT_PATH}\n`);

  const pad = (s, n, right = false) => right ? String(s).padStart(n) : String(s).padEnd(n);

  console.log("GRADE BAND SUMMARY (sorted by count):");
  console.log(`${pad("Band",28)} ${pad("Count",6,true)} ${pad("Median",10,true)} ${pad("CV",8,true)} ${pad("Elasticity",12,true)}`);
  console.log("─".repeat(70));
  for (const b of gradeBandProfile) {
    const med = "$" + b.median_price.toLocaleString("en-US", {minimumFractionDigits:2});
    const cvS = b.coefficient_of_variation !== null ? b.coefficient_of_variation.toFixed(3) : "n/a";
    const elS = b.elasticity_score !== null ? b.elasticity_score.toFixed(4) : "n/a";
    console.log(`${pad(b.grade_band,28)} ${pad(b.sale_count,6,true)} ${pad(med,10,true)} ${pad(cvS,8,true)} ${pad(elS,12,true)}`);
  }

  console.log("\nSTRUCTURAL DISCONTINUITIES (CGC grade transitions > 2.0x jump):");
  if (cliffs.length === 0) {
    console.log("  None detected");
  } else {
    for (const c of cliffs) {
      const marker = c.cliff_confirmed ? " ← CLIFF CONFIRMED" : "";
      console.log(`  CGC ${c.from_grade} → ${c.to_grade}   ${c.from_median.toFixed(2)} → ${c.to_median.toFixed(2)}   ratio=${c.ratio}x${marker}`);
    }
  }

  if (ninetyTwo_to_ninetyFour) {
    const status = ninetyTwo_to_ninetyFour.is_cliff ? "CONFIRMED" : "not present";
    console.log(`\n  9.2 → 9.4 elasticity cliff: ${status} (ratio=${ninetyTwo_to_ninetyFour.ratio}x)`);
  }

  console.log("\nSUMMARY:");
  if (mostStable)  console.log(`  Most stable grade band:   CGC ${mostStable.grade_numeric}  (elasticity=${mostStable.elasticity_score?.toFixed(4)})`);
  if (mostElastic) console.log(`  Most elastic grade band:  CGC ${mostElastic.grade_numeric}  (elasticity=${mostElastic.elasticity_score?.toFixed(4)})`);

  console.log("\nTOP 10 MOST VOLATILE SERIES (≥5 sales, by elasticity score):");
  console.log(`${pad("Series",45)} ${pad("Sales",6,true)} ${pad("Median",10,true)} ${pad("CV",8,true)} ${pad("Elasticity",12,true)}`);
  console.log("─".repeat(85));
  for (const s of top10Volatile) {
    const name = (s.series_title || "?").substring(0, 44);
    const med  = "$" + s.median_price.toLocaleString("en-US", {minimumFractionDigits:2});
    const cvS  = s.coefficient_of_variation !== null ? s.coefficient_of_variation.toFixed(3) : "n/a";
    const elS  = s.elasticity_score !== null ? s.elasticity_score.toFixed(4) : "n/a";
    console.log(`${pad(name,45)} ${pad(s.sale_count,6,true)} ${pad(med,10,true)} ${pad(cvS,8,true)} ${pad(elS,12,true)}`);
  }

  client.release();
  await POOL.end();
}

main().catch(err => { console.error("FATAL:", err.message); process.exit(1); });
