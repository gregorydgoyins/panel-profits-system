# Panel Profits — Architecture Guardrails

These are not suggestions. They are load-bearing constraints that protect the system's structural integrity. Any change that violates them requires explicit sign-off from the architect before implementation.

---

## G-001 · State vs Event Separation Is Sacred

**Pricing is state. Sales are events. These two domains must never merge.**

`pf_grade_prices` and `pf_variants` hold canonical FMV state, sourced from PriceCharting and the ingestion pipeline.

`pf_sale_records` holds realized transaction events, sourced from Heritage, eBay, and other venues.

**Never:**
- Join `pf_sale_records` into any pricing commit or FMV calculation
- Derive or update `fmv_98_cents`, `canonical_grade_prices`, or any canonical price field from sale events
- Treat a sale price as a pricing signal for the canonical layer

**FMV policy (current):** FMV is API-sourced only. Realized sale prices are recorded for display and future modeling. The boundary between observation and influence is explicit, not implied.

If this policy changes, it must be documented here before any code changes.

---

## G-002 · Matcher Must Under-Match, Never Over-Match

**The variant matcher is a gatekeeper, not a helper. Reject bias is a feature.**

The matcher in `server/ingestion/sales/variantMatcher.ts` uses deterministic, exact matching only:
- Normalized work name + exact issue number + exact variant key
- Issue number requires `#` in the title — no `#`, no match
- Variant key requires exact table lookup — no indicator match, defaults to `standard`; unknown indicator → null

**Never add:**
- Fuzzy string matching
- Levenshtein / edit distance matching
- Partial contains matching
- "Closest match" heuristics
- Fallback guessing of any kind

0 matches → null (silent reject)  
1 match → return variantId  
2+ matches → null + log `[MATCH:AMBIGUOUS]`

Poisoning the matcher with convenience logic silently corrupts transaction integrity across every downstream system that consumes sale records.

---

## G-003 · Confidence Score Is Structural, Not Cosmetic

`pf_sale_records.confidence_score` (int, 0–100) is a first-class field. Its current values:

| Condition | Score |
|---|---|
| Cert confirmed + price confirmed | 100 |
| Cert confirmed + price approximate | 90 |
| No cert + price confirmed from public record | 95 |
| No cert + price approximate | 85 |

**This field is future leverage for:**
- Source weighting in liquidity models
- Premium calculation inputs
- Trust layering in derivative pricing
- Signal filtering in market intelligence

Do not drop this field. Do not ignore it in queries that aggregate or weight sales. Do not collapse it to a boolean. It is designed to carry precision as the system matures.

---

## G-004 · No Foreign Key on `pf_sale_records.variant_id` — Intentional

`pf_sale_records.variant_id` is `character varying`, referencing `pf_variants.id` logically but without a database-level `FOREIGN KEY` constraint.

**This is deliberate.**

Reasons:
1. Ingestion can fail silently at the matcher without triggering FK errors that mask the real failure
2. Expansion to non-variant sale records (e.g., raw books, CGC labels without variants) remains possible
3. The reject-biased matcher is the integrity layer — not the database constraint

Do not add `FOREIGN KEY (variant_id) REFERENCES pf_variants(id)` unless the matcher is formally reclassified as infallible and all ingestion paths are variant-resolved.

---

## G-005 · The System Is Transaction-Aware — FMV Policy Must Stay Explicit

As of the Heritage seed (2025-02), the platform transitioned from a pure "pricing engine" to a "market engine." The system now holds:
- Canonical FMV estimates (state layer)
- Realized transaction history (event layer)

This means future features that touch pricing, display, or analytics must answer one question before touching code:

> "Does this consume FMV state, consume sale events, or both — and are those flows clearly separated?"

If both are consumed, they must be labeled distinctly in the API response and rendered distinctly in the UI. The two domains do not blend.

---

## G-005b · Sale Record Epistemic Tiers

Not all `pf_sale_records` rows are the same object type. A transaction record ideally resolves to: lot page + hammer price + cert number + date + venue. When that fingerprint is incomplete, the row is still valid — but it must be labeled correctly.

**Confidence score tiers:**

| Condition | Score |
|---|---|
| Cert + direct lot URL + confirmed price | 100 |
| Cert + direct lot URL + approximate price | 90 |
| Cert + direct lot URL + older/less certain price | 85 |
| No cert + price from secondary public record | 80 |

**Source URL prefix convention (when no direct lot URL exists):**

- `ARTICLE:https://...` — price documented in a news article or CGC press release
- `INDEX:https://...` — source is a title/issue index page, not a specific auction lot

These prefixes exist to label, not shame. A confidence 80 row with an `ARTICLE:` prefix is valid data at a different epistemic tier — not corrupt data. When a direct lot URL is later found, upgrade: remove prefix, add cert, raise confidence to 90–100.

---

## G-006 · Empty VariantId Must Never Reach Shield

In `server/ingestion/sales/ebay.ts`, if `matchVariant(title)` returns null, the candidate is dropped at the adapter layer with `[EBAY:NO_MATCH]` logged. It never reaches `shieldSale`.

An empty `variantId` passed to `shieldSale` is a protocol violation, not a validation failure. The distinction matters: shield is a correctness layer, not a rejection layer.

---

## Invariant Summary

| ID | Rule |
|---|---|
| G-001 | FMV never updated from sale events |
| G-002 | Matcher is deterministic and reject-biased only |
| G-003 | `confidence_score` is strategic — never drop or flatten |
| G-004 | No FK on `variant_id` — intentional, do not add |
| G-005 | Transaction-aware system requires explicit FMV policy per feature |
| G-006 | Null match → drop at adapter, never pass empty variantId to shield |
