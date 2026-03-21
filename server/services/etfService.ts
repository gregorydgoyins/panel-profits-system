/**
 * PANEL PROFITS — ETF SERVICE
 * 
 * Pure infrastructure: ETFs are deterministic wrappers over indexes.
 * 
 * RULES (NON-NEGOTIABLE):
 * - ETFs may only hold indexes (never individual assets)
 * - ETFs are read-only consumers (no pricing/governance impact)
 * - ETFs are deterministic (same inputs = same outputs)
 * - ETFs are not assets (accounting containers with NAV)
 */

export type ETFType = 'BOND_ONLY' | 'EQUITY_ONLY' | 'BLENDED' | 'THEMATIC';
export type IndexType = 'mainstream' | 'independent';
export type RebalanceCadence = 'monthly' | 'quarterly';

export interface ETFAllocations {
  bondIndex: number;
  equityIndex: number;
}

export interface ETFDefinition {
  id: string;
  name: string;
  type: ETFType;
  indexType: IndexType;
  allocations: ETFAllocations;
  expenseRatio: number;
  description: string;
}

export interface ETFHolding {
  type: 'index' | 'bond' | 'equity' | 'comic';
  indexId?: string;
  assetId?: string;
  weight: number;
}

export interface ETFState {
  etfId: string;
  nav: number;
  currentAllocations: ETFAllocations;
  targetAllocations: ETFAllocations;
  lastRebalance: Date;
  sharesOutstanding: number;
  trackingError: number;
}

export interface RebalanceResult {
  executed: boolean;
  reason?: string;
  previousAllocations: ETFAllocations;
  newAllocations: ETFAllocations;
  indexValuesAfter: { bondIndex: number; equityIndex: number };
  transactionDrag: number;
}

export interface IndexValues {
  bondIndex: number;
  equityIndex: number;
}

export interface HoldingsValidation {
  valid: boolean;
  reason?: string;
}

export const EXPENSE_RATIOS = {
  BOND_ONLY: 0.0025,    // 0.25%
  EQUITY_ONLY: 0.0035,  // 0.35%
  BLENDED: 0.0030,      // 0.30%
  THEMATIC: 0.0040,     // 0.40%
} as const;

export const TRACKING_ERROR_LIMITS = {
  BOND_ONLY: 0.0050,    // ≤0.50%
  EQUITY_ONLY: 0.0100,  // ≤1.00%
  BLENDED: 0.0075,      // ≤0.75%
} as const;

export const DRIFT_THRESHOLDS = {
  BOND_ONLY: 0.05,      // 5%
  EQUITY_ONLY: 0.07,    // 7%
  BLENDED: 0.05,        // 5%
} as const;

export const REBALANCE_CADENCE: Record<ETFType, RebalanceCadence> = {
  BOND_ONLY: 'quarterly',
  EQUITY_ONLY: 'quarterly',
  BLENDED: 'monthly',
  THEMATIC: 'quarterly',
} as const;

export const ETF_CATALOG: Record<string, ETFDefinition> = {
  'ABND': {
    id: 'ABND',
    name: 'Anchor Bond ETF',
    type: 'BOND_ONLY',
    indexType: 'mainstream',
    allocations: { bondIndex: 1.0, equityIndex: 0.0 },
    expenseRatio: EXPENSE_RATIOS.BOND_ONLY,
    description: 'Tracks ABI-100 for capital preservation + income',
  },
  'MEQT': {
    id: 'MEQT',
    name: 'Mainstream Equity ETF',
    type: 'EQUITY_ONLY',
    indexType: 'mainstream',
    allocations: { bondIndex: 0.0, equityIndex: 1.0 },
    expenseRatio: EXPENSE_RATIOS.EQUITY_ONLY,
    description: 'Tracks mainstream equity index (Marvel/DC)',
  },
  'IEQT': {
    id: 'IEQT',
    name: 'Independent Equity ETF',
    type: 'EQUITY_ONLY',
    indexType: 'independent',
    allocations: { bondIndex: 0.0, equityIndex: 1.0 },
    expenseRatio: EXPENSE_RATIOS.EQUITY_ONLY,
    description: 'Tracks independent equity index',
  },
  'BLND-60': {
    id: 'BLND-60',
    name: 'Balanced 60/40 ETF',
    type: 'BLENDED',
    indexType: 'mainstream',
    allocations: { bondIndex: 0.40, equityIndex: 0.60 },
    expenseRatio: EXPENSE_RATIOS.BLENDED,
    description: '60% equity / 40% bonds',
  },
  'CONS-40': {
    id: 'CONS-40',
    name: 'Conservative 40/60 ETF',
    type: 'BLENDED',
    indexType: 'mainstream',
    allocations: { bondIndex: 0.60, equityIndex: 0.40 },
    expenseRatio: EXPENSE_RATIOS.BLENDED,
    description: '40% equity / 60% bonds',
  },
  'AGGR-80': {
    id: 'AGGR-80',
    name: 'Aggressive 80/20 ETF',
    type: 'BLENDED',
    indexType: 'mainstream',
    allocations: { bondIndex: 0.20, equityIndex: 0.80 },
    expenseRatio: EXPENSE_RATIOS.BLENDED,
    description: '80% equity / 20% bonds',
  },
};

