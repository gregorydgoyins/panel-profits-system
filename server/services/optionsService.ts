/**
 * PANEL PROFITS — OPTIONS SERVICE
 * Derivatives · Choice · Asymmetry · Regret
 * 
 * ═══════════════════════════════════════════════════════════════════════════════
 * VALIDITY DECLARATION — PATH A (BLENDED, SYNTHETIC SIMULATION)
 * 
 * This module operates in PATH A with BLENDED values.
 * 
 * CRITICAL CONTEXT:
 * This is a SYNTHETIC SIMULATION without a real options market. There is no
 * observable implied volatility (IV) because no real option trades occur.
 * 
 * Key validity properties:
 * 1. Premium: MODELED — computed using historicalVolatilityProxy (RV) as a
 *    stand-in for IV, because no real options market exists to observe IV from
 * 2. IV vs RV: RV is used for BOTH pricing and Greeks (intentional design choice)
 *    - In real markets, this would be a validity violation
 *    - In synthetic simulation, this is VALID because there is no IV to observe
 * 3. Greeks: Computed in exposureGreeks.ts using realVolatility (correctly labeled)
 * 4. Contracts: DECLARED — terms are fixed by governance (European, cash-settled)
 * 
 * VOLATILITY SEPARATION (SYNTHETIC MODE):
 * - `Underlying.historicalVolatilityProxy` — RV used as pricing proxy (no IV available)
 * - `exposureGreeks.realVolatility` — RV used for risk metrics (correctly labeled)
 * - No blending, averaging, or smoothing of volatilities
 * 
 * ONE-WAY INVARIANTS:
 * - Changing RV DOES change option price (by design — no IV exists)
 * - Greeks depend on RV (correct for risk metrics)
 * - Contract terms are immutable once created
 * 
 * STRUCTURAL ISOLATION:
 * - Options do NOT affect WAV, AVE, TAW
 * - Options CANNOT be indexed, wrapped, or collateralized
 * - Margin system is standalone (shared with futures)
 * 
 * Audit Status: ✅ VALID (passed 7-step gate 2026-02-02)
 * ═══════════════════════════════════════════════════════════════════════════════
 * 
 * Senior Partner-only, European-style, cash-settled derivatives
 * modeling choice and asymmetry. Structurally isolated from
 * valuation, governance, funds, crypto, junk instruments.
 */

import {
  recordOptionCreation,
  recordOptionExpiration,
  recordOptionExercise,
  recordOptionSettlement,
  recordPremiumPayment,
  recordMarginPosted,
  recordMarginCallTriggered,
  recordMarginCallResolved,
  recordForcedLiquidation,
  recordExoticConstructed,
  recordEventOptionResolved,
  recordExposureUpdate,
} from './observation/stenographer';

// ========================================
// TYPES & CONSTANTS
// ========================================

export type PlayerTier = 
  | 'regular_player'
  | 'junior_broker' 
  | 'senior_broker'
  | 'senior_partner'
  | 'agency_owner';

export type OptionType = 'call' | 'put';
export type ExerciseStyle = 'european'; // American NOT allowed
export type SettlementType = 'cash'; // Physical NOT allowed

export type UnderlyingType = 
  | 'common_stock'
  | 'variant_stock'
  | 'preferred_stock'
  | 'equity_index'
  | 'bond_index'
  | 'event';

export type ExpirationBucket = 30 | 90 | 180 | 365;

export type ExoticType = 
  | 'straddle'
  | 'strangle'
  | 'vertical_spread'
  | 'calendar_spread'
  | 'butterfly';

export type MarginType = 'initial' | 'maintenance';

export type MarginCallStatus = 'pending' | 'resolved' | 'liquidated';

export type Era = 'golden' | 'silver' | 'bronze' | 'modern' | 'indie';

export const EXPIRATION_BUCKETS: ExpirationBucket[] = [30, 90, 180, 365];

export const MAX_EXPOSURE_PER_PARTNER = 500_000; // $500,000 notional cap

export const MAINTENANCE_MARGIN_RATIO = 0.80; // 80% of initial

export const MARGIN_CALL_DEADLINE_HOURS = 24; // T+1

export const PROBABILITY_FLOOR = 0.25; // 25% minimum for event options

// Approved underlyings
export const APPROVED_EQUITY_INDEXES = ['MAIN-EQ', 'INDIE-EQ'];
export const APPROVED_BOND_INDEXES = ['ABI-100'];

// ========================================
// INTERFACES
// ========================================

export interface Underlying {
  id: string;
  type: UnderlyingType;
  currentPrice: number;
  era?: Era;
  // VALIDITY: This is REALIZED volatility (RV) used as a pricing proxy
  // In a real options market, this would be IMPLIED volatility (IV)
  // In this synthetic simulation, no IV exists - RV is used by design
  historicalVolatilityProxy: number; // Annualized RV serving as pricing input
}

