"""
PLATINUM MARKET EXPANSION HARVESTER
Direct-request scrapers (requests + BeautifulSoup) for 6 comic marketplaces.
No Crawlbase. No browser automation. All sites accessed directly.

Targets:
  metropoliscomics.com  — vintage specialist
  milehighcomics.com    — large graded-comic retailer
  mycomicshop.com       — CGC inventory at /cgc
  hakes.com             — auction house
  comicconnect.com      — auction/marketplace
  comicbookrealm.com    — price aggregator

Each site is probed, access status recorded, and data extracted where accessible.
Results → platinum_pricing_staging (same guard rails as primary harvester).
Report  → reports/platinum_market_expansion_report.json

Guard rails (non-negotiable):
  - No writes to pf_grade_prices, pf_price_history, hammer_tick_state
  - publication_year >= 1938  → rejected
  - Modern reprints (Fantagraphics/Taschen/Dover/IDW)  → rejected
  - All inserted rows retain provenance_url
"""

import os
import re
import sys
import time
import json
import random
from datetime import datetime, timezone
from urllib.parse import quote_plus, urljoin
from pathlib import Path

import requests
import psycopg2
import psycopg2.extras
from bs4 import BeautifulSoup

sys.path.insert(0, os.path.dirname(__file__))
from platinum_series import get_platinum_series

REPORTS_DIR = Path(__file__).resolve().parents[2] / "reports"
REPORTS_DIR.mkdir(exist_ok=True)

NOW = datetime.now(timezone.utc).isoformat()

# ── HTTP session ──────────────────────────────────────────────────────────────

SESSION = requests.Session()
SESSION.headers.update({
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/122.0.0.0 Safari/537.36"
    ),
    "Accept":          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
    "Connection":      "keep-alive",
})

# ── Regex patterns ────────────────────────────────────────────────────────────

GRADE_RE    = re.compile(r"\b(CGC|CBCS|PGX)\s+(\d+\.\d+)\b", re.IGNORECASE)
PRICE_RE    = re.compile(r"\$\s*([\d,]+(?:\.\d{1,2})?)")
ISSUE_RE    = re.compile(r"#\s*(\d{1,4}[A-Za-z]?)")
YEAR_PAREN  = re.compile(r"\((18\d{2}|19[0-3]\d)\)")
YEAR_BARE   = re.compile(r"\b(18\d{2}|19[0-3]\d)\b")
REPRINT_RE  = re.compile(
    r"\b(fantagraphics|taschen|dover|idw|kitchen\s+sink|drawn\s+&\s+quarterly)\b",
    re.IGNORECASE,
)
BOT_BLOCK   = re.compile(
    r"incapsula|datadome|cloudflare|access\s+denied|captcha|_Incapsula_Resource",
    re.IGNORECASE,
)


def safe_get(url: str, timeout: int = 15) -> tuple[int, str]:
    try:
        r = SESSION.get(url, timeout=timeout)
        return r.status_code, r.text
    except Exception as e:
        return 0, str(e)


def is_bot_blocked(body: str) -> bool:
    return bool(BOT_BLOCK.search(body[:2000]))


def extract_grade(text: str) -> str | None:
    m = GRADE_RE.search(text or "")
    return f"{m.group(1).upper()} {m.group(2)}" if m else None


def extract_price_cents(text: str) -> int | None:
    for m in PRICE_RE.finditer(text or ""):
        try:
            val = int(float(m.group(1).replace(",", "")) * 100)
            if val > 50:   # > $0.50 — filter noise
                return val
        except ValueError:
            pass
    return None


def extract_issue_number(text: str) -> str | None:
    m = ISSUE_RE.search(text or "")
    return m.group(1) if m else None


def extract_pub_year(text: str) -> int | None:
    m = YEAR_PAREN.search(text or "")
    if m:
        return int(m.group(1))
    for m in YEAR_BARE.finditer(text or ""):
        yr = int(m.group(1))
        if 1880 <= yr <= 1937:
            return yr
    return None


def is_reprint(text: str) -> bool:
    return bool(REPRINT_RE.search(text or ""))


