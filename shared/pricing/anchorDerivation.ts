/**
 * ANCHOR-BASED DERIVATION ENGINE (CANONICAL - LOCKED)
 * 
 * Core Principle: IP assets (characters, franchises, creators) are NOT independently valued.
 * They are capped, derivative instruments whose prices MUST reconcile back to anchor comic issues.
 * 
 * DERIVATION CHAIN:
 * 1. Anchor Assets (comics) → Issue Reference WAV (IR-WAV)
 * 2. Characters → Weighted funds of issues (capped)
 * 3. Franchises → Hard-capped multiples of max anchor WAV
 * 4. Creators → Sum of capped franchise contributions
 * 5. Publisher ETFs → Liquidity-weighted franchise aggregation
 */

/**
 * PPiB Publisher Profile Index Block - 5-tier canonical system (P0-P4)
 * 
 * Publishers shape belief. Foreignness delays belief. Legacy preserves belief.
 */
export type PublisherTier = 'P0' | 'P1' | 'P2' | 'P3' | 'P4';

export interface PublisherTierConfig {
  name: string;
  tfv_multiplier: number;
  volatility_adjustment: number;
  spread_adjustment: number;
  etf_max_weight: number;
  cap_multiplier: number;
}

export const PUBLISHER_TIER_CONFIG: Record<PublisherTier, PublisherTierConfig> = {
  P0: {
    name: 'Global Franchise Holders',
    tfv_multiplier: 1.20,
    volatility_adjustment: -0.20,
    spread_adjustment: -0.15,
    etf_max_weight: 0.30,
    cap_multiplier: 10
  },
  P1: {
    name: 'Major Domestic Publishers',
    tfv_multiplier: 1.10,
    volatility_adjustment: -0.10,
    spread_adjustment: -0.05,
    etf_max_weight: 0.25,
    cap_multiplier: 6
  },
  P2: {
    name: 'Established Indie',
    tfv_multiplier: 1.00,
    volatility_adjustment: 0.00,
    spread_adjustment: 0.00,
    etf_max_weight: 0.20,
    cap_multiplier: 4
  },
  P3: {
    name: 'Small/Niche Indie',
    tfv_multiplier: 0.85,
    volatility_adjustment: 0.15,
    spread_adjustment: 0.10,
    etf_max_weight: 0.15,
    cap_multiplier: 3
  },
  P4: {
    name: 'Foreign/Micro/Defunct',
    tfv_multiplier: 0.70,
    volatility_adjustment: 0.30,
    spread_adjustment: 0.25,
    etf_max_weight: 0.10,
    cap_multiplier: 2
  }
};

export const PUBLISHER_TIERS: Record<string, PublisherTier> = {
  'marvel': 'P0',
  'marvel comics': 'P0',
  'dc': 'P0',
  'dc comics': 'P0',
  'image': 'P1',
  'image comics': 'P1',
  'dark horse': 'P1',
  'dark horse comics': 'P1',
  'idw': 'P2',
  'idw publishing': 'P2',
  'boom': 'P2',
  'boom! studios': 'P2',
  'oni': 'P2',
  'oni press': 'P2',
  'dynamite': 'P2',
  'dynamite entertainment': 'P2',
  'valiant': 'P2',
  'valiant comics': 'P2',
  'vault': 'P3',
  'vault comics': 'P3',
  'aftershock': 'P3',
  'aftershock comics': 'P3',
  'scout': 'P3',
  'scout comics': 'P3',
  'ablaze': 'P3',
  'mad cave': 'P3',
  'mad cave studios': 'P3',
  'source point': 'P3',
  'source point press': 'P3',
  'fantagraphics': 'P4',
  'drawn & quarterly': 'P4',
  'top shelf': 'P4',
  'avatar': 'P4',
  'avatar press': 'P4',
  'tokyopop': 'P4',
  'viz': 'P4',
  'viz media': 'P4',
  'kodansha': 'P4',
  'shueisha': 'P4',
  'ec': 'P4',
  'ec comics': 'P4',
  'charlton': 'P4',
  'gold key': 'P4',
  'dell': 'P4',
  'atlas': 'P4',
  'fawcett': 'P4',
  'quality': 'P4',
  'default': 'P2'
};

export function getPublisherTier(publisher: string): PublisherTier {
  const normalized = publisher.toLowerCase().trim();
  return PUBLISHER_TIERS[normalized] || PUBLISHER_TIERS['default'];
}

export function getPublisherConfig(publisher: string): PublisherTierConfig {
  const tier = getPublisherTier(publisher);
  return PUBLISHER_TIER_CONFIG[tier];
}

