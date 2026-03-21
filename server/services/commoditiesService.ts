/**
 * PANEL PROFITS — COMMODITIES LAYER
 * Module: services/commodities
 * 
 * ═══════════════════════════════════════════════════════════════════════════════
 * VALIDITY DECLARATION — PATH A (BLENDED)
 * 
 * This module operates in PATH A with BLENDED values.
 * 
 * Key validity properties:
 * 1. DB Value: BLENDED — signals are observed (platform metrics), price is modeled
 *    (winsorized median + variance-based damping)
 * 2. Base Value: `signalDerivedMedian` — aggregated from multiple observed signals,
 *    NOT a synthetic rate or declared constant
 * 3. Physical vs Financial: PURELY FINANCIAL — abstract pressure indices, no physical
 *    inventory, no delivery, no storage costs
 * 4. Scarcity: NOT double-counted — SCARCITY_PRESSURE is itself a commodity category,
 *    not scarcity applied to another asset
 * 5. Time: Signal freshness only (MAX_SIGNAL_AGE_DAYS=30) — no storage costs,
 *    no convenience yield, no time value encoding
 * 6. Futures: NONE — spot-only instruments, no curve, no roll yield
 * 
 * COMMODITY CATEGORIES (DECLARED):
 * - ATTENTION: Platform engagement metrics
 * - MYTHICITY: Narrative significance pressure
 * - SCARCITY_PRESSURE: Supply constraint pressure
 * - CREATOR_GRAVITY: Creator influence clustering
 * 
 * PRICING FORMULA:
 * ```
 * signalDerivedMedian = median(winsorize(signal_values, 10%, 90%))
 * finalPrice = signalDerivedMedian × DAMPING_FACTORS[varianceRegime]
 * ```
 * 
 * Audit Status: ✅ VALID (passed 7-step gate 2026-02-02)
 * ═══════════════════════════════════════════════════════════════════════════════
 * 
 * Pure price abstraction. Non-productive assets.
 * Belief pressure, not ownership. No yield. No narrative authority.
 * 
 * GOVERNANCE:
 * - Senior Partner only (same gate as Options/Futures)
 * - Shared margin spine for derivatives
 * - VolatilityFactor = 0.25
 * - No WAV/AVE/TAW impact
 * - No rescue mechanics
 */

import { record } from './observation/stenographer';
import { 
  getOrCreateMarginAccount as getOptionsMarginAccount,
  MarginAccount,
  MAX_EXPOSURE_PER_PARTNER
} from './optionsService';

// ========================================
// TYPES & INTERFACES
// ========================================

export type CommodityCategory = 
  | 'ATTENTION'
  | 'MYTHICITY'
  | 'SCARCITY_PRESSURE'
  | 'CREATOR_GRAVITY';

export type CommodityStatus = 'HALTED' | 'ACTIVE';

export type DampingRegime = 'NORMAL' | 'ELEVATED' | 'EXTREME';

export type SignalSourceType = 
  // Attention signals
  | 'PLATFORM_VIEW_COUNT'
  | 'WATCHLIST_FREQUENCY'
  | 'DOSSIER_OPENS'
  | 'PORTFOLIO_EXPOSURE_DENSITY'
  | 'TRANSACTION_DENSITY'
  // Mythicity signals
  | 'REPRINT_FREQUENCY'
  | 'CONTINUITY_DISTURBANCE'
  | 'OBSERVATION_PERSISTENCE'
  | 'ANNIVERSARY_CYCLE'
  | 'CANON_RESET'
  // Scarcity signals
  | 'CENSUS_COMPRESSION'
  | 'FLOAT_EXHAUSTION'
  | 'ACQUISITION_DIFFICULTY'
  | 'SUPPLY_DEMAND_DIVERGENCE'
  // Creator Gravity signals
  | 'CROSS_TITLE_EXPOSURE'
  | 'RIGHTS_FRICTION'
  | 'PORTFOLIO_CLUSTERING'
  // Stub source (for initial implementation)
  | 'STUB_SOURCE';

