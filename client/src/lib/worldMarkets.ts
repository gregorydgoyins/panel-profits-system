/**
 * TRUE WORLD MARKET HOURS (LOCAL TIME)
 * Source: official exchange data (mapped here directly)
 */

export const MARKETS = {
  NYSE: {
    tz: "America/New_York",
    pre:    { start: "06:00", end: "09:30" },
    open:   { start: "09:30", end: "16:00" },
    after:  { start: "16:00", end: "20:00" },
    holidayRegion: "US"
  },

  LSE: {
    tz: "Europe/London",
    pre:    null,
    open:   { start: "08:00", end: "16:30" },
    after:  null,
    holidayRegion: "UK"
  },

  HKEX: {
    tz: "Asia/Hong_Kong",
    pre: null,
    open: [
      { start: "09:30", end: "12:00" },
      { start: "13:00", end: "16:00" }
    ],
    after: null,
    holidayRegion: "HK"
  },

  JPX: {
    tz: "Asia/Tokyo",
    pre: null,
    open: [
      { start: "09:00", end: "11:30" },
      { start: "12:30", end: "15:00" }
    ],
    after: null,
    holidayRegion: "JP"
  },

  ASX: {
    tz: "Australia/Sydney",
    pre: null,
    open: { start: "10:00", end: "16:00" },
    after: null,
    holidayRegion: "AU"
  },

  TSX: {
    tz: "America/Toronto",
    pre:    { start: "07:00", end: "09:30" },
    open:   { start: "09:30", end: "16:00" },
    after:  { start: "16:00", end: "20:00" },
    holidayRegion: "CA"
  },

  NSE: {
    tz: "Asia/Kolkata",
    pre: null,
    open: { start: "09:15", end: "15:30" },
    after: null,
    holidayRegion: "IN"
  },

  BOVESPA: {
    tz: "America/Sao_Paulo",
    pre: null,
    open: { start: "10:00", end: "17:00" },
    after: null,
    holidayRegion: "BR"
  }
};


/**
 * FINANCIAL HOLIDAYS (MINIMAL, REAL)
 * If you want full calendars, we wire later.
 */

export const HOLIDAYS = {
  US: ["2025-01-01","2025-07-04","2025-12-25"],
  UK: ["2025-01-01","2025-12-25","2025-12-26"],
  HK: ["2025-01-01","2025-02-01","2025-12-25"],
  JP: ["2025-01-01","2025-02-11","2025-12-23"],
  AU: ["2025-01-01","2025-01-27","2025-12-25"],
  CA: ["2025-01-01","2025-07-01","2025-12-25"],
  IN: ["2025-01-26","2025-08-15","2025-10-02"],
  BR: ["2025-01-01","2025-02-28","2025-12-25"]
};