export function getPublisherMultiplier(publisher: string): number {
  const config = getPublisherConfig(publisher);
  return config.cap_multiplier;
}

export function getPublisherTFVMultiplier(publisher: string): number {
  const config = getPublisherConfig(publisher);
  return config.tfv_multiplier;
}

export function getPublisherVolatilityAdjustment(publisher: string): number {
  const config = getPublisherConfig(publisher);
  return config.volatility_adjustment;
}

export function getPublisherSpreadAdjustment(publisher: string): number {
  const config = getPublisherConfig(publisher);
  return config.spread_adjustment;
}

export function getPublisherETFMaxWeight(publisher: string): number {
  const config = getPublisherConfig(publisher);
  return config.etf_max_weight;
}

/**
 * Foreign publisher normalization using sigmoid curve
 * NF = 1 / (1 + e^(-k × (EvidenceScore - Threshold)))
 */
export function calculateForeignNormalization(evidenceScore: number, isForeign: boolean = true): number {
  const threshold = 0.5;
  const k = isForeign ? 2.0 : 4.0;
  const nf = 1 / (1 + Math.exp(-k * (evidenceScore - threshold)));
  return Math.max(0.60, Math.min(1.0, nf));
}

/**
 * Defunct publisher decay with legacy floor
 * LegacyAdjusted = max(LegacyFloor, CurrentFactor × e^(-λt))
 */
export function calculateDefunctPublisherDecay(
  currentFactor: number, 
  weeksDefunct: number, 
  isRespected: boolean = true
): number {
  const decayLambda = 0.02;
  const legacyFloor = isRespected ? 0.80 : 0.65;
  const decayed = currentFactor * Math.exp(-decayLambda * weeksDefunct);
  return Math.max(legacyFloor, decayed);
}

export interface AnchorAsset {
  symbol: string;
  seriesName: string;
  issueNumber: number;
  grade?: number;
  wav: number;          // Whole Asset Valuation
  sharePrice: number;   // WAV / 100
  publisher: string;
  isReferencePrice?: boolean;
}

export interface IssueReferencePrice {
  seriesName: string;
  issueNumber: number;
  irWav: number;           // Issue Reference WAV (liquidity-weighted median)
  irSharePrice: number;    // IR-WAV / 100
  variants: AnchorAsset[]; // All tracked variants
  publisher: string;
}

export interface DerivedAsset {
  symbol: string;
  name: string;
  assetType: 'character' | 'creator' | 'franchise' | 'etf' | 'bond' | 'option' | 'future';
  wav: number;
  sharePrice: number;
  maxWav: number;         // Hard cap
  utilizationPercent: number;
  derivedFrom: DerivationSource[];
  publisher?: string;
}

export interface DerivationSource {
  anchorSymbol: string;
  anchorName: string;
  anchorWav: number;
  anchorSharePrice: number;
  weight: number;         // 0-1
  multiplier?: number;    // For franchise derivation
}

const SHARES_PER_ASSET = 100;

export function calculateSharePrice(wav: number): number {
  return wav / SHARES_PER_ASSET;
}

export interface VariantWithGradeInfo {
  symbol: string;
  wav: number;
  grade?: number;
  gradingCompany?: 'CGC' | 'CBCS' | 'PGX' | 'RAW';
  rawCondition?: 'NM' | 'VF' | 'FN' | 'VG' | 'G' | 'FR' | 'PR';
  isReferencePrice?: boolean;
}

const GRADE_LIQUIDITY_WEIGHTS: Record<number, number> = {
  10.0: 0.85, 9.9: 0.90, 9.8: 1.00, 9.6: 0.90, 9.4: 0.80,
  9.2: 0.70, 9.0: 0.60, 8.5: 0.50, 8.0: 0.45, 7.5: 0.40,
  7.0: 0.30, 6.5: 0.28, 6.0: 0.25, 5.5: 0.22, 5.0: 0.20,
};

const RAW_CONDITION_WEIGHTS: Record<string, number> = {
  NM: 0.65, VF: 0.50, FN: 0.35, VG: 0.20, G: 0.15, FR: 0.10, PR: 0.05,
};

function getVariantLiquidityWeight(variant: VariantWithGradeInfo): number {
  if (variant.gradingCompany === 'RAW') {
    return RAW_CONDITION_WEIGHTS[variant.rawCondition || 'VG'] || 0.20;
  }
  if (variant.gradingCompany === 'PGX') {
    return 0.45;
  }
  if (variant.grade !== undefined) {
    const roundedGrade = Math.round(variant.grade * 10) / 10;
    return GRADE_LIQUIDITY_WEIGHTS[roundedGrade] ?? 0.30;
  }
  return variant.isReferencePrice ? 1.0 : 0.50;
}