export interface CommoditySignal {
  id: string;
  commodityId: string;
  sourceType: SignalSourceType;
  value: number;
  timestamp: Date;
  confidence: number; // 0-1
  readonly: true;
}

export interface Commodity {
  id: string;
  symbol: string;
  name: string;
  category: CommodityCategory;
  status: CommodityStatus;
  currentPrice: number | null;
  dampingRegime: DampingRegime;
  dampingFactor: number;
  createdAt: Date;
  lastPricedAt: Date | null;
  priceHistory: { price: number; timestamp: Date }[];
  rollingVariance: number;
  baselineVariance: number;
}

export interface CommodityPosition {
  id: string;
  commodityId: string;
  stewardId: string;
  quantity: number;
  entryPrice: number;
  currentValue: number;
  unrealizedPnL: number;
  openedAt: Date;
}

export interface SpotTrade {
  id: string;
  commodityId: string;
  stewardId: string;
  side: 'buy' | 'sell';
  quantity: number;
  price: number;
  timestamp: Date;
}

// ========================================
// CONSTANTS (GOVERNANCE-LOCKED)
// ========================================

export const COMMODITY_VOLATILITY_FACTOR = 0.25;

export const DAMPING_FACTORS: Record<DampingRegime, number> = {
  NORMAL: 1.00,
  ELEVATED: 0.85,
  EXTREME: 0.70,
} as const;

export const VARIANCE_THRESHOLDS = {
  ELEVATED: 1.5,  // σ > 1.5× baseline → ELEVATED
  EXTREME: 3.0,   // σ > 3.0× baseline → EXTREME
} as const;

export const MIN_VALID_SIGNALS = 3;
export const MAX_SIGNAL_AGE_DAYS = 30;
export const WINSORIZATION_LOWER = 0.10;
export const WINSORIZATION_UPPER = 0.90;

export const VALID_CATEGORIES: readonly CommodityCategory[] = [
  'ATTENTION',
  'MYTHICITY',
  'SCARCITY_PRESSURE',
  'CREATOR_GRAVITY',
] as const;

export const CATEGORY_SIGNAL_SOURCES: Record<CommodityCategory, SignalSourceType[]> = {
  ATTENTION: [
    'PLATFORM_VIEW_COUNT',
    'WATCHLIST_FREQUENCY',
    'DOSSIER_OPENS',
    'PORTFOLIO_EXPOSURE_DENSITY',
    'TRANSACTION_DENSITY',
    'STUB_SOURCE',
  ],
  MYTHICITY: [
    'REPRINT_FREQUENCY',
    'CONTINUITY_DISTURBANCE',
    'OBSERVATION_PERSISTENCE',
    'ANNIVERSARY_CYCLE',
    'CANON_RESET',
    'STUB_SOURCE',
  ],
  SCARCITY_PRESSURE: [
    'CENSUS_COMPRESSION',
    'FLOAT_EXHAUSTION',
    'ACQUISITION_DIFFICULTY',
    'SUPPLY_DEMAND_DIVERGENCE',
    'STUB_SOURCE',
  ],
  CREATOR_GRAVITY: [
    'CROSS_TITLE_EXPOSURE',
    'RIGHTS_FRICTION',
    'PORTFOLIO_CLUSTERING',
    'STUB_SOURCE',
  ],
} as const;

