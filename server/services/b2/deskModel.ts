/**
 * DESK MODEL (Phase B2)
 * 
 * Desks are the fundamental unit of institutional failure.
 * Each desk belongs to exactly one firm and has a fixed asset focus.
 * 
 * State machine is ONE-WAY and IRREVERSIBLE within an epoch:
 * ACTIVE → OVERLOADED → RISK_LIMITED → SUSPENDED → FAILED
 * 
 * No shortcuts. No recovery. FAILED desks never return without epoch reset.
 */

import { AssetClass, ASSET_CLASSES } from '../../data/canonicalFirms.js';

export const DESK_STATES = ['ACTIVE', 'OVERLOADED', 'RISK_LIMITED', 'SUSPENDED', 'FAILED'] as const;
export type DeskState = typeof DESK_STATES[number];

export const FIRM_STATES = ['NORMAL', 'STRESSED', 'CRITICAL', 'HOUSE_FAILURE'] as const;
export type FirmState = typeof FIRM_STATES[number];

export interface Desk {
  id: string;
  firmId: string;
  name: string;
  assetFocus: AssetClass[];
  capitalBase: number;
  marginCapacity: number;
  liquidityBuffer: number;
  inventoryExposure: number;
  fundingCost: number;
  reputationScore: number;
  state: DeskState;
  stateHistory: DeskStateTransition[];
  currentFlow: number;
  maxFlowCapacity: number;
}

export interface DeskStateTransition {
  fromState: DeskState;
  toState: DeskState;
  tick: number;
  stressScore: number;
  reason: string;
}

export interface DeskStressSnapshot {
  deskId: string;
  firmId: string;
  liquidityStress: number;
  executionStress: number;
  volatilityStress: number;
  fundingStress: number;
  flowStress: number;
  totalStressScore: number;
  tick: number;
}

export interface FlowDisplacementLog {
  id: string;
  fromDeskId: string;
  toDeskId: string;
  assetClass: AssetClass;
  volume: number;
  tick: number;
  reason: string;
}

export interface FirmContagionState {
  firmId: string;
  state: FirmState;
  houseStressIndex: number;
  deskStates: Record<string, DeskState>;
  activeDesks: number;
  failedDesks: number;
  liquidityExposure: number;
  fundingStress: number;
  stateHistory: FirmStateTransition[];
}

export interface FirmStateTransition {
  fromState: FirmState;
  toState: FirmState;
  tick: number;
  hsi: number;
  reason: string;
}

export const DESK_STATE_THRESHOLDS = {
  OVERLOADED: 0.60,
  RISK_LIMITED: 0.75,
  SUSPENDED: 0.90,
  FAILED: 0.98
} as const;

export const FIRM_STATE_THRESHOLDS = {
  STRESSED: 0.40,
  CRITICAL: 0.65,
  HOUSE_FAILURE: 0.85
} as const;

export const DESK_STATE_ORDER: Record<DeskState, number> = {
  'ACTIVE': 0,
  'OVERLOADED': 1,
  'RISK_LIMITED': 2,
  'SUSPENDED': 3,
  'FAILED': 4
};

export const FIRM_STATE_ORDER: Record<FirmState, number> = {
  'NORMAL': 0,
  'STRESSED': 1,
  'CRITICAL': 2,
  'HOUSE_FAILURE': 3
};

export function canTransitionDeskState(current: DeskState, next: DeskState): boolean {
  return DESK_STATE_ORDER[next] > DESK_STATE_ORDER[current];
}

export function canTransitionFirmState(current: FirmState, next: FirmState): boolean {
  return FIRM_STATE_ORDER[next] > FIRM_STATE_ORDER[current];
}

export function getDeskStateForStress(stressScore: number): DeskState {
  if (stressScore >= DESK_STATE_THRESHOLDS.FAILED) return 'FAILED';
  if (stressScore >= DESK_STATE_THRESHOLDS.SUSPENDED) return 'SUSPENDED';
  if (stressScore >= DESK_STATE_THRESHOLDS.RISK_LIMITED) return 'RISK_LIMITED';
  if (stressScore >= DESK_STATE_THRESHOLDS.OVERLOADED) return 'OVERLOADED';
  return 'ACTIVE';
}

export function getFirmStateForHSI(hsi: number): FirmState {
  if (hsi >= FIRM_STATE_THRESHOLDS.HOUSE_FAILURE) return 'HOUSE_FAILURE';
  if (hsi >= FIRM_STATE_THRESHOLDS.CRITICAL) return 'CRITICAL';
  if (hsi >= FIRM_STATE_THRESHOLDS.STRESSED) return 'STRESSED';
  return 'NORMAL';
}

export function deskAcceptsFlow(state: DeskState): boolean {
  return state === 'ACTIVE' || state === 'OVERLOADED';
}

export function deskAcceptsNewFlow(state: DeskState): boolean {
  return state === 'ACTIVE' || state === 'OVERLOADED';
}

export function getDeskFlowCapMultiplier(state: DeskState): number {
  switch (state) {
    case 'ACTIVE': return 1.0;
    case 'OVERLOADED': return 0.8;
    case 'RISK_LIMITED': return 0.3;
    case 'SUSPENDED': return 0;
    case 'FAILED': return 0;
  }
}
