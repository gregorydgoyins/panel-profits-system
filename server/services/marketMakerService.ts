/**
 * MARKET MAKER / LIQUIDITY PROVIDER LAYER — STABILITY IS A PAID SERVICE
 * 
 * Market Makers exist to absorb flow, not to predict direction.
 * They are not traders. They are shock absorbers.
 * 
 * Liquidity is not free — it is rented under stress.
 */

import { v4 as uuidv4 } from 'uuid';
import { record, type EventType } from './observation/stenographer';

// ============================================================
// CUSTOM ERROR TYPES
// ============================================================

export class MarketMakerIntegrityViolation extends Error {
  constructor(message: string) {
    super(`MARKET_MAKER_INTEGRITY_VIOLATION: ${message}`);
    this.name = 'MarketMakerIntegrityViolation';
  }
}

export class SpreadViolation extends Error {
  constructor(message: string) {
    super(`SPREAD_VIOLATION: ${message}`);
    this.name = 'SpreadViolation';
  }
}

// ============================================================
// TYPES
// ============================================================

export type MMState = 'ACTIVE' | 'IMBALANCED' | 'STRESSED' | 'WITHDRAWAL' | 'REMOVED';

export type AssetClass = 'WAV' | 'AVE' | 'TAW';

export interface MarketMaker {
  id: string;
  name: string;
  houseId: string;
  state: MMState;
  capital: number;
  inventoryValue: number;
  inventoryImbalance: number; // -1 to 1, negative = short, positive = long
  currentSpread: number;
  baseSpread: number;
  volatilityModifier: number;
  systemStressPremium: number;
  quotesActive: boolean;
  licenseLevel: number; // 1-5, higher = more markets
  reputationScore: number;
  stressEvents: number;
  liquidityOfficerId: string;
  riskOfficerId: string;
  agencyOwnerId: string;
  createdAt: string;
  lastQuoteUpdate: string;
}

export interface Quote {
  id: string;
  marketMakerId: string;
  assetId: string;
  assetClass: AssetClass;
  bidPrice: number;
  askPrice: number;
  bidSize: number;
  askSize: number;
  spread: number;
  timestamp: string;
  active: boolean;
}

export interface InventoryPosition {
  assetId: string;
  assetClass: AssetClass;
  quantity: number; // positive = long, negative = short
  averageCost: number;
  currentValue: number;
}

export interface MMEvent {
  id: string;
  mmId: string;
  eventType: string;
  timestamp: string;
  actorId: string;
  actorRole: string;
  details: Record<string, any>;
  immutable: true;
}

// ============================================================
// CANONICAL TABLES (LOCKED)
// ============================================================

const BASE_SPREAD_BPS = 5; // 5 basis points
const MAX_SPREAD_BPS = 100; // 100 basis points max

const INVENTORY_IMBALANCE_THRESHOLDS = {
  WARNING: 0.30,
  STRESSED: 0.50,
  CRITICAL: 0.70
};

const SPREAD_CAPS = {
  NORMAL: 20,
  STRESSED: 50,
  CRISIS: 100
};

const ELIGIBLE_MARKETS: AssetClass[] = ['WAV', 'AVE', 'TAW'];

// ============================================================
// STATE
// ============================================================

const mmRegistry: Map<string, MarketMaker> = new Map();
const quoteRegistry: Map<string, Quote[]> = new Map();
const inventoryRegistry: Map<string, InventoryPosition[]> = new Map();
const eventRegistry: Map<string, MMEvent[]> = new Map();

let systemStressLevel = 0; // 0 = normal, 1 = stressed, 2 = crisis
let observationCallback: ((event: string, data: any) => void) | null = null;

// ============================================================
// OBSERVATION
// ============================================================

export function setObservationCallback(cb: (event: string, data: any) => void): void {
  observationCallback = cb;
}

function logObservation(event: EventType, data: any): void {
  const details = JSON.stringify(data);
  record('MARKET_MAKER', event, details);
  if (observationCallback) {
    observationCallback(event, data);
  }
}

function recordEvent(mmId: string, eventType: string, actorId: string, actorRole: string, details: Record<string, any>): void {
  const event: MMEvent = {
    id: uuidv4(),
    mmId,
    eventType,
    timestamp: new Date().toISOString(),
    actorId,
    actorRole,
    details,
    immutable: true
  };
  
  if (!eventRegistry.has(mmId)) {
    eventRegistry.set(mmId, []);
  }
  eventRegistry.get(mmId)!.push(event);
}

