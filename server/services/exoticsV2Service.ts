/**
 * PANEL PROFITS — EXOTICS v2 LAYER
 * Module: services/exoticsV2
 * 
 * Price-based structured derivatives built on Options, Futures, and Commodities.
 * No new pricing models. No new volatility models. No narrative resolution.
 * 
 * INSTRUMENTS:
 * - Option-on-Future (OOF)
 * - Correlation Spreads
 * - Calendar Structures
 * - Volatility Expressions
 * 
 * GOVERNANCE:
 * - Senior Partner only (execution)
 * - Agency Owner (firm participation approval only)
 * - Shared margin spine with Options/Futures
 * - Aggregate exposure cap: $500,000
 * 
 * FORBIDDEN:
 * - Narrative derivatives
 * - Prediction markets
 * - Event-truth resolution
 * - Cross-class correlation
 * - Cross-bucket calendars
 */

import { record } from './observation/stenographer';
import {
  getOrCreateMarginAccount,
  MAX_EXPOSURE_PER_PARTNER,
  MAINTENANCE_MARGIN_RATIO,
  MarginAccount,
  EXPIRATION_BUCKETS as OPTIONS_EXPIRATION_BUCKETS,
} from './optionsService';
import {
  FutureContract,
  FutureUnderlyingType,
  VOLATILITY_FACTORS as FUTURES_VOLATILITY_FACTORS,
  EXPIRATION_BUCKETS as FUTURES_EXPIRATION_BUCKETS,
} from './futuresService';

// ========================================
// TYPES & ENUMS
// ========================================

export type ExoticV2Type = 
  | 'option_on_future'
  | 'correlation_spread'
  | 'calendar_structure'
  | 'volatility_expression';

export type ExoticV2Status = 'active' | 'expired' | 'liquidated' | 'settled';

export type StewardTier = 
  | 'player'
  | 'junior_broker'
  | 'senior_broker'
  | 'senior_partner'
  | 'agency_owner';

export type AssetClass = 
  | 'equity'
  | 'index'
  | 'commodity'
  | 'bond';

export type VolatilityExpressionType = 
  | 'straddle'
  | 'strangle'
  | 'butterfly'
  | 'condor'
  | 'vertical_spread';

export type ExpirationBucket = 30 | 90 | 180 | 365;

// ========================================
// ERROR CODES (CANONICAL)
// ========================================

export const ExoticV2Error = {
  TIER_INSUFFICIENT: 'TIER_INSUFFICIENT',
  INVALID_UNDERLYING: 'INVALID_UNDERLYING',
  INVALID_FUTURES_UNDERLYING: 'INVALID_FUTURES_UNDERLYING',
  INVALID_CORRELATION_PAIR: 'INVALID_CORRELATION_PAIR',
  INVALID_CALENDAR_STRUCTURE: 'INVALID_CALENDAR_STRUCTURE',
  INVALID_EXPIRATION_BUCKET: 'INVALID_EXPIRATION_BUCKET',
  CROSS_BUCKET_FORBIDDEN: 'CROSS_BUCKET_FORBIDDEN',
  CROSS_CLASS_FORBIDDEN: 'CROSS_CLASS_FORBIDDEN',
  EXPOSURE_CAP_EXCEEDED: 'EXPOSURE_CAP_EXCEEDED',
  MARGIN_INSUFFICIENT: 'MARGIN_INSUFFICIENT',
  MARGIN_CALL_UNMET: 'MARGIN_CALL_UNMET',
  STRUCTURE_NOT_FOUND: 'STRUCTURE_NOT_FOUND',
  LEG_COLLAPSE: 'LEG_COLLAPSE',
  FEATURE_FORBIDDEN_BY_GOVERNANCE: 'FEATURE_FORBIDDEN_BY_GOVERNANCE',
  FUTURES_CONTRACT_NOT_FOUND: 'FUTURES_CONTRACT_NOT_FOUND',
  FUTURES_CONTRACT_EXPIRED: 'FUTURES_CONTRACT_EXPIRED',
  INVALID_VOLATILITY_EXPRESSION: 'INVALID_VOLATILITY_EXPRESSION',
} as const;

