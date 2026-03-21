/**
 * CANONICAL MYTHOLOGY SCHEMAS
 * 
 * Two-layer architecture:
 * - GOD LAYER: Operational executives (10 roles per firm)
 * - TITAN LAYER: Custodial constraints (5 roles per firm)
 * 
 * All 5 firms have identical functional structure.
 * Differences are numeric (values) and historical (scars).
 * 
 * INVARIANTS:
 * - Gods are AI agents with behavioral vectors
 * - Titans are constraint evaluators with threshold matrices
 * - Gods fight sideways (each other), Titans decide vertically (outcomes)
 * - No mythology ever exposed to players
 */

export type MythologicalFrame = 'GREEK' | 'ROMAN' | 'NORSE' | 'JAPANESE' | 'CHINESE';

export type RealWorldAnalog = 'BLACKROCK' | 'VANGUARD' | 'JPMORGAN' | 'FIDELITY' | 'STATE_STREET';

export type GodFunction =
  | 'SOVEREIGN_AUTHORITY'
  | 'STRATEGIC_INTELLIGENCE'
  | 'EXECUTION_FORCE'
  | 'TRANSMISSION_SYSTEMS'
  | 'RISK_DRAG'
  | 'FORESIGHT_WARNING'
  | 'CONSEQUENCE_ENFORCEMENT'
  | 'NARRATIVE_OPTICS'
  | 'WEALTH_GROWTH'
  | 'DEATH_RESET';

export type TitanFunction =
  | 'CONTINUITY'
  | 'TIMING'
  | 'DELAY'
  | 'IRREVERSIBILITY'
  | 'CLEARING';

export interface GodVector {
  authority_claim: number;
  aggression: number;
  patience: number;
  foresight: number;
  execution_bias: number;
  narrative_bias: number;
  risk_tolerance: number;
  adaptability: number;
}

export interface TitanMatrix {
  continuity_threshold: number;
  timing_window: number;
  delay_floor: number;
  irreversibility_gate: number;
  clearing_reserve: number;
}

export interface GodRole {
  function: GodFunction;
  humanName: string;
  title: string;
  mythologicalArchetype: string;
  vector: GodVector;
  operationalPurpose: string;
  failureMode: string;
  historicalScars: string[];
}

export interface TitanRole {
  function: TitanFunction;
  humanName: string;
  title: string;
  house: string;
  mythologicalArchetype: string;
  constraintEnforced: string;
  speechPatterns: string[];
  behavioralFlavor: string;
}

// ═══════════════════════════════════════════════════════════════════════════
// FIRM MASS PARAMETERS (H = C × S × I × R)
// Mass creates curvature, NOT advantage. Higher H = slower response, greater absorption.
// These are ORTHOGONAL dimensions - must NOT be normalized, collapsed, or merged.
// ═══════════════════════════════════════════════════════════════════════════
export interface FirmMassParameters {
  // C — Capital Permanence (0.50–1.50)
  // How much of the firm's capital cannot leave quickly without damage
  // High C = capital resists motion, Low C = capital sloshes
  capitalPermanence: number;
  
  // S — Structural Depth (0.70–1.40)
  // How many independent systems must agree before the firm can change direction
  // High S = direction changes propagate slowly, Low S = structure flexes quickly
  structuralDepth: number;
  
  // I — Institutional Memory (0.60–1.30)
  // How much past action constrains present choice
  // High I = past never dies, Low I = firm forgets quickly
  institutionalMemory: number;
  
  // R — Regulatory/Sovereign Entanglement (0.80–1.50)
  // How embedded the firm is in state, legal, and systemic frameworks
  // High R = firm cannot be allowed to move freely, Low R = firm can be cut loose
  regulatoryEntanglement: number;
}

export interface FirmSchema {
  id: string;
  name: string;
  shortName: string;
  frame: MythologicalFrame;
  realWorldAnalog: RealWorldAnalog;
  founded: number;
  headquarters: string;
  aum: string;
  
  // Firm Mass (H = C × S × I × R) - creates curvature, not advantage
  massParameters: FirmMassParameters;
  
  gods: GodRole[];
  titans: TitanRole[];
  titanMatrix: TitanMatrix;
  
  firmBehavioralFlavor: string;
  phraseEndingEverything: string;
}

// ═══════════════════════════════════════════════════════════════════════════
// FIRM MASS CALCULATION
// H creates curvature, not advantage. Higher H = slower response, greater absorption.
// Mass NEVER bypasses Titans. Mass NEVER increases returns. Think gravity, not strength.
// ═══════════════════════════════════════════════════════════════════════════
export function calculateFirmMass(params: FirmMassParameters): number {
  return params.capitalPermanence * params.structuralDepth * 
         params.institutionalMemory * params.regulatoryEntanglement;
}

// ═══════════════════════════════════════════════════════════════════════════
// ASYMMETRIC COLLISION MATH
// When two firms interact, smaller mass deforms more. Always.
// Helios barely notices boutiques. Boutiques shatter against Helios.
// ═══════════════════════════════════════════════════════════════════════════
export interface CollisionDeformation {
  firmA: string;
  firmB: string;
  deformationA: number;  // Applied to firm A (0-1)
  deformationB: number;  // Applied to firm B (0-1)
}

export function calculateCollisionDeformation(
  massA: number, 
  massB: number,
  firmIdA: string,
  firmIdB: string
): CollisionDeformation {
  const totalMass = massA + massB;
  if (totalMass === 0) {
    return { firmA: firmIdA, firmB: firmIdB, deformationA: 0.5, deformationB: 0.5 };
  }
  
  // Smaller mass absorbs more deformation
  // deformation_applied_to_A = H_B / (H_A + H_B)
  // deformation_applied_to_B = H_A / (H_A + H_B)
  return {
    firmA: firmIdA,
    firmB: firmIdB,
    deformationA: massB / totalMass,  // Firm A absorbs B's relative mass
    deformationB: massA / totalMass   // Firm B absorbs A's relative mass
  };
}

