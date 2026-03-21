import EventEmitter from "events";
import { getMarketState } from "./marketState.js";

class Pulse extends EventEmitter {
  constructor() {
    super();
    this.interval = null;
    this.tickCount = 0;
  }

  start(ms = 1000) {
    if (this.interval) return;

    this.interval = setInterval(() => {
      this.tickCount++;

      const now = new Date();
      const market = getMarketState(now);

      this.emit("tick", {
        tick: this.tickCount,
        utc: now.toISOString(),
        marketState: market.state,
        sessionPhase: market.sessionPhase
      });

    }, ms);

    console.log("🫀 Pulse started @", ms, "ms");
  }
}

export const pulse = new Pulse();
