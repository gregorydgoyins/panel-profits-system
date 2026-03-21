/**
 * VISIBILITY TIER SERVICE
 * 
 * Implements the Partial Invisibility Market Design.
 * Markets are always mechanically real and continuous.
 * Visibility is earned through career progression, never granted.
 * Truth is revealed only after consequence.
 * 
 * Career advancement increases information fidelity, NOT mechanical advantage.
 */

export enum VisibilityTier {
  OUTCOME_ONLY = 'OUTCOME_ONLY',
  SIGNALS = 'SIGNALS',
  PATTERNS = 'PATTERNS',
  AGGREGATED_CAUSES = 'AGGREGATED_CAUSES',
  DESK_LEVEL = 'DESK_LEVEL',
  FIRM_LEVEL = 'FIRM_LEVEL',
  EPOCH_TRUTH = 'EPOCH_TRUTH'
}

export enum CareerTier {
  CLIENT = 'CLIENT',
  ASSOCIATE = 'ASSOCIATE',
  JUNIOR_BROKER = 'JUNIOR_BROKER',
  BROKER = 'BROKER',
  SENIOR_BROKER = 'SENIOR_BROKER',
  DESK_LEAD = 'DESK_LEAD',
  PARTNER = 'PARTNER',
  PRINCIPAL = 'PRINCIPAL',
  TITAN = 'TITAN'
}

const CAREER_TO_VISIBILITY: Record<CareerTier, VisibilityTier> = {
  [CareerTier.CLIENT]: VisibilityTier.OUTCOME_ONLY,
  [CareerTier.ASSOCIATE]: VisibilityTier.SIGNALS,
  [CareerTier.JUNIOR_BROKER]: VisibilityTier.SIGNALS,
  [CareerTier.BROKER]: VisibilityTier.PATTERNS,
  [CareerTier.SENIOR_BROKER]: VisibilityTier.AGGREGATED_CAUSES,
  [CareerTier.DESK_LEAD]: VisibilityTier.DESK_LEVEL,
  [CareerTier.PARTNER]: VisibilityTier.FIRM_LEVEL,
  [CareerTier.PRINCIPAL]: VisibilityTier.EPOCH_TRUTH,
  [CareerTier.TITAN]: VisibilityTier.EPOCH_TRUTH
};

const VISIBILITY_HIERARCHY: VisibilityTier[] = [
  VisibilityTier.OUTCOME_ONLY,
  VisibilityTier.SIGNALS,
  VisibilityTier.PATTERNS,
  VisibilityTier.AGGREGATED_CAUSES,
  VisibilityTier.DESK_LEVEL,
  VisibilityTier.FIRM_LEVEL,
  VisibilityTier.EPOCH_TRUTH
];

export function getVisibilityTier(careerTier: CareerTier): VisibilityTier {
  return CAREER_TO_VISIBILITY[careerTier] ?? VisibilityTier.OUTCOME_ONLY;
}

export function getVisibilityLevel(tier: VisibilityTier): number {
  return VISIBILITY_HIERARCHY.indexOf(tier);
}

export function canSee(userTier: VisibilityTier, requiredTier: VisibilityTier): boolean {
  const userLevel = getVisibilityLevel(userTier);
  const requiredLevel = getVisibilityLevel(requiredTier);
  return userLevel >= requiredLevel;
}

export function canSeeByCareer(careerTier: CareerTier, requiredVisibility: VisibilityTier): boolean {
  const userVisibility = getVisibilityTier(careerTier);
  return canSee(userVisibility, requiredVisibility);
}

export interface VisibilityPermissions {
  canSeePrice: boolean;
  canSeeSlippage: boolean;
  canSeeDelay: boolean;
  canSeeFillQuality: boolean;
  canSeeConfidenceBadge: boolean;
  canSeeDeskIdentity: boolean;
  canSeeLiquiditySource: boolean;
  canSeeBrokerPanic: boolean;
  canSeeArbitrageEdge: boolean;
  canSeeRegulatoryIntent: boolean;
  canSeeTitanEligibility: boolean;
  canSeeStressValues: boolean;
  canSeeFirmAllocation: boolean;
  canSeeEpochCauses: boolean;
}

export function getVisibilityPermissions(careerTier: CareerTier): VisibilityPermissions {
  const tier = getVisibilityTier(careerTier);
  const level = getVisibilityLevel(tier);
  
  return {
    canSeePrice: true,
    canSeeSlippage: true,
    canSeeDelay: true,
    canSeeFillQuality: true,
    canSeeConfidenceBadge: true,
    canSeeDeskIdentity: level >= getVisibilityLevel(VisibilityTier.DESK_LEVEL),
    canSeeLiquiditySource: level >= getVisibilityLevel(VisibilityTier.DESK_LEVEL),
    canSeeBrokerPanic: level >= getVisibilityLevel(VisibilityTier.AGGREGATED_CAUSES),
    canSeeArbitrageEdge: level >= getVisibilityLevel(VisibilityTier.FIRM_LEVEL),
    canSeeRegulatoryIntent: level >= getVisibilityLevel(VisibilityTier.EPOCH_TRUTH),
    canSeeTitanEligibility: level >= getVisibilityLevel(VisibilityTier.EPOCH_TRUTH),
    canSeeStressValues: false,
    canSeeFirmAllocation: level >= getVisibilityLevel(VisibilityTier.FIRM_LEVEL),
    canSeeEpochCauses: level >= getVisibilityLevel(VisibilityTier.EPOCH_TRUTH)
  };
}