export type ExoticV2ErrorCode = typeof ExoticV2Error[keyof typeof ExoticV2Error];

// ========================================
// INTERFACES
// ========================================

export interface OptionOnFuture {
  id: string;
  type: 'option_on_future';
  futuresContractId: string;
  underlyingType: FutureUnderlyingType;
  optionType: 'call' | 'put';
  strikePrice: number;
  premium: number;
  notionalValue: number;
  volatility: number;
  expirationDays: ExpirationBucket;
  createdAt: Date;
  expiresAt: Date;
  stewardId: string;
  status: ExoticV2Status;
  settlementAmount?: number;
}

export interface CorrelationLeg {
  assetId: string;
  assetClass: AssetClass;
  entryPrice: number;
  currentPrice: number;
  direction: 'long' | 'short';
}

export interface CorrelationSpread {
  id: string;
  type: 'correlation_spread';
  legA: CorrelationLeg;
  legB: CorrelationLeg;
  assetClass: AssetClass;
  expirationDays: ExpirationBucket;
  notionalValue: number;
  createdAt: Date;
  expiresAt: Date;
  stewardId: string;
  status: ExoticV2Status;
  cumulativePnL: number;
  settlementAmount?: number;
}

export interface CalendarLeg {
  optionId?: string;
  futuresId?: string;
  strikePrice: number;
  expirationDays: ExpirationBucket;
  premium: number;
  direction: 'long' | 'short';
}

export interface CalendarStructure {
  id: string;
  type: 'calendar_structure';
  underlyingId: string;
  underlyingType: 'option' | 'future';
  legs: CalendarLeg[];
  expirationBucket: ExpirationBucket;
  notionalValue: number;
  createdAt: Date;
  expiresAt: Date;
  stewardId: string;
  status: ExoticV2Status;
  settlementAmount?: number;
}

export interface VolatilityExpression {
  id: string;
  type: 'volatility_expression';
  expressionType: VolatilityExpressionType;
  underlyingId: string;
  legOptionIds: string[];
  totalPremium: number;
  notionalValue: number;
  expirationDays: ExpirationBucket;
  createdAt: Date;
  expiresAt: Date;
  stewardId: string;
  status: ExoticV2Status;
  settlementAmount?: number;
}

export type ExoticV2Structure = 
  | OptionOnFuture 
  | CorrelationSpread 
  | CalendarStructure 
  | VolatilityExpression;

export interface ExoticV2Result<T> {
  success: boolean;
  data?: T;
  error?: ExoticV2ErrorCode;
}

// ========================================
// CONSTANTS (GOVERNANCE-LOCKED)
// ========================================

export const EXPIRATION_BUCKETS: readonly ExpirationBucket[] = [30, 90, 180, 365] as const;

export const OOF_CONTRACT_SIZE = 100;

export const FORBIDDEN_EXOTIC_TYPES = [
  'narrative',
  'prediction',
  'binary_outcome',
  'event_resolution',
  'belief_market',
] as const;

// ========================================
// REGISTRIES (IN-MEMORY)
// ========================================

const oofRegistry = new Map<string, OptionOnFuture>();
const correlationRegistry = new Map<string, CorrelationSpread>();
const calendarRegistry = new Map<string, CalendarStructure>();
const volatilityRegistry = new Map<string, VolatilityExpression>();

const cashBalances = new Map<string, number>();

let structureCounter = 0;

// ========================================
// TEST UTILITIES
// ========================================

export function clearAllRegistries(): void {
  oofRegistry.clear();
  correlationRegistry.clear();
  calendarRegistry.clear();
  volatilityRegistry.clear();
  cashBalances.clear();
  structureCounter = 0;
}

export function depositCash(stewardId: string, amount: number): void {
  const current = cashBalances.get(stewardId) || 0;
  cashBalances.set(stewardId, current + amount);
}

export function getCashBalance(stewardId: string): number {
  return cashBalances.get(stewardId) || 0;
}

export function withdrawCash(stewardId: string, amount: number): boolean {
  const current = cashBalances.get(stewardId) || 0;
  if (current < amount) return false;
  cashBalances.set(stewardId, current - amount);
  return true;
}

