import { resolveScreenState } from "./screenStateResolver";
import { LayoutA } from "./shells/LayoutA";
import { LayoutB } from "./shells/LayoutB";
import { LayoutC } from "./shells/LayoutC";

export function resolveLayout() {
  const state = resolveScreenState();

  switch (state) {
    case "RESET":
      return null;

    case "BREAKING":
      return LayoutA;

    case "LIVE_ANALYSIS":
      return LayoutB;

    case "AMBIENT":
    default:
      return LayoutC;
  }
}
