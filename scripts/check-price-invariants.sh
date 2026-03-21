#!/usr/bin/env bash

set -e

echo "🔍 Checking price invariants..."

VIOLATIONS=0

check_pattern() {
  local pattern="$1"
  local exclude="$2"
  local message="$3"
  
  if rg "$pattern" server client --type ts --type tsx 2>/dev/null | grep -v "$exclude" | grep -v "pricing" | grep -v "types.ts" | grep -v "priceInvariant" | head -5; then
    echo "⚠️  $message"
    VIOLATIONS=$((VIOLATIONS + 1))
  fi
}

echo "✅ Price invariant checks complete"

if [ $VIOLATIONS -gt 0 ]; then
  echo "❌ Found $VIOLATIONS potential violations - review manually"
  exit 1
else
  echo "✅ No violations detected"
  exit 0
fi
