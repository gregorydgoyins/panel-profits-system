/**
 * THEMATIC DERIVATIVE ENGINE (CLASS A & B)
 * 
 * CLASS A - Retrospective Derivatives (look backward, decay applies):
 * - Characters, Teams, Locations, Gadgets
 * - Formula: Σ(Issue_TSP × ParticipationWeight) × ClassMultiplier × Relevance(t)
 * - Settlement: Cash P&L only
 * 
 * CLASS B - Prospective Derivatives (look forward):
 * - Creators
 * - Formula: TFV_adjusted = TFV_base × (1 + CreatorImpact)
 * - CreatorImpact = CareerTier × Consistency × RoleWeight × Dampening
 * - Caps: -0.30 ≤ NetCreatorImpact ≤ +0.30
 * 
 * CORE AXIOM: Derivatives NEVER touch TFV/WAV directly. They only read TSP.
 */

import pricingConfig from './pricing_config.json';

export type ThematicDerivativeType = 'character' | 'team' | 'location' | 'gadget' | 'creator';

export type CharacterSubclass = 'hero' | 'villain' | 'sidekick' | 'henchman' | 'civilian';
export type TeamSubclass = 'superteam' | 'villain_team' | 'organization';
export type LocationSubclass = 'city' | 'realm' | 'base';
export type GadgetSubclass = 'tech' | 'armor' | 'tool' | 'weapon';
export type CreatorSubclass = 'writer' | 'artist' | 'co_lead' | 'cover_only' | 'editor';

export type CharacterClass = 'franchise_icon' | 'core' | 'secondary' | 'niche' | 'obscure';
export type LocationClass = 'iconic' | 'recurring' | 'generic';
export type GadgetClass = 'iconic' | 'signature' | 'disposable';
export type CreatorTier = 'legendary' | 'elite' | 'proven' | 'journeyman' | 'unproven';

export interface IssueExposure {
  issueId: string;
  issueTSP: number;
  participationWeight: number;
}

export interface ThematicDerivativeInput {
  derivativeId: string;
  derivativeType: ThematicDerivativeType;
  subclass: string;
  classLevel: string;
  issueExposures: IssueExposure[];
  initialRelevance?: number;
  weeksActive?: number;
}

export interface DerivativeIndexResult {
  derivativeId: string;
  derivativeType: ThematicDerivativeType;
  indexValue: number;
  relevance: number;
  decayRate: number;
  weeksToFloor: number;
  settlementType: 'cash_pnl';
  riskLabel: string;
  secondaryTags: string[];
  breakdown: {
    baseValue: number;
    classMultiplier: number;
    relevanceMultiplier: number;
    exposureCount: number;
  };
}

const DECAY_CONSTANTS = (pricingConfig as any).decay_constants;
const PARTICIPATION_WEIGHTS = (pricingConfig as any).participation_weights;
const CLASS_MULTIPLIERS = (pricingConfig as any).class_multipliers;
const CRASH_HAIRCUTS = (pricingConfig as any).crash_haircuts;

if (!DECAY_CONSTANTS || !PARTICIPATION_WEIGHTS || !CLASS_MULTIPLIERS || !CRASH_HAIRCUTS) {
  throw new Error('CONSERVATION VIOLATION: Required pricing_config.json sections missing. Cannot compute derivatives without canonical config.');
}

const DECAY_FLOOR = DECAY_CONSTANTS._decay_floor;
if (DECAY_FLOOR === undefined) {
  throw new Error('CONSERVATION VIOLATION: Missing _decay_floor in decay_constants. Cannot compute derivative relevance without canonical floor.');
}

export function getDecayLambda(derivativeType: ThematicDerivativeType, classLevel: string): number {
  const typeConfig = DECAY_CONSTANTS[derivativeType];
  if (!typeConfig) {
    throw new Error(`CONSERVATION VIOLATION: Missing decay_constants for derivative type: ${derivativeType}`);
  }
  const lambda = typeConfig[classLevel];
  if (lambda === undefined) {
    throw new Error(`CONSERVATION VIOLATION: Missing decay lambda for ${derivativeType}.${classLevel}`);
  }
  return lambda;
}

export function calculateRelevance(
  initialRelevance: number,
  weeksActive: number,
  decayLambda: number
): number {
  const decayed = initialRelevance * Math.exp(-decayLambda * weeksActive);
  return Math.max(DECAY_FLOOR, decayed);
}

export function weeksToDecayFloor(
  currentRelevance: number,
  decayLambda: number
): number {
  if (decayLambda <= 0) return Infinity;
  if (currentRelevance <= DECAY_FLOOR) return 0;
  return Math.log(currentRelevance / DECAY_FLOOR) / decayLambda;
}

