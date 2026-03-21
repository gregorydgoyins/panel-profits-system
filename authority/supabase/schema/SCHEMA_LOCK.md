SUPABASE SCHEMA LOCK — PANEL PROFITS

This file defines the current acceptable shape of the Supabase schema.

No table may be:
- dropped
- renamed
- repurposed
- dual-used

without an explicit update to this file.

All changes require:
1. Justification
2. Impact analysis
3. Migration plan
4. Rollback plan

This lock exists to prevent silent entropy.

