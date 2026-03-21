export function updateBelief(client, broker, ctx) {
  const pressure =
    broker.skill * 0.4 +
    broker.reputation * 0.3 -
    ctx.volatility * 0.3;

  client.conviction = clamp(client.conviction + pressure * 0.04);
  client.trust = clamp(client.trust + pressure * 0.02);
}

function clamp(v) {
  return Math.max(0, Math.min(1, v));
}
