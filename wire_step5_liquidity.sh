#!/usr/bin/env bash
set -e

echo "💧 PANEL PROFITS — STEP 5: LIQUIDITY ACTORS"

# ----------------------------------
# 1. Liquidity Bus (SYSTEM)
# ----------------------------------
cat > system/liquidityBus.js <<'JS'
import EventEmitter from "events";

export const liquidityBus = new EventEmitter();
JS

# ----------------------------------
# 2. Actor Definitions
# ----------------------------------
cat > system/liquidityActors.js <<'JS'
export const ACTORS = {
  RETAIL: {
    baseVolume: 0.3,
    volatilityBias: 0.6,
    reactsTo: ["BREAKING"]
  },
  INSTITUTIONAL: {
    baseVolume: 0.8,
    volatilityBias: 0.3,
    reactsTo: ["ADVANCE", "BREAKING"]
  },
  WHALE: {
    baseVolume: 1.5,
    volatilityBias: 0.9,
    reactsTo: ["BREAKING"]
  },
  MARKET_MAKER: {
    baseVolume: 2.0,
    volatilityBias: 0.1,
    reactsTo: ["ALL"]
  }
};
JS

# ----------------------------------
# 3. Liquidity Controller
# ----------------------------------
cat > system/liquidityController.js <<'JS'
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
JS

# ----------------------------------
# 4. UI Bridge (OPTIONAL CONSUMER)
# ----------------------------------
mkdir -p ui/market

cat > ui/market/marketFeed.js <<'JS'
import { liquidityBus } from "../../system/liquidityBus.js";

export function subscribeMarketFeed(onUpdate) {
  liquidityBus.on("liquidity", snapshot => {
    onUpdate(snapshot);
  });
}
JS

# ----------------------------------
# 5. Bootstrap Wiring
# ----------------------------------
sed -i '/motionController/a import "./liquidityController.js";' system/bootstrapStep3.js

# ----------------------------------
# 6. Restart
# ----------------------------------
echo "♻️ Restarting system bootstrap"
node system/bootstrapStep3.js &

echo "✅ STEP 5 COMPLETE — MARKET NOW HAS REAL LIQUIDITY"