def is_platinum_relevant(text: str, series_name: str) -> bool:
    """
    Strict check: listing text must mention the full series name as a phrase.
    Single-word series names require an exact word-boundary match.
    Multi-word names require at least 2 consecutive words in sequence.
    This prevents eBay sidebar widgets (unrelated comics) from matching on
    common words like 'comics', 'ace', 'king', 'detective'.
    """
    if not text:
        return False
    text_lower = text.lower()
    name_lower = series_name.lower()

    # Exact phrase match first (best case)
    if name_lower in text_lower:
        return True

    # For multi-word names: require consecutive pairs of words to appear
    words = [w for w in re.split(r"\W+", name_lower) if len(w) > 2]
    if len(words) < 2:
        # Single meaningful word: require word-boundary match
        return bool(re.search(r"\b" + re.escape(words[0]) + r"\b", text_lower)) if words else False

    # Require at least one consecutive bigram from the series name
    for i in range(len(words) - 1):
        bigram = words[i] + r"\W+" + words[i + 1]
        if re.search(bigram, text_lower):
            return True
    return False


# ── DB helpers ────────────────────────────────────────────────────────────────

def insert_row(conn, row: dict, stats: dict) -> bool:
    pub_year  = row.get("publication_year")
    raw_title = (row.get("raw_title") or "")[:500]

    if not row.get("provenance_url"):
        stats["rejected_no_url"] += 1
        return False
    if is_reprint(raw_title):
        stats["rejected_reprint"] += 1
        return False
    if pub_year is not None and pub_year >= 1938:
        stats["rejected_year"] += 1
        return False

    validation_status = "needs_year_validation" if pub_year is None else "unverified"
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
                raw_title,
                row.get("issue_number"),
                pub_year,
                row.get("grade"),
                row.get("sale_price_cents"),
                row.get("sale_date"),
                row["source"],
                row.get("artifact_format", "early_saddle_stitch"),
                row.get("artifact_subtype"),
                row["provenance_url"],
                validation_status,
            ),
        )
        conn.commit()
        stats["inserted"] += 1
        return True
    except Exception:
        conn.rollback()
        stats["db_errors"] += 1
        return False
    finally:
        cur.close()


# ── Generic listing extractor ────────────────────────────────────────────────

def extract_from_soup(
    soup: BeautifulSoup,
    series: dict,
    source: str,
    base_url: str,
    conn,
    stats: dict,
    item_selectors: list[str],
    link_attr: str = "href",
) -> int:
    """
    Try each CSS selector in order. For each matching element:
    - Verify it mentions the target series name
    - Extract grade, price, issue_number, pub_year
    - Insert if grade or price is present
    Returns count of rows inserted.
    """
    items = []
    for sel in item_selectors:
        candidates = soup.select(sel)
        if candidates:
            items = candidates
            break

    inserted = 0
    for item in items[:60]:
        text = item.get_text(" ", strip=True)

        if not is_platinum_relevant(text, series["display_name"]):
            continue

        grade      = extract_grade(text)
        price_cents = extract_price_cents(text)

        if not grade and not price_cents:
            continue

        # Provenance URL — look for an anchor in or nearest to this item
        a = item.find("a", href=True) or item.find_parent("a")
        if not a:
            continue
        href = a.get("href", "")
        prov_url = href if href.startswith("http") else urljoin(base_url, href)

        row = {
            "normalized_series_key": series["series_key"],
            "raw_title":             text[:300],
            "issue_number":          extract_issue_number(text),
            "publication_year":      extract_pub_year(text),
            "grade":                 grade,
            "sale_price_cents":      price_cents,
            "sale_date":             None,
            "source":                source,
            "artifact_format":       "early_saddle_stitch",
            "artifact_subtype":      "marketplace_listing",
            "provenance_url":        prov_url,
        }
        if insert_row(conn, row, stats):
            inserted += 1

    return inserted


# ══════════════════════════════════════════════════════════════════════════════
# Site harvesters — one per source
# ══════════════════════════════════════════════════════════════════════════════

def harvest_metropolis(conn, series: dict, stats: dict, access_log: dict) -> int:
    """
    Metropolis Comics — WordPress product search.
    URL: /?post_type=product&s=<series>+cgc
    Returns WooCommerce product listings for graded vintage comics.
    """
    q   = quote_plus(f"{series['display_name']} cgc")
    url = f"https://www.metropoliscomics.com/?post_type=product&s={q}"
    status, body = safe_get(url)
    access_log["metropoliscomics.com"]["requests"] += 1

    if status != 200 or is_bot_blocked(body) or len(body) < 1000:
        access_log["metropoliscomics.com"]["status"] = "blocked" if is_bot_blocked(body) else f"http_{status}"
        return 0

    access_log["metropoliscomics.com"]["status"] = "ok"
    soup = BeautifulSoup(body, "html.parser")

    return extract_from_soup(
        soup, series, "metropolis",
        "https://www.metropoliscomics.com", conn, stats,
        item_selectors=[
            ".type-product", ".product", "article.product",
            ".woocommerce-loop-product__title", ".entry-title",
        ],
    )