// ========================================
// TIER GATING
// ========================================

export function canExecuteExotic(tier: StewardTier): boolean {
  return tier === 'senior_partner';
}

export function canApproveExotic(tier: StewardTier): boolean {
  return tier === 'agency_owner';
}

export function canOverseeOnly(tier: StewardTier): boolean {
  return tier === 'agency_owner';
}

export function validateTier(tier: StewardTier): ExoticV2Result<boolean> {
  if (!canExecuteExotic(tier)) {
    return { success: false, error: ExoticV2Error.TIER_INSUFFICIENT };
  }
  return { success: true, data: true };
}

// ========================================
// FORBIDDEN FEATURE GUARD
// ========================================

export function isForbiddenExoticType(type: string): boolean {
  return FORBIDDEN_EXOTIC_TYPES.includes(type as any);
}

export function guardForbiddenFeature(type: string): ExoticV2Result<boolean> {
  if (isForbiddenExoticType(type)) {
    return { success: false, error: ExoticV2Error.FEATURE_FORBIDDEN_BY_GOVERNANCE };
  }
  return { success: true, data: true };
}

// ========================================
// ASSET CLASS UTILITIES
// ========================================

export function getAssetClass(underlyingType: string): AssetClass | null {
  if (['common_stock', 'variant_stock', 'preferred_stock'].includes(underlyingType)) {
    return 'equity';
  }
  if (['equity_index', 'bond_index'].includes(underlyingType)) {
    return 'index';
  }
  if (underlyingType === 'commodity') {
    return 'commodity';
  }
  if (underlyingType === 'bond') {
    return 'bond';
  }
  return null;
}

export function validateAssetClassMatch(classA: AssetClass, classB: AssetClass): ExoticV2Result<boolean> {
  if (classA !== classB) {
    return { success: false, error: ExoticV2Error.CROSS_CLASS_FORBIDDEN };
  }
  return { success: true, data: true };
}

// ========================================
// EXPIRATION BUCKET VALIDATION
// ========================================

export function isValidExpirationBucket(days: number): days is ExpirationBucket {
  return EXPIRATION_BUCKETS.includes(days as ExpirationBucket);
}

export function validateSameBucket(bucketA: ExpirationBucket, bucketB: ExpirationBucket): ExoticV2Result<boolean> {
  if (bucketA !== bucketB) {
    return { success: false, error: ExoticV2Error.CROSS_BUCKET_FORBIDDEN };
  }
  return { success: true, data: true };
}

// ========================================
// STRUCTURAL ISOLATION (ALL RETURN FALSE)
// ========================================

export function canAffectWAV(): boolean { return false; }
export function canAffectAVE(): boolean { return false; }
export function canAffectTAW(): boolean { return false; }
export function canAffectEquityPricing(): boolean { return false; }
export function canAffectBondPricing(): boolean { return false; }
export function canAffectCommoditySignals(): boolean { return false; }
export function canBeIndexed(): boolean { return false; }
export function canBeWrapped(): boolean { return false; }
export function canBeCollateralized(): boolean { return false; }
export function canMintYield(): boolean { return false; }
export function canGenerateSignals(): boolean { return false; }

// ========================================
// VOLATILITY INHERITANCE (OOF)
// ========================================

export function getOOFVolatility(futuresUnderlyingType: FutureUnderlyingType): number {
  return FUTURES_VOLATILITY_FACTORS[futuresUnderlyingType];
}

// ========================================
// MARGIN CALCULATIONS
// ========================================

export function calculateOOFMargin(
  premium: number,
  notionalValue: number,
  volatility: number
): { initial: number; maintenance: number } {
  const riskFactor = 1 + volatility;
  const initial = Math.max(premium, notionalValue * volatility * 0.15) * riskFactor;
  const maintenance = initial * MAINTENANCE_MARGIN_RATIO;
  return { initial, maintenance };
}

export function calculateCorrelationMargin(
  notionalValue: number
): { initial: number; maintenance: number } {
  const initial = notionalValue * 0.10;
  const maintenance = initial * MAINTENANCE_MARGIN_RATIO;
  return { initial, maintenance };
}

