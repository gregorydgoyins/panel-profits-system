SYSTEM_MEDIA_CANON — Panel Profits Media Ingestion

This document defines the permanent rules for media ingestion.

This file is immutable once written.

---

1. Canonical Media Storage

All media metadata lives in Supabase.
All binaries live in Supabase Storage.

CSV files, JSON files, and scraped artifacts are temporary
until ingested into Supabase.

Linode may retain archives, but they are never authoritative.

---

2. Ingestion Rules

Ingestion is explicit.
Ingestion is logged.
Ingestion is reversible.

No daemon may ingest silently.
No script may ingest without human execution.

---

3. Deduplication & Provenance

All ingested records must:
- Have a source identifier
- Have a provenance field
- Be traceable to original files

---

4. Media Is Not Intelligence

Media ingestion does not:
- Assign truth tiers
- Generate narratives
- Produce signals
- Trigger embeddings automatically

Those are separate systems.

---

5. Operating Principle

Media is collected once.
Media is verified once.
Media becomes boring forever.

This canon is locked.
