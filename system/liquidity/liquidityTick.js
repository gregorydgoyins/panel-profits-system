import { updateBelief } from "./psychology.js";
import { allocateCapital } from "./allocationEngine.js";
import { applyDisruptors } from "./disruptors.js";

export function liquidityTick(ctx, world) {
  world.clients.forEach(client => {
    const broker =
      world.brokers[Math.floor(Math.random() * world.brokers.length)];
    updateBelief(client, broker, ctx);
    const firm = world.firms.find(f => f.house === client.house);
    allocateCapital(client, firm);
  });

  applyDisruptors(ctx, world.firms);
}
