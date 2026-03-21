"""Shared utility: platinum series list from pf_works."""

import os
import re
import psycopg2
from urllib.parse import quote_plus


def get_db_conn():
    return psycopg2.connect(os.environ["SUPABASE_POOLER_URL"])


def slugify(name: str) -> str:
    s = name.lower().strip()
    s = re.sub(r"[^a-z0-9]+", "-", s)
    return s.strip("-")


def get_platinum_series() -> list[dict]:
    conn = get_db_conn()
    cur = conn.cursor()
    cur.execute("""
        SELECT DISTINCT name, series_start_year
        FROM pf_works
        WHERE origin_era = 'platinum'
        ORDER BY name
    """)
    rows = cur.fetchall()
    cur.close()
    conn.close()

    seen = set()
    series = []
    for name, start_year in rows:
        key = slugify(name)
        if key not in seen:
            seen.add(key)
            series.append({
                "series_key": key,
                "display_name": name,
                "series_start_year": start_year,
            })
    return series


def build_query_variants(series_name: str) -> list[str]:
    return [
        f'"{series_name}" CGC sold',
        f'"{series_name}" CBCS sold',
        f'"{series_name}" PGX sold',
        f'"{series_name}" graded auction',
        f'"{series_name}" CGC heritage',
        f'"{series_name}" CGC sold ebay',
    ]


DOMAIN_TAXONOMY = {
    "auction_house": [
        "heritage", "ha.com", "comicconnect", "comiclink", "hakes",
        "milehighcomics", "goldenagecomics", "metropoliscomics",
        "pedigreecomics", "westfieldcomics",
    ],
    "marketplace": [
        "ebay", "hipcomic", "whatnot", "mercari", "etsy",
    ],
    "aggregator": [
        "gocollect", "pricecharting", "cbr", "comicbookrealm",
        "comicspriceguide", "overstreet", "gpanalysis",
    ],
    "population_report": [
        "cgccomics", "cbcscomics", "pgxcomics", "beckett",
    ],
}


def classify_domain(hostname: str) -> str:
    h = hostname.lower()
    for cat, patterns in DOMAIN_TAXONOMY.items():
        if any(p in h for p in patterns):
            return cat
    return "unknown"


def detect_grader(text: str) -> str | None:
    t = (text or "").upper()
    found = []
    if "CGC" in t or "CERTIFIED GUARANTY" in t:
        found.append("CGC")
    if "CBCS" in t or "COMICS GUARANTY" in t:
        found.append("CBCS")
    if "PGX" in t:
        found.append("PGX")
    return ",".join(found) if found else None


if __name__ == "__main__":
    series = get_platinum_series()
    print(f"\nPlatinum Series ({len(series)} distinct):\n")
    print(f"{'Series Key':<35} {'Display Name':<35} Start")
    print("-" * 80)
    for s in series:
        print(f"{s['series_key']:<35} {s['display_name']:<35} {s['series_start_year'] or 'N/A'}")
