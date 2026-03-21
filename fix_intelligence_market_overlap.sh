#!/usr/bin/env bash
set -euo pipefail

echo "=== PANEL PROFITS :: FIX INTELLIGENCE ↔ MARKET OVERLAP ==="

INTEL_TXT="authority/supabase/manifests/intelligence_tables.txt"
MARKET_TXT="authority/supabase/manifests/market_tables.txt"

if [[ ! -f "$INTEL_TXT" || ! -f "$MARKET_TXT" ]]; then
  echo "❌ Missing manifests"
  exit 1
fi

TMP_INTEL="$(mktemp)"
TMP_FILTERED="$(mktemp)"

echo "→ Loading INTELLIGENCE table names…"
sed '/^\s*$/d' "$INTEL_TXT" > "$TMP_INTEL"

echo "→ Removing MARKET tables from INTELLIGENCE…"
grep -vxF -f "$MARKET_TXT" "$TMP_INTEL" > "$TMP_FILTERED"

REMOVED=$(grep -xF -f "$MARKET_TXT" "$TMP_INTEL" || true)

if [[ -n "$REMOVED" ]]; then
  echo "Removed from INTELLIGENCE due to authority conflict:"
  echo "$REMOVED" | sed 's/^/ - /'
else
  echo "✓ No overlapping tables found"
fi

echo "→ Rewriting INTELLIGENCE manifest…"
mv "$TMP_FILTERED" "$INTEL_TXT"

rm -f "$TMP_INTEL"

echo "✓ INTELLIGENCE manifest rewritten"

echo "→ Re-running boundary guards…"
./run_guards_and_prepare_next_steps.sh

echo "=== INTELLIGENCE ↔ MARKET OVERLAP FIX COMPLETE ==="
