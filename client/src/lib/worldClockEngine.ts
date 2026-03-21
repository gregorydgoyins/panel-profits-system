import { MARKETS, HOLIDAYS } from "./worldMarkets";

/**
 * Convert "HH:MM" into a Date object in target timezone
 */
function buildTime(tz, hhmm) {
  const [hh, mm] = hhmm.split(":").map(Number);
  const now = new Date();
  return new Date(
    new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      year: "numeric", month: "numeric", day: "numeric"
    }).format(now) + ` ${hh}:${mm}:00`
  );
}

function isBetween(now, start, end) {
  return now >= start && now <= end;
}

export function getMarketStateFor(exchangeKey) {
  const market = MARKETS[exchangeKey];
  if (!market) return "unknown";

  const now = new Date(
    new Date().toLocaleString("en-US", { timeZone: market.tz })
  );
  const day = now.getDay();
  const dateStr = now.toISOString().slice(0,10);

  // Weekend
  if (day === 0 || day === 6) return "weekend";

  // Holiday
  if (HOLIDAYS[market.holidayRegion]?.includes(dateStr)) return "holiday";

  // Pre-market
  if (market.pre) {
    const st = buildTime(market.tz, market.pre.start);
    const en = buildTime(market.tz, market.pre.end);
    if (isBetween(now, st, en)) return "premarket";
  }

  // Open
  if (Array.isArray(market.open)) {
    for (const window of market.open) {
      const st = buildTime(market.tz, window.start);
      const en = buildTime(market.tz, window.end);
      if (isBetween(now, st, en)) return "open";
    }
  } else {
    const st = buildTime(market.tz, market.open.start);
    const en = buildTime(market.tz, market.open.end);
    if (isBetween(now, st, en)) return "open";
  }

  // After-hours
  if (market.after) {
    const st = buildTime(market.tz, market.after.start);
    const en = buildTime(market.tz, market.after.end);
    if (isBetween(now, st, en)) return "afterhours";
  }

  return "closed";
}
