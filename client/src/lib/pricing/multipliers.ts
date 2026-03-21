export const SHARES_OUTSTANDING: Record<string, number> = {
  'standard': 100,
  'rare': 50,
  'villain': 50,
  'sidekick': 25,
  'grail': 10,
  'henchman': 10,
  'mythic': 1,
  'unique': 1,
  'legendary': 5,
  'epic': 10,
  'hero': 100,
  'antihero': 50,
  'cosmic_entity': 10,
  'team_standard': 100,
  'team_elite': 50,
  'team_cosmic': 10,
  'location': 50,
  'gadget': 25,
  'gadget_advanced': 25,
  'gadget_rare': 10,
  'gadget_mythic': 1,
  'creator_living': 100,
  'creator_legend': 50,
  'creator_estate': 10,
  'etf': 1000,
  'fund': 1000,
  'nft': 1,
  'crypto': 1,
  'crypto_utility': 1,
  'crypto_governance': 1,
  'crypto_meme': 1,
  'crypto_stablecoin': 1,
};

export function getSharesOutstanding(assetType: string, rarity?: string): number {
  if (rarity && SHARES_OUTSTANDING[rarity]) {
    return SHARES_OUTSTANDING[rarity];
  }
  if (SHARES_OUTSTANDING[assetType]) {
    return SHARES_OUTSTANDING[assetType];
  }
  return 100;
}

export const ERA_MULTIPLIERS: Record<string, number> = {
  'golden': 1.60,
  'silver': 1.35,
  'bronze': 1.20,
  'copper': 1.10,
  'modern': 1.00,
  'post_modern': 0.95,
};

export const PDF_SPEC_ERA_MULTIPLIERS: Record<string, number> = {
  'golden': 1.60,
  'silver': 1.35,
  'bronze': 1.20,
  'copper': 1.10,
  'modern': 1.00,
  'post_modern': 0.95,
  'indie': 0.90,
};

export const PDF_SPEC_KEY_MULTIPLIERS: Record<string, number> = {
  'non_key': 1.0,
  'minor': 1.2,
  'major': 1.5,
  'grail': 2.0,
};

export const PDF_SPEC_VARIANT_MULTIPLIERS: Record<string, number> = {
  'standard': 1.0,
  'newsstand': 1.15,
  '1:10': 1.91,
  '1:25': 2.23,
  '1:50': 2.50,
  '1:100': 2.50,
  'retailer_exclusive': 1.25,
  'foil': 1.15,
  'virgin': 1.35,
  'sketch': 1.60,
  'error_printing': 1.15,
  'facsimile': 0.80,
};

export const PDF_SPEC_SIGNATURE_MULTIPLIERS: Record<string, number> = {
  'none': 1.0,
  'signature': 1.15,
  'remark': 1.30,
  'sketch': 1.50,
};

export const PUBLISHER_MULTIPLIERS: Record<string, number> = {
  'marvel': 1.25,
  'dc': 1.20,
  'image': 1.08,
  'dark horse': 1.05,
  'idw': 1.02,
  'valiant': 1.03,
  'boom': 1.01,
};

export const SCARCITY_MULTIPLIERS: Record<string, number> = {
  'unique': 5.0,
  'mythic': 4.0,
  'legendary': 3.0,
  'epic': 2.0,
  'rare': 1.5,
  'uncommon': 1.2,
  'common': 1.0,
};

export const DEMAND_TIERS: Record<string, number> = {
  'extreme': 3.0,
  'high': 2.0,
  'moderate': 1.3,
  'normal': 1.0,
  'low': 0.7,
};

export const SIGNIFICANCE_TIERS: Record<string, number> = {
  'legendary': 4.0,
  'classic': 2.5,
  'notable': 1.5,
  'standard': 1.0,
  'minor': 0.7,
};

export const MOMENTUM_TIERS: Record<string, number> = {
  'viral': 2.5,
  'hot': 1.8,
  'trending': 1.3,
  'stable': 1.0,
  'cooling': 0.85,
  'cold': 0.7,
};

export interface MultiplierFactors {
  scarcity: number;
  demand: number;
  significance: number;
  era: number;
  momentum: number;
  franchise: number;
  condition?: number;
}

export function computeCompositeMultiplier(factors: MultiplierFactors): number {
  const {
    scarcity = 1,
    demand = 1,
    significance = 1,
    era = 1,
    momentum = 1,
    franchise = 1,
    condition = 1,
  } = factors;
  
  return scarcity * demand * significance * era * momentum * franchise * condition;
}

export function computeAssetValue(baseOutput: number, factors: MultiplierFactors): number {
  const multiplier = computeCompositeMultiplier(factors);
  return baseOutput * multiplier;
}

export function computeSharePrice(value: number, sharesOutstanding: number): number {
  if (sharesOutstanding <= 0) return value;
  return Math.round((value / sharesOutstanding) * 100) / 100;
}

export function getEraFromYear(year: number): string {
  if (year <= 1956) return 'golden';
  if (year <= 1970) return 'silver';
  if (year <= 1985) return 'bronze';
  if (year <= 1991) return 'copper';
  if (year <= 2004) return 'modern';
  return 'post_modern';
}

export function getEraMultiplier(year: number): number {
  const era = getEraFromYear(year);
  return ERA_MULTIPLIERS[era] || 1.0;
}

export function getPublisherMultiplier(publisher: string): number {
  const p = publisher.toLowerCase();
  for (const [key, value] of Object.entries(PUBLISHER_MULTIPLIERS)) {
    if (p.includes(key)) {
      return value;
    }
  }
  return 1.0;
}

export function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash = hash & hash;
  }
  return Math.abs(hash);
}

export function generatePriceChange(id: string, baseBonus: number = 0): number {
  const hash = hashCode(id);
  const seed = (hash % 10000) / 10000;
  const baseChange = (seed * 16) - 4;
  return Math.round((baseChange + baseBonus) * 10) / 10;
}

export function generateVolume(id: string, value: number, multiplier: number = 1): number {
  const hash = hashCode(id);
  const baseVolume = (hash % 8000) + 1500;
  return Math.floor(baseVolume * (value / 50000) * multiplier);
}
