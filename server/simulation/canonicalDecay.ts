/**
 * CANONICAL DECAY FAMILIES
 * 
 * All decay in PPiB operates on TICKS, never wall-clock time.
 * Only THREE decay families are permitted. No exceptions.
 * 
 * Domain Mapping:
 * | Domain     | Decay Type        | Why                                          |
 * |------------|-------------------|----------------------------------------------|
 * | Credit     | Linear + Gated    | Ratings change slowly and by permission      |
 * | Volatility | Exponential       | Shocks fade fast, tails linger               |
 * | Trust      | Gated Exponential | Cannot recover without institutional approval|
 * | Liquidity  | Step + Linear     | Liquidity snaps, then refills                |
 * | Fear       | Exponential       | Reflexive, memory-based                      |
 * | Attention  | Exponential       | Clicks decay quickly                         |
 * | Reputation | Linear (slow)     | Takes time to rebuild                        |
 */

import { getCurrentTick } from './tickAuthority';

// =============================================================================
// DECAY FAMILY 1: LINEAR DECAY (Deterministic Erosion)
// =============================================================================
/**
 * Linear decay - use when:
 * - Decay is policy-driven
 * - Players can reason about it
 * - You want predictability
 * 
 * Formula: value(t) = max(0, initial - slope × Δticks)
 * 
 * Examples: Credit downgrade memory, regulatory penalties, sanctions, cooldowns
 */
export function linearDecay(
  initial: number,
  slopePerTick: number,
  deltaTicks: number
): number {
  if (deltaTicks < 0) {
    throw new Error('DECAY_INVARIANT_VIOLATION: deltaTicks cannot be negative');
  }
  return Math.max(0, initial - slopePerTick * deltaTicks);
}

/**
 * Compute linear decay from event tick
 */
export function linearDecayFromTick(
  initial: number,
  slopePerTick: number,
  eventTick: number,
  currentTick?: number
): number {
  const tick = currentTick ?? getCurrentTick();
  const deltaTicks = tick - eventTick;
  return linearDecay(initial, slopePerTick, deltaTicks);
}

// =============================================================================
// DECAY FAMILY 2: EXPONENTIAL DECAY (Forgetting / Mean Reversion)
// =============================================================================
/**
 * Exponential decay - use when:
 * - Memory fades asymptotically
 * - Early impact matters more than later
 * - The system "forgives" but never forgets instantly
 * 
 * Formula: value(t) = initial × e^(-λ × Δticks)
 * 
 * Examples: Volatility shocks, market fear, crowd attention, news impact
 */
export function exponentialDecay(
  initial: number,
  lambdaPerTick: number,
  deltaTicks: number
): number {
  if (deltaTicks < 0) {
    throw new Error('DECAY_INVARIANT_VIOLATION: deltaTicks cannot be negative');
  }
  if (lambdaPerTick < 0) {
    throw new Error('DECAY_INVARIANT_VIOLATION: lambdaPerTick must be non-negative');
  }
  return initial * Math.exp(-lambdaPerTick * deltaTicks);
}

/**
 * Compute exponential decay from event tick
 */
export function exponentialDecayFromTick(
  initial: number,
  lambdaPerTick: number,
  eventTick: number,
  currentTick?: number
): number {
  const tick = currentTick ?? getCurrentTick();
  const deltaTicks = tick - eventTick;
  return exponentialDecay(initial, lambdaPerTick, deltaTicks);
}

// =============================================================================
// DECAY FAMILY 3: GATED DECAY (Regime-Gated)
// =============================================================================
/**
 * Gated decay - use when:
 * - Decay only happens when allowed
 * - Titans, regimes, or governance intervene
 * - Time alone is insufficient
 * 
 * Formula: if gateOpen → decayFunction(...) else → initial
 * 
 * Examples: Trust recovery, liquidity restoration, sanctions lifting
 */
export type DecayFunction = (initial: number, deltaTicks: number) => number;

