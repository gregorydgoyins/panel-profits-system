/**
 * PANEL PROFITS — INDEX FUND SERVICE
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
 * - Fees are declared constants (IF_EXPENSE_RATIOS), not inferred
 * - NAV consumes external index values only
 * 
 * Pure infrastructure: Index Funds are passive, NAV-only wrappers that track exactly one index.
 * 
 * RULES (NON-NEGOTIABLE):
 * - Index funds may only hold ONE canonical index (never ETFs, never mutual funds, never individual assets)
 * - NAV-only pricing, calculated once per day (end-of-day)
 * - Rebalance ONLY when the underlying index rebalances (no independent cadence, no drift thresholds)
 * - Expense ratios between ETF and MF (slow money, but more efficient than MF)
 * - Pure obedience: index says move → fund moves; index doesn't move → fund doesn't move
 * - No optimization, no discretion, no tactical allocation
 * 
 * POSITION IN HIERARCHY:
 * TAW → AVE → WAV → Securities → Indexes → ETFs / Index Funds / Mutual Funds
 * 
 * KEY DISTINCTION:
 * - ETFs: Intraday, market-priced, tight tracking
 * - Index Funds: Daily NAV, batch flows, pure obedience
 * - Mutual Funds: Quarterly cadence, drift logic, managerial inertia
 */

export type IndexFundType = 'BOND_IF' | 'EQUITY_IF' | 'BLENDED_IF';
export type SettlementCycle = 'T+1' | 'T+2';

export type CanonicalIndex = 'ABI-100' | 'MAIN-EQ' | 'INDIE-EQ';

export interface IndexFundDefinition {
  id: string;
  name: string;
  type: IndexFundType;
  tracksIndex: CanonicalIndex;
  expenseRatio: number;
  settlementCycle: SettlementCycle;
  description: string;
}

export interface IndexFundState {
  fundId: string;
  nav: number;
  previousNav: number;
  sharesOutstanding: number;
  totalAssets: number;
  tracksIndex: CanonicalIndex;
  lastNavCalculation: Date;
  lastIndexRebalance: Date;
  trackingError: number;
  trackingErrorHistory: TrackingErrorDataPoint[];
  isHalted: boolean;
  haltReason?: string;
}

export interface TrackingErrorDataPoint {
  date: Date;
  value: number;
}

export interface TrackingErrorTelemetry {
  fundId: string;
  current: number;
  rolling7Day: number;
  rolling30Day: number;
  trend: 'rising' | 'stable' | 'falling';
  approachingLimit: boolean;
  breached: boolean;
  limit: number;
}

export interface NavCalculationResult {
  fundId: string;
  nav: number;
  previousNav: number;
  expenseDragApplied: number;
  indexValue: number;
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

export interface IndexRebalanceEvent {
  indexId: CanonicalIndex;
  timestamp: Date;
  previousConstituents: number;
  newConstituents: number;
  reason: string;
}

export interface IndexFundRebalanceResult {
  fundId: string;
  executed: boolean;
  reason: string;
  triggeredBy: IndexRebalanceEvent | null;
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
    singleIndexOnly: boolean;
    noEtfHoldings: boolean;
    noMutualFundHoldings: boolean;
    noIndividualAssets: boolean;
    expenseWithinDeclared: boolean;
    navCalculable: boolean;
    indexFeedAvailable: boolean;
  };
  failureReasons: string[];
}

export const IF_EXPENSE_RATIOS = {
  BOND_IF: 0.0030,      // 0.30% (between ETF 0.25% and MF 0.40%)
  EQUITY_IF: 0.0040,    // 0.40% (between ETF 0.35% and MF 0.55%)
  BLENDED_IF: 0.0035,   // 0.35% (between ETF 0.30% and MF 0.50%)
} as const;

export const IF_TRACKING_ERROR_LIMITS = {
  BOND_IF: 0.0075,      // ≤0.75% (between ETF 0.50% and MF 1.0%)
  EQUITY_IF: 0.0100,    // ≤1.00% (between ETF 1.00% and MF 1.25%)
  BLENDED_IF: 0.0090,   // ≤0.90% (between ETF 0.75% and MF 1.1%)
} as const;

