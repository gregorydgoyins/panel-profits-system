# PRICE-FIRST CONSTITUTION v1.0

**Ratified:** 2026-02-08
**Authority:** Supreme governing document for the Panel Profits Ingestion Engine
**Status:** ACTIVE — BINDING

---

## Preamble

The prior ingestion system operated under a cover-first paradigm. It fetched images indiscriminately, stored them optimistically, and attempted to attach pricing after the fact. The result: **88% of ingested content was unpriceable** — manga with no Western market data, public domain reprints with no grade history, unidentified independents with no canonical source coverage. The system measured success by image count, rewarding volume over value. Every retry loop, every fallback heuristic, every "best guess" price deepened the rot.

This constitution **inverts the pipeline**. Price comes first. An asset does not exist until it has been priced by a canonical source with sufficient grade depth. Covers are subordinate — fetched only as evidence after economic commitment. The system is self-healing: sources are health-tracked, walkers are resumable, operations are idempotent, and failures are surfaced, not hidden.

**The supreme invariant is: No price → no asset → no cover → no retries.**

---

## Article I — Supreme Invariant

> **"No price → no asset → no cover → no retries."**

1. Every asset MUST have **≥2 grades with non-zero prices** from a canonical source before it exists in the system.
2. Covers are **evidence, not assets**. They are fetched ONLY after pricing is committed to canonical tables.
3. Success is measured by **canonical price records committed**, NOT image counts, NOT asset stubs created, NOT HTTP 200s received.
4. Any code path that creates an asset record without satisfying the ≥2 grade-price requirement is in violation of this constitution and MUST be rejected.
5. No daemon, no service, no script may circumvent this invariant for any reason — including "temporary" or "provisional" states.

---

## Article II — Six-Layer Ontology

The ingestion engine recognizes exactly six layers of entity resolution. Each layer has a hard rejection gate at its transition boundary.

```
Work → Issue → Edition → Variant → Grade_State → Market_Observation
```

| Layer | Definition | Example |
|-------|-----------|---------|
| **Work** | A creative property — a named comic series | "Amazing Spider-Man" |
| **Issue** | A numbered instance within a Work | "#300" |
| **Edition** | A printing run of an Issue | "1st Print", "2nd Print" |
| **Variant** | A cover or format identity within an Edition | "Newsstand", "McFarlane Cover" |
| **Grade_State** | A condition bucket for a Variant | "CGC 9.8", "RAW" |
| **Market_Observation** | A price-at-grade-at-time — the atomic unit | "$450.00 at CGC 9.8 on 2026-01-15" |

**Hard rejection gate at each layer transition:**
- A Work that cannot be matched to the Publisher Allowlist (Article VI) is rejected.
- An Issue that cannot be parsed to a valid number is rejected.
- An Edition that cannot be normalized is rejected.
- A Variant that cannot be classified is collapsed to "Standard" or rejected.
- A Grade_State that falls outside the Grade Lattice (Article V) is rejected.
- A Market_Observation without a non-zero price from a registered source is rejected.

---

## Article III — Daemon Authority

Four daemons govern the ingestion pipeline. Their authorities are strictly separated and non-overlapping.

### Sword — The Fetcher
- Fetch ONLY from sources declared in `SOURCE_REGISTRY.json` (Article IV).
- No scraping without a registry entry. No invention of data.
- No ad-hoc HTTP requests to undeclared endpoints.
- Sword outputs raw payloads. It does not interpret, normalize, or price.

### Shield — The Gatekeeper
- Normalize incoming data against the Six-Layer Ontology (Article II).
- **REJECT** anything that fails validation. `UnpriceableError` is the primary output.
- Rejection is success. A high rejection rate proves the gates are working.
- Shield enforces the Publisher Allowlist (Article VI) and Grade Lattice (Article V).

### Hammer — The Writer
- The **SOLE writer** of economic value in the system.
- Only Hammer may `INSERT` or `UPDATE` canonical price tables.
- Hammer validates the ≥2 grade-price invariant (Article I) before any write.
- No other daemon, service, or script may write to price tables.

### Oracle — The Interpreter
- Read-only access to canonical price data.
- May format, annotate, aggregate, and present pricing data.
- May **NOT** compute, estimate, interpolate, or invent prices.
- Oracle serves the UI and reporting layers exclusively.

---

## Article IV — Source Registry

1. Every data source MUST be declared in `SOURCE_REGISTRY.json` with the following fields:
   - `id`: Unique identifier
   - `name`: Human-readable name
   - `type`: `"api"` or `"scrape"`
   - `baseUrl`: Root URL for the source
   - `capabilities`: Array of supported operations
   - `rateLimit`: `{ requestsPerMinute, burstLimit }`
   - `currency`: ISO 4217 currency code
   - `trust_tier`: `"PRIMARY"`, `"SECONDARY"`, or `"TERTIARY"`

2. **Undeclared sources are forbidden.** No ad-hoc HTTP requests to URLs not covered by a registry entry.

