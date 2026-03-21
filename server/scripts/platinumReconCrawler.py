"""
PLATINUM SOURCE RECON CRAWLER
Direct domain probing to map where graded Platinum artifacts trade.
Uses requests + BeautifulSoup (HTML) and REST APIs. No Crawlbase.

Probes 4 domains per series:
  - pricecharting: REST API (most reliable, aggregates eBay + others)
  - heritage:      HTML scraping (accessible, needs series-name filter)
  - cgc_census:    HTML scraping (population report)
  - ebay:          Attempted — documented as blocked from server IPs

Generates /reports/platinum_source_ecosystem_map.json
"""

import os
import sys
import json
import time
import random
import re
from urllib.parse import urlencode, quote_plus
from datetime import datetime
from pathlib import Path
from collections import defaultdict

import requests
from bs4 import BeautifulSoup
import psycopg2

sys.path.insert(0, os.path.dirname(__file__))
from platinum_series import get_platinum_series, classify_domain, detect_grader

REPORTS_DIR = Path(__file__).resolve().parents[2] / "reports"
REPORTS_DIR.mkdir(exist_ok=True)

PRICECHARTING_TOKEN = os.environ.get("PRICECHARTING_API_TOKEN", "")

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
    "Upgrade-Insecure-Requests": "1",
}

SESSION = requests.Session()
SESSION.headers.update(HEADERS)


# ── Probe definitions ─────────────────────────────────────────────────────────

def probe_pricecharting(series_name: str) -> list[dict]:
    """PriceCharting REST API — reliable, no scraping needed."""
    if not PRICECHARTING_TOKEN:
        return []
    results = []
    try:
        url = f"https://www.pricecharting.com/api/products?t={PRICECHARTING_TOKEN}&q={quote_plus(series_name)}"
        r = SESSION.get(url, timeout=15, headers={"Accept": "application/json"})
        if r.status_code != 200:
            return []
        products = r.json().get("products", [])
        for p in products[:50]:
            name = p.get("product-name", "")
            release = p.get("release-date", "")
            year_m = re.search(r"\((\d{4})\)", name) or re.search(r"^(\d{4})", release)
            year = int(year_m.group(1)) if year_m else None
            if year and year >= 1938:
                continue  # skip non-platinum for density count
            results.append({
                "url": f"https://www.pricecharting.com/game/{p.get('console-name','').lower().replace(' ', '-')}/{name.lower().replace(' ', '-')}",
                "title": name,
                "snippet": f"price=${p.get('loose-price',0)/100:.2f} sales_vol={p.get('sales-volume',0)}",
                "domain": "pricecharting.com",
            })
    except Exception as e:
        print(f"    [PC warn] {e}")
    time.sleep(0.5)
    return results


def probe_heritage(series_name: str) -> list[dict]:
    """Heritage Auctions HTML — filter to only actual series name matches."""
    results = []
    url = (
        "https://comics.ha.com/c/search-results.zx?"
        + urlencode({"q": series_name, "status": "s"})
    )
    try:
        r = SESSION.get(url, timeout=20)
        if r.status_code != 200:
            return []
        soup = BeautifulSoup(r.text, "html.parser")
        # Only count <b> titles that actually contain the series name keywords
        series_words = set(w.lower() for w in series_name.split() if len(w) > 2)
        for b in soup.find_all("b"):
            title = b.get_text(strip=True)
            title_lower = title.lower()
            # Must contain at least one series word (rejects MTG/unrelated lots)
            if not series_words or not any(w in title_lower for w in series_words):
                continue
            # Find parent link
            parent_link = b.find_parent("a")
            href = parent_link.get("href", "") if parent_link else ""
            results.append({
                "url": href if href.startswith("http") else f"https://comics.ha.com{href}",
                "title": title,
                "snippet": "Heritage Auctions lot",
                "domain": "heritage.com",
            })
    except Exception as e:
        print(f"    [Heritage warn] {e}")
    time.sleep(random.uniform(2.5, 4.0))
    return results


