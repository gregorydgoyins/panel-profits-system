export const SHARES_PER_COPY = 100;

export interface PricingContext {
  estimatedValue?: number;
  era?: string;
  publisher?: string;
  issueNumber?: number;
  year?: number;
  
  isKeyIssue?: boolean;
  keyCategory?: string;
  keyTier?: 'mega' | 'major' | 'minor' | 'spec';
  firstAppearanceOf?: string;
  
  variantType?: 'regular' | 'newsstand' | 'direct' | 'ratio' | 'incentive' | 'convention' | 'foreign' | 'error';
  variantRatio?: string;
  isForeignEdition?: boolean;
  foreignCountry?: string;
  
  grade?: number;
  isRestored?: boolean;
  restorationLevel?: 'slight' | 'moderate' | 'extensive';
  
  printRunEstimate?: number;
  censusPopulation?: number;
  
  hasMediaBoost?: boolean;
  mediaType?: 'movie' | 'tv' | 'game' | 'announced';
  speculationHeat?: number;
  
  id?: string;
}

export interface PricingResult {
  fairMarketValue: number;
  sharePrice: number;
  componentMultipliers: {
    scarcity: number;
    era: number;
    publisher: number;
    keyIssue: number;
    variant: number;
    grade: number;
    market: number;
    total: number;
  };
  priceFloor: number;
  priceCeiling: number;
  wasFloorApplied: boolean;
  wasCeilingApplied: boolean;
}

const ERA_SCARCITY_BASELINE: Record<string, { multiplier: number; printRunBase: number; conditionSensitivity: number }> = {
  'golden': { multiplier: 8.5, printRunBase: 150000, conditionSensitivity: 3.5 },
  'silver': { multiplier: 4.2, printRunBase: 300000, conditionSensitivity: 2.8 },
  'bronze': { multiplier: 2.1, printRunBase: 200000, conditionSensitivity: 2.0 },
  'copper': { multiplier: 1.5, printRunBase: 150000, conditionSensitivity: 1.6 },
  'modern': { multiplier: 1.0, printRunBase: 100000, conditionSensitivity: 1.2 },
  'post-modern': { multiplier: 0.85, printRunBase: 50000, conditionSensitivity: 1.0 },
  'indie': { multiplier: 0.9, printRunBase: 30000, conditionSensitivity: 1.1 },
};

const PUBLISHER_TIERS: Record<string, { multiplier: number; printRunModifier: number }> = {
  'marvel': { multiplier: 1.25, printRunModifier: 1.3 },
  'dc': { multiplier: 1.20, printRunModifier: 1.25 },
  'image': { multiplier: 1.08, printRunModifier: 0.4 },
  'dark horse': { multiplier: 1.05, printRunModifier: 0.35 },
  'idw': { multiplier: 1.02, printRunModifier: 0.25 },
  'boom': { multiplier: 1.02, printRunModifier: 0.2 },
  'valiant': { multiplier: 1.15, printRunModifier: 0.15 },
  'dynamite': { multiplier: 1.0, printRunModifier: 0.2 },
  'aftershock': { multiplier: 1.0, printRunModifier: 0.1 },
  'default': { multiplier: 1.0, printRunModifier: 0.3 },
};

