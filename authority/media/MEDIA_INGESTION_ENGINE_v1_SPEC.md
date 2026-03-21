===============================================================================
MEDIA INGESTION ENGINE v1 — SPECIFICATION ONLY
===============================================================================

STATUS: DEFINED, NOT IMPLEMENTED
INGESTION STATUS: FROZEN UNTIL ENGINE EXISTS

PURPOSE
-------
Define the rules under which media may enter the system.

This engine does NOT exist yet.
This document prevents ad-hoc ingestion.

SCOPE
-----
Media types:
• Covers
• Promotional art
• Movie stills
• Trailers (metadata only)
• External image references

NON-GOALS
---------
• No uploads without provenance
• No duplicate files
• No silent overwrites
• No background scraping

REQUIREMENTS
------------
• Idempotent ingestion
• Content-hash-based deduplication
• Source attribution required
• Supabase Storage is authoritative
• Filenames are NOT canonical — hashes are

FLOW (FUTURE)
-------------
Source → Validation → Dedup → Storage → Supabase record → Optional embedding

UNFREEZE CONDITIONS
-------------------
• Engine implementation
• Provenance model
• Storage bucket policy
• Human approval

===============================================================================
