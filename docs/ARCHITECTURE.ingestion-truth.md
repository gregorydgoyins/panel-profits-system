# Ingestion Truth Map

**Phase:** SWORD → SHIELD (Pre-Canonical)  
**Authority:** This document governs what enters the pipeline and how confidence accumulates before Hammer review.  
**Status:** RATIFIED

---

## 1. Evidence Classes

### PRICE (Highest Authority)
- Completed sale with transaction ID
- Published price guide value (PriceCharting, GPAnalysis)
- Auction hammer price (realized, not estimate)
- Dealer list price with inventory confirmation

### MEDIA (High Authority, Requires Dissection)
- On-screen ticker data with timestamp
- Lower-third text overlay (chyron)
- Spoken price by identified speaker
- Published transcript with source attribution
- Requires: `media-dissect` v2.1.0 output with confidence ≥ 0.5

### AUCTION (High Authority)
- Lot result with house attribution (Heritage, ComicConnect, etc.)
- Grade + label confirmation from catalog
- Buyer's premium disclosed
- Unsold lots marked explicitly (not inferred)

### STATEMENT (Medium Authority)
- Named source with publication context
- Date of statement required
- Publisher/dealer/grading company official channels only
- Excludes: personal social media, forums, podcasts without transcript

### ABSENCE (Low Authority, High Value)
- No sales in N days (explicit silence signal)
- Delisted from inventory
- Census frozen (no new submissions)
- Requires: timestamp of last positive signal

**Guardrail:** ABSENCE evidence may only be asserted when:
- A monitored source is expected to emit within a known cadence
- The absence window exceeds 2× the historical emission interval

---

## 2. Confidence Accumulation Rules

### Additive Model (Default)
- Each independent source adds confidence
- Base: 0.3 per verified source
- Cap: 0.95 (never 1.0)
- Formula: `min(0.95, 0.3 * source_count)`

### Multiplicative Model (Corroboration)
- Same fact from different evidence classes
- Boost: 1.15× per class crossover
- Example: PRICE + MEDIA = 1.15× base confidence
- Example: PRICE + MEDIA + AUCTION = 1.32× base confidence

### Decay Rules
- Staleness: -0.02 per week without refresh
- Floor: 0.1 (never zero until explicit contradiction)
- Refresh: any new signal resets decay clock
- Decay paused during market closure periods

### Confidence Thresholds
- ≥ 0.7: Eligible for Canonical promotion
- 0.5–0.69: Hold for additional corroboration
- 0.3–0.49: Signal only, no Canonical path
- < 0.3: Noise, discard after 30 days

---

## 3. Conflict Handling

### STALL (Default for High-Value Conflicts)
- Trigger: Two sources with confidence ≥ 0.5 disagree on price > 20%
- Action: Hold both, flag for manual review
- Duration: Until new evidence breaks tie or 7 days elapsed
- Escalation: After 7 days, older source decays, newer holds

### FORK (Variant-Specific)
- Trigger: Same comic, different grades report conflicting data
- Action: Treat as separate equity spines
- No conflict: Each grade is independent truth
- Example: 9.8 price ≠ 9.6 price (not a conflict)
- **Non-Canonical:** Forked branches are non-canonical holding states and must not emit Canonical facts until resolved or discarded

### DISCARD (Clear Loser)
- Trigger: One source confidence < 0.3, other ≥ 0.6
- Action: Low-confidence source discarded immediately
- No stall period
- Logged for audit trail

### SUPERSEDE (Temporal)
- Trigger: Newer authoritative source contradicts older
- Action: Newer replaces older, older archived
- Requires: Same evidence class or higher
- Example: New auction result supersedes old price guide

---

## 4. Non-Ingestion Rules (Filtered at SWORD)

### Structural Failures
- Missing timestamp
- Unidentifiable source
- No price/value attached
- Duplicate of existing signal (within 24h)

### Evidence Class Mismatch
- Statement claiming PRICE authority
- Media without dissection output
- Auction estimate (not hammer price)

### Threshold Failures
- Confidence < 0.3 at source
- Staleness > 90 days without refresh
- Contradicted by 2+ higher-authority sources

---

## 5. Explicit NOPE Cases

### Never Ingest
- Social media speculation (Twitter, Reddit, forums)
- Unsigned podcast statements
- "I heard that..." without attribution
- Price predictions or forecasts
- Dealer asking prices without inventory proof
- eBay listings (asking, not sold)
- Private sale claims without documentation

### Never Trust Alone
- Single anonymous source
- Screenshot without URL/timestamp
- Price from unknown aggregator
- "Market rate" without specifics

### Never Promote to Canonical
- Confidence < 0.7
- Single-source STATEMENT
- ABSENCE without corroborating PRICE silence
- Any signal with active STALL conflict

---

## 6. Media Dissection Integration

### Where Artifacts Plug In
- `media-dissect` v2.1.0 outputs feed SHIELD
- Schema: `shared/offline-schemas/media-dissection-v2.schema.ts`

### Mapping to Evidence Classes
| Dissection Output | Evidence Class | Confidence Base |
|-------------------|----------------|-----------------|
| `ticker_data` | PRICE | 0.4 (requires visual confirmation) |
| `lower_thirds` | MEDIA | 0.35 |
| `segments` (spoken price) | STATEMENT | 0.3 |
| `overlay_correlations` | Corroboration boost | +0.1 per link |

### Confidence Adjustments
- `confidence_calibration.low_confidence_regions`: Reduce base by 0.15
- `overlay_correlations.correlation_confidence > 0.8`: Boost by 0.15
- Speaker identified + lower-third match: Boost by 0.2

### Rejection Criteria
- `schema_version` ≠ "2.1.0": Reject entire output
- No `confidence_calibration` block: Reject
- `segments` empty: Reject

---

## 7. Boundary Enforcement

### SWORD Responsibilities
- Evidence class assignment
- Source verification
- Duplicate detection
- Structural validation
- Timestamp normalization

### SHIELD Responsibilities
- Confidence accumulation
- Conflict detection
- Corroboration scoring
- Stall/fork/discard decisions
- Promotion eligibility flagging

### Neither Touches
- Semantic interpretation (bullish/bearish)
- Price prediction
- Trend analysis
- Entity resolution beyond source ID
- Canonical writes (Hammer only)

---

## Appendix: Decision Flowchart

```
SIGNAL ARRIVES
     │
     ▼
┌─────────────┐
│ Has timestamp? │──NO──▶ DISCARD
└─────────────┘
     │ YES
     ▼
┌─────────────┐
│ Source identified? │──NO──▶ DISCARD
└─────────────┘
     │ YES
     ▼
┌─────────────┐
│ Evidence class │
│ assignable?    │──NO──▶ DISCARD
└─────────────┘
     │ YES
     ▼
┌─────────────┐
│ Confidence │
│ ≥ 0.3?     │──NO──▶ LOG AS NOISE
└─────────────┘
     │ YES
     ▼
┌─────────────┐
│ Conflict with │
│ existing?      │──YES──▶ STALL/FORK/DISCARD
└─────────────┘
     │ NO
     ▼
┌─────────────┐
│ Corroboration │
│ available?     │──YES──▶ BOOST CONFIDENCE
└─────────────┘
     │
     ▼
┌─────────────┐
│ Confidence │
│ ≥ 0.7?     │──NO──▶ HOLD FOR MORE EVIDENCE
└─────────────┘
     │ YES
     ▼
  FLAG FOR HAMMER
```

---

**Last Updated:** 2026-01-16  
**Author:** Architect  
**Status:** RATIFIED
