import { getMarketState } from "./marketState";

export function resolveMotion() {
  const state = getMarketState();

  switch (state.phase) {
    case "MARKET_OPEN":
      return { speed: 1.0, intensity: 1.0, blur: 0 };
    case "PRE_MARKET":
      return { speed: 0.6, intensity: 0.7, blur: 0 };
    case "AFTER_HOURS":
      return { speed: 0.4, intensity: 0.5, blur: 1 };
    case "WEEKEND":
      return { speed: 0.15, intensity: 0.2, blur: 2 };
    case "HOLIDAY":
      return { speed: 0.1, intensity: 0.15, blur: 3 };
    default:
      return { speed: 0.3, intensity: 0.4, blur: 1 };
  }
}