// ============================================================
// ROLE GATING
// ============================================================

function validateLiquidityOfficer(role: string): boolean {
  return role === 'LIQUIDITY_OFFICER' || role === 'LO';
}

function validateRiskOfficer(role: string): boolean {
  return role === 'RISK_OFFICER' || role === 'RO';
}

function validateAgencyOwner(role: string): boolean {
  return role === 'AGENCY_OWNER';
}

function validateCGO(role: string): boolean {
  return role === 'CGO';
}

// ============================================================
// MARKET MAKER CREATION
// ============================================================

export function createMarketMaker(
  name: string,
  capital: number,
  houseId: string,
  liquidityOfficerId: string,
  riskOfficerId: string,
  agencyOwnerId: string,
  creatorRole: string
): { success: boolean; mmId?: string; error?: string } {
  if (!validateAgencyOwner(creatorRole)) {
    return { success: false, error: 'Only Agency Owner can create market makers' };
  }
  
  if (capital <= 0) {
    return { success: false, error: 'Capital must be positive' };
  }
  
  const mm: MarketMaker = {
    id: uuidv4(),
    name,
    houseId,
    state: 'ACTIVE',
    capital,
    inventoryValue: 0,
    inventoryImbalance: 0,
    currentSpread: BASE_SPREAD_BPS,
    baseSpread: BASE_SPREAD_BPS,
    volatilityModifier: 0,
    systemStressPremium: 0,
    quotesActive: true,
    licenseLevel: 1,
    reputationScore: 100,
    stressEvents: 0,
    liquidityOfficerId,
    riskOfficerId,
    agencyOwnerId,
    createdAt: new Date().toISOString(),
    lastQuoteUpdate: new Date().toISOString()
  };
  
  mmRegistry.set(mm.id, mm);
  quoteRegistry.set(mm.id, []);
  inventoryRegistry.set(mm.id, []);
  eventRegistry.set(mm.id, []);
  
  recordEvent(mm.id, 'MM_CREATED', agencyOwnerId, 'AGENCY_OWNER', { name, capital });
  
  logObservation('MM_ACTIVATED', {
    mmId: mm.id,
    name,
    houseId
  });
  
  return { success: true, mmId: mm.id };
}

// ============================================================
// SPREAD MECHANICS
// ============================================================

export function calculateSpread(
  mmId: string,
  volatility: number,
  inventoryImbalance: number
): number {
  const mm = mmRegistry.get(mmId);
  if (!mm) return BASE_SPREAD_BPS;
  
  const baseSpread = mm.baseSpread;
  const volatilityModifier = volatility * 10; // 10 bps per 1% volatility
  const imbalanceModifier = Math.abs(inventoryImbalance) * 15; // 15 bps per 100% imbalance
  const stressPremium = systemStressLevel * 20; // 20 bps per stress level
  
  let totalSpread = baseSpread + volatilityModifier + imbalanceModifier + stressPremium;
  
  const maxSpread = systemStressLevel === 0 ? SPREAD_CAPS.NORMAL :
                    systemStressLevel === 1 ? SPREAD_CAPS.STRESSED : SPREAD_CAPS.CRISIS;
  
  totalSpread = Math.min(totalSpread, maxSpread);
  
  mm.volatilityModifier = volatilityModifier;
  mm.systemStressPremium = stressPremium;
  mm.currentSpread = totalSpread;
  
  return totalSpread;
}

