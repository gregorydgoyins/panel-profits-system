/**
 * PANEL PROFITS — THE BLOODSTAIN CLOCK
 * Module: observation/clock
 * 
 * Temporal tension visualizer. Ambient, non-interactive.
 * 
 * Visualizes discipline, not urgency.
 * Trains users to respect thresholds.
 * Makes "nothing happening" meaningful.
 * 
 * RULES:
 * - No countdown
 * - No alerts
 * - No interaction
 * - No color implying danger
 * - Appears ambient, never foreground CTA
 * - Never clickable. Never alarming.
 */

import * as Stenographer from './stenographer';
import {
  ETF_CATALOG,
  REBALANCE_CADENCE,
  DRIFT_THRESHOLDS,
} from '../etfService';

export interface ClockFace {
  system: Stenographer.SystemSource;
  handPosition: number;
  driftRatio: number;
  temporalRatio: number;
  phase: ClockPhase;
  lastMovement: Date | null;
  readonly: true;
}

export type ClockPhase = 
  | 'stillness'    // 0.0 - 0.3: Almost no drift
  | 'waiting'      // 0.3 - 0.6: Moderate drift
  | 'tension'      // 0.6 - 0.9: Approaching threshold
  | 'threshold';   // 0.9 - 1.0: At or near threshold

export interface ClockHistory {
  system: Stenographer.SystemSource;
  movements: ClockMovement[];
  readonly: true;
}

export interface ClockMovement {
  timestamp: Date;
  fromPosition: number;
  toPosition: number;
  reason: 'drift_change' | 'rebalance' | 'time_passage';
  readonly: true;
}

function getPhase(handPosition: number): ClockPhase {
  if (handPosition < 0.3) return 'stillness';
  if (handPosition < 0.6) return 'waiting';
  if (handPosition < 0.9) return 'tension';
  return 'threshold';
}

export function calculateClockState(
  system: Stenographer.SystemSource,
  currentDriftPercent: number,
  lastRebalance: Date
): ClockFace {
  const etf = ETF_CATALOG[system];
  const driftThreshold = etf ? DRIFT_THRESHOLDS[etf.type] * 100 : 5;
  const cadence = etf ? REBALANCE_CADENCE[etf.type] : 'quarterly';
  const cadenceDays = cadence === 'monthly' ? 28 : 84;
  
  const daysSinceRebalance = Math.floor(
    (Date.now() - lastRebalance.getTime()) / (1000 * 60 * 60 * 24)
  );
  
  const driftRatio = Math.min(1.0, currentDriftPercent / driftThreshold);
  
  const temporalRatio = Math.min(1.0, daysSinceRebalance / cadenceDays);
  
  const handPosition = Math.max(driftRatio, temporalRatio * 0.8);
  
  return {
    system,
    handPosition,
    driftRatio,
    temporalRatio,
    phase: getPhase(handPosition),
    lastMovement: null,
    readonly: true,
  };
}

export function getAllClockStates(
  etfStates: Array<{
    etfId: string;
    driftPercent: number;
    lastRebalance: Date;
  }>
): Record<string, ClockFace> {
  const clocks: Record<string, ClockFace> = {};
  
  for (const state of etfStates) {
    clocks[state.etfId] = calculateClockState(
      state.etfId as Stenographer.SystemSource,
      state.driftPercent,
      state.lastRebalance
    );
  }
  
  return clocks;
}

export function getClockPhaseDescription(phase: ClockPhase): string {
  switch (phase) {
    case 'stillness':
      return 'The clock waits.';
    case 'waiting':
      return 'Time passes.';
    case 'tension':
      return 'The hand drifts closer.';
    case 'threshold':
      return 'Almost there.';
  }
}

export function getClockNarrative(clock: ClockFace): string {
  const phaseDesc = getClockPhaseDescription(clock.phase);
  
  if (clock.driftRatio > clock.temporalRatio) {
    return `${phaseDesc} Drift drives the hand.`;
  } else if (clock.temporalRatio > 0.7) {
    return `${phaseDesc} Time accumulates.`;
  } else {
    return phaseDesc;
  }
}

export function getIndexClockState(
  indexId: string,
  daysSinceReconstitution: number,
  reconstitutionCadenceDays: number = 84 // quarterly
): ClockFace {
  const temporalRatio = Math.min(1.0, daysSinceReconstitution / reconstitutionCadenceDays);
  
  const handPosition = temporalRatio * 0.9;
  
  return {
    system: indexId as Stenographer.SystemSource,
    handPosition,
    driftRatio: 0, // Indexes don't drift
    temporalRatio,
    phase: getPhase(handPosition),
    lastMovement: null,
    readonly: true,
  };
}