// Canonical commodity definitions
export const CANONICAL_COMMODITIES: { symbol: string; name: string; category: CommodityCategory }[] = [
  // Attention
  { symbol: 'ATTN_MAINSTREAM', name: 'Mainstream Attention', category: 'ATTENTION' },
  { symbol: 'ATTN_INDIE', name: 'Independent Attention', category: 'ATTENTION' },
  { symbol: 'ATTN_VINTAGE', name: 'Vintage Attention', category: 'ATTENTION' },
  // Mythicity
  { symbol: 'MYTH_ORIGIN', name: 'Origin Story Mythicity', category: 'MYTHICITY' },
  { symbol: 'MYTH_DEATH', name: 'Death Event Mythicity', category: 'MYTHICITY' },
  { symbol: 'MYTH_RETCON', name: 'Retcon Mythicity', category: 'MYTHICITY' },
  // Scarcity Pressure
  { symbol: 'SCARCITY_KEYS', name: 'Key Issue Scarcity', category: 'SCARCITY_PRESSURE' },
  { symbol: 'SCARCITY_NEWSSTAND', name: 'Newsstand Scarcity', category: 'SCARCITY_PRESSURE' },
  { symbol: 'SCARCITY_VARIANTS', name: 'Variant Scarcity', category: 'SCARCITY_PRESSURE' },
  // Creator Gravity
  { symbol: 'CREATOR_GRAVITY_A', name: 'A-List Creator Gravity', category: 'CREATOR_GRAVITY' },
  { symbol: 'CREATOR_GRAVITY_INDIE', name: 'Indie Creator Gravity', category: 'CREATOR_GRAVITY' },
];

// ========================================
// REGISTRIES (IN-MEMORY)
// ========================================

const commodityRegistry = new Map<string, Commodity>();
const signalRegistry = new Map<string, CommoditySignal[]>();
const positionRegistry = new Map<string, CommodityPosition[]>();
const tradeHistory: SpotTrade[] = [];
let commodityCounter = 0;
let signalCounter = 0;
let positionCounter = 0;
let tradeCounter = 0;

// ========================================
// TIER GATING
// ========================================

type StewardTier = 'player' | 'junior_broker' | 'senior_broker' | 'senior_partner' | 'agency_owner';

export function canTradeCommodity(tier: StewardTier): boolean {
  return tier === 'senior_partner';
}

export function canOperateCommodity(tier: StewardTier): boolean {
  return false; // Agency Owner has oversight only, cannot operate
}

export function validateTierAccess(tier: StewardTier): { allowed: boolean; reason?: string } {
  if (tier === 'player') {
    return { allowed: false, reason: 'RETAIL_NOT_PERMITTED' };
  }
  if (tier === 'junior_broker') {
    return { allowed: false, reason: 'JUNIOR_BROKER_NOT_PERMITTED' };
  }
  if (tier === 'senior_broker') {
    return { allowed: false, reason: 'SENIOR_BROKER_NOT_PERMITTED' };
  }
  if (tier === 'agency_owner') {
    return { allowed: false, reason: 'AGENCY_OWNER_OVERSIGHT_ONLY' };
  }
  if (tier === 'senior_partner') {
    return { allowed: true };
  }
  return { allowed: false, reason: 'UNKNOWN_TIER' };
}

// ========================================
// CATEGORY VALIDATION
// ========================================

export function isValidCategory(category: string): category is CommodityCategory {
  return VALID_CATEGORIES.includes(category as CommodityCategory);
}

export function validateSignalSource(category: CommodityCategory, sourceType: SignalSourceType): boolean {
  return CATEGORY_SIGNAL_SOURCES[category].includes(sourceType);
}

// ========================================
// SIGNAL MANAGEMENT
// ========================================

export function ingestSignal(
  commodityId: string,
  sourceType: SignalSourceType,
  value: number,
  confidence: number,
  timestamp: Date = new Date()
): { success: boolean; signalId?: string; error?: string } {
  const commodity = commodityRegistry.get(commodityId);
  if (!commodity) {
    return { success: false, error: 'COMMODITY_NOT_FOUND' };
  }

  if (!validateSignalSource(commodity.category, sourceType)) {
    return { success: false, error: 'INVALID_SIGNAL_SOURCE_FOR_CATEGORY' };
  }

  if (confidence < 0 || confidence > 1) {
    return { success: false, error: 'INVALID_CONFIDENCE' };
  }

  if (value < 0) {
    return { success: false, error: 'NEGATIVE_VALUE_NOT_ALLOWED' };
  }

  const signalId = `SIG-${++signalCounter}`;
  const signal: CommoditySignal = {
    id: signalId,
    commodityId,
    sourceType,
    value,
    timestamp,
    confidence,
    readonly: true,
  };

  const signals = signalRegistry.get(commodityId) || [];
  signals.push(signal);
  signalRegistry.set(commodityId, signals);

  record('COMMODITIES', 'COMMODITY_SIGNAL_INGESTED', 
    `signal=${signalId} commodity=${commodityId} source=${sourceType} value=${value.toFixed(4)} confidence=${confidence.toFixed(2)}`);

  return { success: true, signalId };
}

