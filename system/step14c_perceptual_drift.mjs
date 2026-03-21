import fs from "fs";

const WORLD_PATH = "./WORLD_STATE_STEP6.json";
const MEMORY_PATH = "./WORLD_MEMORY.json";
const DRIFT_PATH = "./WORLD_PERCEPTION.json";

if (!fs.existsSync(WORLD_PATH) || !fs.existsSync(MEMORY_PATH)) {
  throw new Error("❌ STEP 14C FAILED: Missing prerequisites");
}

const WORLD = JSON.parse(fs.readFileSync(WORLD_PATH, "utf-8"));
const MEMORY = JSON.parse(fs.readFileSync(MEMORY_PATH, "utf-8"));

const PERCEPTION = {
  roleModifiers: {
    CLIENT: 0.4,
    ASSOCIATE: 0.7,
    JUNIOR_BROKER: 1.0,
    BROKER: 1.2,
    SENIOR_BROKER: 1.4,
    AGENCY_OWNER: 1.6
  },
  volatilitySensitivity: {
    LOW: 0.6,
    MEDIUM: 1.0,
    HIGH: 1.4
  },
  driftSeed: Math.random(),
  lastUpdated: new Date().toISOString()
};

fs.writeFileSync(DRIFT_PATH, JSON.stringify(PERCEPTION, null, 2));

console.log("🧭 STEP 14C — PERCEPTUAL DRIFT LOCKED");
console.log("→ No two players see the same market");
console.log("→ Interpretation now diverges by role and history");
