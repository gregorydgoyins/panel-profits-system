import { getWorldState } from "../system/systemState";

export type ScreenState =
  | "RESET"
  | "BREAKING"
  | "LIVE_ANALYSIS"
  | "AMBIENT";

export function resolveScreenState(): ScreenState {
  const world = getWorldState();

  if (world.marketState === "RESET") {
    return "RESET";
  }

  if (world.flags?.breaking === true) {
    return "BREAKING";
  }

  if (world.marketState === "OPEN") {
    return "LIVE_ANALYSIS";
  }

  return "AMBIENT";
}
