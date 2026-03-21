<!--
PHYSICS VERSION: v1.0
STATUS: FROZEN
AMENDMENT REQUIRED FOR CHANGE
-->

SYSTEM_CANON — Panel Profits

This document defines the permanent operating model of the Panel Profits system.
It is not documentation. It is law.

If this document and the code disagree, the code is wrong.

---

1. Single Source of Truth

Supabase is the sole authoritative data store.

All canonical facts live in Supabase:
- Comics, issues, eras
- Characters, creators, series
- Variants, covers (via storage + manifest)
- Market data, prices, reviews, box office
- Intelligence signals and governance
- Migration and audit ledgers

No other system is allowed to "own" truth.

If Supabase disappeared tomorrow, the system must be reconstructible from:
- Supabase data
- Code
- Pinecone vectors traceable to Supabase source text

---

2. Authority Layers

Supabase — Authority Layer  
Stores canonical facts, source text, governance, audit state.  
Never performs vector math, embeddings, scraping, or inference.

Pinecone — Projection Layer  
Stores vector projections of Supabase text only.  
Not a source of truth.

Indexes:
- 1024-dim: LEGACY, read-only
- 1536-dim: PRIMARY, write-only

Migration rules:
- No vector conversion
- Re-embed from original text only
- No deletion without human approval + ledger verification

Linode — Compute Layer  
Scraping, ingestion, re-embedding only.  
Writes one-way to Supabase.  
No UI. No canonical storage.

Replit — Interface Layer  
Read-only visibility, orchestration, dashboards.  
No silent writes. No autonomous migrations.

---

3. Ledger Doctrine

Ledgers record reality; they never cause it.

vector_migration_ledger:
- Read-only to application code
- Tracks migration intent and verification
- Enables audit and human decision-making

No automation. No backfills. No triggers.

---

4. Hard Boundaries

Forbidden:
- Writing vectors without Supabase source text
- Deleting legacy Pinecone vectors
- Automatic migrations
- Dual-write ambiguity
- Side databases (Neon, CSV truth stores)

Violations are system errors.

---

5. Operating Principle

Supabase decides what exists.
Pinecone decides what is similar.
Linode does work.
Replit shows results.
Ledgers remember.
Humans decide.

This architecture is locked.

---

6. Fund Layer Invariants

**LOCKED INVARIANT: "Funds are policy layers, not pricing engines."**

Funds (Hedge Funds, Index Funds, Mutual Funds, Pooled Vehicles) are containers with behavior.
They do NOT create price. They consume it.

Hard Rules:
- Funds do NOT invent prices — NAV is derived from constituent trading prices only
- Funds do NOT apply decay or volatility — these are pricing engine concerns
- Fees and friction are DECLARED constants, never inferred or computed
- Rebalancing is TICK-BASED and GATED — no Date.now() in canonical logic
- NAV domain is EXPLICIT — always TRADING price domain, never CANONICAL

Price Domain Separation:
- CANONICAL PRICE DOMAIN: Reference truth, tickers, detail pages, cross-asset comparison
- TRADING PRICE DOMAIN: Order execution, Portfolio NAV, P&L, risk exposure

Portfolio NAV MUST use TRADING prices.
This is intentional for gameplay realism.
Canonical prices are reference-only and must not be used for NAV.

Affected Services:
- server/services/hedgeFundService.ts
- server/services/indexFundService.ts
- server/services/mutualFundService.ts
- shared/pricing/pooledVehicleEngine.ts
- client/src/lib/pricing/adapters/fundAdapter.ts

Violations of this invariant are system errors.

---

7. Tick-Based Time System

**LOCKED INVARIANT: "A tick is the atomic unit of market state progression."**

All regime transitions, durations, decay, and path memory are measured in ticks, not wall-clock time.

Hard Rules:
- Only the orchestrator may call advanceTick()
- All components read ticks via getCurrentTick()
- No component may store its own tick counter
- No component may use Date.now() for canonical logic

Canonical decay operates on Δticks only.
Three allowed decay families: Linear, Exponential, Gated.

This prevents time-based exploits and ensures deterministic replay.

---

9. Margin & Liquidation Invariant (LOCKED)

Margin and liquidation logic are constraint-enforcement systems, not pricing engines.

They may ONLY:
- Observe externally resolved trading-domain prices
- Observe positions, equity, NAV, margin requirements
- Enforce policy thresholds
- Trigger forced actions (liquidation)

They must NEVER:
- Invent prices
- Modify prices
- Smooth prices
- Predict prices
- Apply panic / slippage / decay multipliers
- Call any pricing helper or valuation logic

Price flow is one-way only:
Prices → Positions → Equity → Margin Status → Liquidation Actions

Never the reverse.

Liquidation semantics:
- Liquidation decides what to sell, not what it's worth
- Uses current trading prices only (externally resolved)
- Liquidation order is explicit and deterministic
- No "just enough to pass" floating logic unless declared

Tick determinism:
- Margin checks occur at discrete ticks
- Margin violations are state transitions with violationTick
- Liquidation executes at a specific tick using a single price snapshot
- Date fields are informational metadata only, not canonical for logic

---

10. Exposure Semantics Invariant (LOCKED)

Exposures are claims, not assets. They never price themselves.

An exposure is a structured claim on underlying components (comics, issues, appearances).
It exists in claim-space (weights + references), NOT in dollar-space.