export function updateQuote(
  mmId: string,
  assetId: string,
  assetClass: AssetClass,
  midPrice: number,
  bidSize: number,
  askSize: number,
  volatility: number,
  loRole: string
): { success: boolean; quote?: Quote; error?: string } {
  if (!validateLiquidityOfficer(loRole)) {
    return { success: false, error: 'Only Liquidity Officer can update quotes' };
  }
  
  const mm = mmRegistry.get(mmId);
  if (!mm) {
    return { success: false, error: 'Market Maker not found' };
  }
  
  if (mm.state === 'REMOVED') {
    return { success: false, error: 'Market Maker license revoked' };
  }
  
  if (!ELIGIBLE_MARKETS.includes(assetClass)) {
    return { success: false, error: `${assetClass} not eligible for market making` };
  }
  
  const spreadBps = calculateSpread(mmId, volatility, mm.inventoryImbalance);
  const halfSpread = (spreadBps / 10000) * midPrice / 2;
  
  const bidPrice = midPrice - halfSpread;
  const askPrice = midPrice + halfSpread;
  
  const quote: Quote = {
    id: uuidv4(),
    marketMakerId: mmId,
    assetId,
    assetClass,
    bidPrice: Math.round(bidPrice * 100) / 100,
    askPrice: Math.round(askPrice * 100) / 100,
    bidSize,
    askSize,
    spread: spreadBps,
    timestamp: new Date().toISOString(),
    active: true
  };
  
  const quotes = quoteRegistry.get(mmId)!;
  const existingIdx = quotes.findIndex(q => q.assetId === assetId && q.active);
  if (existingIdx >= 0) {
    quotes[existingIdx].active = false;
  }
  quotes.push(quote);
  
  mm.lastQuoteUpdate = new Date().toISOString();
  
  recordEvent(mmId, 'QUOTE_UPDATED', 'lo', 'LO', {
    assetId,
    bidPrice: quote.bidPrice,
    askPrice: quote.askPrice,
    spread: spreadBps
  });
  
  logObservation('MM_QUOTE_UPDATED', {
    mmId,
    assetId,
    spread: spreadBps
  });
  
  return { success: true, quote };
}

// ============================================================
// INVENTORY MANAGEMENT
// ============================================================

export function updateInventory(
  mmId: string,
  assetId: string,
  assetClass: AssetClass,
  quantityChange: number,
  price: number,
  loRole: string
): { success: boolean; error?: string } {
  if (!validateLiquidityOfficer(loRole)) {
    return { success: false, error: 'Only Liquidity Officer can update inventory' };
  }
  
  const mm = mmRegistry.get(mmId);
  if (!mm) {
    return { success: false, error: 'Market Maker not found' };
  }
  
  const inventory = inventoryRegistry.get(mmId)!;
  let position = inventory.find(p => p.assetId === assetId);
  
  if (!position) {
    position = {
      assetId,
      assetClass,
      quantity: 0,
      averageCost: 0,
      currentValue: 0
    };
    inventory.push(position);
  }
  
  if (quantityChange > 0) {
    const totalCost = position.averageCost * position.quantity + price * quantityChange;
    const newQuantity = position.quantity + quantityChange;
    position.averageCost = newQuantity > 0 ? totalCost / newQuantity : 0;
  }
  
  position.quantity += quantityChange;
  position.currentValue = position.quantity * price;
  
  recalculateInventoryMetrics(mm, inventory);
  
  checkInventoryStatus(mm);
  
  return { success: true };
}

function recalculateInventoryMetrics(mm: MarketMaker, inventory: InventoryPosition[]): void {
  let totalLong = 0;
  let totalShort = 0;
  let totalValue = 0;
  
  for (const pos of inventory) {
    if (pos.quantity > 0) {
      totalLong += pos.currentValue;
    } else {
      totalShort += Math.abs(pos.currentValue);
    }
    totalValue += Math.abs(pos.currentValue);
  }
  
  mm.inventoryValue = totalValue;
  
  if (totalValue > 0) {
    mm.inventoryImbalance = (totalLong - totalShort) / totalValue;
  } else {
    mm.inventoryImbalance = 0;
  }
}

function checkInventoryStatus(mm: MarketMaker): void {
  const previousState = mm.state;
  const imbalance = Math.abs(mm.inventoryImbalance);
  
  if (imbalance > INVENTORY_IMBALANCE_THRESHOLDS.CRITICAL) {
    if (mm.state !== 'WITHDRAWAL' && mm.state !== 'REMOVED') {
      mm.state = 'WITHDRAWAL';
      mm.stressEvents++;
      logStateTransition(mm.id, previousState, 'WITHDRAWAL', 'Critical inventory imbalance');
    }
  } else if (imbalance > INVENTORY_IMBALANCE_THRESHOLDS.STRESSED) {
    if (mm.state === 'ACTIVE' || mm.state === 'IMBALANCED') {
      mm.state = 'STRESSED';
      mm.stressEvents++;
      logStateTransition(mm.id, previousState, 'STRESSED', 'Stressed inventory imbalance');
    }
  } else if (imbalance > INVENTORY_IMBALANCE_THRESHOLDS.WARNING) {
    if (mm.state === 'ACTIVE') {
      mm.state = 'IMBALANCED';
      logStateTransition(mm.id, previousState, 'IMBALANCED', 'Inventory imbalance warning');
      
      logObservation('MM_INVENTORY_IMBALANCE', {
        mmId: mm.id,
        imbalance: mm.inventoryImbalance
      });
    }
  }
  
  if (mm.stressEvents >= 3) {
    mm.state = 'REMOVED';
    mm.quotesActive = false;
    logStateTransition(mm.id, previousState, 'REMOVED', 'Too many stress events');
    
    logObservation('MM_LICENSE_REVOKED', {
      mmId: mm.id,
      reason: 'Repeated stress events'
    });
  }
}