export function calculateGradeLiquidityWeightedIRWav(variants: VariantWithGradeInfo[]): number {
  if (variants.length === 0) return 0;
  if (variants.length === 1) return variants[0].wav;
  
  const weightedVariants = variants.map(v => ({
    wav: v.wav,
    weight: getVariantLiquidityWeight(v),
  }));
  
  weightedVariants.sort((a, b) => a.wav - b.wav);
  
  const totalWeight = weightedVariants.reduce((sum, v) => sum + v.weight, 0);
  const halfWeight = totalWeight / 2;
  
  let cumulativeWeight = 0;
  for (const variant of weightedVariants) {
    cumulativeWeight += variant.weight;
    if (cumulativeWeight >= halfWeight) {
      return variant.wav;
    }
  }
  
  return weightedVariants[Math.floor(weightedVariants.length / 2)].wav;
}

export function calculateIssueReferenceWav(variants: AnchorAsset[]): number {
  if (variants.length === 0) return 0;
  if (variants.length === 1) return variants[0].wav;
  
  const variantsWithGrade: VariantWithGradeInfo[] = variants.map(v => ({
    symbol: v.symbol,
    wav: v.wav,
    grade: v.grade,
    gradingCompany: 'CGC',
    isReferencePrice: v.isReferencePrice,
  }));
  
  return calculateGradeLiquidityWeightedIRWav(variantsWithGrade);
}

export interface CharacterDerivationInput {
  characterName: string;
  anchors: Array<{
    anchor: AnchorAsset | IssueReferencePrice;
    weight: number;
  }>;
  publisher: string;
}

export function deriveCharacterWav(input: CharacterDerivationInput): DerivedAsset {
  const { characterName, anchors, publisher } = input;
  
  for (const { weight } of anchors) {
    if (weight > 0.40) {
      console.warn(`Character ${characterName}: anchor weight ${weight} exceeds 40% cap`);
    }
  }
  
  const totalWeight = anchors.reduce((sum, a) => sum + a.weight, 0);
  if (Math.abs(totalWeight - 1.0) > 0.01) {
    console.warn(`Character ${characterName}: weights sum to ${totalWeight}, not 1.0`);
  }
  
  let characterWav = 0;
  const derivedFrom: DerivationSource[] = [];
  
  for (const { anchor, weight } of anchors) {
    const anchorWav = 'irWav' in anchor ? anchor.irWav : anchor.wav;
    const contribution = anchorWav * Math.min(weight, 0.40);
    characterWav += contribution;
    
    const anchorRef = anchor as AnchorAsset | IssueReferencePrice;
    const anchorSymbol = 'symbol' in anchorRef ? (anchorRef as AnchorAsset).symbol : `${anchorRef.seriesName} #${anchorRef.issueNumber}`;
    const anchorName = `${anchorRef.seriesName} #${anchorRef.issueNumber}`;
    
    derivedFrom.push({
      anchorSymbol,
      anchorName,
      anchorWav,
      anchorSharePrice: anchorWav / SHARES_PER_ASSET,
      weight: Math.min(weight, 0.40)
    });
  }
  
  const multiplier = getPublisherMultiplier(publisher);
  const maxAnchorWav = Math.max(...anchors.map(a => 'irWav' in a.anchor ? a.anchor.irWav : a.anchor.wav));
  const maxWav = maxAnchorWav * multiplier;
  
  const cappedWav = Math.min(characterWav, maxWav);
  
  return {
    symbol: `CHR-${characterName.toUpperCase().replace(/\s+/g, '').slice(0, 6)}`,
    name: characterName,
    assetType: 'character',
    wav: cappedWav,
    sharePrice: calculateSharePrice(cappedWav),
    maxWav,
    utilizationPercent: (cappedWav / maxWav) * 100,
    derivedFrom,
    publisher
  };
}

export interface FranchiseDerivationInput {
  franchiseName: string;
  maxAnchorWav: number;
  currentUtilization: number;
  publisher: string;
  anchors: AnchorAsset[];
}

