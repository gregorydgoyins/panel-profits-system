// ======================================================
// PANEL PROFITS — STEP 6A + 6B + 6C (LOCKED)
// World Population, Firm Competence, Memory, Inertia
// ======================================================

import fs from "fs";

// ----------------------------
// 1. GLOBAL CONSTANTS (LOCKED)
// ----------------------------

const ASSET_CLASSES = [
  "EQUITIES",
  "OPTIONS",
  "FUTURES",
  "BONDS",
  "MUNICIPAL_BONDS",
  "COMMODITIES",
  "CRYPTO",
  "NFTS",
  "ETFS",
  "MUTUAL_FUNDS",
  "INDEX_PRODUCTS",
  "CREATOR_IPOS",
  "CHARACTER_IPOS",
  "KEY_ISSUES",
  "PHYSICAL_ART",
  "REAL_ASSETS",
  "DERIVATIVES_EXOTIC",
  "PRIVATE_EQUITY",
  "VENTURE",
  "SOVEREIGN_DEBT"
];

// NPC population — YOUR numbers, locked
const NPC_POPULATION = {
  CLIENTS: {
    BILLIONAIRES: 2700,
    HUNDRED_M_PLUS: 5600,
    TEN_M_PLUS: 24000,
    ONE_M_PLUS: 124000,
    RETAIL_ACTIVE: 1200
  },
  BROKERS: {
    ASSOCIATES_PC: "PLAYER_ONLY",
    JUNIOR_BROKERS_PC: "PLAYER_ONLY",
    BROKERS: 3200,
    SENIOR_BROKERS: 420,
    AGENCY_OWNERS: 85
  }
};

// ----------------------------
// 2. FIRMS (13 TOTAL)
// ----------------------------

const FIRMS = [
  { id: 1, active: true },
  { id: 2, active: true },
  { id: 3, active: true },
  { id: 4, active: true },
  { id: 5, active: true },
  { id: 6, active: true },
  { id: 7, active: true },
  { id: 8, active: true },
  { id: 9, active: true },
  { id: 10, active: true },
  { id: 11, active: false, trigger: "DISRUPTOR_EVENT" },
  { id: 12, active: false, trigger: "ENLIGHTENMENT_THRESHOLD" },
  { id: 13, active: false, trigger: "GLOBAL_CRISIS" }
];

// ----------------------------
// 3. COMPETENCE MATRIX
// ----------------------------
// 0.2 = incompetent
// 0.5 = baseline
// 0.8 = strong
// 1.2 = elite

function generateCompetence() {
  const matrix = {};
  for (const asset of ASSET_CLASSES) {
    const roll = Math.random();
    if (roll < 0.15) matrix[asset] = 0.2;
    else if (roll < 0.45) matrix[asset] = 0.5;
    else if (roll < 0.75) matrix[asset] = 0.8;
    else matrix[asset] = 1.2;
  }
  return matrix;
}

// ----------------------------
// 4. CLIENT PSYCHOLOGY
// ----------------------------

const CLIENT_PSYCHOLOGY_PROFILES = [
  "RISK_AVERSE",
  "NARRATIVE_DRIVEN",
  "VOLATILITY_SEEKER",
  "LONG_HORIZON",
  "SHORT_TERM_SPECULATOR",
  "IDEOLOGICAL",
  "STATUS_SEEKER"
];

function newClientMemory(firmId) {
  return {
    joinedFor: firmId,
    satisfaction: 1.0,
    betrayalSensitivity: Math.random(),
    loyaltyDecay: 0,
    lastShock: null
  };
}

// ----------------------------
// 5. BROKER PSYCHOLOGY
// ----------------------------

const BROKER_ARCHETYPES = [
  "HUNTER",
  "STEWARD",
  "TECHNICAL",
  "SALESMAN",
  "VISIONARY",
  "OPPORTUNIST"
];

// ----------------------------
// 6. FIRM INERTIA + STAGNATION
// ----------------------------

function newFirmState(firmId, active) {
  return {
    firmId,
    active,
    competence: generateCompetence(),
    charterDrift: 0,
    pressureDebt: 0,
    stagnationCounter: 0,
    clientLossRate: 0,
    brokerDefectionRisk: 0
  };
}

// ----------------------------
// 7. BUILD WORLD STATE
// ----------------------------

const WORLD = {
  assets: ASSET_CLASSES,
  population: NPC_POPULATION,
  firms: FIRMS.map(f => newFirmState(f.id, f.active)),
  clientPsychology: CLIENT_PSYCHOLOGY_PROFILES,
  brokerArchetypes: BROKER_ARCHETYPES,
  timestamp: new Date().toISOString()
};

// ----------------------------
// 8. WRITE LOCKED OUTPUT
// ----------------------------

fs.writeFileSync(
  "./WORLD_STATE_STEP6.json",
  JSON.stringify(WORLD, null, 2)
);

console.log("✅ STEP 6 (A+B+C) WORLD STATE LOCKED");
console.log("→ WORLD_STATE_STEP6.json generated");
console.log("→ Ready for Pulse + Step 7 binding");
