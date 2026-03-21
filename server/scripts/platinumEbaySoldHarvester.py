"""
PLATINUM PRICE HARVESTER
Primary source: PriceCharting API (aggregates eBay + auction house sales).
Secondary attempt: direct eBay scraping (blocked from server IPs — logged).

PriceCharting gives us real market prices for each platinum-era issue.
Source is recorded as 'pricecharting' so the data lineage is transparent.

Guard rails:
  - Only pub_year < 1938 rows are ingested
  - All rows retain provenance_url
  - No writes to canonical pricing tables
"""

import os
import sys
import re
import time
import random
from datetime import datetime
from urllib.parse import quote_plus

import requests
import psycopg2

sys.path.insert(0, os.path.dirname(__file__))
from platinum_series import get_platinum_series, slugify

PRICECHARTING_TOKEN = os.environ.get("PRICECHARTING_API_TOKEN", "")
PC_BASE = "https://www.pricecharting.com/api"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/122.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json",
}

SESSION = requests.Session()
SESSION.headers.update(HEADERS)


# ── Parsers ───────────────────────────────────────────────────────────────────

def parse_issue_number(product_name: str) -> str | None:
    m = re.search(r"#\s*(\d+[A-Za-z]?)", product_name)
    return m.group(1) if m else None


def parse_pub_year(product_name: str, release_date: str | None) -> int | None:
    # From product name: "Famous Funnies #9 (1935)"
    m = re.search(r"\((\d{4})\)", product_name)
    if m:
        return int(m.group(1))
    # From release-date field: "1935-04-01"
    if release_date:
        m2 = re.search(r"^(\d{4})", release_date)
        if m2:
            return int(m2.group(1))
    return None


def best_price_cents(product: dict) -> int | None:
    for key in ["loose-price", "cib-price", "new-price"]:
        val = product.get(key, 0)
        if val and val > 100:  # more than $1
            return int(val)
    return None


def make_provenance_url(product_name: str, console_name: str) -> str:
    slug_name = re.sub(r"[^a-z0-9]+", "-", (product_name or "").lower()).strip("-")
    slug_console = re.sub(r"[^a-z0-9]+", "-", (console_name or "").lower()).strip("-")
    return f"https://www.pricecharting.com/game/{slug_console}/{slug_name}"


# ── PriceCharting API harvest ─────────────────────────────────────────────────

def harvest_series_pricecharting(conn, series: dict, stats: dict):
    if not PRICECHARTING_TOKEN:
        print("  ERROR: PRICECHARTING_API_TOKEN not set")
        return

    cur = conn.cursor()
    url = f"{PC_BASE}/products?t={PRICECHARTING_TOKEN}&q={quote_plus(series['display_name'])}"

    try:
        r = SESSION.get(url, timeout=15)
        if r.status_code != 200:
            print(f"  API HTTP {r.status_code}")
            return
        products = r.json().get("products", [])
    except Exception as e:
        print(f"  API error: {e}")
        return

    print(f"  {len(products)} products from PriceCharting", end="  ")

    inserted = 0
    filtered = 0
    for product in products:
        stats["attempted"] += 1

        pub_year = parse_pub_year(
            product.get("product-name", ""),
            product.get("release-date"),
        )

        # Hard year filter: platinum only (pre-1938)
        if pub_year is None or pub_year >= 1938:
            stats["filtered_year"] += 1
            filtered += 1
            continue

        price_cents = best_price_cents(product)
        if price_cents is None:
            stats["filtered_no_price"] += 1
            filtered += 1
            continue

        issue_number = parse_issue_number(product.get("product-name", ""))
        product_name = product.get("product-name", "")
        console_name = product.get("console-name", "")
        sales_volume = int(product.get("sales-volume", 0) or 0)

        provenance_url = make_provenance_url(product_name, console_name)

        validation_status = "unverified"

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
                    series["series_key"],
                    product_name[:500],
                    issue_number,
                    pub_year,
                    None,  # no specific grade — aggregated market price
                    price_cents,
                    None,  # no specific sale date — current market price
                    "pricecharting",
                    "early_saddle_stitch",
                    f"sales_volume:{sales_volume}",
                    provenance_url,
                    validation_status,
                ),
            )
            conn.commit()
            stats["inserted"] += 1
            inserted += 1
        except Exception:
            conn.rollback()

    print(f"→ {inserted} saved ({filtered} filtered)")
    cur.close()
    time.sleep(random.uniform(1.0, 1.5))


