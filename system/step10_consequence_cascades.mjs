// ======================================================
// PANEL PROFITS — STEP 10: CONSEQUENCE CASCADES
// Converts pressure, drift, silence into fate
// ======================================================

import "./pulseWorldBind.mjs";
import { pulse } from "./pulse.js";

// ------------------------------------------------------
// WORLD GUARD
// ------------------------------------------------------

const WORLD = pulse.world;

if (!WORLD || !Array.isArray(WORLD.firms)) {
  throw new Error("❌ STEP 10 INVALID: World not materialized");
}

// ------------------------------------------------------
// CONSTANTS (TUNABLE, BUT CANONICAL)
// ------------------------------------------------------

const DRIFT_LIMIT = 2.5;
const PRESSURE_LIMIT = 3.0;
const STAGNATION_LIMIT = 4;
const DEFECTION_THRESHOLD = 0.6;

// ------------------------------------------------------
// FIRM CONSEQUENCES
// ------------------------------------------------------

function applyFirmConsequences(firm) {

  // Charter collapse
  if (firm.charterDrift > DRIFT_LIMIT) {
    firm.clientLossRate += 0.2;
    firm.brokerDefectionRisk += 0.2;
  }

  // Liquidity stress
  if (firm.pressureDebt > PRESSURE_LIMIT) {
    firm.clientLossRate += 0.15;
    firm.stagnationCounter += 1;
  }

  // Long stagnation penalty
  if (firm.stagnationCounter >= STAGNATION_LIMIT) {
    firm.brokerDefectionRisk += 0.3;
    firm.clientLossRate += 0.25;
  }

  // Clamp values
  firm.clientLossRate = Math.min(Math.max(firm.clientLossRate, 0), 1);
  firm.brokerDefectionRisk = Math.min(Math.max(firm.brokerDefectionRisk, 0), 1);
}

// ------------------------------------------------------
// BROKER CONSEQUENCES
// ------------------------------------------------------

function applyBrokerConsequences(broker) {

  broker.reputation ??= 1;
  broker.momentum ??= 0;

  // Silent decay
  if (broker.lastAction === "SILENT") {
    broker.reputation *= 0.95;
    broker.momentum -= 0.1;
  }

  // Speaking builds momentum
  if (broker.lastAction === "SPEAK") {
    broker.momentum += 0.15;
  }

  // Countering is risky but powerful
  if (broker.lastAction === "COUNTER") {
    broker.momentum += 0.25;
    broker.reputation *= 1.05;
  }

  // Over-amplifying chaos backfires
  if (broker.lastAction === "AMPLIFY") {
    broker.reputation *= 0.9;
    broker.momentum -= 0.2;
  }

  broker.momentum = Math.max(broker.momentum, -1);
}

// ------------------------------------------------------
// DEFLECTION & PROMOTION LOGIC
// ------------------------------------------------------

function evaluateBrokerMobility(broker, firm) {

  if (firm.brokerDefectionRisk > DEFECTION_THRESHOLD) {
    broker.defectionChance = (broker.momentum + firm.brokerDefectionRisk) / 2;
  } else {
    broker.defectionChance = 0;
  }

  // Promotion readiness (not promotion yet)
  broker.promotionReadiness =
    broker.reputation > 1.2 &&
    broker.momentum > 0.5 &&
    firm.clientLossRate < 0.3;
}

// ------------------------------------------------------
// PULSE HOOK
// ------------------------------------------------------

pulse.on("tick", () => {

  // Firms
  for (const firm of WORLD.firms) {
    applyFirmConsequences(firm);
  }

  // Brokers
  for (const broker of WORLD.brokers) {
    const firm = WORLD.firms.find(f => f.firmId === broker.firmId);
    if (!firm) continue;

    applyBrokerConsequences(broker);
    evaluateBrokerMobility(broker, firm);
  }
});

// ------------------------------------------------------
// CONFIRMATION
// ------------------------------------------------------

console.log("🔥 STEP 10 — CONSEQUENCE CASCADES ACTIVE");
