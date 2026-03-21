import type { 
  CharacterContext, 
  PublisherContext, 
  CreatorContext, 
  StorylineContext, 
  FranchiseContext, 
  CoverRarityContext, 
  GradeContext, 
  MarketContext,
  Era,
  WeightOutput 
} from './types';

const CHARACTER_TIER_WEIGHTS: Record<string, number> = {
  'a_list': 5.0,
  'b_list': 2.5,
  'c_list': 1.5,
  'foreign': 1.8,
  'villain': 2.2,
  'sidekick': 1.4,
  'team': 3.0,
};

const PUBLISHER_TIER_WEIGHTS: Record<string, { liquidity: number; stability: number; volatility: number }> = {
  'major': { liquidity: 1.0, stability: 0.95, volatility: 0.15 },
  'mid_tier': { liquidity: 0.7, stability: 0.80, volatility: 0.25 },
  'indie': { liquidity: 0.4, stability: 0.60, volatility: 0.45 },
  'underground': { liquidity: 0.2, stability: 0.40, volatility: 0.70 },
};

const CREATOR_ROLE_WEIGHTS: Record<string, number> = {
  'cover_artist': 2.5,
  'artist': 2.0,
  'writer': 1.8,
  'editor': 0.8,
  'inker': 0.6,
  'colorist': 0.5,
};

const STORYLINE_SIGNIFICANCE_WEIGHTS: Record<string, number> = {
  'legendary': 8.0,
  'classic': 4.0,
  'notable': 2.0,
  'standard': 1.0,
};

const CROSSOVER_MULTIPLIERS: Record<string, number> = {
  'universe': 3.0,
  'multi_title': 2.0,
  'single_title': 1.3,
  'arc': 1.0,
};

const VARIANT_TYPE_MULTIPLIERS: Record<string, number> = {
  'regular': 1.0,
  'ratio': 1.0,
  'incentive': 2.5,
  'convention': 3.5,
  'newsstand': 1.8,
  'foreign': 2.0,
  'error': 5.0,
  'sketch': 4.0,
  'virgin': 1.5,
};

const RATIO_MULTIPLIERS: Record<string, number> = {
  '1:10': 2.5,
  '1:15': 3.5,
  '1:20': 4.5,
  '1:25': 6.0,
  '1:50': 12.0,
  '1:75': 18.0,
  '1:100': 25.0,
  '1:150': 35.0,
  '1:200': 50.0,
  '1:250': 65.0,
  '1:500': 120.0,
  '1:1000': 250.0,
};

const ERA_MULTIPLIERS: Record<Era, { scarcity: number; collectibility: number; conditionSensitivity: number }> = {
  'golden': { scarcity: 10.0, collectibility: 5.0, conditionSensitivity: 4.0 },
  'silver': { scarcity: 5.0, collectibility: 4.0, conditionSensitivity: 3.0 },
  'bronze': { scarcity: 2.5, collectibility: 2.5, conditionSensitivity: 2.0 },
  'copper': { scarcity: 1.5, collectibility: 1.5, conditionSensitivity: 1.5 },
  'modern': { scarcity: 1.0, collectibility: 1.0, conditionSensitivity: 1.2 },
  'post_modern': { scarcity: 0.8, collectibility: 0.9, conditionSensitivity: 1.0 },
};

const KEY_ISSUE_MULTIPLIERS: Record<string, number> = {
  'mega_grail': 100.0,
  'major_key': 15.0,
  'minor_key': 4.0,
  'spec': 2.0,
  'common': 1.0,
};

const GRADE_CURVE: Record<number, number> = {
  10.0: 20.0,
  9.9: 12.0,
  9.8: 6.0,
  9.6: 3.5,
  9.4: 2.4,
  9.2: 1.9,
  9.0: 1.5,
  8.5: 1.25,
  8.0: 1.0,
  7.5: 0.80,
  7.0: 0.65,
  6.5: 0.52,
  6.0: 0.42,
  5.5: 0.34,
  5.0: 0.27,
  4.5: 0.21,
  4.0: 0.16,
  3.5: 0.12,
  3.0: 0.09,
  2.5: 0.07,
  2.0: 0.05,
  1.5: 0.035,
  1.0: 0.02,
  0.5: 0.01,
};

const RESTORATION_PENALTIES: Record<string, number> = {
  'slight': 0.65,
  'moderate': 0.40,
  'extensive': 0.15,
};

const CERTIFICATION_MULTIPLIERS: Record<string, number> = {
  'cgc': 1.0,
  'cbcs': 0.95,
  'pgx': 0.85,
  'raw': 0.70,
};

