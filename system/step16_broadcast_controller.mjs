/* ============================================================
   STEP 16 — GLOBAL BROADCAST CONTROLLER
   A: 24-Hour System State Map
   B: Role-Based Agency Filters
   C: Arrival Storyboard Logic
   ============================================================ */

import fs from "fs";
import path from "path";

/* ------------------------------------------------------------
   LOAD WORLD + PULSE CONTEXT
------------------------------------------------------------ */
const WORLD_PATH = "./WORLD_STATE_STEP6.json";

if (!fs.existsSync(WORLD_PATH)) {
  throw new Error("❌ STEP 16 FAILED: World state missing");
}

const WORLD = JSON.parse(fs.readFileSync(WORLD_PATH, "utf8"));
const NOW = new Date();

/* ------------------------------------------------------------
   A — SYSTEM STATE MAP (24/7 BROADCAST LOGIC)
------------------------------------------------------------ */

export const SYSTEM_STATES = {
  PRE_SESSION_RESET: {
    id: "PRE_SESSION_RESET",
    description: "Static window before session open",
    velocity: 0.05,
    narrative: false,
    motion: "STATIC",
    visibility: ["ALL"]
  },

  ACTIVE_MARKET: {
    id: "ACTIVE_MARKET",
    description: "Live global trading war room",
    velocity: 1.0,
    narrative: true,
    motion: "REACTIVE",
    visibility: ["ALL"]
  },

  AFTER_HOURS: {
    id: "AFTER_HOURS",
    description: "Interpretive global handoff state",
    velocity: 0.4,
    narrative: true,
    motion: "SLOW_PULSE",
    visibility: ["ASSOCIATE_PLUS"]
  },

  WEEKEND_PROGRAMMING: {
    id: "WEEKEND_PROGRAMMING",
    description: "Doctrine, analysis, and long-arc education",
    velocity: 0.2,
    narrative: true,
    motion: "FLOAT",
    visibility: ["CLIENT_PLUS"]
  }
};

/* Determine live system state */
function resolveSystemState(now) {
  const day = now.getUTCDay();
  const hour = now.getUTCHours();

  if (day === 0 || day === 6) return SYSTEM_STATES.WEEKEND_PROGRAMMING;
  if (hour >= 12 && hour < 13) return SYSTEM_STATES.PRE_SESSION_RESET;
  if (hour >= 13 && hour < 21) return SYSTEM_STATES.ACTIVE_MARKET;
  return SYSTEM_STATES.AFTER_HOURS;
}

const SYSTEM_STATE = resolveSystemState(NOW);

/* ------------------------------------------------------------
   B — AGENCY FILTERS (WHO SEES WHAT)
------------------------------------------------------------ */

export const ROLE_VISIBILITY = {
  CLIENT: {
    signals: "OUTCOMES_ONLY",
    alerts: false,
    commentary: "SUMMARY"
  },
  ASSOCIATE: {
    signals: "WEAK",
    alerts: true,
    commentary: "GUIDED"
  },
  JUNIOR_BROKER: {
    signals: "CONFLICTING",
    alerts: true,
    commentary: "MULTI_VECTOR"
  },
  BROKER: {
    signals: "EXECUTABLE",
    alerts: true,
    commentary: "ACTIONABLE"
  },
  SENIOR_BROKER: {
    signals: "PULSE_ECHO",
    alerts: true,
    commentary: "META_FLOW"
  },
  PARTNER: {
    signals: "CAPITAL_FLOW",
    alerts: true,
    commentary: "STRATEGIC"
  },
  C_LEVEL: {
    signals: "DOCTRINE_DRIFT",
    alerts: true,
    commentary: "SYSTEMIC"
  },
  AGENCY_OWNER: {
    signals: "STRUCTURAL_RISK",
    alerts: true,
    commentary: "FOUNDATIONAL"
  }
};

/* ------------------------------------------------------------
   C — ARRIVAL STORYBOARD (WHAT USERS EXPERIENCE)
------------------------------------------------------------ */

export function buildArrivalContext(role = "CLIENT") {
  const agency = ROLE_VISIBILITY[role] || ROLE_VISIBILITY.CLIENT;

  return {
    timestamp: NOW.toISOString(),
    systemState: SYSTEM_STATE.id,
    motionProfile: SYSTEM_STATE.motion,
    velocity: SYSTEM_STATE.velocity,
    narrativeEnabled: SYSTEM_STATE.narrative,
    role,
    perception: {
      signalClarity: agency.signals,
      alertsEnabled: agency.alerts,
      commentaryMode: agency.commentary
    },
    firstImpression:
      SYSTEM_STATE.id === "PRE_SESSION_RESET"
        ? "SILENCE_BEFORE_ACTION"
        : SYSTEM_STATE.id === "ACTIVE_MARKET"
        ? "IMMEDIATE_URGENCY"
        : SYSTEM_STATE.id === "AFTER_HOURS"
        ? "THINKING_TIME"
        : "DOCTRINE_AND_CONTEXT"
  };
}

/* ------------------------------------------------------------
   MATERIALIZE STEP 16
------------------------------------------------------------ */

const STEP16_OUTPUT = {
  generatedAt: NOW.toISOString(),
  systemState: SYSTEM_STATE,
  roles: ROLE_VISIBILITY,
  firmsOnline: WORLD.firms.filter(f => f.active).length,
  totalFirms: WORLD.firms.length
};

fs.writeFileSync(
  "./WORLD_STATE_STEP16.json",
  JSON.stringify(STEP16_OUTPUT, null, 2)
);

/* ------------------------------------------------------------
   LOG CONFIRMATION
------------------------------------------------------------ */

console.log("📡 STEP 16 — BROADCAST CONTROLLER ACTIVE");
console.log("→ System State:", SYSTEM_STATE.id);
console.log("→ Firms Online:", STEP16_OUTPUT.firmsOnline);
console.log("→ Arrival Logic Armed");
console.log("→ WORLD_STATE_STEP16.json written");