export const GOD_FUNCTION_DESCRIPTIONS: Record<GodFunction, { purpose: string; baseline: string }> = {
  SOVEREIGN_AUTHORITY: {
    purpose: 'Final decision under ambiguity; absorbs blame',
    baseline: 'Zeus-function'
  },
  STRATEGIC_INTELLIGENCE: {
    purpose: 'Long-horizon planning, boundary sensing',
    baseline: 'Athena-function'
  },
  EXECUTION_FORCE: {
    purpose: 'Forceful action, visible failure',
    baseline: 'Ares-function'
  },
  TRANSMISSION_SYSTEMS: {
    purpose: 'Information flow, speed, signaling',
    baseline: 'Hermes-function'
  },
  RISK_DRAG: {
    purpose: 'Slowdown, erosion, inevitability',
    baseline: 'Chronos-echo'
  },
  FORESIGHT_WARNING: {
    purpose: 'Early signals ignored until late',
    baseline: 'Cassandra-function'
  },
  CONSEQUENCE_ENFORCEMENT: {
    purpose: 'Punishment after breach',
    baseline: 'Nemesis-function'
  },
  NARRATIVE_OPTICS: {
    purpose: 'Market story, legitimacy framing',
    baseline: 'Apollo-function'
  },
  WEALTH_GROWTH: {
    purpose: 'Growth, abundance, material cycles',
    baseline: 'Demeter-function'
  },
  DEATH_RESET: {
    purpose: 'Capital death, forgetting, cleansing',
    baseline: 'Nyx-function'
  }
};

export const TITAN_FUNCTION_DESCRIPTIONS: Record<TitanFunction, { constraint: string; effect: string }> = {
  CONTINUITY: {
    constraint: 'How much legitimacy loss allowed',
    effect: 'Contracts outlive rulers'
  },
  TIMING: {
    constraint: 'How narrow correct entry window is',
    effect: 'Entry after noise'
  },
  DELAY: {
    constraint: 'Minimum reaction time',
    effect: 'Urgency suppressed'
  },
  IRREVERSIBILITY: {
    constraint: 'Action point-of-no-return',
    effect: 'Some actions cannot be undone'
  },
  CLEARING: {
    constraint: 'Capital held inert',
    effect: 'Stability through non-action'
  }
};

export const BASELINE_GOD_VECTORS: Record<GodFunction, GodVector> = {
  SOVEREIGN_AUTHORITY: {
    authority_claim: 0.95,
    aggression: 0.70,
    patience: 0.30,
    foresight: 0.85,
    execution_bias: 0.60,
    narrative_bias: 0.50,
    risk_tolerance: 0.75,
    adaptability: 0.40
  },
  STRATEGIC_INTELLIGENCE: {
    authority_claim: 0.40,
    aggression: 0.20,
    patience: 0.75,
    foresight: 0.95,
    execution_bias: 0.25,
    narrative_bias: 0.55,
    risk_tolerance: 0.30,
    adaptability: 0.70
  },
  EXECUTION_FORCE: {
    authority_claim: 0.35,
    aggression: 0.95,
    patience: 0.10,
    foresight: 0.25,
    execution_bias: 0.95,
    narrative_bias: 0.20,
    risk_tolerance: 0.90,
    adaptability: 0.30
  },
  TRANSMISSION_SYSTEMS: {
    authority_claim: 0.20,
    aggression: 0.30,
    patience: 0.60,
    foresight: 0.70,
    execution_bias: 0.40,
    narrative_bias: 0.85,
    risk_tolerance: 0.50,
    adaptability: 0.85
  },
  RISK_DRAG: {
    authority_claim: 0.30,
    aggression: 0.05,
    patience: 0.95,
    foresight: 0.80,
    execution_bias: 0.05,
    narrative_bias: 0.40,
    risk_tolerance: 0.10,
    adaptability: 0.60
  },
  FORESIGHT_WARNING: {
    authority_claim: 0.10,
    aggression: 0.05,
    patience: 0.85,
    foresight: 1.00,
    execution_bias: 0.10,
    narrative_bias: 0.60,
    risk_tolerance: 0.20,
    adaptability: 0.90
  },
  CONSEQUENCE_ENFORCEMENT: {
    authority_claim: 0.80,
    aggression: 0.65,
    patience: 0.40,
    foresight: 0.60,
    execution_bias: 0.55,
    narrative_bias: 0.30,
    risk_tolerance: 0.25,
    adaptability: 0.50
  },
  NARRATIVE_OPTICS: {
    authority_claim: 0.25,
    aggression: 0.15,
    patience: 0.65,
    foresight: 0.55,
    execution_bias: 0.20,
    narrative_bias: 0.95,
    risk_tolerance: 0.35,
    adaptability: 0.75
  },
  WEALTH_GROWTH: {
    authority_claim: 0.30,
    aggression: 0.40,
    patience: 0.70,
    foresight: 0.65,
    execution_bias: 0.45,
    narrative_bias: 0.55,
    risk_tolerance: 0.50,
    adaptability: 0.65
  },
  DEATH_RESET: {
    authority_claim: 0.85,
    aggression: 0.20,
    patience: 0.90,
    foresight: 0.75,
    execution_bias: 0.15,
    narrative_bias: 0.10,
    risk_tolerance: 0.05,
    adaptability: 0.40
  }
};