def harvest_milehigh(conn, series: dict, stats: dict, access_log: dict) -> int:
    """
    Mile High Comics — CGI search engine.
    URL: /cgi-bin/search.cgi?q=<series>+cgc&exact=0
    Returns tabular search results for graded comics.
    """
    q   = quote_plus(f"{series['display_name']} cgc")
    url = f"https://www.milehighcomics.com/cgi-bin/search.cgi?q={q}&exact=0"
    status, body = safe_get(url)
    access_log["milehighcomics.com"]["requests"] += 1

    if status != 200 or is_bot_blocked(body) or len(body) < 1000:
        access_log["milehighcomics.com"]["status"] = "blocked" if is_bot_blocked(body) else f"http_{status}"
        return 0

    # MHC returns a very thin page (25KB) when no results — detect by row count
    soup = BeautifulSoup(body, "html.parser")
    rows = soup.select("table tr")
    if len(rows) <= 4:
        access_log["milehighcomics.com"]["status"] = "no_results"
        return 0

    access_log["milehighcomics.com"]["status"] = "ok"
    return extract_from_soup(
        soup, series, "milehigh",
        "https://www.milehighcomics.com", conn, stats,
        item_selectors=["table tr", ".result-row", "li.item"],
    )


def harvest_mycomicshop(conn, series: dict, stats: dict, access_log: dict) -> int:
    """
    MyComicShop — /cgc graded inventory page.
    URL: /cgc?q=<series>
    Site is behind Incapsula on direct IP — access probe determines if reachable.
    """
    q   = quote_plus(series["display_name"])
    url = f"https://www.mycomicshop.com/cgc?q={q}"
    status, body = safe_get(url)
    access_log["mycomicshop.com"]["requests"] += 1

    if status != 200 or is_bot_blocked(body) or len(body) < 2000:
        reason = "bot_protection_incapsula" if is_bot_blocked(body) else f"http_{status}"
        access_log["mycomicshop.com"]["status"] = reason
        access_log["mycomicshop.com"]["note"] = (
            "MyComicShop is behind Imperva/Incapsula. "
            "Direct server-IP access returns a JS challenge page. "
            "Requires browser session or residential proxy."
        )
        return 0

    access_log["mycomicshop.com"]["status"] = "ok"
    soup = BeautifulSoup(body, "html.parser")
    return extract_from_soup(
        soup, series, "mycomicshop",
        "https://www.mycomicshop.com", conn, stats,
        item_selectors=[".listing", ".result", "article", "li.item"],
    )


def harvest_hakes(conn, series: dict, stats: dict, access_log: dict) -> int:
    """
    Hake's Auctions — search results for realized prices.
    URL: /Auction/AllAuctions/index.cfm?fuseaction=search.results&SearchFor=<series>
    Returns 403 from server IPs — documented, not an error.
    """
    q   = quote_plus(f"{series['display_name']} comic")
    url = f"https://hakes.com/Auction/AllAuctions/index.cfm?fuseaction=search.results&SearchFor={q}"
    status, body = safe_get(url)
    access_log["hakes.com"]["requests"] += 1

    if status == 403:
        access_log["hakes.com"]["status"] = "http_403"
        access_log["hakes.com"]["note"] = (
            "Hake's returns 403 from datacenter IPs. "
            "Their archives are accessible via residential proxy or direct browser."
        )
        return 0

    if status != 200 or is_bot_blocked(body) or len(body) < 1000:
        access_log["hakes.com"]["status"] = f"http_{status}"
        return 0

    access_log["hakes.com"]["status"] = "ok"
    soup = BeautifulSoup(body, "html.parser")
    return extract_from_soup(
        soup, series, "hakes",
        "https://hakes.com", conn, stats,
        item_selectors=[".lot-item", ".auction-result", "article", "li.lot", "tr"],
    )


def harvest_comicconnect(conn, series: dict, stats: dict, access_log: dict) -> int:
    """
    ComicConnect — marketplace/auction listings.
    URL: /searchResultsNew.php?q=<series>&class=CGC
    Search results are JS-rendered — static HTML returns the search form only.
    """
    q   = quote_plus(series["display_name"])
    url = f"https://www.comicconnect.com/searchResultsNew.php?q={q}&class=CGC"
    status, body = safe_get(url)
    access_log["comicconnect.com"]["requests"] += 1

    if status != 200 or len(body) < 1000:
        access_log["comicconnect.com"]["status"] = f"http_{status}"
        return 0

    soup  = BeautifulSoup(body, "html.parser")
    grades_found = GRADE_RE.findall(body)
    if not grades_found:
        access_log["comicconnect.com"]["status"] = "js_rendered_no_data"
        access_log["comicconnect.com"]["note"] = (
            "ComicConnect search results are loaded via JavaScript (XHR). "
            "Static HTML returns the search form with no listing data. "
            "Requires a JS-capable browser to extract results."
        )
        return 0

    access_log["comicconnect.com"]["status"] = "ok"
    return extract_from_soup(
        soup, series, "comicconnect",
        "https://www.comicconnect.com", conn, stats,
        item_selectors=[".item-wrapper", ".comic-listing", "article", "tr"],
    )