export function deriveFranchiseWav(input: FranchiseDerivationInput): DerivedAsset {
  const { franchiseName, maxAnchorWav, currentUtilization, publisher, anchors } = input;
  
  const multiplier = getPublisherMultiplier(publisher);
  const maxWav = maxAnchorWav * multiplier;
  const franchiseWav = maxWav * (currentUtilization / 100);
  
  const derivedFrom: DerivationSource[] = anchors.slice(0, 5).map(anchor => ({
    anchorSymbol: anchor.symbol,
    anchorName: `${anchor.seriesName} #${anchor.issueNumber}`,
    anchorWav: anchor.wav,
    anchorSharePrice: anchor.sharePrice,
    weight: anchor.wav / anchors.reduce((sum, a) => sum + a.wav, 0),
    multiplier
  }));
  
  return {
    symbol: `FRN-${franchiseName.toUpperCase().replace(/\s+/g, '').slice(0, 8)}`,
    name: franchiseName,
    assetType: 'franchise',
    wav: franchiseWav,
    sharePrice: calculateSharePrice(franchiseWav),
    maxWav,
    utilizationPercent: currentUtilization,
    derivedFrom,
    publisher
  };
}

export interface CreatorDerivationInput {
  creatorName: string;
  franchises: Array<{
    franchise: DerivedAsset;
    contributionWeight: number;
  }>;
}

export function deriveCreatorWav(input: CreatorDerivationInput): DerivedAsset {
  const { creatorName, franchises } = input;
  
  for (const { contributionWeight, franchise } of franchises) {
    if (contributionWeight > 0.35) {
      console.warn(`Creator ${creatorName}: franchise ${franchise.name} weight ${contributionWeight} exceeds 35% cap`);
    }
  }
  
  let creatorWav = 0;
  const derivedFrom: DerivationSource[] = [];
  
  for (const { franchise, contributionWeight } of franchises) {
    const cappedWeight = Math.min(contributionWeight, 0.35);
    const contribution = franchise.wav * cappedWeight;
    creatorWav += contribution;
    
    derivedFrom.push({
      anchorSymbol: franchise.symbol,
      anchorName: franchise.name,
      anchorWav: franchise.wav,
      anchorSharePrice: franchise.sharePrice,
      weight: cappedWeight
    });
  }
  
  const maxWav = franchises.reduce((sum, f) => sum + f.franchise.maxWav * 0.35, 0);
  
  return {
    symbol: `CRT-${creatorName.toUpperCase().replace(/\s+/g, '').slice(0, 6)}`,
    name: creatorName,
    assetType: 'creator',
    wav: creatorWav,
    sharePrice: calculateSharePrice(creatorWav),
    maxWav,
    utilizationPercent: maxWav > 0 ? (creatorWav / maxWav) * 100 : 0,
    derivedFrom
  };
}

export interface ETFDerivationInput {
  etfName: string;
  publisher: string;
  franchises: Array<{
    franchise: DerivedAsset;
    liquidityWeight: number;
    longevityWeight: number;
  }>;
}

export function derivePublisherETF(input: ETFDerivationInput): DerivedAsset {
  const { etfName, publisher, franchises } = input;
  
  for (const { franchise, liquidityWeight, longevityWeight } of franchises) {
    const combinedWeight = liquidityWeight * longevityWeight;
    if (combinedWeight > 0.25) {
      console.warn(`ETF ${etfName}: franchise ${franchise.name} exceeds 25% cap`);
    }
  }
  
  let etfWav = 0;
  const derivedFrom: DerivationSource[] = [];
  
  for (const { franchise, liquidityWeight, longevityWeight } of franchises) {
    const combinedWeight = Math.min(liquidityWeight * longevityWeight, 0.25);
    const contribution = franchise.wav * combinedWeight;
    etfWav += contribution;
    
    derivedFrom.push({
      anchorSymbol: franchise.symbol,
      anchorName: franchise.name,
      anchorWav: franchise.wav,
      anchorSharePrice: franchise.sharePrice,
      weight: combinedWeight
    });
  }
  
  const maxWav = franchises.reduce((sum, f) => sum + f.franchise.maxWav * 0.25, 0);
  
  return {
    symbol: `ETF-${publisher.toUpperCase().replace(/\s+/g, '').slice(0, 6)}`,
    name: etfName,
    assetType: 'etf',
    wav: etfWav,
    sharePrice: calculateSharePrice(etfWav),
    maxWav,
    utilizationPercent: maxWav > 0 ? (etfWav / maxWav) * 100 : 0,
    derivedFrom,
    publisher
  };
}

export type OptionStrikeIncrement = 2.5 | 5 | 25 | 50;

export function getOptionStrikeIncrement(underlyingSharePrice: number): OptionStrikeIncrement {
  if (underlyingSharePrice <= 50) return 2.5;
  if (underlyingSharePrice <= 200) return 5;
  if (underlyingSharePrice <= 1000) return 25;
  return 50;
}

