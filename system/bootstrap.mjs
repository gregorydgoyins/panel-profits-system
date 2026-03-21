// system/bootstrap.mjs

import { loadWorldState } from "./worldState.js";
import { resolveScreenState } from "./screenState.js";
import { selectProgram } from "./broadcastPrograms.js";
import { resolveAgency } from "./agencyRules.js";
import { buildRenderDirectives } from "./renderDirectives.js";

let SYSTEM = null;

export async function bootSystem() {
  const WORLD_STATE = await loadWorldState("WORLD_STATE_STEP16.json");

  const SCREEN_STATE = resolveScreenState(WORLD_STATE);

  const PROGRAM = selectProgram({
    screenState: SCREEN_STATE,
    timestamp: Date.now()
  });

  const AGENCY = resolveAgency({
    screenState: SCREEN_STATE,
    program: PROGRAM,
    userRole: WORLD_STATE.currentUserRole
  });

  const RENDER = buildRenderDirectives({
    screenState: SCREEN_STATE,
    program: PROGRAM,
    agency: AGENCY
  });

  SYSTEM = {
    WORLD_STATE,
    SCREEN_STATE,
    PROGRAM,
    AGENCY,
    RENDER
  };

  return SYSTEM;
}

export function getSystem() {
  if (!SYSTEM) throw new Error("System not booted");
  return SYSTEM;
}