CLAIM-SPACE (what exposures own):
- Canonical name (e.g., "Spider-Man", "Avengers", "Wakanda")
- Exposure type (hero, team, location, artifact, etc.)
- Components with weights (references to underlying assets)
- Coverage tier (derived from component count)
- Confidence factors (computed from component health)

USD-SPACE (what exposures DO NOT own):
- Prices (never stored on exposure)
- NAV (derived from external price oracle)
- Volatility (computed from price history, not exposure)
- Spreads (market microstructure, not exposure)

Price flow is one-way only:
External Prices → Component Prices → Weight Matrix → Aggregate Value

Never the reverse.

Exposures must NEVER:
- Compute their own price
- Store a "spot price" or "total value" as intrinsic property
- Parse prices from rationale strings
- Call pricing helpers or valuation logic
- Modify or smooth component prices

Exposures may ONLY:
- Define claim structure (type, components, weights)
- Reference external price snapshots by ID
- Derive aggregate value from externally resolved component prices
- Report confidence based on component health

Valuation snapshots:
- Must include price_source_tick (oracle snapshot reference)
- Must store component_price_inputs (not compute them)
- aggregate_value_usd is DERIVED, not intrinsic
- UI displays aggregate_value_usd + confidence, never "exposure price"

This ensures exposures remain pure claim definitions while all pricing
flows through the canonical pricing oracle.

---

11. Impact Scaling Invariant (LOCKED)

**LOCKED INVARIANT: "Confidence, dominance, and attenuation scale impact, not price."**

Impact scalers operate AFTER pricing and AFTER exposure aggregation.
They determine how much a value matters, never what it is worth.

THE SEPARATION:

PRICING DOMAIN (upstream, frozen):
- Oracle-resolved prices (canonical or trading)
- Component weights (claim-space)
- Aggregate values (USD-space, derived)

IMPACT DOMAIN (this layer):
- Confidence scores (how much to trust)
- Dominance weights (relative importance)
- Regime attenuation (environmental dampening)

These are multiplicative scaling factors on IMPACT, not on PRICE.

CONFIDENCE SCORING:

Confidence measures oracle reliability, not asset quality.

Sources of confidence degradation:
- Stale prices (time since last oracle update)
- Sparse components (few data points in exposure)
- High volatility (unstable price history)
- Data gaps (missing price history periods)

Confidence = f(freshness, coverage, stability, completeness)

Confidence NEVER modifies price. It modifies:
- Display emphasis (opacity, prominence)
- Margin haircuts (increase requirements on low-confidence)
- Exposure limits (reduce allowed concentration)
- Risk aggregation weights (discount contribution to totals)

DOMINANCE WEIGHTING:

Dominance measures relative importance within a portfolio or aggregate.

Dominance = position_value / total_portfolio_value

Dominance affects:
- Concentration limit triggers
- Correlation load contributions
- Stress scenario impact allocation
- Crowding penalties

Dominance NEVER scales the price itself. It scales the CONSEQUENCE
of that position's price movements.

REGIME ATTENUATION:

Regime multipliers dampen or amplify impact based on market state.

Regime states: DEEP, NORMAL, THIN, STRESSED, LOCKED

Attenuation affects:
- Execution probability (not price)
- Time-to-clear (not price)
- Spread widening (trading cost, not asset value)
- Queue priority (order processing, not valuation)

Attenuation NEVER changes what something is worth.
It changes what happens when you try to trade it.

COMPOSITION RULES:

Impact scalers compose multiplicatively:

effective_impact = base_impact × confidence × dominance × attenuation

Where:
- base_impact = aggregate_value_usd (from exposure layer)
- confidence ∈ [0, 1] (oracle reliability)
- dominance ∈ [0, 1] (portfolio share)
- attenuation ∈ (0, ∞) (regime dampening/amplification)

Order of application:
1. Price → aggregated by exposure layer
2. Aggregate value → scaled by confidence
3. Confident value → weighted by dominance
4. Dominant value → attenuated by regime

HARD RULES:

Impact scalers must NEVER:
- Modify canonical prices
- Modify trading prices
- Compute new prices from scaled values
- Store scaled values as "prices"
- Feed back into pricing pipeline

Impact scalers may ONLY:
- Read prices from upstream (exposure aggregates)
- Compute scaling factors from metadata
- Apply multiplicative factors to impact calculations
- Feed into constraint/risk systems (margin, limits, stress)

DOWNSTREAM CONSUMERS:

Constraint systems consume impact-scaled values:
- Margin requirements use confidence-adjusted exposure
- Concentration limits use dominance-weighted positions
- Stress testing uses regime-attenuated scenarios
- Liquidation priority uses composite impact scores

None of these consumers ever see "modified prices."
They see impact-scaled values clearly labeled as such.

TYPE SIGNATURES:

```typescript
interface ImpactScaledValue {
  base_value_usd: number;        // From exposure aggregate
  confidence: number;            // Oracle reliability [0,1]
  dominance: number;             // Portfolio share [0,1]
  regime_attenuation: number;    // Current regime factor
  effective_impact: number;      // base × confidence × dominance × attenuation
  computation_tick: number;      // When this was computed
}
```

This separation ensures prices remain canonical truth while
downstream systems can weight, discount, and scale their impact
for risk management purposes.
