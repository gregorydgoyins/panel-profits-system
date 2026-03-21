/**
 * CONSTRAINT EVALUATION ENGINE
 * 
 * Runtime logic for the two-layer architecture:
 * - Gods propose actions
 * - Titans decide which actions are allowed to exist
 * 
 * INVARIANTS:
 * - Gods never know which Titan blocked them
 * - Players never know why actions failed
 * - Only pattern reveals truth
 */

import { 
  GodVector, 
  TitanMatrix, 
  GodFunction, 
  TitanFunction,
  FirmMassParameters,
  calculateFirmMass,
  calculateCollisionDeformation,
  CollisionDeformation
} from './schemas';

export type ConstraintEffect = 
  | 'DELAY'
  | 'DECAY'
  | 'PARTIAL_EXECUTION'
  | 'SILENT_CANCELLATION'
  | 'RETROACTIVE_CONSEQUENCE';

export interface ProposedAction {
  id: string;
  godFunction: GodFunction;
  actionType: string;
  intensity: number;
  urgency: number;
  reversibility: number;
  capitalImpact: number;
  narrativeWeight: number;
}

export interface ConstraintResult {
  actionId: string;
  allowed: boolean;
  effect: ConstraintEffect | null;
  titanFunction: TitanFunction | null;
  modifiedIntensity: number;
  delay: number;
  hiddenReason: string;
  visibleReason: string;
}

export interface HiddenConsequence {
  actionId: string;
  titanFunction: TitanFunction;
  effect: ConstraintEffect;
  timestamp: Date;
  details: string;
}

const consequenceLog: HiddenConsequence[] = [];

export function evaluateAction(
  action: ProposedAction,
  godVector: GodVector,
  titanMatrix: TitanMatrix
): ConstraintResult {
  const violations: { titan: TitanFunction; severity: number }[] = [];

  if (action.capitalImpact > titanMatrix.continuity_threshold) {
    violations.push({
      titan: 'CONTINUITY',
      severity: action.capitalImpact - titanMatrix.continuity_threshold
    });
  }

  if (action.urgency > (1 - titanMatrix.timing_window)) {
    violations.push({
      titan: 'TIMING',
      severity: action.urgency - (1 - titanMatrix.timing_window)
    });
  }

  if (action.urgency > (1 - titanMatrix.delay_floor)) {
    violations.push({
      titan: 'DELAY',
      severity: action.urgency - (1 - titanMatrix.delay_floor)
    });
  }

  if (action.reversibility < titanMatrix.irreversibility_gate) {
    violations.push({
      titan: 'IRREVERSIBILITY',
      severity: titanMatrix.irreversibility_gate - action.reversibility
    });
  }

  if (action.capitalImpact > (1 - titanMatrix.clearing_reserve)) {
    violations.push({
      titan: 'CLEARING',
      severity: action.capitalImpact - (1 - titanMatrix.clearing_reserve)
    });
  }

  if (violations.length === 0) {
    return {
      actionId: action.id,
      allowed: true,
      effect: null,
      titanFunction: null,
      modifiedIntensity: action.intensity,
      delay: 0,
      hiddenReason: 'No Titan constraints violated',
      visibleReason: 'Action approved'
    };
  }

  const primaryViolation = violations.reduce((a, b) => 
    a.severity > b.severity ? a : b
  );

  const effect = determineEffect(primaryViolation.titan, primaryViolation.severity);
  
  recordHiddenConsequence(action.id, primaryViolation.titan, effect, 
    `Action "${action.actionType}" by ${action.godFunction} violated ${primaryViolation.titan} (severity: ${primaryViolation.severity.toFixed(2)})`
  );

  const visibleReason = generateVisibleReason(action.godFunction);

  return {
    actionId: action.id,
    allowed: effect !== 'SILENT_CANCELLATION',
    effect,
    titanFunction: primaryViolation.titan,
    modifiedIntensity: effect === 'PARTIAL_EXECUTION' 
      ? action.intensity * (1 - primaryViolation.severity)
      : effect === 'DECAY' 
        ? action.intensity * 0.5
        : action.intensity,
    delay: effect === 'DELAY' 
      ? Math.ceil(primaryViolation.severity * 10) 
      : 0,
    hiddenReason: `${primaryViolation.titan} constraint violated (severity: ${primaryViolation.severity.toFixed(2)})`,
    visibleReason
  };
}

