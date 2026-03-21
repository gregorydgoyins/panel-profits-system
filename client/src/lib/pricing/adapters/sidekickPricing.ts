import type { WeightOutput } from '../types';
import { generatePriceChange, generateVolume, getSharesOutstanding, computeSharePrice } from '../multipliers';

export interface SidekickContext {
  type: 'sidekick';
  sidekickId: string;
  name: string;
  parentCharacter: string;
  parentCharacterValue: number;
  dependencyFactor: number;
}

export interface SidekickPricingResult {
  type: 'sidekick';
  fairMarketValue: number;
  sharePrice: number;
  priceChange24h: number;
  volume: number;
  weights: {
    parentValue: WeightOutput;
    dependency: WeightOutput;
  };
  formula: string;
}

export function priceSidekick(ctx: SidekickContext): SidekickPricingResult {
  const fmv = ctx.parentCharacterValue * ctx.dependencyFactor;
  
  const sharesOutstanding = getSharesOutstanding('character', 'sidekick');
  const sharePrice = computeSharePrice(fmv, sharesOutstanding);
  
  const priceChange24h = generatePriceChange(ctx.sidekickId, 0);
  const volume = generateVolume(ctx.sidekickId, fmv, 0.9);
  
  return {
    type: 'sidekick',
    fairMarketValue: Math.round(fmv * 100) / 100,
    sharePrice,
    priceChange24h,
    volume,
    weights: {
      parentValue: {
        weight: ctx.parentCharacterValue,
        breakdown: { parentCharacter: ctx.parentCharacter, parentValue: ctx.parentCharacterValue },
        confidence: 0.95,
      },
      dependency: {
        weight: ctx.dependencyFactor,
        breakdown: { dependencyFactor: ctx.dependencyFactor },
        confidence: 0.95,
      },
    },
    formula: 'sidekickValue = parentCharacterValue × dependencyFactor',
  };
}
