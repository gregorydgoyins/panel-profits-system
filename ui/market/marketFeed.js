import { liquidityBus } from "../../system/liquidityBus.js";

export function subscribeMarketFeed(onUpdate) {
  liquidityBus.on("liquidity", snapshot => {
    onUpdate(snapshot);
  });
}
