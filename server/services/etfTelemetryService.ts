/**
 * PANEL PROFITS — ETF TELEMETRY SERVICE
 * 
 * Read-only APIs for ETF monitoring.
 * No mutations. No write paths. Pure observation.
 * 
 * PROVIDES:
 * - NAV snapshots
 * - Tracking error metrics
 * - Expense drag transparency
 * - Rebalance status
 */

import {
  ETF_CATALOG,
  type ETFDefinition,
  type ETFState,
  type ETFAllocations,
  calculateNAV,
  calculateExpenseDrag,
  calculateTrackingError,
  getExpenseRatio,
  getTrackingErrorLimit,
  isTrackingErrorBreached,
  REBALANCE_CADENCE,
} from './etfService';

export interface NAVSnapshot {
  etfId: string;
  nav: number;
  navPerShare: number;
  timestamp: Date;
  readOnly: true;
}

export interface TrackingErrorReport {
  etfId: string;
  trackingError: number;
  limit: number;
  breached: boolean;
  periodDays: number;
  readOnly: true;
}

export interface ExpenseDragReport {
  etfId: string;
  grossReturn: number;
  expenseRatio: number;
  expenseDrag: number;
  netReturn: number;
  periodDays: number;
  readOnly: true;
}

export interface RebalanceStatus {
  etfId: string;
  lastRebalance: Date;
  nextRebalanceWindow: Date;
  cadence: string;
  currentAllocations: ETFAllocations;
  targetAllocations: ETFAllocations;
  driftPercent: number;
  needsRebalance: boolean;
  readOnly: true;
}

export interface ETFDashboard {
  etfId: string;
  name: string;
  type: string;
  nav: NAVSnapshot;
  trackingError: TrackingErrorReport;
  expenseDrag: ExpenseDragReport;
  rebalanceStatus: RebalanceStatus;
  readOnly: true;
}

export function getNAVSnapshot(
  etfId: string,
  indexValues: { bondIndex: number; equityIndex: number },
  sharesOutstanding: number
): NAVSnapshot {
  const etf = ETF_CATALOG[etfId];
  if (!etf) {
    return {
      etfId,
      nav: 0,
      navPerShare: 0,
      timestamp: new Date(),
      readOnly: true,
    };
  }
  
  const nav = calculateNAV(indexValues, etf.allocations, sharesOutstanding);
  
  return {
    etfId,
    nav,
    navPerShare: sharesOutstanding > 0 ? nav / sharesOutstanding : 0,
    timestamp: new Date(),
    readOnly: true,
  };
}

export function getTrackingErrorReport(
  etfId: string,
  etfReturns: number[],
  indexReturns: number[]
): TrackingErrorReport {
  const trackingError = calculateTrackingError(etfReturns, indexReturns);
  const limit = getTrackingErrorLimit(etfId);
  const breached = isTrackingErrorBreached(etfId, trackingError);
  
  return {
    etfId,
    trackingError,
    limit,
    breached,
    periodDays: etfReturns.length,
    readOnly: true,
  };
}

export function getExpenseDragReport(
  etfId: string,
  nav: number,
  grossReturn: number,
  periodDays: number
): ExpenseDragReport {
  const expenseRatio = getExpenseRatio(etfId);
  const expenseDrag = calculateExpenseDrag(nav, expenseRatio, periodDays);
  const netReturn = grossReturn - (expenseDrag / nav);
  
  return {
    etfId,
    grossReturn,
    expenseRatio,
    expenseDrag,
    netReturn,
    periodDays,
    readOnly: true,
  };
}

export function getRebalanceStatus(
  etfId: string,
  state: ETFState
): RebalanceStatus {
  const etf = ETF_CATALOG[etfId];
  if (!etf) {
    return {
      etfId,
      lastRebalance: new Date(),
      nextRebalanceWindow: new Date(),
      cadence: 'unknown',
      currentAllocations: { bondIndex: 0, equityIndex: 0 },
      targetAllocations: { bondIndex: 0, equityIndex: 0 },
      driftPercent: 0,
      needsRebalance: false,
      readOnly: true,
    };
  }
  
  const cadence = REBALANCE_CADENCE[etf.type];
  const daysToAdd = cadence === 'monthly' ? 28 : 84;
  const nextRebalanceWindow = new Date(state.lastRebalance);
  nextRebalanceWindow.setDate(nextRebalanceWindow.getDate() + daysToAdd);
  
  const equityDrift = Math.abs(state.currentAllocations.equityIndex - state.targetAllocations.equityIndex);
  const bondDrift = Math.abs(state.currentAllocations.bondIndex - state.targetAllocations.bondIndex);
  const maxDrift = Math.max(equityDrift, bondDrift);
  
  return {
    etfId,
    lastRebalance: state.lastRebalance,
    nextRebalanceWindow,
    cadence,
    currentAllocations: state.currentAllocations,
    targetAllocations: state.targetAllocations,
    driftPercent: maxDrift * 100,
    needsRebalance: maxDrift > 0.05,
    readOnly: true,
  };
}

export function getETFDashboard(
  etfId: string,
  state: ETFState,
  indexValues: { bondIndex: number; equityIndex: number },
  etfReturns: number[],
  indexReturns: number[],
  periodDays: number
): ETFDashboard {
  const etf = ETF_CATALOG[etfId];
  const nav = getNAVSnapshot(etfId, indexValues, state.sharesOutstanding);
  const trackingError = getTrackingErrorReport(etfId, etfReturns, indexReturns);
  const expenseDrag = getExpenseDragReport(etfId, nav.nav, 0.05, periodDays); // Assume 5% gross return for display
  const rebalanceStatus = getRebalanceStatus(etfId, state);
  
  return {
    etfId,
    name: etf?.name ?? 'Unknown ETF',
    type: etf?.type ?? 'UNKNOWN',
    nav,
    trackingError,
    expenseDrag,
    rebalanceStatus,
    readOnly: true,
  };
}

export function getAllETFIds(): string[] {
  return Object.keys(ETF_CATALOG);
}

export function getETFDefinition(etfId: string): ETFDefinition | null {
  return ETF_CATALOG[etfId] ?? null;
}

export function listAllETFs(): Array<{ id: string; name: string; type: string; expenseRatio: number }> {
  return Object.values(ETF_CATALOG).map(etf => ({
    id: etf.id,
    name: etf.name,
    type: etf.type,
    expenseRatio: etf.expenseRatio,
  }));
}
