// ======================================================
// PANEL PROFITS — STEP 9: PLAYER INTERVENTION HOOKS
// PCs interact with world events here
// ======================================================

import "./pulseWorldBind.mjs";
import { pulse } from "./pulse.js";

// ------------------------------------------------------
// WORLD GUARD
// ------------------------------------------------------

const WORLD = pulse.world;

if (!WORLD || !Array.isArray(WORLD.firms)) {
  throw new Error("❌ STEP 9 INVALID: World not materialized");
}

// ------------------------------------------------------
// PLAYER REGISTRY (STUB — UI WILL CALL INTO THIS)
// ------------------------------------------------------

const PLAYER_ACTIONS = [];

// Example payload UI will push later:
// {
//   playerId,
//   role: "ASSOCIATE" | "JUNIOR_BROKER" | "BROKER" | "SENIOR_BROKER" | "AGENCY_OWNER",
//   firmId,
//   action: "SPEAK" | "COUNTER" | "AMPLIFY" | "SILENT",
//   conviction: 0..1,
//   asset
// }

export function registerPlayerAction(action) {
  PLAYER_ACTIONS.push(action);
}

// ------------------------------------------------------
// RESOLUTION ENGINE
// ------------------------------------------------------

function resolveActions() {
  for (const action of PLAYER_ACTIONS) {
    const firm = WORLD.firms.find(f => f.firmId === action.firmId);
    if (!firm) continue;

    switch (action.action) {

      case "SPEAK": {
        firm.charterDrift -= 0.1 * action.conviction;
        firm.pressureDebt -= 0.1 * action.conviction;
        break;
      }

      case "COUNTER": {
        firm.pressureDebt -= 0.3 * action.conviction;
        firm.clientLossRate -= 0.05 * action.conviction;
        break;
      }

      case "AMPLIFY": {
        firm.charterDrift += 0.2 * action.conviction;
        firm.pressureDebt += 0.2 * action.conviction;
        break;
      }

      case "SILENT": {
        firm.stagnationCounter += 1;
        firm.brokerDefectionRisk += 0.05;
        break;
      }
    }
  }

  PLAYER_ACTIONS.length = 0;
}

// ------------------------------------------------------
// PULSE HOOK
// ------------------------------------------------------

pulse.on("tick", () => {
  resolveActions();
});

// ------------------------------------------------------
// LOG CONFIRMATION
// ------------------------------------------------------

console.log("🎮 STEP 9 — PLAYER INTERVENTION HOOKS ACTIVE");
