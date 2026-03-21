// ======================================================
// STEP 13 — WORLD PERSISTENCE & SEASONS
// ======================================================

import "./pulseWorldBind.mjs";
import fs from "fs";
import { pulse } from "./pulse.js";

const WORLD = pulse.world;

if (!WORLD) {
  throw new Error("❌ STEP 13 INVALID: World not materialized");
}

export function saveWorld(label = "autosave") {
  fs.writeFileSync(
    `./WORLD_SAVE_${label}.json`,
    JSON.stringify(WORLD, null, 2)
  );
}

export function loadWorld(file) {
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  Object.assign(WORLD, data);
}

export function rolloverSeason() {
  for (const firm of WORLD.firms) {
    firm.pressureDebt *= 0.6;
    firm.charterDrift *= 0.7;
    firm.stagnationCounter = 0;
  }

  console.log("🔁 SEASON ROLLOVER COMPLETE");
}

// Autosave occasionally
pulse.on("tick", () => {
  if (Math.random() < 0.005) saveWorld("autosave");
});

console.log("💾 STEP 13 — PERSISTENCE ACTIVE");
