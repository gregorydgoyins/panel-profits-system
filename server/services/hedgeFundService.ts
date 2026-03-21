/**
 * HEDGE FUND LAYER — LIQUIDITY, LEVERAGE, AND ASYMMETRIC CONVICTION
 * 
 * VALIDITY DECLARATION — FUND NAV
 * PATH: MODELED
 * Price Domain: TRADING (SIMULATED)
 * NAV is computed from trading prices, not canonical prices.
 * Canonical prices are reference-only and must not be used for NAV.
 * 
 * INVARIANT: "Funds are policy layers, not pricing engines."
 * - Funds do NOT invent prices
 * - Funds do NOT apply decay or volatility
 * - Fees are declared constants, not inferred
 * - NAV consumes external price feeds only
 * 
 * Hedge Funds exist to do what no other layer can:
 * - Exploit mispricing
 * - Move fast
 * - Take non-linear risk
 * - Accept public accountability
 * 
 * If Private Equity is memory, Hedge Funds are reflexes.
 * Return is earned by being right faster than consensus — and surviving leverage.
 */

import { v4 as uuidv4 } from 'uuid';
import { record, type EventType } from './observation/stenographer';

// ============================================================
// CUSTOM ERROR TYPES
// ============================================================

export class HedgeFundIntegrityViolation extends Error {
  constructor(message: string) {
    super(`HEDGE_FUND_INTEGRITY_VIOLATION: ${message}`);
    this.name = 'HedgeFundIntegrityViolation';
  }
}

export class LeverageViolation extends Error {
  constructor(message: string) {
    super(`LEVERAGE_VIOLATION: ${message}`);
    this.name = 'LeverageViolation';
  }
}

export class MarginViolation extends Error {
  constructor(message: string) {
    super(`MARGIN_VIOLATION: ${message}`);
    this.name = 'MarginViolation';
  }
}

// ============================================================
// TYPES
// ============================================================

export type StrategyType = 'LONG_SHORT' | 'GLOBAL_MACRO' | 'EVENT_DRIVEN' | 'QUANT' | 'DISTRESSED';

export type FundState = 'ACTIVE' | 'OVEREXPOSED' | 'MARGIN_STRESSED' | 'FORCED_DELEVERAGE' | 'FAILED' | 'CLOSED';

export type AssetClass = 'WAV' | 'AVE' | 'TAW' | 'CORPORATE_DEBT';

export type PositionDirection = 'LONG' | 'SHORT';

export interface HedgeFund {
  id: string;
  name: string;
  strategyType: StrategyType;
  state: FundState;
  houseId: string;
  aum: number; // Assets Under Management
  nav: number; // Net Asset Value
  highWaterMark: number;
  grossExposure: number;
  netExposure: number;
  currentLeverage: number;
  leverageCap: number;
  marginUtilization: number;
  marginThreshold: number;
  managementFeeRate: number;
  performanceFeeRate: number;
  accruedFees: number;
  portfolioManagerId: string;
  riskOfficerId: string;
  agencyOwnerId: string;
  createdAt: string;
  lastNavDate: string;
  stressEvents: number;
  capitalDisciplineScore: number;
  hasGovernanceFlags: boolean;
}

export interface Position {
  id: string;
  fundId: string;
  assetId: string;
  assetClass: AssetClass;
  direction: PositionDirection;
  quantity: number;
  entryPrice: number;
  currentPrice: number;
  marketValue: number;
  unrealizedPnL: number;
  marginRequired: number;
  openedAt: string;
  closedAt: string | null;
}

export interface HFEvent {
  id: string;
  fundId: string;
  eventType: string;
  timestamp: string;
  actorId: string;
  actorRole: string;
  details: Record<string, any>;
  immutable: true;
}

export interface StressTestResult {
  scenarioType: string;
  expectedDrawdown: number;
  leverageImpact: number;
  marginCallProbability: number;
  survivalProbability: number;
  blocked: boolean;
}

