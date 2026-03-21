// ======================================================
// PANEL PROFITS — STEP 11: WORLD MEMORY & HISTORY
// Nothing resets. Everything is remembered.
// ======================================================

import "./pulseWorldBind.mjs";
import { pulse } from "./pulse.js";
import fs from "fs";

// ------------------------------------------------------
// WORLD GUARD
// ------------------------------------------------------

const WORLD = pulse.world;

if (!WORLD || !Array.isArray(WORLD.firms)) {
  throw new Error("❌ STEP 11 INVALID: World not materialized");
}

// ------------------------------------------------------
// MEMORY INITIALIZATION
// ------------------------------------------------------

WORLD.history ??= {
  firms: {},
  brokers: {},
  timeline: []
};

// ------------------------------------------------------
// HELPERS
// ------------------------------------------------------

function now() {
  return new Date().toISOString();
}

function ensureFirmHistory(firmId) {
  WORLD.history.firms[firmId] ??= {
    crises: 0,
    recoveries: 0,
    driftEvents: 0,
    lastState: null
  };
}

function ensureBrokerHistory(brokerId) {
  WORLD.history.brokers[brokerId] ??= {
    silenceCount: 0,
    courageCount: 0,
    betrayalCount: 0,
    careerScars: 0
  };
}

// ------------------------------------------------------
// FIRM MEMORY TRACKING
// ------------------------------------------------------

function trackFirmMemory(firm) {
  ensureFirmHistory(firm.firmId);
  const memory = WORLD.history.firms[firm.firmId];

  const stateSignature = [
    firm.charterDrift.toFixed(1),
    firm.pressureDebt.toFixed(1),
    firm.clientLossRate.toFixed(2)
  ].join("|");

  if (memory.lastState === stateSignature) return;

  if (firm.charterDrift > 2) memory.driftEvents += 1;
  if (firm.pressureDebt > 3) memory.crises += 1;
  if (firm.clientLossRate < 0.2 && firm.pressureDebt < 1)
    memory.recoveries += 1;

  memory.lastState = stateSignature;
}

// ------------------------------------------------------
// BROKER MEMORY TRACKING
// ------------------------------------------------------

function trackBrokerMemory(broker) {
  ensureBrokerHistory(broker.id ?? broker.brokerId ?? broker.name ?? "UNKNOWN");
  const memory = WORLD.history.brokers[broker.id ?? broker.brokerId ?? broker.name];

  switch (broker.lastAction) {
    case "SILENT":
      memory.silenceCount += 1;
      memory.careerScars += 0.1;
      break;
    case "SPEAK":
    case "COUNTER":
      memory.courageCount += 1;
      break;
    case "AMPLIFY":
      memory.betrayalCount += 1;
      memory.careerScars += 0.2;
      break;
  }
}

// ------------------------------------------------------
// TIMELINE SNAPSHOT
// ------------------------------------------------------

function snapshotWorld() {
  WORLD.history.timeline.push({
    timestamp: now(),
    firms: WORLD.firms.map(f => ({
      firmId: f.firmId,
      drift: f.charterDrift,
      pressure: f.pressureDebt,
      loss: f.clientLossRate
    }))
  });

  // Keep timeline bounded
  if (WORLD.history.timeline.length > 1000) {
    WORLD.history.timeline.shift();
  }
}

// ------------------------------------------------------
// PULSE HOOK
// ------------------------------------------------------

pulse.on("tick", () => {

  for (const firm of WORLD.firms) {
    trackFirmMemory(firm);
  }

  for (const broker of WORLD.brokers) {
    trackBrokerMemory(broker);
  }

  snapshotWorld();
});

// ------------------------------------------------------
// OPTIONAL: SAVE MEMORY PERIODICALLY
// ------------------------------------------------------

pulse.on("tick", () => {
  if (Math.random() < 0.01) {
    fs.writeFileSync(
      "./WORLD_MEMORY.json",
      JSON.stringify(WORLD.history, null, 2)
    );
  }
});

// ------------------------------------------------------
// CONFIRMATION
// ------------------------------------------------------

console.log("🧠 STEP 11 — WORLD MEMORY ACTIVE");
