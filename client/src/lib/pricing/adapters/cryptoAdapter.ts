import type { CryptoContext, CryptoPricingResult, WeightOutput } from '../types';
import {
  getSharesOutstanding,
  computeCompositeMultiplier,
  computeAssetValue,
  computeSharePrice,
  generatePriceChange,
  SCARCITY_MULTIPLIERS,
  DEMAND_TIERS,
  SIGNIFICANCE_TIERS,
  MOMENTUM_TIERS,
} from '../multipliers';

const SUBTYPE_BASE_OUTPUT: Record<string, number> = {
  'utility_token': 1.50,
  'governance_token': 2.50,
  'meme_token': 0.0001,
  'stablecoin': 1.00,
};

const SUBTYPE_RARITY: Record<string, string> = {
  'utility_token': 'crypto',
  'governance_token': 'crypto',
  'meme_token': 'crypto',
  'stablecoin': 'crypto',
};

const BACKING_MULTIPLIERS: Record<string, number> = {
  'marvel': 3.0,
  'dc': 2.8,
  'disney': 2.5,
  'warner': 2.3,
  'collectible': 2.0,
  'comic': 1.8,
};

function calculateScarcityFactor(circulatingSupply: number, totalSupply: number, subtype: string): { weight: WeightOutput; multiplier: number } {
  const circulatingRatio = totalSupply > 0 ? circulatingSupply / totalSupply : 1;
  let scarcity = 'common';
  
  if (subtype === 'stablecoin') {
    scarcity = 'common';
  } else if (circulatingRatio < 0.3) {
    scarcity = 'rare';
  } else if (circulatingRatio < 0.5) {
    scarcity = 'uncommon';
  }
  
  const multiplier = SCARCITY_MULTIPLIERS[scarcity] || 1;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { scarcityTier: scarcity, circulatingRatio, subtype },
      confidence: 0.8,
    },
    multiplier,
  };
}

function calculateDemandFactor(liquidityDepth: number, utility: string[], subtype: string): { weight: WeightOutput; multiplier: number } {
  if (subtype === 'stablecoin') {
    return {
      weight: { weight: 1, breakdown: { demandTier: 'stable', subtype }, confidence: 1 },
      multiplier: 1,
    };
  }
  
  let demand = 'normal';
  const liquidityScore = Math.min(liquidityDepth / 5000000, 1);
  const utilityScore = Math.min(utility.length * 0.2, 1);
  const score = liquidityScore + utilityScore;
  
  if (score > 1.5) demand = 'extreme';
  else if (score > 1) demand = 'high';
  else if (score > 0.5) demand = 'moderate';
  
  const multiplier = DEMAND_TIERS[demand] || 1;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { demandTier: demand, liquidityDepth, utilityCount: utility.length },
      confidence: 0.85,
    },
    multiplier,
  };
}

function calculateSignificanceFactor(subtype: string, backedBy?: string): { weight: WeightOutput; multiplier: number } {
  if (subtype === 'stablecoin') {
    return {
      weight: { weight: 1, breakdown: { significanceTier: 'stable', subtype }, confidence: 1 },
      multiplier: 1,
    };
  }
  
  let significance = 'standard';
  if (subtype === 'governance_token') significance = 'notable';
  
  if (backedBy) {
    const backingLower = backedBy.toLowerCase();
    for (const key of Object.keys(BACKING_MULTIPLIERS)) {
      if (backingLower.includes(key)) {
        significance = 'classic';
        break;
      }
    }
  }
  
  const multiplier = SIGNIFICANCE_TIERS[significance] || 1;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { significanceTier: significance, subtype, backedBy: backedBy || 'none' },
      confidence: 0.82,
    },
    multiplier,
  };
}

function calculateMomentumFactor(volatility24h: number, stakingAPY: number | undefined, subtype: string): { weight: WeightOutput; multiplier: number } {
  if (subtype === 'stablecoin') {
    return {
      weight: { weight: 1, breakdown: { momentumTier: 'stable', subtype }, confidence: 1 },
      multiplier: 1,
    };
  }
  
  let momentum = 'stable';
  
  if (volatility24h > 50) momentum = 'viral';
  else if (volatility24h > 20) momentum = 'hot';
  else if (volatility24h > 10) momentum = 'trending';
  else if (volatility24h < 2) momentum = 'stable';
  
  const stakingBonus = stakingAPY ? Math.min(stakingAPY / 100, 0.5) : 0;
  const baseMultiplier = MOMENTUM_TIERS[momentum] || 1;
  const multiplier = baseMultiplier + stakingBonus;
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { momentumTier: momentum, volatility24h, stakingAPY: stakingAPY || 0 },
      confidence: 0.78,
    },
    multiplier,
  };
}

