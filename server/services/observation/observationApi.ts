/**
 * PANEL PROFITS — OBSERVATION API
 * 
 * Read-only telemetry consumers from ETF/Bond/Index services.
 * Single source of truth for all observation modules.
 * 
 * RULES:
 * - Read-only (no mutations)
 * - Consumes existing telemetry
 * - Feeds Stenographer, Dossier, Journal, etc.
 * - Never creates new numbers (only reuses visible data)
 */

import {
  ETF_CATALOG,
  type ETFState,
  type ETFDefinition,
  REBALANCE_CADENCE,
  DRIFT_THRESHOLDS,
  TRACKING_ERROR_LIMITS,
  EXPENSE_RATIOS,
} from '../etfService';

import {
  getNAVSnapshot,
  getTrackingErrorReport,
  getExpenseDragReport,
  getRebalanceStatus,
  type NAVSnapshot,
  type TrackingErrorReport,
  type ExpenseDragReport,
  type RebalanceStatus,
} from '../etfTelemetryService';

import {
  type ABI100Index,
  type WeightedConstituent,
  type IndexStatistics,
  getIndexStatistics,
  getIndexYield,
} from '../bondIndexService';

import * as Stenographer from './stenographer';

export interface ETFObservation {
  etfId: string;
  definition: ETFDefinition;
  nav: NAVSnapshot;
  trackingError: TrackingErrorReport;
  expenseDrag: ExpenseDragReport;
  rebalanceStatus: RebalanceStatus;
  lastStenographerEntries: Stenographer.StenographerEntry[];
  observedAt: Date;
  readonly: true;
}

export interface IndexObservation {
  indexId: string;
  name: string;
  constituents: WeightedConstituent[];
  statistics: IndexStatistics;
  weightedYield: number;
  lastStenographerEntries: Stenographer.StenographerEntry[];
  observedAt: Date;
  readonly: true;
}

export interface ClockState {
  system: Stenographer.SystemSource;
  driftPercent: number;
  driftThreshold: number;
  handPosition: number; // 0.0 to 1.0, where 1.0 = threshold
  daysSinceRebalance: number;
  cadence: string;
  cadenceDays: number;
  rebalanceWindowApproaching: boolean;
  readonly: true;
}

export interface SystemSnapshot {
  etfs: Record<string, ETFObservation>;
  indexes: Record<string, IndexObservation>;
  clockStates: Record<string, ClockState>;
  stenographerSummary: {
    totalEntries: number;
    lastEntry: Date | null;
    rebalanceCount: number;
    stressTestCount: number;
    shrugCount: number;
  };
  observedAt: Date;
  readonly: true;
}

export function observeETF(
  etfId: string,
  state: ETFState,
  indexValues: { bondIndex: number; equityIndex: number },
  etfReturns: number[] = [],
  indexReturns: number[] = [],
  periodDays: number = 30
): ETFObservation | null {
  const definition = ETF_CATALOG[etfId];
  if (!definition) {
    return null;
  }
  
  const nav = getNAVSnapshot(etfId, indexValues, state.sharesOutstanding);
  const trackingError = getTrackingErrorReport(etfId, etfReturns, indexReturns);
  const expenseDrag = getExpenseDragReport(etfId, nav.nav, 0, periodDays);
  const rebalanceStatus = getRebalanceStatus(etfId, state);
  const lastEntries = Stenographer.getEntriesForSystem(etfId as Stenographer.SystemSource, 10);
  
  return {
    etfId,
    definition,
    nav,
    trackingError,
    expenseDrag,
    rebalanceStatus,
    lastStenographerEntries: lastEntries,
    observedAt: new Date(),
    readonly: true,
  };
}

export function observeIndex(index: ABI100Index): IndexObservation {
  const statistics = getIndexStatistics(index);
  const weightedYield = getIndexYield(index);
  const lastEntries = Stenographer.getEntriesForSystem('ABI-100', 10);
  
  return {
    indexId: index.indexId,
    name: index.name,
    constituents: index.constituents.map(c => ({ ...c })),
    statistics,
    weightedYield,
    lastStenographerEntries: lastEntries,
    observedAt: new Date(),
    readonly: true,
  };
}

export function getClockState(
  system: Stenographer.SystemSource,
  driftPercent: number,
  lastRebalance: Date
): ClockState {
  const etf = ETF_CATALOG[system];
  const driftThreshold = etf ? DRIFT_THRESHOLDS[etf.type] * 100 : 5;
  const cadence = etf ? REBALANCE_CADENCE[etf.type] : 'quarterly';
  const cadenceDays = cadence === 'monthly' ? 28 : 84;
  
  const daysSinceRebalance = Math.floor(
    (Date.now() - lastRebalance.getTime()) / (1000 * 60 * 60 * 24)
  );
  
  const handPosition = Math.min(1.0, driftPercent / driftThreshold);
  
  const rebalanceWindowApproaching = daysSinceRebalance >= (cadenceDays * 0.8);
  
  return {
    system,
    driftPercent,
    driftThreshold,
    handPosition,
    daysSinceRebalance,
    cadence,
    cadenceDays,
    rebalanceWindowApproaching,
    readonly: true,
  };
}

