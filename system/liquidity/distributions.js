import { Client, Broker, Firm } from "./actors.js";

export function seedFirms(configs) {
  return configs.map(c =>
    new Firm({
      id: c.id,
      house: c.house,
      capitalPool: c.capital,
      assetBias: c.assetBias,
      clocks: c.clocks
    })
  );
}

export function seedBrokers(count, house) {
  return Array.from({ length: count }).map((_, i) =>
    new Broker({
      id: `${house}-BR-${i}`,
      house,
      skill: Math.random(),
      reputation: Math.random()
    })
  );
}

export function seedClients(count, house) {
  return Array.from({ length: count }).map((_, i) =>
    new Client({
      id: `${house}-CL-${i}`,
      archetype: Math.random() < 0.05 ? "WHALE" : "RETAIL",
      capital: Math.random() ** 3,
      psychology: Math.random(),
      house
    })
  );
}