export function generateStrikeChain(underlyingSharePrice: number, rangePercent: number = 0.3): number[] {
  const increment = getOptionStrikeIncrement(underlyingSharePrice);
  const strikes: number[] = [];
  
  const minStrike = Math.max(increment, Math.floor((underlyingSharePrice * (1 - rangePercent)) / increment) * increment);
  const maxStrike = Math.ceil((underlyingSharePrice * (1 + rangePercent)) / increment) * increment;
  
  for (let strike = minStrike; strike <= maxStrike; strike += increment) {
    strikes.push(strike);
  }
  
  return strikes;
}

/**
 * BOND DERIVATION (PHASE 1 CANONICAL)
 * 
 * Bond WAV is constrained by issuance cap (≤40% of underlying WAV)
 * and recovery floor (≥50% of WAV for price protection).
 * 
 * Bonds do NOT inherit equity behavior - they are yield instruments.
 */

import {
  BOND_CONSTANTS,
  STABILITY_SCORES,
  calculateFullBondPrice,
  type FullBondPricingInput
} from './bondPricing';

export interface BondDerivationInput {
  bondName: string;
  franchise: DerivedAsset;
  maturityYear: number;
  era: string;                   // For yield curve
  couponRate: number;            // Annual coupon
  yearsToMaturity: number;
  // Eligibility inputs
  aveVolatility?: number;
  wavConfidence?: number;
  censusConfidence?: number;
  trades30d?: number;
  existingOutstanding?: number;  // Already issued bonds
}

export interface BondDerivationResult extends DerivedAsset {
  couponRate: number;
  annualCoupon: number;
  yearsToMaturity: number;
  requiredYield: number;
  recoveryFloor: number;
  issuanceCap: number;
  stabilityScore: number;
}

export function deriveBondWav(input: BondDerivationInput): BondDerivationResult {
  const {
    bondName, franchise, maturityYear, era, couponRate, yearsToMaturity,
    aveVolatility = 0.08, wavConfidence = 0.80, censusConfidence = 0.70,
    trades30d = 0, existingOutstanding = 0
  } = input;
  
  // Calculate issuance cap (40% of franchise WAV)
  const issuanceCap = franchise.wav * BOND_CONSTANTS.MAX_ISSUANCE_CAP_PERCENT;
  
  // Principal cannot exceed remaining capacity
  const availableCapacity = Math.max(0, issuanceCap - existingOutstanding);
  const principal = Math.min(availableCapacity, issuanceCap * 0.5); // Default 50% of cap
  
  // Recovery floor (50% of WAV)
  const recoveryFloor = franchise.wav * BOND_CONSTANTS.RECOVERY_FLOOR_FACTOR;
  
  // Stability score for this era
  const stabilityScore = STABILITY_SCORES[era] ?? 0.50;
  
  // Calculate bond market price using canonical DCF
  const bondInput: FullBondPricingInput = {
    principal,
    couponRate,
    yearsRemaining: yearsToMaturity,
    era,
    wavConditioned: franchise.wav,
    trades30d,
    outstandingPrincipal: existingOutstanding + principal,
    issuanceCap,
    aveVolatility,
    wavConfidence,
    censusConfidence
  };
  
  const bondResult = calculateFullBondPrice(bondInput);
  
  // Bond WAV is based on market price, not speculation
  const bondWav = bondResult.marketPrice;
  
  return {
    symbol: `BND-${franchise.symbol.replace('FRN-', '')}${maturityYear}`,
    name: bondName,
    assetType: 'bond',
    wav: bondWav,
    sharePrice: calculateSharePrice(bondWav),
    maxWav: issuanceCap, // Max is the issuance cap
    utilizationPercent: ((existingOutstanding + principal) / issuanceCap) * 100,
    derivedFrom: [{
      anchorSymbol: franchise.symbol,
      anchorName: franchise.name,
      anchorWav: franchise.wav,
      anchorSharePrice: franchise.sharePrice,
      weight: 1.0
    }],
    publisher: franchise.publisher,
    // Bond-specific fields
    couponRate,
    annualCoupon: Math.round(principal * couponRate * 100) / 100,
    yearsToMaturity,
    requiredYield: bondResult.requiredYield,
    recoveryFloor,
    issuanceCap,
    stabilityScore
  };
}

export function formatDerivationLineage(asset: DerivedAsset): string {
  const lines = [
    `Derived From:`,
    ...asset.derivedFrom.map(source => 
      `• ${source.anchorName} — $${source.anchorWav.toLocaleString()}${source.multiplier ? ` (${source.multiplier}× cap)` : ''}`
    ),
    `• Publisher Tier: ${asset.publisher} (${getPublisherMultiplier(asset.publisher || 'default')}× cap)`,
    `• Current Utilization: ${asset.utilizationPercent.toFixed(1)}%`
  ];
  return lines.join('\n');
}