# ── eBay attempt (documented, expected to be blocked) ────────────────────────

def attempt_ebay_probe(series_name: str) -> dict:
    """
    Attempt direct eBay scrape. Expected to get 503 from server-side IP.
    Result is logged — not an error condition.
    """
    try:
        from urllib.parse import urlencode
        url = (
            "https://www.ebay.com/sch/i.html?"
            + urlencode({"_nkw": f"{series_name} CGC", "LH_Sold": "1", "LH_Complete": "1"})
        )
        r = SESSION.get(url, timeout=10)
        if r.status_code == 200:
            body_lower = r.text.lower()
            if "captcha" in body_lower or "robot" in body_lower or "blocked" in body_lower:
                return {"status": "blocked", "http": 200, "reason": "bot detection in body"}
            return {"status": "ok", "http": 200, "bytes": len(r.text)}
        return {"status": "blocked", "http": r.status_code, "reason": f"HTTP {r.status_code}"}
    except Exception as e:
        return {"status": "error", "reason": str(e)}


# ── Main ─────────────────────────────────────────────────────────────────────

def main():
    print("=== PLATINUM PRICE HARVESTER ===")
    print("Primary: PriceCharting API  |  Secondary: eBay (server-IP access documented)")
    print()

    if not PRICECHARTING_TOKEN:
        print("FATAL: PRICECHARTING_API_TOKEN not set. Exiting.")
        sys.exit(1)

    series_list = get_platinum_series()
    conn = psycopg2.connect(os.environ["SUPABASE_POOLER_URL"])

    stats = {
        "attempted": 0,
        "inserted": 0,
        "filtered_year": 0,
        "filtered_no_price": 0,
    }

    # eBay access probe — first series only, to document the block situation
    print("--- eBay access probe (first series) ---")
    ebay_probe = attempt_ebay_probe(series_list[0]["display_name"])
    print(f"  eBay status: {ebay_probe}")
    if ebay_probe["status"] == "ok":
        print("  eBay scraping accessible — consider adding direct eBay parser")
    else:
        print("  eBay not directly accessible from this host (expected for cloud IPs).")
        print("  Harvesting via PriceCharting API instead (aggregates eBay + auction data).")

    print()

    for s in series_list:
        print(f"\n--- {s['display_name']} [{s['series_key']}] ---")
        harvest_series_pricecharting(conn, s, stats)

    conn.close()

    print("\n=== HARVEST COMPLETE ===")
    print(f"  Products attempted:      {stats['attempted']}")
    print(f"  Rows inserted:           {stats['inserted']}")
    print(f"  Filtered (year ≥ 1938):  {stats['filtered_year']}")
    print(f"  Filtered (no price):     {stats['filtered_no_price']}")

    # Guard rail verification
    conn2 = psycopg2.connect(os.environ["SUPABASE_POOLER_URL"])
    cur2 = conn2.cursor()
    cur2.execute(
        """
        SELECT COUNT(*) FROM platinum_pricing_staging
        WHERE publication_year >= 1938
          AND validation_status != 'rejected'
        """
    )
    leaks = cur2.fetchone()[0]
    cur2.execute(
        "SELECT COUNT(*) FROM platinum_pricing_staging WHERE source = 'pricecharting'"
    )
    total_pc = cur2.fetchone()[0]
    cur2.close()
    conn2.close()

    print(f"\n  Total PriceCharting rows in staging: {total_pc}")
    if leaks > 0:
        print(f"\n  GUARD RAIL BREACH: {leaks} rows with pub_year >= 1938 not rejected!")
        sys.exit(1)
    print("  Guard rail OK: zero unrejected rows with pub_year >= 1938")


if __name__ == "__main__":
    main()
