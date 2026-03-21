# PANEL PROFITS — SNAP-BACK PROTOCOL
## Supabase Resume

**Status:** Binding  
**Objective:** Restore full operation without redesign, refactor, or reinterpretation  
**Target Time:** ≤ 30 minutes

---

## PHASE 0 — PRECONDITIONS (NO EXCEPTIONS)

Proceed only if all are true:

- [ ] Supabase project is unpaused and reachable
- [ ] No schema edits are pending
- [ ] Oracle Versioning & Deprecation Law is ratified
- [ ] No-Drift Constitution is ratified
- [ ] Replit is in read-only mode

**If any precondition fails: STOP.**

---

## PHASE 1 — SCHEMA VERIFICATION (T+0 to T+5)

**Action:**  
Verify existence and immutability of:
- `oracle_interpretations`
- `oracle_narratives`
- `oracle_signals`

**Rules:**
- No ALTERs
- No backfills
- No data cleanup

**Pass Criteria:**  
Schemas match ratified definitions exactly.

**Fail Action:**  
STOP. Log mismatch. Do not "fix forward."

---

## PHASE 2 — VERSION LOCK (T+5 to T+8)

**Action:**  
Confirm Oracle emits:
```
oracle_version = ORACLE_v<MAJOR>.<MINOR>.<PATCH>_<HASH>
```

Confirm hash matches ratified prompt + schema.

**Rules:**
- No silent edits
- No partial rollouts

**Pass Criteria:**
- New outputs carry the locked version
- Old outputs remain readable

---

## PHASE 3 — PIPELINE REARM (T+8 to T+15)

**Order of Activation (Strict):**

1. **CANONICAL**
   - Read-only validation checks only

2. **ORACLE**
   - Resume emission of interpretations, narratives, signals
   - Rorschach feeds Oracle only (no UI exposure)

3. **UI**
   - Re-enable reads
   - No writes
   - No inference

**Rules:**
- Do not activate UI before Oracle
- Do not activate Oracle before Canonical

**Pass Criteria:**
- Fresh Oracle rows appear with correct versioning
- No write attempts from UI

---

## PHASE 4 — SIGNAL SANITY CHECK (T+15 to T+20)

**Action:**  
Observe new `oracle_signals`.

**Checks:**
- Valid `signal_class` only
- Legal `signal_state` only
- No illegal transitions
- Proper `decay_rules` present

**Rules:**
- No manual intervention
- No reclassification

**Fail Action:**  
STOP Oracle emission. Investigate upstream only.

---

## PHASE 5 — TIER VISIBILITY VALIDATION (T+20 to T+25)

**Action:**  
Sample across tiers.

**Checks:**
- `tier_visibility` respected
- Higher tiers show more context, not different facts
- Lower tiers render silence where excluded

**Rules:**
- No "upgrade previews"
- No placeholders

**Fail Action:**  
STOP UI rendering for affected component.

---

## PHASE 6 — UI RENDER CONFIRMATION (T+25 to T+30)

**Action:**  
Verify:
- Night Owl renders interpretations + narratives verbatim
- PPIB renders signals as events with visual-only states

**Rules:**
- No copy edits
- No summarization
- No tooltips that explain meaning

**Pass Criteria:**
- UI reflects Oracle exactly
- Empty data → empty UI

---

## EMERGENCY ABORT CONDITIONS (ANY TIME)

Immediately halt if any of the following occur:

- UI attempts to write
- Oracle emits schema-invalid rows
- Version hash mismatch
- Signal appears without Canonical backing
- Any system "fixes" missing data

---

## POST-SNAP STABILIZATION (OPTIONAL, NON-BLOCKING)

**Allowed after successful snap-back:**
- Monitoring
- Logging
- Observability dashboards

**Forbidden:**
- Schema changes
- Prompt tweaks
- Tier reshuffles
- Signal reinterpretation

---

## FINAL LAW

**Snap-back restores flow, not freedom.**  
**Nothing new is decided during recovery.**