export function getValidSignals(commodityId: string): CommoditySignal[] {
  const signals = signalRegistry.get(commodityId) || [];
  const now = new Date();
  const maxAge = MAX_SIGNAL_AGE_DAYS * 24 * 60 * 60 * 1000;

  return signals.filter(s => {
    const age = now.getTime() - s.timestamp.getTime();
    return age <= maxAge && s.confidence > 0;
  });
}

export function getUniqueSourceSignals(commodityId: string): CommoditySignal[] {
  const validSignals = getValidSignals(commodityId);
  const seenSources = new Set<string>();
  const uniqueSignals: CommoditySignal[] = [];

  // Sort by timestamp descending to get most recent per source
  validSignals.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

  for (const signal of validSignals) {
    // STUB_SOURCE signals are treated as unique by their id (for testing)
    // Real signals are unique by source type
    const key = signal.sourceType === 'STUB_SOURCE' 
      ? `STUB_${signal.id}` 
      : signal.sourceType;
    
    if (!seenSources.has(key)) {
      seenSources.add(key);
      uniqueSignals.push(signal);
    }
  }

  return uniqueSignals;
}

// ========================================
// PRICING ENGINE
// ========================================

function winsorize(values: number[]): number[] {
  if (values.length < 3) return values;

  const sorted = [...values].sort((a, b) => a - b);
  const lowerIdx = Math.floor(values.length * WINSORIZATION_LOWER);
  const upperIdx = Math.ceil(values.length * WINSORIZATION_UPPER) - 1;
  const lowerBound = sorted[lowerIdx];
  const upperBound = sorted[upperIdx];

  return values.map(v => Math.max(lowerBound, Math.min(upperBound, v)));
}

function calculateMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function calculateVariance(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const squaredDiffs = values.map(v => Math.pow(v - mean, 2));
  return squaredDiffs.reduce((a, b) => a + b, 0) / values.length;
}

export function determineDampingRegime(
  currentVariance: number, 
  baselineVariance: number
): DampingRegime {
  if (baselineVariance === 0) return 'NORMAL';
  
  const ratio = currentVariance / baselineVariance;
  
  if (ratio > VARIANCE_THRESHOLDS.EXTREME) {
    return 'EXTREME';
  } else if (ratio > VARIANCE_THRESHOLDS.ELEVATED) {
    return 'ELEVATED';
  }
  return 'NORMAL';
}

export function calculateCommodityPrice(commodityId: string): { 
  success: boolean; 
  price?: number; 
  error?: string;
  validSignalCount?: number;
  dampingApplied?: number;
} {
  const commodity = commodityRegistry.get(commodityId);
  if (!commodity) {
    return { success: false, error: 'COMMODITY_NOT_FOUND' };
  }

  const uniqueSignals = getUniqueSourceSignals(commodityId);
  
  if (uniqueSignals.length < MIN_VALID_SIGNALS) {
    return { 
      success: false, 
      error: 'INSUFFICIENT_SIGNALS',
      validSignalCount: uniqueSignals.length
    };
  }

  const values = uniqueSignals.map(s => s.value);
  const winsorized = winsorize(values);
  // VALIDITY: This is NOT an observed price - it's aggregated from platform signals
  const signalDerivedMedian = calculateMedian(winsorized);
  const dampingFactor = DAMPING_FACTORS[commodity.dampingRegime];
  const finalPrice = signalDerivedMedian * dampingFactor;

  return {
    success: true,
    price: finalPrice,
    validSignalCount: uniqueSignals.length,
    dampingApplied: dampingFactor,
  };
}