function logStateTransition(mmId: string, from: MMState, to: MMState, reason: string): void {
  recordEvent(mmId, 'STATE_TRANSITION', 'system', 'SYSTEM', { from, to, reason });
  logObservation('MM_STATE_TRANSITION', { mmId, from, to, reason });
}

// ============================================================
// FORCED INVENTORY RELEASE
// ============================================================

export function forceInventoryRelease(
  mmId: string,
  targetImbalance: number,
  roRole: string
): { success: boolean; releasedValue?: number; error?: string } {
  if (!validateRiskOfficer(roRole)) {
    return { success: false, error: 'Only Risk Officer can force inventory release' };
  }
  
  const mm = mmRegistry.get(mmId);
  if (!mm) {
    return { success: false, error: 'Market Maker not found' };
  }
  
  if (mm.state !== 'WITHDRAWAL' && mm.state !== 'STRESSED') {
    return { success: false, error: 'Market Maker not in stress state' };
  }
  
  const inventory = inventoryRegistry.get(mmId)!;
  let releasedValue = 0;
  
  const currentImbalance = mm.inventoryImbalance;
  const releaseDirection = currentImbalance > 0 ? 'LONG' : 'SHORT';
  
  for (const pos of inventory) {
    if (Math.abs(mm.inventoryImbalance) <= Math.abs(targetImbalance)) break;
    
    if ((releaseDirection === 'LONG' && pos.quantity > 0) ||
        (releaseDirection === 'SHORT' && pos.quantity < 0)) {
      
      const slippage = 0.02 + (mm.stressEvents * 0.01);
      const releasePrice = pos.currentValue / pos.quantity * (1 - slippage);
      
      releasedValue += Math.abs(pos.quantity * releasePrice);
      pos.quantity = 0;
      pos.currentValue = 0;
    }
    
    recalculateInventoryMetrics(mm, inventory);
  }
  
  mm.reputationScore = Math.max(0, mm.reputationScore - 10);
  
  if (Math.abs(mm.inventoryImbalance) < INVENTORY_IMBALANCE_THRESHOLDS.WARNING) {
    mm.state = 'ACTIVE';
  }
  
  recordEvent(mmId, 'FORCED_RELEASE', 'ro', 'RO', { releasedValue, newImbalance: mm.inventoryImbalance });
  
  logObservation('MM_FORCED_RELEASE', {
    mmId,
    releasedValue
  });
  
  return { success: true, releasedValue };
}

// ============================================================
// SPREAD ENFORCEMENT
// ============================================================

export function checkSpreadCompliance(mmId: string): { compliant: boolean; violation?: string } {
  const mm = mmRegistry.get(mmId);
  if (!mm) {
    return { compliant: false, violation: 'Market Maker not found' };
  }
  
  const maxSpread = systemStressLevel === 0 ? SPREAD_CAPS.NORMAL :
                    systemStressLevel === 1 ? SPREAD_CAPS.STRESSED : SPREAD_CAPS.CRISIS;
  
  if (mm.currentSpread > maxSpread) {
    return { compliant: false, violation: `Spread ${mm.currentSpread} exceeds cap ${maxSpread}` };
  }
  
  if (!mm.quotesActive && mm.state === 'ACTIVE') {
    return { compliant: false, violation: 'Active MM must maintain quotes' };
  }
  
  return { compliant: true };
}

