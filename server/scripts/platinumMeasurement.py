"""
PLATINUM DATASET MEASUREMENT
Generates three diagnostic reports from platinum_pricing_staging.
Read-only. No writes to canonical tables.

Platinum v1 primary aggregator: PriceCharting API
  - eBay direct scraping: BLOCKED from datacenter IP
  - Heritage HTML: accessible but noisy without comic category scoping
  - CGC census: JS-rendered — requires separate browser runner
  - PriceCharting API: confirmed working, returning real pre-1938 data

Outputs:
  reports/platinum_coverage_matrix.json
  reports/platinum_grade_depth.json
  reports/platinum_ladder_viability.json
"""

import os
import re
import sys
import json
import statistics
from datetime import datetime, timezone
from pathlib import Path

import psycopg2
import psycopg2.extras

REPORTS_DIR = Path(__file__).resolve().parents[2] / "reports"
REPORTS_DIR.mkdir(exist_ok=True)

NOW = datetime.now(timezone.utc).isoformat()


def get_conn():
    return psycopg2.connect(
        os.environ["SUPABASE_POOLER_URL"],
        cursor_factory=psycopg2.extras.RealDictCursor,
    )


def slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower().strip()).strip("-")


# ── 1. Coverage Matrix ────────────────────────────────────────────────────────

def build_coverage_matrix(conn) -> tuple[list[dict], dict]:
    cur = conn.cursor()

    # Total issues in pf_issues per series name (group across all work variants)
    cur.execute("""
        SELECT
            w.name,
            COUNT(DISTINCT i.id)        AS total_pf_issues,
            ARRAY_AGG(DISTINCT i.issue_number ORDER BY i.issue_number) AS pf_issue_numbers
        FROM pf_works w
        LEFT JOIN pf_issues i ON i.work_id = w.id
        WHERE w.origin_era = 'platinum'
        GROUP BY w.name
        ORDER BY w.name
    """)
    works = cur.fetchall()

    # Staging rows per series: distinct issue_numbers, and how many match pf_issues
    cur.execute("""
        SELECT
            normalized_series_key,
            COUNT(*)                                    AS staged_rows,
            COUNT(DISTINCT issue_number)
                FILTER (WHERE issue_number IS NOT NULL) AS staged_distinct_issues,
            COUNT(DISTINCT grade)
                FILTER (WHERE grade IS NOT NULL)        AS distinct_grades,
            ARRAY_AGG(DISTINCT issue_number ORDER BY issue_number)
                FILTER (WHERE issue_number IS NOT NULL) AS staged_issue_numbers
        FROM platinum_pricing_staging
        WHERE validation_status NOT IN ('rejected', 'duplicate')
        GROUP BY normalized_series_key
    """)
    staging_map = {r["normalized_series_key"]: r for r in cur.fetchall()}
    cur.close()

    matrix = []
    for w in works:
        key = slugify(w["name"])
        staged = staging_map.get(key, {})

        pf_issue_set = set(w["pf_issue_numbers"] or [])
        staged_issue_set = set(staged.get("staged_issue_numbers") or [])

        pf_total = w["total_pf_issues"] or 0
        staged_total = staged.get("staged_rows", 0)
        staged_distinct = staged.get("staged_distinct_issues", 0)
        staged_grades = staged.get("distinct_grades", 0)

        # Intersection: issues in pf_issues that also have staging data
        covered_in_pf = len(pf_issue_set & staged_issue_set)
        # Extra: issues PriceCharting found that aren't yet in pf_issues
        pc_only = len(staged_issue_set - pf_issue_set)

        pf_coverage_pct = (
            round(100.0 * covered_in_pf / pf_total, 1) if pf_total > 0 else None
        )

        matrix.append({
            "series_name": w["name"],
            "series_key": key,
            "total_pf_issues": pf_total,
            "pf_issues_with_staged_sale": covered_in_pf,
            "pf_coverage_pct": pf_coverage_pct,
            "total_staged_rows": staged_total,
            "staged_distinct_issues": staged_distinct,
            "pc_discovered_not_in_pf": pc_only,
            "issues_with_2plus_grades": staged_grades,
            "note": (
                "PriceCharting found issues not yet cataloged in pf_issues"
                if pc_only > 0 else None
            ),
        })

    matrix.sort(key=lambda r: -(r["pf_coverage_pct"] or 0))

    summary = {
        "total_series": len(matrix),
        "total_pf_issues": sum(r["total_pf_issues"] for r in matrix),
        "pf_issues_with_staged_sale": sum(r["pf_issues_with_staged_sale"] for r in matrix),
        "series_with_any_coverage": sum(1 for r in matrix if r["pf_issues_with_staged_sale"] > 0),
        "series_with_zero_coverage": sum(1 for r in matrix if r["pf_issues_with_staged_sale"] == 0),
        "total_staged_rows_all_series": sum(r["total_staged_rows"] for r in matrix),
        "total_pc_discovered_not_in_pf": sum(r["pc_discovered_not_in_pf"] for r in matrix),
        "issues_with_2plus_grades_total": sum(r["issues_with_2plus_grades"] for r in matrix),
    }

    return matrix, summary


