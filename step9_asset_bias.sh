#!/usr/bin/env bash
set -e

echo "🧮 STEP 9 — ASSET BIAS MATRICES"

mkdir -p system/assets

cat > system/assets/biasMatrix.js <<'JS'
export const ASSETS = [
  "EQUITIES","OPTIONS","BONDS","FUNDS","CRYPTO",
  "CREATOR_IPO","CHARACTER_IP","KEY_ISSUES",
  "DERIVATIVES","COMMODITIES","MEDIA_RIGHTS","SYNTHETIC"
];

export function makeBias(strong=[], weak=[]) {
  const bias = {};
  ASSETS.forEach(a => bias[a] = 0);
  strong.forEach(a => bias[a] = 0.6);
  weak.forEach(a => bias[a] = -0.5);
  return bias;
}
JS

echo "✅ STEP 9 COMPLETE — ASSETS NOW HAVE GRAVITY"