export function updateCommodityPrice(commodityId: string): {
  success: boolean;
  newPrice?: number;
  previousPrice?: number | null;
  error?: string;
  halted?: boolean;
} {
  const commodity = commodityRegistry.get(commodityId);
  if (!commodity) {
    return { success: false, error: 'COMMODITY_NOT_FOUND' };
  }

  const priceResult = calculateCommodityPrice(commodityId);
  
  if (!priceResult.success) {
    // Halt the commodity if insufficient signals
    if (commodity.status !== 'HALTED') {
      commodity.status = 'HALTED';
      record('COMMODITIES', 'COMMODITY_HALTED',
        `commodity=${commodityId} reason=INSUFFICIENT_SIGNALS count=${priceResult.validSignalCount || 0}`);
    }
    return { 
      success: false, 
      error: priceResult.error, 
      halted: true,
      previousPrice: commodity.currentPrice
    };
  }

  const previousPrice = commodity.currentPrice;
  commodity.currentPrice = priceResult.price!;
  commodity.lastPricedAt = new Date();
  commodity.dampingFactor = priceResult.dampingApplied!;
  commodity.priceHistory.push({ price: priceResult.price!, timestamp: new Date() });

  // Update variance
  if (commodity.priceHistory.length >= 2) {
    const recentPrices = commodity.priceHistory.slice(-30).map(p => p.price);
    commodity.rollingVariance = calculateVariance(recentPrices);
    
    if (commodity.priceHistory.length >= 30 && commodity.baselineVariance === 0) {
      commodity.baselineVariance = commodity.rollingVariance;
    }

    const newRegime = determineDampingRegime(commodity.rollingVariance, commodity.baselineVariance);
    if (newRegime !== commodity.dampingRegime) {
      const oldRegime = commodity.dampingRegime;
      commodity.dampingRegime = newRegime;
      commodity.dampingFactor = DAMPING_FACTORS[newRegime];
      record('COMMODITIES', 'COMMODITY_DAMPING_CHANGED',
        `commodity=${commodityId} from=${oldRegime} to=${newRegime} factor=${commodity.dampingFactor}`);
    }
  }

  // Activate if previously halted
  if (commodity.status === 'HALTED') {
    commodity.status = 'ACTIVE';
    record('COMMODITIES', 'COMMODITY_ACTIVATED',
      `commodity=${commodityId} price=${priceResult.price!.toFixed(4)}`);
  }

  record('COMMODITIES', 'COMMODITY_PRICE_UPDATED',
    `commodity=${commodityId} price=${priceResult.price!.toFixed(4)} signals=${priceResult.validSignalCount} damping=${priceResult.dampingApplied}`);

  return {
    success: true,
    newPrice: priceResult.price,
    previousPrice,
    halted: false,
  };
}

// ========================================
// COMMODITY CREATION & MANAGEMENT
// ========================================

export function createCommodity(
  symbol: string,
  name: string,
  category: CommodityCategory
): { success: boolean; commodityId?: string; error?: string } {
  if (!isValidCategory(category)) {
    return { success: false, error: 'INVALID_CATEGORY' };
  }

  // Check for duplicate symbol
  for (const [, comm] of commodityRegistry) {
    if (comm.symbol === symbol) {
      return { success: false, error: 'DUPLICATE_SYMBOL' };
    }
  }

  const commodityId = `COMM-${++commodityCounter}`;
  const commodity: Commodity = {
    id: commodityId,
    symbol,
    name,
    category,
    status: 'HALTED', // Always starts halted until signals exist
    currentPrice: null,
    dampingRegime: 'NORMAL',
    dampingFactor: DAMPING_FACTORS.NORMAL,
    createdAt: new Date(),
    lastPricedAt: null,
    priceHistory: [],
    rollingVariance: 0,
    baselineVariance: 0,
  };

  commodityRegistry.set(commodityId, commodity);
  signalRegistry.set(commodityId, []);

  record('COMMODITIES', 'COMMODITY_CREATED',
    `id=${commodityId} symbol=${symbol} category=${category} status=HALTED`);

  return { success: true, commodityId };
}

