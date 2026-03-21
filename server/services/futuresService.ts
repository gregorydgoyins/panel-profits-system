/**
 * PANEL PROFITS — FUTURES LAYER
 * Module: services/futures
 * 
 * ═══════════════════════════════════════════════════════════════════════════════
 * VALIDITY DECLARATION — PATH A (BLENDED, SYNTHETIC SIMULATION)
 * 
 * This module operates in PATH A with BLENDED values.
 * 
 * Key validity properties:
 * 1. Entry Price: OBSERVED — spot price at contract creation
 * 2. Current Price: OBSERVED — spot price for mark-to-market
 * 3. Margin: MODELED — computed from notional × volatility × duration
 * 4. Contract Terms: DECLARED — expiration buckets, multipliers fixed by governance
 * 
 * VOLATILITY USAGE (Futures):
 * - `VOLATILITY_FACTORS` are DECLARED constants per underlying type
 * - Used for margin calculation, NOT price discovery
 * - No blending with implied volatility (none exists)
 * 
 * MARK-TO-MARKET INTEGRITY:
 * - Daily P&L = (new_price - prev_price) × multiplier × direction
 * - Cash capital adjusted symmetrically (no smoothing, no dampening)
 * - No price manipulation through averaging
 * 
 * STRUCTURAL ISOLATION:
 * - Futures do NOT affect WAV, AVE, TAW
 * - Futures CANNOT be indexed, wrapped, or collateralized
 * - Margin system is shared with Options (unified exposure cap)
 * 
 * Audit Status: ✅ VALID (passed 7-step gate 2026-02-02)
 * ═══════════════════════════════════════════════════════════════════════════════
 * 
 * Binding commitments to future prices.
 * Daily mark-to-market. No discretion. No rescue.
 * 
 * GOVERNANCE:
 * - Senior Partner only (same gate as Options)
 * - Shared margin spine with Options
 * - Aggregate exposure cap: $500,000
 */

import { record } from './observation/stenographer';
import { 
  getOrCreateMarginAccount as getOptionsMarginAccount,
  MarginAccount,
  MAX_EXPOSURE_PER_PARTNER,
  MAINTENANCE_MARGIN_RATIO as OPTIONS_MAINTENANCE_RATIO
} from './optionsService';

// ========================================
// TYPES & INTERFACES
// ========================================

export type FutureDirection = 'long' | 'short';

export type FutureUnderlyingType = 
  | 'common_stock'
  | 'variant_stock'
  | 'preferred_stock'
  | 'equity_index'
  | 'bond_index'
  | 'commodity';

export type FutureStatus = 'active' | 'expired' | 'liquidated' | 'rolled';

export interface FutureContract {
  id: string;
  underlyingId: string;
  underlyingType: FutureUnderlyingType;
  direction: FutureDirection;
  contractSize: number;
  entryPrice: number;
  currentPrice: number;
  notionalValue: number;
  expirationDays: 30 | 90 | 180 | 365;
  createdAt: Date;
  expiresAt: Date;
  stewardId: string;
  status: FutureStatus;
  initialMargin: number;
  maintenanceMargin: number;
  cumulativePnL: number;
  lastMtmDate: Date | null;
  liquidatedAtTick?: number;
}

export interface FuturePnL {
  contractId: string;
  date: Date;
  previousPrice: number;
  currentPrice: number;
  dailyPnL: number;
  direction: FutureDirection;
}

export interface FutureRoll {
  oldContractId: string;
  newContractId: string;
  rollDate: Date;
  rollPrice: number;
  direction: FutureDirection;
}

// ========================================
// CONSTANTS (GOVERNANCE-LOCKED)
// ========================================

export const EXPIRATION_BUCKETS: readonly number[] = [30, 90, 180, 365] as const;
export const EQUITY_CONTRACT_SIZE = 100;
export const INDEX_MULTIPLIER = 10;
export const MAINTENANCE_MARGIN_RATIO = 0.75;

