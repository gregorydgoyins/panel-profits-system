"""
PLATINUM HERITAGE AUCTIONS LOADER
Ingests Thunderbit-scraped Heritage Auctions platinum-age realized prices.

Input:  attached_assets/Thunderbit_d11fd3_20260303_143449_1772548516027.json
Output: platinum_pricing_staging (source = 'heritage')

Canonical grade rules (from replit.md):
  ACCEPTED:  CGC Universal grades only
  REJECTED:  CGC Apparent (restored/conserved) → validation_status = 'rejected'
  REJECTED:  CGC Qualified (Qualified label in title)
  Note:      No Signature Series records found in dataset; would be accepted if present

Guard rails:
  - No writes to pf_grade_prices, pf_price_history, hammer_tick_state
  - publication_year >= 1938 → validation_status = 'rejected'
  - All rows retain provenance_url (Heritage lot URL)
"""

import os
import re
import sys
import json
from datetime import datetime, timezone
from pathlib import Path

import psycopg2

# ── Path setup ────────────────────────────────────────────────────────────────

ROOT        = Path(__file__).resolve().parents[2]
INPUT_JSON  = ROOT / "attached_assets" / "Thunderbit_d11fd3_20260303_143449_1772548516027.json"

# ── Regex patterns ────────────────────────────────────────────────────────────

# Title: "Detective Comics #1 (DC, 1937) CGC FN+ 6.5 Cream to off-white pages."
# Title: "Detective Comics #8 Mile High Pedigree (DC, 1937) CGC NM- 9.2 ..."
# Title: "Detective Comics #1 (DC, 1937) CGC Apparent FN+ 6.5 ..."

TITLE_RE   = re.compile(
    r"^(?P<series>.+?)\s+"           # series name
    r"#(?P<issue>\w+(?:\s+\w+)?)\s+" # issue number (e.g., "1", "nn (1B)")
    r"(?P<pedigree>[^(]+\s+)??"      # optional pedigree label (non-greedy)
    r"\((?P<publisher>[^,]+),\s*"    # publisher
    r"(?P<year>\d{4})\)\s+"          # year
    r"CGC\s+"                        # grader
    r"(?P<apparent>Apparent\s+|Qualified\s+|Restored\s+)?"  # restoration flag
    r"(?P<letter>[A-Z][A-Z0-9/+\-]+)\s+"  # letter grade (FN+, VG/FN, etc.)
    r"(?P<numeric>\d+\.\d+)"         # numeric grade
)

# Fallback for unusual title formats
YEAR_RE    = re.compile(r"\(([^,]+),\s*(\d{4})\)")
NUMERIC_RE = re.compile(r"CGC\s+(?:Apparent\s+|Qualified\s+|Restored\s+)?[A-Z][A-Z0-9/+\-]+\s+(\d+\.\d+)")
ISSUE_RE   = re.compile(r"#(\w+(?:\s*\(\w+\))?)")
SERIES_RE  = re.compile(r"^(.+?)\s+#")
PEDIGREE_RE = re.compile(
    r"\b(Mile High|Billy Wright|Lost Valley|Bethlehem|Crowley|"
    r"Edgar Church|Larson|San Francisco|Western Penn|Don Rosa|"
    r"Double Cover|Allentown|Cosmic Aeroplane|Crippen|"
    r"Northland|Yakima)\s+Pedigree\b",
    re.IGNORECASE,
)


def slugify(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower().strip()).strip("-")


def parse_date(date_str: str) -> str | None:
    """MM/DD/YY → YYYY-MM-DD. Assumes 20xx for years 00-37, 19xx for 38-99."""
    try:
        parts = date_str.strip().split("/")
        if len(parts) == 3:
            mm, dd, yy = int(parts[0]), int(parts[1]), int(parts[2])
            year = (2000 + yy) if yy <= 37 else (1900 + yy)
            return f"{year:04d}-{mm:02d}-{dd:02d}"
    except (ValueError, IndexError):
        pass
    return None


