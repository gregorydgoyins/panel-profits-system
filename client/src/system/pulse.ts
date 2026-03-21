export type MarketPhase = "PRE" | "OPEN" | "AFTER";

type PulseSubscriber = (tick: number, phase: MarketPhase) => void;

class Pulse {
  private tick = 0;
  private phase: MarketPhase = "PRE";
  private subs = new Set<PulseSubscriber>();
  private id: number | null = null;

  start(intervalMs = 1000) {
    if (this.id) return;
    this.id = window.setInterval(() => {
      this.tick++;
      this.phase = this.computeMarketPhase();
      this.subs.forEach(fn => fn(this.tick, this.phase));
    }, intervalMs);
  }

  subscribe(fn: PulseSubscriber) {
    this.subs.add(fn);
    return () => this.subs.delete(fn);
  }

  private computeMarketPhase(): MarketPhase {
    const utc = new Date();
    const h = utc.getUTCHours();

    // NYSE reference in UTC
    if (h >= 13 && h < 20) return "OPEN";    // 9:30–16 NY
    if (h >= 10 && h < 13) return "PRE";
    return "AFTER";
  }

  getTick() {
    return this.tick;
  }

  getPhase() {
    return this.phase;
  }
}

export const pulse = new Pulse();