export const VOLATILITY_FACTORS: Record<FutureUnderlyingType, number> = {
  common_stock: 0.20,
  variant_stock: 0.30,
  preferred_stock: 0.15,
  equity_index: 0.10,
  bond_index: 0.06,
  commodity: 0.25,
} as const;

export const INDIE_EQUITY_INDEX_VOL = 0.18;

export const APPROVED_EQUITY_INDEXES = ['MAIN-EQ', 'INDIE-EQ'] as const;
export const APPROVED_BOND_INDEXES = ['ABI-100'] as const;

export const FORBIDDEN_UNDERLYINGS = [
  'crypto',
  'junk_bond',
  'liquidity_pool',
  'currency',
  'event',
  'narrative',
  'option',
  'future',
] as const;

// ========================================
// REGISTRIES (IN-MEMORY)
// ========================================

const futureRegistry = new Map<string, FutureContract>();
const pnlHistory = new Map<string, FuturePnL[]>();
const rollHistory: FutureRoll[] = [];
let futureCounter = 0;

// ========================================
// TIER GATING
// ========================================

type StewardTier = 'player' | 'junior_broker' | 'senior_broker' | 'senior_partner' | 'agency_owner';

export function canCreateFuture(tier: StewardTier): boolean {
  return tier === 'senior_partner';
}

export function canOverseeOnly(tier: StewardTier): boolean {
  return tier === 'agency_owner';
}

// ========================================
// UNDERLYING VALIDATION
// ========================================

export function isForbiddenUnderlying(type: string): boolean {
  return FORBIDDEN_UNDERLYINGS.includes(type as any);
}

export function isApprovedEquityIndex(id: string): boolean {
  return APPROVED_EQUITY_INDEXES.includes(id as any);
}

export function isApprovedBondIndex(id: string): boolean {
  return APPROVED_BOND_INDEXES.includes(id as any);
}

export function isCommodityImplemented(): boolean {
  return true; // Commodities Layer is now implemented
}

export function validateUnderlying(type: FutureUnderlyingType, id?: string): { valid: boolean; error?: string } {
  if (isForbiddenUnderlying(type)) {
    return { valid: false, error: 'FORBIDDEN_UNDERLYING' };
  }
  
  // Commodity futures now allowed - validation delegated to commoditiesService
  if (type === 'commodity' && !isCommodityImplemented()) {
    return { valid: false, error: 'UNDERLYING_NOT_IMPLEMENTED' };
  }
  
  if (type === 'equity_index' && id && !isApprovedEquityIndex(id)) {
    return { valid: false, error: 'UNAPPROVED_INDEX' };
  }
  
  if (type === 'bond_index' && id && !isApprovedBondIndex(id)) {
    return { valid: false, error: 'UNAPPROVED_INDEX' };
  }
  
  return { valid: true };
}

// ========================================
// MARGIN CALCULATIONS
// ========================================

export function getVolatilityFactor(type: FutureUnderlyingType, indexId?: string): number {
  if (type === 'equity_index' && indexId === 'INDIE-EQ') {
    return INDIE_EQUITY_INDEX_VOL;
  }
  return VOLATILITY_FACTORS[type];
}

export function calculateDurationFactor(daysToExpiry: number): number {
  return Math.sqrt(daysToExpiry / 365);
}

export function calculateInitialMargin(
  notional: number,
  underlyingType: FutureUnderlyingType,
  daysToExpiry: number,
  indexId?: string
): number {
  const volFactor = getVolatilityFactor(underlyingType, indexId);
  const durationFactor = calculateDurationFactor(daysToExpiry);
  return notional * volFactor * durationFactor;
}

export function calculateMaintenanceMargin(initialMargin: number): number {
  return initialMargin * MAINTENANCE_MARGIN_RATIO;
}

export function calculateContractSize(type: FutureUnderlyingType): number {
  if (type === 'equity_index' || type === 'bond_index') {
    return 1;
  }
  return EQUITY_CONTRACT_SIZE;
}

export function calculateNotional(
  type: FutureUnderlyingType,
  spotPrice: number,
  contractSize: number
): number {
  if (type === 'equity_index' || type === 'bond_index') {
    return spotPrice * INDEX_MULTIPLIER;
  }
  return spotPrice * contractSize;
}