3. **Source health is tracked.** Every source maintains a rolling health record:
   - Total attempts, successes, failures
   - Last success/failure timestamps
   - Average latency
   - HTTP status code distribution

4. **Auto-disable on degradation:** A source with >30% failure rate over its last 100 requests is automatically disabled. Re-enablement requires explicit human action.

---

## Article V — Grade Lattice Invariant

1. An asset is **priceable** if and only if it has **≥2 grade-price pairs** from canonical sources where each price is > 0.

2. The canonical grade lattice is:

```
RAW, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0,
5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0, 9.2, 9.4,
9.6, 9.8, 10.0
```

3. **PriceCharting grade mapping** (Source 1):

| PriceCharting Field | Canonical Grade |
|---------------------|----------------|
| `loose-price` | RAW |
| `cib-price` | 9.2 |
| `new-price` | 9.4 |
| `graded-price` | 9.6 |
| `manual-only-price` | 9.8 |
| `bgs-10-price` | 10.0 |

4. **If fewer than 2 grades have prices > 0, throw `UnpriceableError`.** No exceptions. No fallbacks. No "estimated grades." The asset does not enter the system.

---

## Article VI — Publisher Allowlist

Only the following publishers are permitted in v1 of the ingestion engine:

| Publisher | Abbreviation |
|-----------|-------------|
| Marvel | MARVEL |
| DC Comics | DC |
| Image Comics | IMAGE |
| Dark Horse | DARK_HORSE |
| IDW Publishing | IDW |
| Boom! Studios | BOOM |
| Dynamite Entertainment | DYNAMITE |

**Enforcement rules:**
- Any asset from a publisher not on this list is rejected at Shield. Immediately. No logging for review, no "maybe later" queue.
- There is no `"Independent"` catch-all. If a publisher is not on this list, the asset does not exist.
- The allowlist may only be expanded by explicit user instruction (see Article X).

---

## Article VII — Self-Healing

The ingestion engine MUST be resilient without human babysitting.

1. **Source health tracking:** Every source maintains a health record (Article IV). Sources that degrade are automatically disabled. The system continues operating on remaining healthy sources.

2. **Stateful resumable walkers:** All crawl operations use cursor-based pagination, NOT offset-based. If a walker is interrupted, it resumes from its last committed cursor position. No re-processing of already-committed data.

3. **Idempotent operations:** Re-running any ingestion operation produces identical results. Duplicate data is detected and deduplicated. No double-counting, no duplicate price records.

4. **Dead letter queue:** Persistent failures (items that fail 3 consecutive attempts) are moved to a dead letter queue with a human review flag. They are NOT retried automatically. They are NOT silently dropped.

---

## Article VIII — Anti-Regression Clauses

The following patterns are **FORBIDDEN**. Any pull request containing them MUST be rejected during code review:

### Forbidden Strings in Code
- `"temporary price"`
- `"estimated grade"`
- `"best guess"`
- `"fallback image"`

### Forbidden Patterns
- **"Retry until success"** — All retries MUST be bounded. Maximum 3 attempts per operation. After 3 failures, the item goes to the dead letter queue.
- **Asset creation without ≥2 grade prices** — Any code path that creates an asset record, stub, or placeholder without satisfying the grade lattice invariant.
- **`uploadToStorage()` returning success on error** — Storage operations MUST throw on failure. A failed upload is a failed upload, not a "pending" upload.
- **Counters that increment on failure** — Success metrics must count successes. A failed operation does not contribute to any "processed" or "completed" counter.
- **Client-side price computation** — All pricing logic lives server-side in Hammer. The client receives computed values. It never computes them.

---

## Article IX — Metrics That Matter

The following metrics define system health. They are tracked continuously and reported on every ingestion cycle.

| Metric | Definition | Target |
|--------|-----------|--------|
| **Price Coverage Ratio** | `priceable_assets / total_assets` | ≥ 0.90 |
| **Grade Depth** | Average number of grade-price pairs per priceable asset | ≥ 3.0 |
| **Source Health** | Per-source success rate over rolling 24-hour window | ≥ 0.70 per source |
| **Throughput** | Series processed per hour | Tracked, no fixed target |
| **Rejection Rate** | `rejected_candidates / total_candidates` | 0.10 – 0.30 |

**Rejection Rate interpretation:**
- < 10%: The gates may be too permissive. Investigate.
- 10–30%: Healthy. The system is correctly filtering unpriceable content.
- > 30%: Source quality may be degrading, or the allowlist needs review.

---

## Article X — Amendments

1. This constitution may only be amended by **explicit user instruction** prefixed with `"AMEND CONSTITUTION"`.
2. No daemon, no bot, no automated process, no CI/CD pipeline may modify these articles.
3. Amendments must specify the article number, the change, and the rationale.
4. All amendments are appended to an amendment log at the end of this document with the date and author.

---

## Amendment Log

| Date | Article | Change | Author |
|------|---------|--------|--------|
| — | — | Initial ratification | System Architect |
