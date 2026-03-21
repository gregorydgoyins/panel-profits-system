/**
 * FIRM MARKET HOURS SERVICE
 * 
 * Applies firm timezone offsets to market hours calculations.
 * Each firm operates in its local time zone, affecting when they can trade.
 * 
 * Features:
 * - NY-relative offset calculations
 * - DST-aware transitions
 * - Firm-specific trading windows
 * - Cross-firm market overlap detection
 * - Global market hours visualization
 * 
 * All offsets are relative to New York (EST/EDT):
 * - Positive = ahead of NY (Europe, Asia)
 * - Negative = behind NY (Pacific, Hawaii)
 */

import {
  CANONICAL_FIRMS,
  FirmDefinition,
  getFirmById
} from '../../data/canonicalFirms.js';

export interface FirmMarketHours {
  firmId: string;
  firmName: string;
  timezone: string;
  currentOffset: number;
  localTime: Date;
  nyTime: Date;
  marketOpen: Date;
  marketClose: Date;
  isOpen: boolean;
  timeToOpen: number | null;
  timeToClose: number | null;
  session: 'PRE_MARKET' | 'REGULAR' | 'AFTER_HOURS' | 'CLOSED';
}

export interface MarketOverlap {
  firmIdA: string;
  firmIdB: string;
  overlapStartNY: Date;
  overlapEndNY: Date;
  overlapMinutes: number;
  overlapDescription: string;
}

export interface GlobalMarketWindow {
  hour: number;
  activeFirms: string[];
  firmCount: number;
  liquidityScore: number;
}

const MARKET_HOURS = {
  preMarketStart: 4,
  regularOpen: 9,
  regularOpenMinutes: 30,
  regularClose: 16,
  afterHoursEnd: 20
};

function isDST(date: Date): boolean {
  const jan = new Date(date.getFullYear(), 0, 1);
  const jul = new Date(date.getFullYear(), 6, 1);
  const stdOffset = Math.max(jan.getTimezoneOffset(), jul.getTimezoneOffset());
  return date.getTimezoneOffset() < stdOffset;
}

function getCurrentNYOffset(firm: FirmDefinition): number {
  const now = new Date();
  const nyIsDST = isDST(now);
  return nyIsDST ? firm.dstUtcOffset : firm.utcOffset;
}

function toNYTime(date: Date): Date {
  const nyOffset = isDST(date) ? -4 : -5;
  const utc = date.getTime() + (date.getTimezoneOffset() * 60000);
  return new Date(utc + (nyOffset * 3600000));
}

function fromNYTime(nyDate: Date): Date {
  const nyOffset = isDST(nyDate) ? -4 : -5;
  const utc = nyDate.getTime() - (nyOffset * 3600000);
  return new Date(utc - (nyDate.getTimezoneOffset() * 60000));
}

function toFirmLocalTime(nyDate: Date, firm: FirmDefinition): Date {
  const offset = getCurrentNYOffset(firm);
  return new Date(nyDate.getTime() + (offset * 3600000));
}

function toNYFromFirmLocal(localDate: Date, firm: FirmDefinition): Date {
  const offset = getCurrentNYOffset(firm);
  return new Date(localDate.getTime() - (offset * 3600000));
}

export function getFirmMarketHours(firmId: string): FirmMarketHours | null {
  const firm = getFirmById(firmId);
  if (!firm) return null;
  
  const now = new Date();
  const nyTime = toNYTime(now);
  const localTime = toFirmLocalTime(nyTime, firm);
  const currentOffset = getCurrentNYOffset(firm);
  
  const todayNY = new Date(nyTime);
  todayNY.setHours(MARKET_HOURS.regularOpen, MARKET_HOURS.regularOpenMinutes, 0, 0);
  const marketOpen = todayNY;
  
  const closeNY = new Date(nyTime);
  closeNY.setHours(MARKET_HOURS.regularClose, 0, 0, 0);
  const marketClose = closeNY;
  
  const nyHour = nyTime.getHours();
  const nyMinutes = nyTime.getMinutes();
  const nyTotalMinutes = nyHour * 60 + nyMinutes;
  
  const preMarketMinutes = MARKET_HOURS.preMarketStart * 60;
  const openMinutes = MARKET_HOURS.regularOpen * 60 + MARKET_HOURS.regularOpenMinutes;
  const closeMinutes = MARKET_HOURS.regularClose * 60;
  const afterHoursEndMinutes = MARKET_HOURS.afterHoursEnd * 60;
  
  let session: 'PRE_MARKET' | 'REGULAR' | 'AFTER_HOURS' | 'CLOSED';
  let isOpen: boolean;
  let timeToOpen: number | null = null;
  let timeToClose: number | null = null;
  
  const dayOfWeek = nyTime.getDay();
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  
  if (isWeekend) {
    session = 'CLOSED';
    isOpen = false;
    const daysUntilMonday = dayOfWeek === 0 ? 1 : 2;
    timeToOpen = daysUntilMonday * 24 * 60 + (openMinutes - nyTotalMinutes);
  } else if (nyTotalMinutes < preMarketMinutes) {
    session = 'CLOSED';
    isOpen = false;
    timeToOpen = preMarketMinutes - nyTotalMinutes;
  } else if (nyTotalMinutes < openMinutes) {
    session = 'PRE_MARKET';
    isOpen = true;
    timeToOpen = openMinutes - nyTotalMinutes;
    timeToClose = afterHoursEndMinutes - nyTotalMinutes;
  } else if (nyTotalMinutes < closeMinutes) {
    session = 'REGULAR';
    isOpen = true;
    timeToClose = closeMinutes - nyTotalMinutes;
  } else if (nyTotalMinutes < afterHoursEndMinutes) {
    session = 'AFTER_HOURS';
    isOpen = true;
    timeToClose = afterHoursEndMinutes - nyTotalMinutes;
  } else {
    session = 'CLOSED';
    isOpen = false;
    const nextOpenMinutes = (24 * 60 - nyTotalMinutes) + preMarketMinutes;
    timeToOpen = nextOpenMinutes;
  }
  
  return {
    firmId,
    firmName: firm.name,
    timezone: firm.timezone,
    currentOffset,
    localTime,
    nyTime,
    marketOpen,
    marketClose,
    isOpen,
    timeToOpen,
    timeToClose,
    session
  };
}

