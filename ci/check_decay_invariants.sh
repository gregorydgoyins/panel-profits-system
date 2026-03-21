#!/bin/bash
# =============================================================================
# PPiB CI GUARDRAIL — Decay Invariant Check
# =============================================================================
# Ensures the canonical decay system is properly implemented.
# 
# RULES:
# 1. canonicalDecay.ts must exist with all three decay families
# 2. Decay functions must operate on Δticks
# 3. Only three decay families permitted: Linear, Exponential, Gated
# =============================================================================

set -e

echo "🔍 Checking decay invariants..."

VIOLATIONS=0

# Check that canonicalDecay.ts exists and exports the three families
if [ ! -f "server/simulation/canonicalDecay.ts" ]; then
  echo "❌ VIOLATION: canonicalDecay.ts not found - decay normalization missing"
  VIOLATIONS=$((VIOLATIONS + 1))
else
  # Verify all three decay families exist
  if ! grep -q "function linearDecay" server/simulation/canonicalDecay.ts; then
    echo "❌ VIOLATION: linearDecay function missing from canonicalDecay.ts"
    VIOLATIONS=$((VIOLATIONS + 1))
  fi
  
  if ! grep -q "function exponentialDecay" server/simulation/canonicalDecay.ts; then
    echo "❌ VIOLATION: exponentialDecay function missing from canonicalDecay.ts"
    VIOLATIONS=$((VIOLATIONS + 1))
  fi
  
  if ! grep -q "function gatedDecay" server/simulation/canonicalDecay.ts; then
    echo "❌ VIOLATION: gatedDecay function missing from canonicalDecay.ts"
    VIOLATIONS=$((VIOLATIONS + 1))
  fi
  
  # Verify deltaTicks pattern is used
  if ! grep -q "deltaTicks" server/simulation/canonicalDecay.ts; then
    echo "❌ VIOLATION: deltaTicks pattern missing from canonicalDecay.ts"
    VIOLATIONS=$((VIOLATIONS + 1))
  fi
  
  # Verify tick-based interface (eventTick, currentTick)
  if ! grep -q "eventTick" server/simulation/canonicalDecay.ts; then
    echo "❌ VIOLATION: eventTick parameter missing from canonicalDecay.ts"
    VIOLATIONS=$((VIOLATIONS + 1))
  fi
  
  # Verify domain configurations exist
  for domain in CREDIT VOLATILITY TRUST LIQUIDITY FEAR ATTENTION REPUTATION; do
    if ! grep -q "${domain}_DECAY" server/simulation/canonicalDecay.ts; then
      echo "⚠️  WARNING: ${domain}_DECAY configuration missing"
    fi
  done
  
  # Verify no Date.now() in canonicalDecay.ts (except imports/comments)
  DATE_IN_DECAY=$(grep -n "Date\.now()" server/simulation/canonicalDecay.ts 2>/dev/null | grep -v "import" | grep -v "//" || true)
  if [ -n "$DATE_IN_DECAY" ]; then
    echo "❌ VIOLATION: Date.now() found in canonicalDecay.ts:"
    echo "$DATE_IN_DECAY"
    VIOLATIONS=$((VIOLATIONS + 1))
  fi
  
  echo "✅ canonicalDecay.ts structure verified"
fi

# Verify tickAuthority.ts exists (required by decay system)
if [ ! -f "server/simulation/tickAuthority.ts" ]; then
  echo "❌ VIOLATION: tickAuthority.ts not found - decay system requires tick authority"
  VIOLATIONS=$((VIOLATIONS + 1))
else
  echo "✅ tickAuthority.ts exists"
fi

if [ $VIOLATIONS -gt 0 ]; then
  echo ""
  echo "❌ Decay invariant check FAILED with $VIOLATIONS violation(s)"
  exit 1
else
  echo "✅ Decay invariant check passed - canonical decay system verified"
fi
