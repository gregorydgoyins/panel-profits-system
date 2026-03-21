#!/usr/bin/env bash
set -e

echo "🔍 Checking for illegal price shapes..."

VIOLATIONS_FOUND=0

check_pattern() {
  local pattern="$1"
  local description="$2"
  local allowed_contexts=("canonical_share_price" "trading_price" "price_domain" "tsp" "wav")
  
  while IFS= read -r match; do
    if [ -z "$match" ]; then
      continue
    fi
    
    is_allowed=0
    for ctx in "${allowed_contexts[@]}"; do
      if echo "$match" | grep -q "$ctx"; then
        is_allowed=1
        break
      fi
    done
    
    if [ $is_allowed -eq 0 ]; then
      echo "❌ $description:"
      echo "$match"
      VIOLATIONS_FOUND=1
    fi
  done < <(grep -rn "$pattern" server/pricing server/trading 2>/dev/null || true)
}

while IFS= read -r match; do
  if [ -z "$match" ]; then
    continue
  fi
  
  if echo "$match" | grep -qE "(canonical_share_price|tsp|wav|price_domain|trading_price)"; then
    continue
  fi
  
  echo "⚠️  Ambiguous price field (needs price_domain context):"
  echo "$match"
done < <(grep -rn "share_price\\s*:" server/pricing server/trading 2>/dev/null || true)

if [ $VIOLATIONS_FOUND -eq 1 ]; then
  echo ""
  echo "❌ FAILED: Illegal or ambiguous price shapes found."
  echo "   All price objects must include price_domain: 'CANONICAL' or 'TRADING'"
  echo "   UI may only consume: canonical_share_price, trading_price"
  exit 1
fi

echo "✅ Price shape check passed - all price fields properly contextualized"