export function calculateCalendarMargin(
  totalPremium: number,
  notionalValue: number
): { initial: number; maintenance: number } {
  const initial = Math.max(totalPremium, notionalValue * 0.08);
  const maintenance = initial * MAINTENANCE_MARGIN_RATIO;
  return { initial, maintenance };
}

export function calculateVolatilityMargin(
  totalPremium: number,
  notionalValue: number
): { initial: number; maintenance: number } {
  const initial = Math.max(totalPremium * 1.5, notionalValue * 0.12);
  const maintenance = initial * MAINTENANCE_MARGIN_RATIO;
  return { initial, maintenance };
}

// ========================================
// EXPOSURE TRACKING
// ========================================

export function getTotalExposure(stewardId: string): number {
  let total = 0;
  
  for (const oof of oofRegistry.values()) {
    if (oof.stewardId === stewardId && oof.status === 'active') {
      total += oof.notionalValue;
    }
  }
  
  for (const cs of correlationRegistry.values()) {
    if (cs.stewardId === stewardId && cs.status === 'active') {
      total += cs.notionalValue;
    }
  }
  
  for (const cal of calendarRegistry.values()) {
    if (cal.stewardId === stewardId && cal.status === 'active') {
      total += cal.notionalValue;
    }
  }
  
  for (const vol of volatilityRegistry.values()) {
    if (vol.stewardId === stewardId && vol.status === 'active') {
      total += vol.notionalValue;
    }
  }
  
  return total;
}

export function validateExposureCap(
  stewardId: string,
  additionalNotional: number
): ExoticV2Result<boolean> {
  const currentExposure = getTotalExposure(stewardId);
  if (currentExposure + additionalNotional > MAX_EXPOSURE_PER_PARTNER) {
    return { success: false, error: ExoticV2Error.EXPOSURE_CAP_EXCEEDED };
  }
  return { success: true, data: true };
}

// ========================================
// OPTION-ON-FUTURE (OOF)
// ========================================

export interface CreateOOFInput {
  tier: StewardTier;
  futuresContractId: string;
  futuresUnderlyingType: FutureUnderlyingType;
  futuresCurrentPrice: number;
  futuresExpirationDays: ExpirationBucket;
  optionType: 'call' | 'put';
  strikePrice: number;
  stewardId: string;
}

export function createOptionOnFuture(input: CreateOOFInput): ExoticV2Result<OptionOnFuture> {
  const tierCheck = validateTier(input.tier);
  if (!tierCheck.success) return { success: false, error: tierCheck.error };
  
  if (!isValidExpirationBucket(input.futuresExpirationDays)) {
    return { success: false, error: ExoticV2Error.INVALID_EXPIRATION_BUCKET };
  }
  
  const volatility = getOOFVolatility(input.futuresUnderlyingType);
  const notionalValue = input.futuresCurrentPrice * OOF_CONTRACT_SIZE;
  
  const exposureCheck = validateExposureCap(input.stewardId, notionalValue);
  if (!exposureCheck.success) return { success: false, error: exposureCheck.error };
  
  const premium = calculateSimplePremium(
    input.optionType,
    input.futuresCurrentPrice,
    input.strikePrice,
    input.futuresExpirationDays,
    volatility
  );
  
  const margin = calculateOOFMargin(premium, notionalValue, volatility);
  const cash = getCashBalance(input.stewardId);
  if (cash < margin.initial) {
    return { success: false, error: ExoticV2Error.MARGIN_INSUFFICIENT };
  }
  
  withdrawCash(input.stewardId, margin.initial);
  
  const now = new Date();
  const expiresAt = new Date(now.getTime() + input.futuresExpirationDays * 24 * 60 * 60 * 1000);
  
  const oof: OptionOnFuture = {
    id: `OOF-${++structureCounter}`,
    type: 'option_on_future',
    futuresContractId: input.futuresContractId,
    underlyingType: input.futuresUnderlyingType,
    optionType: input.optionType,
    strikePrice: input.strikePrice,
    premium,
    notionalValue,
    volatility,
    expirationDays: input.futuresExpirationDays,
    createdAt: now,
    expiresAt,
    stewardId: input.stewardId,
    status: 'active',
  };
  
  oofRegistry.set(oof.id, oof);
  
  record('EXOTICS_V2', 'EXOTIC_CREATED', JSON.stringify({
    structureId: oof.id,
    type: 'option_on_future',
    stewardId: input.stewardId,
    notionalValue,
    volatility,
    expirationDays: input.futuresExpirationDays,
  }));
  
  return { success: true, data: oof };
}