# ── 2. Grade Depth Report ────────────────────────────────────────────────────

def build_grade_depth(conn) -> dict:
    cur = conn.cursor()

    cur.execute("""
        SELECT grade, sale_price_cents
        FROM platinum_pricing_staging
        WHERE validation_status NOT IN ('rejected', 'duplicate')
        ORDER BY grade NULLS LAST, sale_price_cents
    """)
    rows = cur.fetchall()

    cur.execute("""
        SELECT COUNT(DISTINCT grade) AS distinct_numeric_grades
        FROM platinum_pricing_staging
        WHERE validation_status NOT IN ('rejected', 'duplicate')
          AND grade IS NOT NULL
    """)
    numeric_grade_count = cur.fetchone()["distinct_numeric_grades"]
    cur.close()

    by_grade = {}
    for r in rows:
        g = r["grade"] or "ungraded/aggregated"
        by_grade.setdefault(g, [])
        if r["sale_price_cents"]:
            by_grade[g].append(r["sale_price_cents"])

    grade_stats = []
    for grade, prices in sorted(by_grade.items()):
        grade_stats.append({
            "grade": grade,
            "count": len(prices),
            "median_price_cents": int(statistics.median(prices)) if prices else None,
            "max_price_cents": max(prices) if prices else None,
            "min_price_cents": min(prices) if prices else None,
            "median_price_usd": round(statistics.median(prices) / 100, 2) if prices else None,
            "max_price_usd": round(max(prices) / 100, 2) if prices else None,
            "min_price_usd": round(min(prices) / 100, 2) if prices else None,
        })

    all_prices = [r["sale_price_cents"] for r in rows if r["sale_price_cents"]]

    return {
        "generated_at": NOW,
        "distinct_numeric_grades": numeric_grade_count,
        "total_rows_analyzed": len(rows),
        "overall_median_price_cents": int(statistics.median(all_prices)) if all_prices else None,
        "overall_max_price_cents": max(all_prices) if all_prices else None,
        "overall_min_price_cents": min(all_prices) if all_prices else None,
        "overall_median_price_usd": round(statistics.median(all_prices) / 100, 2) if all_prices else None,
        "overall_max_price_usd": round(max(all_prices) / 100, 2) if all_prices else None,
        "overall_min_price_usd": round(min(all_prices) / 100, 2) if all_prices else None,
        "data_source_note": (
            "All current staging rows sourced from PriceCharting API. "
            "PriceCharting provides aggregated market prices (loose/cib/new) — "
            "not individual CGC-graded sale records. "
            "grade field is NULL for all rows. "
            "To build a grade ladder, additional sources with per-grade sale records "
            "are required: Heritage Auctions lot data, GoCollect API, "
            "or eBay via residential proxy."
        ),
        "by_grade": grade_stats,
    }


# ── 3. Ladder Viability ───────────────────────────────────────────────────────