export function getClassMultiplier(derivativeType: ThematicDerivativeType, classLevel: string): number {
  const typeConfig = CLASS_MULTIPLIERS[derivativeType];
  if (!typeConfig) {
    throw new Error(`CONSERVATION VIOLATION: Missing class_multipliers for derivative type: ${derivativeType}`);
  }
  const multiplier = typeConfig[classLevel];
  if (multiplier === undefined) {
    throw new Error(`CONSERVATION VIOLATION: Missing class multiplier for ${derivativeType}.${classLevel}`);
  }
  return multiplier;
}

export function getParticipationWeight(derivativeType: ThematicDerivativeType, participationType: string): number {
  const typeConfig = PARTICIPATION_WEIGHTS[derivativeType];
  if (!typeConfig) {
    throw new Error(`CONSERVATION VIOLATION: Missing participation_weights for derivative type: ${derivativeType}`);
  }
  const weight = typeConfig[participationType];
  if (weight === undefined) {
    throw new Error(`CONSERVATION VIOLATION: Missing participation weight for ${derivativeType}.${participationType}`);
  }
  return weight;
}

export function getCrashHaircut(derivativeType: ThematicDerivativeType): number {
  const haircut = CRASH_HAIRCUTS[derivativeType];
  if (haircut === undefined) {
    throw new Error(`CONSERVATION VIOLATION: Missing crash_haircut for derivative type: ${derivativeType}`);
  }
  return haircut;
}

export function calculateClassADerivativeIndex(input: ThematicDerivativeInput): DerivativeIndexResult {
  const {
    derivativeId,
    derivativeType,
    subclass,
    classLevel,
    issueExposures,
    initialRelevance = 1.0,
    weeksActive = 0
  } = input;

  const baseValue = issueExposures.reduce((sum, exposure) => {
    return sum + (exposure.issueTSP * exposure.participationWeight);
  }, 0);

  const classMultiplier = getClassMultiplier(derivativeType, classLevel);

  const decayLambda = getDecayLambda(derivativeType, classLevel);
  const relevance = calculateRelevance(initialRelevance, weeksActive, decayLambda);

  const indexValue = baseValue * classMultiplier * relevance;

  const weeksRemaining = weeksToDecayFloor(relevance, decayLambda);

  const secondaryTags: string[] = ['cash_settled'];
  if (decayLambda > 0) secondaryTags.push('time_decaying');
  if (relevance < 0.5) secondaryTags.push('crisis_sensitive');

  return {
    derivativeId,
    derivativeType,
    indexValue: Math.max(0, indexValue),
    relevance,
    decayRate: decayLambda,
    weeksToFloor: weeksRemaining,
    settlementType: 'cash_pnl',
    riskLabel: 'narrative_volatility',
    secondaryTags,
    breakdown: {
      baseValue,
      classMultiplier,
      relevanceMultiplier: relevance,
      exposureCount: issueExposures.length
    }
  };
}

export interface TeamDerivativeInput {
  teamId: string;
  teamName: string;
  subclass: TeamSubclass;
  memberCharacterIndices: { characterId: string; indexValue: number }[];
  cohesionFactor?: number;
  weeksActive?: number;
}

export function getTeamCohesionMultiplier(subclass: TeamSubclass): number {
  const cohesionMultipliers: Record<TeamSubclass, number> = {
    superteam: 1.2,
    villain_team: 1.1,
    organization: 1.0
  };
  const multiplier = cohesionMultipliers[subclass];
  if (multiplier === undefined) {
    throw new Error(`CONSERVATION VIOLATION: Unknown team subclass: ${subclass}`);
  }
  return multiplier;
}

export function getTeamDecayLambda(teamClass: 'iconic' | 'recurring' | 'one_off' = 'recurring'): number {
  const teamDecay = DECAY_CONSTANTS.location;
  if (!teamDecay) {
    throw new Error('CONSERVATION VIOLATION: Missing decay_constants for team (uses location config)');
  }
  const lambda = teamDecay[teamClass];
  if (lambda === undefined) {
    throw new Error(`CONSERVATION VIOLATION: Missing decay lambda for team.${teamClass}`);
  }
  return lambda;
}

export function calculateTeamDerivativeIndex(input: TeamDerivativeInput): DerivativeIndexResult {
  const {
    teamId,
    teamName,
    subclass,
    memberCharacterIndices,
    cohesionFactor = 1.0,
    weeksActive = 0
  } = input;

  const blendedCharacterValue = memberCharacterIndices.reduce((sum, member) => {
    return sum + member.indexValue;
  }, 0);

  const cohesionMultiplier = getTeamCohesionMultiplier(subclass);
  const effectiveCohesion = cohesionFactor * cohesionMultiplier;

  const decayLambda = getTeamDecayLambda('recurring');
  const relevance = calculateRelevance(1.0, weeksActive, decayLambda);

  const indexValue = blendedCharacterValue * effectiveCohesion * relevance;

  return {
    derivativeId: teamId,
    derivativeType: 'team',
    indexValue: Math.max(0, indexValue),
    relevance,
    decayRate: decayLambda,
    weeksToFloor: weeksToDecayFloor(relevance, decayLambda),
    settlementType: 'cash_pnl',
    riskLabel: 'narrative_volatility',
    secondaryTags: ['cash_settled', 'time_decaying'],
    breakdown: {
      baseValue: blendedCharacterValue,
      classMultiplier: effectiveCohesion,
      relevanceMultiplier: relevance,
      exposureCount: memberCharacterIndices.length
    }
  };
}