const LABEL_MULTIPLIERS: Record<string, number> = {
  'universal': 1.0,
  'signature_series': 1.25,
  'qualified': 0.85,
  'restored': 0.60,
};

export function calculateCharacterProminenceWeight(characters: CharacterContext[]): WeightOutput {
  if (!characters || characters.length === 0) {
    return { weight: 1.0, breakdown: {}, confidence: 0.5 };
  }

  const breakdown: Record<string, number> = {};
  let totalWeight = 0;
  let maxWeight = 0;

  for (const char of characters) {
    const tierWeight = CHARACTER_TIER_WEIGHTS[char.tier] || 1.0;
    
    let mediaMultiplier = 1.0;
    if (char.mediaPresence) {
      mediaMultiplier += char.mediaPresence.movies * 0.3;
      mediaMultiplier += char.mediaPresence.tvShows * 0.15;
      mediaMultiplier += char.mediaPresence.games * 0.05;
      if (char.mediaPresence.announced) mediaMultiplier *= 1.25;
    }

    let appearanceMultiplier = 1.0;
    if (char.appearanceCount) {
      if (char.appearanceCount > 1000) appearanceMultiplier = 1.5;
      else if (char.appearanceCount > 500) appearanceMultiplier = 1.3;
      else if (char.appearanceCount > 100) appearanceMultiplier = 1.15;
    }

    const charWeight = tierWeight * mediaMultiplier * appearanceMultiplier;
    breakdown[char.name] = Math.round(charWeight * 100) / 100;
    totalWeight += charWeight;
    maxWeight = Math.max(maxWeight, charWeight);
  }

  const weight = Math.max(maxWeight, totalWeight * 0.3);
  const normalizedWeight = Math.min(weight, 25.0);

  return {
    weight: Math.round(normalizedWeight * 100) / 100,
    breakdown,
    confidence: Math.min(characters.length / 3, 1.0),
  };
}

export function calculatePublisherLiquidityWeight(publisher: PublisherContext): WeightOutput {
  const tierData = PUBLISHER_TIER_WEIGHTS[publisher.tier] || PUBLISHER_TIER_WEIGHTS['indie'];
  
  const liquidityFactor = tierData.liquidity * (publisher.avgLiquidity || 1.0);
  const stabilityFactor = tierData.stability;
  
  const marketShareBonus = Math.min(publisher.marketShare * 2, 0.5);
  
  const weight = liquidityFactor * (1 + stabilityFactor) * (1 + marketShareBonus);

  return {
    weight: Math.round(Math.min(weight, 3.0) * 100) / 100,
    breakdown: {
      liquidity: liquidityFactor,
      stability: stabilityFactor,
      marketShare: marketShareBonus,
    },
    confidence: 0.9,
  };
}

export function calculateCreatorImpactWeight(creators: CreatorContext[]): WeightOutput {
  if (!creators || creators.length === 0) {
    return { weight: 1.0, breakdown: {}, confidence: 0.5 };
  }

  const breakdown: Record<string, number> = {};
  let maxWeight = 0;

  for (const creator of creators) {
    const roleWeight = CREATOR_ROLE_WEIGHTS[creator.role] || 1.0;
    
    let popularityMultiplier = 1.0;
    if (creator.popularity > 90) popularityMultiplier = 2.5;
    else if (creator.popularity > 75) popularityMultiplier = 1.8;
    else if (creator.popularity > 50) popularityMultiplier = 1.3;

    let coverCountBonus = 1.0;
    if (creator.coverCount) {
      if (creator.coverCount > 500) coverCountBonus = 1.5;
      else if (creator.coverCount > 200) coverCountBonus = 1.3;
      else if (creator.coverCount > 50) coverCountBonus = 1.15;
    }

    const activeBonus = creator.currentlyActive ? 1.1 : 1.0;
    const runsBonus = creator.significantRuns ? 1 + creator.significantRuns.length * 0.1 : 1.0;

    const creatorWeight = roleWeight * popularityMultiplier * coverCountBonus * activeBonus * runsBonus;
    breakdown[`${creator.name} (${creator.role})`] = Math.round(creatorWeight * 100) / 100;
    maxWeight = Math.max(maxWeight, creatorWeight);
  }

  return {
    weight: Math.round(Math.min(maxWeight, 8.0) * 100) / 100,
    breakdown,
    confidence: Math.min(creators.length / 2, 1.0),
  };
}

