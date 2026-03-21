import fs from "fs";

const WORLD_PATH = "./WORLD_STATE_STEP6.json";
const MEMORY_PATH = "./WORLD_MEMORY.json";

if (!fs.existsSync(WORLD_PATH) || !fs.existsSync(MEMORY_PATH)) {
  throw new Error("❌ STEP 16A FAILED: World not initialized");
}

const WORLD = JSON.parse(fs.readFileSync(WORLD_PATH, "utf-8"));
const MEMORY = JSON.parse(fs.readFileSync(MEMORY_PATH, "utf-8"));

/* ---- COMPUTE PRESSURE ---- */
let totalPressure = 0;
let firmPressures = [];

for (const firm of WORLD.firms) {
  totalPressure += firm.pressureDebt;
  firmPressures.push(firm.pressureDebt);
}

const avgPressure = totalPressure / WORLD.firms.length;
const minPressure = Math.min(...firmPressures);
const maxPressure = Math.max(...firmPressures);

/* ---- DRIFT ---- */
const drift = WORLD.globalDrift || 0;

/* ---- EXPORT SNAPSHOT ---- */
const SNAPSHOT = {
  timestamp: new Date().toISOString(),
  worldPressureIndex: Number(avgPressure.toFixed(3)),
  pressureRange: {
    min: Number(minPressure.toFixed(3)),
    max: Number(maxPressure.toFixed(3))
  },
  globalDrift: Number(drift.toFixed(4))
};

fs.writeFileSync(
  "./PUBLIC_WORLD_PROBE.json",
  JSON.stringify(SNAPSHOT, null, 2)
);

console.log("🩺 STEP 16A — WORLD PROBE UPDATED");
console.table(SNAPSHOT);