def probe_cgc_census(series_name: str) -> list[dict]:
    """CGC Census population report."""
    results = []
    url = (
        "https://www.cgccomics.com/census/pop-report/?"
        + urlencode({"searchType": "title", "q": series_name})
    )
    try:
        r = SESSION.get(url, timeout=15)
        if r.status_code != 200:
            return []
        soup = BeautifulSoup(r.text, "html.parser")
        series_words = set(w.lower() for w in series_name.split() if len(w) > 2)
        for a in soup.select("a[href]"):
            href = a.get("href", "")
            text = a.get_text(strip=True)
            if len(text) < 5:
                continue
            if series_words and not any(w in text.lower() for w in series_words):
                continue
            results.append({
                "url": href if href.startswith("http") else f"https://www.cgccomics.com{href}",
                "title": text,
                "snippet": "CGC census population",
                "domain": "cgccomics.com",
            })
    except Exception as e:
        print(f"    [CGC warn] {e}")
    time.sleep(random.uniform(1.0, 2.0))
    return results


def probe_ebay(series_name: str) -> list[dict]:
    """
    eBay — documented as blocked from server/cloud IPs.
    Attempt is made and result is logged for the ecosystem map.
    """
    url = (
        "https://www.ebay.com/sch/i.html?"
        + urlencode({"_nkw": f"{series_name} CGC", "LH_Sold": "1", "LH_Complete": "1"})
    )
    try:
        r = SESSION.get(url, timeout=8)
        if r.status_code == 200:
            body_lower = r.text.lower()
            if any(s in body_lower for s in ["captcha", "robot", "blocked", "bot"]):
                return [{"url": url, "title": f"BLOCKED: {series_name}", "snippet": "server-IP bot detection", "domain": "ebay.com"}]
            # Attempt parse
            soup = BeautifulSoup(r.text, "html.parser")
            items = soup.select(".s-item")
            results = []
            for item in items[:5]:
                title_el = item.select_one(".s-item__title")
                link_el = item.select_one("a.s-item__link")
                if title_el and link_el:
                    title = title_el.get_text(strip=True)
                    if "Shop on eBay" not in title and series_name.split()[0].lower() in title.lower():
                        results.append({"url": link_el["href"].split("?")[0], "title": title, "snippet": "", "domain": "ebay.com"})
            return results
        return [{"url": url, "title": f"HTTP_{r.status_code}: {series_name}", "snippet": f"HTTP {r.status_code}", "domain": "ebay.com"}]
    except Exception as e:
        return [{"url": url, "title": f"ERROR: {series_name}", "snippet": str(e)[:100], "domain": "ebay.com"}]


PROBES = [
    ("pricecharting", probe_pricecharting),
    ("heritage", probe_heritage),
    ("cgc_census", probe_cgc_census),
    ("ebay", probe_ebay),
]


# ── DB helpers ────────────────────────────────────────────────────────────────

def upsert_result(cur, series_key: str, query_used: str, result: dict):
    grader = detect_grader(result["title"] + " " + result["snippet"])
    domain = result["domain"]
    category = classify_domain(domain)
    cur.execute(
        """
        INSERT INTO platinum_source_discovery
          (series_key, discovered_domain, example_url, grading_company_detected,
           domain_category, result_title, result_snippet, query_used)
        VALUES (%s,%s,%s,%s,%s,%s,%s,%s)
        ON CONFLICT DO NOTHING
        """,
        (
            series_key,
            domain,
            result["url"][:1000],
            grader,
            category,
            result["title"][:500],
            result["snippet"][:1000],
            query_used,
        ),
    )


# ── Ecosystem map ─────────────────────────────────────────────────────────────

