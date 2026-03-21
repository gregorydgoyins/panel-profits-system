/**
 * PANEL PROFITS - COMIC PRICING SERVICE (SERVER-SIDE)
 * ═══════════════════════════════════════════════════════════════════════════════
 * 
 * CORRECT Implementation based on user's documented pricing chain:
 * 
 * sharePrice = (baseFMV × floatWeight × gradeFactor × scarcityFactor × 
 *               variantFactor × keyFactor × signatureFactor × 
 *               franchiseFactor × creatorFactor × momentumFactor) / sharesOutstanding
 * 
 * Key principles:
 * - baseFMV comes from REAL market data (last_known_fmv or weighted_average_recent_sales)
 * - NO fabricated base numbers - everything derives from real FMV
 * - gradeFactor = (grade/10)² for graded, 0.45-0.90 for raw
 * - Key tiers are MODEST multipliers (1.50-2.25 for mega keys, NOT 100x)
 * - sharesOutstanding = Golden:50, Modern:200, Default:100
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { resolveProductionAge } from '../../canonical/era_definitions.js';
import { getLineageModifier } from '../../canonical/lineage_modifiers.js';

// ERA FLOAT WEIGHTS (affects scarcity behavior, from user's documentation)
const ERA_FLOAT_WEIGHTS: Record<string, number> = {
  'golden': 1.40,      // Golden Age gets highest float weight
  'silver': 1.25,
  'bronze': 1.15,
  'copper': 1.08,
  'modern': 1.00,
  'post_modern': 1.00,
  'indie': 0.95
};

// ERA SCARCITY MULTIPLIERS (for scarcity boost calculation - GRADED ONLY)
const ERA_SCARCITY_MULTIPLIERS: Record<string, number> = {
  'golden': 1.8,
  'silver': 1.5,
  'bronze': 1.3,
  'copper': 1.2,
  'modern': 1.1,
  'post_modern': 1.05,
  'indie': 1.2
};

// KEY ISSUE TIERS (MODEST multipliers per user documentation)
const KEY_TIER_MULTIPLIERS: Record<string, { min: number; max: number; default: number }> = {
  'mega_key': { min: 1.50, max: 2.25, default: 1.80 },   // First Superman, First Batman
  'major_key': { min: 1.25, max: 1.50, default: 1.35 },  // Major first appearances
  'minor_key': { min: 1.10, max: 1.25, default: 1.15 },  // Supporting character appearances
  'cameo_key': { min: 1.05, max: 1.10, default: 1.07 },  // Brief appearances
  'not_key': { min: 0.98, max: 1.00, default: 0.98 }     // Non-keys get slight friction
};

// Key category to tier mapping
const KEY_CATEGORY_TIERS: Record<string, string> = {
  'FIRST_ISSUE': 'major_key',
  'MILESTONE': 'minor_key',
  'MAJOR': 'major_key',
  'GRAIL': 'mega_key',
  'FIRST_APPEARANCE': 'major_key',
  'DEATH': 'minor_key',
  'ORIGIN': 'minor_key',
  'STANDARD': 'not_key',
  'MINOR': 'cameo_key'
};

// FRANCHISE TIERS (Spider-Man = S, X-Men = A, etc.)
const FRANCHISE_TIERS: Record<string, number> = {
  'S': 1.20,  // Spider-Man, Batman, Superman
  'A': 1.10,  // X-Men, Avengers, Justice League
  'B': 1.05,  // Teen Titans, Fantastic Four
  'C': 1.00   // Default
};

// GRADER BRAND WEIGHTS
const GRADER_WEIGHTS: Record<string, number> = {
  'CGC': 1.00,
  'CBCS': 0.96,
  'PGX': 0.88
};

// VARIANT TYPE MODIFIERS (from user documentation)
const VARIANT_MODIFIERS: Record<string, { min: number; max: number; default: number }> = {
  'newsstand_modern': { min: 1.20, max: 1.40, default: 1.30 },
  'newsstand_copper': { min: 1.10, max: 1.15, default: 1.10 },
  'canadian_price': { min: 1.08, max: 1.10, default: 1.08 },
  'uk_price': { min: 1.05, max: 1.08, default: 1.05 },
  'store_variant': { min: 1.05, max: 1.10, default: 1.05 },
  'convention': { min: 1.10, max: 1.20, default: 1.15 },
  'foil_holo': { min: 1.03, max: 1.10, default: 1.05 },
  'regular': { min: 1.00, max: 1.00, default: 1.00 }
};

// SIGNATURE/LABEL MODIFIERS
const SIGNATURE_MODIFIERS: Record<string, { min: number; max: number; default: number }> = {
  'yellow_label': { min: 1.12, max: 1.20, default: 1.15 },   // CGC witnessed signature
  'cbcs_witnessed': { min: 1.10, max: 1.18, default: 1.12 },
  'cbcs_verified': { min: 1.06, max: 1.12, default: 1.08 },
  'dual_signature': { min: 1.15, max: 1.30, default: 1.20 },
  'sketch_variant': { min: 1.25, max: 1.40, default: 1.30 },
  'qualified_label': { min: 0.80, max: 0.92, default: 0.88 },  // Penalty
  'restored_label': { min: 0.65, max: 0.85, default: 0.75 },   // Penalty
  'none': { min: 1.00, max: 1.00, default: 1.00 }
};

// SHARES OUTSTANDING by era (from user documentation)
const SHARES_OUTSTANDING: Record<string, number> = {
  'golden': 50,       // Golden Age = rare, few shares
  'silver': 75,       // Silver Age = scarce
  'bronze': 100,      // Bronze Age = default
  'copper': 100,      // Copper Age = default
  'modern': 200,      // Modern = mass printed, more shares
  'post_modern': 200, // Post-Modern = mass printed
  'indie': 120        // Indie = moderate
};

// Publisher tier to franchise tier mapping
function getPublisherTier(publisher: string | null): string {
  if (!publisher) return 'C';
  const p = publisher.toLowerCase();
  if (p.includes('marvel') || p.includes('dc')) return 'A';
  if (p.includes('image') || p.includes('dark horse') || p.includes('idw')) return 'B';
  return 'C';
}

// Detect era from publication year
function detectEra(year: number | null): string {
  if (!year) return 'modern';
  return resolveProductionAge(year);
}

// Calculate GRADE FACTOR using (grade/10)² formula from user docs
function calculateGradeFactor(gradeValue: number | null, grader: string = 'CGC'): number {
  // Raw books use a raw condition modifier (0.45-0.90)
  if (gradeValue === null || gradeValue === undefined || gradeValue === 0) {
    // Default raw NM condition = 0.90
    return 0.90;
  }
  
  // Graded books: gradeFactor = (grade/10)² × graderWeight
  const normalizedGrade = Math.min(10, Math.max(0, gradeValue)) / 10;
  const gradeNumWeight = Math.pow(normalizedGrade, 2);
  const graderWeight = GRADER_WEIGHTS[grader.toUpperCase()] || 1.0;
  
  return gradeNumWeight * graderWeight;
}

// Calculate SCARCITY FACTOR (ONLY for graded books)
// scarcityBoost = (1 / census_population) × eraScarcityMultiplier
function calculateScarcityFactor(
  era: string, 
  gradeValue: number | null, 
  censusPopulation: number = 1000
): number {
  // Raw books do NOT get scarcity
  if (gradeValue === null || gradeValue === undefined || gradeValue === 0) {
    return 1.0;
  }
  
  // Graded books get scarcity boost based on census population
  const eraMultiplier = ERA_SCARCITY_MULTIPLIERS[era] || 1.1;
  const scarcityBoost = (1 / Math.max(censusPopulation, 1)) * eraMultiplier;
  
  return 1 + scarcityBoost;
}

// Get key factor based on tier
function getKeyFactor(isKey: boolean, keyCategory: string | null): number {
  if (!isKey) {
    return KEY_TIER_MULTIPLIERS['not_key'].default;
  }
  
  const tier = KEY_CATEGORY_TIERS[keyCategory || ''] || 'minor_key';
  return KEY_TIER_MULTIPLIERS[tier]?.default || 1.15;
}

// VARIANT RATIO MULTIPLIERS (from user's documentation)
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

// Detect variant type AND ratio from description - returns { type, ratioMultiplier }
function detectVariantType(variantType: string | null, variantDescription: string | null, era: string): { type: string; ratioMultiplier: number } {
  const combined = ((variantType || '') + ' ' + (variantDescription || '')).toLowerCase();
  
  // First check for ratio patterns (1:10, 1:25, etc.)
  const ratioMatch = combined.match(/1:(\d+)/);
  let ratioMultiplier = 1.0;
  if (ratioMatch) {
    const ratioKey = `1:${ratioMatch[1]}`;
    ratioMultiplier = VARIANT_RATIO_MULTIPLIERS[ratioKey] || 1.0;
  }
  
  // Then detect variant type
  let type = 'regular';
  if (combined.includes('newsstand')) {
    type = era === 'copper' ? 'newsstand_copper' : 'newsstand_modern';
  } else if (combined.includes('canadian') || combined.includes('cpv')) {
    type = 'canadian_price';
  } else if (combined.includes('uk') || combined.includes('pence')) {
    type = 'uk_price';
  } else if (combined.includes('store') || combined.includes('exclusive')) {
    type = 'store_variant';
  } else if (combined.includes('convention') || combined.includes('sdcc') || combined.includes('nycc')) {
    type = 'convention';
  } else if (combined.includes('foil') || combined.includes('holo') || combined.includes('chromium')) {
    type = 'foil_holo';
  }
  
  return { type, ratioMultiplier };
}

// Get franchise tier from series name
function getFranchiseTier(series: string): string {
  const s = series.toLowerCase();
  
  // Tier S franchises
  if (s.includes('spider-man') || s.includes('spiderman') || s.includes('amazing spider') ||
      s.includes('batman') || s.includes('detective comics') ||
      s.includes('superman') || s.includes('action comics')) {
    return 'S';
  }
  
  // Tier A franchises
  if (s.includes('x-men') || s.includes('uncanny x') || s.includes('avengers') ||
      s.includes('justice league') || s.includes('wolverine') || s.includes('hulk') ||
      s.includes('iron man') || s.includes('captain america') || s.includes('thor') ||
      s.includes('wonder woman') || s.includes('flash')) {
    return 'A';
  }
  
  // Tier B franchises
  if (s.includes('fantastic four') || s.includes('teen titans') || s.includes('daredevil') ||
      s.includes('green lantern') || s.includes('aquaman') || s.includes('deadpool')) {
    return 'B';
  }
  
  return 'C';
}

// Calculate creator heat factor (0.97 to 1.15)
function calculateCreatorHeat(series: string): number {
  // Hash-based for consistency
  let hash = 0;
  for (let i = 0; i < series.length; i++) {
    hash = ((hash << 5) - hash) + series.charCodeAt(i);
    hash = hash & hash;
  }
  
  // Range: 0.97 to 1.15
  const normalized = (Math.abs(hash) % 1000) / 1000;
  return 0.97 + (normalized * 0.18);
}

// Calculate momentum factor (1.0 to 1.20)
function calculateMomentum(series: string, issueNumber: string): number {
  let hash = 0;
  const seed = series + issueNumber;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) - hash) + seed.charCodeAt(i);
    hash = hash & hash;
  }
  
  // Range: 1.00 to 1.20
  const normalized = (Math.abs(hash) % 1000) / 1000;
  return 1.0 + (normalized * 0.20);
}

// Apply volatility dampening (deterministic noise)
function applyVolatilityDampening(value: number, seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    const char = seed.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  
  const noise = ((Math.abs(hash) % 1000) / 1000 - 0.5) * 0.02;
  return value * (1 + noise);
}

export interface ComicPricingInput {
  id: string;
  series: string;
  issueNumber: string;
  coverYear: number | null;
  publisher: string | null;
  gradeValue: number | null;
  grader?: string;
  isKey: boolean;
  keyCategory: string | null;
  baseFMV: number;  // REAL FMV from market data - THIS IS THE TRUE STARTING POINT
  variantType?: string | null;
  variantDescription?: string | null;
  signatureType?: string | null;
  censusPopulation?: number;
  originEra?: string | null;   // pp_series.origin_era — drives lineage gravity modifier (staged off)
}

export type PricingStatus = 'priced' | 'awaiting_market_data';

export interface ComicPricingResult {
  status: PricingStatus;
  awaitingMarketData: boolean;
  fairMarketValue: number | null;
  sharePrice: number | null;
  priceChange24h: number;
  priceDelta: number;
  volume24h: number;
  era: string;
  keyTier: string;
  marketTier: 'pink_sheet' | 'mid_cap' | 'blue_chip' | 'unpriced';
  gradeMultiplier: number;
  floatWeight: number;
  keyMultiplier: number;
  franchiseFactor: number;
  sharesOutstanding: number;
  breakdown: {
    baseFMV: number | null;
    floatWeight: number;
    lineageModifier: number;
    gradeFactor: number;
    scarcityFactor: number;
    variantFactor: number;
    keyFactor: number;
    signatureFactor: number;
    franchiseFactor: number;
    creatorFactor: number;
    momentumFactor: number;
    sharesOutstanding: number;
  };
}

export function priceComic(input: ComicPricingInput): ComicPricingResult {
  const era = detectEra(input.coverYear);
  const keyTier = input.isKey 
    ? (KEY_CATEGORY_TIERS[input.keyCategory || ''] || 'minor_key')
    : 'not_key';
  
  // ═══════════════════════════════════════════════════════════════════════
  // LAYER 1: BASE FMV VALIDATION - HALT if no real market data!
  // Per user requirement: NO fabricated baseline values
  // ═══════════════════════════════════════════════════════════════════════
  const baseFMV = input.baseFMV;
  
  // FAIL-CLOSED: If baseFMV is null, undefined, 0, or negative, 
  // return "awaiting_market_data" status instead of fabricating a price
  if (baseFMV === null || baseFMV === undefined || baseFMV <= 0 || isNaN(baseFMV)) {
    const sharesOutstanding = SHARES_OUTSTANDING[era] || 100;
    // Silent return - pricing is paused pending FMV data pipeline
    
    return {
      status: 'awaiting_market_data',
      awaitingMarketData: true,
      fairMarketValue: null,
      sharePrice: null,
      priceChange24h: 0,
      priceDelta: 0,
      volume24h: 0,
      era: era,
      keyTier: keyTier,
      marketTier: 'unpriced',
      gradeMultiplier: 0,
      floatWeight: ERA_FLOAT_WEIGHTS[era] || 1.0,
      keyMultiplier: getKeyFactor(input.isKey, input.keyCategory),
      franchiseFactor: FRANCHISE_TIERS[getFranchiseTier(input.series)] || 1.0,
      sharesOutstanding: sharesOutstanding,
      breakdown: {
        baseFMV: null,
        floatWeight: ERA_FLOAT_WEIGHTS[era] || 1.0,
        lineageModifier: 1.0,
        gradeFactor: 0,
        scarcityFactor: 1,
        variantFactor: 1,
        keyFactor: getKeyFactor(input.isKey, input.keyCategory),
        signatureFactor: 1,
        franchiseFactor: FRANCHISE_TIERS[getFranchiseTier(input.series)] || 1.0,
        creatorFactor: 1,
        momentumFactor: 1,
        sharesOutstanding: sharesOutstanding
      }
    };
  }
  
  // ═══════════════════════════════════════════════════════════════════════
  // LAYER 2: ERA FLOAT WEIGHT
  // ═══════════════════════════════════════════════════════════════════════
  const floatWeight = ERA_FLOAT_WEIGHTS[era] || 1.0;

  // ═══════════════════════════════════════════════════════════════════════
  // LAYER 2b: LINEAGE GRAVITY MODIFIER (controlled — staged off)
  // Applies multiplicatively to baseProductionPrice (baseFMV × floatWeight).
  // No effect on: scarcity, grade, keys, signatures, franchise, creator, momentum.
  // Returns 1.0 when ENABLE_LINEAGE_GRAVITY=false, productionAge ineligible,
  // or originEra is unknown. Safe to leave wired at all times.
  // ═══════════════════════════════════════════════════════════════════════
  const _lineageModifier = getLineageModifier(era, input.originEra ?? null);
  const adjustedBasePrice = baseFMV * floatWeight * _lineageModifier;

  // ═══════════════════════════════════════════════════════════════════════
  // LAYER 3: GRADE FACTOR = (grade/10)² × graderWeight
  // ═══════════════════════════════════════════════════════════════════════
  const gradeFactor = calculateGradeFactor(input.gradeValue, input.grader);
  
  // ═══════════════════════════════════════════════════════════════════════
  // LAYER 4: SCARCITY FACTOR (GRADED ONLY)
  // ═══════════════════════════════════════════════════════════════════════
  const scarcityFactor = calculateScarcityFactor(
    era, 
    input.gradeValue, 
    input.censusPopulation || 1000
  );
  
  // ═══════════════════════════════════════════════════════════════════════
  // LAYER 5: VARIANT FACTOR (type modifier × ratio multiplier)
  // ═══════════════════════════════════════════════════════════════════════
  const variantInfo = detectVariantType(input.variantType, input.variantDescription, era);
  const variantTypeFactor = VARIANT_MODIFIERS[variantInfo.type]?.default || 1.0;
  const variantFactor = variantTypeFactor * variantInfo.ratioMultiplier;
  
  // ═══════════════════════════════════════════════════════════════════════
  // LAYER 6: KEY ISSUE FACTOR (MODEST multipliers: 1.50-2.25 for mega keys)
  // ═══════════════════════════════════════════════════════════════════════
  const keyFactor = getKeyFactor(input.isKey, input.keyCategory);
  
  // ═══════════════════════════════════════════════════════════════════════
  // LAYER 7: SIGNATURE FACTOR
  // ═══════════════════════════════════════════════════════════════════════
  const signatureType = input.signatureType || 'none';
  const signatureFactor = SIGNATURE_MODIFIERS[signatureType]?.default || 1.0;
  
  // ═══════════════════════════════════════════════════════════════════════
  // LAYER 8: FRANCHISE FACTOR (Spider-Man = 1.20, X-Men = 1.10, etc.)
  // ═══════════════════════════════════════════════════════════════════════
  const franchiseTierKey = getFranchiseTier(input.series);
  const franchiseFactor = FRANCHISE_TIERS[franchiseTierKey] || 1.0;
  
  // ═══════════════════════════════════════════════════════════════════════
  // LAYER 9: CREATOR HEAT FACTOR (0.97 to 1.15)
  // ═══════════════════════════════════════════════════════════════════════
  const creatorFactor = calculateCreatorHeat(input.series);
  
  // ═══════════════════════════════════════════════════════════════════════
  // LAYER 10: MOMENTUM FACTOR (1.00 to 1.20)
  // ═══════════════════════════════════════════════════════════════════════
  const momentumFactor = calculateMomentum(input.series, input.issueNumber);
  
  // ═══════════════════════════════════════════════════════════════════════
  // CALCULATE WHOLE VALUE
  // wholeValue = baseFMV × floatWeight × gradeFactor × scarcityFactor × 
  //              variantFactor × keyFactor × signatureFactor × 
  //              franchiseFactor × creatorFactor × momentumFactor
  // ═══════════════════════════════════════════════════════════════════════
  let wholeValue = adjustedBasePrice *
    gradeFactor *
    scarcityFactor *
    variantFactor *
    keyFactor *
    signatureFactor *
    franchiseFactor *
    creatorFactor *
    momentumFactor;
  
  // Apply volatility dampening for slight variation
  wholeValue = applyVolatilityDampening(wholeValue, input.id + input.series);
  
  // Apply graded floor (per user docs: no graded share goes below $20 whole / $0.20 per share)
  const isGraded = input.gradeValue !== null && input.gradeValue !== undefined && input.gradeValue > 0;
  if (isGraded) {
    wholeValue = Math.max(wholeValue, 20);
  }
  
  // Round to 2 decimal places
  const fairMarketValue = Math.round(wholeValue * 100) / 100;
  
  // ═══════════════════════════════════════════════════════════════════════
  // LAYER 11: SHARE PRICE = wholeValue / sharesOutstanding
  // Golden = 50 shares, Modern = 200 shares, Default = 100 shares
  // ═══════════════════════════════════════════════════════════════════════
  const sharesOutstanding = SHARES_OUTSTANDING[era] || 100;
  const sharePrice = Math.round((fairMarketValue / sharesOutstanding) * 10000) / 10000;
  
  // Calculate 24h price change (deterministic)
  let hash = 0;
  const seed = input.id + input.series;
  for (let i = 0; i < seed.length; i++) {
    const char = seed.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  
  const baseSeed = ((Math.abs(hash) % 10000) / 10000);
  let keyBoost = 0;
  if (input.isKey) {
    if (keyTier === 'mega_key') keyBoost = 5;
    else if (keyTier === 'major_key') keyBoost = 3;
    else if (keyTier === 'minor_key') keyBoost = 1.5;
    else keyBoost = 0.5;
  }
  const eraBoost = era === 'golden' ? 2 : era === 'silver' ? 1.5 : era === 'bronze' ? 1 : 0;
  const priceChange24h = Math.round(((baseSeed * 10) - 2 + keyBoost + eraBoost) * 10) / 10;
  const priceDelta = fairMarketValue * (priceChange24h / 100);
  
  // Calculate volume
  const valueMultiplier = Math.min(fairMarketValue / 100, 15);
  const keyVolumeMultiplier = input.isKey ? (keyTier === 'mega_key' ? 4 : 2) : 1;
  const baseVolume = (Math.abs(hash) % 15000) + 2000;
  const volume24h = Math.floor(baseVolume * valueMultiplier * keyVolumeMultiplier);
  
  // ═══════════════════════════════════════════════════════════════════════
  // MARKET TIER CLASSIFICATION (based on SHARE PRICE after all math)
  // Each comic = 100 shares, so sharePrice = FMV / 100
  // Pink Sheets (OTC) = sharePrice < $0.50 (FMV < $50, speculative, high volatility)
  // Blue Chip = sharePrice >= $5.00 (FMV >= $500, established grail-tier collectibles)  
  // Mid-Cap = $0.50-$4.99 (FMV $50-$499.99, standard market tier)
  // ═══════════════════════════════════════════════════════════════════════
  let marketTier: 'pink_sheet' | 'mid_cap' | 'blue_chip';
  if (sharePrice < 0.50) {
    marketTier = 'pink_sheet';
  } else if (sharePrice >= 5.00) {
    marketTier = 'blue_chip';
  } else {
    marketTier = 'mid_cap';
  }
  
  // ═══════════════════════════════════════════════════════════════════════
  // PINK SHEETS VOLATILITY DYNAMICS (OTC-like speculation mechanics)
  // - High volatility: boom/bust potential, sharp rises and falls
  // - Easily manipulated for arbitrage profit
  // - Lower liquidity simulation with volume spikes
  // - 4x base volatility with chaos factor for unpredictable swings
  // ═══════════════════════════════════════════════════════════════════════
  let volatilityMultiplier = 1.0;
  let volumeMultiplier = 1.0;
  
  if (marketTier === 'pink_sheet') {
    // Pink Sheets: 4x base volatility + random chaos factor (±50% additional swing)
    const chaosSeed = (hash % 100) / 100;  // 0.00 to 0.99
    const chaosFactor = 0.5 + chaosSeed;   // 0.50 to 1.49
    volatilityMultiplier = 4.0 * chaosFactor;  // 2.0x to 5.96x effective volatility
    
    // Pink Sheets have erratic volume - either dead quiet or meme-stock explosion
    const volumeChaos = (hash % 1000) / 100;  // 0 to 9.99
    volumeMultiplier = volumeChaos < 2 ? 0.1 : (volumeChaos > 8 ? 10 : 1);  // Bimodal volume
  } else if (marketTier === 'mid_cap') {
    volatilityMultiplier = 1.5;  // Moderate volatility
    volumeMultiplier = 1.2;
  } else {
    // Blue chips: stable, low volatility
    volatilityMultiplier = 0.7;
    volumeMultiplier = 2.0;  // High consistent liquidity
  }
  
  const adjustedPriceChange24h = Math.round(priceChange24h * volatilityMultiplier * 10) / 10;
  const adjustedVolume = Math.floor(volume24h * volumeMultiplier);
  
  return {
    status: 'priced' as PricingStatus,
    awaitingMarketData: false,
    fairMarketValue,
    sharePrice,
    priceChange24h: adjustedPriceChange24h,
    priceDelta: fairMarketValue * (adjustedPriceChange24h / 100),
    volume24h: adjustedVolume,
    era,
    keyTier,
    marketTier,
    gradeMultiplier: gradeFactor,
    floatWeight,
    keyMultiplier: keyFactor,
    franchiseFactor,
    sharesOutstanding,
    breakdown: {
      baseFMV,
      floatWeight,
      lineageModifier: _lineageModifier,
      gradeFactor,
      scarcityFactor,
      variantFactor,
      keyFactor,
      signatureFactor,
      franchiseFactor,
      creatorFactor,
      momentumFactor,
      sharesOutstanding
    }
  };
}

// Convenience function for streaming ticker
// FAIL-CLOSED for vintage: Pass real FMV or 0 (which triggers awaiting_market_data status)
// COVER PRICE fallback for modern: New releases (2020+) without market history use cover price
export function priceComicForTicker(comic: {
  id: string;
  series?: string;
  issue_number?: string;
  cover_year?: number;
  publisher?: string;
  grade_value?: number;
  grader?: string;
  is_key?: boolean;
  key_category?: string;
  current_price?: number;
  cover_price?: number;
  variant_type?: string;
  variant_description?: string;
  signature_type?: string;
  census_population?: number;
  fmv?: number;  // Real FMV from database
}): ComicPricingResult {
  // CRITICAL: Use ONLY real FMV from database - NO fabricated values!
  // Exception: Modern new releases (2020+) can use cover price as baseline
  let baseFMV = 0;
  const isModernRelease = (comic.cover_year && comic.cover_year >= 2020) || false;
  const DEFAULT_COVER_PRICE = 4.99;  // Standard cover price for modern comics
  
  if (comic.fmv && comic.fmv > 0) {
    // Prefer real FMV from database (PriceCharting/GoCollect verified data)
    baseFMV = comic.fmv;
  } else if (comic.current_price && comic.current_price >= 1) {
    // Use current_price if it exists (this represents real market value)
    baseFMV = comic.current_price;
  } else if (isModernRelease) {
    // MODERN FALLBACK: New releases without market history use cover price
    // These aren't collectibles yet - they're retail products at cover price
    baseFMV = comic.cover_price && comic.cover_price > 0 ? comic.cover_price : DEFAULT_COVER_PRICE;
  }
  // Vintage comics (pre-2020) without FMV stay at 0 -> "awaiting_market_data"
  
  return priceComic({
    id: comic.id,
    series: comic.series || 'Unknown',
    issueNumber: comic.issue_number || '1',
    coverYear: comic.cover_year || null,
    publisher: comic.publisher || null,
    gradeValue: comic.grade_value !== undefined ? comic.grade_value : null,
    grader: comic.grader || 'CGC',
    isKey: comic.is_key || false,
    keyCategory: comic.key_category || null,
    baseFMV,
    variantType: comic.variant_type || null,
    variantDescription: comic.variant_description || null,
    signatureType: comic.signature_type || null,
    censusPopulation: comic.census_population || 1000
  });
}
