# Snap-Back Protocol — Dry-Run Verification Reference

## Verification Points

### Where to check `oracle_version`
- `oracle_interpretations.oracle_version` column
- `oracle_narratives.oracle_version` column
- `oracle_signals.oracle_version` column
- UI: `data-oracle-version` attribute on rendered elements

### Which logs confirm Oracle emission resumed
- Backend: No "Tenant not found" errors
- Backend: Supabase queries returning rows
- Console: No "ORACLE SHAPE VIOLATION" errors
- Console: No "ORACLE DATA ABSENT" warnings

### Which daemon logs must appear before UI shows content
- SWORD: Canonical data validated
- SHIELD: Data integrity confirmed
- HAMMER: Approved for consumption
- ORACLE: Emissions active

---

## Expected UI State Until Snap-Back

| Component | State |
|-----------|-------|
| Night Owl | Blank |
| PPIB | Blank |
| StockTicker | "Awaiting data feed..." or error |
| Oracle pages | Empty |

---

## Red Flags (Abort Immediately)

- UI renders content while Supabase is paused
- `oracle_version` missing from emitted rows
- Signals exist without Canonical backing
- Version hash mismatch
- Any system "repairs" missing data

---

## Quick Verification Commands

```sql
-- Check oracle tables have data
SELECT COUNT(*) FROM oracle_interpretations;
SELECT COUNT(*) FROM oracle_narratives;
SELECT COUNT(*) FROM oracle_signals;

-- Check version consistency
SELECT DISTINCT oracle_version FROM oracle_interpretations;
SELECT DISTINCT oracle_version FROM oracle_narratives;
SELECT DISTINCT oracle_version FROM oracle_signals;

-- Check signal states are valid
SELECT signal_state, COUNT(*) 
FROM oracle_signals 
GROUP BY signal_state;
```

---

## See Also

- `docs/SNAP_BACK_OPS_CHECKLIST.md` — Full execution checklist
- `docs/NO_DRIFT_CONSTITUTION.md` — Governance rules
- `docs/README.runtime.md` — Expected errors
