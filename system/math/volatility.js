import { powerLaw } from "./powerLaw.js";

export function volatility(liquidity, conviction) {
  const imbalance = Math.abs(0.5 - conviction) * 2;
  return powerLaw(1.8) * (1 + imbalance) / Math.max(0.1, liquidity);
}
