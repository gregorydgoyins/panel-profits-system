import type { BondContext, BondPricingResult } from '../types';

const BASE_YIELDS: Record<string, number> = {
  'publisher_bond': 0.045,
  'franchise_bond': 0.055,
  'creator_bond': 0.065,
};

const PUBLISHER_CREDIT_RATINGS: Record<string, { rating: BondPricingResult['creditRating']; spread: number }> = {
  'marvel': { rating: 'AAA', spread: 0.005 },
  'dc': { rating: 'AAA', spread: 0.006 },
  'image': { rating: 'AA', spread: 0.012 },
  'dark horse': { rating: 'A', spread: 0.018 },
  'idw': { rating: 'A', spread: 0.020 },
  'boom': { rating: 'BBB', spread: 0.028 },
  'valiant': { rating: 'BBB', spread: 0.030 },
  'dynamite': { rating: 'BB', spread: 0.040 },
  'default': { rating: 'BB', spread: 0.035 },
};

const STABILITY_SCORE_ADJUSTMENTS: Record<number, number> = {
  10: -0.02,
  9: -0.015,
  8: -0.01,
  7: -0.005,
  6: 0,
  5: 0.005,
  4: 0.01,
  3: 0.02,
  2: 0.03,
  1: 0.05,
};

function getClosestStabilityAdjustment(score: number): number {
  const roundedScore = Math.round(score);
  return STABILITY_SCORE_ADJUSTMENTS[roundedScore] || 0;
}

function calculateDuration(maturityYears: number, couponYield: number): number {
  if (couponYield === 0) return maturityYears;
  
  let duration = 0;
  let totalWeight = 0;
  
  for (let t = 1; t <= maturityYears; t++) {
    const discountFactor = Math.pow(1 + couponYield, -t);
    const cashFlow = t < maturityYears ? couponYield : 1 + couponYield;
    duration += t * cashFlow * discountFactor;
    totalWeight += cashFlow * discountFactor;
  }
  
  return totalWeight > 0 ? duration / totalWeight : maturityYears;
}

function getCreditRating(
  subtype: BondContext['subtype'],
  stability: number,
  volatility: number,
  publisher?: string,
  franchiseMediaCount?: number,
  creatorPopularity?: number
): BondPricingResult['creditRating'] {
  if (subtype === 'publisher_bond' && publisher) {
    const pub = publisher.toLowerCase();
    const pubData = PUBLISHER_CREDIT_RATINGS[pub] || PUBLISHER_CREDIT_RATINGS['default'];
    return pubData.rating;
  }
  
  let score = stability * 10 - volatility * 5;
  
  if (subtype === 'franchise_bond' && franchiseMediaCount) {
    score += Math.min(franchiseMediaCount * 0.5, 3);
  }
  
  if (subtype === 'creator_bond' && creatorPopularity) {
    score += (creatorPopularity / 100) * 2;
  }
  
  if (score >= 9) return 'AAA';
  if (score >= 8) return 'AA';
  if (score >= 7) return 'A';
  if (score >= 5.5) return 'BBB';
  if (score >= 4) return 'BB';
  if (score >= 2.5) return 'B';
  return 'CCC';
}

export function priceBond(ctx: BondContext): BondPricingResult {
  const baseYield = BASE_YIELDS[ctx.subtype] || 0.05;
  
  let creditSpread = 0;
  if (ctx.publisher) {
    const pub = ctx.publisher.name.toLowerCase();
    const pubData = PUBLISHER_CREDIT_RATINGS[pub] || PUBLISHER_CREDIT_RATINGS['default'];
    creditSpread = pubData.spread;
  } else {
    creditSpread = 0.02;
  }
  
  const stabilityAdjustment = getClosestStabilityAdjustment(ctx.stabilityScore);
  
  const volatilityPremium = ctx.historicalVolatility * 0.1;
  
  let maturityPremium = 0;
  if (ctx.maturityYears > 10) maturityPremium = 0.015;
  else if (ctx.maturityYears > 5) maturityPremium = 0.008;
  else if (ctx.maturityYears > 2) maturityPremium = 0.003;
  
  const couponYield = baseYield + creditSpread + stabilityAdjustment + volatilityPremium + maturityPremium;
  const annualCoupon = ctx.parValue * couponYield;
  
  let marketYieldNoise = 0;
  if (ctx.bondId) {
    let hash = 0;
    for (let i = 0; i < ctx.bondId.length; i++) {
      hash = ((hash << 5) - hash) + ctx.bondId.charCodeAt(i);
      hash = hash & hash;
    }
    marketYieldNoise = ((Math.abs(hash) % 1000) / 1000 - 0.5) * 0.01;
  }
  const marketYield = Math.max(couponYield + marketYieldNoise, 0.001);
  
  let price = 0;
  const maturity = Math.max(ctx.maturityYears, 0.25);
  const periods = Math.ceil(maturity);
  
  for (let t = 1; t <= periods; t++) {
    const discountFactor = Math.pow(1 + marketYield, -t);
    if (t < periods) {
      price += annualCoupon * discountFactor;
    } else {
      price += (annualCoupon + ctx.parValue) * discountFactor;
    }
  }
  
  if (periods < 1) {
    price = ctx.parValue * (1 + couponYield * maturity) / (1 + marketYield * maturity);
  }
  
  price = Math.round(price * 100) / 100;
  
  const currentYield = annualCoupon / price;
  
  const effectiveMaturity = Math.max(maturity, 0.25);
  const yieldToMaturity = couponYield + ((ctx.parValue - price) / effectiveMaturity) / ((ctx.parValue + price) / 2);
  
  const duration = calculateDuration(effectiveMaturity, couponYield);
  
  const riskFreeRate = 0.035;
  const riskPremium = yieldToMaturity - riskFreeRate;
  
  const franchiseMediaCount = ctx.franchise ? (ctx.franchise.movieCount + ctx.franchise.tvShowCount) : undefined;
  const creatorPopularity = ctx.creator?.popularity;
  
  const creditRating = getCreditRating(
    ctx.subtype,
    ctx.stabilityScore,
    ctx.historicalVolatility,
    ctx.publisher?.name,
    franchiseMediaCount,
    creatorPopularity
  );
  
  return {
    type: 'bond',
    price,
    parValue: ctx.parValue,
    couponYield: Math.round(couponYield * 10000) / 100,
    currentYield: Math.round(currentYield * 10000) / 100,
    yieldToMaturity: Math.round(yieldToMaturity * 10000) / 100,
    duration: Math.round(duration * 100) / 100,
    riskPremium: Math.round(riskPremium * 10000) / 100,
    creditRating,
  };
}