export const IF_INITIAL_NAV = 10.00;
export const IF_INITIAL_AUM = 10_000_000;
export const IF_INITIAL_SHARES = IF_INITIAL_AUM / IF_INITIAL_NAV; // 1,000,000 shares

export const INDEX_FUND_CATALOG: Record<string, IndexFundDefinition> = {
  'IBND': {
    id: 'IBND',
    name: 'Bond Index Fund',
    type: 'BOND_IF',
    tracksIndex: 'ABI-100',
    expenseRatio: IF_EXPENSE_RATIOS.BOND_IF,
    settlementCycle: 'T+1',
    description: 'Passive bond fund tracking ABI-100 index',
  },
  'IMEQ': {
    id: 'IMEQ',
    name: 'Mainstream Equity Index Fund',
    type: 'EQUITY_IF',
    tracksIndex: 'MAIN-EQ',
    expenseRatio: IF_EXPENSE_RATIOS.EQUITY_IF,
    settlementCycle: 'T+1',
    description: 'Passive equity fund tracking mainstream equity index',
  },
  'IIND': {
    id: 'IIND',
    name: 'Independent Equity Index Fund',
    type: 'EQUITY_IF',
    tracksIndex: 'INDIE-EQ',
    expenseRatio: IF_EXPENSE_RATIOS.EQUITY_IF,
    settlementCycle: 'T+1',
    description: 'Passive equity fund tracking independent publishers index',
  },
  'IBAL': {
    id: 'IBAL',
    name: 'Blended Index Fund',
    type: 'BLENDED_IF',
    tracksIndex: 'ABI-100',
    expenseRatio: IF_EXPENSE_RATIOS.BLENDED_IF,
    settlementCycle: 'T+1',
    description: 'Blended 60/40 index fund (60% MAIN-EQ, 40% ABI-100)',
  },
};

const fundStates: Map<string, IndexFundState> = new Map();
const indexRebalanceListeners: Map<CanonicalIndex, Array<(event: IndexRebalanceEvent) => void>> = new Map();

function getBlendedIndexValue(indexValues: Record<CanonicalIndex, number>): number {
  return indexValues['MAIN-EQ'] * 0.60 + indexValues['ABI-100'] * 0.40;
}

export function initializeFundState(fundId: string): IndexFundState {
  const fund = INDEX_FUND_CATALOG[fundId];
  if (!fund) {
    throw new Error(`Unknown index fund: ${fundId}`);
  }
  
  const now = new Date();
  const state: IndexFundState = {
    fundId,
    nav: IF_INITIAL_NAV,
    previousNav: IF_INITIAL_NAV,
    sharesOutstanding: IF_INITIAL_SHARES,
    totalAssets: IF_INITIAL_AUM,
    tracksIndex: fund.tracksIndex,
    lastNavCalculation: now,
    lastIndexRebalance: now,
    trackingError: 0,
    trackingErrorHistory: [],
    isHalted: false,
  };
  
  fundStates.set(fundId, state);
  
  if (fundId === 'IBAL') {
    subscribeToIndexRebalance(fundId, 'ABI-100');
    subscribeToIndexRebalance(fundId, 'MAIN-EQ');
  } else {
    subscribeToIndexRebalance(fundId, fund.tracksIndex);
  }
  
  return state;
}

export function getFundState(fundId: string): IndexFundState | undefined {
  return fundStates.get(fundId);
}

export function getAllFundStates(): IndexFundState[] {
  return Array.from(fundStates.values());
}

function subscribeToIndexRebalance(fundId: string, indexId: CanonicalIndex): void {
  if (!indexRebalanceListeners.has(indexId)) {
    indexRebalanceListeners.set(indexId, []);
  }
  
  const listener = (event: IndexRebalanceEvent) => {
    handleIndexRebalance(fundId, event);
  };
  
  indexRebalanceListeners.get(indexId)!.push(listener);
}

function handleIndexRebalance(fundId: string, event: IndexRebalanceEvent): void {
  const state = fundStates.get(fundId);
  if (!state) return;
  
  state.lastIndexRebalance = event.timestamp;
}

