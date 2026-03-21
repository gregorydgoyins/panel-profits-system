import { getMarketState } from "./backgroundEngine";

/**
 * HUMAN READABLE + COLOR CODED MARKET STATES
 */

export function getMarketLabel() {
  const s = getMarketState();

  switch (s) {
    case "premarket":
      return { label: "PRE-MARKET", color: "#ffaa33" };
    case "open":
      return { label: "MARKET OPEN", color: "#00ff90" };
    case "afterhours":
      return { label: "AFTER-HOURS", color: "#33aaff" };
    case "closed":
      return { label: "MARKET CLOSED", color: "#999999" };
    case "weekend":
      return { label: "WEEKEND", color: "#ff3377" };
    case "holiday":
      return { label: "HOLIDAY", color: "#ff4444" };
    default:
      return { label: "UNKNOWN", color: "#ffffff" };
  }
}
