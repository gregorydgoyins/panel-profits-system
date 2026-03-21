// ======================================================
// PANEL PROFITS — STEP 8: DISRUPTORS
// Requires: Step 6 world + Pulse binding
// ======================================================

import "./pulseWorldBind.mjs";   // 🔑 ENSURES pulse.world EXISTS
import { pulse } from "./pulse.js";

// ------------------------------------------------------
// WORLD GUARD
// ------------------------------------------------------

const WORLD = pulse.world;

if (!WORLD || !Array.isArray(WORLD.firms)) {
  throw new Error("❌ STEP 8 INVALID: World not materialized");
}

// ------------------------------------------------------
// UTILS
// ------------------------------------------------------

function chance(pct) {
  return Math.random() < pct;
}

function randomItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ------------------------------------------------------
// DISRUPTOR 1: WHALES
// ------------------------------------------------------

function whaleEvent() {
  if (!chance(0.05)) return;

  const asset = randomItem(WORLD.assets);
  const impact = Math.random() * 0.4 + 0.3;

  console.log(`🐋 WHALE EVENT — ${asset} (${impact.toFixed(2)})`);

  for (const firm of WORLD.firms) {
    const competence = firm.competence[asset] ?? 0.5;

    if (competence > 1) {
      firm.pressureDebt -= impact * 0.5;
    } else {
      firm.pressureDebt += impact;
      firm.charterDrift += impact * 0.3;
    }
  }
}

// ------------------------------------------------------
// DISRUPTOR 2: NARRATIVE SHIFTS
// ------------------------------------------------------

function narrativeShift() {
  if (!chance(0.03)) return;

  const psychology = randomItem(WORLD.clientPsychology);

  console.log(`📣 NARRATIVE SHIFT — ${psychology}`);

  for (const firm of WORLD.firms) {
    firm.charterDrift += 0.1;
    firm.clientLossRate += 0.05;
  }

  for (const broker of WORLD.brokers) {
    broker.confidence = (broker.confidence ?? 1) * 0.95;
  }
}

// ------------------------------------------------------
// DISRUPTOR 3: SYSTEMIC EVENT
// ------------------------------------------------------

function systemicEvent() {
  if (!chance(0.01)) return;

  console.log("⚠️ SYSTEMIC EVENT — MARKET STRUCTURE SHOCK");

  for (const firm of WORLD.firms) {
    firm.pressureDebt += 0.5;
    firm.stagnationCounter += 1;

    if (firm.pressureDebt > 3) {
      firm.brokerDefectionRisk += 0.2;
    }
  }
}

// ------------------------------------------------------
// EXECUTION
// ------------------------------------------------------

whaleEvent();
narrativeShift();
systemicEvent();

console.log("🌪️ STEP 8 DISRUPTORS APPLIED");