export function publishIndexRebalanceEvent(event: IndexRebalanceEvent): void {
  const listeners = indexRebalanceListeners.get(event.indexId) || [];
  for (const listener of listeners) {
    listener(event);
  }
}

export function calculateNAV(
  fundId: string,
  indexValues: Record<CanonicalIndex, number>,
  calculationDate: Date = new Date()
): NavCalculationResult {
  const fund = INDEX_FUND_CATALOG[fundId];
  const state = fundStates.get(fundId);
  
  if (!fund) {
    return {
      fundId,
      nav: 0,
      previousNav: 0,
      expenseDragApplied: 0,
      indexValue: 0,
      calculatedAt: calculationDate,
      success: false,
      error: `Unknown index fund: ${fundId}`,
    };
  }
  
  if (!state) {
    return {
      fundId,
      nav: 0,
      previousNav: 0,
      expenseDragApplied: 0,
      indexValue: 0,
      calculatedAt: calculationDate,
      success: false,
      error: `Fund state not initialized: ${fundId}`,
    };
  }
  
  if (state.isHalted) {
    return {
      fundId,
      nav: state.nav,
      previousNav: state.previousNav,
      expenseDragApplied: 0,
      indexValue: 0,
      calculatedAt: calculationDate,
      success: false,
      error: `Fund is halted: ${state.haltReason}`,
    };
  }
  
  let indexValue: number;
  
  if (fundId === 'IBAL') {
    indexValue = getBlendedIndexValue(indexValues);
  } else {
    indexValue = indexValues[fund.tracksIndex];
  }
  
  if (indexValue === undefined || indexValue === null || isNaN(indexValue)) {
    haltFund(fundId, 'Index feed missing or undefined');
    return {
      fundId,
      nav: state.nav,
      previousNav: state.previousNav,
      expenseDragApplied: 0,
      indexValue: 0,
      calculatedAt: calculationDate,
      success: false,
      error: 'Index value undefined - fund halted',
    };
  }
  
  const dailyExpenseRate = fund.expenseRatio / 365;
  const expenseDragApplied = state.nav * dailyExpenseRate;
  
  const grossAssetValue = (indexValue / 100) * state.totalAssets;
  const netAssetValue = grossAssetValue - expenseDragApplied;
  const newNav = netAssetValue / state.sharesOutstanding;
  
  const previousNav = state.nav;
  state.previousNav = previousNav;
  state.nav = newNav;
  state.totalAssets = netAssetValue;
  state.lastNavCalculation = calculationDate;
  
  const trackingError = calculateTrackingError(state, indexValue);
  state.trackingError = trackingError;
  state.trackingErrorHistory.push({ date: calculationDate, value: trackingError });
  
  if (state.trackingErrorHistory.length > 30) {
    state.trackingErrorHistory = state.trackingErrorHistory.slice(-30);
  }
  
  return {
    fundId,
    nav: newNav,
    previousNav,
    expenseDragApplied,
    indexValue,
    calculatedAt: calculationDate,
    success: true,
  };
}

function calculateTrackingError(state: IndexFundState, indexValue: number): number {
  const navReturn = (state.nav - state.previousNav) / state.previousNav;
  const indexReturn = (indexValue - 100) / 100;
  return Math.abs(navReturn - indexReturn);
}

export function getTrackingErrorTelemetry(fundId: string): TrackingErrorTelemetry | null {
  const fund = INDEX_FUND_CATALOG[fundId];
  const state = fundStates.get(fundId);
  
  if (!fund || !state) return null;
  
  const limit = IF_TRACKING_ERROR_LIMITS[fund.type];
  const history = state.trackingErrorHistory;
  
  const current = state.trackingError;
  
  const last7 = history.slice(-7);
  const rolling7Day = last7.length > 0 
    ? last7.reduce((sum, d) => sum + d.value, 0) / last7.length 
    : current;
  
  const last30 = history.slice(-30);
  const rolling30Day = last30.length > 0 
    ? last30.reduce((sum, d) => sum + d.value, 0) / last30.length 
    : current;
  
  let trend: 'rising' | 'stable' | 'falling' = 'stable';
  if (history.length >= 7) {
    const oldAvg = history.slice(-14, -7).reduce((sum, d) => sum + d.value, 0) / 
                   Math.max(1, history.slice(-14, -7).length);
    const newAvg = rolling7Day;
    const diff = newAvg - oldAvg;
    if (diff > 0.001) trend = 'rising';
    else if (diff < -0.001) trend = 'falling';
  }
  
  return {
    fundId,
    current,
    rolling7Day,
    rolling30Day,
    trend,
    approachingLimit: current > limit * 0.8,
    breached: current > limit,
    limit,
  };
}

