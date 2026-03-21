import { getMarketState } from "./marketState.js";

export function resolveMotionProfile() {
  const state = getMarketState();

  switch (state.sessionPhase) {
    case "OPENING_DRIVE":
      return { speed: 1.0, intensity: 1.0 };
    case "MIDDAY_DRIFT":
      return { speed: 0.5, intensity: 0.4 };
    case "AFTER_HOURS_THIN":
      return { speed: 0.3, intensity: 0.2 };
    default:
      return { speed: 0.2, intensity: 0.1 };
  }
}
