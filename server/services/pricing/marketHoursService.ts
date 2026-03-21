/**
 * MARKET HOURS SERVICE
 * 
 * Time-aware market state management for Panel Profits.
 * Controls when prices transition between states based on market hours.
 * 
 * Market Sessions:
 * - PRE_MARKET: 4:00 AM - 9:30 AM ET
 * - REGULAR: 9:30 AM - 4:00 PM ET
 * - AFTER_HOURS: 4:00 PM - 8:00 PM ET
 * - CLOSED: 8:00 PM - 4:00 AM ET
 * 
 * Effects on pricing:
 * - REGULAR: Full liquidity, tight spreads
 * - PRE_MARKET / AFTER_HOURS: Reduced liquidity, wider spreads
 * - CLOSED: Historical reference only, no trading
 */

export type MarketSession = 'PRE_MARKET' | 'REGULAR' | 'AFTER_HOURS' | 'CLOSED';

export interface MarketSchedule {
  preMarketStart: number;   // Hour in 24h format (local)
  regularStart: number;
  regularEnd: number;
  afterHoursEnd: number;
  timezone: string;
}

export interface MarketState {
  session: MarketSession;
  isOpen: boolean;
  canTrade: boolean;
  liquidityMultiplier: number;
  spreadMultiplier: number;
  confidenceDecay: number;
  nextSessionChange: Date;
  nextSession: MarketSession;
  minutesToNextSession: number;
}

export interface HolidaySchedule {
  date: string;           // YYYY-MM-DD
  name: string;
  session: 'CLOSED' | 'EARLY_CLOSE';
  closeHour?: number;     // For early close days
}

const DEFAULT_SCHEDULE: MarketSchedule = {
  preMarketStart: 4,      // 4:00 AM
  regularStart: 9,        // 9:30 AM (approximated to 9)
  regularEnd: 16,         // 4:00 PM
  afterHoursEnd: 20,      // 8:00 PM
  timezone: 'America/New_York'
};

const HOLIDAYS_2025: HolidaySchedule[] = [
  { date: '2025-01-01', name: 'New Year\'s Day', session: 'CLOSED' },
  { date: '2025-01-20', name: 'MLK Day', session: 'CLOSED' },
  { date: '2025-02-17', name: 'Presidents Day', session: 'CLOSED' },
  { date: '2025-04-18', name: 'Good Friday', session: 'CLOSED' },
  { date: '2025-05-26', name: 'Memorial Day', session: 'CLOSED' },
  { date: '2025-06-19', name: 'Juneteenth', session: 'CLOSED' },
  { date: '2025-07-03', name: 'Independence Day (Observed)', session: 'EARLY_CLOSE', closeHour: 13 },
  { date: '2025-07-04', name: 'Independence Day', session: 'CLOSED' },
  { date: '2025-09-01', name: 'Labor Day', session: 'CLOSED' },
  { date: '2025-11-27', name: 'Thanksgiving', session: 'CLOSED' },
  { date: '2025-11-28', name: 'Day After Thanksgiving', session: 'EARLY_CLOSE', closeHour: 13 },
  { date: '2025-12-24', name: 'Christmas Eve', session: 'EARLY_CLOSE', closeHour: 13 },
  { date: '2025-12-25', name: 'Christmas Day', session: 'CLOSED' }
];

const HOLIDAYS_2026: HolidaySchedule[] = [
  { date: '2026-01-01', name: 'New Year\'s Day', session: 'CLOSED' },
  { date: '2026-01-19', name: 'MLK Day', session: 'CLOSED' },
  { date: '2026-02-16', name: 'Presidents Day', session: 'CLOSED' },
  { date: '2026-04-03', name: 'Good Friday', session: 'CLOSED' },
  { date: '2026-05-25', name: 'Memorial Day', session: 'CLOSED' },
  { date: '2026-06-19', name: 'Juneteenth', session: 'CLOSED' },
  { date: '2026-07-03', name: 'Independence Day (Observed)', session: 'CLOSED' },
  { date: '2026-09-07', name: 'Labor Day', session: 'CLOSED' },
  { date: '2026-11-26', name: 'Thanksgiving', session: 'CLOSED' },
  { date: '2026-12-25', name: 'Christmas Day', session: 'CLOSED' }
];

const holidays: HolidaySchedule[] = [...HOLIDAYS_2025, ...HOLIDAYS_2026];

let schedule = { ...DEFAULT_SCHEDULE };
let forceSession: MarketSession | null = null;

export function getCurrentSession(now: Date = new Date()): MarketSession {
  if (forceSession) return forceSession;
  
  const dateStr = now.toISOString().slice(0, 10);
  const holiday = holidays.find(h => h.date === dateStr);
  
  if (holiday) {
    if (holiday.session === 'CLOSED') return 'CLOSED';
    if (holiday.session === 'EARLY_CLOSE' && holiday.closeHour) {
      const hour = now.getHours();
      if (hour >= holiday.closeHour) return 'CLOSED';
    }
  }
  
  const dayOfWeek = now.getDay();
  if (dayOfWeek === 0 || dayOfWeek === 6) return 'CLOSED';
  
  const hour = now.getHours();
  const minute = now.getMinutes();
  const timeDecimal = hour + minute / 60;
  
  if (timeDecimal >= schedule.preMarketStart && timeDecimal < schedule.regularStart + 0.5) {
    return 'PRE_MARKET';
  } else if (timeDecimal >= schedule.regularStart + 0.5 && timeDecimal < schedule.regularEnd) {
    return 'REGULAR';
  } else if (timeDecimal >= schedule.regularEnd && timeDecimal < schedule.afterHoursEnd) {
    return 'AFTER_HOURS';
  } else {
    return 'CLOSED';
  }
}

