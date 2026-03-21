===============================================================================
SUPABASE SCHEMA ALIGNMENT PLAN
===============================================================================

STATUS: NOT STARTED

This document tracks alignment between:
- Actual Supabase schema
- Authority manifests
- SYSTEM_CANON.md

NO schema changes may occur until this plan is completed.

Planned Steps:
1. Column audit (nullability, naming, types)
2. Foreign key verification
3. Index normalization
4. Naming consistency (singular/plural, tense)
5. Removal of deprecated tables (explicit list only)

Rules:
• No table drops without human approval
• No silent column changes
• All changes must be replayable
• Alignment is additive-first, destructive-last

===============================================================================
