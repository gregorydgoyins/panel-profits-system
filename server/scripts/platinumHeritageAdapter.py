"""
PLATINUM HERITAGE ADAPTER
Scrapes Heritage Auctions sold comic lots for graded Platinum-era comics.
Uses requests + BeautifulSoup. No Crawlbase.

DataDome detection: writes reports/heritage_block_report.json if blocked.

Guard rails:
  - No pub_year >= 1938 rows survive
  - All rows retain provenance_url
  - No writes to canonical pricing tables
"""

import os
import sys
import re
import json
import time
import random
from urllib.parse import urlencode
from datetime import datetime
from pathlib import Path

import requests
from bs4 import BeautifulSoup
import psycopg2

sys.path.insert(0, os.path.dirname(__file__))
from platinum_series import get_platinum_series

REPORTS_DIR = Path(__file__).resolve().parents[2] / "reports"
REPORTS_DIR.mkdir(exist_ok=True)

BLOCK_REPORT_PATH = REPORTS_DIR / "heritage_block_report.json"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/122.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
    "Accept-Encoding": "gzip, deflate, br",
    "Connection": "keep-alive",
    "Referer": "https://www.google.com/",
    "Upgrade-Insecure-Requests": "1",
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "cross-site",
}

SESSION = requests.Session()
SESSION.headers.update(HEADERS)

# ── Block detection ───────────────────────────────────────────────────────────

BLOCK_SIGNALS = [
    "datadome", "access denied", "bot detection", "captcha",
    "blocked", "403 forbidden", "are you a human",
    "verifying you are human", "challenge-platform",
]


def detect_block(response: requests.Response) -> str | None:
    if response.status_code == 403:
        return f"HTTP 403 Forbidden"
    if response.status_code == 429:
        return f"HTTP 429 Too Many Requests"
    body = response.text.lower()
    for signal in BLOCK_SIGNALS:
        if signal in body:
            return f"Block signal detected: '{signal}'"
    if len(response.text) < 200 and response.status_code == 200:
        return "Empty/near-empty body (possible silent block)"
    return None


def write_block_report(series_name: str, url: str, reason: str, series_tested: list[str]):
    report = {
        "generated_at": datetime.utcnow().isoformat() + "Z",
        "blocked": True,
        "block_reason": reason,
        "first_block_on_series": series_name,
        "first_block_url": url,
        "series_tested": series_tested,
        "guidance": (
            "Heritage Auctions is protected by DataDome at the server-IP level. "
            "Manual harvesting via browser or residential proxy required. "
            "CSV export from Heritage member account is the recommended alternative."
        ),
    }
    BLOCK_REPORT_PATH.write_text(json.dumps(report, indent=2))
    print(f"\n  ⚠  Block report written: {BLOCK_REPORT_PATH}")


# ── Parsers ───────────────────────────────────────────────────────────────────

def extract_price_cents(text: str) -> int | None:
    if not text:
        return None
    text = text.replace(",", "").replace("$", "").strip()
    m = re.search(r"(\d+\.?\d*)", text)
    if not m:
        return None
    val = float(m.group(1))
    return round(val * 100) if val > 0 else None


def extract_date(text: str) -> str | None:
    patterns = [
        r"([A-Za-z]{3,9}\s+\d{1,2},?\s*\d{4})",
        r"(\d{1,2}/\d{1,2}/\d{4})",
        r"(\d{4}-\d{2}-\d{2})",
        r"Sold?\s*:?\s*([A-Za-z]{3,9}\s+\d{1,2},?\s*\d{4})",
    ]
    for pat in patterns:
        m = re.search(pat, text, re.IGNORECASE)
        if m:
            raw = m.group(1).strip().rstrip(",")
            for fmt in ("%b %d %Y", "%B %d %Y", "%m/%d/%Y", "%Y-%m-%d"):
                try:
                    return datetime.strptime(raw, fmt).strftime("%Y-%m-%d")
                except Exception:
                    pass
    return None


def extract_grade(text: str) -> str | None:
    m = re.search(r"(?:CGC|CBCS|PGX)\s+(\d+\.?\d*)", text, re.IGNORECASE)
    return m.group(1) if m else None