// ============================================================
// CANONICAL TABLES (LOCKED)
// ============================================================

const LEVERAGE_CAPS: Record<StrategyType, number> = {
  LONG_SHORT: 3.0,
  GLOBAL_MACRO: 5.0,
  QUANT: 6.0, // vol-adjusted
  DISTRESSED: 2.0,
  EVENT_DRIVEN: 2.5
};

const ELIGIBLE_ASSETS: Record<StrategyType, AssetClass[]> = {
  LONG_SHORT: ['WAV', 'AVE'],
  GLOBAL_MACRO: ['WAV', 'AVE', 'TAW', 'CORPORATE_DEBT'],
  EVENT_DRIVEN: ['WAV', 'AVE', 'CORPORATE_DEBT'],
  QUANT: ['WAV', 'AVE', 'TAW'],
  DISTRESSED: ['CORPORATE_DEBT', 'WAV']
};

const RECOVERY_RATES: Record<string, { min: number; max: number }> = {
  LOW_LEVERAGE: { min: 0.60, max: 0.70 },
  MODERATE_LEVERAGE: { min: 0.40, max: 0.50 },
  HIGH_LEVERAGE: { min: 0.10, max: 0.25 }
};

const MANAGEMENT_FEE_RATE = 0.02; // 2%
const PERFORMANCE_FEE_RATE = 0.20; // 20%

const MARGIN_THRESHOLDS = {
  WARNING: 0.70,
  STRESSED: 0.85,
  CRITICAL: 0.95
};

const CAPITAL_DISCIPLINE_THRESHOLD = 60;

// ============================================================
// STATE
// ============================================================

const fundRegistry: Map<string, HedgeFund> = new Map();
const positionRegistry: Map<string, Position[]> = new Map();
const eventRegistry: Map<string, HFEvent[]> = new Map();

let observationCallback: ((event: string, data: any) => void) | null = null;

// ============================================================
// OBSERVATION
// ============================================================

export function setObservationCallback(cb: (event: string, data: any) => void): void {
  observationCallback = cb;
}

function logObservation(event: EventType, data: any): void {
  const details = JSON.stringify(data);
  record('HEDGE_FUND', event, details);
  if (observationCallback) {
    observationCallback(event, data);
  }
}

function recordEvent(fundId: string, eventType: string, actorId: string, actorRole: string, details: Record<string, any>): void {
  const event: HFEvent = {
    id: uuidv4(),
    fundId,
    eventType,
    timestamp: new Date().toISOString(),
    actorId,
    actorRole,
    details,
    immutable: true
  };
  
  if (!eventRegistry.has(fundId)) {
    eventRegistry.set(fundId, []);
  }
  eventRegistry.get(fundId)!.push(event);
}

// ============================================================
// ROLE GATING
// ============================================================

