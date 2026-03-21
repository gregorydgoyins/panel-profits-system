/**
 * VARIANT DYNAMICS MODULE (CANONICAL - LOCKED)
 * 
 * Variants may carry higher per-copy valuations than standard issues,
 * but due to lower liquidity and higher decay, they must NOT dominate
 * issue reference pricing or long-term market influence.
 * 
 * Applied at trade execution time ONLY.
 */

export type VariantType = 
  | 'standard_direct'
  | 'newsstand'
  | 'retailer_incentive'
  | 'convention_expo'
  | 'foreign_edition'
  | 'foil_gimmick'
  | 'sketch_cover'
  | 'virgin_cover'
  | 'ratio_variant'
  | 'store_exclusive'
  | 'second_print'
  | 'facsimile';

export interface VariantDecayConfig {
  annualDecayRate: number;
  liquidityFloor: number;
  description: string;
}

export const VARIANT_DECAY_CURVES: Record<VariantType, VariantDecayConfig> = {
  standard_direct: {
    annualDecayRate: 0.00,
    liquidityFloor: 0.60,
    description: 'Standard direct market copies - no decay',
  },
  newsstand: {
    annualDecayRate: 0.01,
    liquidityFloor: 0.55,
    description: 'Newsstand editions - slight decay over decades',
  },
  retailer_incentive: {
    annualDecayRate: 0.04,
    liquidityFloor: 0.20,
    description: 'Retailer incentive variants (1:25, 1:50, etc.)',
  },
  convention_expo: {
    annualDecayRate: 0.05,
    liquidityFloor: 0.15,
    description: 'Convention and expo exclusives',
  },
  foreign_edition: {
    annualDecayRate: 0.03,
    liquidityFloor: 0.25,
    description: 'UK Pence, Australian dollar, etc.',
  },
  foil_gimmick: {
    annualDecayRate: 0.06,
    liquidityFloor: 0.10,
    description: 'Foil covers, chromium, holograms, die-cuts',
  },
  sketch_cover: {
    annualDecayRate: 0.03,
    liquidityFloor: 0.25,
    description: 'Blank sketch covers',
  },
  virgin_cover: {
    annualDecayRate: 0.04,
    liquidityFloor: 0.20,
    description: 'Logo-free virgin cover variants',
  },
  ratio_variant: {
    annualDecayRate: 0.04,
    liquidityFloor: 0.20,
    description: 'High-ratio variants (1:100, 1:500)',
  },
  store_exclusive: {
    annualDecayRate: 0.05,
    liquidityFloor: 0.15,
    description: 'Store exclusive covers',
  },
  second_print: {
    annualDecayRate: 0.02,
    liquidityFloor: 0.35,
    description: 'Second and subsequent printings',
  },
  facsimile: {
    annualDecayRate: 0.02,
    liquidityFloor: 0.30,
    description: 'Facsimile/reprint editions',
  },
};

export function calculateEffectiveLiquidity(
  baseLiquidity: number,
  variantType: VariantType,
  yearsOld: number
): number {
  const config = VARIANT_DECAY_CURVES[variantType];
  const decayFactor = Math.pow(1 - config.annualDecayRate, yearsOld);
  const decayedLiquidity = baseLiquidity * decayFactor;
  return Math.max(config.liquidityFloor, decayedLiquidity);
}

export interface VariantSpikeConfig {
  spikeMultiplier: number;
  spikeDurationHoursMin: number;
  spikeDurationHoursMax: number;
}

export const VARIANT_VOLATILITY_SPIKES: Record<VariantType, VariantSpikeConfig> = {
  standard_direct: { spikeMultiplier: 1.00, spikeDurationHoursMin: 0, spikeDurationHoursMax: 0 },
  newsstand: { spikeMultiplier: 1.25, spikeDurationHoursMin: 24, spikeDurationHoursMax: 72 },
  retailer_incentive: { spikeMultiplier: 1.75, spikeDurationHoursMin: 24, spikeDurationHoursMax: 72 },
  convention_expo: { spikeMultiplier: 2.00, spikeDurationHoursMin: 12, spikeDurationHoursMax: 48 },
  foreign_edition: { spikeMultiplier: 1.40, spikeDurationHoursMin: 24, spikeDurationHoursMax: 72 },
  foil_gimmick: { spikeMultiplier: 2.25, spikeDurationHoursMin: 12, spikeDurationHoursMax: 36 },
  sketch_cover: { spikeMultiplier: 1.50, spikeDurationHoursMin: 24, spikeDurationHoursMax: 48 },
  virgin_cover: { spikeMultiplier: 1.60, spikeDurationHoursMin: 24, spikeDurationHoursMax: 48 },
  ratio_variant: { spikeMultiplier: 1.80, spikeDurationHoursMin: 24, spikeDurationHoursMax: 72 },
  store_exclusive: { spikeMultiplier: 1.90, spikeDurationHoursMin: 12, spikeDurationHoursMax: 48 },
  second_print: { spikeMultiplier: 1.20, spikeDurationHoursMin: 24, spikeDurationHoursMax: 48 },
  facsimile: { spikeMultiplier: 1.15, spikeDurationHoursMin: 24, spikeDurationHoursMax: 72 },
};

export interface ActiveSpike {
  variantId: string;
  variantType: VariantType;
  spikeMultiplier: number;
  startTime: Date;
  endTime: Date;
}