export interface Option {
  id: string;
  type: OptionType;
  exerciseStyle: ExerciseStyle;
  settlementType: SettlementType;
  underlyingId: string;
  underlyingType: UnderlyingType;
  strikePrice: number;
  premium: number;
  notionalValue: number;
  initialMargin: number;
  expirationDays: ExpirationBucket;
  createdAt: Date;
  expiresAt: Date;
  isLong: boolean;
  stewardId: string;
  firmId?: string;
  era?: Era;
  status: 'active' | 'expired' | 'exercised' | 'settled';
  settlementAmount?: number;
}

export interface EventOption extends Option {
  eventId: string;
  eventType: string;
  isBinary: boolean;
  eventOutcome?: string;
}

export interface ExoticOption {
  id: string;
  type: ExoticType;
  legs: Option[];
  totalPremium: number;
  totalNotional: number;
  createdAt: Date;
  expiresAt: Date;
  stewardId: string;
  firmId?: string;
  era?: Era;
  status: 'active' | 'expired' | 'settled';
}

export interface MarginAccount {
  stewardId: string;
  cashCapital: number;
  initialMarginRequired: number;
  maintenanceMarginRequired: number;
  totalExposure: number;
  marginCallStatus: MarginCallStatus | null;
  marginCallDeadline: Date | null;
  marginCallShortfall: number;
  positions: Option[];
}

/**
 * Margin call state.
 * 
 * INVARIANT: Canonical logic uses tick fields (triggeredAtTick, resolvedAtTick).
 * Date fields (triggeredAt, resolvedAt, deadline) are informational metadata only.
 */
export interface MarginCall {
  stewardId: string;
  triggeredAt: Date;
  triggeredAtTick?: number;
  deadline: Date;
  shortfall: number;
  status: MarginCallStatus;
  resolvedAt?: Date;
  resolvedAtTick?: number;
  resolutionMethod?: 'deposit' | 'close_positions' | 'forced_liquidation';
}

export interface OptionWarning {
  optionId?: string;
  warningType: 'asymmetric_risk' | 'defined_loss' | 'no_rescue' | 'margin_required';
  labels: string[];
  canBeSuppressed: false;
}

export interface PricingInputs {
  timeToExpirationDays: number;
  volatility: number;
  underlyingPrice: number;
  strikePrice: number;
  eventUncertainty?: number;
  liquidityTier: 'high' | 'medium' | 'low';
}

// ========================================
// REGISTRIES (IN-MEMORY STATE)
// ========================================

const optionRegistry: Map<string, Option> = new Map();
const eventOptionRegistry: Map<string, EventOption> = new Map();
const exoticRegistry: Map<string, ExoticOption> = new Map();
const marginAccountRegistry: Map<string, MarginAccount> = new Map();
const marginCallRegistry: Map<string, MarginCall> = new Map();

let optionCounter = 0;

// ========================================
// TIER ENFORCEMENT (HARD GATE)
// ========================================

export function canCreateOption(tier: PlayerTier): boolean {
  return tier === 'senior_partner';
}

export function canOperateOptions(tier: PlayerTier): boolean {
  return tier === 'senior_partner';
}

export function canApproveOptions(tier: PlayerTier): boolean {
  return tier === 'agency_owner';
}

// ========================================
// STRUCTURAL ISOLATION (ABSOLUTE)
// ========================================

export function optionAffectsWAV(): false {
  return false;
}

export function optionAffectsAVE(): false {
  return false;
}

export function optionAffectsTAW(): false {
  return false;
}

export function optionCanBeIndexed(): false {
  return false;
}

export function optionCanBeWrapped(): false {
  return false;
}

export function optionCanBeCollateralized(): false {
  return false;
}

// ========================================
// UNDERLYING VALIDATION
// ========================================

export function isApprovedUnderlying(underlyingId: string, type: UnderlyingType): boolean {
  // Approved equities (common, variant, preferred)
  if (type === 'common_stock' || type === 'variant_stock' || type === 'preferred_stock') {
    return true; // Assume valid equity ID
  }
  
  // Approved equity indexes
  if (type === 'equity_index') {
    return APPROVED_EQUITY_INDEXES.includes(underlyingId);
  }
  
  // Approved bond indexes
  if (type === 'bond_index') {
    return APPROVED_BOND_INDEXES.includes(underlyingId);
  }
  
  // Events are approved separately
  if (type === 'event') {
    return true; // Event validation happens in event option creation
  }
  
  return false;
}

export function isForbiddenUnderlying(type: string): boolean {
  const forbidden = [
    'crypto',
    'junk_bond',
    'liquidity_pool',
    'currency',
    'commodity',
    'etf',
    'mutual_fund',
    'index_fund',
    'wav',
    'ave',
    'taw',
  ];
  return forbidden.includes(type.toLowerCase());
}

// ========================================
// PRICING (INTERNAL, DETERMINISTIC)
// ========================================

