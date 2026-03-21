# RORSCHACH CONTRACT
## Divergence Detection Only

**Status:** Binding  
**Scope:** Oracle-adjacent, read-only  
**Authority:** Subordinate to Oracle, Subordinate to Canonical

---

## I. SOLE PURPOSE

Rorschach exists for one reason only:

**To detect divergence between expected Canonical patterns and observed Canonical outcomes.**

Rorschach does not interpret meaning.  
Rorschach does not generate narrative.  
Rorschach does not emit signals directly to the UI.

---

## II. INPUT AUTHORITY

Rorschach may read only from:
- CANONICAL state (current)
- CANONICAL state (historical)
- HAMMER outputs already canonized

Rorschach must never:
- Read raw ingestion payloads
- Read Oracle outputs
- Read UI state
- Read user behavior

---

## III. DEFINITION OF DIVERGENCE

A divergence exists only when:

> A Canonical outcome deviates materially from the statistically expected trajectory implied by prior Canonical state.

Divergence may be:
- **Temporal** (timing mismatch)
- **Directional** (inverse movement)
- **Magnitude-based** (overshoot / undershoot)
- **Structural** (relationship breakdown)

Divergence is not:
- An anomaly (single-point oddity)
- A prediction
- A judgment
- A cause

---

## IV. OUTPUT CONTRACT

Rorschach emits exactly one artifact:

```json
{
  "canonical_ref_id": "uuid",
  "canonical_type": "asset | creator | publisher | market_state",
  "divergence_type": "temporal | directional | magnitude | structural",
  "divergence_score": 0.00,
  "supporting_canonical_refs": ["uuid", "uuid"],
  "detected_at": "timestamp"
}
```

Nothing else.

No prose.  
No recommendation.  
No urgency language.

---

## V. DOWNSTREAM BEHAVIOR

Rorschach outputs are inputs to Oracle only.

Oracle may choose to:
- Ignore
- Corroborate
- Escalate into a divergence signal

**Rorschach cannot escalate itself.**

---

## VI. PROHIBITIONS

Rorschach must never:
- Emit narratives
- Emit interpretations
- Assign tiers
- Trigger UI behavior
- Speak to users
- Explain causality

**Rorschach is a sensor, not a voice.**

---

## VII. FAILURE MODE

If Rorschach confidence < threshold:

**Emit nothing.**

Silence is correct.

---

## VIII. FINAL CLAUSE

**Rorschach detects difference, not meaning.**
