import { DateTime } from "luxon";

export function getMarketState(dateUtc) {
  const ny = DateTime.fromJSDate(dateUtc, { zone: "utc" })
    .setZone("America/New_York");

  const weekday = ny.weekday; // 1–7
  const hour = ny.hour;
  const minute = ny.minute;
  const time = hour * 60 + minute;

  if (weekday >= 6) {
    return { state: "WEEKEND", sessionPhase: "DORMANT" };
  }

  if (time >= 480 && time < 570) {
    return { state: "PREMARKET", sessionPhase: "PRE_OPEN_STATION_RESET" };
  }

  if (time >= 570 && time < 960) {
    return { state: "MARKET_OPEN", sessionPhase: "OPENING_DRIVE" };
  }

  if (time >= 960 && time < 1170) {
    return { state: "AFTER_HOURS", sessionPhase: "AFTER_HOURS_THIN" };
  }

  return { state: "CLOSED", sessionPhase: "DORMANT" };
}