export function calculatePremium(inputs: PricingInputs, optionType: OptionType): number {
  const { timeToExpirationDays, volatility, underlyingPrice, strikePrice, liquidityTier } = inputs;
  
  // Time factor (sqrt scaling)
  const timeFactor = Math.sqrt(timeToExpirationDays / 365);
  
  // Volatility adjustment (annualized to period)
  const volAdjustment = volatility * timeFactor;
  
  // Moneyness factor
  const moneyness = optionType === 'call' 
    ? Math.max(0, (underlyingPrice - strikePrice) / underlyingPrice)
    : Math.max(0, (strikePrice - underlyingPrice) / underlyingPrice);
  
  // Intrinsic value
  const intrinsic = optionType === 'call'
    ? Math.max(0, underlyingPrice - strikePrice)
    : Math.max(0, strikePrice - underlyingPrice);
  
  // Time value (simplified, deterministic)
  const timeValue = underlyingPrice * volAdjustment * 0.4;
  
  // Liquidity adjustment
  const liquidityMultiplier = liquidityTier === 'high' ? 1.0 
    : liquidityTier === 'medium' ? 1.1 
    : 1.25;
  
  // Base premium
  let premium = (intrinsic + timeValue) * liquidityMultiplier;
  
  // Minimum premium (never zero for active options)
  const minPremium = underlyingPrice * 0.01; // 1% floor
  premium = Math.max(premium, minPremium);
  
  // Round to 2 decimals
  return Math.round(premium * 100) / 100;
}

export function calculateEventPremium(
  worstCasePayout: number,
  eventUncertainty: number
): number {
  // Use probability floor to prevent "it'll never happen" trades
  const effectiveUncertainty = Math.max(eventUncertainty, PROBABILITY_FLOOR);
  const premium = worstCasePayout * effectiveUncertainty;
  return Math.round(premium * 100) / 100;
}

// ========================================
// MARGIN SYSTEM
// ========================================

export function calculateInitialMargin(option: Option, underlyingPrice: number): number {
  if (option.isLong) {
    // Long positions: margin = premium (already paid)
    return option.premium;
  }
  
  // Short positions: formula from spec
  // Notional = underlying price × contract multiplier (100)
  const notional = option.notionalValue;
  
  // OTM amount (per share × 100)
  const otmAmount = option.type === 'call'
    ? Math.max(0, option.strikePrice - underlyingPrice) * 100
    : Math.max(0, underlyingPrice - option.strikePrice) * 100;
  
  // max(20% × Notional − OTM, 10% × Notional) + Premium
  const margin = Math.max(
    0.20 * notional - otmAmount,
    0.10 * notional
  ) + option.premium;
  
  return Math.round(margin * 100) / 100;
}

export function calculateMaintenanceMargin(initialMargin: number): number {
  return Math.round(initialMargin * MAINTENANCE_MARGIN_RATIO * 100) / 100;
}

export function calculateSpreadMargin(legs: Option[]): number {
  // Margin = maximum possible loss
  // For spreads, this is the net of all premiums + max adverse spread
  let maxLoss = 0;
  
  for (const leg of legs) {
    if (leg.isLong) {
      maxLoss += leg.premium; // Premium is max loss for long
    } else {
      // For short legs, calculate worst case
      maxLoss += leg.notionalValue; // Simplified: full notional exposure
    }
  }
  
  return Math.round(maxLoss * 100) / 100;
}

export function getOrCreateMarginAccount(stewardId: string): MarginAccount {
  let account = marginAccountRegistry.get(stewardId);
  if (!account) {
    account = {
      stewardId,
      cashCapital: 0,
      initialMarginRequired: 0,
      maintenanceMarginRequired: 0,
      totalExposure: 0,
      marginCallStatus: null,
      marginCallDeadline: null,
      marginCallShortfall: 0,
      positions: [],
    };
    marginAccountRegistry.set(stewardId, account);
  }
  return account;
}

export function updateMarginAccount(stewardId: string, option: Option, underlyingPrice: number): void {
  const account = getOrCreateMarginAccount(stewardId);
  
  const initialMargin = calculateInitialMargin(option, underlyingPrice);
  const maintenanceMargin = calculateMaintenanceMargin(initialMargin);
  
  // Debit premium from cash capital (premium is always paid upfront)
  account.cashCapital -= option.premium;
  
  // For short positions, reserve additional margin beyond premium
  if (!option.isLong) {
    const additionalMargin = initialMargin - option.premium;
    if (additionalMargin > 0) {
      account.cashCapital -= additionalMargin;
    }
  }
  
  account.positions.push(option);
  account.initialMarginRequired += initialMargin;
  account.maintenanceMarginRequired += maintenanceMargin;
  account.totalExposure += option.notionalValue;
  
  recordMarginPosted(option.id, initialMargin, 'initial', stewardId);
  recordExposureUpdate(stewardId, account.totalExposure, MAX_EXPOSURE_PER_PARTNER);
}