function calculateSimplePremium(
  optionType: 'call' | 'put',
  spotPrice: number,
  strikePrice: number,
  daysToExpiry: number,
  volatility: number
): number {
  const timeValue = Math.sqrt(daysToExpiry / 365) * spotPrice * volatility * 0.4;
  let intrinsic = 0;
  
  if (optionType === 'call') {
    intrinsic = Math.max(0, spotPrice - strikePrice);
  } else {
    intrinsic = Math.max(0, strikePrice - spotPrice);
  }
  
  return intrinsic + timeValue;
}

export function getOOF(id: string): OptionOnFuture | undefined {
  return oofRegistry.get(id);
}

export function getAllOOFs(): OptionOnFuture[] {
  return Array.from(oofRegistry.values());
}

// ========================================
// CORRELATION SPREADS
// ========================================

export interface CreateCorrelationSpreadInput {
  tier: StewardTier;
  legA: {
    assetId: string;
    assetClass: AssetClass;
    entryPrice: number;
    direction: 'long' | 'short';
  };
  legB: {
    assetId: string;
    assetClass: AssetClass;
    entryPrice: number;
    direction: 'long' | 'short';
  };
  expirationDays: ExpirationBucket;
  stewardId: string;
}

export function createCorrelationSpread(input: CreateCorrelationSpreadInput): ExoticV2Result<CorrelationSpread> {
  const tierCheck = validateTier(input.tier);
  if (!tierCheck.success) return { success: false, error: tierCheck.error };
  
  const classCheck = validateAssetClassMatch(input.legA.assetClass, input.legB.assetClass);
  if (!classCheck.success) return { success: false, error: classCheck.error };
  
  if (!isValidExpirationBucket(input.expirationDays)) {
    return { success: false, error: ExoticV2Error.INVALID_EXPIRATION_BUCKET };
  }
  
  const notionalValue = (input.legA.entryPrice + input.legB.entryPrice) * OOF_CONTRACT_SIZE;
  
  const exposureCheck = validateExposureCap(input.stewardId, notionalValue);
  if (!exposureCheck.success) return { success: false, error: exposureCheck.error };
  
  const margin = calculateCorrelationMargin(notionalValue);
  const cash = getCashBalance(input.stewardId);
  if (cash < margin.initial) {
    return { success: false, error: ExoticV2Error.MARGIN_INSUFFICIENT };
  }
  
  withdrawCash(input.stewardId, margin.initial);
  
  const now = new Date();
  const expiresAt = new Date(now.getTime() + input.expirationDays * 24 * 60 * 60 * 1000);
  
  const spread: CorrelationSpread = {
    id: `CORR-${++structureCounter}`,
    type: 'correlation_spread',
    legA: {
      assetId: input.legA.assetId,
      assetClass: input.legA.assetClass,
      entryPrice: input.legA.entryPrice,
      currentPrice: input.legA.entryPrice,
      direction: input.legA.direction,
    },
    legB: {
      assetId: input.legB.assetId,
      assetClass: input.legB.assetClass,
      entryPrice: input.legB.entryPrice,
      currentPrice: input.legB.entryPrice,
      direction: input.legB.direction,
    },
    assetClass: input.legA.assetClass,
    expirationDays: input.expirationDays,
    notionalValue,
    createdAt: now,
    expiresAt,
    stewardId: input.stewardId,
    status: 'active',
    cumulativePnL: 0,
  };
  
  correlationRegistry.set(spread.id, spread);
  
  record('EXOTICS_V2', 'EXOTIC_CREATED', JSON.stringify({
    structureId: spread.id,
    type: 'correlation_spread',
    stewardId: input.stewardId,
    assetClass: spread.assetClass,
    notionalValue,
    expirationDays: input.expirationDays,
  }));
  
  return { success: true, data: spread };
}

