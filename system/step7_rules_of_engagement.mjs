// ======================================================
// PANEL PROFITS — STEP 7: RULES OF ENGAGEMENT
// Applies behavioral pressure to EXECUTABLE AGENTS
// Source of truth: pulse.world
// ======================================================

import { pulse } from "./pulse.js";

const WORLD = pulse.world;

if (!WORLD || !Array.isArray(WORLD.brokers)) {
  throw new Error("❌ STEP 7 INVALID: pulse.world.brokers not available");
}

// ------------------------------------------------------
// RULE 1: FIRM STAGNATION → BROKER STRESS
// ------------------------------------------------------

for (const firm of WORLD.firms) {
  if (!firm.active) continue;

  if (firm.stagnationCounter > 3) {
    for (const broker of WORLD.brokers) {
      if (broker.firmId === firm.firmId) {
        broker.stress += 0.1;
        broker.defectRisk += 0.05;
      }
    }
  }
}

// ------------------------------------------------------
// RULE 2: PRESSURE DEBT CASCADES
// ------------------------------------------------------

for (const firm of WORLD.firms) {
  if (firm.pressureDebt > 2) {
    for (const broker of WORLD.brokers) {
      if (broker.firmId === firm.firmId) {
        broker.reputation -= 0.05;
      }
    }
  }
}

// ------------------------------------------------------
// RULE 3: AGENCY OWNERS STABILIZE FIRMS
// ------------------------------------------------------

for (const owner of WORLD.brokers.filter(b => b.role === "AGENCY_OWNER")) {
  const firm = WORLD.firms.find(f => f.firmId === owner.firmId);
  if (!firm) continue;

  firm.pressureDebt *= 0.9;
  firm.stagnationCounter *= 0.8;
}

// ------------------------------------------------------
// RULE 4: DEFLECTION THRESHOLD
// ------------------------------------------------------

for (const broker of WORLD.brokers) {
  if (broker.defectRisk > 1) {
    broker.active = false;
    console.log(
      `🚨 BROKER ${broker.brokerId} DEFECTED FROM FIRM ${broker.firmId}`
    );
  }
}

// ------------------------------------------------------
// CONFIRMATION
// ------------------------------------------------------

console.log("⚖️ STEP 7 RULES APPLIED");