export function calculateStorylineSignificanceWeight(storylines: StorylineContext[]): WeightOutput {
  if (!storylines || storylines.length === 0) {
    return { weight: 1.0, breakdown: {}, confidence: 0.3 };
  }

  const breakdown: Record<string, number> = {};
  let maxWeight = 0;

  for (const storyline of storylines) {
    const significanceWeight = STORYLINE_SIGNIFICANCE_WEIGHTS[storyline.significance] || 1.0;
    const crossoverMultiplier = CROSSOVER_MULTIPLIERS[storyline.crossoverLevel] || 1.0;
    
    let issueCountBonus = 1.0;
    if (storyline.issueCount > 20) issueCountBonus = 1.3;
    else if (storyline.issueCount > 10) issueCountBonus = 1.15;

    const storylineWeight = significanceWeight * crossoverMultiplier * issueCountBonus;
    breakdown[storyline.name] = Math.round(storylineWeight * 100) / 100;
    maxWeight = Math.max(maxWeight, storylineWeight);
  }

  return {
    weight: Math.round(Math.min(maxWeight, 12.0) * 100) / 100,
    breakdown,
    confidence: 0.85,
  };
}

export function calculateCoverRarityWeight(coverRarity: CoverRarityContext): WeightOutput {
  const variantMult = VARIANT_TYPE_MULTIPLIERS[coverRarity.variantType] || 1.0;
  
  let ratioMult = 1.0;
  if (coverRarity.variantRatio && RATIO_MULTIPLIERS[coverRarity.variantRatio]) {
    ratioMult = RATIO_MULTIPLIERS[coverRarity.variantRatio];
  }

  let printRunScarcity = 1.0;
  if (coverRarity.printRunEstimate) {
    if (coverRarity.printRunEstimate < 5000) printRunScarcity = 5.0;
    else if (coverRarity.printRunEstimate < 20000) printRunScarcity = 3.0;
    else if (coverRarity.printRunEstimate < 50000) printRunScarcity = 2.0;
    else if (coverRarity.printRunEstimate < 100000) printRunScarcity = 1.5;
  }

  let censusMult = 1.0;
  const totalPopulation = (coverRarity.censusPopulation || 0) + 
                          (coverRarity.cgcPopulation || 0) + 
                          (coverRarity.cbcsPopulation || 0);
  if (totalPopulation > 0) {
    if (totalPopulation < 10) censusMult = 6.0;
    else if (totalPopulation < 50) censusMult = 4.0;
    else if (totalPopulation < 200) censusMult = 2.5;
    else if (totalPopulation < 1000) censusMult = 1.5;
  }

  const weight = variantMult * ratioMult * Math.sqrt(printRunScarcity) * Math.sqrt(censusMult);

  return {
    weight: Math.round(Math.min(weight, 150.0) * 100) / 100,
    breakdown: {
      variant: variantMult,
      ratio: ratioMult,
      printRun: printRunScarcity,
      census: censusMult,
    },
    confidence: coverRarity.censusPopulation ? 0.95 : 0.6,
  };
}

export function calculateFranchiseValueWeight(franchises: FranchiseContext[]): WeightOutput {
  if (!franchises || franchises.length === 0) {
    return { weight: 1.0, breakdown: {}, confidence: 0.3 };
  }

  const breakdown: Record<string, number> = {};
  let maxWeight = 0;

  for (const franchise of franchises) {
    let weight = 1.0;
    
    const mediaPower = franchise.movieCount * 0.4 + franchise.tvShowCount * 0.2;
    weight += Math.min(mediaPower, 4.0);

    if (franchise.upcomingMedia) weight *= 1.5;

    const merchandiseFactor = Math.log10(franchise.merchandiseValue + 1) * 0.2;
    weight += Math.min(merchandiseFactor, 1.0);

    const characterDepth = Math.min(franchise.characterCount * 0.05, 1.0);
    weight += characterDepth;

    breakdown[franchise.name] = Math.round(weight * 100) / 100;
    maxWeight = Math.max(maxWeight, weight);
  }

  return {
    weight: Math.round(Math.min(maxWeight, 10.0) * 100) / 100,
    breakdown,
    confidence: 0.85,
  };
}