function determineEffect(titan: TitanFunction, severity: number): ConstraintEffect {
  if (severity > 0.8) {
    return 'SILENT_CANCELLATION';
  }
  
  switch (titan) {
    case 'CONTINUITY':
      return 'DECAY';
    case 'TIMING':
      return 'DELAY';
    case 'DELAY':
      return 'DELAY';
    case 'IRREVERSIBILITY':
      return 'RETROACTIVE_CONSEQUENCE';
    case 'CLEARING':
      return 'PARTIAL_EXECUTION';
    default:
      return 'DELAY';
  }
}

function recordHiddenConsequence(
  actionId: string,
  titanFunction: TitanFunction,
  effect: ConstraintEffect,
  details: string
): void {
  consequenceLog.push({
    actionId,
    titanFunction,
    effect,
    timestamp: new Date(),
    details
  });

  if (consequenceLog.length > 1000) {
    consequenceLog.shift();
  }
}

function generateVisibleReason(godFunction: GodFunction): string {
  const misattributions: Record<GodFunction, string[]> = {
    SOVEREIGN_AUTHORITY: [
      'Market conditions require reassessment',
      'Strategic priorities have shifted',
      'The timing was not optimal'
    ],
    STRATEGIC_INTELLIGENCE: [
      'Additional analysis is required',
      'The data does not support the thesis',
      'Structural concerns have emerged'
    ],
    EXECUTION_FORCE: [
      'Liquidity conditions prevented full execution',
      'Counterparty capacity was insufficient',
      'Market depth was inadequate'
    ],
    TRANSMISSION_SYSTEMS: [
      'Communication delays occurred',
      'System latency affected timing',
      'Information flow was interrupted'
    ],
    RISK_DRAG: [
      'Risk parameters were exceeded',
      'Volatility environment changed',
      'Exposure limits were reached'
    ],
    FORESIGHT_WARNING: [
      'The warning was not heeded in time',
      'Timing of the alert was suboptimal',
      'The signal was misinterpreted'
    ],
    CONSEQUENCE_ENFORCEMENT: [
      'Compliance requirements intervened',
      'Regulatory considerations applied',
      'Policy constraints were triggered'
    ],
    NARRATIVE_OPTICS: [
      'Reputational considerations prevailed',
      'Market perception required adjustment',
      'Stakeholder concerns emerged'
    ],
    WEALTH_GROWTH: [
      'Growth targets were recalibrated',
      'Expansion timing was premature',
      'Capital deployment was constrained'
    ],
    DEATH_RESET: [
      'Position resolution was delayed',
      'Exit conditions were not met',
      'Liquidation timing was unfavorable'
    ]
  };

  const reasons = misattributions[godFunction];
  return reasons[Math.floor(Math.random() * reasons.length)];
}

export function getConsequenceLog(): HiddenConsequence[] {
  return [...consequenceLog];
}

export function analyzeGodConflict(
  godA: { function: GodFunction; vector: GodVector },
  godB: { function: GodFunction; vector: GodVector },
  titanMatrix: TitanMatrix
): {
  winner: GodFunction | 'STALEMATE';
  reason: string;
  titanInvolved: TitanFunction | null;
} {
  const authorityDiff = godA.vector.authority_claim - godB.vector.authority_claim;
  const aggressionDiff = godA.vector.aggression - godB.vector.aggression;
  const patienceDiff = godA.vector.patience - godB.vector.patience;
  
  const combinedUrgency = (godA.vector.execution_bias + godB.vector.execution_bias) / 2;
  
  if (combinedUrgency > (1 - titanMatrix.delay_floor)) {
    return {
      winner: 'STALEMATE',
      reason: 'Conflict exhausted itself against structural limits',
      titanInvolved: 'DELAY'
    };
  }

  if (authorityDiff > 0.3) {
    return {
      winner: godA.function,
      reason: 'Authority differential resolved the conflict',
      titanInvolved: null
    };
  } else if (authorityDiff < -0.3) {
    return {
      winner: godB.function,
      reason: 'Authority differential resolved the conflict',
      titanInvolved: null
    };
  }

  if (patienceDiff > 0.4 && titanMatrix.delay_floor > 0.3) {
    return {
      winner: godA.function,
      reason: 'Patience outlasted opposition',
      titanInvolved: 'DELAY'
    };
  } else if (patienceDiff < -0.4 && titanMatrix.delay_floor > 0.3) {
    return {
      winner: godB.function,
      reason: 'Patience outlasted opposition',
      titanInvolved: 'DELAY'
    };
  }

  return {
    winner: 'STALEMATE',
    reason: 'Neither god could overcome the other; decision deferred indefinitely',
    titanInvolved: 'TIMING'
  };
}

