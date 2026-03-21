# Panel Profits — ONE RING PROMPT (Binding)

This document is the single authoritative reference for all code, all agents, all future systems.
If any code contradicts this document, the code is wrong.

## Non-Negotiable Global Invariants

1. **All value originates from primary comic equity**
2. **Primary comic equity is anchored to CGC 9.8 Universal FMV**
3. **No asset may invent value**
4. **No asset may reference an asset at the same or higher layer**
5. **All non-equity assets are derivative or composite**
6. **Execution costs never modify value** (applied POST_EQUITY_PRE_WAV only)
7. **Historical values are immutable** (append-only, no overwrites)
8. **Confidence annotates value, never alters it**

Violation of any invariant = invalid asset. No exceptions. No "temporary" bypass.

## Asset Layers (Directional, One-Way)

```
L0 — PRIMARY EQUITY        (Comic Issue — the ONLY source of P₀)
L1 — EQUITY SUBTYPE         (Key Issue, Variant, Original Art — inherits P₀)
L2 — COMPOSITE / EXPOSURE   (Character, Team, Location — weighted sum of L0/L1)
L3 — FUND / BASKET          (Holds composites or equities — does not define value)
L4 — INDEX                  (Measures — never holds, never trades directly)
L5 — CREDIT / DEBT          (Claims on cashflow — references L2/L3 only)
L6 — DERIVATIVE             (Price movement contracts — never references L6)
L7 — SWAP / STRUCTURED      (Risk exchanges — references L5/L6 only)
```

Value flows DOWNWARD ONLY. No asset may reference upward or laterally.

## The Rule That Prevents 90% of Damage

"Before writing formulas, you must classify the asset.
If you don't know what layer it lives on, you are not allowed to price it."

## Daemon Contracts (Frozen)

- **Sword**: INSERT raw_claims ONLY. Cannot touch canon tables.
- **Shield**: READ raw_claims, WRITE normalized_claims. Cannot touch canon tables.
- **Hammer**: READ normalized_claims, INSERT into canon tables. NO UPDATE, NO DELETE.
- **Oracle**: READ canon tables ONLY. WRITE oracle_annotations. Cannot influence pricing.

## What This Ontology Is

- A closed set of asset classifications
- An enforcement framework with CI, DB, and type-level physics
- A directional value graph that cannot be circumvented

## What This Ontology Is NOT

- A suggestion
- A "starting point" for interpretation
- A flexible framework that accommodates "close enough"

If an asset does not fit this ontology, it does not exist.