export function getCommodity(commodityId: string): Commodity | undefined {
  return commodityRegistry.get(commodityId);
}

export function getCommodityBySymbol(symbol: string): Commodity | undefined {
  for (const [, comm] of commodityRegistry) {
    if (comm.symbol === symbol) {
      return comm;
    }
  }
  return undefined;
}

export function getAllCommodities(): Commodity[] {
  return Array.from(commodityRegistry.values());
}

// ========================================
// SPOT TRADING
// ========================================

export function executeCommodityTrade(
  stewardId: string,
  stewardTier: StewardTier,
  commodityId: string,
  side: 'buy' | 'sell',
  quantity: number
): { 
  success: boolean; 
  tradeId?: string; 
  positionId?: string;
  executedPrice?: number;
  error?: string;
} {
  // Tier check
  const tierCheck = validateTierAccess(stewardTier);
  if (!tierCheck.allowed) {
    return { success: false, error: tierCheck.reason };
  }

  // Commodity check
  const commodity = commodityRegistry.get(commodityId);
  if (!commodity) {
    return { success: false, error: 'COMMODITY_NOT_FOUND' };
  }

  if (commodity.status === 'HALTED') {
    return { success: false, error: 'COMMODITY_HALTED' };
  }

  if (commodity.currentPrice === null) {
    return { success: false, error: 'NO_PRICE_AVAILABLE' };
  }

  if (quantity <= 0) {
    return { success: false, error: 'INVALID_QUANTITY' };
  }

  // Get existing positions
  const positions = positionRegistry.get(stewardId) || [];
  const existingPosition = positions.find(p => p.commodityId === commodityId);

  if (side === 'sell') {
    if (!existingPosition || existingPosition.quantity < quantity) {
      return { success: false, error: 'INSUFFICIENT_POSITION' };
    }
  }

  const executedPrice = commodity.currentPrice;
  const tradeValue = quantity * executedPrice;

  // Record trade
  const tradeId = `CTRD-${++tradeCounter}`;
  const trade: SpotTrade = {
    id: tradeId,
    commodityId,
    stewardId,
    side,
    quantity,
    price: executedPrice,
    timestamp: new Date(),
  };
  tradeHistory.push(trade);

  // Update position
  let positionId: string;
  if (side === 'buy') {
    if (existingPosition) {
      // Average into existing position
      const totalQuantity = existingPosition.quantity + quantity;
      const totalCost = (existingPosition.quantity * existingPosition.entryPrice) + tradeValue;
      existingPosition.quantity = totalQuantity;
      existingPosition.entryPrice = totalCost / totalQuantity;
      existingPosition.currentValue = totalQuantity * executedPrice;
      existingPosition.unrealizedPnL = existingPosition.currentValue - totalCost;
      positionId = existingPosition.id;
    } else {
      // Create new position
      positionId = `CPOS-${++positionCounter}`;
      const newPosition: CommodityPosition = {
        id: positionId,
        commodityId,
        stewardId,
        quantity,
        entryPrice: executedPrice,
        currentValue: tradeValue,
        unrealizedPnL: 0,
        openedAt: new Date(),
      };
      positions.push(newPosition);
      positionRegistry.set(stewardId, positions);
    }
  } else {
    // Sell
    existingPosition!.quantity -= quantity;
    if (existingPosition!.quantity === 0) {
      const idx = positions.indexOf(existingPosition!);
      positions.splice(idx, 1);
    } else {
      existingPosition!.currentValue = existingPosition!.quantity * executedPrice;
      existingPosition!.unrealizedPnL = existingPosition!.currentValue - 
        (existingPosition!.quantity * existingPosition!.entryPrice);
    }
    positionId = existingPosition!.id;
  }

  record('COMMODITIES', 'COMMODITY_TRADE_EXECUTED',
    `trade=${tradeId} commodity=${commodityId} side=${side} qty=${quantity} price=${executedPrice.toFixed(4)} steward=${stewardId}`);

  return {
    success: true,
    tradeId,
    positionId,
    executedPrice,
  };
}

