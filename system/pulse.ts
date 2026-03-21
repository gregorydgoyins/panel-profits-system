import { getGlobalMarketState } from "./globalMarketState";

type Listener = (
  tick: number,
  market: ReturnType<typeof getGlobalMarketState>
) => void;

class Pulse {
  private listeners = new Set<Listener>();
  private tick = 0;
  private timer: NodeJS.Timeout | null = null;

  start(interval = 1000) {
    if (this.timer) return;

    this.timer = setInterval(() => {
      this.tick++;
      const market = getGlobalMarketState();
      this.listeners.forEach(fn => fn(this.tick, market));
    }, interval);
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}

export const pulse = new Pulse();
