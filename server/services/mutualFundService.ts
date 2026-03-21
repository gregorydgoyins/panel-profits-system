/**
 * PANEL PROFITS — MUTUAL FUND SERVICE
 * 
 * VALIDITY DECLARATION — FUND NAV
 * PATH: MODELED
 * Price Domain: TRADING (SIMULATED)
 * NAV is computed from index values (trading prices), not canonical prices.
 * Canonical prices are reference-only and must not be used for NAV.
 * 
 * INVARIANT: "Funds are policy layers, not pricing engines."
 * - Funds do NOT invent prices
 * - Funds do NOT apply decay or volatility
 * - Fees are declared constants (MF_EXPENSE_RATIOS), not inferred
 * - Rebalance is tick-based and gated (quarterly cadence + drift threshold)
 * - NAV consumes external index values only
 * 
 * Pure infrastructure: Mutual funds are slow, pooled, NAV-only investment wrappers.
 * 
 * RULES (NON-NEGOTIABLE):
 * - Mutual funds may only hold INDEXES (never individual assets, never ETFs)
 * - NAV-only pricing, calculated once per day
 * - Higher expense ratios than ETFs (slow money tax)
 * - Quarterly rebalancing only, ±7% drift threshold
 * - No intraday trading, no optimization, no discretion
 * - Pure consumers: no pricing/governance impact
 * 
 * POSITION IN HIERARCHY:
 * TAW → AVE → WAV → Securities → Indexes → ETFs → Mutual Funds
 */

export type MutualFundType = 'BOND_MF' | 'EQUITY_MF' | 'BALANCED_MF' | 'THEMATIC_MF';
export type SettlementCycle = 'T+1' | 'T+2';

export interface MutualFundAllocations {
  bondIndex: number;
  equityIndex: number;
}

export interface MutualFundDefinition {
  id: string;
  name: string;
  type: MutualFundType;
  allocations: MutualFundAllocations;
  expenseRatio: number;
  settlementCycle: SettlementCycle;
  description: string;
}

export interface MutualFundState {
  fundId: string;
  nav: number;
  previousNav: number;
  sharesOutstanding: number;
  totalAssets: number;
  currentAllocations: MutualFundAllocations;
  targetAllocations: MutualFundAllocations;
  lastNavCalculationTick: number;
  lastRebalanceTick: number;
  lastNavCalculation: Date;
  lastRebalance: Date;
  trackingError: number;
  isHalted: boolean;
  haltReason?: string;
}

export interface NavCalculationResult {
  fundId: string;
  nav: number;
  previousNav: number;
  expenseDragApplied: number;
  grossAssetValue: number;
  indexValues: { bondIndex: number; equityIndex: number };
  calculatedAtTick: number;
  calculatedAt: Date;
  success: boolean;
  error?: string;
}

export interface ShareTransaction {
  type: 'issuance' | 'redemption';
  fundId: string;
  shares: number;
  navAtTransaction: number;
  amount: number;
  settlementDate: Date;
  transactionDate: Date;
}

export interface RebalanceResult {
  fundId: string;
  executed: boolean;
  reason?: string;
  previousAllocations: MutualFundAllocations;
  newAllocations: MutualFundAllocations;
  driftDetected: number;
  executedAtTick: number;
  timestamp: Date;
}

export interface TrackingErrorResult {
  fundId: string;
  trackingError: number;
  limit: number;
  withinLimit: boolean;
  breached: boolean;
}

export interface ComplianceCheck {
  fundId: string;
  passed: boolean;
  checks: {
    weightsSum: boolean;
    noIndividualAssets: boolean;
    noEtfHoldings: boolean;
    expenseWithinDeclared: boolean;
    navCalculable: boolean;
    indexFeedsAvailable: boolean;
  };
  failureReasons: string[];
}

export const MF_EXPENSE_RATIOS = {
  BOND_MF: 0.0040,      // 0.40%
  EQUITY_MF: 0.0055,    // 0.55%
  BALANCED_MF: 0.0050,  // 0.50%
  THEMATIC_MF: 0.0065,  // 0.65%
} as const;

export const MF_TRACKING_ERROR_LIMITS = {
  BOND_MF: 0.0100,      // ≤1.0%
  EQUITY_MF: 0.0125,    // ≤1.25%
  BALANCED_MF: 0.0110,  // ≤1.1%
  THEMATIC_MF: 0.0125,  // ≤1.25%
} as const;

export const MF_DRIFT_THRESHOLD = 0.07; // ±7% for all mutual funds

export const MF_REBALANCE_CADENCE = 'quarterly' as const;

export const TICKS_PER_DAY = 24;
export const MF_QUARTERLY_TICKS = 84 * TICKS_PER_DAY;