def detect_grader(text: str) -> str | None:
    t = text.upper()
    if "CGC" in t:
        return "CGC"
    if "CBCS" in t:
        return "CBCS"
    if "PGX" in t:
        return "PGX"
    return None


def resolve_year_from_title(title: str) -> int | None:
    m = re.search(r"\b(189\d|190\d|191\d|192\d|193[0-7])\b", title)
    return int(m.group(1)) if m else None


# ── Heritage page parsers ─────────────────────────────────────────────────────

def parse_heritage_lots(html: str, base_url: str) -> list[dict]:
    """Parse Heritage Auctions search results page."""
    soup = BeautifulSoup(html, "html.parser")
    lots = []

    # Try multiple selectors — Heritage's HTML structure varies
    selectors = [
        "li.lot-item",
        "div.lot-item",
        "div.item-details",
        "article.auction-lot",
        "div[class*='lot']",
        "td[class*='lot']",
    ]

    items = []
    for sel in selectors:
        items = soup.select(sel)
        if items:
            break

    # Fallback: grab all lot links
    if not items:
        items = soup.select("a[href*='/itm/comics/'], a[href*='ha.com/itm']")

    for item in items[:30]:
        # Title
        title_el = (
            item.select_one("h3, h4, .lot-title, .item-title, .lot-name")
            or (item if item.name == "a" else None)
        )
        if not title_el:
            continue
        title = title_el.get_text(strip=True)
        if len(title) < 5:
            continue

        # Link
        link_el = item if item.name == "a" else item.select_one("a[href]")
        href = ""
        if link_el and link_el.get("href"):
            href = link_el["href"]
            if not href.startswith("http"):
                href = "https://comics.ha.com" + href

        # Price
        price_el = item.select_one(
            ".hammer-price, .realized-price, .price, [class*='price'], [class*='hammer']"
        )
        price_text = price_el.get_text(strip=True) if price_el else ""

        # Date
        date_el = item.select_one(".sale-date, .auction-date, [class*='date']")
        date_text = date_el.get_text(strip=True) if date_el else ""

        lots.append({
            "title": title,
            "url": href or base_url,
            "price_text": price_text,
            "date_text": date_text,
        })

    return lots


def parse_heritage_lot_detail(html: str, url: str) -> dict | None:
    """Parse a single Heritage lot detail page for price and date."""
    soup = BeautifulSoup(html, "html.parser")

    # Hammer price
    price_el = soup.select_one(
        "[class*='hammer'], [class*='realized'], [id*='hammer'], [id*='price'], "
        ".lot-price, .final-price"
    )
    price_text = price_el.get_text(strip=True) if price_el else ""

    # Sale date — look in the lot details or title area
    date_candidates = soup.select("[class*='date'], [class*='sale'], [class*='auction-info'] span")
    date_text = ""
    for el in date_candidates:
        t = el.get_text(strip=True)
        if re.search(r"\d{4}", t) and re.search(r"[A-Za-z]{3,}", t):
            date_text = t
            break

    if not price_text and not date_text:
        return None

    return {"price_text": price_text, "date_text": date_text, "url": url}


# ── Core harvest function ─────────────────────────────────────────────────────