export interface CrisisOpacityModifier {
  delayMultiplier: number;
  signalDegradation: number;
  explanationDeferred: boolean;
}

const NORMAL_OPACITY: CrisisOpacityModifier = {
  delayMultiplier: 1.0,
  signalDegradation: 0.0,
  explanationDeferred: false
};

const STRESS_OPACITY: CrisisOpacityModifier = {
  delayMultiplier: 1.5,
  signalDegradation: 0.25,
  explanationDeferred: true
};

const CRISIS_OPACITY: CrisisOpacityModifier = {
  delayMultiplier: 3.0,
  signalDegradation: 0.50,
  explanationDeferred: true
};

const TITAN_EPOCH_OPACITY: CrisisOpacityModifier = {
  delayMultiplier: 5.0,
  signalDegradation: 0.75,
  explanationDeferred: true
};

export type MarketStressLevel = 'NORMAL' | 'STRESS' | 'CRISIS' | 'TITAN_EPOCH';

export function getCrisisOpacity(stressLevel: MarketStressLevel): CrisisOpacityModifier {
  switch (stressLevel) {
    case 'NORMAL': return NORMAL_OPACITY;
    case 'STRESS': return STRESS_OPACITY;
    case 'CRISIS': return CRISIS_OPACITY;
    case 'TITAN_EPOCH': return TITAN_EPOCH_OPACITY;
  }
}

export function getEffectiveVisibility(
  careerTier: CareerTier,
  stressLevel: MarketStressLevel
): {
  permissions: VisibilityPermissions;
  opacity: CrisisOpacityModifier;
  effectiveTier: VisibilityTier;
} {
  const baseTier = getVisibilityTier(careerTier);
  const baseLevel = getVisibilityLevel(baseTier);
  const opacity = getCrisisOpacity(stressLevel);
  
  let effectiveLevel = baseLevel;
  if (stressLevel === 'STRESS') {
    effectiveLevel = Math.max(0, baseLevel - 1);
  } else if (stressLevel === 'CRISIS') {
    effectiveLevel = Math.max(0, baseLevel - 2);
  } else if (stressLevel === 'TITAN_EPOCH') {
    effectiveLevel = Math.max(0, baseLevel - 3);
  }
  
  const effectiveTier = VISIBILITY_HIERARCHY[effectiveLevel];
  
  const permissions: VisibilityPermissions = {
    canSeePrice: true,
    canSeeSlippage: true,
    canSeeDelay: true,
    canSeeFillQuality: true,
    canSeeConfidenceBadge: true,
    canSeeDeskIdentity: effectiveLevel >= getVisibilityLevel(VisibilityTier.DESK_LEVEL),
    canSeeLiquiditySource: effectiveLevel >= getVisibilityLevel(VisibilityTier.DESK_LEVEL),
    canSeeBrokerPanic: effectiveLevel >= getVisibilityLevel(VisibilityTier.AGGREGATED_CAUSES),
    canSeeArbitrageEdge: effectiveLevel >= getVisibilityLevel(VisibilityTier.FIRM_LEVEL),
    canSeeRegulatoryIntent: effectiveLevel >= getVisibilityLevel(VisibilityTier.EPOCH_TRUTH),
    canSeeTitanEligibility: effectiveLevel >= getVisibilityLevel(VisibilityTier.EPOCH_TRUTH),
    canSeeStressValues: false,
    canSeeFirmAllocation: effectiveLevel >= getVisibilityLevel(VisibilityTier.FIRM_LEVEL),
    canSeeEpochCauses: effectiveLevel >= getVisibilityLevel(VisibilityTier.EPOCH_TRUTH)
  };
  
  return { permissions, opacity, effectiveTier };
}

export function getCareerTierFromNumeric(tier: number): CareerTier {
  const tierMap: Record<number, CareerTier> = {
    0: CareerTier.CLIENT,
    1: CareerTier.ASSOCIATE,
    2: CareerTier.JUNIOR_BROKER,
    3: CareerTier.BROKER,
    4: CareerTier.SENIOR_BROKER,
    5: CareerTier.DESK_LEAD,
    6: CareerTier.PARTNER,
    7: CareerTier.PRINCIPAL,
    8: CareerTier.TITAN
  };
  return tierMap[tier] ?? CareerTier.CLIENT;
}

export function getNumericFromCareerTier(tier: CareerTier): number {
  const tierMap: Record<CareerTier, number> = {
    [CareerTier.CLIENT]: 0,
    [CareerTier.ASSOCIATE]: 1,
    [CareerTier.JUNIOR_BROKER]: 2,
    [CareerTier.BROKER]: 3,
    [CareerTier.SENIOR_BROKER]: 4,
    [CareerTier.DESK_LEAD]: 5,
    [CareerTier.PARTNER]: 6,
    [CareerTier.PRINCIPAL]: 7,
    [CareerTier.TITAN]: 8
  };
  return tierMap[tier] ?? 0;
}
