# Panel Profits — Expected Runtime Errors

This document lists **expected errors** that should NOT be "fixed" by adding mock data, fallbacks, or workarounds.

---

## Database Errors

### "Tenant not found" / Connection errors
**Cause:** Supabase project is paused due to billing  
**Action:** Resume Supabase billing. Follow `SNAP_BACK_OPS_CHECKLIST.md`  
**DO NOT:** Add retry logic, mock data, or error suppression

### "self-signed certificate in certificate chain"
**Cause:** Direct PG connection unavailable (Supabase pooler limitation)  
**Action:** Expected when using Supabase REST API only  
**DO NOT:** Attempt to fix SSL configuration

---

## UI Errors

### "Awaiting data feed..." in StockOnlyTicker
**Cause:** Backend cannot reach Supabase or oracle_signals is empty  
**Action:** This is correct behavior. System renders silence when Oracle has no data  
**DO NOT:** Add placeholder data or loading spinners

### Empty NightOwl / PPIB components
**Cause:** Oracle tables (oracle_interpretations, oracle_narratives, oracle_signals) are empty  
**Action:** Wait for Hammer daemon to populate data  
**DO NOT:** Add mock data, placeholder text, or "coming soon" messages

---

## The No-Drift Rule

Per the **No-Drift Constitution**:

> "If Oracle did not say it, the system must not show it."

Empty data = empty UI. This is **correct behavior**.

Any "fix" that displays content not emitted by Oracle violates constitutional law and must be rejected.

---

## File Classification

The following files are **CONSTITUTIONAL** and require architect approval to modify:

- `client/src/lib/oracleTypes.ts` — Schema types
- `client/src/lib/oracleReaders.ts` — Runtime validators
- `client/src/components/oracle/NightOwl.tsx` — Interpretation renderer
- `client/src/components/oracle/PPIB.tsx` — Signal renderer

---

## See Also

- `docs/NO_DRIFT_CONSTITUTION.md`
- `docs/SNAP_BACK_PROTOCOL.md`
- `docs/SNAP_BACK_OPS_CHECKLIST.md`
