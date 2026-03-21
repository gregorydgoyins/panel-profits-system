#!/usr/bin/env bash
set -e

echo "🔥 PANEL PROFITS — STEP 6: LIQUIDITY ACTORS (ONE-OFF)"

# ----------------------------
# DIRECTORIES
# ----------------------------
mkdir -p system/liquidity
mkdir -p system/bootstrap

# ----------------------------
# ACTORS
# ----------------------------
cat > system/liquidity/actors.js <<'JS'
export class Client {
  constructor({ id, archetype, capital, psychology, house }) {
    this.id = id;
    this.archetype = archetype;
    this.capital = capital;
    this.psychology = psychology;
    this.house = house;
    this.conviction = 0.5;
    this.trust = 0.5;
  }
}

export class Broker {
  constructor({ id, house, skill, reputation }) {
    this.id = id;
    this.house = house;
    this.skill = skill;
    this.reputation = reputation;
  }
}

export class SeniorBroker extends Broker {
  constructor(opts) {
    super(opts);
    this.dealAccess = true;
  }
}

export class Firm {
  constructor({ id, house, capitalPool, assetBias, clocks }) {
    this.id = id;
    this.house = house;
    this.capitalPool = capitalPool;
    this.assetBias = assetBias;
    this.clocks = clocks;
  }
}
JS

# ----------------------------
# DISTRIBUTIONS
# ----------------------------
cat > system/liquidity/distributions.js <<'JS'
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
JS

# ----------------------------
# PSYCHOLOGY ENGINE
# ----------------------------
cat > system/liquidity/psychology.js <<'JS'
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
JS

# ----------------------------
# CAPITAL ALLOCATION
# ----------------------------
cat > system/liquidity/allocationEngine.js <<'JS'
export function allocateCapital(client, firm) {
  const flow = client.capital * client.conviction * 0.005;
  client.capital -= flow;
  firm.capitalPool += flow;
}
JS

# ----------------------------
# DISRUPTORS
# ----------------------------
cat > system/liquidity/disruptors.js <<'JS'
export function applyDisruptors(ctx, firms) {
  if (ctx.volatility > 0.85) {
    firms.forEach(f => {
      f.capitalPool *= 0.99;
    });
  }
}
JS

# ----------------------------
# LIQUIDITY TICK
# ----------------------------
cat > system/liquidity/liquidityTick.js <<'JS'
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
JS

# ----------------------------
# BOOTSTRAP
# ----------------------------
cat > system/bootstrap/step6_bootstrap.js <<'JS'
import { pulse } from "../pulse.js";
import { liquidityTick } from "../liquidity/liquidityTick.js";
import { seedFirms, seedBrokers, seedClients } from "../liquidity/distributions.js";

const houses = [
  { id: "ZGZ", house: "ROMAN", capital: 1e9, assetBias: {}, clocks: ["ROME"] },
  { id: "NORD", house: "NORSE", capital: 7e8, assetBias: {}, clocks: ["OSLO"] },
  { id: "HELIOS", house: "GREEK", capital: 8e8, assetBias: {}, clocks: ["ATHENS"] }
];

const world = {
  firms: seedFirms(houses),
  brokers: houses.flatMap(h => seedBrokers(40, h.house)),
  clients: houses.flatMap(h => seedClients(3000, h.house))
};

pulse.on("tick", ctx => liquidityTick(ctx, world));
pulse.start(1000);
JS

# ----------------------------
# RUN
# ----------------------------
echo "🚀 Launching Step 6 bootstrap"
node system/bootstrap/step6_bootstrap.js
