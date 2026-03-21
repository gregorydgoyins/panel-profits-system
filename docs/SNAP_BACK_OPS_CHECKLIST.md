# PANEL PROFITS — SNAP-BACK OPS CHECKLIST

**Objective:** Restore full operation without redesign, refactor, or reinterpretation  
**Target Time:** ≤ 30 minutes  
**Rule:** If any check fails → STOP

---

## ☐ PHASE 0 — PRECONDITIONS (MUST ALL PASS)

- ☐ Supabase project is unpaused and reachable
- ☐ No pending schema edits anywhere
- ☐ No-Drift Constitution ratified
- ☐ Oracle Versioning & Deprecation Law ratified
- ☐ Replit confirmed read-only (no writes, no inference)

**If any unchecked: STOP**

---

## ☐ PHASE 1 — SCHEMA VERIFICATION (T+0 → T+5)

Verify existence and immutability:

- ☐ oracle_interpretations
- ☐ oracle_narratives
- ☐ oracle_signals

Rules:

- ☐ No ALTER statements
- ☐ No backfills
- ☐ No cleanup

**Pass:** Schemas match ratified definitions exactly  
**Fail:** STOP and log mismatch

---

## ☐ PHASE 2 — VERSION LOCK (T+5 → T+8)

- ☐ Oracle outputs include oracle_version
- ☐ Version format matches `ORACLE_v<MAJOR>.<MINOR>.<PATCH>_<HASH>`
- ☐ Hash matches ratified prompt + schema
- ☐ Old versions remain readable
- ☐ New outputs carry locked version

**Fail:** STOP

---

## ☐ PHASE 3 — PIPELINE REARM (T+8 → T+15)

Activate in strict order:

1. ☐ CANONICAL — read-only validation checks
2. ☐ ORACLE — resume emissions (interpretations, narratives, signals)
3. ☐ RORSCHACH — feeds Oracle only
4. ☐ UI — reads enabled, writes disabled

Rules:

- ☐ No UI before Oracle
- ☐ No Oracle before Canonical

**Fail:** STOP

---

## ☐ PHASE 4 — SIGNAL SANITY CHECK (T+15 → T+20)

Sample new oracle_signals:

- ☐ signal_class ∈ {anomaly, divergence, instability, trust_break}
- ☐ signal_state ∈ {created, confirmed, decayed, invalidated}
- ☐ Legal state transitions only
- ☐ decay_rules present
- ☐ Canonical backing exists

**Fail:** STOP Oracle emission

---

## ☐ PHASE 5 — TIER VISIBILITY VALIDATION (T+20 → T+25)

Across tiers:

- ☐ tier_visibility enforced
- ☐ Higher tiers show more context, not different facts
- ☐ Lower tiers render silence when excluded
- ☐ No previews, no placeholders

**Fail:** STOP affected UI component

---

## ☐ PHASE 6 — UI RENDER CONFIRMATION (T+25 → T+30)

- ☐ Night Owl renders interpretation + narrative verbatim
- ☐ Highest abstraction by tier only
- ☐ PPIB renders signals as events (visual states only)
- ☐ No explanations, predictions, or advice
- ☐ Empty data → empty UI

**Fail:** STOP

---

## ⛔ EMERGENCY ABORT (ANY TIME)

Abort immediately if any occur:

- ☐ UI attempts a write
- ☐ Schema-invalid Oracle output
- ☐ Version hash mismatch
- ☐ Signal without Canonical backing
- ☐ Any system "repairs" missing data

---

## ☐ POST-SNAP (OPTIONAL, NON-BLOCKING)

Allowed:

- ☐ Monitoring
- ☐ Logging
- ☐ Observability dashboards

Forbidden:

- ☐ Schema changes
- ☐ Prompt tweaks
- ☐ Tier reshuffles
- ☐ Signal reinterpretation

---

## FINAL CHECK

- ☐ System LIVE
- ☐ System LOCKED
- ☐ System GOVERNED

**Snap-back restores flow, not freedom.**  
**If Oracle did not say it, the system must not show it.**

— END