// ========================================
// SHARED MARGIN ACCOUNT (with Options)
// ========================================

export function getOrCreateMarginAccount(stewardId: string): MarginAccount {
  return getOptionsMarginAccount(stewardId);
}

export function getMarginAccount(stewardId: string): MarginAccount | undefined {
  const account = getOptionsMarginAccount(stewardId);
  return account.stewardId === stewardId ? account : undefined;
}

export function depositCash(stewardId: string, amount: number): void {
  const account = getOrCreateMarginAccount(stewardId);
  account.cashCapital += amount;
}

export function getRemainingExposure(stewardId: string): number {
  const account = getOrCreateMarginAccount(stewardId);
  return MAX_EXPOSURE_PER_PARTNER - account.totalExposure;
}

// ========================================
// CONTRACT CREATION
// ========================================

export interface CreateFutureParams {
  tier: StewardTier;
  underlyingId: string;
  underlyingType: FutureUnderlyingType;
  spotPrice: number;
  direction: FutureDirection;
  expirationDays: number;
  stewardId: string;
}

export function createFuture(params: CreateFutureParams): FutureContract | { error: string } {
  const { tier, underlyingId, underlyingType, spotPrice, direction, expirationDays, stewardId } = params;
  
  if (!canCreateFuture(tier)) {
    return { error: 'TIER_NOT_AUTHORIZED' };
  }
  
  if (canOverseeOnly(tier)) {
    return { error: 'AGENCY_OWNER_OVERSIGHT_ONLY' };
  }
  
  const underlyingValidation = validateUnderlying(underlyingType, underlyingId);
  if (!underlyingValidation.valid) {
    return { error: underlyingValidation.error! };
  }
  
  if (!EXPIRATION_BUCKETS.includes(expirationDays as any)) {
    return { error: 'INVALID_EXPIRATION_BUCKET' };
  }
  
  const contractSize = calculateContractSize(underlyingType);
  const notional = calculateNotional(underlyingType, spotPrice, contractSize);
  
  const account = getOrCreateMarginAccount(stewardId);
  const remainingExposure = MAX_EXPOSURE_PER_PARTNER - account.totalExposure;
  
  if (notional > remainingExposure) {
    return { error: 'EXPOSURE_CAP_EXCEEDED' };
  }
  
  const initialMargin = calculateInitialMargin(notional, underlyingType, expirationDays, underlyingId);
  const maintenanceMargin = calculateMaintenanceMargin(initialMargin);
  
  if (account.cashCapital < initialMargin) {
    return { error: 'INSUFFICIENT_MARGIN' };
  }
  
  const now = new Date();
  const expiresAt = new Date(now.getTime() + expirationDays * 24 * 60 * 60 * 1000);
  
  const contract: FutureContract = {
    id: `FUT-${++futureCounter}`,
    underlyingId,
    underlyingType,
    direction,
    contractSize,
    entryPrice: spotPrice,
    currentPrice: spotPrice,
    notionalValue: notional,
    expirationDays: expirationDays as 30 | 90 | 180 | 365,
    createdAt: now,
    expiresAt,
    stewardId,
    status: 'active',
    initialMargin,
    maintenanceMargin,
    cumulativePnL: 0,
    lastMtmDate: null,
  };
  
  futureRegistry.set(contract.id, contract);
  pnlHistory.set(contract.id, []);
  
  account.cashCapital -= initialMargin;
  account.initialMarginRequired += initialMargin;
  account.maintenanceMarginRequired += maintenanceMargin;
  account.totalExposure += notional;
  
  recordFutureCreation(contract);
  
  return contract;
}

// ========================================
// DAILY MARK-TO-MARKET
// ========================================