export function isSpikeLive(spike: ActiveSpike, currentTime: Date = new Date()): boolean {
  return currentTime >= spike.startTime && currentTime <= spike.endTime;
}

export function getEffectiveVolatility(
  baseVolatility: number,
  variantType: VariantType,
  activeSpike: ActiveSpike | null,
  currentTime: Date = new Date()
): number {
  if (activeSpike && isSpikeLive(activeSpike, currentTime)) {
    return baseVolatility * activeSpike.spikeMultiplier;
  }
  return baseVolatility;
}

export function createVolatilitySpike(
  variantId: string,
  variantType: VariantType,
  startTime: Date = new Date()
): ActiveSpike {
  const config = VARIANT_VOLATILITY_SPIKES[variantType];
  const durationHours = config.spikeDurationHoursMin + 
    Math.random() * (config.spikeDurationHoursMax - config.spikeDurationHoursMin);
  
  const endTime = new Date(startTime.getTime() + durationHours * 60 * 60 * 1000);
  
  return {
    variantId,
    variantType,
    spikeMultiplier: config.spikeMultiplier,
    startTime,
    endTime,
  };
}

export interface ReprintDampeningConfig {
  liquidityReduction: number;
  affectedGrades: string[];
}

export const REPRINT_DAMPENING_EFFECTS: Record<string, ReprintDampeningConfig> = {
  raw_vf_below: {
    liquidityReduction: 0.25,
    affectedGrades: ['RAW VG', 'RAW FN', 'RAW G', 'RAW FR', 'RAW PR'],
  },
  raw_nm: {
    liquidityReduction: 0.15,
    affectedGrades: ['RAW NM'],
  },
  slabbed_mid: {
    liquidityReduction: 0.05,
    affectedGrades: ['CGC 9.4+', 'CBCS 9.4+'],
  },
  slabbed_high: {
    liquidityReduction: 0.00,
    affectedGrades: ['CGC 9.8', 'CGC 9.9', 'CGC 10.0', 'CBCS 9.8'],
  },
  variant_slabs: {
    liquidityReduction: 0.00,
    affectedGrades: [],
  },
};

export function calculateReprintDampening(
  baseLiquidity: number,
  gradeInfo: { company: string; grade?: number; rawCondition?: string },
  hasActiveReprint: boolean
): number {
  if (!hasActiveReprint) return baseLiquidity;
  
  const { company, grade, rawCondition } = gradeInfo;
  
  if (company === 'RAW') {
    if (rawCondition === 'NM') {
      return baseLiquidity * (1 - 0.15);
    }
    return baseLiquidity * (1 - 0.25);
  }
  
  if (grade !== undefined) {
    if (grade >= 9.8) return baseLiquidity;
    if (grade >= 9.4) return baseLiquidity * (1 - 0.05);
    return baseLiquidity * (1 - 0.10);
  }
  
  return baseLiquidity;
}

export interface VariantModifiers {
  effectiveLiquidity: number;
  effectiveVolatility: number;
  variantType: VariantType;
  yearsOld: number;
  hasActiveSpike: boolean;
  hasActiveReprint: boolean;
  decayApplied: number;
  dampeningApplied: number;
}

export function getVariantModifiers(
  baseLiquidity: number,
  baseVolatility: number,
  variantType: VariantType,
  yearsOld: number,
  activeSpike: ActiveSpike | null,
  hasActiveReprint: boolean,
  gradeInfo: { company: string; grade?: number; rawCondition?: string }
): VariantModifiers {
  let effectiveLiquidity = calculateEffectiveLiquidity(baseLiquidity, variantType, yearsOld);
  const preReprintLiquidity = effectiveLiquidity;
  
  effectiveLiquidity = calculateReprintDampening(effectiveLiquidity, gradeInfo, hasActiveReprint);
  const dampeningApplied = preReprintLiquidity - effectiveLiquidity;
  
  const decayApplied = baseLiquidity - preReprintLiquidity;
  
  const effectiveVolatility = getEffectiveVolatility(
    baseVolatility,
    variantType,
    activeSpike
  );
  
  return {
    effectiveLiquidity,
    effectiveVolatility,
    variantType,
    yearsOld,
    hasActiveSpike: activeSpike !== null && isSpikeLive(activeSpike),
    hasActiveReprint,
    decayApplied,
    dampeningApplied,
  };
}

export function parseVariantType(description: string): VariantType {
  const lower = description.toLowerCase();
  
  if (lower.includes('incentive') || lower.includes('1:')) return 'retailer_incentive';
  if (lower.includes('convention') || lower.includes('sdcc') || lower.includes('nycc')) return 'convention_expo';
  if (lower.includes('newsstand')) return 'newsstand';
  if (lower.includes('foil') || lower.includes('chromium') || lower.includes('hologram')) return 'foil_gimmick';
  if (lower.includes('virgin')) return 'virgin_cover';
  if (lower.includes('sketch') || lower.includes('blank')) return 'sketch_cover';
  if (lower.includes('store exclusive') || lower.includes('exclusive')) return 'store_exclusive';
  if (lower.includes('second print') || lower.includes('2nd print')) return 'second_print';
  if (lower.includes('facsimile') || lower.includes('reprint')) return 'facsimile';
  if (lower.includes('uk') || lower.includes('pence') || lower.includes('australian')) return 'foreign_edition';
  if (lower.match(/1:\d+/)) return 'ratio_variant';
  
  return 'standard_direct';
}