export function checkMarginBreach(stewardId: string): MarginCall | null {
  const account = marginAccountRegistry.get(stewardId);
  if (!account) return null;
  
  if (account.cashCapital < account.maintenanceMarginRequired) {
    const shortfall = account.maintenanceMarginRequired - account.cashCapital;
    const deadline = new Date(Date.now() + MARGIN_CALL_DEADLINE_HOURS * 60 * 60 * 1000);
    
    const marginCall: MarginCall = {
      stewardId,
      triggeredAt: new Date(),
      deadline,
      shortfall,
      status: 'pending',
    };
    
    marginCallRegistry.set(stewardId, marginCall);
    account.marginCallStatus = 'pending';
    account.marginCallDeadline = deadline;
    account.marginCallShortfall = shortfall;
    
    recordMarginCallTriggered(stewardId, shortfall, deadline);
    
    return marginCall;
  }
  
  return null;
}

export function resolveMarginCall(
  stewardId: string, 
  method: 'deposit' | 'close_positions'
): boolean {
  const marginCall = marginCallRegistry.get(stewardId);
  const account = marginAccountRegistry.get(stewardId);
  
  if (!marginCall || !account || marginCall.status !== 'pending') {
    return false;
  }
  
  marginCall.status = 'resolved';
  marginCall.resolvedAt = new Date();
  marginCall.resolutionMethod = method;
  
  account.marginCallStatus = null;
  account.marginCallDeadline = null;
  account.marginCallShortfall = 0;
  
  recordMarginCallResolved(stewardId, method);
  
  return true;
}

/**
 * Execute forced liquidation of options positions.
 * 
 * INVARIANT: This function enforces constraints. It does NOT price assets.
 * - Uses stored margin values (initialMargin on each position) - no recomputation
 * - Liquidation order is deterministic (sorted by risk: naked shorts first)
 * - currentTick provides tick-based state tracking
 * 
 * @param stewardId - The steward's identifier
 * @param currentTick - The tick at which liquidation executes
 * @returns Total loss realized from liquidation
 */
export function executeForcedLiquidation(stewardId: string, currentTick: number): number {
  const account = marginAccountRegistry.get(stewardId);
  const marginCall = marginCallRegistry.get(stewardId);
  
  if (!account || !marginCall) return 0;
  
  let positionsClosed = 0;
  let lossRealized = 0;
  
  const sortedPositions = [...account.positions].sort((a, b) => {
    const aRisk = a.isLong ? 0 : 1;
    const bRisk = b.isLong ? 0 : 1;
    return bRisk - aRisk;
  });
  
  for (const position of sortedPositions) {
    if (account.cashCapital >= account.maintenanceMarginRequired) {
      break;
    }
    
    position.status = 'settled';
    position.settlementAmount = 0;
    
    lossRealized += position.premium;
    positionsClosed++;
    
    account.initialMarginRequired -= position.initialMargin;
    account.maintenanceMarginRequired = account.initialMarginRequired * MAINTENANCE_MARGIN_RATIO;
    account.totalExposure -= position.notionalValue;
  }
  
  marginCall.status = 'liquidated';
  marginCall.resolvedAtTick = currentTick;
  marginCall.resolvedAt = new Date();
  marginCall.resolutionMethod = 'forced_liquidation';
  
  account.marginCallStatus = null;
  account.marginCallDeadline = null;
  account.marginCallShortfall = 0;
  account.positions = account.positions.filter(p => p.status === 'active');
  
  recordForcedLiquidation(stewardId, positionsClosed, lossRealized);
  
  return lossRealized;
}

// ========================================
// EXPOSURE MANAGEMENT
// ========================================

export function getTotalExposure(stewardId: string): number {
  const account = marginAccountRegistry.get(stewardId);
  return account?.totalExposure ?? 0;
}

export function canAddExposure(stewardId: string, additionalNotional: number): boolean {
  const currentExposure = getTotalExposure(stewardId);
  return (currentExposure + additionalNotional) <= MAX_EXPOSURE_PER_PARTNER;
}

export function getExposureRemaining(stewardId: string): number {
  return MAX_EXPOSURE_PER_PARTNER - getTotalExposure(stewardId);
}

// ========================================
// OPTION CREATION
// ========================================

function generateOptionId(): string {
  optionCounter++;
  return `OPT-${Date.now()}-${optionCounter.toString().padStart(6, '0')}`;
}

