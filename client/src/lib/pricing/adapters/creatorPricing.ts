import type { WeightOutput } from '../types';
import { generatePriceChange, generateVolume, getSharesOutstanding, computeSharePrice } from '../multipliers';

export interface CreatorAssetContext {
  type: 'creator';
  creatorId: string;
  name: string;
  role: 'writer' | 'artist' | 'cover_artist' | 'editor' | 'inker' | 'colorist';
  issues: {
    issueId: string;
    issuePrice: number;
    creatorImpact: number;
  }[];
}

export interface CreatorPricingResult {
  type: 'creator';
  fairMarketValue: number;
  sharePrice: number;
  priceChange24h: number;
  volume: number;
  weights: {
    issueContribution: WeightOutput;
  };
  formula: string;
}

export function priceCreator(ctx: CreatorAssetContext): CreatorPricingResult {
  const fmv = ctx.issues.reduce(
    (sum, issue) => sum + (issue.issuePrice * issue.creatorImpact),
    0
  );
  
  const sharesOutstanding = getSharesOutstanding('creator', 'creator');
  const sharePrice = computeSharePrice(fmv, sharesOutstanding);
  
  const priceChange24h = generatePriceChange(ctx.creatorId, 0);
  const volume = generateVolume(ctx.creatorId, fmv, 0.8);
  
  return {
    type: 'creator',
    fairMarketValue: Math.round(fmv * 100) / 100,
    sharePrice,
    priceChange24h,
    volume,
    weights: {
      issueContribution: {
        weight: fmv,
        breakdown: { totalIssues: ctx.issues.length, sumOfContributions: fmv },
        confidence: 0.95,
      },
    },
    formula: 'creatorValue = Σ(issuePrice × creatorImpact)',
  };
}
