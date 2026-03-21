export const VISUAL_GRAMMAR = {
  PRE_SESSION_RESET: {
    allow: ["STATIC", "GRID_SKELETON"],
    deny: ["TICKER", "CHART", "ALERT"]
  },
  ACTIVE_MARKET: {
    allow: ["TICKER", "LIVE_CHART", "ALERT"],
    deny: ["EMPTY", "STATIC"]
  },
  AFTER_HOURS: {
    allow: ["ANALYSIS", "REPLAY"],
    deny: ["FLASH_ALERT"]
  },
  WEEKEND_PROGRAMMING: {
    allow: ["LONG_FORM", "ARCHIVE"],
    deny: ["REALTIME_SIGNAL"]
  }
};
