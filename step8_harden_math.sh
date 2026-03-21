#!/usr/bin/env bash
set -e

echo "🔢 STEP 8 — HARDENING MARKET MATH"

mkdir -p system/math

# ----------------------------
# POWER LAW RANDOM
# ----------------------------
cat > system/math/powerLaw.js <<'JS'
export function powerLaw(alpha = 1.7, min = 0.0001, max = 1) {
  const r = Math.random();
  const value = min * Math.pow(1 - r, -1 / (alpha - 1));
  return Math.min(value, max);
}
JS

# ----------------------------
# CAPITAL CONSERVATION
# ----------------------------
cat > system/math/capital.js <<'JS'
export function transferCapital(from, to, amount) {
  const actual = Math.min(amount, from.capital);
  from.capital -= actual;
  to.capital += actual;
  return actual;
}
JS

# ----------------------------
# SKILL DECAY / COMPOUND
# ----------------------------
cat > system/math/skill.js <<'JS'
export function updateSkill(skill, success) {
  const decay = 0.995;
  const gain = success ? 0.002 : -0.001;
  return Math.max(0, Math.min(1, skill * decay + gain));
}
JS

# ----------------------------
# VOLATILITY ENGINE
# ----------------------------
cat > system/math/volatility.js <<'JS'
import { powerLaw } from "./powerLaw.js";

export function volatility(liquidity, conviction) {
  const imbalance = Math.abs(0.5 - conviction) * 2;
  return powerLaw(1.8) * (1 + imbalance) / Math.max(0.1, liquidity);
}
JS

echo "✅ STEP 8 COMPLETE — MARKET NOW BEHAVES LIKE A MARKET"