export function updateCorrelationPrices(
  id: string,
  newPriceA: number,
  newPriceB: number
): ExoticV2Result<CorrelationSpread> {
  const spread = correlationRegistry.get(id);
  if (!spread) {
    return { success: false, error: ExoticV2Error.STRUCTURE_NOT_FOUND };
  }
  
  if (spread.status !== 'active') {
    return { success: false, error: ExoticV2Error.STRUCTURE_NOT_FOUND };
  }
  
  const deltaA = (newPriceA - spread.legA.currentPrice) * (spread.legA.direction === 'long' ? 1 : -1);
  const deltaB = (newPriceB - spread.legB.currentPrice) * (spread.legB.direction === 'long' ? 1 : -1);
  
  const pnl = (deltaA - deltaB) * OOF_CONTRACT_SIZE;
  
  spread.legA.currentPrice = newPriceA;
  spread.legB.currentPrice = newPriceB;
  spread.cumulativePnL += pnl;
  
  record('EXOTICS_V2', 'EXOTIC_VALUED', JSON.stringify({
    structureId: id,
    type: 'correlation_spread',
    pnl,
    cumulativePnL: spread.cumulativePnL,
  }));
  
  return { success: true, data: spread };
}

export function getCorrelationSpread(id: string): CorrelationSpread | undefined {
  return correlationRegistry.get(id);
}

export function getAllCorrelationSpreads(): CorrelationSpread[] {
  return Array.from(correlationRegistry.values());
}

// ========================================
// CALENDAR STRUCTURES
// ========================================

export interface CreateCalendarStructureInput {
  tier: StewardTier;
  underlyingId: string;
  underlyingType: 'option' | 'future';
  legs: {
    strikePrice: number;
    expirationDays: ExpirationBucket;
    premium: number;
    direction: 'long' | 'short';
  }[];
  stewardId: string;
}

export function createCalendarStructure(input: CreateCalendarStructureInput): ExoticV2Result<CalendarStructure> {
  const tierCheck = validateTier(input.tier);
  if (!tierCheck.success) return { success: false, error: tierCheck.error };
  
  if (input.legs.length < 2) {
    return { success: false, error: ExoticV2Error.INVALID_CALENDAR_STRUCTURE };
  }
  
  const firstBucket = input.legs[0].expirationDays;
  for (const leg of input.legs) {
    if (!isValidExpirationBucket(leg.expirationDays)) {
      return { success: false, error: ExoticV2Error.INVALID_EXPIRATION_BUCKET };
    }
    if (leg.expirationDays !== firstBucket) {
      return { success: false, error: ExoticV2Error.CROSS_BUCKET_FORBIDDEN };
    }
  }
  
  const totalPremium = input.legs.reduce((sum, leg) => {
    return sum + (leg.direction === 'long' ? leg.premium : -leg.premium);
  }, 0);
  
  const notionalValue = input.legs.reduce((sum, leg) => sum + leg.premium, 0) * OOF_CONTRACT_SIZE;
  
  const exposureCheck = validateExposureCap(input.stewardId, notionalValue);
  if (!exposureCheck.success) return { success: false, error: exposureCheck.error };
  
  const margin = calculateCalendarMargin(Math.abs(totalPremium), notionalValue);
  const cash = getCashBalance(input.stewardId);
  if (cash < margin.initial) {
    return { success: false, error: ExoticV2Error.MARGIN_INSUFFICIENT };
  }
  
  withdrawCash(input.stewardId, margin.initial);
  
  const now = new Date();
  const expiresAt = new Date(now.getTime() + firstBucket * 24 * 60 * 60 * 1000);
  
  const structure: CalendarStructure = {
    id: `CAL-${++structureCounter}`,
    type: 'calendar_structure',
    underlyingId: input.underlyingId,
    underlyingType: input.underlyingType,
    legs: input.legs.map(leg => ({
      strikePrice: leg.strikePrice,
      expirationDays: leg.expirationDays,
      premium: leg.premium,
      direction: leg.direction,
    })),
    expirationBucket: firstBucket,
    notionalValue,
    createdAt: now,
    expiresAt,
    stewardId: input.stewardId,
    status: 'active',
  };
  
  calendarRegistry.set(structure.id, structure);
  
  record('EXOTICS_V2', 'EXOTIC_CREATED', JSON.stringify({
    structureId: structure.id,
    type: 'calendar_structure',
    stewardId: input.stewardId,
    expirationBucket: firstBucket,
    legCount: input.legs.length,
    notionalValue,
  }));
  
  return { success: true, data: structure };
}

