/**
 * HOUSE BIAS MODULE (CANONICAL - LOCKED)
 * 
 * Each House has slab and raw preference coefficients.
 * Bias modifies trade impact ONLY, not asset caps.
 * Preferences create distinct institutional behavior fingerprints.
 * 
 * Bias coefficients must sum to ≤ 1.60 (prevents leverage stacking).
 * All profiles validated: conservative (1.60), balanced (1.60), 
 * disruptor (1.60), endgame (1.60).
 */

export interface HouseBiasProfile {
  slabBias: number;
  rawBias: number;
}

export type HouseArchetype = 
  | 'conservative_core'
  | 'balanced_institutional'
  | 'speculative_disruptor'
  | 'endgame_capital';

export const HOUSE_ARCHETYPE_BIASES: Record<HouseArchetype, HouseBiasProfile> = {
  conservative_core: {
    slabBias: 1.15,
    rawBias: 0.45,
  },
  balanced_institutional: {
    slabBias: 0.80,
    rawBias: 0.80,
  },
  speculative_disruptor: {
    slabBias: 0.55,
    rawBias: 1.05,
  },
  endgame_capital: {
    slabBias: 1.25,
    rawBias: 0.35,
  },
};

export const MAX_COMBINED_BIAS = 1.60;

export function validateBiasProfile(profile: HouseBiasProfile): boolean {
  return (profile.slabBias + profile.rawBias) <= MAX_COMBINED_BIAS;
}

export function getHouseArchetype(houseType: string): HouseArchetype {
  const mapping: Record<string, HouseArchetype> = {
    'indian_core': 'conservative_core',
    'japanese_core': 'balanced_institutional',
    'euro_core': 'balanced_institutional',
    'us_core': 'balanced_institutional',
    'disruptor': 'speculative_disruptor',
    'endgame': 'endgame_capital',
    'regional': 'balanced_institutional',
  };
  
  return mapping[houseType] || 'balanced_institutional';
}

export function getHouseBias(houseType: string): HouseBiasProfile {
  const archetype = getHouseArchetype(houseType);
  return HOUSE_ARCHETYPE_BIASES[archetype];
}

export function applyBiasToTradeImpact(
  baseImpact: number,
  biasProfile: HouseBiasProfile,
  isSlabbed: boolean
): number {
  const bias = isSlabbed ? biasProfile.slabBias : biasProfile.rawBias;
  return baseImpact * bias;
}

export interface HouseBiasModifiers {
  effectiveImpact: number;
  biasApplied: number;
  archetype: HouseArchetype;
  slabBias: number;
  rawBias: number;
  isSlabbed: boolean;
}

export function getHouseBiasModifiers(
  baseImpact: number,
  houseType: string,
  isSlabbed: boolean
): HouseBiasModifiers {
  const archetype = getHouseArchetype(houseType);
  const biasProfile = HOUSE_ARCHETYPE_BIASES[archetype];
  const biasApplied = isSlabbed ? biasProfile.slabBias : biasProfile.rawBias;
  
  return {
    effectiveImpact: baseImpact * biasApplied,
    biasApplied,
    archetype,
    slabBias: biasProfile.slabBias,
    rawBias: biasProfile.rawBias,
    isSlabbed,
  };
}

export const HOUSE_BIAS_PROFILES: Record<string, HouseBiasProfile> = {
  'house_bombay': { slabBias: 1.15, rawBias: 0.45 },
  'house_tokyo': { slabBias: 0.80, rawBias: 0.80 },
  'house_london': { slabBias: 0.90, rawBias: 0.70 },
  'house_nyc': { slabBias: 0.85, rawBias: 0.75 },
  'house_chicago': { slabBias: 0.80, rawBias: 0.80 },
  'house_la': { slabBias: 0.70, rawBias: 0.90 },
  'house_paris': { slabBias: 0.95, rawBias: 0.65 },
  'house_berlin': { slabBias: 0.85, rawBias: 0.75 },
  'house_sydney': { slabBias: 0.75, rawBias: 0.85 },
  'house_toronto': { slabBias: 0.80, rawBias: 0.80 },
  'house_disruptor_alpha': { slabBias: 0.55, rawBias: 1.05 },
  'house_disruptor_omega': { slabBias: 0.50, rawBias: 1.10 },
  'house_endgame': { slabBias: 1.25, rawBias: 0.35 },
};

export function getHouseBiasById(houseId: string): HouseBiasProfile {
  return HOUSE_BIAS_PROFILES[houseId] || { slabBias: 1.00, rawBias: 1.00 };
}
