import type { WeightOutput } from '../types';
import { generatePriceChange, generateVolume, computeSharePrice } from '../multipliers';

export interface FranchiseTokenContext {
  type: 'franchise_token';
  tokenId: string;
  franchiseName: string;
  characters: {
    characterId: string;
    name: string;
    value: number;
  }[];
  teams: {
    teamId: string;
    name: string;
    value: number;
  }[];
  keyIssues: {
    issueId: string;
    title: string;
    value: number;
  }[];
}

export interface FranchisePricingResult {
  type: 'franchise_token';
  fairMarketValue: number;
  sharePrice: number;
  priceChange24h: number;
  volume: number;
  weights: {
    characterValue: WeightOutput;
    teamValue: WeightOutput;
    keyIssueValue: WeightOutput;
  };
  formula: string;
}

export function priceFranchise(ctx: FranchiseTokenContext): FranchisePricingResult {
  const characterSum = ctx.characters.reduce((sum, c) => sum + c.value, 0);
  const teamSum = ctx.teams.reduce((sum, t) => sum + t.value, 0);
  const keyIssueSum = ctx.keyIssues.reduce((sum, k) => sum + k.value, 0);
  
  const fmv = characterSum + teamSum + keyIssueSum;
  
  const sharesOutstanding = 100000000;
  const sharePrice = computeSharePrice(fmv, sharesOutstanding);
  
  const priceChange24h = generatePriceChange(ctx.tokenId, 0);
  const volume = generateVolume(ctx.tokenId, fmv, 1.8);
  
  return {
    type: 'franchise_token',
    fairMarketValue: Math.round(fmv * 100) / 100,
    sharePrice,
    priceChange24h,
    volume,
    weights: {
      characterValue: {
        weight: characterSum,
        breakdown: { characterCount: ctx.characters.length, totalValue: characterSum },
        confidence: 0.95,
      },
      teamValue: {
        weight: teamSum,
        breakdown: { teamCount: ctx.teams.length, totalValue: teamSum },
        confidence: 0.95,
      },
      keyIssueValue: {
        weight: keyIssueSum,
        breakdown: { keyIssueCount: ctx.keyIssues.length, totalValue: keyIssueSum },
        confidence: 0.95,
      },
    },
    formula: 'franchiseValue = Σ(characterValues) + Σ(teamValues) + Σ(keyIssueValues)',
  };
}
