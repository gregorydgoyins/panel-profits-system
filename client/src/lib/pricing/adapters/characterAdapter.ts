import type { CharacterAssetContext, CharacterPricingResult, WeightOutput } from '../types';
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

const CHARACTER_BASE_OUTPUT: Record<string, number> = {
  'a_list': 500000,
  'b_list': 150000,
  'c_list': 50000,
  'villain': 200000,
  'sidekick': 75000,
  'team': 100000,
  'foreign': 40000,
};

const ICONIC_CHARACTERS: Record<string, number> = {
  "spider-man": 8500000,
  "peter parker": 8500000,
  "batman": 9000000,
  "bruce wayne": 9000000,
  "superman": 8000000,
  "iron man": 6500000,
  "wolverine": 5500000,
  "captain america": 5000000,
  "wonder woman": 5500000,
  "thor": 4500000,
  "hulk": 4000000,
  "flash": 3500000,
  "aquaman": 3000000,
  "black panther": 4000000,
  "doctor strange": 3500000,
  "green lantern": 3000000,
  "joker": 7000000,
  "thanos": 5500000,
  "magneto": 4500000,
  "doctor doom": 4000000,
  "lex luthor": 3500000,
  "loki": 4000000,
  "venom": 3500000,
  "deadpool": 5000000,
  "scarlet witch": 3500000,
  "black widow": 2500000,
  "hawkeye": 2000000,
  "ant-man": 2200000,
  "captain marvel": 3000000,
};

const SUBTYPE_SHARES: Record<string, string> = {
  'superhero': 'hero',
  'supervillain': 'villain',
  'antihero': 'antihero',
  'sidekick': 'sidekick',
  'cosmic_entity': 'cosmic_entity',
};

function calculateScarcityFactor(tier: string, subtype: string): { weight: WeightOutput; multiplier: number } {
  let scarcity = 'common';
  if (tier === 'a_list' || subtype === 'cosmic_entity') scarcity = 'rare';
  else if (tier === 'b_list' || subtype === 'supervillain') scarcity = 'uncommon';
  
  const multiplier = SCARCITY_MULTIPLIERS[scarcity] || 1;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { scarcityTier: scarcity, tier, subtype },
      confidence: 0.88,
    },
    multiplier,
  };
}

function calculateDemandFactor(popularity: number, mediaPresence: CharacterAssetContext['mediaPresence']): { weight: WeightOutput; multiplier: number } {
  let demand = 'normal';
  const mediaScore = mediaPresence.movies * 0.3 + mediaPresence.tvShows * 0.15 + mediaPresence.games * 0.1 + mediaPresence.upcomingProjects * 0.5;
  const score = (popularity / 50) + mediaScore;
  
  if (score > 4) demand = 'extreme';
  else if (score > 2.5) demand = 'high';
  else if (score > 1.2) demand = 'moderate';
  
  const multiplier = DEMAND_TIERS[demand] || 1;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { demandTier: demand, popularity, movies: mediaPresence.movies, tvShows: mediaPresence.tvShows },
      confidence: 0.9,
    },
    multiplier,
  };
}

function calculateSignificanceFactor(tier: string, name: string, franchises: string[]): { weight: WeightOutput; multiplier: number } {
  const isIconic = !!ICONIC_CHARACTERS[name.toLowerCase()];
  let significance = 'standard';
  if (isIconic) significance = 'legendary';
  else if (tier === 'a_list') significance = 'classic';
  else if (tier === 'b_list' || franchises.length > 2) significance = 'notable';
  
  const multiplier = SIGNIFICANCE_TIERS[significance] || 1;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { significanceTier: significance, tier, isIconic, franchiseCount: franchises.length },
      confidence: 0.92,
    },
    multiplier,
  };
}

function calculateMomentumFactor(mediaPresence: CharacterAssetContext['mediaPresence'], popularity: number): { weight: WeightOutput; multiplier: number } {
  let momentum = 'stable';
  if (mediaPresence.upcomingProjects > 0) momentum = 'hot';
  if (mediaPresence.upcomingProjects > 2 || popularity > 90) momentum = 'viral';
  else if (popularity > 70) momentum = 'trending';
  
  const multiplier = MOMENTUM_TIERS[momentum] || 1;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { momentumTier: momentum, upcomingProjects: mediaPresence.upcomingProjects, popularity },
      confidence: 0.85,
    },
    multiplier,
  };
}

export function priceCharacter(ctx: CharacterAssetContext): CharacterPricingResult {
  const baseOutput = ICONIC_CHARACTERS[ctx.name.toLowerCase()] || CHARACTER_BASE_OUTPUT[ctx.tier] || 100000;
  
  const scarcity = calculateScarcityFactor(ctx.tier, ctx.subtype);
  const demand = calculateDemandFactor(ctx.popularity, ctx.mediaPresence);
  const significance = calculateSignificanceFactor(ctx.tier, ctx.name, ctx.franchises);
  const momentum = calculateMomentumFactor(ctx.mediaPresence, ctx.popularity);
  const eraMultiplier = getEraMultiplier(ctx.firstAppearanceYear);
  const franchiseMultiplier = getPublisherMultiplier(ctx.publisher);
  
  const conditionMultiplier = ctx.isAlive ? 1 : 0.85;
  const deathPenalty = Math.max(1 - (ctx.deathCount * 0.05), 0.7);
  
  const value = computeAssetValue(baseOutput, {
    scarcity: scarcity.multiplier,
    demand: demand.multiplier,
    significance: significance.multiplier,
    era: eraMultiplier,
    momentum: momentum.multiplier,
    franchise: franchiseMultiplier,
    condition: conditionMultiplier * deathPenalty,
  });
  
  const shareTier = SUBTYPE_SHARES[ctx.subtype] || 'standard';
  const sharesOutstanding = getSharesOutstanding('character', shareTier);
  const sharePrice = computeSharePrice(value, sharesOutstanding);
  
  const totalMultiplier = computeCompositeMultiplier({
    scarcity: scarcity.multiplier,
    demand: demand.multiplier,
    significance: significance.multiplier,
    era: eraMultiplier,
    momentum: momentum.multiplier,
    franchise: franchiseMultiplier,
    condition: conditionMultiplier * deathPenalty,
  });
  
  const mediaBonus = ctx.mediaPresence.upcomingProjects > 0 ? 6 : 0;
  const popularityBonus = ctx.popularity > 80 ? 4 : ctx.popularity > 50 ? 2 : 0;
  const priceChange24h = generatePriceChange(ctx.characterId, mediaBonus + popularityBonus);
  const volume = generateVolume(ctx.characterId, value, 1.5);
  
  return {
    type: 'character',
    fairMarketValue: Math.round(value * 100) / 100,
    sharePrice,
    priceChange24h,
    volume,
    weights: {
      tierValue: scarcity.weight,
      powerLevel: { weight: ctx.powerLevel / 50, breakdown: { powerLevel: ctx.powerLevel }, confidence: 0.8 },
      popularity: demand.weight,
      mediaPresence: momentum.weight,
      firstAppearanceValue: { weight: eraMultiplier, breakdown: { year: ctx.firstAppearanceYear, era: 'calculated' }, confidence: 0.88 },
      franchiseValue: significance.weight,
    },
    totalMultiplier: Math.round(totalMultiplier * 100) / 100,
  };
}