def harvest_comicbookrealm(conn, series: dict, stats: dict, access_log: dict) -> int:
    """
    ComicBookRealm — price aggregator.
    Tries series page directly: /series/0/0/<publisher-series-slug>
    API requires an API key (returns {"error":"Invalid API Key"} without one).
    Price/grade data on series pages is sourced from eBay widgets (sidebar),
    not CBR's own database — filtered out by is_platinum_relevant() check.
    """
    slug  = re.sub(r"[^a-z0-9]+", "-", series["display_name"].lower()).strip("-")
    url   = f"https://comicbookrealm.com/series/0/0/{slug}"
    status, body = safe_get(url)
    access_log["comicbookrealm.com"]["requests"] += 1

    if status != 200 or len(body) < 1000:
        access_log["comicbookrealm.com"]["status"] = f"http_{status}"
        return 0

    soup = BeautifulSoup(body, "html.parser")

    # Detect empty series page (CBR returns the generic page even for unknown slugs)
    page_header = soup.select_one("h1, .series-title, .page-title")
    header_text = page_header.get_text(" ", strip=True) if page_header else ""
    if not header_text or header_text.strip() in ("()", ""):
        access_log["comicbookrealm.com"]["status"] = "series_not_found"
        access_log["comicbookrealm.com"]["note"] = (
            "CBR series page returned empty header — series slug not matched. "
            "CBR API requires authentication (Invalid API Key without credentials)."
        )
        return 0

    access_log["comicbookrealm.com"]["status"] = "ok"
    return extract_from_soup(
        soup, series, "comicbookrealm",
        "https://comicbookrealm.com", conn, stats,
        item_selectors=[".price-row", ".issue-price", ".cgc-sale", "table tr", "li.issue"],
    )


# ── Access probe (one request per site before full run) ──────────────────────

SITE_PROBES = {
    "metropoliscomics.com": "https://www.metropoliscomics.com/?post_type=product&s=famous+funnies+cgc",
    "milehighcomics.com":   "https://www.milehighcomics.com/cgi-bin/search.cgi?q=famous+funnies+cgc&exact=0",
    "mycomicshop.com":      "https://www.mycomicshop.com/cgc?q=famous+funnies",
    "hakes.com":            "https://hakes.com/Auction/AllAuctions/index.cfm?fuseaction=search.results&SearchFor=famous+funnies+comic",
    "comicconnect.com":     "https://www.comicconnect.com/searchResultsNew.php?q=famous+funnies&class=CGC",
    "comicbookrealm.com":   "https://comicbookrealm.com/series/0/0/famous-funnies",
}

HARVESTERS = [
    ("metropoliscomics.com", harvest_metropolis),
    ("milehighcomics.com",   harvest_milehigh),
    ("mycomicshop.com",      harvest_mycomicshop),
    ("hakes.com",            harvest_hakes),
    ("comicconnect.com",     harvest_comicconnect),
    ("comicbookrealm.com",   harvest_comicbookrealm),
]


def build_access_log() -> dict:
    log = {
        domain: {"requests": 0, "status": "pending", "note": None}
        for domain, _ in HARVESTERS
    }
    print("\n=== SITE ACCESS PROBE ===")
    print(f"  {'Domain':<30} {'HTTP':>5} {'Bytes':>8}  Status")
    print("  " + "-" * 60)
    for domain, url in SITE_PROBES.items():
        status, body = safe_get(url)
        blocked = is_bot_blocked(body)
        readable = status == 200 and not blocked and len(body) > 1000
        tag = "OK" if readable else ("BLOCKED" if blocked else f"HTTP {status}")
        print(f"  {domain:<30} {status:>5} {len(body):>8}  {tag}")
        log[domain]["probe_http"]    = status
        log[domain]["probe_bytes"]   = len(body)
        log[domain]["probe_blocked"] = blocked
        log[domain]["probe_ok"]      = readable
        time.sleep(0.5)
    return log


# ── Main ──────────────────────────────────────────────────────────────────────

