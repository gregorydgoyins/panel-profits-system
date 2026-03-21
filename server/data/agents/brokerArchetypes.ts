export type BrokerArchetype = 
  | 'RELATIONSHIP'
  | 'HUNTER'
  | 'STRATEGIST'
  | 'CARETAKER'
  | 'MISFIT';

export type ExperienceLevel = 'junior' | 'mid' | 'senior' | 'elite';

export interface BrokerArchetypeDefinition {
  archetype: BrokerArchetype;
  label: string;
  description: string;
  clientCapacityRange: [number, number];
  commissionSensitivityRange: [number, number];
  stressToleranceRange: [number, number];
  preferredClientTiers: string[];
  burnoutRisk: number;
}

export const BROKER_ARCHETYPES: Record<BrokerArchetype, BrokerArchetypeDefinition> = {
  RELATIONSHIP: {
    archetype: 'RELATIONSHIP',
    label: 'Relationship Manager',
    description: 'Few clients, deep trust. Long-term book builders.',
    clientCapacityRange: [10, 25],
    commissionSensitivityRange: [0.20, 0.40],
    stressToleranceRange: [0.50, 0.75],
    preferredClientTiers: ['C4', 'C5', 'C6', 'C7'],
    burnoutRisk: 0.15
  },
  HUNTER: {
    archetype: 'HUNTER',
    label: 'Hunter',
    description: 'Aggressive acquisition, burnout-prone. Volume over depth.',
    clientCapacityRange: [30, 50],
    commissionSensitivityRange: [0.70, 0.95],
    stressToleranceRange: [0.30, 0.55],
    preferredClientTiers: ['C1', 'C2', 'C3'],
    burnoutRisk: 0.45
  },
  STRATEGIST: {
    archetype: 'STRATEGIST',
    label: 'Strategist',
    description: 'Fewer clients, complex products. Deep expertise.',
    clientCapacityRange: [15, 30],
    commissionSensitivityRange: [0.30, 0.55],
    stressToleranceRange: [0.60, 0.80],
    preferredClientTiers: ['C5', 'C6', 'C7'],
    burnoutRisk: 0.20
  },
  CARETAKER: {
    archetype: 'CARETAKER',
    label: 'Caretaker',
    description: 'Stability focus, low churn books. Inheritance specialists.',
    clientCapacityRange: [20, 35],
    commissionSensitivityRange: [0.15, 0.35],
    stressToleranceRange: [0.70, 0.90],
    preferredClientTiers: ['C3', 'C4', 'C5'],
    burnoutRisk: 0.10
  },
  MISFIT: {
    archetype: 'MISFIT',
    label: 'Misfit',
    description: 'Mismatched, high stress, low fit. Square peg, round hole.',
    clientCapacityRange: [25, 45],
    commissionSensitivityRange: [0.50, 0.75],
    stressToleranceRange: [0.15, 0.40],
    preferredClientTiers: ['C1', 'C2'],
    burnoutRisk: 0.60
  }
};

export const EXPERIENCE_LEVEL_CAPACITY_MULTIPLIER: Record<ExperienceLevel, number> = {
  junior: 0.6,
  mid: 0.85,
  senior: 1.0,
  elite: 1.25
};

export const ALL_ARCHETYPES: BrokerArchetype[] = [
  'RELATIONSHIP',
  'HUNTER',
  'STRATEGIST',
  'CARETAKER',
  'MISFIT'
];

export function getArchetype(archetype: BrokerArchetype): BrokerArchetypeDefinition {
  return BROKER_ARCHETYPES[archetype];
}

const CAPACITY_MIN = 10;
const CAPACITY_MAX = 60;

export function getCapacityForLevel(
  archetype: BrokerArchetype, 
  level: ExperienceLevel
): [number, number] {
  const def = BROKER_ARCHETYPES[archetype];
  const mult = EXPERIENCE_LEVEL_CAPACITY_MULTIPLIER[level];
  const rawMin = Math.round(def.clientCapacityRange[0] * mult);
  const rawMax = Math.round(def.clientCapacityRange[1] * mult);
  return [
    Math.max(CAPACITY_MIN, Math.min(CAPACITY_MAX, rawMin)),
    Math.max(CAPACITY_MIN, Math.min(CAPACITY_MAX, rawMax))
  ];
}