def build_ladder_viability(conn) -> dict:
    cur = conn.cursor()

    cur.execute("""
        SELECT
            normalized_series_key,
            issue_number,
            COUNT(DISTINCT grade)   AS distinct_grades,
            COUNT(*)                AS total_sales,
            MIN(sale_price_cents)   AS min_price_cents,
            MAX(sale_price_cents)   AS max_price_cents,
            MIN(publication_year)   AS pub_year
        FROM platinum_pricing_staging
        WHERE validation_status NOT IN ('rejected', 'duplicate')
          AND issue_number IS NOT NULL
        GROUP BY normalized_series_key, issue_number
        ORDER BY normalized_series_key, issue_number
    """)
    issue_rows = cur.fetchall()
    cur.close()

    viable, non_viable = [], []
    for r in issue_rows:
        distinct_grades = r["distinct_grades"] or 0
        total_sales = r["total_sales"] or 0
        has_price = bool(r["min_price_cents"])
        # Viable = at least 1 grade observation OR any raw price signal present
        is_viable = (distinct_grades >= 1) or has_price

        entry = {
            "series_key": r["normalized_series_key"],
            "issue_number": r["issue_number"],
            "pub_year": r["pub_year"],
            "distinct_grades": distinct_grades,
            "total_sales": total_sales,
            "min_price_usd": round(r["min_price_cents"] / 100, 2) if r["min_price_cents"] else None,
            "max_price_usd": round(r["max_price_cents"] / 100, 2) if r["max_price_cents"] else None,
            "viable": is_viable,
            "viability_reason": (
                ">=1 distinct grade" if distinct_grades >= 1
                else "raw price signal present" if has_price
                else "no price or grade data"
            ),
        }
        (viable if is_viable else non_viable).append(entry)

    total = len(viable) + len(non_viable)
    rate = round(100.0 * len(viable) / total, 1) if total > 0 else 0.0

    # Separate out grade-carrying vs price-only viable issues
    grade_carrying = [v for v in viable if v["distinct_grades"] >= 1]
    price_only = [v for v in viable if v["distinct_grades"] == 0]

    if len(viable) == 0:
        verdict = "NO_SIGNAL"
        recommendation = (
            "No issues have any price or grade data. "
            "Check staging table population before running further analysis."
        )
    elif len(grade_carrying) == 0:
        verdict = "PRICE_SIGNAL_ONLY"
        recommendation = (
            f"All {len(viable)} viable issues carry raw price signals only — "
            "no per-grade observations yet. "
            "PriceCharting provides one aggregated price per issue. "
            "Recommended next steps: "
            "(A) census + sale hybrid — CGC population counts as scarcity proxy "
            "combined with PriceCharting price as baseline; "
            "(B) auction-only signal — single-price-per-issue model with scarcity modifier; "
            "(C) add Heritage/GoCollect adapter to acquire per-grade sale records."
        )
    elif len(grade_carrying) < 5:
        verdict = "SPARSE_GRADE_LADDER"
        recommendation = (
            f"{len(grade_carrying)} issue(s) carry grade observations, "
            f"{len(price_only)} carry raw price only. "
            "Too few graded issues for a full grade ladder. "
            "Apply single-price model with scarcity modifier for all issues; "
            "reserve full ladder construction for when Heritage/GoCollect data is ingested."
        )
    else:
        verdict = "LADDER_VIABLE"
        recommendation = (
            f"{len(grade_carrying)} issues carry grade observations — ladder construction viable. "
            f"{len(price_only)} additional issues carry raw price signals only. "
            "Proceed to grade ladder construction for grade-carrying issues."
        )

    return {
        "generated_at": NOW,
        "viability_criteria": "distinct_grades >= 1 OR sale_price_cents IS NOT NULL",
        "total_issues_with_staged_data": total,
        "viable_issues": len(viable),
        "non_viable_issues": len(non_viable),
        "viability_rate_pct": rate,
        "verdict": verdict,
        "recommendation": recommendation,
        "grade_carrying_issues": len(grade_carrying),
        "price_signal_only_issues": len(price_only),
        "ladder_issues": viable,
        "non_ladder_issues": non_viable,
    }


# ── Main ──────────────────────────────────────────────────────────────────────

ACCESS_NOTES = {
    "pricecharting.com": "Full API access confirmed — primary harvest source, real pre-1938 data returning",
    "ebay.com": "BLOCKED from datacenter IP — scraping requires residential proxy or OAuth production credentials",
    "heritage.com": "HTML accessible but noisy — search results include non-comic lots without category scoping",
    "cgccomics.com": "JS-rendered — requires separate browser runner (Playwright/Selenium) to extract census data",
}


