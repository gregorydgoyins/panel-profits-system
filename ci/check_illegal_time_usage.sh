#!/usr/bin/env bash
set -e

echo "🔍 Checking for illegal time usage in canonical layers..."

FORBIDDEN_PATTERNS=(
  "Date\\.now\\("
  "new Date\\("
  "setTimeout\\("
  "setInterval\\("
  "performance\\.now\\("
)

TARGET_DIRS=(
  "server/pricing"
  "server/governance"
  "server/simulation"
  "server/trading"
)

EXCLUDED_FILES=(
  "tickAuthority.ts"
  "regimeTransitionLog.ts"
  "regimeTransitionLog.mjs"
)

VIOLATIONS_FOUND=0

for dir in "${TARGET_DIRS[@]}"; do
  if [ ! -d "$dir" ]; then
    continue
  fi
  
  for pattern in "${FORBIDDEN_PATTERNS[@]}"; do
    while IFS= read -r match; do
      if [ -z "$match" ]; then
        continue
      fi
      
      filename=$(echo "$match" | cut -d: -f1)
      basename_file=$(basename "$filename")
      
      excluded=0
      for excl in "${EXCLUDED_FILES[@]}"; do
        if [ "$basename_file" = "$excl" ]; then
          excluded=1
          break
        fi
      done
      
      if [ $excluded -eq 0 ]; then
        echo "❌ Illegal time usage detected:"
        echo "$match"
        VIOLATIONS_FOUND=1
      fi
    done < <(grep -rn "$pattern" "$dir" 2>/dev/null || true)
  done
done

if [ $VIOLATIONS_FOUND -eq 1 ]; then
  echo ""
  echo "❌ FAILED: Illegal time usage found in canonical layers."
  echo "   Canonical logic must use tickAuthority.getCurrentTick() instead of Date.now()"
  echo "   Allowed exceptions: tickAuthority.ts, logging, UI, tests"
  exit 1
fi

echo "✅ Time usage check passed - no illegal wall-clock time in canonical layers"
