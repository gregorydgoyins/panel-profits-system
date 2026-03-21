import { ASSETS, emptyBias } from "./assetRegistry.js";

export function makeBias(strong = [], weak = []) {
  const bias = emptyBias();
  strong.forEach(a => bias[a] = 0.6);
  weak.forEach(a => bias[a] = -0.5);
  return bias;
}