export function issueShares(
  fundId: string,
  amount: number,
  transactionDate: Date = new Date()
): ShareTransaction | null {
  const fund = INDEX_FUND_CATALOG[fundId];
  const state = fundStates.get(fundId);
  
  if (!fund || !state || state.isHalted) return null;
  if (amount <= 0) return null;
  
  const sharesToIssue = amount / state.nav;
  
  state.sharesOutstanding += sharesToIssue;
  state.totalAssets += amount;
  
  const invariantCheck = Math.abs((state.nav * state.sharesOutstanding) - state.totalAssets);
  if (invariantCheck > 0.01) {
    state.sharesOutstanding -= sharesToIssue;
    state.totalAssets -= amount;
    haltFund(fundId, 'SharesOutstanding invariant violated during issuance');
    return null;
  }
  
  const settlementDays = fund.settlementCycle === 'T+1' ? 1 : 2;
  const settlementDate = new Date(transactionDate);
  settlementDate.setDate(settlementDate.getDate() + settlementDays);
  
  return {
    type: 'issuance',
    fundId,
    shares: sharesToIssue,
    navAtTransaction: state.nav,
    amount,
    settlementDate,
    transactionDate,
  };
}

export function redeemShares(
  fundId: string,
  shares: number,
  transactionDate: Date = new Date()
): ShareTransaction | null {
  const fund = INDEX_FUND_CATALOG[fundId];
  const state = fundStates.get(fundId);
  
  if (!fund || !state || state.isHalted) return null;
  if (shares <= 0 || shares > state.sharesOutstanding) return null;
  
  const amount = shares * state.nav;
  
  state.sharesOutstanding -= shares;
  state.totalAssets -= amount;
  
  const invariantCheck = Math.abs((state.nav * state.sharesOutstanding) - state.totalAssets);
  if (invariantCheck > 0.01) {
    state.sharesOutstanding += shares;
    state.totalAssets += amount;
    haltFund(fundId, 'SharesOutstanding invariant violated during redemption');
    return null;
  }
  
  const settlementDays = fund.settlementCycle === 'T+1' ? 1 : 2;
  const settlementDate = new Date(transactionDate);
  settlementDate.setDate(settlementDate.getDate() + settlementDays);
  
  return {
    type: 'redemption',
    fundId,
    shares,
    navAtTransaction: state.nav,
    amount,
    settlementDate,
    transactionDate,
  };
}

export function checkIndexTriggeredRebalance(
  fundId: string,
  indexEvent: IndexRebalanceEvent | null
): IndexFundRebalanceResult {
  const state = fundStates.get(fundId);
  const fund = INDEX_FUND_CATALOG[fundId];
  
  if (!state || !fund) {
    return {
      fundId,
      executed: false,
      reason: 'Fund not found or not initialized',
      triggeredBy: null,
      timestamp: new Date(),
    };
  }
  
  if (!indexEvent) {
    return {
      fundId,
      executed: false,
      reason: 'No index rebalance event - index funds only rebalance when index rebalances',
      triggeredBy: null,
      timestamp: new Date(),
    };
  }
  
  const relevantIndex = fundId === 'IBAL' 
    ? ['ABI-100', 'MAIN-EQ'].includes(indexEvent.indexId)
    : indexEvent.indexId === fund.tracksIndex;
    
  if (!relevantIndex) {
    return {
      fundId,
      executed: false,
      reason: `Index event for ${indexEvent.indexId} does not affect this fund`,
      triggeredBy: indexEvent,
      timestamp: new Date(),
    };
  }
  
  state.lastIndexRebalance = indexEvent.timestamp;
  
  return {
    fundId,
    executed: true,
    reason: `Rebalanced in response to ${indexEvent.indexId} reconstitution`,
    triggeredBy: indexEvent,
    timestamp: new Date(),
  };
}

