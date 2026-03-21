import type { WeightOutput } from '../types';
import { generatePriceChange, generateVolume, getSharesOutstanding, computeSharePrice } from '../multipliers';

export interface ArtifactContext {
  type: 'artifact';
  artifactId: string;
  name: string;
  rarity: number;
  power: number;
  historicalWeight: number;
  baseFmv: number;
}

export interface ArtifactPricingResult {
  type: 'artifact';
  fairMarketValue: number;
  sharePrice: number;
  priceChange24h: number;
  volume: number;
  weights: {
    rarity: WeightOutput;
    power: WeightOutput;
    historical: WeightOutput;
  };
  totalMultiplier: number;
  formula: string;
}

export function priceArtifact(ctx: ArtifactContext): ArtifactPricingResult {
  const totalMultiplier = ctx.rarity * ctx.power * ctx.historicalWeight;
  const fmv = ctx.baseFmv * totalMultiplier;
  
  const sharesOutstanding = getSharesOutstanding('gadget', 'gadget');
  const sharePrice = computeSharePrice(fmv, sharesOutstanding);
  
  const priceChange24h = generatePriceChange(ctx.artifactId, 0);
  const volume = generateVolume(ctx.artifactId, fmv, 0.6);
  
  return {
    type: 'artifact',
    fairMarketValue: Math.round(fmv * 100) / 100,
    sharePrice,
    priceChange24h,
    volume,
    weights: {
      rarity: {
        weight: ctx.rarity,
        breakdown: { rarity: ctx.rarity },
        confidence: 0.95,
      },
      power: {
        weight: ctx.power,
        breakdown: { power: ctx.power },
        confidence: 0.95,
      },
      historical: {
        weight: ctx.historicalWeight,
        breakdown: { historicalWeight: ctx.historicalWeight },
        confidence: 0.95,
      },
    },
    totalMultiplier: Math.round(totalMultiplier * 100) / 100,
    formula: 'artifactValue = baseFMV × rarity × power × historicalWeight',
  };
}
