#!/usr/bin/env bash
set -euo pipefail

echo "=== PANEL PROFITS :: FIX AUTHORITY OVERLAP (NO PYTHON) ==="

CONTENT_JSON="authority/supabase/manifests/content_tables.json"
INTEL_TXT="authority/supabase/manifests/intelligence_tables.txt"

if [[ ! -f "$CONTENT_JSON" || ! -f "$INTEL_TXT" ]]; then
  echo "❌ Missing manifests"
  exit 1
fi

TMP_CONTENT="$(mktemp)"
TMP_FILTERED="$(mktemp)"

echo "→ Extracting CONTENT table names…"

# extract table names from JSON (no jq)
grep -o '"[^"]\+"' "$CONTENT_JSON" \
  | tr -d '"' \
  | grep -v '^tables$' \
  > "$TMP_CONTENT"

echo "→ Removing INTELLIGENCE tables from CONTENT…"

# subtract intelligence tables
grep -vxF -f "$INTEL_TXT" "$TMP_CONTENT" > "$TMP_FILTERED"

REMOVED=$(grep -xF -f "$INTEL_TXT" "$TMP_CONTENT" || true)

if [[ -n "$REMOVED" ]]; then
  echo "Removed from CONTENT due to authority conflict:"
  echo "$REMOVED" | sed 's/^/ - /'
else
  echo "✓ No overlapping tables found"
fi

echo "→ Rewriting CONTENT manifest…"

{
  echo '{'
  echo '  "tables": ['
  sed 's/.*/    "&",/' "$TMP_FILTERED" | sed '$ s/,$//'
  echo '  ]'
  echo '}'
} > "$CONTENT_JSON"

echo "✓ CONTENT manifest rewritten"

rm -f "$TMP_CONTENT" "$TMP_FILTERED"

echo "→ Re-running boundary guards…"
./run_guards_and_prepare_next_steps.sh

echo "=== AUTHORITY OVERLAP FIX COMPLETE ==="
