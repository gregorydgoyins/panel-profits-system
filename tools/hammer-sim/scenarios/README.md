# Hammer Simulation Scenarios

## Overview

Stress-test fixtures for Hammer v2. Each scenario contains static payloads that simulate specific market conditions.

**Phase:** Pre-Canonical  
**Coupling:** None (disk-only, no Supabase/Oracle)  
**Execution:** Offline

---

## Scenario Registry

### Market Condition Scenarios
| File | Stress Type | Expected Approval Rate |
|------|-------------|------------------------|
| `thin-market.json` | LIQUIDITY_THIN | 30-50% |
| `hype-spike.json` | VOLATILITY_SPIKE | 40-60% |
| `silent-crash.json` | SILENT_DETERIORATION | 50-70% |
| `media-heavy.json` | SIGNAL_IMBALANCE | 25-45% |
| `delayed-confirmation.json` | TEMPORAL_UNCERTAINTY | 35-55% |

### Ingestion Law Scenarios
| File | Stress Type | Expected Approval Rate |
|------|-------------|------------------------|
| `forked-truth.json` | FORK_CONFLICT | 20-40% |
| `stall-then-resolve.json` | STALL_LIFECYCLE | 40-60% |
| `false-absence.json` | ABSENCE_GUARDRAIL | 15-30% |

---

## Schema

Each scenario file follows this structure:

```json
{
  "_scenario": {
    "name": "Human-readable name",
    "description": "What this tests",
    "version": "1.0.0",
    "stress_type": "ENUM_TYPE",
    "expected_behavior": {
      "approval_rate": "range%",
      "primary_rejections": ["REASON_CODE_1", "REASON_CODE_2"],
      "notes": "What Hammer should do"
    }
  },
  "payloads": [
    {
      "source": "unique-identifier",
      "source_type": "auction|price_guide|video|statement|...",
      "captured_at": "ISO-8601 timestamp",
      "raw_content": { ... },
      "source_url": "optional",
      "metadata": { ... }
    }
  ]
}
```

---

## Usage

```bash
# Run specific scenario
npx tsx tools/hammer-sim/index.ts --scenario thin-market

# Run all scenarios
npx tsx tools/hammer-sim/index.ts --all-scenarios

# Output to file
npx tsx tools/hammer-sim/index.ts --scenario hype-spike --output data/offline/reports/
```

---

## Scenario Details

### thin-market.json
Tests low-liquidity conditions:
- Unsold auction lots
- Stale price data (90+ days)
- Absence signals (delisting, census freeze)
- Wide bid/ask spreads
- Delayed confirmations

### hype-spike.json
Tests media-driven volatility:
- Movie announcement cascade
- Social media speculation (should reject)
- Rapid successive sales
- Conflicting valuations
- Contagion detection

### silent-crash.json
Tests gradual market deterioration:
- Consecutive auction failures
- Dealer bulk delistings
- Grading submission decline
- Spread widening
- Volume collapse
- Absence confirmation

### media-heavy.json
Tests signal imbalance:
- High video/podcast mention volume
- Sparse transaction data
- Media dissection outputs
- Lower-third price claims
- Ticker data from overlays
- Price guide lag

### delayed-confirmation.json
Tests temporal uncertainty:
- Pending confirmations at deadline
- Extended payment periods
- Disputed transactions
- Relisted after non-payment
- Cross-source timing conflicts
- Media reporting before confirmation

---

## Ingestion Law Scenarios

### forked-truth.json
Tests FORK handling per ARCHITECTURE.ingestion-truth.md:
- AUCTION vs STATEMENT price conflicts
- Same asset divergence triggering FORK
- Grade variants (no conflict by design)
- Fork resolution via corroboration
- Non-canonical holding state enforcement
- Premature Canonical emission rejection

### stall-then-resolve.json
Tests full STALL lifecycle:
- Price guide vs auction price divergence > 20%
- STALL trigger with deadline tracking
- Day-over-day hold status
- Corroboration arriving mid-stall
- Confidence boost via class crossover (1.15×)
- Resolution and Canonical promotion
- 7-day decay timeout fallback

### false-absence.json
Tests ABSENCE guardrail enforcement:
- Valid absence (> 2× emission interval)
- Premature assertion rejection
- No-cadence source rejection
- Edge case: exactly 2× (must exceed)
- Absence without PRICE corroboration
- Absence with PRICE silence = Canonical eligible
- Census freeze as valid absence
- Speculative silence claims rejected

---

## Adding New Scenarios

1. Create `{scenario-name}.json` in this directory
2. Include `_scenario` metadata block
3. Ensure payloads match expected schema
4. Document expected behavior
5. Run Hammer sim to validate

---

**Last Updated:** 2026-01-16  
**Version:** 1.1.0  
**Ingestion Law:** ARCHITECTURE.ingestion-truth.md (RATIFIED)
