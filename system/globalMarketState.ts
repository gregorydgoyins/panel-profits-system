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
