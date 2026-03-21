import fs from "fs";
import EventEmitter from "events";

/* ---------- PATHS ---------- */
const WORLD_PATH = "./WORLD_STATE_STEP6.json";
const MEMORY_PATH = "./WORLD_MEMORY.json";
const PERCEPTION_PATH = "./WORLD_PERCEPTION.json";

/* ---------- LOAD ---------- */
if (!fs.existsSync(WORLD_PATH)) {
  throw new Error("❌ Pulse Bind Failed: WORLD_STATE_STEP6.json missing");
}
if (!fs.existsSync(MEMORY_PATH)) {
  throw new Error("❌ Pulse Bind Failed: WORLD_MEMORY.json missing (Step 14B)");
}
if (!fs.existsSync(PERCEPTION_PATH)) {
  throw new Error("❌ Pulse Bind Failed: WORLD_PERCEPTION.json missing (Step 14C)");
}

const WORLD = JSON.parse(fs.readFileSync(WORLD_PATH, "utf-8"));
const MEMORY = JSON.parse(fs.readFileSync(MEMORY_PATH, "utf-8"));
const PERCEPTION = JSON.parse(fs.readFileSync(PERCEPTION_PATH, "utf-8"));

/* ---------- PULSE ---------- */
class Pulse extends EventEmitter {
  start(interval = 1000) {
    console.log("🫀 Pulse started @", interval, "ms");
    setInterval(() => this.tick(), interval);
  }

  tick() {
    const now = new Date().toISOString();

    /* ---- FIRM MEMORY DECAY / PRESSURE ---- */
    for (const firm of WORLD.firms) {
      const mem = MEMORY.firmMemory[firm.firmId];

      if (!mem.lastTouched) {
        mem.neglectCounter += 1;
      } else {
        mem.neglectCounter = Math.max(0, mem.neglectCounter - 1);
      }

      // Pressure accumulation
      firm.pressureDebt += mem.neglectCounter * 0.01;

      // Credibility decay
      mem.credibility = Math.max(0.3, mem.credibility - firm.charterDrift * 0.005);

      mem.pressureHistory.push({
        time: now,
        pressure: firm.pressureDebt
      });

      mem.lastTouched = null;
    }

    /* ---- ASSET ATTENTION FATIGUE ---- */
    for (const asset in MEMORY.assetMemory) {
      const a = MEMORY.assetMemory[asset];

      a.attentionScore *= 0.98;
      a.fatigue *= 0.97;

      if (a.attentionScore < 0.1) {
        a.fatigue += 0.02;
      }
    }

    /* ---- PERCEPTUAL DRIFT (GLOBAL) ---- */
    const driftFactor =
      PERCEPTION.driftSeed *
      Object.values(PERCEPTION.roleModifiers).reduce((a, b) => a + b, 0) /
      10;

    WORLD.timestamp = now;
    WORLD.globalDrift = driftFactor;

    /* ---- PERSIST ---- */
    fs.writeFileSync(MEMORY_PATH, JSON.stringify(MEMORY, null, 2));
    fs.writeFileSync(WORLD_PATH, JSON.stringify(WORLD, null, 2));

    this.emit("tick", {
      time: now,
      drift: driftFactor
    });
  }
}

/* ---------- EXPORT ---------- */
export const pulse = new Pulse();

/* ---------- AUTO-START (SANDBOX SAFE) ---------- */
pulse.start(1000);

/* ---------- STATUS ---------- */
console.log("🔗 PULSE ⇄ WORLD BIND ACTIVE");
console.log("→ Memory influences time");
console.log("→ Perception diverges by role");
console.log("→ Silence now compounds");