export function gatedDecay(
  initial: number,
  deltaTicks: number,
  gateOpen: boolean,
  decayFn: DecayFunction
): number {
  if (deltaTicks < 0) {
    throw new Error('DECAY_INVARIANT_VIOLATION: deltaTicks cannot be negative');
  }
  return gateOpen ? decayFn(initial, deltaTicks) : initial;
}

/**
 * Compute gated decay from event tick
 */
export function gatedDecayFromTick(
  initial: number,
  eventTick: number,
  gateOpen: boolean,
  decayFn: DecayFunction,
  currentTick?: number
): number {
  const tick = currentTick ?? getCurrentTick();
  const deltaTicks = tick - eventTick;
  return gatedDecay(initial, deltaTicks, gateOpen, decayFn);
}

// =============================================================================
// DOMAIN-SPECIFIC DECAY CONFIGURATIONS
// =============================================================================

/**
 * Credit decay parameters
 * Type: Linear + Gated (ratings change slowly and by permission)
 */
export const CREDIT_DECAY = {
  type: 'LINEAR_GATED' as const,
  slopePerTick: 0.001,        // Very slow erosion
  minValue: 0,
  maxValue: 1,
  requiresGovernanceGate: true
};

/**
 * Volatility decay parameters
 * Type: Exponential (shocks fade fast, tails linger)
 */
export const VOLATILITY_DECAY = {
  type: 'EXPONENTIAL' as const,
  lambdaPerTick: 0.08,        // Fast initial decay
  baseVolatility: 0.15,       // Floor volatility
  shockMultiplierCap: 5.0     // Max shock multiplier
};

/**
 * Trust decay parameters
 * Type: Gated Exponential (cannot recover without institutional approval)
 */
export const TRUST_DECAY = {
  type: 'GATED_EXPONENTIAL' as const,
  lambdaPerTick: 0.02,        // Slow recovery when gated
  requiresTitanApproval: true,
  minTrust: 0,
  maxTrust: 1
};

/**
 * Liquidity decay parameters
 * Type: Step + Linear (liquidity snaps, then refills)
 */
export const LIQUIDITY_DECAY = {
  type: 'STEP_LINEAR' as const,
  refillRatePerTick: 0.005,   // Slow refill after snap
  snapThreshold: 0.2,         // Below this = snapped
  normalLevel: 0.85
};

/**
 * Fear decay parameters
 * Type: Exponential (reflexive, memory-based)
 */
export const FEAR_DECAY = {
  type: 'EXPONENTIAL' as const,
  lambdaPerTick: 0.12,        // Fast decay
  baseFear: 0.1,              // Ambient fear
  maxFear: 1.0
};

/**
 * Attention decay parameters
 * Type: Exponential (clicks decay quickly)
 */
export const ATTENTION_DECAY = {
  type: 'EXPONENTIAL' as const,
  lambdaPerTick: 0.15,        // Very fast decay
  baseAttention: 0,
  maxAttention: 1.0
};

/**
 * Reputation decay parameters
 * Type: Linear (slow) (takes time to rebuild)
 */
export const REPUTATION_DECAY = {
  type: 'LINEAR' as const,
  slopePerTick: 0.0005,       // Extremely slow
  minReputation: 0,
  maxReputation: 1
};

// =============================================================================
// COMPOSITE DECAY FUNCTIONS (Domain-Specific)
// =============================================================================

/**
 * Compute current volatility with shock decay
 */
export function computeVolatility(params: {
  baseVol: number;
  shockVol: number;
  shockTick: number;
  currentTick?: number;
}): number {
  const tick = params.currentTick ?? getCurrentTick();
  const deltaTicks = tick - params.shockTick;
  
  if (deltaTicks < 0) {
    return params.baseVol;
  }
  
  const decayedShock = exponentialDecay(
    params.shockVol,
    VOLATILITY_DECAY.lambdaPerTick,
    deltaTicks
  );
  
  return params.baseVol + decayedShock;
}

/**
 * Compute current fear level with decay
 */
