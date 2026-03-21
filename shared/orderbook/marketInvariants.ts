export const MARKET_INVARIANTS = {
  INVENTORY_DEPTH_RULE: 'Inventory risk widens spreads but NEVER creates depth. Depth comes from willingness only.',
  ARCHETYPE_VISIBILITY: 'Liquidity archetypes are internal physics. Never expose to UI, logs, or player-facing content.',
  LIQUIDITY_ASYMMETRY: 'Liquidity vanishes instantly but returns gradually. Recovery is never symmetric.',
  REGULATORY_LOCK_RULE: 'A lock is silence, not resolution. No forced liquidation, no synthetic prices.',
} as const;

export const RECOVERY_MULTIPLIERS = {
  LOCKED_TO_STRESSED: 0.1,
  STRESSED_TO_THIN: 0.3,
  THIN_TO_OPEN: 0.6,
} as const;

export const VANISH_MULTIPLIERS = {
  OPEN_TO_THIN: 1.0,
  OPEN_TO_STRESSED: 1.0,
  OPEN_TO_LOCKED: 1.0,
  THIN_TO_STRESSED: 1.0,
  THIN_TO_LOCKED: 1.0,
  STRESSED_TO_LOCKED: 1.0,
} as const;

export interface LockedAssetState {
  asset_id: string;
  locked_at: number;
  reason: 'REGULATORY' | 'CIRCUIT_BREAKER' | 'SUSPENSION';
  last_valid_price: number;
  positions_frozen: boolean;
  forced_liquidation: false;
  synthetic_pricing: false;
}

export function createLockedState(
  asset_id: string,
  reason: LockedAssetState['reason'],
  last_valid_price: number
): LockedAssetState {
  return {
    asset_id,
    locked_at: Date.now(),
    reason,
    last_valid_price,
    positions_frozen: true,
    forced_liquidation: false,
    synthetic_pricing: false,
  };
}

export function validateDepthSource(
  size_cap: number,
  inventory_pressure: number,
  willingness: boolean
): number {
  if (!willingness) return 0;
  const pressure_reduction = 1 - Math.min(inventory_pressure, 0.95);
  return Math.floor(size_cap * pressure_reduction);
}

export function calculateRecoveryDelay(from: string, to: string): number {
  const key = `${from}_TO_${to}` as keyof typeof RECOVERY_MULTIPLIERS;
  const multiplier = RECOVERY_MULTIPLIERS[key];
  if (multiplier === undefined) return 0;
  return Math.floor(60000 / multiplier);
}

export function calculateVanishDelay(from: string, to: string): number {
  const key = `${from}_TO_${to}` as keyof typeof VANISH_MULTIPLIERS;
  const multiplier = VANISH_MULTIPLIERS[key];
  if (multiplier === undefined) return 0;
  return 0;
}