export function markToMarket(contractId: string, newSpotPrice: number): FuturePnL | { error: string } {
  const contract = futureRegistry.get(contractId);
  if (!contract) {
    return { error: 'CONTRACT_NOT_FOUND' };
  }
  
  if (contract.status !== 'active') {
    return { error: 'CONTRACT_NOT_ACTIVE' };
  }
  
  const previousPrice = contract.currentPrice;
  const priceDiff = newSpotPrice - previousPrice;
  
  let dailyPnL: number;
  if (contract.underlyingType === 'equity_index' || contract.underlyingType === 'bond_index') {
    dailyPnL = priceDiff * INDEX_MULTIPLIER;
  } else {
    dailyPnL = priceDiff * contract.contractSize;
  }
  
  if (contract.direction === 'short') {
    dailyPnL = -dailyPnL;
  }
  
  const account = getOrCreateMarginAccount(contract.stewardId);
  account.cashCapital += dailyPnL;
  
  contract.currentPrice = newSpotPrice;
  contract.cumulativePnL += dailyPnL;
  contract.lastMtmDate = new Date();
  
  const pnlEntry: FuturePnL = {
    contractId,
    date: new Date(),
    previousPrice,
    currentPrice: newSpotPrice,
    dailyPnL,
    direction: contract.direction,
  };
  
  const history = pnlHistory.get(contractId) || [];
  history.push(pnlEntry);
  pnlHistory.set(contractId, history);
  
  recordMtm(contract, dailyPnL);
  
  return pnlEntry;
}

export function runDailyMtm(priceUpdates: Map<string, number>): FuturePnL[] {
  const results: FuturePnL[] = [];
  
  for (const [contractId, contract] of futureRegistry) {
    if (contract.status !== 'active') continue;
    
    const newPrice = priceUpdates.get(contract.underlyingId);
    if (newPrice === undefined) continue;
    
    const result = markToMarket(contractId, newPrice);
    if (!('error' in result)) {
      results.push(result);
    }
  }
  
  return results;
}

// ========================================
// MARGIN CHECKS & CAPITAL CALLS
// ========================================

export interface FutureMarginCall {
  stewardId: string;
  shortfall: number;
  deadline: Date;
  status: 'pending' | 'resolved' | 'liquidated';
  contractIds: string[];
  resolvedAtTick?: number;
}

const marginCalls = new Map<string, FutureMarginCall>();

export function checkMarginBreach(stewardId: string): FutureMarginCall | null {
  const account = getOrCreateMarginAccount(stewardId);
  
  const equity = account.cashCapital;
  const maintenanceRequired = account.maintenanceMarginRequired;
  
  if (equity >= maintenanceRequired) {
    return null;
  }
  
  const shortfall = maintenanceRequired - equity;
  const deadline = new Date(Date.now() + 24 * 60 * 60 * 1000);
  
  const contractIds = Array.from(futureRegistry.values())
    .filter(c => c.stewardId === stewardId && c.status === 'active')
    .map(c => c.id);
  
  const call: FutureMarginCall = {
    stewardId,
    shortfall,
    deadline,
    status: 'pending',
    contractIds,
  };
  
  marginCalls.set(stewardId, call);
  recordMarginCall(stewardId, shortfall);
  
  return call;
}

export function resolveMarginCall(stewardId: string, depositAmount: number): boolean {
  const call = marginCalls.get(stewardId);
  if (!call || call.status !== 'pending') {
    return false;
  }
  
  const account = getOrCreateMarginAccount(stewardId);
  account.cashCapital += depositAmount;
  
  if (account.cashCapital >= account.maintenanceMarginRequired) {
    call.status = 'resolved';
    return true;
  }
  
  return false;
}

/**
 * Force liquidate futures positions.
 * 
 * INVARIANT: This function enforces constraints. It does NOT price assets.
 * - Uses stored margin values (initialMargin, maintenanceMargin on each contract)
 * - Liquidation order is deterministic (processes in contractIds order)
 * - currentTick provides tick-based state tracking
 * 
 * @param stewardId - The steward's identifier
 * @param currentTick - The tick at which liquidation executes
 * @returns Total loss realized from liquidation
 */
