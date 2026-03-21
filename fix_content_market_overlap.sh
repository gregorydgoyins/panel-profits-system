#!/usr/bin/env bash
set -euo pipefail

echo "=== PANEL PROFITS :: FIX CONTENT ↔ MARKET OVERLAP ==="

CONTENT_JSON="authority/supabase/manifests/content_tables.json"
MARKET_TXT="authority/supabase/manifests/market_tables.txt"

if [[ ! -f "$CONTENT_JSON" || ! -f "$MARKET_TXT" ]]; then
  echo "❌ Missing manifests"
  exit 1
fi

TMP_CONTENT="$(mktemp)"
TMP_FILTERED="$(mktemp)"

echo "→ Extracting CONTENT table names…"

grep -o '"[^"]\+"' "$CONTENT_JSON" \
  | tr -d '"' \
  | grep -v '^tables$' \
  > "$TMP_CONTENT"

echo "→ Removing MARKET tables from CONTENT…"

grep -vxF -f "$MARKET_TXT" "$TMP_CONTENT" > "$TMP_FILTERED"

REMOVED=$(grep -xF -f "$MARKET_TXT" "$TMP_CONTENT" || true)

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

rm -f "$TMP_CONTENT" "$TMP_FILTERED"

echo "✓ CONTENT manifest rewritten"

echo "→ Re-running boundary guards…"
./run_guards_and_prepare_next_steps.sh

echo "=== CONTENT ↔ MARKET OVERLAP FIX COMPLETE ==="