export function calculateMarketDynamicsWeight(market?: MarketContext): WeightOutput {
  if (!market) {
    return { weight: 1.0, breakdown: {}, confidence: 0.3 };
  }

  const breakdown: Record<string, number> = {};
  let weight = 1.0;

  if (market.recentSalesVelocity) {
    const velocityFactor = Math.min(market.recentSalesVelocity / 10, 1.5);
    weight *= (1 + velocityFactor * 0.3);
    breakdown.velocity = velocityFactor;
  }

  if (market.speculationHeat) {
    const heatFactor = market.speculationHeat / 100;
    weight *= (1 + heatFactor * 0.5);
    breakdown.speculation = heatFactor;
  }

  if (market.mediaAnnouncement) {
    let announcementMult = 1.0;
    switch (market.announcementType) {
      case 'movie': announcementMult = 2.5; break;
      case 'tv': announcementMult = 1.8; break;
      case 'game': announcementMult = 1.4; break;
      case 'reboot': announcementMult = 1.6; break;
    }
    weight *= announcementMult;
    breakdown.media = announcementMult;
  }

  if (market.seasonalFactor) {
    weight *= market.seasonalFactor;
    breakdown.seasonal = market.seasonalFactor;
  } else {
    const month = new Date().getMonth();
    if (month === 11 || month === 0) weight *= 1.08;
    else if (month >= 5 && month <= 7) weight *= 1.05;
  }

  return {
    weight: Math.round(Math.min(weight, 5.0) * 100) / 100,
    breakdown,
    confidence: market.recentSalesVelocity ? 0.9 : 0.5,
  };
}

export function calculateGradeWeight(grade?: GradeContext, era: Era = 'modern'): WeightOutput {
  if (!grade) {
    return { weight: 0.7, breakdown: { raw: 0.7 }, confidence: 0.4 };
  }

  const roundedGrade = Math.round(grade.grade * 2) / 2;
  let baseMultiplier = GRADE_CURVE[roundedGrade] || 1.0;

  const eraData = ERA_MULTIPLIERS[era];
  const sensitivityAdjustment = Math.pow(baseMultiplier, eraData.conditionSensitivity / 2);
  
  const certMult = CERTIFICATION_MULTIPLIERS[grade.certification || 'raw'] || 1.0;
  const labelMult = LABEL_MULTIPLIERS[grade.label || 'universal'] || 1.0;

  let restorationPenalty = 1.0;
  if (grade.isRestored && grade.restorationLevel) {
    restorationPenalty = RESTORATION_PENALTIES[grade.restorationLevel] || 0.5;
  }

  const weight = sensitivityAdjustment * certMult * labelMult * restorationPenalty;

  return {
    weight: Math.round(Math.min(weight, 30.0) * 100) / 100,
    breakdown: {
      base: baseMultiplier,
      eraSensitivity: sensitivityAdjustment,
      certification: certMult,
      label: labelMult,
      restoration: restorationPenalty,
    },
    confidence: grade.certification === 'cgc' || grade.certification === 'cbcs' ? 0.98 : 0.6,
  };
}

export function calculateEraWeight(era: Era): WeightOutput {
  const eraData = ERA_MULTIPLIERS[era] || ERA_MULTIPLIERS['modern'];
  
  const weight = eraData.scarcity * 0.4 + eraData.collectibility * 0.6;

  return {
    weight: Math.round(weight * 100) / 100,
    breakdown: {
      scarcity: eraData.scarcity,
      collectibility: eraData.collectibility,
      conditionSensitivity: eraData.conditionSensitivity,
    },
    confidence: 0.95,
  };
}

export function calculateKeyIssueWeight(isKeyIssue: boolean, keyTier: string, keyCategory?: string): WeightOutput {
  if (!isKeyIssue) {
    return { weight: 1.0, breakdown: { tier: 1.0 }, confidence: 0.9 };
  }

  const tierMult = KEY_ISSUE_MULTIPLIERS[keyTier] || 1.0;

  let categoryBonus = 1.0;
  if (keyCategory) {
    const cat = keyCategory.toLowerCase();
    if (cat.includes('first appearance')) categoryBonus = 1.5;
    else if (cat.includes('death')) categoryBonus = 1.3;
    else if (cat.includes('origin')) categoryBonus = 1.4;
    else if (cat.includes('wedding')) categoryBonus = 1.1;
    else if (cat.includes('costume')) categoryBonus = 1.1;
  }

  const weight = tierMult * categoryBonus;

  return {
    weight: Math.round(Math.min(weight, 150.0) * 100) / 100,
    breakdown: {
      tier: tierMult,
      category: categoryBonus,
    },
    confidence: 0.95,
  };
}

export const WEIGHT_CALCULATORS = {
  characterProminence: calculateCharacterProminenceWeight,
  publisherLiquidity: calculatePublisherLiquidityWeight,
  creatorImpact: calculateCreatorImpactWeight,
  storylineSignificance: calculateStorylineSignificanceWeight,
  coverRarity: calculateCoverRarityWeight,
  franchiseValue: calculateFranchiseValueWeight,
  marketDynamics: calculateMarketDynamicsWeight,
  grade: calculateGradeWeight,
  era: calculateEraWeight,
  keyIssue: calculateKeyIssueWeight,
};
