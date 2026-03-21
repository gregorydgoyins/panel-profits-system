// ======================================================
// STEP 12 — WORLD SNAPSHOT EMITTER
// UI / LOG / DASHBOARD SAFE READ ACCESS
// ======================================================

import "./pulseWorldBind.mjs";
import { pulse } from "./pulse.js";
import fs from "fs";

const WORLD = pulse.world;

if (!WORLD) {
  throw new Error("❌ STEP 12 INVALID: World not materialized");
}

export function getWorldSnapshot() {
  return {
    timestamp: new Date().toISOString(),
    firms: WORLD.firms.map(f => ({
      firmId: f.firmId,
      active: f.active,
      drift: f.charterDrift,
      pressure: f.pressureDebt,
      clientLoss: f.clientLossRate,
      defectionRisk: f.brokerDefectionRisk
    })),
    brokerCounts: WORLD.brokers.reduce((acc, b) => {
      acc[b.role] = (acc[b.role] || 0) + 1;
      return acc;
    }, {})
  };
}

// Periodic write for UI polling / debugging
pulse.on("tick", () => {
  if (Math.random() < 0.05) {
    fs.writeFileSync(
      "./WORLD_SNAPSHOT.json",
      JSON.stringify(getWorldSnapshot(), null, 2)
    );
  }
});

console.log("👁️ STEP 12 — WORLD SNAPSHOT ACTIVE");
