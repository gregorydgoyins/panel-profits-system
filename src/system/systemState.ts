let WORLD_STATE: any = null;

export async function loadSystemState() {
  if (WORLD_STATE) return WORLD_STATE;

  const res = await fetch("/WORLD_STATE_STEP16.json");
  WORLD_STATE = await res.json();
  return WORLD_STATE;
}

export function getWorldState() {
  if (!WORLD_STATE) {
    throw new Error("WORLD_STATE not loaded");
  }
  return WORLD_STATE;
}
