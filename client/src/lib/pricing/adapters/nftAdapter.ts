import type { NFTContext, NFTPricingResult, WeightOutput } from '../types';
import {
  getSharesOutstanding,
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

const RARITY_BASE_OUTPUT: Record<string, number> = {
  'common': 50,
  'uncommon': 150,
  'rare': 500,
  'epic': 2000,
  'legendary': 8000,
  'mythic': 25000,
};

const COLLECTION_MULTIPLIERS: Record<string, number> = {
  'marvel': 2.5,
  'dc': 2.3,
  'veve': 2.0,
  'topps': 1.8,
  'recur': 1.5,
};

function calculateScarcityFactor(rarity: string, edition: number, maxEdition: number): { weight: WeightOutput; multiplier: number } {
  let scarcityTier = rarity;
  if (edition <= 10) scarcityTier = 'legendary';
  else if (edition <= 100 && rarity !== 'mythic') scarcityTier = 'epic';
  
  const editionScarcity = maxEdition > 0 ? Math.max(1, 3 - Math.log10(maxEdition)) : 1;
  const multiplier = (SCARCITY_MULTIPLIERS[scarcityTier] || 1) * editionScarcity;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { rarity, edition, maxEdition, scarcityTier },
      confidence: 0.92,
    },
    multiplier,
  };
}

function calculateDemandFactor(floorPrice: number, lastSalePrice?: number): { weight: WeightOutput; multiplier: number } {
  let demand = 'normal';
  const priceRatio = lastSalePrice && floorPrice > 0 ? lastSalePrice / floorPrice : 1;
  
  if (priceRatio > 3) demand = 'extreme';
  else if (priceRatio > 1.8) demand = 'high';
  else if (priceRatio > 1.2) demand = 'moderate';
  else if (priceRatio < 0.8) demand = 'low';
  
  const multiplier = DEMAND_TIERS[demand] || 1;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { demandTier: demand, floorPrice, lastSalePrice: lastSalePrice || 0, priceRatio },
      confidence: 0.85,
    },
    multiplier,
  };
}

function calculateSignificanceFactor(subtype: string, artist?: string): { weight: WeightOutput; multiplier: number } {
  let significance = 'standard';
  if (subtype === 'legendary' || subtype === 'moment') significance = 'classic';
  
  const topArtists = ['jim lee', 'todd mcfarlane', 'alex ross', 'frank miller', 'jack kirby'];
  const isTopArtist = artist && topArtists.some(a => artist.toLowerCase().includes(a));
  if (isTopArtist) significance = 'legendary';
  
  const multiplier = SIGNIFICANCE_TIERS[significance] || 1;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { significanceTier: significance, subtype, artist: artist || 'unknown', isTopArtist: isTopArtist || false },
      confidence: 0.8,
    },
    multiplier,
  };
}

function calculateMomentumFactor(traits: string[], utility?: string[]): { weight: WeightOutput; multiplier: number } {
  let momentum = 'stable';
  const utilityScore = utility ? utility.length * 0.3 : 0;
  const traitScore = traits.length * 0.1;
  const score = utilityScore + traitScore;
  
  if (score > 1.5) momentum = 'hot';
  else if (score > 0.8) momentum = 'trending';
  
  const multiplier = MOMENTUM_TIERS[momentum] || 1;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { momentumTier: momentum, traitCount: traits.length, utilityCount: utility?.length || 0 },
      confidence: 0.75,
    },
    multiplier,
  };
}

function calculateFranchiseFactor(collection: string): { weight: WeightOutput; multiplier: number } {
  const collectionLower = collection.toLowerCase();
  let multiplier = 1;
  
  for (const [key, value] of Object.entries(COLLECTION_MULTIPLIERS)) {
    if (collectionLower.includes(key)) {
      multiplier = value;
      break;
    }
  }
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { collection },
      confidence: 0.85,
    },
    multiplier,
  };
}

export function priceNFT(ctx: NFTContext): NFTPricingResult {
  const baseOutput = RARITY_BASE_OUTPUT[ctx.rarity] || 100;
  
  const scarcity = calculateScarcityFactor(ctx.rarity, ctx.edition, ctx.maxEdition);
  const demand = calculateDemandFactor(ctx.floorPrice, ctx.lastSalePrice);
  const significance = calculateSignificanceFactor(ctx.subtype, ctx.artist);
  const momentum = calculateMomentumFactor(ctx.trait, ctx.utility);
  const franchise = calculateFranchiseFactor(ctx.collection);
  
  const adjustedBaseOutput = Math.max(baseOutput, ctx.floorPrice * 0.8);
  
  const factors = {
    scarcity: scarcity.multiplier,
    demand: demand.multiplier,
    significance: significance.multiplier,
    era: 1,
    momentum: momentum.multiplier,
    franchise: franchise.multiplier,
    condition: 1,
  };
  
  const value = computeAssetValue(adjustedBaseOutput, factors);
  
  const sharesOutstanding = getSharesOutstanding('nft', 'nft');
  const sharePrice = computeSharePrice(value, sharesOutstanding);
  
  const totalMultiplier = computeCompositeMultiplier(factors);
  
  const rarityBonus = ctx.rarity === 'mythic' ? 8 : ctx.rarity === 'legendary' ? 5 : ctx.rarity === 'epic' ? 3 : 0;
  const priceChange24h = generatePriceChange(ctx.nftId, rarityBonus);
  const volume = generateVolume(ctx.nftId, value, 0.5);
  
  return {
    type: 'nft',
    fairMarketValue: Math.round(value * 100) / 100,
    floorPrice: ctx.floorPrice,
    priceChange24h,
    volume,
    weights: {
      rarity: scarcity.weight,
      edition: { weight: scarcity.multiplier, breakdown: { edition: ctx.edition, maxEdition: ctx.maxEdition }, confidence: 0.9 },
      artistValue: significance.weight,
      collectionStrength: franchise.weight,
      utility: momentum.weight,
    },
    totalMultiplier: Math.round(totalMultiplier * 100) / 100,
  };
}
