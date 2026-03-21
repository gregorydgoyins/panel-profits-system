#!/usr/bin/env bash
set -e

echo "🏛️ STEP 10 — FIRMS + MYTHOLOGY LAYER"

mkdir -p system/houses

cat > system/houses/houses.js <<'JS'
import { makeBias } from "../assets/biasMatrix.js";

export const HOUSES = [
  {
    name: "Marconi Global",
    bias: makeBias(["BONDS","FUNDS"],["CRYPTO","CHARACTER_IP"]),
    clock: "EUROPE"
  },
  {
    name: "Helios & Co",
    bias: makeBias(["EQUITIES","SYNTHETIC"],["COMMODITIES"]),
    clock: "NY"
  },
  {
    name: "Aegir Capital",
    bias: makeBias(["DERIVATIVES","OPTIONS"],["FUNDS"]),
    clock: "LONDON"
  },
  {
    name: "Amaterasu Group",
    bias: makeBias(["OPTIONS","MEDIA_RIGHTS"],["BONDS"]),
    clock: "TOKYO"
  },
  {
    name: "Ra Meridian",
    bias: makeBias(["COMMODITIES","ENERGY"],["CRYPTO"]),
    clock: "DUBAI"
  }
];
JS

echo "✅ STEP 10 COMPLETE — GODS INSTALLED, SILENT"
