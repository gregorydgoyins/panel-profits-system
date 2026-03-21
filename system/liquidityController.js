import { pulse } from "./pulse.js";
import { newsBus } from "./newsBus.js";
import { liquidityBus } from "./liquidityBus.js";
import { ACTORS } from "./liquidityActors.js";

let lastUrgency = "NORMAL";

newsBus.on("news", event => {
  lastUrgency = event.urgency || "NORMAL";
});

pulse.on("tick", ({ sessionPhase }) => {
  let totalVolume = 0;
  let volatility = 0;

  Object.values(ACTORS).forEach(actor => {
    let vol = actor.baseVolume;

    if (
      actor.reactsTo.includes("ALL") ||
      actor.reactsTo.includes(lastUrgency === "HIGH" ? "BREAKING" : "ADVANCE")
    ) {
      vol *= lastUrgency === "HIGH" ? 1.6 : 1.1;
    }

    if (sessionPhase === "AFTER_HOURS_THIN") vol *= 0.6;
    if (sessionPhase === "OPENING_DRIVE") vol *= 1.4;

    totalVolume += vol;
    volatility += vol * actor.volatilityBias;
  });

  liquidityBus.emit("liquidity", {
    volume: Number(totalVolume.toFixed(2)),
    volatility: Number(volatility.toFixed(2)),
    phase: sessionPhase
  });
});
