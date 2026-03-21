// system/marketCore.mjs
// PHASE A1 — MARKET CORE
// Price discovery + liquidity + volatility
// NO psychology, NO player logic

import fs from "fs";
import path from "path";

// ---------- LOAD WORLD STATE ----------
const WORLD_PATH = path.resolve("./WORLD_STATE_STEP6.json");

if (!fs.existsSync(WORLD_PATH)) {
  throw new Error("❌ MARKET CORE: WORLD_STATE_STEP6.json not found");
}

const WORLD = JSON.parse(fs.readFileSync(WORLD_PATH, "utf-8"));

// ---------- ASSET DEFINITIONS ----------
const ASSETS = WORLD.assets;

const BASE_PRICES = {
  EQUITIES: 100,
  OPTIONS: 12,
  FUTURES: 90,
  BONDS: 1000,
  MUNICIPAL_BONDS: 980,
  COMMODITIES: 75,
  CRYPTO: 40,
  NFTS: 18,
  ETFS: 110,
  MUTUAL_FUNDS: 105,
  INDEX_PRODUCTS: 400,
  CREATOR_IPOS: 60,
  CHARACTER_IPOS: 85,
  KEY_ISSUES: 220,
  PHYSICAL_ART: 300,
  REAL_ASSETS: 500,
  DERIVATIVES_EXOTIC: 30,
  PRIVATE_EQUITY: 250,
  VENTURE: 140,
  SOVEREIGN_DEBT: 1000
};

// ---------- LIQUIDITY CURVES ----------
function baseLiquidity(asset) {
  if (asset.includes("BOND")) return 1.2;
  if (asset === "INDEX_PRODUCTS") return 1.3;
  if (asset === "ETFS") return 1.25;
  if (asset === "CRYPTO") return 0.9;
  if (asset === "NFTS") return 0.4;
  if (asset === "PHYSICAL_ART") return 0.35;
  if (asset === "DERIVATIVES_EXOTIC") return 0.3;
  return 1.0;
}

// ---------- VOLATILITY PROFILES ----------
function baseVolatility(asset) {
  if (asset === "CRYPTO") return 0.06;
  if (asset === "NFTS") return 0.09;
  if (asset === "OPTIONS") return 0.07;
  if (asset === "DERIVATIVES_EXOTIC") return 0.1;
  if (asset.includes("BOND")) return 0.015;
  if (asset === "INDEX_PRODUCTS") return 0.02;
  return 0.035;
}

// ---------- FIRM WEIGHTING ----------
function firmPressure(asset) {
  let sum = 0;
  let activeFirms = 0;

  for (const firm of WORLD.firms) {
    if (!firm.active) continue;
    const c = firm.competence[asset];
    if (c) {
      sum += c;
      activeFirms++;
    }
  }

  if (activeFirms === 0) return 1.0;
  return sum / activeFirms;
}

// ---------- DISRUPTOR MULTIPLIER ----------
function disruptorModifier(asset) {
  // Step 8 already injected pressure into firms.
  // Here we translate accumulated pressure into price distortion.
  let pressure = 0;

  for (const firm of WORLD.firms) {
    if (!firm.active) continue;
    pressure += firm.pressureDebt || 0;
  }

  if (pressure === 0) return 1.0;

  // Dampened effect: disruptors distort slowly
  return Math.max(0.85, Math.min(1.15, 1 + pressure * 0.02));
}

// ---------- PRICE DISCOVERY ----------
export function computeMarketState(tick = 0) {
  const MARKET = {
    tick,
    timestamp: new Date().toISOString(),
    assets: {}
  };

  for (const asset of ASSETS) {
    const base = BASE_PRICES[asset];
    const liquidity = baseLiquidity(asset);
    const volatility = baseVolatility(asset);
    const firmBias = firmPressure(asset);
    const disruptorBias = disruptorModifier(asset);

    // deterministic pseudo-noise (no RNG drift)
    const wave =
      Math.sin(tick / 17 + asset.length) *
      volatility *
      0.5;

    const price =
      base *
      firmBias *
      disruptorBias *
      (1 + wave);

    MARKET.assets[asset] = {
      price: Number(price.toFixed(2)),
      liquidity: Number(liquidity.toFixed(2)),
      volatility: Number(volatility.toFixed(3)),
      firmBias: Number(firmBias.toFixed(2)),
      disruptorBias: Number(disruptorBias.toFixed(2))
    };
  }

  return MARKET;
}

// ---------- SMOKE TEST ----------
if (process.argv.includes("--test")) {
  const sample = computeMarketState(1);
  console.log("📊 MARKET CORE TEST OUTPUT");
  console.table(
    Object.entries(sample.assets).map(([k, v]) => ({
      asset: k,
      price: v.price,
      liquidity: v.liquidity,
      vol: v.volatility
    }))
  );
}