export function getCalendarStructure(id: string): CalendarStructure | undefined {
  return calendarRegistry.get(id);
}

export function getAllCalendarStructures(): CalendarStructure[] {
  return Array.from(calendarRegistry.values());
}

// ========================================
// VOLATILITY EXPRESSIONS
// ========================================

export interface CreateVolatilityExpressionInput {
  tier: StewardTier;
  expressionType: VolatilityExpressionType;
  underlyingId: string;
  legOptionIds: string[];
  totalPremium: number;
  expirationDays: ExpirationBucket;
  stewardId: string;
}

export function createVolatilityExpression(input: CreateVolatilityExpressionInput): ExoticV2Result<VolatilityExpression> {
  const tierCheck = validateTier(input.tier);
  if (!tierCheck.success) return { success: false, error: tierCheck.error };
  
  if (!isValidExpirationBucket(input.expirationDays)) {
    return { success: false, error: ExoticV2Error.INVALID_EXPIRATION_BUCKET };
  }
  
  const minLegs = getMinLegsForExpression(input.expressionType);
  if (input.legOptionIds.length < minLegs) {
    return { success: false, error: ExoticV2Error.INVALID_VOLATILITY_EXPRESSION };
  }
  
  const notionalValue = input.totalPremium * OOF_CONTRACT_SIZE;
  
  const exposureCheck = validateExposureCap(input.stewardId, notionalValue);
  if (!exposureCheck.success) return { success: false, error: exposureCheck.error };
  
  const margin = calculateVolatilityMargin(input.totalPremium, notionalValue);
  const cash = getCashBalance(input.stewardId);
  if (cash < margin.initial) {
    return { success: false, error: ExoticV2Error.MARGIN_INSUFFICIENT };
  }
  
  withdrawCash(input.stewardId, margin.initial);
  
  const now = new Date();
  const expiresAt = new Date(now.getTime() + input.expirationDays * 24 * 60 * 60 * 1000);
  
  const expression: VolatilityExpression = {
    id: `VOL-${++structureCounter}`,
    type: 'volatility_expression',
    expressionType: input.expressionType,
    underlyingId: input.underlyingId,
    legOptionIds: input.legOptionIds,
    totalPremium: input.totalPremium,
    notionalValue,
    expirationDays: input.expirationDays,
    createdAt: now,
    expiresAt,
    stewardId: input.stewardId,
    status: 'active',
  };
  
  volatilityRegistry.set(expression.id, expression);
  
  record('EXOTICS_V2', 'EXOTIC_CREATED', JSON.stringify({
    structureId: expression.id,
    type: 'volatility_expression',
    expressionType: input.expressionType,
    stewardId: input.stewardId,
    notionalValue,
    expirationDays: input.expirationDays,
  }));
  
  return { success: true, data: expression };
}

function getMinLegsForExpression(type: VolatilityExpressionType): number {
  switch (type) {
    case 'straddle': return 2;
    case 'strangle': return 2;
    case 'vertical_spread': return 2;
    case 'butterfly': return 3;
    case 'condor': return 4;
    default: return 2;
  }
}

export function getVolatilityExpression(id: string): VolatilityExpression | undefined {
  return volatilityRegistry.get(id);
}

export function getAllVolatilityExpressions(): VolatilityExpression[] {
  return Array.from(volatilityRegistry.values());
}

// ========================================
// LIQUIDATION
// ========================================