export function getSystemSnapshot(
  etfStates: Record<string, ETFState>,
  indexValues: { bondIndex: number; equityIndex: number },
  indexes: Record<string, ABI100Index>
): SystemSnapshot {
  const etfObservations: Record<string, ETFObservation> = {};
  const clockStates: Record<string, ClockState> = {};
  
  for (const [etfId, state] of Object.entries(etfStates)) {
    const observation = observeETF(etfId, state, indexValues);
    if (observation) {
      etfObservations[etfId] = observation;
      
      clockStates[etfId] = getClockState(
        etfId as Stenographer.SystemSource,
        observation.rebalanceStatus.driftPercent,
        state.lastRebalance
      );
    }
  }
  
  const indexObservations: Record<string, IndexObservation> = {};
  for (const [indexId, index] of Object.entries(indexes)) {
    indexObservations[indexId] = observeIndex(index);
  }
  
  const log = Stenographer.getLog();
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  
  return {
    etfs: etfObservations,
    indexes: indexObservations,
    clockStates,
    stenographerSummary: {
      totalEntries: log.entryCount,
      lastEntry: log.lastEntry,
      rebalanceCount: Stenographer.countEvents('REBALANCE_EXECUTED', thirtyDaysAgo),
      stressTestCount: Stenographer.countEvents('STRESS_TEST_EXECUTED', thirtyDaysAgo),
      shrugCount: Stenographer.countEvents('SYSTEM_SHRUG', thirtyDaysAgo),
    },
    observedAt: new Date(),
    readonly: true,
  };
}

export function getETFCatalog(): Record<string, ETFDefinition> {
  return { ...ETF_CATALOG };
}

export function getETFIds(): string[] {
  return Object.keys(ETF_CATALOG);
}

export function getDriftProgress(etfId: string, currentDrift: number): {
  driftPercent: number;
  thresholdPercent: number;
  progress: number;
  distanceToThreshold: number;
} {
  const etf = ETF_CATALOG[etfId];
  const thresholdPercent = etf ? DRIFT_THRESHOLDS[etf.type] * 100 : 5;
  
  return {
    driftPercent: currentDrift,
    thresholdPercent,
    progress: Math.min(1.0, currentDrift / thresholdPercent),
    distanceToThreshold: Math.max(0, thresholdPercent - currentDrift),
  };
}

export function getRebalanceProgress(etfId: string, lastRebalance: Date): {
  daysSince: number;
  cadence: string;
  cadenceDays: number;
  progress: number;
  daysRemaining: number;
} {
  const etf = ETF_CATALOG[etfId];
  const cadence = etf ? REBALANCE_CADENCE[etf.type] : 'quarterly';
  const cadenceDays = cadence === 'monthly' ? 28 : 84;
  
  const daysSince = Math.floor(
    (Date.now() - lastRebalance.getTime()) / (1000 * 60 * 60 * 24)
  );
  
  return {
    daysSince,
    cadence,
    cadenceDays,
    progress: Math.min(1.0, daysSince / cadenceDays),
    daysRemaining: Math.max(0, cadenceDays - daysSince),
  };
}

export function checkForShrug(
  system: Stenographer.SystemSource,
  shrugThresholdDays: number = 7
): { shouldShrug: boolean; daysSinceActivity: number } {
  const lastEvent = Stenographer.getLastEventOfType('REBALANCE_EXECUTED', system)
    || Stenographer.getLastEventOfType('STRESS_TEST_EXECUTED', system)
    || Stenographer.getLastEventOfType('RECONSTITUTION_COMPLETE', system);
  
  if (!lastEvent) {
    return { shouldShrug: false, daysSinceActivity: 0 };
  }
  
  const daysSince = Math.floor(
    (Date.now() - lastEvent.timestamp.getTime()) / (1000 * 60 * 60 * 24)
  );
  
  return {
    shouldShrug: daysSince >= shrugThresholdDays,
    daysSinceActivity: daysSince,
  };
}

export function recordShrug(system: Stenographer.SystemSource): Stenographer.StenographerEntry | null {
  const { shouldShrug, daysSinceActivity } = checkForShrug(system);
  
  if (shouldShrug) {
    return Stenographer.recordShrug(system, daysSinceActivity);
  }
  
  return null;
}

export function getAllStenographerEntries(limit: number = 100): Stenographer.StenographerEntry[] {
  return Stenographer.getLatestEntries(limit);
}

export function getFormattedStenographerLog(limit: number = 100): string[] {
  return Stenographer.getFormattedLog({ limit });
}
