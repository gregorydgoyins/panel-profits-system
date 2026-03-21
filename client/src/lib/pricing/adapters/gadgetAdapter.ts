import type { GadgetContext, GadgetPricingResult, WeightOutput } from '../types';
import {
  getSharesOutstanding,
  getEraMultiplier,
  getPublisherMultiplier,
  computeCompositeMultiplier,
  computeAssetValue,
  computeSharePrice,
  hashCode,
  generatePriceChange,
  generateVolume,
  SCARCITY_MULTIPLIERS,
  DEMAND_TIERS,
  SIGNIFICANCE_TIERS,
  MOMENTUM_TIERS,
} from '../multipliers';

const GADGET_BASE_OUTPUT: Record<string, number> = {
  'weapon': 50000,
  'armor': 45000,
  'vehicle': 35000,
  'artifact': 75000,
  'technology': 40000,
  'mystical': 80000,
};

const ICONIC_GADGETS: Record<string, number> = {
  "mjolnir": 2500000,
  "thor's hammer": 2500000,
  "captain america's shield": 1800000,
  "vibranium shield": 1800000,
  "infinity gauntlet": 5000000,
  "iron man armor": 1200000,
  "batmobile": 800000,
  "green lantern ring": 1500000,
  "power ring": 1500000,
  "lasso of truth": 750000,
  "web shooters": 400000,
  "adamantium claws": 600000,
  "cosmic cube": 2000000,
  "tesseract": 2000000,
  "stormbreaker": 2200000,
  "eye of agamotto": 1100000,
  "utility belt": 500000,
  "batarang": 150000,
  "black panther suit": 950000,
};

function calculateScarcityFactor(isUnique: boolean, subtype: string): { weight: WeightOutput; multiplier: number } {
  let scarcity = 'common';
  if (isUnique) scarcity = 'unique';
  else if (subtype === 'artifact' || subtype === 'mystical') scarcity = 'rare';
  else if (subtype === 'armor' || subtype === 'weapon') scarcity = 'uncommon';
  
  const multiplier = SCARCITY_MULTIPLIERS[scarcity] || 1;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { scarcityTier: scarcity, isUnique },
      confidence: 0.9,
    },
    multiplier,
  };
}

function calculateDemandFactor(iconicValue: number, mediaAppearances: number): { weight: WeightOutput; multiplier: number } {
  let demand = 'normal';
  const score = (iconicValue / 100) + (mediaAppearances / 10);
  if (score > 1.5) demand = 'extreme';
  else if (score > 1.0) demand = 'high';
  else if (score > 0.5) demand = 'moderate';
  
  const multiplier = DEMAND_TIERS[demand] || 1;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { demandTier: demand, iconicValue, mediaAppearances },
      confidence: 0.85,
    },
    multiplier,
  };
}

function calculateSignificanceFactor(powerLevel: number, name: string): { weight: WeightOutput; multiplier: number } {
  const isIconic = !!ICONIC_GADGETS[name.toLowerCase()];
  let significance = 'standard';
  if (isIconic) significance = 'legendary';
  else if (powerLevel > 80) significance = 'classic';
  else if (powerLevel > 50) significance = 'notable';
  
  const multiplier = SIGNIFICANCE_TIERS[significance] || 1;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { significanceTier: significance, powerLevel, isIconic },
      confidence: 0.88,
    },
    multiplier,
  };
}

function calculateMomentumFactor(mediaAppearances: number): { weight: WeightOutput; multiplier: number } {
  let momentum = 'stable';
  if (mediaAppearances > 15) momentum = 'viral';
  else if (mediaAppearances > 10) momentum = 'hot';
  else if (mediaAppearances > 5) momentum = 'trending';
  
  const multiplier = MOMENTUM_TIERS[momentum] || 1;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { momentumTier: momentum, mediaAppearances },
      confidence: 0.82,
    },
    multiplier,
  };
}

export function priceGadget(ctx: GadgetContext): GadgetPricingResult {
  const baseOutput = ICONIC_GADGETS[ctx.name.toLowerCase()] || GADGET_BASE_OUTPUT[ctx.subtype] || 50000;
  
  const scarcity = calculateScarcityFactor(ctx.isUnique, ctx.subtype);
  const demand = calculateDemandFactor(ctx.iconicValue, ctx.mediaAppearances);
  const significance = calculateSignificanceFactor(ctx.powerLevel, ctx.name);
  const momentum = calculateMomentumFactor(ctx.mediaAppearances);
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
  
  const rarityTier = ctx.isUnique ? 'mythic' : (ctx.subtype === 'artifact' ? 'grail' : 'gadget');
  const sharesOutstanding = getSharesOutstanding('gadget', rarityTier);
  const sharePrice = computeSharePrice(value, sharesOutstanding);
  
  const totalMultiplier = computeCompositeMultiplier(factors);
  
  const priceChange24h = generatePriceChange(ctx.gadgetId, ctx.iconicValue / 20);
  const volume = generateVolume(ctx.gadgetId, value, 1);
  
  return {
    type: 'gadget',
    fairMarketValue: Math.round(value * 100) / 100,
    sharePrice,
    priceChange24h,
    volume,
    weights: {
      powerLevel: significance.weight,
      iconicValue: demand.weight,
      mediaPresence: momentum.weight,
      scarcity: scarcity.weight,
      ownerProminence: { weight: franchiseMultiplier, breakdown: { publisher: ctx.publisher }, confidence: 0.9 },
    },
    totalMultiplier: Math.round(totalMultiplier * 100) / 100,
  };
}
