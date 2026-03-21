let SYSTEM_STATE: any = null;

export async function loadSystemState() {
  if (SYSTEM_STATE) return SYSTEM_STATE;

  try {
    const res = await fetch("/WORLD_STATE_STEP16.json");
    const contentType = res.headers.get("content-type");
    
    if (!res.ok || !contentType?.includes("application/json")) {
      SYSTEM_STATE = {};
      return SYSTEM_STATE;
    }

    SYSTEM_STATE = await res.json();
    return SYSTEM_STATE;
  } catch (error) {
    SYSTEM_STATE = {};
    return SYSTEM_STATE;
  }
}

export function getSystemState() {
  if (!SYSTEM_STATE) {
    throw new Error("System state accessed before load");
  }
  return SYSTEM_STATE;
}
