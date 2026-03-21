import fs from "fs";

const WORLD_PATH = "./WORLD_STATE_STEP6.json";
const MEMORY_PATH = "./WORLD_MEMORY.json";

if (!fs.existsSync(WORLD_PATH)) {
  throw new Error("❌ STEP 14B FAILED: World not initialized");
}

const WORLD = JSON.parse(fs.readFileSync(WORLD_PATH, "utf-8"));

const MEMORY = {
  firmMemory: {},
  assetMemory: {},
  playerMemory: {},
  lastUpdated: new Date().toISOString()
};

// Initialize firm memory
for (const firm of WORLD.firms) {
  MEMORY.firmMemory[firm.firmId] = {
    pressureHistory: [],
    neglectCounter: 0,
    credibility: 1.0,
    lastTouched: null
  };
}

// Initialize asset memory
for (const asset of WORLD.assets) {
  MEMORY.assetMemory[asset] = {
    attentionScore: 0,
    fatigue: 0,
    lastActive: null
  };
}

fs.writeFileSync(MEMORY_PATH, JSON.stringify(MEMORY, null, 2));

console.log("🧠 STEP 14B — WORLD MEMORY LOCKED");
console.log("→ Persistent memory initialized");
console.log("→ Silence now has weight");
