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
