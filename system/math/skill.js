export function updateSkill(skill, success) {
  const decay = 0.995;
  const gain = success ? 0.002 : -0.001;
  return Math.max(0, Math.min(1, skill * decay + gain));
}