export function forceLiquidate(stewardId: string, currentTick: number): number {
  const call = marginCalls.get(stewardId);
  if (!call) return 0;
  
  let totalLoss = 0;
  
  for (const contractId of call.contractIds) {
    const contract = futureRegistry.get(contractId);
    if (!contract || contract.status !== 'active') continue;
    
    const account = getOrCreateMarginAccount(stewardId);
    account.totalExposure -= contract.notionalValue;
    account.initialMarginRequired -= contract.initialMargin;
    account.maintenanceMarginRequired -= contract.maintenanceMargin;
    
    contract.status = 'liquidated';
    contract.liquidatedAtTick = currentTick;
    totalLoss += contract.cumulativePnL < 0 ? Math.abs(contract.cumulativePnL) : 0;
    
    recordLiquidation(contract);
  }
  
  if (call) {
    call.status = 'liquidated';
    call.resolvedAtTick = currentTick;
  }
  
  return totalLoss;
}

export function getMarginCall(stewardId: string): FutureMarginCall | undefined {
  return marginCalls.get(stewardId);
}

// ========================================
// EXPIRY & SETTLEMENT
// ========================================

export function expireContract(contractId: string, finalPrice: number): { settled: boolean; finalPnL: number } | { error: string } {
  const contract = futureRegistry.get(contractId);
  if (!contract) {
    return { error: 'CONTRACT_NOT_FOUND' };
  }
  
  if (contract.status !== 'active') {
    return { error: 'CONTRACT_NOT_ACTIVE' };
  }
  
  const mtmResult = markToMarket(contractId, finalPrice);
  if ('error' in mtmResult) {
    return { error: mtmResult.error };
  }
  
  const account = getOrCreateMarginAccount(contract.stewardId);
  account.totalExposure -= contract.notionalValue;
  account.initialMarginRequired -= contract.initialMargin;
  account.maintenanceMarginRequired -= contract.maintenanceMargin;
  account.cashCapital += contract.initialMargin;
  
  contract.status = 'expired';
  
  recordExpiry(contract);
  
  return { settled: true, finalPnL: contract.cumulativePnL };
}

export function isExpired(contract: FutureContract): boolean {
  return new Date() >= contract.expiresAt;
}

// ========================================
// ROLL MECHANICS
// ========================================

export function canRoll(contractId: string): boolean {
  const contract = futureRegistry.get(contractId);
  if (!contract) return false;
  if (contract.status !== 'active') return false;
  return !isExpired(contract);
}

export function rollContract(
  contractId: string,
  newExpirationDays: 30 | 90 | 180 | 365,
  currentSpotPrice: number
): FutureContract | { error: string } {
  const oldContract = futureRegistry.get(contractId);
  if (!oldContract) {
    return { error: 'CONTRACT_NOT_FOUND' };
  }
  
  if (!canRoll(contractId)) {
    return { error: 'CANNOT_ROLL_EXPIRED_CONTRACT' };
  }
  
  const mtmResult = markToMarket(contractId, currentSpotPrice);
  if ('error' in mtmResult) {
    return { error: mtmResult.error };
  }
  
  const account = getOrCreateMarginAccount(oldContract.stewardId);
  account.totalExposure -= oldContract.notionalValue;
  account.initialMarginRequired -= oldContract.initialMargin;
  account.maintenanceMarginRequired -= oldContract.maintenanceMargin;
  account.cashCapital += oldContract.initialMargin;
  
  oldContract.status = 'rolled';
  
  const newContract = createFuture({
    tier: 'senior_partner',
    underlyingId: oldContract.underlyingId,
    underlyingType: oldContract.underlyingType,
    spotPrice: currentSpotPrice,
    direction: oldContract.direction,
    expirationDays: newExpirationDays,
    stewardId: oldContract.stewardId,
  });
  
  if ('error' in newContract) {
    oldContract.status = 'active';
    account.totalExposure += oldContract.notionalValue;
    account.initialMarginRequired += oldContract.initialMargin;
    account.maintenanceMarginRequired += oldContract.maintenanceMargin;
    account.cashCapital -= oldContract.initialMargin;
    return newContract;
  }
  
  const roll: FutureRoll = {
    oldContractId: contractId,
    newContractId: newContract.id,
    rollDate: new Date(),
    rollPrice: currentSpotPrice,
    direction: oldContract.direction,
  };
  
  rollHistory.push(roll);
  recordRoll(oldContract, newContract);
  
  return newContract;
}