export function createOption(
  tier: PlayerTier,
  type: OptionType,
  underlying: Underlying,
  strikePrice: number,
  expirationDays: ExpirationBucket,
  isLong: boolean,
  stewardId: string,
  firmId?: string
): Option | { error: string } {
  // Tier enforcement
  if (!canCreateOption(tier)) {
    return { error: 'Only Senior Partners can create options' };
  }
  
  // Validate expiration bucket
  if (!EXPIRATION_BUCKETS.includes(expirationDays)) {
    return { error: `Invalid expiration. Must be one of: ${EXPIRATION_BUCKETS.join(', ')}` };
  }
  
  // Validate underlying
  if (!isApprovedUnderlying(underlying.id, underlying.type)) {
    return { error: `Underlying ${underlying.id} is not approved for options` };
  }
  
  if (isForbiddenUnderlying(underlying.type)) {
    return { error: `Options cannot reference ${underlying.type}` };
  }
  
  // Calculate premium using historicalVolatilityProxy (RV as pricing input)
  const premium = calculatePremium({
    timeToExpirationDays: expirationDays,
    volatility: underlying.historicalVolatilityProxy,
    underlyingPrice: underlying.currentPrice,
    strikePrice,
    liquidityTier: 'medium',
  }, type);
  
  // Calculate notional
  const notionalValue = underlying.currentPrice * 100; // Standard 100 multiplier
  
  // Check exposure limits
  if (!canAddExposure(stewardId, notionalValue)) {
    return { error: `Exposure limit exceeded. Max: $${MAX_EXPOSURE_PER_PARTNER.toLocaleString()}` };
  }
  
  const now = new Date();
  const expiresAt = new Date(now.getTime() + expirationDays * 24 * 60 * 60 * 1000);
  
  const initialMargin = calculateInitialMargin({ 
    type, 
    isLong, 
    strikePrice, 
    premium, 
    notionalValue 
  } as Option, underlying.currentPrice);
  
  const option: Option = {
    id: generateOptionId(),
    type,
    exerciseStyle: 'european',
    settlementType: 'cash',
    underlyingId: underlying.id,
    underlyingType: underlying.type,
    strikePrice,
    premium,
    notionalValue,
    initialMargin,
    expirationDays,
    createdAt: now,
    expiresAt,
    isLong,
    stewardId,
    firmId,
    era: underlying.era,
    status: 'active',
  };
  
  optionRegistry.set(option.id, option);
  
  updateMarginAccount(stewardId, option, underlying.currentPrice);
  
  // Record events
  recordOptionCreation(
    option.id,
    type,
    underlying.id,
    strikePrice,
    expirationDays,
    premium,
    stewardId
  );
  
  recordPremiumPayment(option.id, premium, stewardId);
  
  return option;
}

// ========================================
// EVENT-LINKED OPTIONS
// ========================================

// Forbidden event types that reference prohibited underlyings
const FORBIDDEN_EVENT_TYPES = [
  'crypto_event',
  'junk_bond_event',
  'liquidity_pool_event',
  'currency_event',
  'commodity_event',
  'etf_event',
  'mutual_fund_event',
  'index_fund_event',
];

export function isValidEventType(eventType: string): boolean {
  const normalized = eventType.toLowerCase().replace(/\s+/g, '_');
  return !FORBIDDEN_EVENT_TYPES.some(forbidden => 
    normalized.includes(forbidden) || 
    normalized.includes('crypto') ||
    normalized.includes('junk') ||
    normalized.includes('pool') ||
    normalized.includes('currency') ||
    normalized.includes('commodity')
  );
}

export function createEventOption(
  tier: PlayerTier,
  type: OptionType,
  eventId: string,
  eventType: string,
  worstCasePayout: number,
  eventUncertainty: number,
  expirationDays: ExpirationBucket,
  stewardId: string,
  isBinary: boolean = true,
  firmId?: string
): EventOption | { error: string } {
  // Tier enforcement
  if (!canCreateOption(tier)) {
    return { error: 'Only Senior Partners can create options' };
  }
  
  // Validate event type is not referencing forbidden underlyings
  if (!isValidEventType(eventType)) {
    return { error: `Event type '${eventType}' references forbidden underlyings (crypto, junk bonds, pools, currency, commodities)` };
  }
  
  // Validate expiration bucket
  if (!EXPIRATION_BUCKETS.includes(expirationDays)) {
    return { error: `Invalid expiration. Must be one of: ${EXPIRATION_BUCKETS.join(', ')}` };
  }
  
  // Calculate premium with probability floor
  const premium = calculateEventPremium(worstCasePayout, eventUncertainty);
  
  // Notional = worst case payout
  const notionalValue = worstCasePayout;
  
  // Check exposure limits
  if (!canAddExposure(stewardId, notionalValue)) {
    return { error: `Exposure limit exceeded. Max: $${MAX_EXPOSURE_PER_PARTNER.toLocaleString()}` };
  }
  
  const now = new Date();
  const expiresAt = new Date(now.getTime() + expirationDays * 24 * 60 * 60 * 1000);
  
  const option: EventOption = {
    id: generateOptionId(),
    type,
    exerciseStyle: 'european',
    settlementType: 'cash',
    underlyingId: eventId,
    underlyingType: 'event',
    strikePrice: 0,
    premium,
    notionalValue,
    initialMargin: premium,
    expirationDays,
    createdAt: now,
    expiresAt,
    isLong: true,
    stewardId,
    firmId,
    status: 'active',
    eventId,
    eventType,
    isBinary,
  };
  
  eventOptionRegistry.set(option.id, option);
  
  // Update margin account (event options are like long options)
  const account = getOrCreateMarginAccount(stewardId);
  
  // Debit premium from cash capital
  account.cashCapital -= premium;
  
  account.positions.push(option);
  account.initialMarginRequired += premium;
  account.maintenanceMarginRequired += calculateMaintenanceMargin(premium);
  account.totalExposure += notionalValue;
  
  recordOptionCreation(
    option.id,
    type,
    eventId,
    0,
    expirationDays,
    premium,
    stewardId
  );
  
  recordPremiumPayment(option.id, premium, stewardId);
  
  return option;
}