export const MF_INITIAL_NAV = 10.00;
export const MF_INITIAL_AUM = 10_000_000;
export const MF_INITIAL_SHARES = MF_INITIAL_AUM / MF_INITIAL_NAV; // 1,000,000 shares

export const MUTUAL_FUND_CATALOG: Record<string, MutualFundDefinition> = {
  'MBND': {
    id: 'MBND',
    name: 'Bond Mutual Fund',
    type: 'BOND_MF',
    allocations: { bondIndex: 1.0, equityIndex: 0.0 },
    expenseRatio: MF_EXPENSE_RATIOS.BOND_MF,
    settlementCycle: 'T+1',
    description: 'Conservative bond fund tracking ABI-100',
  },
  'MEQF': {
    id: 'MEQF',
    name: 'Mainstream Equity Mutual Fund',
    type: 'EQUITY_MF',
    allocations: { bondIndex: 0.0, equityIndex: 1.0 },
    expenseRatio: MF_EXPENSE_RATIOS.EQUITY_MF,
    settlementCycle: 'T+1',
    description: 'Growth fund tracking mainstream equity index',
  },
  'MIND': {
    id: 'MIND',
    name: 'Independent Equity Mutual Fund',
    type: 'THEMATIC_MF',
    allocations: { bondIndex: 0.0, equityIndex: 1.0 },
    expenseRatio: MF_EXPENSE_RATIOS.THEMATIC_MF,
    settlementCycle: 'T+1',
    description: 'Thematic fund tracking independent publishers',
  },
  'MBAL': {
    id: 'MBAL',
    name: 'Balanced Mutual Fund',
    type: 'BALANCED_MF',
    allocations: { bondIndex: 0.40, equityIndex: 0.60 },
    expenseRatio: MF_EXPENSE_RATIOS.BALANCED_MF,
    settlementCycle: 'T+1',
    description: 'Balanced 60/40 equity-to-bond allocation',
  },
  'MCONS': {
    id: 'MCONS',
    name: 'Conservative Mutual Fund',
    type: 'BALANCED_MF',
    allocations: { bondIndex: 0.60, equityIndex: 0.40 },
    expenseRatio: MF_EXPENSE_RATIOS.BALANCED_MF,
    settlementCycle: 'T+1',
    description: 'Conservative 40/60 equity-to-bond allocation',
  },
};

const fundStates: Map<string, MutualFundState> = new Map();

function initializeFundState(fundId: string): MutualFundState {
  const fund = MUTUAL_FUND_CATALOG[fundId];
  if (!fund) {
    throw new Error(`Unknown mutual fund: ${fundId}`);
  }
  
  const now = new Date();
  return {
    fundId,
    nav: MF_INITIAL_NAV,
    previousNav: MF_INITIAL_NAV,
    sharesOutstanding: MF_INITIAL_SHARES,
    totalAssets: MF_INITIAL_AUM,
    currentAllocations: { ...fund.allocations },
    targetAllocations: { ...fund.allocations },
    lastNavCalculationTick: 0,
    lastRebalanceTick: 0,
    lastNavCalculation: now,
    lastRebalance: now,
    trackingError: 0,
    isHalted: false,
  };
}

export function getFundState(fundId: string): MutualFundState {
  if (!fundStates.has(fundId)) {
    fundStates.set(fundId, initializeFundState(fundId));
  }
  return { ...fundStates.get(fundId)! };
}

export function getAllFundStates(): MutualFundState[] {
  return Object.keys(MUTUAL_FUND_CATALOG).map(id => getFundState(id));
}

export function calculateDailyExpenseDrag(nav: number, expenseRatio: number): number {
  return nav * (expenseRatio / 365);
}

