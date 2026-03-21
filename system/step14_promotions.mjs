// ======================================================
// STEP 14 — PLAYER PROMOTIONS & CONTRACTS
// ======================================================

import "./pulseWorldBind.mjs";
import { pulse } from "./pulse.js";

const WORLD = pulse.world;

if (!WORLD) {
  throw new Error("❌ STEP 14 INVALID: World not materialized");
}

function evaluatePromotion(broker) {
  if (broker.role === "JUNIOR_BROKER" &&
      broker.promotionReadiness &&
      broker.reputation > 1.3) {
    broker.role = "BROKER";
    console.log(`⬆️ PROMOTION: ${broker.id} → BROKER`);
  }

  if (broker.role === "BROKER" &&
      broker.reputation > 1.6 &&
      broker.momentum > 1) {
    broker.role = "SENIOR_BROKER";
    console.log(`⬆️ PROMOTION: ${broker.id} → SENIOR BROKER`);
  }

  if (broker.role === "SENIOR_BROKER" &&
      broker.reputation > 2 &&
      broker.momentum > 2) {
    broker.role = "AGENCY_OWNER";
    console.log(`👑 ASCENSION: ${broker.id} → AGENCY OWNER`);
  }
}

pulse.on("tick", () => {
  for (const broker of WORLD.brokers) {
    if (broker.isPlayer) evaluatePromotion(broker);
  }
});

console.log("🎓 STEP 14 — PROMOTION SYSTEM ACTIVE");