def harvest_series(conn, series: dict, stats: dict, series_tested: list[str]) -> bool:
    """Returns False if a block is detected."""
    cur = conn.cursor()

    search_url = (
        "https://comics.ha.com/c/search-results.zx?"
        + urlencode({
            "q": f"{series['display_name']} CGC",
            "status": "s",
            "ic": "1",
            "_pgn": "1",
        })
    )

    print(f"  → searching Heritage: {search_url}")

    try:
        r = SESSION.get(search_url, timeout=25)
        block_reason = detect_block(r)

        if block_reason:
            write_block_report(series["display_name"], search_url, block_reason, series_tested)
            cur.close()
            return False

    except requests.exceptions.RequestException as e:
        print(f"  ERROR: {e}")
        cur.close()
        return True  # Network error ≠ block, try next series

    lots = parse_heritage_lots(r.text, search_url)
    print(f"  {len(lots)} lots found")

    inserted = 0
    for lot in lots:
        stats["attempted"] += 1

        if not detect_grader(lot["title"]):
            stats["rejected_no_grader"] += 1
            continue

        price_cents = extract_price_cents(lot["price_text"])
        if price_cents is None:
            stats["rejected_no_price"] += 1
            continue

        sale_date = extract_date(lot["date_text"])
        if not sale_date:
            stats["rejected_no_date"] += 1
            continue

        grade = extract_grade(lot["title"])
        pub_year = resolve_year_from_title(lot["title"])

        if pub_year is not None and pub_year >= 1938:
            stats["rejected_year"] += 1
            continue

        validation_status = "unverified" if pub_year else "needs_year_validation"

        issue_m = re.search(r"#\s*(\d+)", lot["title"])
        issue_number = issue_m.group(1) if issue_m else None

        try:
            cur.execute(
                """
                INSERT INTO platinum_pricing_staging
                  (normalized_series_key, raw_title, issue_number,
                   publication_year, grade, sale_price_cents, sale_date,
                   source, artifact_format, provenance_url, validation_status)
                VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                ON CONFLICT DO NOTHING
                """,
                (
                    series["series_key"],
                    lot["title"][:500],
                    issue_number,
                    pub_year,
                    grade,
                    price_cents,
                    sale_date,
                    "heritage",
                    "early_saddle_stitch",
                    lot["url"],
                    validation_status,
                ),
            )
            conn.commit()
            stats["inserted"] += 1
            inserted += 1
        except Exception:
            conn.rollback()

    print(f"  → {inserted} rows saved")
    time.sleep(random.uniform(3.0, 5.0))
    cur.close()
    return True


# ── Main ─────────────────────────────────────────────────────────────────────

def main():
    print("=== PLATINUM HERITAGE ADAPTER ===")
    print("BeautifulSoup scraper — Heritage Auctions sold lots.\n")

    if BLOCK_REPORT_PATH.exists():
        print(f"Existing block report found at {BLOCK_REPORT_PATH}")
        print("Clearing it and attempting fresh run...\n")
        BLOCK_REPORT_PATH.unlink()

    series_list = get_platinum_series()
    conn = psycopg2.connect(os.environ["SUPABASE_POOLER_URL"])

    stats = {
        "attempted": 0,
        "inserted": 0,
        "rejected_no_grader": 0,
        "rejected_no_price": 0,
        "rejected_no_date": 0,
        "rejected_year": 0,
    }

    series_tested = []
    blocked = False

    for s in series_list:
        print(f"\n--- {s['display_name']} ---")
        series_tested.append(s["display_name"])
        ok = harvest_series(conn, s, stats, series_tested)
        if not ok:
            blocked = True
            print("\n  Heritage blocked — stopping early.")
            break

    conn.close()

    if blocked:
        print(f"\n=== HERITAGE BLOCKED ===")
        print(f"  Block report: {BLOCK_REPORT_PATH}")
        print(f"  Series tested before block: {len(series_tested)}")
        print(f"  Rows inserted before block: {stats['inserted']}")
        sys.exit(0)

    print("\n=== HARVEST COMPLETE ===")
    print(f"  Lots attempted:          {stats['attempted']}")
    print(f"  Rows inserted:           {stats['inserted']}")
    print(f"  Rejected (no grader):    {stats['rejected_no_grader']}")
    print(f"  Rejected (no price):     {stats['rejected_no_price']}")
    print(f"  Rejected (no date):      {stats['rejected_no_date']}")
    print(f"  Rejected (year >= 1938): {stats['rejected_year']}")

    # Guard rail check
    conn2 = psycopg2.connect(os.environ["SUPABASE_POOLER_URL"])
    cur2 = conn2.cursor()
    cur2.execute(
        """
        SELECT COUNT(*) FROM platinum_pricing_staging
        WHERE source = 'heritage'
          AND publication_year >= 1938
          AND validation_status != 'rejected'
        """
    )
    leaks = cur2.fetchone()[0]
    cur2.close()
    conn2.close()

    if leaks > 0:
        print(f"\n  GUARD RAIL BREACH: {leaks} heritage rows with pub_year >= 1938 not rejected!")
        sys.exit(1)
    else:
        print("  Guard rail OK: zero unrejected rows with pub_year >= 1938")


if __name__ == "__main__":
    main()
