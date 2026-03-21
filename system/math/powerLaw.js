export function powerLaw(alpha = 1.7, min = 0.0001, max = 1) {
  const r = Math.random();
  const value = min * Math.pow(1 - r, -1 / (alpha - 1));
  return Math.min(value, max);
}
