import type { StockContext, StockPricingResult, Era } from '../types';
import {
  calculateCharacterProminenceWeight,
  calculatePublisherLiquidityWeight,
  calculateCreatorImpactWeight,
  calculateStorylineSignificanceWeight,
  calculateCoverRarityWeight,
  calculateFranchiseValueWeight,
  calculateMarketDynamicsWeight,
  calculateGradeWeight,
  calculateEraWeight,
  calculateKeyIssueWeight,
} from '../weights';

const ERA_FLOORS: Record<Era, number> = {
  'golden': 500,
  'silver': 100,
  'bronze': 25,
  'copper': 10,
  'modern': 3,
  'post_modern': 2,
};

const ERA_CEILINGS: Record<Era, number> = {
  'golden': 15000000,
  'silver': 8000000,
  'bronze': 2000000,
  'copper': 800000,
  'modern': 500,
  'post_modern': 200,
};

const NON_KEY_CEILINGS: Record<Era, number> = {
  'golden': 5000,
  'silver': 1500,
  'bronze': 300,
  'copper': 100,
  'modern': 50,
  'post_modern': 25,
};

const KEY_TIER_FLOOR_MULTIPLIERS: Record<string, number> = {
  'mega_grail': 50000,
  'major_key': 500,
  'minor_key': 50,
  'spec': 15,
  'common': 3,
};

const SHARES_PER_COPY = 100;

function applyVolatilityDampening(value: number, seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    const char = seed.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  
  const noise = ((Math.abs(hash) % 1000) / 1000 - 0.5) * 0.03;
  return value * (1 + noise);
}