def main():
    print("=== PLATINUM MARKET EXPANSION HARVESTER ===")
    print("Direct requests — no Crawlbase")
    print("Targets: metropolis | milehigh | mycomicshop | hakes | comicconnect | comicbookrealm")
    print()

    series_list = get_platinum_series()
    conn = psycopg2.connect(os.environ["SUPABASE_POOLER_URL"])

    stats = {
        "inserted":         0,
        "rejected_year":    0,
        "rejected_reprint": 0,
        "rejected_no_url":  0,
        "db_errors":        0,
    }

    access_log  = build_access_log()
    source_totals: dict[str, int] = {d: 0 for d, _ in HARVESTERS}

    print()
    for domain, harvester in HARVESTERS:
        if not access_log[domain].get("probe_ok"):
            print(f"\n[SKIP] {domain} — {access_log[domain].get('probe_http','?')} / {'blocked' if access_log[domain].get('probe_blocked') else 'not_ok'}")
            continue

        print(f"\n[{domain}]")
        for s in series_list:
            before = stats["inserted"]
            n = harvester(conn, s, stats, access_log)
            source_totals[domain] += n
            if n > 0:
                print(f"  {s['display_name']:<35} → {n} rows")
            time.sleep(random.uniform(1.2, 2.0))

        print(f"  → subtotal: {source_totals[domain]} rows")

    conn.close()

    # ── Guard rail check ──────────────────────────────────────────────────────
    conn2 = psycopg2.connect(os.environ["SUPABASE_POOLER_URL"],
                              cursor_factory=psycopg2.extras.RealDictCursor)
    cur2 = conn2.cursor()
    cur2.execute("""
        SELECT COUNT(*) AS n FROM platinum_pricing_staging
        WHERE publication_year >= 1938 AND validation_status != 'rejected'
    """)
    leaks = cur2.fetchone()["n"]
    cur2.execute("""
        SELECT source, COUNT(*) AS n FROM platinum_pricing_staging
        WHERE source IN ('metropolis','milehigh','mycomicshop','hakes','comicconnect','comicbookrealm')
        GROUP BY source ORDER BY n DESC
    """)
    source_db = {r["source"]: r["n"] for r in cur2.fetchall()}
    cur2.close()
    conn2.close()

    # ── Report ────────────────────────────────────────────────────────────────
    report = {
        "generated_at":              NOW,
        "approach":                  "direct_requests_no_crawlbase",
        "sites_targeted":            [d for d, _ in HARVESTERS],
        "access_summary":            {
            d: {
                "probe_http":    v.get("probe_http"),
                "probe_bytes":   v.get("probe_bytes"),
                "probe_blocked": v.get("probe_blocked"),
                "probe_ok":      v.get("probe_ok"),
                "status":        v.get("status"),
                "note":          v.get("note"),
            }
            for d, v in access_log.items()
        },
        "rows_inserted_this_run":    stats["inserted"],
        "rows_rejected_year":        stats["rejected_year"],
        "rows_rejected_reprint":     stats["rejected_reprint"],
        "rows_rejected_no_url":      stats["rejected_no_url"],
        "db_errors":                 stats["db_errors"],
        "source_totals_this_run":    source_totals,
        "source_totals_in_db":       source_db,
        "guard_rail_leak_count":     leaks,
        "guard_rail_ok":             leaks == 0,
    }
    report_path = REPORTS_DIR / "platinum_market_expansion_report.json"
    report_path.write_text(json.dumps(report, indent=2))

    print("\n" + "=" * 60)
    print("HARVEST COMPLETE")
    print("=" * 60)
    print(f"  Rows inserted:            {stats['inserted']}")
    print(f"  Rejected (year ≥ 1938):   {stats['rejected_year']}")
    print(f"  Rejected (reprint):       {stats['rejected_reprint']}")
    print(f"  Rejected (no URL):        {stats['rejected_no_url']}")
    print()
    print("  Access results:")
    for domain, info in access_log.items():
        ok_str = "accessible" if info.get("probe_ok") else "blocked/inaccessible"
        note   = f" — {info['note']}" if info.get("note") else ""
        print(f"    {domain:<30} {ok_str}{note[:60]}")
    print()
    if source_db:
        print("  Rows in staging by source (this script):")
        for src, n in source_db.items():
            print(f"    {src:<22} {n}")
    if leaks > 0:
        print(f"\n  GUARD RAIL BREACH: {leaks} unrejected rows with pub_year >= 1938!")
        sys.exit(1)
    print("\n  Guard rail OK — zero pub_year >= 1938 leaks")
    print(f"  Report → {report_path.name}")


if __name__ == "__main__":
    main()
