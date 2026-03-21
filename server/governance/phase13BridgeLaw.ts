/**
 * PHASE 13 — BRIDGE LAW
 * 
 * "Connection is expensive, temporary, and vetoable."
 * 
 * A bridge is any economic relationship that crosses a boundary
 * the system previously treated as absolute.
 * 
 * Before Phase 13: illegal
 * After Phase 13: taxed events
 * 
 * THE THREE LAWS OF BRIDGES:
 * 1. All bridges are taxed (creation costs capital immediately)
 * 2. All bridges decay (no permanent correlation)
 * 3. All bridges are vetoable (can be revoked, may scar retroactively)
 */

export const PHASE_13_ENABLED = true;

// ═══════════════════════════════════════════════════════════════════════════
// BRIDGE TYPES
// ═══════════════════════════════════════════════════════════════════════════

export type BridgeType = 
  | 'CHARACTER_TO_CHARACTER'
  | 'CREATOR_TO_CREATOR'
  | 'CHARACTER_TO_CREATOR'
  | 'UNIVERSE_TO_UNIVERSE'
  | 'ADAPTATION_EVENT';

export type SubjectType = 'CHARACTER' | 'CREATOR' | 'UNIVERSE';

export type BridgeState = 
  | 'PENDING'
  | 'ACTIVE'
  | 'DECAYING'
  | 'EXPIRED'
  | 'VETOED';

export type ShieldVerdict = 'ALLOW' | 'BLOCK';

export type ScarRisk = 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH';

export type CollapseBehavior = 
  | 'SOFT_DECAY'
  | 'HARD_SEVER'
  | 'SCAR_LEFT'
  | 'SCAR_RIGHT'
  | 'SCAR_BOTH';

// ═══════════════════════════════════════════════════════════════════════════
// BRIDGE DATA MODEL
// ═══════════════════════════════════════════════════════════════════════════

export interface BridgeSubject {
  type: SubjectType;
  id: string;
  name: string;
  universeId: string;
  currentVolatility: number;
}

export interface BridgeEconomics {
  correlationDelta: number;
  volatilityTax: number;
  creationCost: number;
}

export interface Bridge {
  id: string;
  bridgeType: BridgeType;
  
  left: BridgeSubject;
  right: BridgeSubject;
  
  leftEconomics: BridgeEconomics;
  rightEconomics: BridgeEconomics;
  
  decayHalfLifeDays: number;
  
  state: BridgeState;
  oracleAttestation: string | null;
  shieldVerdict: ShieldVerdict | null;
  
  scarRisk: ScarRisk;
  collapseBehavior: CollapseBehavior;
  
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  
  currentCorrelation: number;
  daysActive: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// BRIDGE REQUEST
// ═══════════════════════════════════════════════════════════════════════════

export interface BridgeRequest {
  bridgeId: string;
  bridgeType: BridgeType;
  
  left: BridgeSubject;
  right: BridgeSubject;
  
  leftEconomics: BridgeEconomics;
  rightEconomics: BridgeEconomics;
  
  decayHalfLifeDays: number | null;
  
  scarRisk: ScarRisk;
  collapseBehavior: CollapseBehavior;
  