function calculateFranchiseFactor(backedBy: string | undefined, subtype: string): { weight: WeightOutput; multiplier: number } {
  if (subtype === 'stablecoin') {
    return {
      weight: { weight: 1, breakdown: { franchise: 'stable', subtype }, confidence: 1 },
      multiplier: 1,
    };
  }
  
  if (!backedBy) {
    return {
      weight: { weight: 1, breakdown: { hasBacking: false }, confidence: 0.6 },
      multiplier: 1,
    };
  }
  
  const backingLower = backedBy.toLowerCase();
  let multiplier = 1.5;
  
  for (const [key, value] of Object.entries(BACKING_MULTIPLIERS)) {
    if (backingLower.includes(key)) {
      multiplier = value;
      break;
    }
  }
  
  return {
    weight: {
      weight: multiplier,
      breakdown: { backedBy, backingMultiplier: multiplier },
      confidence: 0.88,
    },
    multiplier,
  };
}

function calculateConditionFactor(subtype: string): { weight: WeightOutput; multiplier: number } {
  const multiplier = 1;
  return {
    weight: {
      weight: multiplier,
      breakdown: { condition: 'active', subtype },
      confidence: 0.95,
    },
    multiplier,
  };
}

export function priceCrypto(ctx: CryptoContext): CryptoPricingResult {
  const baseOutput = SUBTYPE_BASE_OUTPUT[ctx.subtype] || 1;
  const rarityTier = SUBTYPE_RARITY[ctx.subtype] || 'standard';
  
  const scarcity = calculateScarcityFactor(ctx.circulatingSupply, ctx.totalSupply, ctx.subtype);
  const demand = calculateDemandFactor(ctx.liquidityDepth, ctx.utility, ctx.subtype);
  const significance = calculateSignificanceFactor(ctx.subtype, ctx.backedBy);
  const momentum = calculateMomentumFactor(ctx.volatility24h, ctx.stakingAPY, ctx.subtype);
  const franchise = calculateFranchiseFactor(ctx.backedBy, ctx.subtype);
  const condition = calculateConditionFactor(ctx.subtype);
  
  const factors = {
    scarcity: scarcity.multiplier,
    demand: demand.multiplier,
    significance: significance.multiplier,
    era: 1,
    momentum: momentum.multiplier,
    franchise: franchise.multiplier,
    condition: condition.multiplier,
  };
  
  const value = computeAssetValue(baseOutput, factors);
  
  const sharesOutstanding = getSharesOutstanding('crypto', rarityTier);
  const sharePrice = computeSharePrice(value, sharesOutstanding);
  
  const price = Math.round(sharePrice * 1000000) / 1000000;
  
  const marketCap = price * ctx.circulatingSupply;
  const fullyDilutedValue = price * ctx.totalSupply;
  
  const totalMultiplier = computeCompositeMultiplier(factors);
  
  const isStablecoin = ctx.subtype === 'stablecoin';
  const volatilityEffect = isStablecoin ? 0 : ctx.volatility24h * (Math.random() - 0.5) * 2;
  const priceChange24h = Math.round(volatilityEffect * 10) / 10;
  const volume24h = Math.floor(ctx.liquidityDepth * 0.05 + (isStablecoin ? 0 : Math.random() * 1000000));
  
  return {
    type: 'crypto',
    fairMarketValue: Math.round(value * 100) / 100,
    price,
    sharePrice: price,
    marketCap: Math.round(marketCap * 100) / 100,
    priceChange24h,
    volume24h,
    weights: {
      utility: demand.weight,
      liquidity: scarcity.weight,
      backing: franchise.weight,
      momentum: momentum.weight,
    },
    totalMultiplier: Math.round(totalMultiplier * 100) / 100,
    fullyDilutedValue: Math.round(fullyDilutedValue * 100) / 100,
  };
}
