#!/usr/bin/env bash
set -e

echo "🔥 PANEL PROFITS — WIRING MARKET + PULSE + TICKERS"

mkdir -p system components

########################################
# 1. GLOBAL MARKET STATE
########################################
cat > system/globalMarketState.ts <<'TS'
import { DateTime } from "luxon";

export type Exchange = "NYSE" | "LSE" | "TSE";

export type MarketPhase =
  | "WEEKEND_CLOSED"
  | "HOLIDAY_CLOSED"
  | "PRE_MARKET"
  | "MARKET_OPEN"
  | "AFTER_HOURS"
  | "MARKET_CLOSED";

const EXCHANGES = {
  NYSE: {
    zone: "America/New_York",
    preOpen: 8 * 60,
    open: 9 * 60 + 30,
    close: 16 * 60,
    afterClose: 19 * 60 + 29
  },
  LSE: {
    zone: "Europe/London",
    open: 8 * 60,
    close: 16 * 60 + 30
  },
  TSE: {
    zone: "Asia/Tokyo",
    open: 9 * 60,
    close: 15 * 60
  }
} as const;

const HOLIDAYS: Record<Exchange, Set<string>> = {
  NYSE: new Set(["2025-01-01", "2025-12-25"]),
  LSE: new Set(["2025-01-01", "2025-12-25"]),
  TSE: new Set(["2025-01-01"])
};

function compute(exchange: Exchange, nowUTC = DateTime.utc()): MarketPhase {
  const cfg = EXCHANGES[exchange];
  const local = nowUTC.setZone(cfg.zone);
  const weekday = local.weekday;
  const minutes = local.hour * 60 + local.minute;
  const dateKey = local.toISODate();

  if (weekday === 6 || weekday === 7) return "WEEKEND_CLOSED";
  if (HOLIDAYS[exchange].has(dateKey)) return "HOLIDAY_CLOSED";

  if (cfg.preOpen && minutes >= cfg.preOpen && minutes < cfg.open)
    return "PRE_MARKET";

  if (minutes >= cfg.open && minutes <= cfg.close)
    return "MARKET_OPEN";

  if (cfg.afterClose && minutes > cfg.close && minutes <= cfg.afterClose)
    return "AFTER_HOURS";

  return "MARKET_CLOSED";
}

export function getGlobalMarketState() {
  const nowUTC = DateTime.utc();

  return {
    editorial: {
      exchange: "NYSE" as Exchange,
      phase: compute("NYSE", nowUTC)
    },
    local: {
      NYSE: compute("NYSE", nowUTC),
      LSE: compute("LSE", nowUTC),
      TSE: compute("TSE", nowUTC)
    }
  };
}
TS

########################################
# 2. PULSE
########################################
cat > system/pulse.ts <<'TS'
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
TS

########################################
# 3. NEWS TICKER
########################################
cat > components/NewsTicker.tsx <<'TSX'
import { useEffect, useState } from "react";
import { pulse } from "../system/pulse";

export function NewsTicker({ items }: { items: string[] }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    return pulse.subscribe((tick, market) => {
      const phase = market.editorial.phase;

      const advance =
        phase === "MARKET_OPEN" ? tick % 2 === 0 :
        phase === "PRE_MARKET" ? tick % 3 === 0 :
        phase === "AFTER_HOURS" ? tick % 4 === 0 :
        false;

      if (advance) {
        setIndex(i => (i + 1) % items.length);
      }
    });
  }, [items.length]);

  return <div>{items[index]}</div>;
}
TSX

########################################
# 4. STOCK TICKER
########################################
cat > components/StockTicker.tsx <<'TSX'
import { useEffect } from "react";
import { pulse } from "../system/pulse";

export function StockTicker() {
  useEffect(() => {
    return pulse.subscribe((_, market) => {
      const ny = market.editorial.phase;
      const global = market.local;

      if (ny === "MARKET_OPEN") {
        console.log("📈 NY MARKET OPEN — authoritative moves");
      }

      if (global.TSE === "MARKET_OPEN" || global.LSE === "MARKET_OPEN") {
        console.log("🌍 GLOBAL LIQUIDITY PRESSURE DETECTED");
      }
    });
  }, []);

  return <div>Stock Ticker</div>;
}
TSX

echo "✅ MARKET STATE, PULSE, AND TICKERS WIRED"
echo "👉 Next: import pulse.start(1000) once at app bootstrap"
