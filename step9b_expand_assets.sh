#!/usr/bin/env bash
set -e

echo "🧮 STEP 9B — RESTORING FULL 20 ASSET CLASSES"

cat > system/assets/assetRegistry.js <<'JS'
export const ASSETS = [
  // Traditional
  "EQUITIES",
  "OPTIONS",
  "BONDS",
  "FUNDS_ETFS",
  "DERIVATIVES",
  "COMMODITIES",

  // Alternative / Modern
  "CRYPTO",
  "NFTS",
  "MEDIA_RIGHTS",
  "SYNTHETIC_INDICES",
  "OPTIONS_ON_ALTS",

  // Panel Profits Core
  "CHARACTER_IP",
  "CREATOR_IPO",
  "KEY_ISSUES",
  "FRANCHISE_BONDS",
  "UNIVERSE_ETFS",
  "NARRATIVE_DERIVATIVES",

  // Meta / Systemic
  "LIQUIDITY_POOLS",
  "REPUTATION_INSTRUMENTS",
  "TEMPORAL_CONTRACTS"
];

export function emptyBias() {
  return Object.fromEntries(ASSETS.map(a => [a, 0]));
}
JS

# Update biasMatrix to use registry
cat > system/assets/biasMatrix.js <<'JS'
import { ASSETS, emptyBias } from "./assetRegistry.js";

export function makeBias(strong = [], weak = []) {
  const bias = emptyBias();
  strong.forEach(a => bias[a] = 0.6);
  weak.forEach(a => bias[a] = -0.5);
  return bias;
}
JS

echo "✅ STEP 9B COMPLETE — 20 ASSET CLASSES LIVE"
