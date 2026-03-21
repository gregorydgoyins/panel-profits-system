# PPIB SIGNAL LIFECYCLE
## Formal State Machine

**Status:** Binding  
**Scope:** Oracle → UI  
**Owner:** Oracle

---

## I. SIGNAL IDENTITY

A PPIB signal is:
- A machine-readable event
- Emitted by Oracle
- Backed by Canonical evidence
- Stateless outside its lifecycle

Signals are not content.  
Signals are not advice.

---

## II. SIGNAL CLASSES (EXHAUSTIVE)

Signals may be only one of:

| Class | Description |
|-------|-------------|
| `anomaly` | Single-point oddity |
| `divergence` | Pattern deviation |
| `instability` | Volatility state |
| `trust_break` | Confidence collapse |

**No additions without constitutional amendment.**

---

## III. STATES (FINITE)

A signal exists in exactly one state at all times:

- `created`
- `confirmed`
- `decayed`
- `invalidated`

**No other states are permitted.**

---

## IV. STATE TRANSITIONS (LEGAL ONLY)

### 1. `created`

**Entry Conditions:**
- Canonical threshold crossed
- OR Rorschach divergence accepted by Oracle
- Confidence < confirmation threshold

**Behavior:**
- Visible
- Low persistence
- Subject to rapid decay

### 2. `confirmed`

**Entry Conditions:**
- Reinforced by additional Canonical evidence
- OR sustained persistence over time
- Confidence ≥ confirmation threshold

**Behavior:**
- Stable
- Fully visible by tier
- Stronger visual weight

### 3. `decayed`

**Entry Conditions:**
- No reinforcing evidence within decay window
- Canonical state normalizes

**Behavior:**
- Still visible
- De-emphasized
- No longer attention-dominant

**Decay is not invalidation.**

### 4. `invalidated`

**Entry Conditions:**
- Canonical evidence disproves trigger
- OR upstream Canonical correction

**Behavior:**
- Archived
- Struck-through
- Never escalates again

**Invalidation is terminal.**

---

## V. ILLEGAL TRANSITIONS

The following are forbidden:

- `created → invalidated` (without Canonical reversal)
- `decayed → confirmed`
- `invalidated → any state`

Any backward transition except:
- `created → confirmed`
- `created → decayed`

---

## VI. UI BINDING (NON-NEGOTIABLE)

UI may represent state visually only:

| State | Visual Treatment |
|-------|------------------|
| `created` | Pulse |
| `confirmed` | Solid |
| `decayed` | Fade |
| `invalidated` | Strike / Archive |

UI must not:
- Explain transitions
- Predict outcomes
- Suggest action

---

## VII. SILENCE RULE

If a signal cannot be confidently classified:

**It must not exist.**

No speculative signals.

---

## VIII. FINAL CLAUSE

**Signals indicate attention, not instruction.**
