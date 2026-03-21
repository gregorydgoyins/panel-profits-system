export type ClientPhilosophy = 
  | 'PRESERVER'
  | 'OPPORTUNIST'
  | 'SPECULATOR'
  | 'COLLECTOR'
  | 'YIELD_SEEKER'
  | 'IDEOLOGUE'
  | 'MOMENTUM_CHASER'
  | 'FLIGHT_CAPITAL';

export type AssetClass = 
  | 'GOLDEN_AGE_KEYS'
  | 'SILVER_AGE_KEYS'
  | 'BRONZE_AGE'
  | 'MODERN_AGE'
  | 'COPPER_AGE'
  | 'GRADED_SLABS'
  | 'RAW_BOOKS'
  | 'VARIANT_COVERS'
  | 'SIGNATURES'
  | 'MOVIE_TIED'
  | 'INDIE_KEYS'
  | 'INTERNATIONAL';

export interface PhilosophyDefinition {
  philosophy: ClientPhilosophy;
  label: string;
  description: string;
  riskToleranceRange: [number, number];
  churnPropensityRange: [number, number];
  preferredAssets: AssetClass[];
  volatilityResponse: 'FLEE' | 'HOLD' | 'EXPLOIT';
  narrativeSensitivity: number;
}

export const CLIENT_PHILOSOPHIES: Record<ClientPhilosophy, PhilosophyDefinition> = {
  PRESERVER: {
    philosophy: 'PRESERVER',
    label: 'Preserver',
    description: 'Capital preservation above all. Low churn, low risk, hates volatility.',
    riskToleranceRange: [0.05, 0.20],
    churnPropensityRange: [0.02, 0.10],
    preferredAssets: ['GOLDEN_AGE_KEYS', 'GRADED_SLABS', 'SILVER_AGE_KEYS'],
    volatilityResponse: 'HOLD',
    narrativeSensitivity: 0.2
  },
  OPPORTUNIST: {
    philosophy: 'OPPORTUNIST',
    label: 'Opportunist',
    description: 'Event-driven, medium churn. Waits for dislocations then strikes.',
    riskToleranceRange: [0.30, 0.55],
    churnPropensityRange: [0.15, 0.35],
    preferredAssets: ['MOVIE_TIED', 'MODERN_AGE', 'VARIANT_COVERS'],
    volatilityResponse: 'EXPLOIT',
    narrativeSensitivity: 0.6
  },
  SPECULATOR: {
    philosophy: 'SPECULATOR',
    label: 'Speculator',
    description: 'High churn, volatility-seeking. Lives on the edge.',
    riskToleranceRange: [0.60, 0.90],
    churnPropensityRange: [0.40, 0.70],
    preferredAssets: ['VARIANT_COVERS', 'INDIE_KEYS', 'MODERN_AGE'],
    volatilityResponse: 'EXPLOIT',
    narrativeSensitivity: 0.4
  },
  COLLECTOR: {
    philosophy: 'COLLECTOR',
    label: 'Collector',
    description: 'Asset-faithful, narrative-driven. Buys what they love.',
    riskToleranceRange: [0.20, 0.40],
    churnPropensityRange: [0.05, 0.15],
    preferredAssets: ['GOLDEN_AGE_KEYS', 'SILVER_AGE_KEYS', 'SIGNATURES', 'GRADED_SLABS'],
    volatilityResponse: 'HOLD',
    narrativeSensitivity: 0.9
  },
  YIELD_SEEKER: {
    philosophy: 'YIELD_SEEKER',
    label: 'Yield Seeker',
    description: 'Income-focused, rotation-heavy. Seeks steady returns.',
    riskToleranceRange: [0.25, 0.45],
    churnPropensityRange: [0.25, 0.45],
    preferredAssets: ['GRADED_SLABS', 'BRONZE_AGE', 'COPPER_AGE'],
    volatilityResponse: 'FLEE',
    narrativeSensitivity: 0.3
  },
  IDEOLOGUE: {
    philosophy: 'IDEOLOGUE',
    label: 'Ideologue',
    description: 'Myth/narrative/era loyalist. Deep conviction, low flexibility.',
    riskToleranceRange: [0.35, 0.55],
    churnPropensityRange: [0.08, 0.20],
    preferredAssets: ['GOLDEN_AGE_KEYS', 'SILVER_AGE_KEYS', 'INTERNATIONAL'],
    volatilityResponse: 'HOLD',
    narrativeSensitivity: 1.0
  },
  MOMENTUM_CHASER: {
    philosophy: 'MOMENTUM_CHASER',
    label: 'Momentum Chaser',
    description: 'Late, fast, fragile. Buys peaks, sells bottoms.',
    riskToleranceRange: [0.50, 0.75],
    churnPropensityRange: [0.50, 0.80],
    preferredAssets: ['MOVIE_TIED', 'VARIANT_COVERS', 'MODERN_AGE'],
    volatilityResponse: 'FLEE',
    narrativeSensitivity: 0.7
  },
  FLIGHT_CAPITAL: {
    philosophy: 'FLIGHT_CAPITAL',
    label: 'Flight Capital',
    description: 'Moves instantly on stress. First out the door.',
    riskToleranceRange: [0.10, 0.30],
    churnPropensityRange: [0.60, 0.95],
    preferredAssets: ['GOLDEN_AGE_KEYS', 'GRADED_SLABS', 'INTERNATIONAL'],
    volatilityResponse: 'FLEE',
    narrativeSensitivity: 0.1
  }
};

export const ALL_PHILOSOPHIES: ClientPhilosophy[] = [
  'PRESERVER',
  'OPPORTUNIST',
  'SPECULATOR',
  'COLLECTOR',
  'YIELD_SEEKER',
  'IDEOLOGUE',
  'MOMENTUM_CHASER',
  'FLIGHT_CAPITAL'
];

export function getPhilosophy(philosophy: ClientPhilosophy): PhilosophyDefinition {
  return CLIENT_PHILOSOPHIES[philosophy];
}