export function getMarketState(now: Date = new Date()): MarketState {
  const session = getCurrentSession(now);
  
  const sessionConfig: Record<MarketSession, {
    isOpen: boolean;
    canTrade: boolean;
    liquidityMultiplier: number;
    spreadMultiplier: number;
    confidenceDecay: number;
  }> = {
    PRE_MARKET: {
      isOpen: true,
      canTrade: true,
      liquidityMultiplier: 0.3,
      spreadMultiplier: 2.5,
      confidenceDecay: 0.02
    },
    REGULAR: {
      isOpen: true,
      canTrade: true,
      liquidityMultiplier: 1.0,
      spreadMultiplier: 1.0,
      confidenceDecay: 0
    },
    AFTER_HOURS: {
      isOpen: true,
      canTrade: true,
      liquidityMultiplier: 0.25,
      spreadMultiplier: 3.0,
      confidenceDecay: 0.03
    },
    CLOSED: {
      isOpen: false,
      canTrade: false,
      liquidityMultiplier: 0,
      spreadMultiplier: 0,
      confidenceDecay: 0.05
    }
  };
  
  const config = sessionConfig[session];
  const { nextSessionChange, nextSession } = getNextSessionChange(now);
  const minutesToNextSession = Math.floor((nextSessionChange.getTime() - now.getTime()) / 60000);
  
  return {
    session,
    ...config,
    nextSessionChange,
    nextSession,
    minutesToNextSession
  };
}

function getNextSessionChange(now: Date = new Date()): { nextSessionChange: Date; nextSession: MarketSession } {
  const hour = now.getHours();
  const today = new Date(now);
  today.setMinutes(0, 0, 0);
  
  const session = getCurrentSession(now);
  
  if (session === 'CLOSED') {
    let nextOpen = new Date(now);
    const dayOfWeek = now.getDay();
    
    if (dayOfWeek === 6) {
      nextOpen.setDate(nextOpen.getDate() + 2);
    } else if (dayOfWeek === 0) {
      nextOpen.setDate(nextOpen.getDate() + 1);
    } else if (hour >= schedule.afterHoursEnd) {
      nextOpen.setDate(nextOpen.getDate() + 1);
    }
    
    nextOpen.setHours(schedule.preMarketStart, 0, 0, 0);
    return { nextSessionChange: nextOpen, nextSession: 'PRE_MARKET' };
  }
  
  if (session === 'PRE_MARKET') {
    const regularOpen = new Date(today);
    regularOpen.setHours(schedule.regularStart, 30, 0, 0);
    return { nextSessionChange: regularOpen, nextSession: 'REGULAR' };
  }
  
  if (session === 'REGULAR') {
    const close = new Date(today);
    close.setHours(schedule.regularEnd, 0, 0, 0);
    return { nextSessionChange: close, nextSession: 'AFTER_HOURS' };
  }
  
  if (session === 'AFTER_HOURS') {
    const afterHoursClose = new Date(today);
    afterHoursClose.setHours(schedule.afterHoursEnd, 0, 0, 0);
    return { nextSessionChange: afterHoursClose, nextSession: 'CLOSED' };
  }
  
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(schedule.preMarketStart, 0, 0, 0);
  return { nextSessionChange: tomorrow, nextSession: 'PRE_MARKET' };
}

export function isMarketOpen(now: Date = new Date()): boolean {
  const session = getCurrentSession(now);
  return session !== 'CLOSED';
}

export function canTrade(now: Date = new Date()): boolean {
  return getMarketState(now).canTrade;
}

export function getHolidays(year: number): HolidaySchedule[] {
  return holidays.filter(h => h.date.startsWith(String(year)));
}

export function isHoliday(date: Date = new Date()): { isHoliday: boolean; holiday?: HolidaySchedule } {
  const dateStr = date.toISOString().slice(0, 10);
  const holiday = holidays.find(h => h.date === dateStr);
  return { isHoliday: !!holiday, holiday };
}

export function getSchedule(): MarketSchedule {
  return { ...schedule };
}

export function setSchedule(newSchedule: Partial<MarketSchedule>): void {
  schedule = { ...schedule, ...newSchedule };
}

export function forceMarketSession(session: MarketSession | null): void {
  forceSession = session;
}

export function getTimeUntilOpen(now: Date = new Date()): number {
  if (isMarketOpen(now)) return 0;
  
  const { nextSessionChange } = getNextSessionChange(now);
  return Math.floor((nextSessionChange.getTime() - now.getTime()) / 60000);
}

export function getTimeUntilClose(now: Date = new Date()): number {
  const session = getCurrentSession(now);
  if (session === 'CLOSED') return 0;
  
  const today = new Date(now);
  today.setHours(schedule.regularEnd, 0, 0, 0);
  
  if (session === 'AFTER_HOURS') {
    today.setHours(schedule.afterHoursEnd, 0, 0, 0);
  }
  
  return Math.max(0, Math.floor((today.getTime() - now.getTime()) / 60000));
}

export function getLiquidityMultiplier(now: Date = new Date()): number {
  return getMarketState(now).liquidityMultiplier;
}

export function getSpreadMultiplier(now: Date = new Date()): number {
  return getMarketState(now).spreadMultiplier;
}

export function resetSchedule(): void {
  schedule = { ...DEFAULT_SCHEDULE };
  forceSession = null;
}