function validatePortfolioManager(role: string): boolean {
  return role === 'PORTFOLIO_MANAGER' || role === 'PM';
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
// FUND CREATION
// ============================================================

export function createHedgeFund(
  name: string,
  strategyType: StrategyType,
  initialCapital: number,
  houseId: string,
  portfolioManagerId: string,
  riskOfficerId: string,
  agencyOwnerId: string,
  creatorRole: string
): { success: boolean; fundId?: string; error?: string } {
  if (!validateAgencyOwner(creatorRole)) {
    return { success: false, error: 'Only Agency Owner can create hedge funds' };
  }
  
  if (initialCapital <= 0) {
    return { success: false, error: 'Initial capital must be positive' };
  }
  
  const fund: HedgeFund = {
    id: uuidv4(),
    name,
    strategyType,
    state: 'ACTIVE',
    houseId,
    aum: initialCapital,
    nav: initialCapital,
    highWaterMark: initialCapital,
    grossExposure: 0,
    netExposure: 0,
    currentLeverage: 0,
    leverageCap: LEVERAGE_CAPS[strategyType],
    marginUtilization: 0,
    marginThreshold: MARGIN_THRESHOLDS.CRITICAL,
    managementFeeRate: MANAGEMENT_FEE_RATE,
    performanceFeeRate: PERFORMANCE_FEE_RATE,
    accruedFees: 0,
    portfolioManagerId,
    riskOfficerId,
    agencyOwnerId,
    createdAt: new Date().toISOString(),
    lastNavDate: new Date().toISOString(),
    stressEvents: 0,
    capitalDisciplineScore: 100,
    hasGovernanceFlags: false
  };
  
  fundRegistry.set(fund.id, fund);
  positionRegistry.set(fund.id, []);
  eventRegistry.set(fund.id, []);
  
  recordEvent(fund.id, 'FUND_CREATED', agencyOwnerId, 'AGENCY_OWNER', {
    name,
    strategyType,
    initialCapital
  });
  
  logObservation('HEDGE_FUND_CREATED', {
    fundId: fund.id,
    name,
    strategyType,
    houseId
  });
  
  return { success: true, fundId: fund.id };
}

// ============================================================
// POSITION MANAGEMENT
// ============================================================

export function openPosition(
  fundId: string,
  assetId: string,
  assetClass: AssetClass,
  direction: PositionDirection,
  quantity: number,
  price: number,
  pmRole: string,
  pmId: string
): { success: boolean; positionId?: string; error?: string } {
  if (!validatePortfolioManager(pmRole)) {
    return { success: false, error: 'Only Portfolio Manager can open positions' };
  }
  
  const fund = fundRegistry.get(fundId);
  if (!fund) {
    return { success: false, error: 'Fund not found' };
  }
  
  if (fund.state === 'FAILED' || fund.state === 'CLOSED') {
    return { success: false, error: 'Fund is not active' };
  }
  
  if (fund.state === 'FORCED_DELEVERAGE') {
    return { success: false, error: 'Fund is in forced deleverage - no new positions' };
  }
  
  const eligibleAssets = ELIGIBLE_ASSETS[fund.strategyType];
  if (!eligibleAssets.includes(assetClass)) {
    return { success: false, error: `${assetClass} not eligible for ${fund.strategyType} strategy` };
  }
  
  const marketValue = quantity * price;
  const marginRequired = calculateMarginRequirement(marketValue, direction, fund.strategyType);
  
  const projectedGross = fund.grossExposure + marketValue;
  const projectedLeverage = projectedGross / fund.nav;
  
  if (projectedLeverage > fund.leverageCap) {
    logObservation('HF_LEVERAGE_EXCEEDED', {
      fundId,
      currentLeverage: fund.currentLeverage,
      projectedLeverage,
      leverageCap: fund.leverageCap
    });
    return { success: false, error: `Leverage would exceed cap: ${projectedLeverage.toFixed(2)}x > ${fund.leverageCap}x` };
  }
  
  const position: Position = {
    id: uuidv4(),
    fundId,
    assetId,
    assetClass,
    direction,
    quantity,
    entryPrice: price,
    currentPrice: price,
    marketValue,
    unrealizedPnL: 0,
    marginRequired,
    openedAt: new Date().toISOString(),
    closedAt: null
  };
  
  const positions = positionRegistry.get(fundId)!;
  positions.push(position);
  
  updateFundExposure(fund);
  
  recordEvent(fundId, 'POSITION_OPENED', pmId, 'PM', {
    positionId: position.id,
    assetId,
    assetClass,
    direction,
    quantity,
    price
  });
  
  logObservation('HF_POSITION_OPENED', {
    fundId,
    positionId: position.id,
    assetClass,
    direction,
    marketValue
  });
  
  return { success: true, positionId: position.id };
}

export function closePosition(
  fundId: string,
  positionId: string,
  closePrice: number,
  pmRole: string,
  pmId: string
): { success: boolean; realizedPnL?: number; error?: string } {
  if (!validatePortfolioManager(pmRole)) {
    return { success: false, error: 'Only Portfolio Manager can close positions' };
  }
  
  const fund = fundRegistry.get(fundId);
  if (!fund) {
    return { success: false, error: 'Fund not found' };
  }
  
  const positions = positionRegistry.get(fundId)!;
  const position = positions.find(p => p.id === positionId && !p.closedAt);
  
  if (!position) {
    return { success: false, error: 'Open position not found' };
  }
  
  const priceDiff = closePrice - position.entryPrice;
  const realizedPnL = position.direction === 'LONG' 
    ? position.quantity * priceDiff
    : position.quantity * -priceDiff;
  
  position.currentPrice = closePrice;
  position.closedAt = new Date().toISOString();
  
  fund.nav += realizedPnL;
  fund.aum += realizedPnL;
  
  if (fund.nav > fund.highWaterMark) {
    fund.highWaterMark = fund.nav;
  }
  
  updateFundExposure(fund);
  
  recordEvent(fundId, 'POSITION_CLOSED', pmId, 'PM', {
    positionId,
    closePrice,
    realizedPnL
  });
  
  logObservation('HF_POSITION_CLOSED', {
    fundId,
    positionId,
    realizedPnL
  });
  
  return { success: true, realizedPnL };
}

function calculateMarginRequirement(marketValue: number, direction: PositionDirection, strategy: StrategyType): number {
  let baseMargin = 0.20; // 20% base
  
  if (direction === 'SHORT') {
    baseMargin *= 1.5; // Higher margin for shorts
  }
  
  if (strategy === 'QUANT' || strategy === 'GLOBAL_MACRO') {
    baseMargin *= 0.8; // Lower margin for systematic strategies
  }
  
  return marketValue * baseMargin;
}

function updateFundExposure(fund: HedgeFund): void {
  const positions = positionRegistry.get(fund.id)!;
  const openPositions = positions.filter(p => !p.closedAt);
  
  let longExposure = 0;
  let shortExposure = 0;
  let totalMargin = 0;
  
  for (const pos of openPositions) {
    if (pos.direction === 'LONG') {
      longExposure += pos.marketValue;
    } else {
      shortExposure += pos.marketValue;
    }
    totalMargin += pos.marginRequired;
  }
  
  fund.grossExposure = longExposure + shortExposure;
  fund.netExposure = longExposure - shortExposure;
  fund.currentLeverage = fund.nav > 0 ? fund.grossExposure / fund.nav : 0;
  fund.marginUtilization = fund.aum > 0 ? totalMargin / fund.aum : 0;
}

// ============================================================
// PRICE UPDATES & NAV CALCULATION
// ============================================================

export function updatePositionPrices(
  fundId: string,
  priceUpdates: { assetId: string; newPrice: number }[]
): { success: boolean; newNav?: number; error?: string } {
  const fund = fundRegistry.get(fundId);
  if (!fund) {
    return { success: false, error: 'Fund not found' };
  }
  
  const positions = positionRegistry.get(fundId)!;
  const openPositions = positions.filter(p => !p.closedAt);
  
  let totalUnrealizedPnL = 0;
  
  for (const update of priceUpdates) {
    const position = openPositions.find(p => p.assetId === update.assetId);
    if (position) {
      const priceDiff = update.newPrice - position.entryPrice;
      position.currentPrice = update.newPrice;
      position.marketValue = position.quantity * update.newPrice;
      position.unrealizedPnL = position.direction === 'LONG'
        ? position.quantity * priceDiff
        : position.quantity * -priceDiff;
      totalUnrealizedPnL += position.unrealizedPnL;
    }
  }
  
  const previousNav = fund.nav;
  fund.nav = fund.aum + totalUnrealizedPnL;
  fund.lastNavDate = new Date().toISOString();
  
  updateFundExposure(fund);
  
  if (fund.nav > fund.highWaterMark) {
    fund.highWaterMark = fund.nav;
  }
  
  logObservation('HF_NAV_CALCULATED', {
    fundId,
    previousNav,
    newNav: fund.nav,
    unrealizedPnL: totalUnrealizedPnL
  });
  
  checkMarginStatus(fund);
  
  return { success: true, newNav: fund.nav };
}

// ============================================================
// MARGIN & LEVERAGE MONITORING
// ============================================================

function checkMarginStatus(fund: HedgeFund): void {
  const previousState = fund.state;
  
  if (fund.currentLeverage > fund.leverageCap) {
    if (fund.state === 'ACTIVE') {
      fund.state = 'OVEREXPOSED';
      fund.stressEvents++;
      logStateTransition(fund.id, previousState, 'OVEREXPOSED', 'Leverage exceeded cap');
    }
  }
  
  if (fund.marginUtilization > MARGIN_THRESHOLDS.STRESSED) {
    if (fund.state === 'ACTIVE' || fund.state === 'OVEREXPOSED') {
      fund.state = 'MARGIN_STRESSED';
      fund.stressEvents++;
      logStateTransition(fund.id, previousState, 'MARGIN_STRESSED', 'Margin utilization critical');
      
      logObservation('HF_MARGIN_CALL', {
        fundId: fund.id,
        marginUtilization: fund.marginUtilization
      });
    }
  }
  
  if (fund.marginUtilization > MARGIN_THRESHOLDS.CRITICAL || fund.stressEvents >= 2) {
    if (fund.state !== 'FORCED_DELEVERAGE' && fund.state !== 'FAILED') {
      fund.state = 'FORCED_DELEVERAGE';
      fund.stressEvents++;
      logStateTransition(fund.id, previousState, 'FORCED_DELEVERAGE', 'Forced deleveraging triggered');
    }
  }
  
  if (fund.stressEvents >= 3 || fund.nav <= 0) {
    fund.state = 'FAILED';
    logStateTransition(fund.id, previousState, 'FAILED', 'Fund failure');
    triggerFundFailure(fund);
  }
}

function logStateTransition(fundId: string, from: FundState, to: FundState, reason: string): void {
  recordEvent(fundId, 'STATE_TRANSITION', 'system', 'SYSTEM', { from, to, reason });
  logObservation('HF_STATE_TRANSITION', { fundId, from, to, reason });
}

// ============================================================
// FORCED DELEVERAGING
// ============================================================

export function executeForceDeleverage(
  fundId: string,
  targetLeverage: number,
  roRole: string
): { success: boolean; positionsClosed?: number; error?: string } {
  if (!validateRiskOfficer(roRole)) {
    return { success: false, error: 'Only Risk Officer can execute forced deleveraging' };
  }
  
  const fund = fundRegistry.get(fundId);
  if (!fund) {
    return { success: false, error: 'Fund not found' };
  }
  
  if (fund.state !== 'FORCED_DELEVERAGE' && fund.state !== 'MARGIN_STRESSED') {
    return { success: false, error: 'Fund not in deleveraging state' };
  }
  
  const positions = positionRegistry.get(fundId)!;
  const openPositions = positions
    .filter(p => !p.closedAt)
    .sort((a, b) => b.marginRequired - a.marginRequired); // Close highest margin first
  
  let closedCount = 0;
  let totalSlippage = 0;
  
  for (const pos of openPositions) {
    if (fund.currentLeverage <= targetLeverage) break;
    
    const slippageRate = 0.02 + (fund.stressEvents * 0.01); // 2% base + 1% per stress event
    const closePrice = pos.direction === 'LONG'
      ? pos.currentPrice * (1 - slippageRate)
      : pos.currentPrice * (1 + slippageRate);
    
    const priceDiff = closePrice - pos.entryPrice;
    const realizedPnL = pos.direction === 'LONG'
      ? pos.quantity * priceDiff
      : pos.quantity * -priceDiff;
    
    totalSlippage += Math.abs(pos.currentPrice - closePrice) * pos.quantity;
    
    pos.closedAt = new Date().toISOString();
    pos.currentPrice = closePrice;
    
    fund.nav += realizedPnL;
    fund.aum += realizedPnL;
    closedCount++;
    
    updateFundExposure(fund);
  }
  
  if (fund.currentLeverage <= fund.leverageCap && fund.marginUtilization < MARGIN_THRESHOLDS.STRESSED) {
    fund.state = 'ACTIVE';
    fund.capitalDisciplineScore = Math.max(0, fund.capitalDisciplineScore - 15);
  }
  
  recordEvent(fundId, 'FORCED_DELEVERAGE', 'ro', 'RISK_OFFICER', {
    positionsClosed: closedCount,
    totalSlippage,
    newLeverage: fund.currentLeverage
  });
  
  logObservation('HF_FORCED_DELEVERAGE', {
    fundId,
    positionsClosed: closedCount,
    slippage: totalSlippage
  });
  
  return { success: true, positionsClosed: closedCount };
}

// ============================================================
// FUND FAILURE
// ============================================================

function triggerFundFailure(fund: HedgeFund): void {
  let recoveryRate: number;
  
  if (fund.currentLeverage <= 2) {
    recoveryRate = (RECOVERY_RATES.LOW_LEVERAGE.min + RECOVERY_RATES.LOW_LEVERAGE.max) / 2;
  } else if (fund.currentLeverage <= 4) {
    recoveryRate = (RECOVERY_RATES.MODERATE_LEVERAGE.min + RECOVERY_RATES.MODERATE_LEVERAGE.max) / 2;
  } else {
    recoveryRate = (RECOVERY_RATES.HIGH_LEVERAGE.min + RECOVERY_RATES.HIGH_LEVERAGE.max) / 2;
  }
  
  const recoveredValue = Math.max(0, fund.aum * recoveryRate);
  
  recordEvent(fund.id, 'FUND_FAILURE', 'system', 'SYSTEM', {
    finalNav: fund.nav,
    recoveryRate,
    recoveredValue
  });
  
  logObservation('HF_FAILURE_DECLARED', {
    fundId: fund.id,
    recoveryRate,
    leverageAtFailure: fund.currentLeverage
  });
  
  fund.nav = recoveredValue;
  fund.capitalDisciplineScore = 0;
}

// ============================================================
// FEE CALCULATION
// ============================================================

export function accrueManagementFee(fundId: string, days: number): { success: boolean; feeAmount?: number; error?: string } {
  const fund = fundRegistry.get(fundId);
  if (!fund) {
    return { success: false, error: 'Fund not found' };
  }
  
  if (fund.capitalDisciplineScore < CAPITAL_DISCIPLINE_THRESHOLD || fund.hasGovernanceFlags) {
    return { success: false, error: 'Fees blocked due to governance issues' };
  }
  
  const dailyRate = fund.managementFeeRate / 365;
  const feeAmount = fund.aum * dailyRate * days;
  
  fund.accruedFees += feeAmount;
  
  logObservation('HF_FEE_ACCRUED', {
    fundId,
    feeType: 'MANAGEMENT',
    amount: feeAmount
  });
  
  return { success: true, feeAmount };
}

export function accruePerformanceFee(fundId: string): { success: boolean; feeAmount?: number; error?: string } {
  const fund = fundRegistry.get(fundId);
  if (!fund) {
    return { success: false, error: 'Fund not found' };
  }
  
  if (fund.capitalDisciplineScore < CAPITAL_DISCIPLINE_THRESHOLD || fund.hasGovernanceFlags) {
    return { success: false, error: 'Fees blocked due to governance issues' };
  }
  
  if (fund.nav <= fund.highWaterMark) {
    return { success: true, feeAmount: 0 }; // No performance fee below HWM
  }
  
  const profit = fund.nav - fund.highWaterMark;
  const feeAmount = profit * fund.performanceFeeRate;
  
  fund.accruedFees += feeAmount;
  fund.highWaterMark = fund.nav; // Reset HWM after crystallization
  
  logObservation('HF_FEE_ACCRUED', {
    fundId,
    feeType: 'PERFORMANCE',
    amount: feeAmount
  });
  
  return { success: true, feeAmount };
}

// ============================================================
// STRESS TESTING
// ============================================================

export function runStressTest(
  fundId: string,
  scenario: string,
  analystRole: string
): { success: boolean; result?: StressTestResult; error?: string } {
  const fund = fundRegistry.get(fundId);
  if (!fund) {
    return { success: false, error: 'Fund not found' };
  }
  
  let expectedDrawdown: number;
  let leverageImpact: number;
  let marginCallProbability: number;
  
  switch (scenario) {
    case 'CORRELATION_SPIKE':
      expectedDrawdown = 0.15 * fund.currentLeverage;
      leverageImpact = fund.currentLeverage * 1.3;
      marginCallProbability = fund.marginUtilization > 0.6 ? 0.8 : 0.4;
      break;
      
    case 'LIQUIDITY_FREEZE':
      expectedDrawdown = 0.25 * fund.currentLeverage;
      leverageImpact = fund.currentLeverage * 1.5;
      marginCallProbability = 0.7;
      break;
      
    case 'VOLATILITY_REGIME_SHIFT':
      expectedDrawdown = 0.20 * (fund.strategyType === 'QUANT' ? 1.5 : 1.0);
      leverageImpact = fund.currentLeverage * 1.4;
      marginCallProbability = fund.strategyType === 'QUANT' ? 0.6 : 0.3;
      break;
      
    case 'COUNTERPARTY_FAILURE':
      expectedDrawdown = 0.10;
      leverageImpact = fund.currentLeverage;
      marginCallProbability = 0.5;
      break;
      
    default:
      return { success: false, error: 'Unknown stress scenario' };
  }
  
  const survivalProbability = Math.max(0, 1 - expectedDrawdown - (fund.stressEvents * 0.1));
  const blocked = survivalProbability < 0.40;
  
  const result: StressTestResult = {
    scenarioType: scenario,
    expectedDrawdown,
    leverageImpact,
    marginCallProbability,
    survivalProbability,
    blocked
  };
  
  recordEvent(fundId, 'STRESS_TEST_RUN', 'analyst', analystRole, {
    scenario,
    result
  });
  
  return { success: true, result };
}

// ============================================================
// CGO VETO
// ============================================================

export function vetoFund(
  fundId: string,
  reason: string,
  cgoRole: string
): { success: boolean; error?: string } {
  if (!validateCGO(cgoRole)) {
    return { success: false, error: 'Only CGO can veto funds' };
  }
  
  const fund = fundRegistry.get(fundId);
  if (!fund) {
    return { success: false, error: 'Fund not found' };
  }
  
  fund.state = 'CLOSED';
  fund.hasGovernanceFlags = true;
  
  recordEvent(fundId, 'FUND_VETOED', 'cgo', 'CGO', { reason });
  
  return { success: true };
}

// ============================================================
// LEVERAGE OVERRIDE (WITH APPROVAL)
// ============================================================

export function requestLeverageOverride(
  fundId: string,
  newLeverageCap: number,
  ownerRole: string,
  cgoRole: string
): { success: boolean; error?: string } {
  if (!validateAgencyOwner(ownerRole)) {
    return { success: false, error: 'Agency Owner approval required' };
  }
  
  if (!validateCGO(cgoRole)) {
    return { success: false, error: 'CGO sign-off required' };
  }
  
  const fund = fundRegistry.get(fundId);
  if (!fund) {
    return { success: false, error: 'Fund not found' };
  }
  
  const standardCap = LEVERAGE_CAPS[fund.strategyType];
  if (newLeverageCap <= standardCap) {
    return { success: false, error: 'No override needed for standard leverage' };
  }
  
  if (newLeverageCap > standardCap * 1.5) {
    return { success: false, error: 'Maximum leverage override is 50% above standard cap' };
  }
  
  fund.leverageCap = newLeverageCap;
  fund.capitalDisciplineScore = Math.max(0, fund.capitalDisciplineScore - 10);
  
  recordEvent(fundId, 'LEVERAGE_OVERRIDE', 'owner+cgo', 'OWNER+CGO', {
    standardCap,
    newCap: newLeverageCap
  });
  
  return { success: true };
}

// ============================================================
// STRUCTURAL ISOLATION
// ============================================================

export function attemptAccessPE(fundId: string): never {
  throw new HedgeFundIntegrityViolation('Hedge Funds cannot access Private Equity directly');
}

export function attemptHedgePELockup(fundId: string): never {
  throw new HedgeFundIntegrityViolation('Hedge Funds cannot hedge PE lock-ups');
}

export function attemptAccessMunicipal(fundId: string): never {
  throw new HedgeFundIntegrityViolation('Hedge Funds cannot access locked municipal instruments');
}

export function validateStructuralIsolation(): {
  canAccessPE: boolean;
  canHedgePELockups: boolean;
  canAccessMunicipal: boolean;
  canInfluencePEIndirectly: boolean;
} {
  return {
    canAccessPE: false,
    canHedgePELockups: false,
    canAccessMunicipal: false,
    canInfluencePEIndirectly: true // Via market pressure
  };
}

// ============================================================
// QUERIES
// ============================================================

export function getFund(fundId: string): HedgeFund | undefined {
  return fundRegistry.get(fundId);
}

export function getPositions(fundId: string): Position[] {
  return positionRegistry.get(fundId) || [];
}

export function getOpenPositions(fundId: string): Position[] {
  const positions = positionRegistry.get(fundId) || [];
  return positions.filter(p => !p.closedAt);
}

export function getEvents(fundId: string): HFEvent[] {
  return eventRegistry.get(fundId) || [];
}

export function getAllFunds(): HedgeFund[] {
  return Array.from(fundRegistry.values());
}

export function getActiveFunds(): HedgeFund[] {
  return Array.from(fundRegistry.values()).filter(f => 
    f.state === 'ACTIVE' || f.state === 'OVEREXPOSED' || f.state === 'MARGIN_STRESSED'
  );
}

export function getFundsByHouse(houseId: string): HedgeFund[] {
  return Array.from(fundRegistry.values()).filter(f => f.houseId === houseId);
}

// ============================================================
// STATS
// ============================================================

export function getHFStats(): {
  totalFunds: number;
  activeFunds: number;
  stressedFunds: number;
  failedFunds: number;
  totalAUM: number;
  totalGrossExposure: number;
  averageLeverage: number;
  byStrategy: Record<StrategyType, number>;
} {
  const all = Array.from(fundRegistry.values());
  
  const byStrategy: Record<StrategyType, number> = {
    LONG_SHORT: 0,
    GLOBAL_MACRO: 0,
    EVENT_DRIVEN: 0,
    QUANT: 0,
    DISTRESSED: 0
  };
  
  for (const fund of all) {
    byStrategy[fund.strategyType]++;
  }
  
  const activeFunds = all.filter(f => f.state === 'ACTIVE');
  const totalLeverage = activeFunds.reduce((sum, f) => sum + f.currentLeverage, 0);
  
  return {
    totalFunds: all.length,
    activeFunds: all.filter(f => f.state === 'ACTIVE').length,
    stressedFunds: all.filter(f => f.state === 'MARGIN_STRESSED' || f.state === 'OVEREXPOSED').length,
    failedFunds: all.filter(f => f.state === 'FAILED').length,
    totalAUM: all.reduce((sum, f) => sum + f.aum, 0),
    totalGrossExposure: all.reduce((sum, f) => sum + f.grossExposure, 0),
    averageLeverage: activeFunds.length > 0 ? totalLeverage / activeFunds.length : 0,
    byStrategy
  };
}

// ============================================================
// RESET (TESTING)
// ============================================================

export function resetAll(): void {
  fundRegistry.clear();
  positionRegistry.clear();
  eventRegistry.clear();
}
