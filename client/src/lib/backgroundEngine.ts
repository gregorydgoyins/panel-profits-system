/**
 * Panel Profits — Background Engine (REAL FILES)
 * We map 4 real Supabase videos to 6 market states.
 */

const DAY =
  "https://ghjlzrmuugquumqwlqgl.supabase.co/storage/v1/object/public/background/14684007_1920_1080_30fps.mp4";

const NIGHT =
  "https://ghjlzrmuugquumqwlqgl.supabase.co/storage/v1/object/public/background/9629255-hd_1920_1080_24fps.mp4";

const GLOW =
  "https://ghjlzrmuugquumqwlqgl.supabase.co/storage/v1/object/public/background/7670836-hd_1920_1080_30fps.mp4";

const AMBIENT =
  "https://ghjlzrmuugquumqwlqgl.supabase.co/storage/v1/object/public/background/18069166-hd_1920_1080_24fps.mp4";


// ----------------------------------------------------
// MARKETS — REAL WORLD CLOCK LOGIC (NY GUIDES EVERYTHING)
// ----------------------------------------------------

function isWeekend(date: Date) {
  const d = date.getDay();
  return d === 0 || d === 6; // Sun or Sat
}

// US Market Holidays (minimal viable list to start)
function isHoliday(date: Date) {
  const mm = date.getMonth() + 1;
  const dd = date.getDate();

  // New Years
  if (mm === 1 && dd === 1) return true;
  // Independence Day
  if (mm === 7 && dd === 4) return true;
  // Christmas
  if (mm === 12 && dd === 25) return true;

  return false;
}

function getNYTimeParts() {
  const now = new Date();
  const options = { timeZone: "America/New_York" } as const;

  const hour = +now.toLocaleString("en-US", { ...options, hour: "2-digit", hour12: false });
  const minute = +now.toLocaleString("en-US", { ...options, minute: "2-digit" });

  return { hour, minute, now };
}

export function getMarketState() {
  const { hour, minute, now } = getNYTimeParts();

  if (isHoliday(now)) return "holiday";
  if (isWeekend(now)) return "weekend";

  const t = hour * 60 + minute;

  const PREMARKET_START = 6 * 60;      // 6:00
  const MARKET_OPEN = 9 * 60 + 30;     // 09:30
  const MARKET_CLOSE = 16 * 60;        // 16:00
  const AFTER_HOURS_END = 20 * 60;     // 20:00

  if (t >= PREMARKET_START && t < MARKET_OPEN) return "premarket";
  if (t >= MARKET_OPEN && t < MARKET_CLOSE) return "open";
  if (t >= MARKET_CLOSE && t < AFTER_HOURS_END) return "afterhours";

  return "closed";
}

export function getBackgroundVideoURL() {
  const state = getMarketState();

  switch (state) {
    case "premarket":
    case "afterhours":
      return GLOW;

    case "open":
      return DAY;

    case "closed":
      return NIGHT;

    case "weekend":
    case "holiday":
      return AMBIENT;

    default:
      return NIGHT;
  }
}