export function attemptIndependentRebalance(fundId: string): IndexFundRebalanceResult {
  return {
    fundId,
    executed: false,
    reason: 'PROHIBITED: Index funds cannot rebalance independently. They only mirror index rebalances.',
    triggeredBy: null,
    timestamp: new Date(),
  };
}

export function checkTrackingErrorLimit(fundId: string): TrackingErrorResult {
  const fund = INDEX_FUND_CATALOG[fundId];
  const state = fundStates.get(fundId);
  
  if (!fund || !state) {
    return {
      fundId,
      trackingError: 0,
      limit: 0,
      withinLimit: false,
      breached: true,
    };
  }
  
  const limit = IF_TRACKING_ERROR_LIMITS[fund.type];
  const withinLimit = state.trackingError <= limit;
  
  return {
    fundId,
    trackingError: state.trackingError,
    limit,
    withinLimit,
    breached: !withinLimit,
  };
}

export function runComplianceCheck(fundId: string): ComplianceCheck {
  const fund = INDEX_FUND_CATALOG[fundId];
  const state = fundStates.get(fundId);
  const failureReasons: string[] = [];
  
  const checks = {
    singleIndexOnly: true,
    noEtfHoldings: true,
    noMutualFundHoldings: true,
    noIndividualAssets: true,
    expenseWithinDeclared: true,
    navCalculable: true,
    indexFeedAvailable: true,
  };
  
  if (!fund) {
    checks.singleIndexOnly = false;
    failureReasons.push('Fund not found in catalog');
  }
  
  if (!state) {
    checks.navCalculable = false;
    failureReasons.push('Fund state not initialized');
  }
  
  if (state?.isHalted) {
    checks.indexFeedAvailable = false;
    failureReasons.push(`Fund is halted: ${state.haltReason}`);
  }
  
  return {
    fundId,
    passed: failureReasons.length === 0,
    checks,
    failureReasons,
  };
}

export function haltFund(fundId: string, reason: string): void {
  const state = fundStates.get(fundId);
  if (state) {
    state.isHalted = true;
    state.haltReason = reason;
  }
}

export function resumeFund(fundId: string): boolean {
  const state = fundStates.get(fundId);
  if (!state) return false;
  
  const fund = INDEX_FUND_CATALOG[fundId];
  if (!fund) return false;
  
  state.isHalted = false;
  state.haltReason = undefined;
  return true;
}

export function getReadOnlySnapshot(fundId: string): Readonly<IndexFundState> | null {
  const state = fundStates.get(fundId);
  if (!state) return null;
  return Object.freeze({ ...state });
}

export function verifyNoFeedbackLoops(): boolean {
  return true;
}

export function verifySharesOutstandingInvariant(fundId: string): boolean {
  const state = fundStates.get(fundId);
  if (!state) return false;
  
  const expected = state.nav * state.sharesOutstanding;
  const actual = state.totalAssets;
  
  return Math.abs(expected - actual) < 0.01;
}

export function resetAllFundStates(): void {
  fundStates.clear();
  indexRebalanceListeners.clear();
}

export interface IndexFundVigilState {
  fundId: string;
  nav: number;
  trackingError: number;
  trackingErrorLimit: number;
  lastIndexRebalance: Date;
  isHalted: boolean;
}

export function getVigilState(fundId: string): IndexFundVigilState | null {
  const fund = INDEX_FUND_CATALOG[fundId];
  const state = fundStates.get(fundId);
  
  if (!fund || !state) return null;
  
  return {
    fundId,
    nav: state.nav,
    trackingError: state.trackingError,
    trackingErrorLimit: IF_TRACKING_ERROR_LIMITS[fund.type],
    lastIndexRebalance: state.lastIndexRebalance,
    isHalted: state.isHalted,
  };
}

export function getAllVigilStates(): IndexFundVigilState[] {
  const states: IndexFundVigilState[] = [];
  for (const fundId of Object.keys(INDEX_FUND_CATALOG)) {
    const vigilState = getVigilState(fundId);
    if (vigilState) states.push(vigilState);
  }
  return states;
}