export function enforceSpreadViolation(
  mmId: string,
  cgoRole: string
): { success: boolean; error?: string } {
  if (!validateCGO(cgoRole)) {
    return { success: false, error: 'Only CGO can enforce spread violations' };
  }
  
  const mm = mmRegistry.get(mmId);
  if (!mm) {
    return { success: false, error: 'Market Maker not found' };
  }
  
  const compliance = checkSpreadCompliance(mmId);
  if (compliance.compliant) {
    return { success: false, error: 'No violation to enforce' };
  }
  
  mm.reputationScore = Math.max(0, mm.reputationScore - 20);
  mm.stressEvents++;
  
  if (mm.stressEvents >= 2) {
    mm.state = 'WITHDRAWAL';
    
    logObservation('MM_SPREAD_WIDENED', {
      mmId,
      reason: 'Forced withdrawal due to spread violation'
    });
  }
  
  recordEvent(mmId, 'SPREAD_VIOLATION_ENFORCED', 'cgo', 'CGO', { violation: compliance.violation });
  
  return { success: true };
}

// ============================================================
// SYSTEM STRESS LEVEL
// ============================================================

export function setSystemStressLevel(level: number): void {
  systemStressLevel = Math.max(0, Math.min(2, level));
  
  for (const mm of mmRegistry.values()) {
    mm.systemStressPremium = systemStressLevel * 20;
  }
}

export function getSystemStressLevel(): number {
  return systemStressLevel;
}

// ============================================================
// STRUCTURAL ISOLATION
// ============================================================

export function attemptAccessPE(mmId: string): never {
  throw new MarketMakerIntegrityViolation('Market Makers cannot operate in Private Equity');
}

export function attemptAccessMunicipal(mmId: string): never {
  throw new MarketMakerIntegrityViolation('Market Makers cannot operate in locked municipal instruments');
}

export function attemptAccessIlliquid(mmId: string): never {
  throw new MarketMakerIntegrityViolation('Market Makers cannot operate in pre-event illiquid assets');
}

export function validateStructuralIsolation(): {
  canAccessPE: boolean;
  canAccessMunicipal: boolean;
  canAccessIlliquid: boolean;
  eligibleMarkets: AssetClass[];
} {
  return {
    canAccessPE: false,
    canAccessMunicipal: false,
    canAccessIlliquid: false,
    eligibleMarkets: ['WAV', 'AVE', 'TAW']
  };
}

// ============================================================
// QUERIES
// ============================================================

export function getMarketMaker(mmId: string): MarketMaker | undefined {
  return mmRegistry.get(mmId);
}

export function getQuotes(mmId: string): Quote[] {
  return quoteRegistry.get(mmId) || [];
}

export function getActiveQuotes(mmId: string): Quote[] {
  const quotes = quoteRegistry.get(mmId) || [];
  return quotes.filter(q => q.active);
}

export function getInventory(mmId: string): InventoryPosition[] {
  return inventoryRegistry.get(mmId) || [];
}

export function getEvents(mmId: string): MMEvent[] {
  return eventRegistry.get(mmId) || [];
}

export function getAllMarketMakers(): MarketMaker[] {
  return Array.from(mmRegistry.values());
}

export function getActiveMarketMakers(): MarketMaker[] {
  return Array.from(mmRegistry.values()).filter(mm => 
    mm.state === 'ACTIVE' || mm.state === 'IMBALANCED'
  );
}

// ============================================================
// STATS
// ============================================================

export function getMMStats(): {
  totalMMs: number;
  activeMMs: number;
  stressedMMs: number;
  removedMMs: number;
  totalCapital: number;
  totalInventory: number;
  averageSpread: number;
} {
  const all = Array.from(mmRegistry.values());
  const active = all.filter(mm => mm.state === 'ACTIVE');
  
  const avgSpread = active.length > 0 
    ? active.reduce((sum, mm) => sum + mm.currentSpread, 0) / active.length
    : 0;
  
  return {
    totalMMs: all.length,
    activeMMs: active.length,
    stressedMMs: all.filter(mm => mm.state === 'STRESSED' || mm.state === 'WITHDRAWAL').length,
    removedMMs: all.filter(mm => mm.state === 'REMOVED').length,
    totalCapital: all.reduce((sum, mm) => sum + mm.capital, 0),
    totalInventory: all.reduce((sum, mm) => sum + mm.inventoryValue, 0),
    averageSpread: avgSpread
  };
}

// ============================================================
// RESET (TESTING)
// ============================================================

export function resetAll(): void {
  mmRegistry.clear();
  quoteRegistry.clear();
  inventoryRegistry.clear();
  eventRegistry.clear();
  systemStressLevel = 0;
}
