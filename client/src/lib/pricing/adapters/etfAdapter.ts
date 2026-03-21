import type { ETFContext, ETFPricingResult } from '../types';

const EXPENSE_RATIO_DEFAULTS: Record<string, number> = {
  'era_etf': 0.0025,
  'publisher_etf': 0.0020,
  'genre_etf': 0.0030,
  'character_etf': 0.0035,
  'franchise_etf': 0.0028,
};

function calculateDiversificationScore(constituents: ETFContext['constituents']): number {
  if (constituents.length === 0) return 0;
  if (constituents.length === 1) return 0.1;
  
  const weights = constituents.map(c => c.weight);
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const normalizedWeights = weights.map(w => w / totalWeight);
  
  const hhi = normalizedWeights.reduce((sum, w) => sum + w * w, 0);
  
  const maxHHI = 1;
  const minHHI = 1 / constituents.length;
  
  const diversification = 1 - (hhi - minHHI) / (maxHHI - minHHI);
  
  const countBonus = Math.min(constituents.length / 50, 0.3);
  
  return Math.round(Math.min(diversification + countBonus, 1.0) * 100) / 100;
}

function calculateLiquidityScore(constituents: ETFContext['constituents']): number {
  if (constituents.length === 0) return 0;
  
  const avgPrice = constituents.reduce((sum, c) => sum + c.currentPrice, 0) / constituents.length;
  
  let liquidityScore = 0.5;
  
  if (avgPrice > 1000) liquidityScore += 0.2;
  else if (avgPrice > 100) liquidityScore += 0.15;
  else if (avgPrice > 10) liquidityScore += 0.1;
  
  if (constituents.length > 100) liquidityScore += 0.2;
  else if (constituents.length > 50) liquidityScore += 0.15;
  else if (constituents.length > 20) liquidityScore += 0.1;
  else if (constituents.length > 10) liquidityScore += 0.05;
  
  return Math.round(Math.min(liquidityScore, 1.0) * 100) / 100;
}

export function priceETF(ctx: ETFContext): ETFPricingResult {
  if (ctx.constituents.length === 0) {
    return {
      type: 'etf',
      nav: 0,
      sharePrice: 0,
      premium: 0,
      discount: 0,
      expenseRatio: ctx.expenseRatio || EXPENSE_RATIO_DEFAULTS[ctx.subtype] || 0.0025,
      constituentCount: 0,
      totalWeight: 0,
      diversificationScore: 0,
      liquidityScore: 0,
    };
  }

  let nav = 0;
  let totalWeight = 0;
  
  for (const constituent of ctx.constituents) {
    nav += constituent.currentPrice * constituent.weight;
    totalWeight += constituent.weight;
  }
  
  if (totalWeight > 0 && totalWeight > 1.5) {
    nav = nav / totalWeight;
  }
  
  const expenseRatio = ctx.expenseRatio || EXPENSE_RATIO_DEFAULTS[ctx.subtype] || 0.0025;
  const annualExpenseImpact = nav * expenseRatio;
  const dailyExpenseImpact = annualExpenseImpact / 252;
  
  const diversificationScore = calculateDiversificationScore(ctx.constituents);
  const liquidityScore = calculateLiquidityScore(ctx.constituents);
  
  let premiumDiscount = 0;
  
  if (liquidityScore < 0.5) {
    premiumDiscount = -0.02 * (0.5 - liquidityScore) * 2;
  }
  
  if (diversificationScore < 0.5) {
    premiumDiscount += -0.01 * (0.5 - diversificationScore) * 2;
  }
  
  if (ctx.subtype === 'character_etf' || ctx.subtype === 'franchise_etf') {
    premiumDiscount += 0.005;
  }
  
  let sharePrice = nav * (1 + premiumDiscount) - dailyExpenseImpact;
  sharePrice = Math.max(sharePrice, 0.01);
  
  const premium = premiumDiscount > 0 ? Math.round(premiumDiscount * 10000) / 100 : 0;
  const discount = premiumDiscount < 0 ? Math.round(Math.abs(premiumDiscount) * 10000) / 100 : 0;
  
  return {
    type: 'etf',
    nav: Math.round(nav * 100) / 100,
    sharePrice: Math.round(sharePrice * 100) / 100,
    premium,
    discount,
    expenseRatio: Math.round(expenseRatio * 10000) / 100,
    constituentCount: ctx.constituents.length,
    totalWeight: Math.round(totalWeight * 100) / 100,
    diversificationScore,
    liquidityScore,
  };
}