def main():
    print("=== PLATINUM DATASET MEASUREMENT ===")
    print("Read-only. No writes to canonical tables.\n")

    conn = get_conn()

    # 1. Coverage Matrix
    print("1/3 Building coverage matrix...", end=" ", flush=True)
    matrix, summary = build_coverage_matrix(conn)
    coverage_report = {
        "generated_at": NOW,
        "aggregator_lock": "PriceCharting API (v1 primary source)",
        "access_notes": ACCESS_NOTES,
        "summary": summary,
        "series": matrix,
    }
    p1 = REPORTS_DIR / "platinum_coverage_matrix.json"
    p1.write_text(json.dumps(coverage_report, indent=2))
    print(f"written → {p1.name}")

    # 2. Grade Depth
    print("2/3 Building grade depth report...", end=" ", flush=True)
    grade_depth = build_grade_depth(conn)
    p2 = REPORTS_DIR / "platinum_grade_depth.json"
    p2.write_text(json.dumps(grade_depth, indent=2))
    print(f"written → {p2.name}")

    # 3. Ladder Viability
    print("3/3 Building ladder viability flags...", end=" ", flush=True)
    viability = build_ladder_viability(conn)
    p3 = REPORTS_DIR / "platinum_ladder_viability.json"
    p3.write_text(json.dumps(viability, indent=2))
    print(f"written → {p3.name}")

    conn.close()

    # ── Console output ─────────────────────────────────────────────────────────

    print("\n" + "=" * 70)
    print("COVERAGE MATRIX")
    print("=" * 70)
    print(f"  {'Series':<37} {'pf_iss':>7} {'Staged':>7} {'Covered':>8} {'PC-only':>8}")
    print("  " + "-" * 70)
    for r in sorted(matrix, key=lambda x: x["series_name"]):
        cov = f"{r['pf_coverage_pct']:.0f}%" if r["pf_coverage_pct"] is not None else " n/a"
        print(
            f"  {r['series_name']:<37} "
            f"{r['total_pf_issues']:>7} "
            f"{r['staged_distinct_issues']:>7} "
            f"{cov:>8} "
            f"{r['pc_discovered_not_in_pf']:>8}"
        )
    print()
    s = summary
    print(f"  pf_issues in DB:              {s['total_pf_issues']}")
    print(f"  pf_issues with staged sale:   {s['pf_issues_with_staged_sale']}")
    print(f"  Series with any coverage:     {s['series_with_any_coverage']}/{s['total_series']}")
    print(f"  PC issues not in pf_issues:   {s['total_pc_discovered_not_in_pf']}  (PriceCharting found more than we cataloged)")
    print(f"  Issues with ≥2 grades:        {s['issues_with_2plus_grades_total']}")

    print("\n" + "=" * 70)
    print("GRADE DEPTH")
    print("=" * 70)
    print(f"  Distinct numeric grades:      {grade_depth['distinct_numeric_grades']}")
    print(f"  Total rows analyzed:          {grade_depth['total_rows_analyzed']}")
    print(f"  Overall median price:         ${grade_depth['overall_median_price_usd']}")
    print(f"  Overall max price:            ${grade_depth['overall_max_price_usd']}")
    print(f"  Overall min price:            ${grade_depth['overall_min_price_usd']}")
    print()
    for g in grade_depth["by_grade"]:
        print(
            f"  {g['grade']:<28}  count={g['count']:>4}  "
            f"median=${g['median_price_usd']:>10.2f}  "
            f"max=${g['max_price_usd']:>10.2f}"
        )
    print(f"\n  ⚠  {grade_depth['data_source_note'][:110]}...")

    print("\n" + "=" * 70)
    print("LADDER VIABILITY")
    print("=" * 70)
    print(f"  Criteria:                     {viability['viability_criteria']}")
    print(f"  Verdict:                      {viability['verdict']}")
    print(f"  Viable issues:                {viability['viable_issues']} / {viability['total_issues_with_staged_data']} ({viability['viability_rate_pct']}%)")
    print(f"  ├─ with ≥1 grade:             {viability['grade_carrying_issues']}")
    print(f"  └─ raw price signal only:     {viability['price_signal_only_issues']}")
    print(f"\n  Recommendation:")
    for line in viability["recommendation"].split(". "):
        if line.strip():
            print(f"    {line.strip()}.")

    print("\nAll three reports written.")


if __name__ == "__main__":
    main()
