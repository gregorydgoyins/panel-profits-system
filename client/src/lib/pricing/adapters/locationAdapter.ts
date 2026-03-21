import type { LocationContext, LocationPricingResult, WeightOutput } from '../types';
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

const LOCATION_BASE_OUTPUT: Record<string, number> = {
  'city': 100000,
  'headquarters': 75000,
  'dimension': 150000,
  'planet': 200000,
  'landmark': 50000,
  'secret_base': 60000,
};

const ICONIC_LOCATIONS: Record<string, number> = {
  "gotham city": 2500000,
  "gotham": 2500000,
  "metropolis": 2200000,
  "wakanda": 3000000,
  "asgard": 3500000,
  "themyscira": 1800000,
  "atlantis": 2000000,
  "stark tower": 1200000,
  "avengers tower": 1200000,
  "xavier's school": 1100000,
  "x-mansion": 1100000,
  "baxter building": 800000,
  "daily bugle": 500000,
  "batcave": 1500000,
  "fortress of solitude": 1800000,
  "sanctum sanctorum": 1000000,
  "latveria": 850000,
  "krypton": 2500000,
  "apokolips": 2000000,
  "knowhere": 900000,
  "negative zone": 800000,
  "quantum realm": 950000,
};

function calculateScarcityFactor(subtype: string, populationSize?: string): { weight: WeightOutput; multiplier: number } {
  let scarcity = 'common';
  if (subtype === 'dimension' || subtype === 'planet') scarcity = 'rare';
  else if (subtype === 'headquarters' || subtype === 'secret_base') scarcity = 'uncommon';
  if (populationSize === 'uninhabited') scarcity = 'rare';
  
  const multiplier = SCARCITY_MULTIPLIERS[scarcity] || 1;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { scarcityTier: scarcity, subtype, populationSize: populationSize || 'unknown' },
      confidence: 0.85,
    },
    multiplier,
  };
}

function calculateDemandFactor(mediaAppearances: number, characterCount: number): { weight: WeightOutput; multiplier: number } {
  let demand = 'normal';
  const score = (mediaAppearances / 15) + (characterCount / 10);
  if (score > 2) demand = 'extreme';
  else if (score > 1.2) demand = 'high';
  else if (score > 0.6) demand = 'moderate';
  
  const multiplier = DEMAND_TIERS[demand] || 1;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { demandTier: demand, mediaAppearances, characterCount },
      confidence: 0.87,
    },
    multiplier,
  };
}

function calculateSignificanceFactor(significance: string, name: string): { weight: WeightOutput; multiplier: number } {
  const isIconic = !!ICONIC_LOCATIONS[name.toLowerCase()];
  let tier = significance;
  if (isIconic && tier !== 'legendary') tier = 'classic';
  
  const multiplier = SIGNIFICANCE_TIERS[tier] || 1;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { significanceTier: tier, isIconic },
      confidence: 0.9,
    },
    multiplier,
  };
}

function calculateMomentumFactor(eventCount: number, mediaAppearances: number): { weight: WeightOutput; multiplier: number } {
  let momentum = 'stable';
  const score = eventCount + (mediaAppearances / 3);
  if (score > 20) momentum = 'viral';
  else if (score > 12) momentum = 'hot';
  else if (score > 6) momentum = 'trending';
  
  const multiplier = MOMENTUM_TIERS[momentum] || 1;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { momentumTier: momentum, eventCount, mediaAppearances },
      confidence: 0.82,
    },
    multiplier,
  };
}

export function priceLocation(ctx: LocationContext): LocationPricingResult {
  const baseOutput = ICONIC_LOCATIONS[ctx.name.toLowerCase()] || LOCATION_BASE_OUTPUT[ctx.subtype] || 75000;
  
  const scarcity = calculateScarcityFactor(ctx.subtype, ctx.populationSize);
  const demand = calculateDemandFactor(ctx.mediaAppearances, ctx.associatedCharacters.length);
  const significance = calculateSignificanceFactor(ctx.significance, ctx.name);
  const momentum = calculateMomentumFactor(ctx.eventCount, ctx.mediaAppearances);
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
  
  const sharesOutstanding = getSharesOutstanding('location', 'location');
  const sharePrice = computeSharePrice(value, sharesOutstanding);
  
  const totalMultiplier = computeCompositeMultiplier(factors);
  
  const priceChange24h = generatePriceChange(ctx.locationId, ctx.significance === 'legendary' ? 4 : 0);
  const volume = generateVolume(ctx.locationId, value, 0.8);
  
  return {
    type: 'location',
    fairMarketValue: Math.round(value * 100) / 100,
    sharePrice,
    priceChange24h,
    volume,
    weights: {
      significance: significance.weight,
      mediaPresence: momentum.weight,
      eventHistory: { weight: ctx.eventCount / 10, breakdown: { eventCount: ctx.eventCount }, confidence: 0.85 },
      characterAssociation: demand.weight,
    },
    totalMultiplier: Math.round(totalMultiplier * 100) / 100,
  };
}