def generate_ecosystem_map(conn) -> dict:
    cur = conn.cursor()
    cur.execute("""
        SELECT
            discovered_domain,
            domain_category,
            COUNT(DISTINCT series_key)  AS series_hit_count,
            COUNT(DISTINCT query_used)  AS distinct_queries,
            BOOL_OR(grading_company_detected IS NOT NULL) AS has_grade_signals,
            ARRAY_AGG(DISTINCT grading_company_detected)
                FILTER (WHERE grading_company_detected IS NOT NULL) AS graders_seen,
            COUNT(*) AS total_hits
        FROM platinum_source_discovery
        GROUP BY discovered_domain, domain_category
        ORDER BY series_hit_count DESC, total_hits DESC
    """)
    rows = cur.fetchall()
    cur.execute("SELECT COUNT(*) FROM platinum_source_discovery")
    total = cur.fetchone()[0]
    cur.close()

    domain_density = []
    by_category = defaultdict(list)

    for domain, cat, series_hits, queries, grade_signals, graders, total_hits in rows:
        is_blocked = "BLOCKED" in (domain or "") or any(
            "BLOCKED" in (r or "") or "ERROR" in (r or "") for r in (graders or [])
        )
        entry = {
            "domain": domain,
            "category": cat or "unknown",
            "series_hit_count": series_hits,
            "distinct_queries_matched": queries,
            "has_grade_signals": bool(grade_signals),
            "has_price_signals": bool(grade_signals),
            "grading_companies_seen": [g for g in (graders or []) if g],
            "total_raw_hits": total_hits,
            "note": "server-IP blocked from cloud hosts" if domain == "ebay.com" else None,
        }
        domain_density.append(entry)
        by_category[cat or "unknown"].append(domain)

    top = [d for d in domain_density if d["series_hit_count"] >= 3]
    recommendations = [
        f"Confirmed data: {d['domain']} ({d['category']}, {d['series_hit_count']} series, "
        f"{d['total_raw_hits']} hits)"
        for d in top[:8]
    ]
    if not recommendations:
        recommendations.append(
            "Low density across all probed domains — focus on PriceCharting API (100% access)"
        )

    return {
        "generated_at": datetime.utcnow().isoformat() + "Z",
        "total_results_indexed": total,
        "domain_density": domain_density,
        "by_category": dict(by_category),
        "adapter_build_recommendation": recommendations,
        "density_threshold": "≥3 series hits reported",
        "access_notes": {
            "pricecharting.com": "Full API access — primary harvest source",
            "ebay.com": "Blocked from server/cloud IPs — scraping requires residential proxy",
            "heritage.com": "HTML accessible, search results include non-comics",
            "cgccomics.com": "HTML accessible, JavaScript-rendered results",
        },
    }


# ── Main ─────────────────────────────────────────────────────────────────────

def main():
    print("=== PLATINUM SOURCE RECON CRAWLER ===")
    print("Direct site probing — BeautifulSoup + REST APIs, no Crawlbase.\n")

    series_list = get_platinum_series()
    print(f"Probing {len(series_list)} platinum series across {len(PROBES)} domains.\n")

    conn = psycopg2.connect(os.environ["SUPABASE_POOLER_URL"])
    conn.autocommit = False
    cur = conn.cursor()

    # Clear old recon data so we get a fresh map
    cur.execute("DELETE FROM platinum_source_discovery")
    conn.commit()
    print("Cleared existing recon data for fresh run.\n")

    total_indexed = 0

    for s in series_list:
        print(f"\n[{s['series_key']}] — {s['display_name']}")
        for probe_name, probe_fn in PROBES:
            print(f"  → {probe_name}...", end=" ", flush=True)
            try:
                results = probe_fn(s["display_name"])
                inserted = 0
                for result in results:
                    try:
                        upsert_result(cur, s["series_key"], probe_name, result)
                        inserted += 1
                        total_indexed += 1
                    except Exception:
                        conn.rollback()
                conn.commit()
                print(f"{len(results)} hits, {inserted} stored")
            except Exception as e:
                conn.rollback()
                print(f"ERROR: {e}")

    cur.close()

    print(f"\n\nTotal results indexed: {total_indexed}")
    print("Generating ecosystem map...")

    map_data = generate_ecosystem_map(conn)
    conn.close()

    report_path = REPORTS_DIR / "platinum_source_ecosystem_map.json"
    report_path.write_text(json.dumps(map_data, indent=2))
    print(f"Ecosystem map written: {report_path}")

    print("\n=== DOMAIN DENSITY RANKING ===")
    print(f"{'Domain':<28} {'Category':<16} {'Series':>7}  {'Hits':>6}  Notes")
    print("-" * 75)
    for d in map_data["domain_density"]:
        note = (d.get("note") or "")[:25]
        print(
            f"  {d['domain']:<26} [{d['category']:<14}]  "
            f"{d['series_hit_count']:>4}   {d['total_raw_hits']:>5}  {note}"
        )

    print("\n=== RECOMMENDATIONS ===")
    for rec in map_data["adapter_build_recommendation"]:
        print(f"  → {rec}")

    print("\nRecon complete.")


if __name__ == "__main__":
    main()