export function resolveEventOption(
  optionId: string,
  eventOutcome: string,
  outcomeValue: number
): number {
  const option = eventOptionRegistry.get(optionId);
  if (!option) return 0;
  
  option.status = 'settled';
  option.eventOutcome = eventOutcome;
  
  // Calculate payout
  let payout = 0;
  
  if (option.isBinary) {
    // Binary: full payout or nothing
    const isWin = option.type === 'call' 
      ? outcomeValue > 0 
      : outcomeValue < 0;
    payout = isWin ? option.notionalValue : 0;
  } else {
    // Range: proportional payout
    payout = Math.max(0, Math.min(outcomeValue, option.notionalValue));
  }
  
  option.settlementAmount = payout;
  
  recordEventOptionResolved(optionId, option.eventId, eventOutcome, payout);
  
  return payout;
}

// ========================================
// EXOTICS (COMPOSITIONAL)
// ========================================

export function createStraddle(
  tier: PlayerTier,
  underlying: Underlying,
  strikePrice: number,
  expirationDays: ExpirationBucket,
  stewardId: string,
  firmId?: string
): ExoticOption | { error: string } {
  // Create call and put at same strike
  const callResult = createOption(tier, 'call', underlying, strikePrice, expirationDays, true, stewardId, firmId);
  if ('error' in callResult) return callResult;
  
  const putResult = createOption(tier, 'put', underlying, strikePrice, expirationDays, true, stewardId, firmId);
  if ('error' in putResult) {
    // Rollback call
    optionRegistry.delete(callResult.id);
    return putResult;
  }
  
  const exotic: ExoticOption = {
    id: `EX-STRADDLE-${Date.now()}`,
    type: 'straddle',
    legs: [callResult, putResult],
    totalPremium: callResult.premium + putResult.premium,
    totalNotional: callResult.notionalValue + putResult.notionalValue,
    createdAt: new Date(),
    expiresAt: callResult.expiresAt,
    stewardId,
    firmId,
    era: underlying.era,
    status: 'active',
  };
  
  exoticRegistry.set(exotic.id, exotic);
  
  recordExoticConstructed(exotic.id, 'straddle', 2, exotic.totalPremium);
  
  return exotic;
}

export function createStrangle(
  tier: PlayerTier,
  underlying: Underlying,
  callStrike: number,
  putStrike: number,
  expirationDays: ExpirationBucket,
  stewardId: string,
  firmId?: string
): ExoticOption | { error: string } {
  // Strangle: call and put at different strikes (OTM both)
  if (callStrike <= putStrike) {
    return { error: 'Call strike must be higher than put strike for strangle' };
  }
  
  const callResult = createOption(tier, 'call', underlying, callStrike, expirationDays, true, stewardId, firmId);
  if ('error' in callResult) return callResult;
  
  const putResult = createOption(tier, 'put', underlying, putStrike, expirationDays, true, stewardId, firmId);
  if ('error' in putResult) {
    optionRegistry.delete(callResult.id);
    return putResult;
  }
  
  const exotic: ExoticOption = {
    id: `EX-STRANGLE-${Date.now()}`,
    type: 'strangle',
    legs: [callResult, putResult],
    totalPremium: callResult.premium + putResult.premium,
    totalNotional: callResult.notionalValue + putResult.notionalValue,
    createdAt: new Date(),
    expiresAt: callResult.expiresAt,
    stewardId,
    firmId,
    era: underlying.era,
    status: 'active',
  };
  
  exoticRegistry.set(exotic.id, exotic);
  
  recordExoticConstructed(exotic.id, 'strangle', 2, exotic.totalPremium);
  
  return exotic;
}