export function getPositions(stewardId: string): CommodityPosition[] {
  return positionRegistry.get(stewardId) || [];
}

export function getCommodityPosition(stewardId: string, commodityId: string): CommodityPosition | undefined {
  const positions = positionRegistry.get(stewardId) || [];
  return positions.find(p => p.commodityId === commodityId);
}

// ========================================
// GOVERNANCE CONTROLS
// ========================================

export function governanceForceHalt(commodityId: string, reason: string): { success: boolean; error?: string } {
  const commodity = commodityRegistry.get(commodityId);
  if (!commodity) {
    return { success: false, error: 'COMMODITY_NOT_FOUND' };
  }

  commodity.status = 'HALTED';
  record('COMMODITIES', 'COMMODITY_GOVERNANCE_HALT',
    `commodity=${commodityId} reason=${reason}`);

  return { success: true };
}

export function governanceResumePricing(commodityId: string): { success: boolean; error?: string } {
  const commodity = commodityRegistry.get(commodityId);
  if (!commodity) {
    return { success: false, error: 'COMMODITY_NOT_FOUND' };
  }

  // Can only resume if we have enough signals
  const uniqueSignals = getUniqueSourceSignals(commodityId);
  if (uniqueSignals.length < MIN_VALID_SIGNALS) {
    return { success: false, error: 'CANNOT_RESUME_INSUFFICIENT_SIGNALS' };
  }

  // Force price update
  const priceResult = updateCommodityPrice(commodityId);
  if (!priceResult.success) {
    return { success: false, error: priceResult.error };
  }

  record('COMMODITIES', 'COMMODITY_GOVERNANCE_RESUMED',
    `commodity=${commodityId} price=${priceResult.newPrice?.toFixed(4)}`);

  return { success: true };
}

export function governanceIncreaseDamping(commodityId: string, targetRegime: DampingRegime): { 
  success: boolean; 
  error?: string;
  previousRegime?: DampingRegime;
} {
  const commodity = commodityRegistry.get(commodityId);
  if (!commodity) {
    return { success: false, error: 'COMMODITY_NOT_FOUND' };
  }

  const regimeOrder: DampingRegime[] = ['NORMAL', 'ELEVATED', 'EXTREME'];
  const currentIdx = regimeOrder.indexOf(commodity.dampingRegime);
  const targetIdx = regimeOrder.indexOf(targetRegime);

  // Can only increase damping, never reduce
  if (targetIdx < currentIdx) {
    return { success: false, error: 'CANNOT_REDUCE_DAMPING' };
  }

  if (targetIdx === currentIdx) {
    return { success: false, error: 'ALREADY_AT_REGIME' };
  }

  const previousRegime = commodity.dampingRegime;
  commodity.dampingRegime = targetRegime;
  commodity.dampingFactor = DAMPING_FACTORS[targetRegime];

  record('COMMODITIES', 'COMMODITY_GOVERNANCE_DAMPING',
    `commodity=${commodityId} from=${previousRegime} to=${targetRegime} factor=${commodity.dampingFactor}`);

  return { success: true, previousRegime };
}

// ========================================
// DERIVATIVES COMPATIBILITY
// ========================================

export function isCommodityDerivativeEligible(commodityId: string): boolean {
  const commodity = commodityRegistry.get(commodityId);
  if (!commodity) return false;
  return commodity.status === 'ACTIVE' && commodity.currentPrice !== null;
}