export function validateHoldings(holdings: ETFHolding[]): HoldingsValidation {
  for (const holding of holdings) {
    if (holding.type !== 'index') {
      return {
        valid: false,
        reason: `ETFs may only hold indexes, not ${holding.type}. Direct asset holdings are prohibited.`,
      };
    }
  }
  
  const totalWeight = holdings.reduce((sum, h) => sum + h.weight, 0);
  if (Math.abs(totalWeight - 1.0) > 0.0001) {
    return {
      valid: false,
      reason: `Holdings must sum to 100%, got ${(totalWeight * 100).toFixed(2)}%`,
    };
  }
  
  return { valid: true };
}

export function calculateNAV(
  indexValues: IndexValues,
  allocations: ETFAllocations,
  sharesOutstanding: number
): number {
  const totalValue = 
    (indexValues.bondIndex * allocations.bondIndex) +
    (indexValues.equityIndex * allocations.equityIndex);
  
  return totalValue;
}

export function calculateExpenseDrag(
  nav: number,
  annualExpenseRatio: number,
  days: number
): number {
  const dailyRate = annualExpenseRatio / 365;
  return nav * dailyRate * days;
}

export function checkDriftThreshold(
  currentAllocation: ETFAllocations,
  targetAllocation: ETFAllocations,
  threshold: number
): boolean {
  const equityDrift = Math.abs(currentAllocation.equityIndex - targetAllocation.equityIndex);
  const bondDrift = Math.abs(currentAllocation.bondIndex - targetAllocation.bondIndex);
  
  const maxDrift = Math.max(equityDrift, bondDrift);
  
  return maxDrift > threshold;
}

export function isRebalanceAllowed(
  etfId: string,
  lastRebalance: Date,
  now: Date
): boolean {
  const etf = ETF_CATALOG[etfId];
  if (!etf) return false;
  
  const cadence = REBALANCE_CADENCE[etf.type];
  const daysSinceRebalance = Math.floor(
    (now.getTime() - lastRebalance.getTime()) / (1000 * 60 * 60 * 24)
  );
  
  if (cadence === 'monthly') {
    return daysSinceRebalance >= 28; // ~1 month
  } else {
    return daysSinceRebalance >= 84; // ~3 months
  }
}

export function executeRebalance(
  state: ETFState,
  indexValues: IndexValues
): RebalanceResult {
  const etf = ETF_CATALOG[state.etfId];
  if (!etf) {
    return {
      executed: false,
      reason: 'ETF not found',
      previousAllocations: state.currentAllocations,
      newAllocations: state.currentAllocations,
      indexValuesAfter: indexValues,
      transactionDrag: 0,
    };
  }
  
  const threshold = DRIFT_THRESHOLDS[etf.type];
  const needsRebalance = checkDriftThreshold(
    state.currentAllocations,
    state.targetAllocations,
    threshold
  );
  
  if (!needsRebalance) {
    return {
      executed: false,
      reason: 'Drift below threshold',
      previousAllocations: state.currentAllocations,
      newAllocations: state.currentAllocations,
      indexValuesAfter: indexValues,
      transactionDrag: 0,
    };
  }
  
  const transactionDrag = state.nav * 0.001; // 0.1% fixed transaction cost
  
  return {
    executed: true,
    previousAllocations: state.currentAllocations,
    newAllocations: state.targetAllocations,
    indexValuesAfter: indexValues, // Index values unchanged - ETF is consumer only
    transactionDrag,
  };
}

export function calculateTrackingError(
  etfReturns: number[],
  indexReturns: number[]
): number {
  if (etfReturns.length !== indexReturns.length || etfReturns.length === 0) {
    return 0;
  }
  
  const differences = etfReturns.map((r, i) => r - indexReturns[i]);
  const mean = differences.reduce((a, b) => a + b, 0) / differences.length;
  
  const variance = differences.reduce((sum, d) => sum + Math.pow(d - mean, 2), 0) / differences.length;
  
  return Math.sqrt(variance);
}

export function getETFType(etfId: string): ETFType | null {
  const etf = ETF_CATALOG[etfId];
  return etf ? etf.type : null;
}

export function getExpenseRatio(etfId: string): number {
  const etf = ETF_CATALOG[etfId];
  return etf ? etf.expenseRatio : 0;
}

export function getDriftThreshold(etfId: string): number {
  const etf = ETF_CATALOG[etfId];
  if (!etf) return 0;
  return DRIFT_THRESHOLDS[etf.type];
}

export function getTrackingErrorLimit(etfId: string): number {
  const etf = ETF_CATALOG[etfId];
  if (!etf) return 0;
  return TRACKING_ERROR_LIMITS[etf.type] ?? 0.01;
}

export function isTrackingErrorBreached(
  etfId: string,
  currentTrackingError: number
): boolean {
  const limit = getTrackingErrorLimit(etfId);
  return currentTrackingError > limit;
}