export function createVerticalSpread(
  tier: PlayerTier,
  underlying: Underlying,
  type: OptionType,
  longStrike: number,
  shortStrike: number,
  expirationDays: ExpirationBucket,
  stewardId: string,
  firmId?: string
): ExoticOption | { error: string } {
  // Vertical spread: buy and sell same type, different strikes, same expiry
  const longResult = createOption(tier, type, underlying, longStrike, expirationDays, true, stewardId, firmId);
  if ('error' in longResult) return longResult;
  
  const shortResult = createOption(tier, type, underlying, shortStrike, expirationDays, false, stewardId, firmId);
  if ('error' in shortResult) {
    optionRegistry.delete(longResult.id);
    return shortResult;
  }
  
  const exotic: ExoticOption = {
    id: `EX-VERTICAL-${Date.now()}`,
    type: 'vertical_spread',
    legs: [longResult, shortResult],
    totalPremium: longResult.premium - shortResult.premium, // Net premium
    totalNotional: Math.abs(longResult.notionalValue - shortResult.notionalValue),
    createdAt: new Date(),
    expiresAt: longResult.expiresAt,
    stewardId,
    firmId,
    era: underlying.era,
    status: 'active',
  };
  
  exoticRegistry.set(exotic.id, exotic);
  
  recordExoticConstructed(exotic.id, 'vertical_spread', 2, exotic.totalPremium);
  
  return exotic;
}

export function createCalendarSpread(
  tier: PlayerTier,
  underlying: Underlying,
  type: OptionType,
  strikePrice: number,
  nearExpiration: ExpirationBucket,
  farExpiration: ExpirationBucket,
  stewardId: string,
  firmId?: string
): ExoticOption | { error: string } {
  // Calendar spread: same strike, different expiries, SAME ERA ONLY
  if (nearExpiration >= farExpiration) {
    return { error: 'Far expiration must be greater than near expiration' };
  }
  
  const nearResult = createOption(tier, type, underlying, strikePrice, nearExpiration, false, stewardId, firmId);
  if ('error' in nearResult) return nearResult;
  
  const farResult = createOption(tier, type, underlying, strikePrice, farExpiration, true, stewardId, firmId);
  if ('error' in farResult) {
    optionRegistry.delete(nearResult.id);
    return farResult;
  }
  
  const exotic: ExoticOption = {
    id: `EX-CALENDAR-${Date.now()}`,
    type: 'calendar_spread',
    legs: [nearResult, farResult],
    totalPremium: farResult.premium - nearResult.premium,
    totalNotional: farResult.notionalValue,
    createdAt: new Date(),
    expiresAt: farResult.expiresAt,
    stewardId,
    firmId,
    era: underlying.era,
    status: 'active',
  };
  
  exoticRegistry.set(exotic.id, exotic);
  
  recordExoticConstructed(exotic.id, 'calendar_spread', 2, exotic.totalPremium);
  
  return exotic;
}

export function createButterfly(
  tier: PlayerTier,
  underlying: Underlying,
  type: OptionType,
  lowerStrike: number,
  middleStrike: number,
  upperStrike: number,
  expirationDays: ExpirationBucket,
  stewardId: string,
  firmId?: string
): ExoticOption | { error: string } {
  // Butterfly: buy 1 lower, sell 2 middle, buy 1 upper
  if (!(lowerStrike < middleStrike && middleStrike < upperStrike)) {
    return { error: 'Strikes must be in ascending order: lower < middle < upper' };
  }
  
  const lowerResult = createOption(tier, type, underlying, lowerStrike, expirationDays, true, stewardId, firmId);
  if ('error' in lowerResult) return lowerResult;
  
  const middleResult1 = createOption(tier, type, underlying, middleStrike, expirationDays, false, stewardId, firmId);
  if ('error' in middleResult1) {
    optionRegistry.delete(lowerResult.id);
    return middleResult1;
  }
  
  const middleResult2 = createOption(tier, type, underlying, middleStrike, expirationDays, false, stewardId, firmId);
  if ('error' in middleResult2) {
    optionRegistry.delete(lowerResult.id);
    optionRegistry.delete(middleResult1.id);
    return middleResult2;
  }
  
  const upperResult = createOption(tier, type, underlying, upperStrike, expirationDays, true, stewardId, firmId);
  if ('error' in upperResult) {
    optionRegistry.delete(lowerResult.id);
    optionRegistry.delete(middleResult1.id);
    optionRegistry.delete(middleResult2.id);
    return upperResult;
  }
  
  const exotic: ExoticOption = {
    id: `EX-BUTTERFLY-${Date.now()}`,
    type: 'butterfly',
    legs: [lowerResult, middleResult1, middleResult2, upperResult],
    totalPremium: lowerResult.premium + upperResult.premium - middleResult1.premium - middleResult2.premium,
    totalNotional: lowerResult.notionalValue,
    createdAt: new Date(),
    expiresAt: lowerResult.expiresAt,
    stewardId,
    firmId,
    era: underlying.era,
    status: 'active',
  };
  
  exoticRegistry.set(exotic.id, exotic);
  
  recordExoticConstructed(exotic.id, 'butterfly', 4, exotic.totalPremium);
  
  return exotic;
}

// ========================================
// EXERCISE & SETTLEMENT (EUROPEAN ONLY)
// ========================================

export function canExercise(optionId: string): boolean {
  const option = optionRegistry.get(optionId) || eventOptionRegistry.get(optionId);
  if (!option) return false;
  
  // European style: can only exercise at expiration
  const now = new Date();
  const isAtExpiration = now >= option.expiresAt;
  
  return option.status === 'active' && isAtExpiration;
}

