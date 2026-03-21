# Offline Tooling Architecture

## Tool Registry

| Tool | Phase | Input | Output | When |
|------|-------|-------|--------|------|
| `ingest-validator` | Pre-Canonical | Unknown payload | ValidationResult + reason code | Offline |
| `media-dissect` | Pre-Canonical | Transcript file | MediaDissectionOutput JSON | Offline |
| `ingest-scrapers` | Pre-Canonical | Target URL | ScrapeOutput JSON | Offline |
| `hammer-sim` | Hammer | JSON fixtures | HammerStats report | Offline |
| `signal-sim` | Hammer | None (self-test) | SimulationResult report | Offline |
| `verify_oracle_schema` | Recovery | Schema definitions | SchemaCheck report | Snap-Back |
| `verify_oracle_version` | Recovery | Version pattern | VersionCheck report | Snap-Back |
| `snapback_preflight.sh` | Recovery | None | Checklist output | Snap-Back |

---

## media-dissect v2.1.0 (FROZEN)

**Phase:** Pre-Canonical  
**Schema:** `shared/offline-schemas/media-dissection-v2.schema.ts`  
**Tag:** `media-dissect-v2.1.0-final`

### Inputs
- Transcript file (`.txt`) with timestamp markers
- Supported formats: `[MM:SS]`, `[HH:MM:SS]`, speaker prefixes, overlay markers

### Outputs
| Field | Type | Description |
|-------|------|-------------|
| `segments` | MediaSegment[] | Timestamped text with speaker/confidence |
| `scene_changes` | SceneChange[] | Hard cuts, fades, topic shifts |
| `lower_thirds` | LowerThird[] | Chyrons, titles, locations, stats |
| `ticker_data` | TickerData[] | Symbols, prices, direction |
| `speaker_profiles` | SpeakerProfile[] | Aggregated speaker metrics |
| `confidence_calibration` | ConfidenceCalibration | Decay tracking, low-conf regions |
| `overlay_correlations` | OverlayCorrelation[] | Speaker ↔ overlay linkage |
| `schema_version` | string | "2.1.0" |

### Thresholds (Locked)
```typescript
CONFIDENCE_THRESHOLDS = {
  LOW_CONFIDENCE_CUTOFF: 0.5,
  DECAY_CONCERN_RATE: 0.02,
  MIN_REGION_DURATION_SEC: 5
}

OVERLAY_CORRELATION_THRESHOLDS = {
  MIN_OVERLAP_MS: 500,
  HIGH_CORRELATION_OVERLAP_MS: 3000,
  CORRELATION_CONFIDENCE_BOOST: 0.15
}
```

### What This Unlocks (Post Snap-Back)
- Higher trust weighting for media-derived Canonical facts
- Faster corroboration across sources (speaker ↔ overlay ↔ ticker)
- Cleaner anomaly detection upstream
- Fewer false positives entering Hammer

### Boundaries (Enforced)
- No semantic labeling (bullish/bearish)
- No entity resolution
- No persistence to Supabase
- No coupling to Hammer/Oracle
- Disk-only outputs

---

## Directory Map

```
tools/
├── ingest-validator/   Pre-Canonical: Shape validation + reason codes
├── media-dissect/      Pre-Canonical: Timestamp/speaker/sentiment extraction
├── ingest-scrapers/    Pre-Canonical: Source enumeration + raw capture
├── hammer-sim/         Hammer: Offline stress testing
│   └── scenarios/      Stress-test fixture packs
├── signal-sim/         Hammer: State machine verification
└── snapback/           Recovery: Inert verification scripts

shared/
└── offline-schemas/    Contracts: reason-codes.ts, signal-states.ts

data/
├── fixtures/           Input: Test payloads for Hammer
└── offline/
    ├── media/          Output: Dissection artifacts
    ├── scrapes/        Output: Raw captures
    └── reports/        Output: Simulation reports
```

---

## hammer-sim Scenarios v1.0.0

**Phase:** Hammer  
**Location:** `tools/hammer-sim/scenarios/`  
**Coupling:** None (disk-only)  
**Status:** Stress-certified (Market + Ingestion Law scenarios)

### Scenario Registry

**Market Condition Scenarios:**
| File | Stress Type | Expected Approval |
|------|-------------|-------------------|
| `thin-market.json` | LIQUIDITY_THIN | 30-50% |
| `hype-spike.json` | VOLATILITY_SPIKE | 40-60% |
| `silent-crash.json` | SILENT_DETERIORATION | 50-70% |
| `media-heavy.json` | SIGNAL_IMBALANCE | 25-45% |
| `delayed-confirmation.json` | TEMPORAL_UNCERTAINTY | 35-55% |

**Ingestion Law Scenarios (per ARCHITECTURE.ingestion-truth.md):**
| File | Stress Type | Expected Approval |
|------|-------------|-------------------|
| `forked-truth.json` | FORK_CONFLICT | 20-40% |
| `stall-then-resolve.json` | STALL_LIFECYCLE | 40-60% |
| `false-absence.json` | ABSENCE_GUARDRAIL | 15-30% |

### What Each Tests

- **thin-market**: Sparse data, absence signals, wide spreads, delayed confirmations
- **hype-spike**: Media-driven volatility, social noise rejection, conflicting valuations
- **silent-crash**: Gradual deterioration, auction failures, volume collapse, contagion
- **media-heavy**: High media volume with sparse transactions, corroboration requirements
- **delayed-confirmation**: Temporal uncertainty, pending/disputed/partial confirmations
- **forked-truth**: AUCTION vs STATEMENT conflicts, non-canonical holding states, fork resolution
- **stall-then-resolve**: Full STALL lifecycle, corroboration boost, 7-day timeout, Canonical promotion
- **false-absence**: ABSENCE guardrail (2× interval), premature rejection, no-cadence rejection

### Usage
```bash
npx tsx tools/hammer-sim/index.ts --scenario thin-market
```

## Execution Rules

- **Offline tools**: Run anytime, no database required
- **Recovery tools**: Run ONLY during Snap-Back Protocol
- **All outputs**: Disk only, never persisted to Supabase
- **No tool touches**: Oracle, Canonical, or UI

## Test Status

| Tool | Tests | Status |
|------|-------|--------|
| signal-sim | 26/26 | PASS |
| hammer-sim | 10 payloads | 50% approval |
| ingest-validator | 5 cases | PASS |
| media-dissect v2.1.0 | Sample + v2.1 features | FROZEN |
| ingest-scrapers | 13 targets | 12 enabled |

---

## Freeze Log

| Tool | Version | Date | Commit |
|------|---------|------|--------|
| media-dissect | v2.1.0-final | 2026-01-15 | a6442d4 |
