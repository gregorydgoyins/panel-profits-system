import type { TeamContext, TeamPricingResult, WeightOutput } from '../types';
import {
  getSharesOutstanding,
  getEraMultiplier,
  getPublisherMultiplier,
  computeCompositeMultiplier,
  computeAssetValue,
  computeSharePrice,
  generatePriceChange,
  generateVolume,
  SCARCITY_MULTIPLIERS,
  DEMAND_TIERS,
  SIGNIFICANCE_TIERS,
  MOMENTUM_TIERS,
} from '../multipliers';

const TEAM_BASE_OUTPUT: Record<string, number> = {
  'hero_team': 300000,
  'villain_team': 250000,
  'cosmic_team': 400000,
  'street_level': 150000,
  'covert_ops': 200000,
};

const ICONIC_TEAMS: Record<string, number> = {
  "avengers": 12000000,
  "the avengers": 12000000,
  "x-men": 10000000,
  "the x-men": 10000000,
  "justice league": 11000000,
  "fantastic four": 6500000,
  "guardians of the galaxy": 5500000,
  "teen titans": 4000000,
  "suicide squad": 4500000,
  "thunderbolts": 2500000,
  "defenders": 3000000,
  "eternals": 3500000,
  "inhumans": 2800000,
  "new mutants": 2200000,
  "x-force": 2500000,
  "young avengers": 2000000,
  "sinister six": 3500000,
  "brotherhood of mutants": 2800000,
  "legion of doom": 3000000,
  "illuminati": 3200000,
  "agents of shield": 2200000,
  "s.h.i.e.l.d.": 2500000,
};

const SUBTYPE_SHARES: Record<string, string> = {
  'hero_team': 'standard',
  'villain_team': 'rare',
  'cosmic_team': 'grail',
  'street_level': 'standard',
  'covert_ops': 'rare',
};

function calculateScarcityFactor(subtype: string, memberCount: number): { weight: WeightOutput; multiplier: number } {
  let scarcity = 'common';
  if (subtype === 'cosmic_team') scarcity = 'rare';
  else if (subtype === 'covert_ops' || memberCount < 5) scarcity = 'uncommon';
  
  const multiplier = SCARCITY_MULTIPLIERS[scarcity] || 1;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { scarcityTier: scarcity, subtype, memberCount },
      confidence: 0.85,
    },
    multiplier,
  };
}

function calculateDemandFactor(popularityScore: number, mediaAppearances: number): { weight: WeightOutput; multiplier: number } {
  let demand = 'normal';
  const score = (popularityScore / 40) + (mediaAppearances / 8);
  
  if (score > 4) demand = 'extreme';
  else if (score > 2.5) demand = 'high';
  else if (score > 1.2) demand = 'moderate';
  
  const multiplier = DEMAND_TIERS[demand] || 1;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { demandTier: demand, popularityScore, mediaAppearances },
      confidence: 0.88,
    },
    multiplier,
  };
}

function calculateSignificanceFactor(name: string, franchiseValue: number): { weight: WeightOutput; multiplier: number } {
  const isIconic = !!ICONIC_TEAMS[name.toLowerCase()];
  let significance = 'standard';
  if (isIconic) significance = 'legendary';
  else if (franchiseValue > 80) significance = 'classic';
  else if (franchiseValue > 50) significance = 'notable';
  
  const multiplier = SIGNIFICANCE_TIERS[significance] || 1;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { significanceTier: significance, isIconic, franchiseValue },
      confidence: 0.9,
    },
    multiplier,
  };
}

function calculateMomentumFactor(mediaAppearances: number, eventParticipation: number): { weight: WeightOutput; multiplier: number } {
  let momentum = 'stable';
  const score = mediaAppearances + (eventParticipation / 2);
  
  if (score > 15) momentum = 'viral';
  else if (score > 10) momentum = 'hot';
  else if (score > 5) momentum = 'trending';
  
  const multiplier = MOMENTUM_TIERS[momentum] || 1;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { momentumTier: momentum, mediaAppearances, eventParticipation },
      confidence: 0.83,
    },
    multiplier,
  };
}

export function priceTeam(ctx: TeamContext): TeamPricingResult {
  const baseOutput = ICONIC_TEAMS[ctx.name.toLowerCase()] || TEAM_BASE_OUTPUT[ctx.subtype] || 200000;
  
  const scarcity = calculateScarcityFactor(ctx.subtype, ctx.memberCount);
  const demand = calculateDemandFactor(ctx.popularityScore, ctx.mediaAppearances);
  const significance = calculateSignificanceFactor(ctx.name, ctx.franchiseValue);
  const momentum = calculateMomentumFactor(ctx.mediaAppearances, ctx.eventParticipation);
  const eraMultiplier = getEraMultiplier(ctx.firstAppearanceYear);
  const franchiseMultiplier = getPublisherMultiplier(ctx.publisher);
  
  const factors = {
    scarcity: scarcity.multiplier,
    demand: demand.multiplier,
    significance: significance.multiplier,
    era: eraMultiplier,
    momentum: momentum.multiplier,
    franchise: franchiseMultiplier,
    condition: 1,
  };
  
  const value = computeAssetValue(baseOutput, factors);
  
  const shareTier = SUBTYPE_SHARES[ctx.subtype] || 'standard';
  const sharesOutstanding = getSharesOutstanding('team', shareTier);
  const sharePrice = computeSharePrice(value, sharesOutstanding);
  
  const totalMultiplier = computeCompositeMultiplier(factors);
  
  const popularityBonus = ctx.popularityScore > 80 ? 5 : ctx.popularityScore > 50 ? 2 : 0;
  const priceChange24h = generatePriceChange(ctx.teamId, popularityBonus);
  const volume = generateVolume(ctx.teamId, value, 1.2);
  
  return {
    type: 'team',
    fairMarketValue: Math.round(value * 100) / 100,
    sharePrice,
    priceChange24h,
    volume,
    weights: {
      memberValue: scarcity.weight,
      powerRating: { weight: ctx.powerRating / 50, breakdown: { powerRating: ctx.powerRating }, confidence: 0.8 },
      popularity: demand.weight,
      mediaPresence: momentum.weight,
      franchiseValue: significance.weight,
    },
    totalMultiplier: Math.round(totalMultiplier * 100) / 100,
  };
}