export function getCommoditySpotPrice(commodityId: string): number | null {
  const commodity = commodityRegistry.get(commodityId);
  if (!commodity) return null;
  return commodity.currentPrice;
}

export function getCommodityVolatilityFactor(): number {
  return COMMODITY_VOLATILITY_FACTOR;
}

// ========================================
// STRUCTURAL ISOLATION (HARD PROHIBITIONS)
// ========================================

export function canAffectWAV(): boolean {
  return false;
}

export function canAffectAVE(): boolean {
  return false;
}

export function canAffectTAW(): boolean {
  return false;
}

export function canBeIndexed(): boolean {
  return false;
}

export function canBeETFWrapped(): boolean {
  return false;
}

export function canBeMutualFundWrapped(): boolean {
  return false;
}

export function canBeCollateral(): boolean {
  return false;
}

export function canGenerateYield(): boolean {
  return false;
}

export function canHaveGovernance(): boolean {
  return false;
}

export function canBeRescued(): boolean {
  return false;
}

export function canBackJunkBond(): boolean {
  return false;
}

// ========================================
// UTILITIES
// ========================================

export function getTradeHistory(commodityId?: string): SpotTrade[] {
  if (commodityId) {
    return tradeHistory.filter(t => t.commodityId === commodityId);
  }
  return [...tradeHistory];
}

export function getCommoditySignals(commodityId: string): CommoditySignal[] {
  return signalRegistry.get(commodityId) || [];
}

export function getStaleSignals(commodityId: string): CommoditySignal[] {
  const signals = signalRegistry.get(commodityId) || [];
  const now = new Date();
  const maxAge = MAX_SIGNAL_AGE_DAYS * 24 * 60 * 60 * 1000;

  return signals.filter(s => {
    const age = now.getTime() - s.timestamp.getTime();
    return age > maxAge;
  });
}

// ========================================
// STUB SIGNAL PROVIDERS (INITIAL IMPLEMENTATION)
// ========================================

export function ingestStubSignal(
  commodityId: string,
  value: number,
  confidence: number = 0.8
): { success: boolean; signalId?: string; error?: string } {
  return ingestSignal(commodityId, 'STUB_SOURCE', value, confidence, new Date());
}

export function bootstrapCommodityWithStubSignals(
  commodityId: string,
  values: number[]
): { success: boolean; signalIds?: string[]; error?: string } {
  if (values.length < MIN_VALID_SIGNALS) {
    return { success: false, error: 'INSUFFICIENT_SIGNALS_FOR_BOOTSTRAP' };
  }

  const signalIds: string[] = [];
  for (const value of values) {
    const result = ingestStubSignal(commodityId, value);
    if (!result.success) {
      return { success: false, error: result.error };
    }
    signalIds.push(result.signalId!);
  }

  // Trigger price calculation
  const priceResult = updateCommodityPrice(commodityId);
  if (!priceResult.success) {
    return { success: false, error: priceResult.error };
  }

  return { success: true, signalIds };
}

// ========================================
// TEST UTILITIES (FOR ACCEPTANCE TESTS)
// ========================================

export function _resetForTesting(): void {
  commodityRegistry.clear();
  signalRegistry.clear();
  positionRegistry.clear();
  tradeHistory.length = 0;
  commodityCounter = 0;
  signalCounter = 0;
  positionCounter = 0;
  tradeCounter = 0;
}

export function _getCommodityRegistry(): Map<string, Commodity> {
  return commodityRegistry;
}

export function _getSignalRegistry(): Map<string, CommoditySignal[]> {
  return signalRegistry;
}

export function _forceSetSignalTimestamp(signalId: string, timestamp: Date): void {
  for (const [, signals] of signalRegistry) {
    const signal = signals.find(s => s.id === signalId);
    if (signal) {
      (signal as any).timestamp = timestamp;
      return;
    }
  }
}