const VARIANT_RATIO_MULTIPLIERS: Record<string, number> = {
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

const EDITION_MULTIPLIERS: Record<string, number> = {
  'regular': 1.0,
  'direct': 1.0,
  'newsstand': 1.8,
  'ratio': 1.0,
  'incentive': 2.5,
  'convention': 3.0,
  'foreign': 1.5,
  'error': 4.0,
};

const FOREIGN_EDITION_MULTIPLIERS: Record<string, number> = {
  'uk': 2.5,
  'canada': 1.8,
  'australia': 2.2,
  'germany': 2.0,
  'france': 1.9,
  'spain': 1.7,
  'italy': 1.8,
  'brazil': 2.3,
  'mexico': 1.6,
  'japan': 3.0,
  'default': 1.5,
};

const KEY_ISSUE_TIERS: Record<string, { multiplier: number; floorMultiplier: number }> = {
  'mega': { multiplier: 100.0, floorMultiplier: 50.0 },
  'major': { multiplier: 15.0, floorMultiplier: 8.0 },
  'minor': { multiplier: 3.5, floorMultiplier: 2.0 },
  'spec': { multiplier: 1.8, floorMultiplier: 1.2 },
  'first_appearance_a_list': { multiplier: 50.0, floorMultiplier: 25.0 },
  'first_appearance_b_list': { multiplier: 12.0, floorMultiplier: 6.0 },
  'first_appearance_c_list': { multiplier: 4.0, floorMultiplier: 2.0 },
  'first_appearance_d_list': { multiplier: 2.0, floorMultiplier: 1.2 },
  'death': { multiplier: 3.0, floorMultiplier: 1.5 },
  'origin': { multiplier: 4.0, floorMultiplier: 2.0 },
  'wedding': { multiplier: 2.5, floorMultiplier: 1.3 },
  'costume_change': { multiplier: 2.0, floorMultiplier: 1.2 },
  'default': { multiplier: 1.0, floorMultiplier: 1.0 },
};

const GRADE_CURVE: Record<number, number> = {
  10.0: 15.0,
  9.9: 10.0,
  9.8: 5.5,
  9.6: 3.2,
  9.4: 2.2,
  9.2: 1.7,
  9.0: 1.4,
  8.5: 1.15,
  8.0: 1.0,
  7.5: 0.85,
  7.0: 0.72,
  6.5: 0.60,
  6.0: 0.50,
  5.5: 0.42,
  5.0: 0.35,
  4.5: 0.28,
  4.0: 0.22,
  3.5: 0.17,
  3.0: 0.13,
  2.5: 0.10,
  2.0: 0.07,
  1.5: 0.05,
  1.0: 0.03,
  0.5: 0.02,
};

const RESTORATION_PENALTIES: Record<string, number> = {
  'slight': 0.70,
  'moderate': 0.45,
  'extensive': 0.20,
};

const MEDIA_BOOST_MULTIPLIERS: Record<string, number> = {
  'movie': 2.5,
  'tv': 1.8,
  'game': 1.4,
  'announced': 1.3,
};

const ERA_FLOORS: Record<string, number> = {
  'golden': 500,
  'silver': 100,
  'bronze': 25,
  'copper': 10,
  'modern': 5,
  'post-modern': 3,
  'indie': 3,
  'default': 3,
};

const ERA_CEILINGS: Record<string, number> = {
  'golden': 10000000,
  'silver': 5000000,
  'bronze': 1000000,
  'copper': 500000,
  'modern': 250000,
  'post-modern': 100000,
  'indie': 100000,
  'default': 50000,
};

function getEraKey(era?: string): string {
  if (!era) return 'modern';
  const e = era.toLowerCase();
  if (e.includes('golden')) return 'golden';
  if (e.includes('silver')) return 'silver';
  if (e.includes('bronze')) return 'bronze';
  if (e.includes('copper')) return 'copper';
  if (e.includes('post-modern') || e.includes('postmodern')) return 'post-modern';
  if (e.includes('indie') || e.includes('digital')) return 'indie';
  if (e.includes('modern')) return 'modern';
  return 'modern';
}

function getPublisherKey(publisher?: string): string {
  if (!publisher) return 'default';
  const p = publisher.toLowerCase();
  for (const key of Object.keys(PUBLISHER_TIERS)) {
    if (p.includes(key)) return key;
  }
  return 'default';
}

function getGradeMultiplier(grade: number, eraSensitivity: number): number {
  const roundedGrade = Math.round(grade * 2) / 2;
  const baseMultiplier = GRADE_CURVE[roundedGrade] || 1.0;
  const sensitivityAdjustment = Math.pow(baseMultiplier, eraSensitivity / 2);
  return sensitivityAdjustment;
}

function calculateScarcityIndex(ctx: PricingContext, eraKey: string, publisherKey: string): number {
  const eraData = ERA_SCARCITY_BASELINE[eraKey] || ERA_SCARCITY_BASELINE['modern'];
  const publisherData = PUBLISHER_TIERS[publisherKey] || PUBLISHER_TIERS['default'];
  
  let estimatedPrintRun = ctx.printRunEstimate || (eraData.printRunBase * publisherData.printRunModifier);
  
  if (ctx.year) {
    if (ctx.year < 1950) estimatedPrintRun *= 0.3;
    else if (ctx.year < 1960) estimatedPrintRun *= 0.5;
    else if (ctx.year < 1970) estimatedPrintRun *= 0.7;
    else if (ctx.year < 1980) estimatedPrintRun *= 0.8;
    else if (ctx.year < 1990) estimatedPrintRun *= 0.9;
    else if (ctx.year > 2020) estimatedPrintRun *= 0.6;
  }
  
  const printRunIndex = Math.max(1, 500000 / Math.max(estimatedPrintRun, 1000));
  
  let censusRarity = 1.0;
  if (ctx.censusPopulation !== undefined) {
    if (ctx.censusPopulation < 10) censusRarity = 5.0;
    else if (ctx.censusPopulation < 50) censusRarity = 3.0;
    else if (ctx.censusPopulation < 200) censusRarity = 2.0;
    else if (ctx.censusPopulation < 1000) censusRarity = 1.5;
    else if (ctx.censusPopulation < 5000) censusRarity = 1.2;
  }
  
  return Math.min(printRunIndex * censusRarity, 50);
}

function calculateVariantMultiplier(ctx: PricingContext): number {
  let multiplier = 1.0;
  
  const editionMult = EDITION_MULTIPLIERS[ctx.variantType || 'regular'] || 1.0;
  multiplier *= editionMult;
  
  if (ctx.variantRatio && VARIANT_RATIO_MULTIPLIERS[ctx.variantRatio]) {
    multiplier *= VARIANT_RATIO_MULTIPLIERS[ctx.variantRatio];
  }
  
  if (ctx.isForeignEdition) {
    const countryKey = ctx.foreignCountry?.toLowerCase() || 'default';
    const foreignMult = FOREIGN_EDITION_MULTIPLIERS[countryKey] || FOREIGN_EDITION_MULTIPLIERS['default'];
    multiplier *= foreignMult;
  }
  
  return multiplier;
}

function calculateKeyIssueMultiplier(ctx: PricingContext): number {
  if (!ctx.isKeyIssue) return 1.0;
  
  const tierKey = ctx.keyTier || 
    (ctx.keyCategory?.toLowerCase().includes('major') ? 'major' : 
     ctx.keyCategory?.toLowerCase().includes('minor') ? 'minor' : 'spec');
  
  const tierData = KEY_ISSUE_TIERS[tierKey] || KEY_ISSUE_TIERS['default'];
  
  let multiplier = tierData.multiplier;
  
  if (ctx.firstAppearanceOf) {
    const charLower = ctx.firstAppearanceOf.toLowerCase();
    if (['spider-man', 'batman', 'superman', 'wolverine', 'venom', 'deadpool', 'hulk', 'iron man', 'captain america', 'thor', 'wonder woman', 'flash', 'green lantern', 'aquaman', 'x-men', 'fantastic four', 'avengers', 'justice league'].some(c => charLower.includes(c))) {
      multiplier = Math.max(multiplier, KEY_ISSUE_TIERS['first_appearance_a_list'].multiplier);
    } else if (['gambit', 'rogue', 'nightwing', 'batgirl', 'harley quinn', 'poison ivy', 'magneto', 'thanos', 'darkseid', 'joker', 'catwoman', 'black panther', 'storm', 'jean grey', 'cyclops', 'cable', 'carnage', 'mystique'].some(c => charLower.includes(c))) {
      multiplier = Math.max(multiplier, KEY_ISSUE_TIERS['first_appearance_b_list'].multiplier);
    } else {
      multiplier = Math.max(multiplier, KEY_ISSUE_TIERS['first_appearance_c_list'].multiplier);
    }
  }
  
  return multiplier;
}

function calculateGradeMultiplier(ctx: PricingContext, eraKey: string): number {
  if (ctx.grade === undefined) return 1.0;
  
  const eraData = ERA_SCARCITY_BASELINE[eraKey] || ERA_SCARCITY_BASELINE['modern'];
  let gradeMultiplier = getGradeMultiplier(ctx.grade, eraData.conditionSensitivity);
  
  if (ctx.isRestored && ctx.restorationLevel) {
    const penalty = RESTORATION_PENALTIES[ctx.restorationLevel] || 0.5;
    gradeMultiplier *= penalty;
  }
  
  return gradeMultiplier;
}

function calculateMarketMultiplier(ctx: PricingContext): number {
  let multiplier = 1.0;
  
  if (ctx.hasMediaBoost && ctx.mediaType) {
    multiplier *= MEDIA_BOOST_MULTIPLIERS[ctx.mediaType] || 1.0;
  }
  
  if (ctx.speculationHeat !== undefined) {
    const heatMultiplier = 1 + (Math.min(ctx.speculationHeat, 100) / 100) * 0.5;
    multiplier *= heatMultiplier;
  }
  
  const month = new Date().getMonth();
  if (month === 11 || month === 0) {
    multiplier *= 1.08;
  } else if (month >= 5 && month <= 7) {
    multiplier *= 1.05;
  }
  
  return multiplier;
}

function applyVolatilityDampening(value: number, ctx: PricingContext): number {
  if (!ctx.id) return value;
  
  let hash = 0;
  for (let i = 0; i < ctx.id.length; i++) {
    const char = ctx.id.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  
  const noise = ((Math.abs(hash) % 1000) / 1000 - 0.5) * 0.05;
  return value * (1 + noise);
}

export function computeFairMarketValue(ctx: PricingContext): PricingResult {
  const eraKey = getEraKey(ctx.era);
  const publisherKey = getPublisherKey(ctx.publisher);
  
  const eraData = ERA_SCARCITY_BASELINE[eraKey] || ERA_SCARCITY_BASELINE['modern'];
  const publisherData = PUBLISHER_TIERS[publisherKey] || PUBLISHER_TIERS['default'];
  
  let baseValue = ctx.estimatedValue || 10;
  
  const scarcityMultiplier = calculateScarcityIndex(ctx, eraKey, publisherKey);
  const eraMultiplier = eraData.multiplier;
  const publisherMultiplier = publisherData.multiplier;
  const keyIssueMultiplier = calculateKeyIssueMultiplier(ctx);
  const variantMultiplier = calculateVariantMultiplier(ctx);
  const gradeMultiplier = calculateGradeMultiplier(ctx, eraKey);
  const marketMultiplier = calculateMarketMultiplier(ctx);
  
  const totalMultiplier = (scarcityMultiplier * 0.3 + 1) * 
                          eraMultiplier * 
                          publisherMultiplier * 
                          keyIssueMultiplier * 
                          variantMultiplier * 
                          gradeMultiplier * 
                          marketMultiplier;
  
  let fmv = baseValue * totalMultiplier;
  
  fmv = applyVolatilityDampening(fmv, ctx);
  
  const priceFloor = ERA_FLOORS[eraKey] || ERA_FLOORS['default'];
  const priceCeiling = ERA_CEILINGS[eraKey] || ERA_CEILINGS['default'];
  
  let wasFloorApplied = false;
  let wasCeilingApplied = false;
  
  if (fmv < priceFloor) {
    fmv = priceFloor;
    wasFloorApplied = true;
  }
  
  if (fmv > priceCeiling) {
    fmv = priceCeiling;
    wasCeilingApplied = true;
  }
  
  fmv = Math.round(fmv * 100) / 100;
  
  const sharePrice = Math.round((fmv / SHARES_PER_COPY) * 100) / 100;
  
  return {
    fairMarketValue: fmv,
    sharePrice,
    componentMultipliers: {
      scarcity: Math.round(scarcityMultiplier * 100) / 100,
      era: eraMultiplier,
      publisher: publisherMultiplier,
      keyIssue: keyIssueMultiplier,
      variant: variantMultiplier,
      grade: Math.round(gradeMultiplier * 100) / 100,
      market: Math.round(marketMultiplier * 100) / 100,
      total: Math.round(totalMultiplier * 100) / 100,
    },
    priceFloor,
    priceCeiling,
    wasFloorApplied,
    wasCeilingApplied,
  };
}

export function computeSharePrice(ctx: PricingContext): number {
  return computeFairMarketValue(ctx).sharePrice;
}

export function computePriceChange(ctx: PricingContext): number {
  if (!ctx.id) return 0;
  
  let hash = 0;
  for (let i = 0; i < ctx.id.length; i++) {
    const char = ctx.id.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  
  const seed = ((Math.abs(hash) % 10000) / 10000);
  
  let keyBoost = 0;
  if (ctx.isKeyIssue) {
    keyBoost = ctx.keyTier === 'mega' ? 12 : ctx.keyTier === 'major' ? 8 : 4;
  }
  
  const eraKey = getEraKey(ctx.era);
  const eraBoost = eraKey === 'golden' ? 5 : eraKey === 'silver' ? 3.5 : eraKey === 'bronze' ? 2 : 0;
  
  const mediaBoost = ctx.hasMediaBoost ? 8 : 0;
  
  const baseChange = (seed * 20) - 3;
  return Math.round((baseChange + keyBoost + eraBoost + mediaBoost) * 10) / 10;
}

export function computeVolume(ctx: PricingContext): number {
  const result = computeFairMarketValue(ctx);
  
  let hash = ctx.id ? Math.abs(hashCode(ctx.id)) : 1000;
  
  const valueMultiplier = Math.min(result.fairMarketValue / 100, 10);
  const keyMultiplier = ctx.isKeyIssue ? (ctx.keyTier === 'mega' ? 5 : 2.5) : 1;
  const variantMultiplier = result.componentMultipliers.variant > 1 ? 1.5 : 1;
  
  const baseVolume = (hash % 10000) + 1000;
  return Math.floor(baseVolume * valueMultiplier * keyMultiplier * variantMultiplier);
}

function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return hash;
}

export function formatPrice(value: number | undefined | null): string {
  if (value === undefined || value === null || isNaN(value)) {
    return '$0.00';
  }
  if (value >= 1000000) {
    return `$${(value / 1000000).toFixed(2)}M`;
  }
  if (value >= 100000) {
    return `$${(value / 1000).toFixed(1)}K`;
  }
  return `$${value.toFixed(2)}`;
}

export function formatPriceChange(change: number): string {
  const sign = change >= 0 ? '+' : '';
  return `${sign}${change.toFixed(1)}%`;
}

export function formatVolume(volume: number): string {
  if (volume >= 1000000) {
    return `${(volume / 1000000).toFixed(1)}M`;
  }
  if (volume >= 1000) {
    return `${(volume / 1000).toFixed(1)}K`;
  }
  return volume.toString();
}

export { 
  ERA_SCARCITY_BASELINE,
  PUBLISHER_TIERS,
  VARIANT_RATIO_MULTIPLIERS,
  EDITION_MULTIPLIERS,
  KEY_ISSUE_TIERS,
  GRADE_CURVE,
  MEDIA_BOOST_MULTIPLIERS,
};
