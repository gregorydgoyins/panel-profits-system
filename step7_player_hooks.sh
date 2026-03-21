#!/usr/bin/env bash
set -e

echo "🔥 PANEL PROFITS — STEP 7: PLAYER INTERVENTION HOOKS"

mkdir -p system/players

# ----------------------------
# PLAYER ACTION TYPES
# ----------------------------
cat > system/players/actions.js <<'JS'
export const ACTIONS = {
  RESEARCH_SIGNAL: "RESEARCH_SIGNAL",
  WHISPER: "WHISPER",
  RECOMMENDATION: "RECOMMENDATION",
  DEAL_STRUCTURE: "DEAL_STRUCTURE",
  CAPITAL_FORMATION: "CAPITAL_FORMATION"
};
JS

# ----------------------------
# ROLE GATING
# ----------------------------
cat > system/players/roleGate.js <<'JS'
export function canPerform(role, action) {
  const map = {
    CLIENT: [],
    ASSOCIATE: ["RESEARCH_SIGNAL"],
    JUNIOR_BROKER: ["RESEARCH_SIGNAL", "WHISPER"],
    BROKER: ["RESEARCH_SIGNAL", "WHISPER", "RECOMMENDATION"],
    SENIOR_BROKER: ["RESEARCH_SIGNAL", "WHISPER", "RECOMMENDATION", "DEAL_STRUCTURE"],
    AGENCY_OWNER: Object.values
  };

  return map[role]?.includes(action) || false;
}
JS

# ----------------------------
# INTERVENTION ENGINE
# ----------------------------
cat > system/players/interventionEngine.js <<'JS'
import { canPerform } from "./roleGate.js";
import { ACTIONS } from "./actions.js";

export function intervene({ actor, role, action, target, world }) {
  if (!canPerform(role, action)) return;

  switch (action) {
    case ACTIONS.RESEARCH_SIGNAL:
      target.conviction = Math.min(1, target.conviction + 0.05);
      break;

    case ACTIONS.WHISPER:
      target.reputation = Math.min(1, target.reputation + 0.03);
      break;

    case ACTIONS.RECOMMENDATION:
      target.conviction = Math.min(1, target.conviction + 0.1);
      break;

    case ACTIONS.DEAL_STRUCTURE:
      target.capitalPool *= 1.01;
      break;

    case ACTIONS.CAPITAL_FORMATION:
      world.firms.push(target);
      break;
  }
}
JS

echo "✅ STEP 7 PLAYER HOOKS INSTALLED"