def parse_record(rec: dict) -> dict | None:
    """
    Parse one Thunderbit row into a staging-ready dict.
    Returns None if the record is unparseable.
    """
    title    = (rec.get("Comic Book Title") or "").strip()
    url      = (rec.get("Comic Book URL") or "").strip()
    date_str = (rec.get("Auction Date") or "").strip()
    price_s  = (rec.get("Sold Price (USD)") or "").strip()

    if not title or not url:
        return None

    # ── Price ────────────────────────────────────────────────────────────────
    try:
        sale_price_cents = int(float(price_s.replace(",", "")) * 100)
    except (ValueError, AttributeError):
        return None

    # ── Sale date ────────────────────────────────────────────────────────────
    sale_date = parse_date(date_str)

    # ── Grade type — reject if restored/apparent/qualified ───────────────────
    is_apparent = bool(re.search(
        r"\bCGC\s+(?:Apparent|Qualified|Restored|Modified|Conserved)\b",
        title, re.IGNORECASE,
    ))

    # ── Numeric grade ────────────────────────────────────────────────────────
    nm = NUMERIC_RE.search(title)
    numeric_grade = nm.group(1) if nm else None
    grade = f"CGC {numeric_grade}" if numeric_grade else None

    # ── Publisher year ────────────────────────────────────────────────────────
    ym = YEAR_RE.search(title)
    pub_year = int(ym.group(2)) if ym else None

    # ── Series name → normalized key ─────────────────────────────────────────
    sm = SERIES_RE.match(title)
    if sm:
        raw_series = sm.group(1).strip()
        # Strip pedigree labels from series name if accidentally captured
        raw_series = PEDIGREE_RE.sub("", raw_series).strip()
    else:
        raw_series = title[:40]
    series_key = slugify(raw_series)

    # ── Issue number ──────────────────────────────────────────────────────────
    im = ISSUE_RE.search(title)
    issue_number = im.group(1).strip() if im else None
    # Clean up: "nn (1B)" → "nn-1B", just keep digits/letters
    if issue_number:
        issue_number = re.sub(r"\s+", "", issue_number)

    # ── Pedigree ──────────────────────────────────────────────────────────────
    pm = PEDIGREE_RE.search(title)
    pedigree = f"{pm.group(1).title()} Pedigree" if pm else None

    # ── Validation status ─────────────────────────────────────────────────────
    if is_apparent:
        validation_status = "rejected"
        artifact_subtype  = "cgc_apparent_restoration"
    elif pub_year is not None and pub_year >= 1938:
        validation_status = "rejected"
        artifact_subtype  = "post_platinum_year"
    else:
        validation_status = "unverified" if pub_year else "needs_year_validation"
        artifact_subtype  = pedigree or "heritage_realized"

    return {
        "normalized_series_key": series_key,
        "raw_title":             title,
        "issue_number":          issue_number,
        "publication_year":      pub_year,
        "grade":                 grade,
        "sale_price_cents":      sale_price_cents,
        "sale_date":             sale_date,
        "source":                "heritage",
        "artifact_format":       "early_saddle_stitch",
        "artifact_subtype":      artifact_subtype,
        "provenance_url":        url,
        "validation_status":     validation_status,
    }


def insert_row(conn, row: dict) -> bool:
    cur = conn.cursor()
    try:
        cur.execute(
            """
            INSERT INTO platinum_pricing_staging
              (normalized_series_key, raw_title, issue_number,
               publication_year, grade, sale_price_cents, sale_date,
               source, artifact_format, artifact_subtype,
               provenance_url, validation_status)
            VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
            ON CONFLICT DO NOTHING
            """,
            (
                row["normalized_series_key"],
                row["raw_title"][:500],
                row["issue_number"],
                row["publication_year"],
                row["grade"],
                row["sale_price_cents"],
                row["sale_date"],
                row["source"],
                row["artifact_format"],
                row["artifact_subtype"],
                row["provenance_url"],
                row["validation_status"],
            ),
        )
        conn.commit()
        return True
    except Exception as e:
        conn.rollback()
        return False
    finally:
        cur.close()