export function exerciseOption(
  optionId: string,
  currentUnderlyingPrice: number
): number | { error: string } {
  const option = optionRegistry.get(optionId);
  if (!option) {
    return { error: 'Option not found' };
  }
  
  if (!canExercise(optionId)) {
    return { error: 'Option cannot be exercised (European style: only at expiration)' };
  }
  
  // Calculate settlement (cash-settled only)
  let settlementAmount = 0;
  
  if (option.type === 'call') {
    settlementAmount = Math.max(0, currentUnderlyingPrice - option.strikePrice) * 100;
  } else {
    settlementAmount = Math.max(0, option.strikePrice - currentUnderlyingPrice) * 100;
  }
  
  // Apply long/short direction
  if (!option.isLong) {
    settlementAmount = -settlementAmount;
  }
  
  option.status = 'exercised';
  option.settlementAmount = settlementAmount;
  
  recordOptionExercise(optionId, settlementAmount);
  
  // Determine outcome
  const outcome = settlementAmount > option.premium ? 'itm' 
    : settlementAmount < option.premium ? 'otm' 
    : 'atm';
  
  recordOptionExpiration(optionId, outcome, settlementAmount);
  
  // Calculate P&L
  const pnl = option.isLong 
    ? settlementAmount - option.premium 
    : option.premium - settlementAmount;
  
  recordOptionSettlement(optionId, pnl, pnl > 0);
  
  return settlementAmount;
}

export function expireOption(optionId: string): void {
  const option = optionRegistry.get(optionId) || eventOptionRegistry.get(optionId);
  if (!option) return;
  
  if (option.status !== 'active') return;
  
  option.status = 'expired';
  option.settlementAmount = 0;
  
  recordOptionExpiration(optionId, 'otm', 0);
  recordOptionSettlement(optionId, -option.premium, false);
}

// ========================================
// WARNINGS (UNSUPPRESSABLE)
// ========================================

export function getOptionWarning(optionId?: string): OptionWarning {
  return {
    optionId,
    warningType: 'asymmetric_risk',
    labels: ['ASYMMETRIC RISK', 'DEFINED LOSS', 'EUROPEAN ONLY'],
    canBeSuppressed: false,
  };
}

export function getMarginWarning(stewardId: string): OptionWarning {
  return {
    warningType: 'margin_required',
    labels: ['MARGIN REQUIRED', 'CAPITAL CALLS POSSIBLE', 'FORCED LIQUIDATION RISK'],
    canBeSuppressed: false,
  };
}

// ========================================
// GREEKS PROHIBITION
// ========================================

export function exposesGreeks(): false {
  return false; // Greeks are never exposed to players
}

export function allowsGammaScalping(): false {
  return false;
}

export function allowsVolatilityArbitrage(): false {
  return false;
}

// ========================================
// QUERY FUNCTIONS
// ========================================

export function getOption(optionId: string): Option | undefined {
  return optionRegistry.get(optionId);
}

export function getEventOption(optionId: string): EventOption | undefined {
  return eventOptionRegistry.get(optionId);
}

export function getExotic(exoticId: string): ExoticOption | undefined {
  return exoticRegistry.get(exoticId);
}

export function getMarginAccount(stewardId: string): MarginAccount | undefined {
  return marginAccountRegistry.get(stewardId);
}

export function getMarginCall(stewardId: string): MarginCall | undefined {
  return marginCallRegistry.get(stewardId);
}

export function getActiveOptions(stewardId: string): Option[] {
  return Array.from(optionRegistry.values())
    .filter(o => o.stewardId === stewardId && o.status === 'active');
}

export function getActiveExotics(stewardId: string): ExoticOption[] {
  return Array.from(exoticRegistry.values())
    .filter(e => e.stewardId === stewardId && e.status === 'active');
}

// ========================================
// REGISTRY MANAGEMENT (TESTING)
// ========================================

export function clearOptionRegistry(): void {
  optionRegistry.clear();
  eventOptionRegistry.clear();
  exoticRegistry.clear();
  marginAccountRegistry.clear();
  marginCallRegistry.clear();
  optionCounter = 0;
}

export function getOptionCount(): number {
  return optionRegistry.size;
}

export function getExoticCount(): number {
  return exoticRegistry.size;
}

export function depositCash(stewardId: string, amount: number): void {
  const account = getOrCreateMarginAccount(stewardId);
  account.cashCapital += amount;
}

// ========================================
// CROSS-ERA VALIDATION
// ========================================

export function validateSameEra(era1?: Era, era2?: Era): boolean {
  if (!era1 || !era2) return true; // If no era specified, allow
  return era1 === era2;
}

export function isCrossEraSpread(legs: Option[]): boolean {
  const eras = legs.map(l => l.era).filter(Boolean);
  if (eras.length < 2) return false;
  return new Set(eras).size > 1;
}