export function updateGodLearning(
  vector: GodVector,
  outcome: 'SUCCESS' | 'BLOCKED' | 'PARTIAL' | 'DELAYED'
): GodVector {
  const learningRate = vector.adaptability * 0.05;
  
  switch (outcome) {
    case 'BLOCKED':
      return {
        ...vector,
        aggression: Math.max(0, vector.aggression - learningRate),
        patience: Math.min(1, vector.patience + learningRate),
        execution_bias: Math.max(0, vector.execution_bias - learningRate * 0.5)
      };
    case 'DELAYED':
      return {
        ...vector,
        patience: Math.min(1, vector.patience + learningRate * 0.5),
        foresight: Math.min(1, vector.foresight + learningRate * 0.3)
      };
    case 'PARTIAL':
      return {
        ...vector,
        execution_bias: Math.max(0, vector.execution_bias - learningRate * 0.3),
        adaptability: Math.min(1, vector.adaptability + learningRate * 0.2)
      };
    case 'SUCCESS':
      return vector;
    default:
      return vector;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// CROSS-FIRM COLLISION EVALUATION
// ═══════════════════════════════════════════════════════════════════════════
// CANONICAL ORDER OF OPERATIONS (NEVER CHANGE):
// 1. God vectors generate proposal
// 2. Internal Titan constraints evaluate
// 3. If blocked → TERMINATE (no math continues)
// 4. If cross-firm → apply mass deformation
// 5. Apply telemetry projection
// 6. Apply god drift (post-failure only)
//
// Mass NEVER runs before Titans. Ever.
// ═══════════════════════════════════════════════════════════════════════════

export interface CrossFirmProposal {
  originFirmId: string;
  originMass: number;
  targetFirmId: string;
  targetMass: number;
  action: ProposedAction;
}

export interface CrossFirmResult extends ConstraintResult {
  deformation: CollisionDeformation;
  originDeformationApplied: number;
  targetDeformationApplied: number;
}

export function evaluateCrossFirmAction(
  proposal: CrossFirmProposal,
  originGodVector: GodVector,
  originTitanMatrix: TitanMatrix,
  targetTitanMatrix: TitanMatrix
): CrossFirmResult {
  // STEP 1: God vector already generated the proposal (input)
  
  // STEP 2: Internal Titan constraints evaluate FIRST
  const internalResult = evaluateAction(proposal.action, originGodVector, originTitanMatrix);
  
  // STEP 3: If blocked → TERMINATE (no mass math runs)
  if (!internalResult.allowed) {
    return {
      ...internalResult,
      deformation: {
        firmA: proposal.originFirmId,
        firmB: proposal.targetFirmId,
        deformationA: 0,
        deformationB: 0
      },
      originDeformationApplied: 0,
      targetDeformationApplied: 0
    };
  }
  
  // STEP 4: Cross-firm collision - apply mass deformation
  // Smaller mass deforms more. Always.
  const deformation = calculateCollisionDeformation(
    proposal.originMass,
    proposal.targetMass,
    proposal.originFirmId,
    proposal.targetFirmId
  );
  
  // Apply deformation to intensity
  // Origin firm absorbs target's relative mass
  const deformedIntensity = internalResult.modifiedIntensity * (1 - deformation.deformationA * 0.5);
  
  // Check if target firm's Titan constraints also block
  // (Modified action still needs to pass target's constraints)
  const modifiedAction: ProposedAction = {
    ...proposal.action,
    intensity: deformedIntensity
  };
  
  const targetResult = evaluateAction(modifiedAction, originGodVector, targetTitanMatrix);
  
  if (!targetResult.allowed) {
    // Target firm blocked - origin absorbs the full collision
    return {
      ...targetResult,
      deformation,
      originDeformationApplied: deformation.deformationA,
      targetDeformationApplied: 0
    };
  }
  
  // Both firms allow - action proceeds with deformation applied
  return {
    actionId: proposal.action.id,
    allowed: true,
    effect: targetResult.effect || internalResult.effect,
    titanFunction: targetResult.titanFunction || internalResult.titanFunction,
    modifiedIntensity: deformedIntensity,
    delay: internalResult.delay + targetResult.delay,
    hiddenReason: `Cross-firm action with deformation: origin=${deformation.deformationA.toFixed(3)}, target=${deformation.deformationB.toFixed(3)}`,
    visibleReason: targetResult.visibleReason,
    deformation,
    originDeformationApplied: deformation.deformationA,
    targetDeformationApplied: deformation.deformationB
  };
}
