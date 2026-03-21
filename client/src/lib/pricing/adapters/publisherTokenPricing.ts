import type { WeightOutput } from '../types';
import { generatePriceChange, generateVolume, computeSharePrice } from '../multipliers';

export interface PublisherTokenContext {
  type: 'publisher_token';
  tokenId: string;
  publisherName: string;
  catalog: {
    issueId: string;
    issuePrice: number;
    weight: number;
  }[];
}

export interface PublisherTokenPricingResult {
  type: 'publisher_token';
  nav: number;
  sharePrice: number;
  priceChange24h: number;
  volume: number;
  weights: {
    catalogValue: WeightOutput;
  };
  formula: string;
}

export function pricePublisherToken(ctx: PublisherTokenContext): PublisherTokenPricingResult {
  const totalWeight = ctx.catalog.reduce((sum, c) => sum + c.weight, 0);
  const weightedSum = ctx.catalog.reduce(
    (sum, issue) => sum + (issue.issuePrice * issue.weight),
    0
  );
  
  const nav = totalWeight > 0 ? weightedSum / totalWeight : 0;
  
  const sharesOutstanding = 1000000;
  const sharePrice = computeSharePrice(nav * ctx.catalog.length, sharesOutstanding);
  
  const priceChange24h = generatePriceChange(ctx.tokenId, 0);
  const volume = generateVolume(ctx.tokenId, nav, 2.0);
  
  return {
    type: 'publisher_token',
    nav: Math.round(nav * 100) / 100,
    sharePrice,
    priceChange24h,
    volume,
    weights: {
      catalogValue: {
        weight: nav,
        breakdown: { catalogSize: ctx.catalog.length, weightedAverage: nav, totalWeight },
        confidence: 0.95,
      },
    },
    formula: 'NAV = Σ(issuePrice × weight) / Σ(weight)',
  };
}