  rationale: string;
}

// ═══════════════════════════════════════════════════════════════════════════
// REJECTION CODES
// ═══════════════════════════════════════════════════════════════════════════

export type RejectionCode = 
  | 'PERMANENT_CORRELATION'
  | 'FREE_SYNERGY'
  | 'SCOPE_VIOLATION'
  | 'ASYMMETRIC_GAIN'
  | 'FOREIGN_BYPASS'
  | 'PHASE_DISABLED'
  | 'INVALID_SUBJECTS'
  | 'SAME_UNIVERSE';

export interface RejectionCase {
  code: RejectionCode;
  message: string;
  fatal: boolean;
}

// ═══════════════════════════════════════════════════════════════════════════
// VALIDATION RESULT
// ═══════════════════════════════════════════════════════════════════════════

export interface BridgeValidationResult {
  valid: boolean;
  rejections: RejectionCase[];
  oracleVerdict: 'APPROVE' | 'REJECT' | null;
  shieldVerdict: ShieldVerdict | null;
}

// ═══════════════════════════════════════════════════════════════════════════
// BRIDGE STATE
// ═══════════════════════════════════════════════════════════════════════════

export interface Phase13State {
  bridges: Bridge[];
  totalBridgesCreated: number;
  activeBridges: number;
  expiredBridges: number;
  vetoedBridges: number;
  totalValueBurned: number;
  scarsInflicted: number;
}

export function createInitialPhase13State(): Phase13State {
  return {
    bridges: [],
    totalBridgesCreated: 0,
    activeBridges: 0,
    expiredBridges: 0,
    vetoedBridges: 0,
    totalValueBurned: 0,
    scarsInflicted: 0
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// INVARIANTS (Non-negotiable)
// ═══════════════════════════════════════════════════════════════════════════

const BRIDGE_INVARIANTS = {
  MAX_CORRELATION_DELTA: 15,
  MIN_DECAY_HALF_LIFE_DAYS: 7,
  MAX_DECAY_HALF_LIFE_DAYS: 90,
  MIN_CREATION_COST: 0.5,
  MIN_VOLATILITY_TAX: 0.5,
  MAX_BRIDGES_PER_SUBJECT: 3,
  RENEWAL_COST_MULTIPLIER: 1.5
} as const;

// ═══════════════════════════════════════════════════════════════════════════
// REJECTION CASE 1: PERMANENT CORRELATION ATTEMPT
// ═══════════════════════════════════════════════════════════════════════════

function checkPermanentCorrelation(request: BridgeRequest): RejectionCase | null {
  if (request.decayHalfLifeDays === null || request.decayHalfLifeDays === undefined) {
    return {
      code: 'PERMANENT_CORRELATION',
      message: 'Bridge rejected: decay_half_life_days is required. Permanent meaning is illegal.',
      fatal: true
    };
  }
  
  if (request.decayHalfLifeDays < BRIDGE_INVARIANTS.MIN_DECAY_HALF_LIFE_DAYS) {
    return {
      code: 'PERMANENT_CORRELATION',
      message: `Bridge rejected: decay must be at least ${BRIDGE_INVARIANTS.MIN_DECAY_HALF_LIFE_DAYS} days.`,
      fatal: true
    };
  }
  
  if (request.decayHalfLifeDays > BRIDGE_INVARIANTS.MAX_DECAY_HALF_LIFE_DAYS) {
    return {
      code: 'PERMANENT_CORRELATION',
      message: `Bridge rejected: decay cannot exceed ${BRIDGE_INVARIANTS.MAX_DECAY_HALF_LIFE_DAYS} days.`,
      fatal: true
    };
  }
  
  return null;
}

// ═══════════════════════════════════════════════════════════════════════════
// REJECTION CASE 2: FREE SYNERGY
// ═══════════════════════════════════════════════════════════════════════════

function checkFreeSynergy(request: BridgeRequest): RejectionCase | null {
  const leftCost = request.leftEconomics.creationCost;
  const rightCost = request.rightEconomics.creationCost;
  const leftTax = request.leftEconomics.volatilityTax;
  const rightTax = request.rightEconomics.volatilityTax;
  
  if (leftCost === 0 && rightCost === 0) {
    return {
      code: 'FREE_SYNERGY',
      message: 'Bridge rejected: creation_cost cannot be zero on both sides. If connection is free, it will be abused.',
      fatal: true
    };
  }
  
  if (leftTax === 0 && rightTax === 0) {
    return {
      code: 'FREE_SYNERGY',
      message: 'Bridge rejected: volatility_tax cannot be zero on both sides. All connections have friction.',
      fatal: true
    };
  }
  
  const totalCost = leftCost + rightCost;
  const totalTax = leftTax + rightTax;
  
  if (totalCost < BRIDGE_INVARIANTS.MIN_CREATION_COST) {
    return {
      code: 'FREE_SYNERGY',
      message: `Bridge rejected: total creation cost must be at least ${BRIDGE_INVARIANTS.MIN_CREATION_COST}%.`,
      fatal: true
    };
  }
  
  if (totalTax < BRIDGE_INVARIANTS.MIN_VOLATILITY_TAX) {
    return {
      code: 'FREE_SYNERGY',
      message: `Bridge rejected: total volatility tax must be at least ${BRIDGE_INVARIANTS.MIN_VOLATILITY_TAX}%.`,
      fatal: true
    };
  }
  
  return null;
}

// ═══════════════════════════════════════════════════════════════════════════
// REJECTION CASE 3: SCOPE VIOLATION
// ═══════════════════════════════════════════════════════════════════════════

const FORBIDDEN_BRIDGE_TYPES_PHASE_13: string[] = [
  'TEAM',
  'LOCATION',
  'ARTIFACT_WIELDER'
];

function checkScopeViolation(request: BridgeRequest): RejectionCase | null {
  if (FORBIDDEN_BRIDGE_TYPES_PHASE_13.includes(request.bridgeType)) {
    return {
      code: 'SCOPE_VIOLATION',
      message: `Bridge rejected: ${request.bridgeType} bridges are forbidden in Phase 13. Bridges do not bypass emergence law.`,
      fatal: true
    };
  }
  
  if (request.left.type === 'UNIVERSE' && request.bridgeType !== 'UNIVERSE_TO_UNIVERSE') {
    return {
      code: 'SCOPE_VIOLATION',
      message: 'Bridge rejected: Universe subjects require UNIVERSE_TO_UNIVERSE bridge type.',
      fatal: true
    };
  }
  
  return null;
}

// ═══════════════════════════════════════════════════════════════════════════
// REJECTION CASE 4: ASYMMETRIC GAIN
// ═══════════════════════════════════════════════════════════════════════════

function checkAsymmetricGain(request: BridgeRequest): RejectionCase | null {
  const leftCorr = request.leftEconomics.correlationDelta;
  const rightCorr = request.rightEconomics.correlationDelta;
  
  if (leftCorr > 0 && rightCorr > 0) {
    return {
      code: 'ASYMMETRIC_GAIN',
      message: 'Bridge rejected: Both sides cannot receive positive correlation. One side must pay. Bridges are leverage, not gifts.',
      fatal: true
    };
  }
  
  const leftVolReduction = request.leftEconomics.volatilityTax < 0;
  const rightVolReduction = request.rightEconomics.volatilityTax < 0;
  
  if (leftVolReduction && rightVolReduction) {
    return {
      code: 'ASYMMETRIC_GAIN',
      message: 'Bridge rejected: Both sides cannot receive volatility reduction. Bridges are leverage, not gifts.',
      fatal: true
    };
  }
  
  if (Math.abs(leftCorr) > BRIDGE_INVARIANTS.MAX_CORRELATION_DELTA) {
    return {
      code: 'ASYMMETRIC_GAIN',
      message: `Bridge rejected: Left correlation delta exceeds maximum of ±${BRIDGE_INVARIANTS.MAX_CORRELATION_DELTA}%.`,
      fatal: true
    };
  }
  
  if (Math.abs(rightCorr) > BRIDGE_INVARIANTS.MAX_CORRELATION_DELTA) {
    return {
      code: 'ASYMMETRIC_GAIN',
      message: `Bridge rejected: Right correlation delta exceeds maximum of ±${BRIDGE_INVARIANTS.MAX_CORRELATION_DELTA}%.`,
      fatal: true
    };
  }
  
  return null;
}

// ═══════════════════════════════════════════════════════════════════════════
// REJECTION CASE 5: FOREIGN UNIVERSE BYPASS
// ═══════════════════════════════════════════════════════════════════════════

function checkForeignBypass(request: BridgeRequest): RejectionCase | null {
  const leftIsForeign = request.left.universeId.startsWith('FUC-');
  const rightIsCore = request.right.universeId.startsWith('CORE-');
  
  const rightIsForeign = request.right.universeId.startsWith('FUC-');
  const leftIsCore = request.left.universeId.startsWith('CORE-');
  
  if ((leftIsForeign && rightIsCore) || (rightIsForeign && leftIsCore)) {
    if (request.bridgeType !== 'ADAPTATION_EVENT') {
      return {
        code: 'FOREIGN_BYPASS',
        message: 'Bridge rejected: Foreign universe ↔ Core connections require ADAPTATION_EVENT type. Foreign IPs do not enter canon through standard bridges.',
        fatal: true
      };
    }
  }
  
  return null;
}

// ═══════════════════════════════════════════════════════════════════════════
// SAME UNIVERSE CHECK
// ═══════════════════════════════════════════════════════════════════════════

function checkSameUniverse(request: BridgeRequest): RejectionCase | null {
  if (request.left.universeId === request.right.universeId) {
    if (request.bridgeType === 'UNIVERSE_TO_UNIVERSE') {
      return {
        code: 'SAME_UNIVERSE',
        message: 'Bridge rejected: Cannot create UNIVERSE_TO_UNIVERSE bridge within the same universe.',
        fatal: true
      };
    }
  }
  
  return null;
}

// ═══════════════════════════════════════════════════════════════════════════
// VALIDATE BRIDGE REQUEST
// ═══════════════════════════════════════════════════════════════════════════

export function validateBridgeRequest(request: BridgeRequest): BridgeValidationResult {
  const rejections: RejectionCase[] = [];
  
  if (!PHASE_13_ENABLED) {
    rejections.push({
      code: 'PHASE_DISABLED',
      message: 'Phase 13 is not enabled. Bridges are forbidden.',
      fatal: true
    });
    return { valid: false, rejections, oracleVerdict: null, shieldVerdict: null };
  }
  
  if (!request.bridgeId.startsWith('BRG-')) {
    rejections.push({
      code: 'INVALID_SUBJECTS',
      message: 'Bridge ID must start with BRG-',
      fatal: true
    });
  }
  
  const permanentCheck = checkPermanentCorrelation(request);
  if (permanentCheck) rejections.push(permanentCheck);
  
  const freeCheck = checkFreeSynergy(request);
  if (freeCheck) rejections.push(freeCheck);
  
  const scopeCheck = checkScopeViolation(request);
  if (scopeCheck) rejections.push(scopeCheck);
  
  const asymmetricCheck = checkAsymmetricGain(request);
  if (asymmetricCheck) rejections.push(asymmetricCheck);
  
  const foreignCheck = checkForeignBypass(request);
  if (foreignCheck) rejections.push(foreignCheck);
  
  const sameUniverseCheck = checkSameUniverse(request);
  if (sameUniverseCheck) rejections.push(sameUniverseCheck);
  
  if (rejections.length > 0) {
    return { 
      valid: false, 
      rejections, 
      oracleVerdict: 'REJECT', 
      shieldVerdict: 'BLOCK' 
    };
  }
  
  return {
    valid: true,
    rejections: [],
    oracleVerdict: 'APPROVE',
    shieldVerdict: 'ALLOW'
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// CREATE BRIDGE
// ═══════════════════════════════════════════════════════════════════════════

export interface BridgeResult {
  success: boolean;
  bridge: Bridge | null;
  error: string | null;
  valueBurned: number;
}

export function createBridge(
  state: Phase13State,
  request: BridgeRequest
): BridgeResult {
  const validation = validateBridgeRequest(request);
  
  if (!validation.valid) {
    const errorMessages = validation.rejections.map(r => r.message).join('; ');
    return {
      success: false,
      bridge: null,
      error: errorMessages,
      valueBurned: 0
    };
  }
  
  const now = new Date();
  const expiresAt = new Date(now);
  expiresAt.setDate(expiresAt.getDate() + (request.decayHalfLifeDays! * 3));
  
  const bridge: Bridge = {
    id: request.bridgeId,
    bridgeType: request.bridgeType,
    left: request.left,
    right: request.right,
    leftEconomics: request.leftEconomics,
    rightEconomics: request.rightEconomics,
    decayHalfLifeDays: request.decayHalfLifeDays!,
    state: 'ACTIVE',
    oracleAttestation: `ATT-${request.bridgeId}`,
    shieldVerdict: 'ALLOW',
    scarRisk: request.scarRisk,
    collapseBehavior: request.collapseBehavior,
    createdAt: now,
    expiresAt,
    revokedAt: null,
    currentCorrelation: request.leftEconomics.correlationDelta,
    daysActive: 0
  };
  
  const valueBurned = 
    request.leftEconomics.creationCost + 
    request.rightEconomics.creationCost;
  
  state.bridges.push(bridge);
  state.totalBridgesCreated++;
  state.activeBridges++;
  state.totalValueBurned += valueBurned;
  
  return {
    success: true,
    bridge,
    error: null,
    valueBurned
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// DECAY SIMULATION
// ═══════════════════════════════════════════════════════════════════════════

export interface DecayResult {
  bridgeId: string;
  daysElapsed: number;
  originalCorrelation: number;
  currentCorrelation: number;
  decayPercent: number;
  state: BridgeState;
  scarApplied: boolean;
  scarTarget: 'LEFT' | 'RIGHT' | 'BOTH' | null;
}

export function simulateDecay(
  bridge: Bridge,
  daysElapsed: number
): DecayResult {
  const halfLife = bridge.decayHalfLifeDays;
  const originalCorrelation = bridge.leftEconomics.correlationDelta;
  
  const decayFactor = Math.pow(0.5, daysElapsed / halfLife);
  const currentCorrelation = originalCorrelation * decayFactor;
  const decayPercent = (1 - decayFactor) * 100;
  
  let state: BridgeState = 'ACTIVE';
  if (decayFactor < 0.1) {
    state = 'EXPIRED';
  } else if (decayFactor < 0.5) {
    state = 'DECAYING';
  }
  
  let scarApplied = false;
  let scarTarget: 'LEFT' | 'RIGHT' | 'BOTH' | null = null;
  
  if (state === 'EXPIRED') {
    switch (bridge.collapseBehavior) {
      case 'SCAR_LEFT':
        scarApplied = true;
        scarTarget = 'LEFT';
        break;
      case 'SCAR_RIGHT':
        scarApplied = true;
        scarTarget = 'RIGHT';
        break;
      case 'SCAR_BOTH':
        scarApplied = true;
        scarTarget = 'BOTH';
        break;
      default:
        break;
    }
  }
  
  return {
    bridgeId: bridge.id,
    daysElapsed,
    originalCorrelation,
    currentCorrelation,
    decayPercent,
    state,
    scarApplied,
    scarTarget
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// VETO BRIDGE
// ═══════════════════════════════════════════════════════════════════════════

export interface VetoResult {
  success: boolean;
  bridgeId: string;
  previousState: BridgeState;
  scarApplied: boolean;
  reason: string;
}

export function vetoBridge(
  state: Phase13State,
  bridgeId: string,
  reason: string,
  applyScar: boolean
): VetoResult {
  const bridge = state.bridges.find(b => b.id === bridgeId);
  
  if (!bridge) {
    return {
      success: false,
      bridgeId,
      previousState: 'PENDING',
      scarApplied: false,
      reason: 'Bridge not found'
    };
  }
  
  const previousState = bridge.state;
  bridge.state = 'VETOED';
  bridge.revokedAt = new Date();
  bridge.shieldVerdict = 'BLOCK';
  
  state.activeBridges--;
  state.vetoedBridges++;
  
  if (applyScar) {
    state.scarsInflicted++;
  }
  
  return {
    success: true,
    bridgeId,
    previousState,
    scarApplied: applyScar,
    reason
  };
}