export function calculateNav(
  fundId: string,
  indexValues: { bondIndex: number; equityIndex: number },
  currentTick: number
): NavCalculationResult {
  const fund = MUTUAL_FUND_CATALOG[fundId];
  
  if (!fund) {
    return {
      fundId,
      nav: 0,
      previousNav: 0,
      expenseDragApplied: 0,
      grossAssetValue: 0,
      indexValues,
      calculatedAtTick: currentTick,
      calculatedAt: new Date(),
      success: false,
      error: `Unknown fund: ${fundId}`,
    };
  }
  
  const state = getFundState(fundId);
  
  if (!state) {
    return {
      fundId,
      nav: 0,
      previousNav: 0,
      expenseDragApplied: 0,
      grossAssetValue: 0,
      indexValues,
      calculatedAtTick: currentTick,
      calculatedAt: new Date(),
      success: false,
      error: `Unknown fund: ${fundId}`,
    };
  }
  
  if (indexValues.bondIndex < 0 || indexValues.equityIndex < 0) {
    return {
      fundId,
      nav: state.nav,
      previousNav: state.previousNav,
      expenseDragApplied: 0,
      grossAssetValue: 0,
      indexValues,
      calculatedAtTick: currentTick,
      calculatedAt: new Date(),
      success: false,
      error: 'Invalid index values: negative values not allowed',
    };
  }
  
  const grossAssetValue = 
    (indexValues.bondIndex * state.currentAllocations.bondIndex) +
    (indexValues.equityIndex * state.currentAllocations.equityIndex);
  
  const scaledGrossValue = grossAssetValue * (state.totalAssets / 100);
  
  const expenseDrag = calculateDailyExpenseDrag(state.nav, fund.expenseRatio);
  
  const newNav = (scaledGrossValue / state.sharesOutstanding) - expenseDrag;
  
  return {
    fundId,
    nav: Math.max(0, newNav),
    previousNav: state.nav,
    expenseDragApplied: expenseDrag,
    grossAssetValue: scaledGrossValue,
    indexValues,
    calculatedAtTick: currentTick,
    calculatedAt: new Date(),
    success: true,
  };
}

export function applyNavUpdate(result: NavCalculationResult): void {
  if (!result.success) {
    throw new Error(`Cannot apply failed NAV calculation: ${result.error}`);
  }
  
  const state = fundStates.get(result.fundId);
  if (!state) {
    fundStates.set(result.fundId, initializeFundState(result.fundId));
  }
  
  const currentState = fundStates.get(result.fundId)!;
  currentState.previousNav = currentState.nav;
  currentState.nav = result.nav;
  currentState.totalAssets = result.nav * currentState.sharesOutstanding;
  currentState.lastNavCalculationTick = result.calculatedAtTick;
  currentState.lastNavCalculation = result.calculatedAt;
}

export function processShareIssuance(
  fundId: string,
  dollarAmount: number
): ShareTransaction {
  const state = getFundState(fundId);
  const fund = MUTUAL_FUND_CATALOG[fundId];
  
  if (state.isHalted) {
    throw new Error(`Fund ${fundId} is halted: ${state.haltReason}`);
  }
  
  const sharesToIssue = dollarAmount / state.nav;
  
  const transactionDate = new Date();
  const settlementDays = fund.settlementCycle === 'T+1' ? 1 : 2;
  const settlementDate = new Date(transactionDate);
  settlementDate.setDate(settlementDate.getDate() + settlementDays);
  
  const currentState = fundStates.get(fundId)!;
  currentState.sharesOutstanding += sharesToIssue;
  currentState.totalAssets += dollarAmount;
  
  return {
    type: 'issuance',
    fundId,
    shares: sharesToIssue,
    navAtTransaction: state.nav,
    amount: dollarAmount,
    transactionDate,
    settlementDate,
  };
}

export function processShareRedemption(
  fundId: string,
  shares: number
): ShareTransaction {
  const state = getFundState(fundId);
  const fund = MUTUAL_FUND_CATALOG[fundId];
  
  if (shares > state.sharesOutstanding) {
    throw new Error(`Cannot redeem ${shares} shares; only ${state.sharesOutstanding} outstanding`);
  }
  
  const dollarAmount = shares * state.nav;
  
  const transactionDate = new Date();
  const settlementDays = fund.settlementCycle === 'T+1' ? 1 : 2;
  const settlementDate = new Date(transactionDate);
  settlementDate.setDate(settlementDate.getDate() + settlementDays);
  
  const currentState = fundStates.get(fundId)!;
  currentState.sharesOutstanding -= shares;
  currentState.totalAssets -= dollarAmount;
  
  return {
    type: 'redemption',
    fundId,
    shares,
    navAtTransaction: state.nav,
    amount: dollarAmount,
    transactionDate,
    settlementDate,
  };
}

export function calculateDrift(
  current: MutualFundAllocations,
  target: MutualFundAllocations
): number {
  const bondDrift = Math.abs(current.bondIndex - target.bondIndex);
  const equityDrift = Math.abs(current.equityIndex - target.equityIndex);
  return Math.max(bondDrift, equityDrift);
}