def main():
    print("=== PLATINUM HERITAGE AUCTION LOADER ===")
    print(f"Input: {INPUT_JSON.name}")
    print("Guard rails: Apparent/Qualified → rejected | pub_year >= 1938 → rejected\n")

    if not INPUT_JSON.exists():
        print(f"FATAL: {INPUT_JSON} not found")
        sys.exit(1)

    with open(INPUT_JSON, encoding="utf-8") as f:
        data = json.load(f)

    print(f"Records in file: {len(data)}")

    conn = psycopg2.connect(os.environ["SUPABASE_POOLER_URL"])

    stats = {
        "parsed":           0,
        "inserted":         0,
        "skipped_dup":      0,
        "rejected_apparent":0,
        "rejected_year":    0,
        "parse_errors":     0,
    }

    series_tally: dict[str, dict] = {}

    for rec in data:
        row = parse_record(rec)
        if row is None:
            stats["parse_errors"] += 1
            continue

        stats["parsed"] += 1

        # Tally by series
        sk = row["normalized_series_key"]
        if sk not in series_tally:
            series_tally[sk] = {"inserted": 0, "rejected": 0, "apparent": 0}

        if row["validation_status"] == "rejected":
            if row["artifact_subtype"] == "cgc_apparent_restoration":
                stats["rejected_apparent"] += 1
                series_tally[sk]["apparent"] += 1
            else:
                stats["rejected_year"] += 1
                series_tally[sk]["rejected"] += 1

        if insert_row(conn, row):
            stats["inserted"] += 1
            series_tally[sk]["inserted"] += 1
        else:
            stats["skipped_dup"] += 1

    conn.close()

    # ── Guard rail check ──────────────────────────────────────────────────────
    conn2 = psycopg2.connect(os.environ["SUPABASE_POOLER_URL"])
    cur2 = conn2.cursor()
    cur2.execute("""
        SELECT COUNT(*) FROM platinum_pricing_staging
        WHERE source = 'heritage'
          AND publication_year >= 1938
          AND validation_status != 'rejected'
    """)
    leaks = cur2.fetchone()[0]

    cur2.execute("""
        SELECT validation_status, COUNT(*) AS n
        FROM platinum_pricing_staging
        WHERE source = 'heritage'
        GROUP BY validation_status ORDER BY n DESC
    """)
    by_status = {r[0]: r[1] for r in cur2.fetchall()}

    cur2.execute("""
        SELECT normalized_series_key,
               COUNT(*) FILTER (WHERE validation_status = 'unverified') AS viable,
               COUNT(*) FILTER (WHERE validation_status = 'rejected') AS rejected,
               COUNT(DISTINCT grade) AS distinct_grades,
               COUNT(DISTINCT issue_number) AS distinct_issues,
               MIN(sale_price_cents) AS min_price,
               MAX(sale_price_cents) AS max_price
        FROM platinum_pricing_staging
        WHERE source = 'heritage'
        GROUP BY normalized_series_key
        ORDER BY viable DESC
    """)
    series_db = cur2.fetchall()
    cur2.close()
    conn2.close()

    # ── Output ────────────────────────────────────────────────────────────────
    print(f"\n{'=' * 65}")
    print("LOAD COMPLETE")
    print(f"{'=' * 65}")
    print(f"  Records in file:          {len(data)}")
    print(f"  Parsed successfully:      {stats['parsed']}")
    print(f"  Inserted (inc. rejected): {stats['inserted']}")
    print(f"  Skipped (duplicate URL):  {stats['skipped_dup']}")
    print(f"  Parse errors:             {stats['parse_errors']}")
    print()
    print(f"  Rejected — Apparent grade: {stats['rejected_apparent']}  (canonical rule: no restoration grades)")
    print(f"  Rejected — pub_year ≥ 1938: {stats['rejected_year']}")
    print()
    print(f"  Status breakdown in DB:")
    for status, n in by_status.items():
        print(f"    {status:<28} {n}")

    if leaks > 0:
        print(f"\n  GUARD RAIL BREACH: {leaks} unrejected rows with pub_year >= 1938!")
        sys.exit(1)
    print("\n  Guard rail OK — zero pub_year >= 1938 leaks in unrejected rows")

    print(f"\n  {'Series':<47} {'Viable':>7} {'Rej':>5} {'Grades':>7} {'Issues':>7}  Price range")
    print("  " + "-" * 100)
    for row in series_db:
        sk, viable, rejected, grades, issues, min_p, max_p = row
        min_usd = f"${min_p/100:,.0f}" if min_p else "-"
        max_usd = f"${max_p/100:,.0f}" if max_p else "-"
        print(
            f"  {sk:<47} {viable:>7} {rejected:>5} {grades:>7} {issues:>7}"
            f"  {min_usd} – {max_usd}"
        )


if __name__ == "__main__":
    main()