export function liquidateStructure(id: string, reason: string): ExoticV2Result<boolean> {
  let structure: ExoticV2Structure | undefined;
  let registry: Map<string, any>;
  
  if (oofRegistry.has(id)) {
    structure = oofRegistry.get(id);
    registry = oofRegistry;
  } else if (correlationRegistry.has(id)) {
    structure = correlationRegistry.get(id);
    registry = correlationRegistry;
  } else if (calendarRegistry.has(id)) {
    structure = calendarRegistry.get(id);
    registry = calendarRegistry;
  } else if (volatilityRegistry.has(id)) {
    structure = volatilityRegistry.get(id);
    registry = volatilityRegistry;
  } else {
    return { success: false, error: ExoticV2Error.STRUCTURE_NOT_FOUND };
  }
  
  if (!structure || structure.status !== 'active') {
    return { success: false, error: ExoticV2Error.STRUCTURE_NOT_FOUND };
  }
  
  structure.status = 'liquidated';
  registry.set(id, structure);
  
  record('EXOTICS_V2', 'EXOTIC_LIQUIDATED', JSON.stringify({
    structureId: id,
    type: structure.type,
    stewardId: structure.stewardId,
    reason,
  }));
  
  return { success: true, data: true };
}

export function liquidateLegCollapse(id: string): ExoticV2Result<boolean> {
  return liquidateStructure(id, 'LEG_COLLAPSE');
}

// ========================================
// EXPIRY & SETTLEMENT
// ========================================

export function settleStructure(id: string, settlementAmount: number): ExoticV2Result<boolean> {
  let structure: ExoticV2Structure | undefined;
  let registry: Map<string, any>;
  
  if (oofRegistry.has(id)) {
    structure = oofRegistry.get(id);
    registry = oofRegistry;
  } else if (correlationRegistry.has(id)) {
    structure = correlationRegistry.get(id);
    registry = correlationRegistry;
  } else if (calendarRegistry.has(id)) {
    structure = calendarRegistry.get(id);
    registry = calendarRegistry;
  } else if (volatilityRegistry.has(id)) {
    structure = volatilityRegistry.get(id);
    registry = volatilityRegistry;
  } else {
    return { success: false, error: ExoticV2Error.STRUCTURE_NOT_FOUND };
  }
  
  if (!structure || structure.status !== 'active') {
    return { success: false, error: ExoticV2Error.STRUCTURE_NOT_FOUND };
  }
  
  structure.status = 'settled';
  (structure as any).settlementAmount = settlementAmount;
  registry.set(id, structure);
  
  if (settlementAmount > 0) {
    const currentCash = getCashBalance(structure.stewardId);
    cashBalances.set(structure.stewardId, currentCash + settlementAmount);
  }
  
  record('EXOTICS_V2', 'EXOTIC_EXPIRED', JSON.stringify({
    structureId: id,
    type: structure.type,
    stewardId: structure.stewardId,
    settlementAmount,
  }));
  
  return { success: true, data: true };
}

export function expireStructure(id: string): ExoticV2Result<boolean> {
  return settleStructure(id, 0);
}

// ========================================
// MARGIN CALL HANDLING
// ========================================

export function triggerMarginCall(stewardId: string, shortfall: number): void {
  record('EXOTICS_V2', 'EXOTIC_MARGIN_CALL', JSON.stringify({
    stewardId,
    shortfall,
    triggeredAt: new Date().toISOString(),
  }));
}

export function resolveMarginCall(stewardId: string, depositAmount: number): boolean {
  const currentCash = getCashBalance(stewardId);
  cashBalances.set(stewardId, currentCash + depositAmount);
  return true;
}

// ========================================
// AGGREGATE QUERIES
// ========================================

export function getAllStructures(stewardId: string): ExoticV2Structure[] {
  const result: ExoticV2Structure[] = [];
  
  for (const oof of oofRegistry.values()) {
    if (oof.stewardId === stewardId) result.push(oof);
  }
  for (const cs of correlationRegistry.values()) {
    if (cs.stewardId === stewardId) result.push(cs);
  }
  for (const cal of calendarRegistry.values()) {
    if (cal.stewardId === stewardId) result.push(cal);
  }
  for (const vol of volatilityRegistry.values()) {
    if (vol.stewardId === stewardId) result.push(vol);
  }
  
  return result;
}

export function getActiveStructureCount(stewardId: string): number {
  return getAllStructures(stewardId).filter(s => s.status === 'active').length;
}