// ========================================
// ISOLATION FUNCTIONS (ALWAYS FALSE)
// ========================================

export function canAffectWAV(): boolean { return false; }
export function canAffectAVE(): boolean { return false; }
export function canAffectTAW(): boolean { return false; }
export function canBeIndexed(): boolean { return false; }
export function canBeWrappedInFund(): boolean { return false; }
export function canBeCollateralized(): boolean { return false; }
export function canAffectPricingEngine(): boolean { return false; }

// ========================================
// QUERY FUNCTIONS
// ========================================

export function getFuture(id: string): FutureContract | undefined {
  return futureRegistry.get(id);
}

export function getActiveFutures(stewardId: string): FutureContract[] {
  return Array.from(futureRegistry.values())
    .filter(c => c.stewardId === stewardId && c.status === 'active');
}

export function getPnLHistory(contractId: string): FuturePnL[] {
  return pnlHistory.get(contractId) || [];
}

export function getRollHistory(): FutureRoll[] {
  return [...rollHistory];
}

export function getTotalExposure(stewardId: string): number {
  return Array.from(futureRegistry.values())
    .filter(c => c.stewardId === stewardId && c.status === 'active')
    .reduce((sum, c) => sum + c.notionalValue, 0);
}

// ========================================
// STENOGRAPHER RECORDING
// ========================================

function recordFutureCreation(contract: FutureContract): void {
  record(
    'FUTURES',
    'FUTURE_CREATED',
    `Contract ${contract.id}: ${contract.direction} ${contract.underlyingType} ${contract.underlyingId} ` +
    `@ ${contract.entryPrice.toFixed(2)}, ${contract.expirationDays}d, notional ${contract.notionalValue.toFixed(2)}`
  );
}

function recordMtm(contract: FutureContract, dailyPnL: number): void {
  record(
    'FUTURES',
    'FUTURE_MARKED_TO_MARKET',
    `Contract ${contract.id}: price ${contract.currentPrice.toFixed(2)}, daily PnL ${dailyPnL >= 0 ? '+' : ''}${dailyPnL.toFixed(2)}`
  );
}

function recordMarginCall(stewardId: string, shortfall: number): void {
  record(
    'FUTURES',
    'FUTURE_MARGIN_CALL',
    `Steward ${stewardId}: margin shortfall ${shortfall.toFixed(2)}, T+1 deadline`
  );
}

function recordLiquidation(contract: FutureContract): void {
  record(
    'FUTURES',
    'FUTURE_LIQUIDATED',
    `Contract ${contract.id}: forced liquidation, cumulative PnL ${contract.cumulativePnL.toFixed(2)}`
  );
}

function recordExpiry(contract: FutureContract): void {
  record(
    'FUTURES',
    'FUTURE_EXPIRED',
    `Contract ${contract.id}: cash settled, final PnL ${contract.cumulativePnL.toFixed(2)}`
  );
}

function recordRoll(oldContract: FutureContract, newContract: FutureContract): void {
  record(
    'FUTURES',
    'FUTURE_ROLLED',
    `Contract ${oldContract.id} -> ${newContract.id}: rolled at ${newContract.entryPrice.toFixed(2)}, ${newContract.expirationDays}d`
  );
}

// ========================================
// TEST UTILITIES
// ========================================

export function clearFutureRegistry(): void {
  futureRegistry.clear();
  pnlHistory.clear();
  rollHistory.length = 0;
  marginCalls.clear();
  futureCounter = 0;
}

export interface TestUnderlying {
  id: string;
  type: FutureUnderlyingType;
  spotPrice: number;
}

export function createTestUnderlying(overrides?: Partial<TestUnderlying>): TestUnderlying {
  return {
    id: overrides?.id || 'TEST-EQUITY-001',
    type: overrides?.type || 'common_stock',
    spotPrice: overrides?.spotPrice || 100,
  };
}