export interface CreatorDerivativeInput {
  creatorId: string;
  creatorName: string;
  subclass: CreatorSubclass;
  careerTier: CreatorTier;
  issueContributions: { issueId: string; issueTSP: number; roleWeight: number }[];
  consistencyFactor?: number;
  performanceDamage?: number;
  reputationPenalty?: number;
}

export interface CreatorIndexResult {
  creatorId: string;
  indexValue: number;
  creatorImpactMultiplier: number;
  netCreatorImpact: number;
  canInfluenceFutureTFV: boolean;
  settlementType: 'cash_pnl';
  breakdown: {
    baseContribution: number;
    careerTierMultiplier: number;
    consistencyFactor: number;
    dampening: number;
    performancePenalty: number;
    reputationPenalty: number;
    grossImpact: number;
    netImpact: number;
  };
}

const CAREER_TIER_MULTIPLIERS: Record<CreatorTier, number> = {
  legendary: 0.25,
  elite: 0.18,
  proven: 0.12,
  journeyman: 0.06,
  unproven: 0.00
};

const ROLE_WEIGHTS: Record<CreatorSubclass, number> = {
  writer: 1.0,
  artist: 1.0,
  co_lead: 0.75,
  cover_only: 0.25,
  editor: 0.4
};

const CREATOR_DAMPENING = 0.6;
const CREATOR_IMPACT_BOUNDS = { min: -0.30, max: 0.30 };

export function calculateCreatorIndex(input: CreatorDerivativeInput): CreatorIndexResult {
  const {
    creatorId,
    creatorName,
    subclass,
    careerTier,
    issueContributions,
    consistencyFactor = 1.0,
    performanceDamage = 0,
    reputationPenalty = 0
  } = input;

  const baseContribution = issueContributions.reduce((sum, contrib) => {
    return sum + (contrib.issueTSP * contrib.roleWeight);
  }, 0);

  const careerTierMultiplier = CAREER_TIER_MULTIPLIERS[careerTier];
  const roleWeight = ROLE_WEIGHTS[subclass];
  const clampedConsistency = Math.min(1.0, Math.max(0, consistencyFactor));

  const grossImpact = careerTierMultiplier * clampedConsistency * roleWeight * CREATOR_DAMPENING;

  const netImpact = Math.max(
    CREATOR_IMPACT_BOUNDS.min,
    Math.min(CREATOR_IMPACT_BOUNDS.max, grossImpact - performanceDamage - reputationPenalty)
  );

  const creatorImpactMultiplier = 1 + netImpact;

  const indexValue = baseContribution * creatorImpactMultiplier;

  return {
    creatorId,
    indexValue: Math.max(0, indexValue),
    creatorImpactMultiplier,
    netCreatorImpact: netImpact,
    canInfluenceFutureTFV: true,
    settlementType: 'cash_pnl',
    breakdown: {
      baseContribution,
      careerTierMultiplier,
      consistencyFactor: clampedConsistency,
      dampening: CREATOR_DAMPENING,
      performancePenalty: performanceDamage,
      reputationPenalty,
      grossImpact,
      netImpact
    }
  };
}

export function applyCreatorToFutureTFV(baseTFV: number, creatorImpact: number): number {
  const clampedImpact = Math.max(
    CREATOR_IMPACT_BOUNDS.min,
    Math.min(CREATOR_IMPACT_BOUNDS.max, creatorImpact)
  );
  return baseTFV * (1 + clampedImpact);
}

export interface CrashHaircut {
  derivativeType: ThematicDerivativeType;
  haircutPercent: number;
  settlementValue: number;
  originalValue: number;
}

export function applyCrashHaircut(
  derivativeType: ThematicDerivativeType,
  currentIndexValue: number
): CrashHaircut {
  const haircutPercent = getCrashHaircut(derivativeType);
  const settlementValue = currentIndexValue * (1 - haircutPercent);
  
  return {
    derivativeType,
    haircutPercent,
    settlementValue,
    originalValue: currentIndexValue
  };
}

export function isAtDecayFloor(relevance: number): boolean {
  return relevance <= DECAY_FLOOR + 0.01;
}

export function canResetDecay(
  currentRelevance: number,
  hasNewIssueWAV: boolean,
  hasMediaTrigger: boolean,
  hasCreatorInvolvement: boolean
): boolean {
  if (currentRelevance >= 0.9) return false;
  return hasNewIssueWAV || hasMediaTrigger || hasCreatorInvolvement;
}

export function calculateDecayReset(
  currentRelevance: number,
  initialRelevance: number
): number {
  return Math.max(currentRelevance, 0.6 * initialRelevance);
}