function calculate24hPriceChange(ctx: StockContext): number {
  let hash = 0;
  const seed = ctx.issueId + ctx.seriesName;
  for (let i = 0; i < seed.length; i++) {
    const char = seed.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  
  const baseSeed = ((Math.abs(hash) % 10000) / 10000);
  
  let keyBoost = 0;
  if (ctx.isKeyIssue) {
    if (ctx.keyTier === 'mega_grail') keyBoost = 12;
    else if (ctx.keyTier === 'major_key') keyBoost = 8;
    else if (ctx.keyTier === 'minor_key') keyBoost = 4;
    else keyBoost = 2;
  }

  const eraBoost = ctx.era === 'golden' ? 5 : ctx.era === 'silver' ? 3.5 : ctx.era === 'bronze' ? 2 : 0;
  
  const mediaBoost = ctx.market?.mediaAnnouncement ? 8 : 0;
  
  const baseChange = (baseSeed * 20) - 3;
  return Math.round((baseChange + keyBoost + eraBoost + mediaBoost) * 10) / 10;
}

function calculateVolume(ctx: StockContext, fmv: number): number {
  let hash = 0;
  for (let i = 0; i < ctx.issueId.length; i++) {
    const char = ctx.issueId.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  
  const valueMultiplier = Math.min(fmv / 100, 15);
  const keyMultiplier = ctx.isKeyIssue ? (ctx.keyTier === 'mega_grail' ? 6 : 3) : 1;
  
  const baseVolume = (Math.abs(hash) % 15000) + 2000;
  return Math.floor(baseVolume * valueMultiplier * keyMultiplier);
}

function normalizeWeight(weight: number, factor: number = 0.1): number {
  if (weight <= 0) return 0.5;
  if (weight < 1) return 1 - (1 - weight) * factor;
  if (weight > 1) return 1 + Math.log1p(weight - 1) * factor;
  return 1;
}

export function priceStock(ctx: StockContext): StockPricingResult {
  const characterWeight = calculateCharacterProminenceWeight(ctx.characters);
  const publisherWeight = calculatePublisherLiquidityWeight(ctx.publisher);
  const creatorWeight = calculateCreatorImpactWeight(ctx.creators);
  const storylineWeight = calculateStorylineSignificanceWeight(ctx.storylines);
  const coverRarityWeight = calculateCoverRarityWeight(ctx.coverRarity);
  const franchiseWeight = calculateFranchiseValueWeight(ctx.franchises);
  const marketWeight = calculateMarketDynamicsWeight(ctx.market);
  const gradeWeight = calculateGradeWeight(ctx.grade, ctx.era);
  const eraWeight = calculateEraWeight(ctx.era);
  const keyIssueWeight = calculateKeyIssueWeight(ctx.isKeyIssue, ctx.keyTier, ctx.keyCategory);

  const baseValue = ctx.baseValue || 10;
  
  const charContrib = normalizeWeight(characterWeight.weight, 0.08);
  const pubContrib = normalizeWeight(publisherWeight.weight, 0.06);
  const creatorContrib = normalizeWeight(creatorWeight.weight, 0.07);
  const storyContrib = normalizeWeight(storylineWeight.weight, 0.05);
  const rarityContrib = Math.min(coverRarityWeight.weight, 10);
  const franchiseContrib = normalizeWeight(franchiseWeight.weight, 0.06);
  const marketContrib = Math.min(marketWeight.weight, 3);
  const gradeContrib = Math.min(gradeWeight.weight, 15);
  const eraContrib = Math.min(eraWeight.weight, 6);
  const keyContrib = Math.min(keyIssueWeight.weight, 50);
  
  const compositeMultiplier = 
    charContrib *
    pubContrib *
    creatorContrib *
    storyContrib *
    (1 + (rarityContrib - 1) * 0.3) *
    franchiseContrib *
    marketContrib *
    gradeContrib *
    (1 + (eraContrib - 1) * 0.2) *
    (1 + (keyContrib - 1) * 0.4);

  let fmv = baseValue * compositeMultiplier;
  
  fmv = applyVolatilityDampening(fmv, ctx.issueId);

  const eraFloor = ERA_FLOORS[ctx.era] || 3;
  const keyFloor = ctx.isKeyIssue ? (KEY_TIER_FLOOR_MULTIPLIERS[ctx.keyTier] || 3) : 3;
  const effectiveFloor = ctx.isKeyIssue ? Math.max(eraFloor, keyFloor) : eraFloor;

  const eraCeiling = ERA_CEILINGS[ctx.era] || 100000;
  const nonKeyCeiling = NON_KEY_CEILINGS[ctx.era] || 50;
  const effectiveCeiling = ctx.isKeyIssue 
    ? (ctx.keyTier === 'mega_grail' ? eraCeiling * 2 : eraCeiling) 
    : nonKeyCeiling;

  let wasFloorApplied = false;
  let wasCeilingApplied = false;

  if (fmv < effectiveFloor) {
    fmv = effectiveFloor;
    wasFloorApplied = true;
  }

  if (fmv > effectiveCeiling) {
    fmv = effectiveCeiling;
    wasCeilingApplied = true;
  }

  fmv = Math.round(fmv * 100) / 100;
  const sharePrice = Math.round((fmv / SHARES_PER_COPY) * 100) / 100;
  const priceChange24h = calculate24hPriceChange(ctx);
  const volume = calculateVolume(ctx, fmv);

  return {
    type: 'stock',
    fairMarketValue: fmv,
    sharePrice,
    priceChange24h,
    volume,
    weights: {
      characterProminence: characterWeight,
      publisherLiquidity: publisherWeight,
      creatorImpact: creatorWeight,
      storylineSignificance: storylineWeight,
      coverRarity: coverRarityWeight,
      franchiseValue: franchiseWeight,
      marketDynamics: marketWeight,
      grade: gradeWeight,
      era: eraWeight,
      keyIssue: keyIssueWeight,
    },
    totalMultiplier: Math.round(compositeMultiplier * 100) / 100,
    floor: effectiveFloor,
    ceiling: effectiveCeiling,
    wasFloorApplied,
    wasCeilingApplied,
  };
}