export function getAllFirmMarketHours(): FirmMarketHours[] {
  return CANONICAL_FIRMS
    .filter(f => f.isActive)
    .map(f => getFirmMarketHours(f.id))
    .filter((h): h is FirmMarketHours => h !== null);
}

export function getOpenFirms(): FirmDefinition[] {
  return CANONICAL_FIRMS
    .filter(f => f.isActive)
    .filter(f => {
      const hours = getFirmMarketHours(f.id);
      return hours?.isOpen === true;
    });
}

export function getMarketOverlap(firmIdA: string, firmIdB: string): MarketOverlap | null {
  const firmA = getFirmById(firmIdA);
  const firmB = getFirmById(firmIdB);
  if (!firmA || !firmB) return null;
  
  const offsetA = getCurrentNYOffset(firmA);
  const offsetB = getCurrentNYOffset(firmB);
  
  const aOpenNY = MARKET_HOURS.regularOpen + (MARKET_HOURS.regularOpenMinutes / 60);
  const aCloseNY = MARKET_HOURS.regularClose;
  const bOpenNY = MARKET_HOURS.regularOpen + (MARKET_HOURS.regularOpenMinutes / 60);
  const bCloseNY = MARKET_HOURS.regularClose;
  
  const aOpenLocal = aOpenNY + offsetA;
  const aCloseLocal = aCloseNY + offsetA;
  const bOpenLocal = bOpenNY + offsetB;
  const bCloseLocal = bCloseNY + offsetB;
  
  const overlapStart = Math.max(aOpenNY, bOpenNY);
  const overlapEnd = Math.min(aCloseNY, bCloseNY);
  const overlapMinutes = Math.max(0, (overlapEnd - overlapStart) * 60);
  
  if (overlapMinutes <= 0) {
    return null;
  }
  
  const now = new Date();
  const overlapStartDate = new Date(now);
  overlapStartDate.setHours(Math.floor(overlapStart), (overlapStart % 1) * 60, 0, 0);
  
  const overlapEndDate = new Date(now);
  overlapEndDate.setHours(Math.floor(overlapEnd), (overlapEnd % 1) * 60, 0, 0);
  
  return {
    firmIdA,
    firmIdB,
    overlapStartNY: overlapStartDate,
    overlapEndNY: overlapEndDate,
    overlapMinutes,
    overlapDescription: `${firmA.name} and ${firmB.name} overlap for ${Math.floor(overlapMinutes / 60)}h ${overlapMinutes % 60}m`
  };
}

export function getGlobalMarketWindow(): GlobalMarketWindow[] {
  const windows: GlobalMarketWindow[] = [];
  
  for (let hour = 0; hour < 24; hour++) {
    const activeFirms: string[] = [];
    
    for (const firm of CANONICAL_FIRMS.filter(f => f.isActive)) {
      const offset = getCurrentNYOffset(firm);
      const localHour = (hour + offset + 24) % 24;
      
      const openHour = MARKET_HOURS.regularOpen;
      const closeHour = MARKET_HOURS.regularClose;
      
      if (localHour >= openHour && localHour < closeHour) {
        activeFirms.push(firm.id);
      }
    }
    
    const liquidityScore = Math.min(1, activeFirms.length / 5);
    
    windows.push({
      hour,
      activeFirms,
      firmCount: activeFirms.length,
      liquidityScore
    });
  }
  
  return windows;
}

export function canFirmTradeNow(firmId: string): { canTrade: boolean; reason: string } {
  const hours = getFirmMarketHours(firmId);
  if (!hours) {
    return { canTrade: false, reason: 'Firm not found' };
  }
  
  if (!hours.isOpen) {
    const nextOpen = hours.timeToOpen 
      ? `${Math.floor(hours.timeToOpen / 60)}h ${hours.timeToOpen % 60}m`
      : 'unknown';
    return { 
      canTrade: false, 
      reason: `Market closed. Opens in ${nextOpen}` 
    };
  }
  
  return { canTrade: true, reason: `${hours.session} session active` };
}

export function formatFirmTime(firmId: string): string {
  const hours = getFirmMarketHours(firmId);
  if (!hours) return 'Unknown';
  
  const localTime = hours.localTime;
  const h = localTime.getHours().toString().padStart(2, '0');
  const m = localTime.getMinutes().toString().padStart(2, '0');
  
  return `${h}:${m} ${hours.timezone}`;
}

export function getTimeUntilClose(firmId: string): number | null {
  const hours = getFirmMarketHours(firmId);
  return hours?.timeToClose ?? null;
}

export {
  MARKET_HOURS,
  isDST,
  toNYTime,
  toFirmLocalTime
};
