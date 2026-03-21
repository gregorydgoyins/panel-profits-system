VECTOR MIGRATION LEDGER — HARD BOUNDARY

This directory exists to make migration state explicit without executing it.

Rules:
- No cron jobs
- No background workers
- No Pinecone writes
- No deletions
- No auto-migrations

Any migration requires:
1. Verified source text in Supabase
2. Explicit human action
3. Ledger update by a human or admin tool
4. Separate approval for any retirement

If you are adding logic here, stop.