export function computeFear(params: {
  shockFear: number;
  shockTick: number;
  currentTick?: number;
}): number {
  const tick = params.currentTick ?? getCurrentTick();
  const deltaTicks = tick - params.shockTick;
  
  if (deltaTicks < 0) {
    return FEAR_DECAY.baseFear;
  }
  
  const decayedFear = exponentialDecay(
    params.shockFear,
    FEAR_DECAY.lambdaPerTick,
    deltaTicks
  );
  
  return Math.max(FEAR_DECAY.baseFear, decayedFear);
}

/**
 * Compute trust recovery with governance gate
 */
export function computeTrust(params: {
  damagedTrust: number;
  damageTick: number;
  titanApprovalGranted: boolean;
  currentTick?: number;
}): number {
  const tick = params.currentTick ?? getCurrentTick();
  const deltaTicks = tick - params.damageTick;
  
  if (deltaTicks < 0) {
    return params.damagedTrust;
  }
  
  // Trust only recovers if Titan approval is granted
  return gatedDecay(
    1 - params.damagedTrust,  // How much trust is missing
    deltaTicks,
    params.titanApprovalGranted,
    (missing, ticks) => missing * Math.exp(-TRUST_DECAY.lambdaPerTick * ticks)
  );
}

/**
 * Compute liquidity refill after snap
 */
export function computeLiquidity(params: {
  snappedLevel: number;
  snapTick: number;
  currentTick?: number;
}): number {
  const tick = params.currentTick ?? getCurrentTick();
  const deltaTicks = tick - params.snapTick;
  
  if (deltaTicks < 0) {
    return params.snappedLevel;
  }
  
  // Linear refill toward normal level
  const refillAmount = LIQUIDITY_DECAY.refillRatePerTick * deltaTicks;
  const targetGap = LIQUIDITY_DECAY.normalLevel - params.snappedLevel;
  
  return Math.min(
    LIQUIDITY_DECAY.normalLevel,
    params.snappedLevel + Math.min(refillAmount, targetGap)
  );
}

/**
 * Compute credit rating decay (gated by governance)
 */
export function computeCredit(params: {
  initialRating: number;
  eventTick: number;
  governanceAllowsDecay: boolean;
  currentTick?: number;
}): number {
  const tick = params.currentTick ?? getCurrentTick();
  const deltaTicks = tick - params.eventTick;
  
  if (deltaTicks < 0) {
    return params.initialRating;
  }
  
  return gatedDecay(
    params.initialRating,
    deltaTicks,
    params.governanceAllowsDecay,
    (rating, ticks) => linearDecay(rating, CREDIT_DECAY.slopePerTick, ticks)
  );
}

// =============================================================================
// DECAY AUDIT UTILITIES
// =============================================================================

export type DecayDomain = 
  | 'CREDIT' 
  | 'VOLATILITY' 
  | 'TRUST' 
  | 'LIQUIDITY' 
  | 'FEAR' 
  | 'ATTENTION' 
  | 'REPUTATION';

export type DecayType = 
  | 'LINEAR' 
  | 'EXPONENTIAL' 
  | 'GATED' 
  | 'LINEAR_GATED' 
  | 'GATED_EXPONENTIAL' 
  | 'STEP_LINEAR';

export interface DecayAuditEntry {
  domain: DecayDomain;
  decayType: DecayType;
  eventTick: number;
  currentTick: number;
  deltaTicks: number;
  initialValue: number;
  currentValue: number;
  decayRate: number;
  gateOpen?: boolean;
}

/**
 * Create an audit entry for decay tracking
 */
export function createDecayAudit(
  domain: DecayDomain,
  decayType: DecayType,
  eventTick: number,
  initialValue: number,
  currentValue: number,
  decayRate: number,
  gateOpen?: boolean
): DecayAuditEntry {
  const currentTick = getCurrentTick();
  return {
    domain,
    decayType,
    eventTick,
    currentTick,
    deltaTicks: currentTick - eventTick,
    initialValue,
    currentValue,
    decayRate,
    gateOpen
  };
}
