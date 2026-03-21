export type LiquidityState = 'OPEN' | 'THIN' | 'STRESSED' | 'LOCKED';

export type StateReason = 
  | 'NORMAL'
  | 'PROBE'
  | 'VOLATILITY'
  | 'NEWS'
  | 'REGULATORY';

export type DepthLevel = 'BEST' | 'DEPTH' | 'FAR';

export interface LiquidityStateRecord {
  asset_id: string;
  state: LiquidityState;
  reason: StateReason;
  updated_at: number;
  previous_state?: LiquidityState;
  stress_memory: number;
}

export const DEPTH_VISIBILITY: Record<LiquidityState, DepthLevel[]> = {
  OPEN: ['BEST', 'DEPTH', 'FAR'],
  THIN: ['BEST', 'DEPTH'],
  STRESSED: ['BEST'],
  LOCKED: [],
};

export const STATE_TRANSITIONS: Record<LiquidityState, LiquidityState[]> = {
  OPEN: ['THIN', 'STRESSED', 'LOCKED'],
  THIN: ['OPEN', 'STRESSED', 'LOCKED'],
  STRESSED: ['THIN', 'LOCKED'],
  LOCKED: ['STRESSED'],
};

export const STATE_DECAY_MS: Record<LiquidityState, number> = {
  OPEN: 0,
  THIN: 30000,
  STRESSED: 60000,
  LOCKED: 120000,
};

export const RECOVERY_DELAYS_MS: Record<string, number> = {
  LOCKED_STRESSED: 600000,
  STRESSED_THIN: 200000,
  THIN_OPEN: 100000,
};

export const VANISH_DELAYS_MS: Record<string, number> = {
  OPEN_THIN: 0,
  OPEN_STRESSED: 0,
  OPEN_LOCKED: 0,
  THIN_STRESSED: 0,
  THIN_LOCKED: 0,
  STRESSED_LOCKED: 0,
};

export function getTransitionDelay(from: LiquidityState, to: LiquidityState): number {
  const key = `${from}_${to}`;
  if (RECOVERY_DELAYS_MS[key] !== undefined) return RECOVERY_DELAYS_MS[key];
  if (VANISH_DELAYS_MS[key] !== undefined) return VANISH_DELAYS_MS[key];
  return 0;
}

export function isRecoveryTransition(from: LiquidityState, to: LiquidityState): boolean {
  const severity: Record<LiquidityState, number> = { OPEN: 0, THIN: 1, STRESSED: 2, LOCKED: 3 };
  return severity[to] < severity[from];
}

export const REPUTATION_MULTIPLIERS: Record<string, number> = {
  UNKNOWN: 0.25,
  RETAIL: 0.5,
  RECOGNIZED: 1.0,
  TRUSTED: 1.5,
  ELITE: 2.5,
};

export function canTransition(from: LiquidityState, to: LiquidityState): boolean {
  return STATE_TRANSITIONS[from].includes(to);
}

export function getVisibleDepthLevels(state: LiquidityState): DepthLevel[] {
  return DEPTH_VISIBILITY[state];
}

export function getSizeMultiplier(reputation: string): number {
  return REPUTATION_MULTIPLIERS[reputation] ?? REPUTATION_MULTIPLIERS.UNKNOWN;
}