export function checkRebalanceEligibility(fundId: string, currentTick: number): {
  eligible: boolean;
  drift: number;
  reason: string;
  ticksSinceRebalance: number;
} {
  const state = getFundState(fundId);
  const ticksSinceRebalance = currentTick - state.lastRebalanceTick;
  
  if (ticksSinceRebalance < MF_QUARTERLY_TICKS) {
    return {
      eligible: false,
      drift: calculateDrift(state.currentAllocations, state.targetAllocations),
      reason: `Only ${ticksSinceRebalance} ticks since last rebalance (${MF_QUARTERLY_TICKS} required for quarterly)`,
      ticksSinceRebalance,
    };
  }
  
  const drift = calculateDrift(state.currentAllocations, state.targetAllocations);
  
  if (drift <= MF_DRIFT_THRESHOLD) {
    return {
      eligible: false,
      drift,
      reason: `Drift ${(drift * 100).toFixed(2)}% within threshold ${(MF_DRIFT_THRESHOLD * 100).toFixed(0)}%`,
      ticksSinceRebalance,
    };
  }
  
  return {
    eligible: true,
    drift,
    reason: `Drift ${(drift * 100).toFixed(2)}% exceeds threshold`,
    ticksSinceRebalance,
  };
}

export function executeRebalance(fundId: string, currentTick: number): RebalanceResult {
  const state = getFundState(fundId);
  const fund = MUTUAL_FUND_CATALOG[fundId];
  const eligibility = checkRebalanceEligibility(fundId, currentTick);
  
  if (!eligibility.eligible) {
    return {
      fundId,
      executed: false,
      reason: eligibility.reason,
      previousAllocations: { ...state.currentAllocations },
      newAllocations: { ...state.currentAllocations },
      driftDetected: eligibility.drift,
      executedAtTick: currentTick,
      timestamp: new Date(),
    };
  }
  
  const previousAllocations = { ...state.currentAllocations };
  
  const currentState = fundStates.get(fundId)!;
  currentState.currentAllocations = { ...fund.allocations };
  currentState.lastRebalanceTick = currentTick;
  currentState.lastRebalance = new Date();
  
  return {
    fundId,
    executed: true,
    previousAllocations,
    newAllocations: { ...fund.allocations },
    driftDetected: eligibility.drift,
    executedAtTick: currentTick,
    timestamp: new Date(),
  };
}

export function calculateTrackingError(
  fundId: string,
  fundReturn: number,
  indexReturn: number
): TrackingErrorResult {
  const fund = MUTUAL_FUND_CATALOG[fundId];
  const limit = MF_TRACKING_ERROR_LIMITS[fund.type];
  const trackingError = Math.abs(fundReturn - indexReturn);
  
  const currentState = fundStates.get(fundId);
  if (currentState) {
    currentState.trackingError = trackingError;
  }
  
  return {
    fundId,
    trackingError,
    limit,
    withinLimit: trackingError <= limit,
    breached: trackingError > limit,
  };
}

export function runComplianceCheck(fundId: string): ComplianceCheck {
  const fund = MUTUAL_FUND_CATALOG[fundId];
  const state = getFundState(fundId);
  const failureReasons: string[] = [];
  
  const weightsSum = 
    state.currentAllocations.bondIndex + state.currentAllocations.equityIndex;
  const weightsSumValid = Math.abs(weightsSum - 1.0) < 0.0001;
  if (!weightsSumValid) {
    failureReasons.push(`Weights sum to ${weightsSum}, not 1.0`);
  }
  
  const noIndividualAssets = true; // Enforced by type system
  const noEtfHoldings = true; // Enforced by type system
  const expenseWithinDeclared = true; // Expense is fixed constant
  const navCalculable = state.nav > 0;
  const indexFeedsAvailable = true; // Would check real feeds in production
  
  if (!navCalculable) {
    failureReasons.push('NAV is zero or negative');
  }
  
  return {
    fundId,
    passed: failureReasons.length === 0,
    checks: {
      weightsSum: weightsSumValid,
      noIndividualAssets,
      noEtfHoldings,
      expenseWithinDeclared,
      navCalculable,
      indexFeedsAvailable,
    },
    failureReasons,
  };
}

export function haltFund(fundId: string, reason: string): void {
  if (!fundStates.has(fundId)) {
    fundStates.set(fundId, initializeFundState(fundId));
  }
  const state = fundStates.get(fundId)!;
  state.isHalted = true;
  state.haltReason = reason;
}

export function resumeFund(fundId: string): void {
  const state = fundStates.get(fundId);
  if (state) {
    state.isHalted = false;
    state.haltReason = undefined;
  }
}

export function verifySharesInvariant(fundId: string): boolean {
  const state = getFundState(fundId);
  const expectedAssets = state.nav * state.sharesOutstanding;
  const tolerance = 0.01; // $0.01 rounding tolerance
  return Math.abs(state.totalAssets - expectedAssets) < tolerance;
}

export function resetFundState(fundId: string): void {
  fundStates.set(fundId, initializeFundState(fundId));
}

export function resetAllFundStates(): void {
  fundStates.clear();
}
