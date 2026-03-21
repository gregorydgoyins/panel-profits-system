#!/usr/bin/env bash
set -euo pipefail

echo "=== PANEL PROFITS :: GUARDS + SCHEMA + MEDIA SPEC ==="

ROOT="$(pwd)"
AUTH_DIR="authority"
SUPA_DIR="$AUTH_DIR/supabase"
MANIFEST_DIR="$SUPA_DIR/manifests"
GUARD_DIR="_system_guards"
MEDIA_DIR="$AUTH_DIR/media"
SCHEMA_DIR="$SUPA_DIR/schema_alignment"

############################################
# 1. RUN BOUNDARY GUARDS AGAINST MANIFESTS
############################################

echo "→ Verifying manifests exist…"

for f in \
  "$MANIFEST_DIR/content_tables.json" \
  "$MANIFEST_DIR/intelligence_tables.txt" \
  "$MANIFEST_DIR/market_tables.txt"; do
  [[ -f "$f" ]] || { echo "❌ Missing manifest: $f"; exit 1; }
done

echo "✓ All manifests present"

echo "→ Checking for authority overlap…"

CONTENT_TABLES=$(grep -o '"[^"]*"' "$MANIFEST_DIR/content_tables.json" | tr -d '"')
INTELLIGENCE_TABLES=$(cat "$MANIFEST_DIR/intelligence_tables.txt")
MARKET_TABLES=$(cat "$MANIFEST_DIR/market_tables.txt")

overlap() {
  comm -12 <(echo "$1" | sort) <(echo "$2" | sort)
}

if [[ -n "$(overlap "$CONTENT_TABLES" "$INTELLIGENCE_TABLES")" ]]; then
  echo "❌ CONTENT ↔ INTELLIGENCE overlap detected"
  exit 1
fi

if [[ -n "$(overlap "$CONTENT_TABLES" "$MARKET_TABLES")" ]]; then
  echo "❌ CONTENT ↔ MARKET overlap detected"
  exit 1
fi

if [[ -n "$(overlap "$INTELLIGENCE_TABLES" "$MARKET_TABLES")" ]]; then
  echo "❌ INTELLIGENCE ↔ MARKET overlap detected"
  exit 1
fi

echo "✓ Authority boundaries clean"

############################################
# 2. SUPABASE SCHEMA ALIGNMENT (SCAFFOLD)
############################################

echo "→ Preparing Supabase schema alignment scaffolding…"

mkdir -p "$SCHEMA_DIR"

cat > "$SCHEMA_DIR/SCHEMA_ALIGNMENT_PLAN.md" <<'EOF'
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
EOF

echo "✓ Schema alignment plan created (no DB changes)"

############################################
# 3. MEDIA INGESTION ENGINE v1 (SPEC ONLY)
############################################

echo "→ Writing MEDIA_INGESTION_ENGINE v1 specification…"

mkdir -p "$MEDIA_DIR"

cat > "$MEDIA_DIR/MEDIA_INGESTION_ENGINE_v1_SPEC.md" <<'EOF'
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
EOF

echo "✓ Media ingestion spec v1 written (still frozen)"

############################################
# DONE
############################################

echo "=== DONE ==="
echo "Guards validated."
echo "Schema alignment scaffolded."
echo "Media ingestion specified but frozen."
echo "No data touched."
