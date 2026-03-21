export * from './types';
export * from './weights';
export * from './kernel';
export * from './multipliers';

export { priceStock } from './adapters/stockAdapter';
export { priceBond } from './adapters/bondAdapter';
export { priceETF } from './adapters/etfAdapter';
export { priceDerivative } from './adapters/derivativeAdapter';
export { priceGadget } from './adapters/gadgetAdapter';
export { priceLocation } from './adapters/locationAdapter';
export { priceCharacter } from './adapters/characterAdapter';
export { priceTeam } from './adapters/teamAdapter';
export { priceNFT } from './adapters/nftAdapter';
export { priceCrypto } from './adapters/cryptoAdapter';
export { priceFund } from './adapters/fundAdapter';

export { priceCreator } from './adapters/creatorPricing';
export { priceArtifact } from './adapters/artifactPricing';
export { priceSidekick } from './adapters/sidekickPricing';
export { pricePublisherToken } from './adapters/publisherTokenPricing';
export { priceFranchise } from './adapters/franchisePricing';
export { calculateYield, generateDividendSchedule, calculateDividendPerShare } from './adapters/yieldSystem';
export { priceOption, priceOptionSimple, priceOptionBlackScholes, calculateOptionChain } from './adapters/optionsPricing';

import { computePrice, createSimpleStockContext, formatPrice, formatPriceChange, formatVolume, SHARES_PER_ASSET_TYPE, getSharesOutstanding } from './kernel';

export const SHARES_PER_COPY = 100;

export interface LegacyPricingInput {
  estimatedValue: number;
  isKeyIssue?: boolean;
  era?: string;
  publisher?: string;
  issueNumber?: number;
  id?: string;
  grade?: number;
  variantType?: string;
  variantRatio?: string;
  hasMediaBoost?: boolean;
}

function mapEra(era?: string): 'golden' | 'silver' | 'bronze' | 'copper' | 'modern' | 'post_modern' {
  if (!era) return 'modern';
  const e = era.toLowerCase();
  if (e.includes('golden')) return 'golden';
  if (e.includes('silver')) return 'silver';
  if (e.includes('bronze')) return 'bronze';
  if (e.includes('copper')) return 'copper';
  if (e.includes('post')) return 'post_modern';
  return 'modern';
}

function mapVariantType(type?: string): 'regular' | 'ratio' | 'incentive' | 'convention' | 'newsstand' | 'foreign' | 'error' | 'sketch' | 'virgin' {
  if (!type) return 'regular';
  const t = type.toLowerCase();
  if (t.includes('newsstand')) return 'newsstand';
  if (t.includes('ratio')) return 'ratio';
  if (t.includes('incentive')) return 'incentive';
  if (t.includes('convention')) return 'convention';
  if (t.includes('foreign')) return 'foreign';
  if (t.includes('error')) return 'error';
  if (t.includes('sketch')) return 'sketch';
  if (t.includes('virgin')) return 'virgin';
  return 'regular';
}

export function calculateSharePrice(comic: LegacyPricingInput): number {
  const ctx = createSimpleStockContext({
    id: comic.id || 'unknown',
    seriesName: 'Unknown Series',
    issueNumber: comic.issueNumber || 1,
    year: mapEraToYear(mapEra(comic.era)),
    publisher: comic.publisher || 'Unknown',
    baseValue: comic.estimatedValue || 10,
    isKeyIssue: comic.isKeyIssue,
    keyTier: comic.isKeyIssue ? 'minor_key' : 'common',
    era: mapEra(comic.era),
    grade: comic.grade,
    variantType: mapVariantType(comic.variantType),
    variantRatio: comic.variantRatio,
    hasMediaBoost: comic.hasMediaBoost,
  });
  
  const result = computePrice(ctx);
  if (result.type === 'stock') {
    return result.sharePrice;
  }
  return (comic.estimatedValue || 10) / SHARES_PER_COPY;
}

function mapEraToYear(era: 'golden' | 'silver' | 'bronze' | 'copper' | 'modern' | 'post_modern'): number {
  switch (era) {
    case 'golden': return 1945;
    case 'silver': return 1965;
    case 'bronze': return 1978;
    case 'copper': return 1988;
    case 'modern': return 1998;
    case 'post_modern': return 2015;
    default: return 2000;
  }
}

export function calculateMomentum(comic: LegacyPricingInput): number {
  const idHash = comic.id ? hashCode(comic.id) : 0;
  const seed = (idHash % 1000) / 1000;
  
  const keyBonus = comic.isKeyIssue ? 5 : 0;
  const eraBonus = getEraMomentumBonus(comic.era);
  const publisherBonus = getPublisherMomentumBonus(comic.publisher);
  
  const baseMomentum = (seed * 12) - 3;
  return Math.round((baseMomentum + keyBonus + eraBonus + publisherBonus) * 10) / 10;
}

function getEraMomentumBonus(era?: string): number {
  if (!era) return 0;
  const e = era.toLowerCase();
  if (e.includes('golden')) return 3.5;
  if (e.includes('silver')) return 2.8;
  if (e.includes('bronze')) return 1.5;
  if (e.includes('copper')) return 0.8;
  return 0;
}

function getPublisherMomentumBonus(publisher?: string): number {
  if (!publisher) return 0;
  const p = publisher.toLowerCase();
  if (p.includes('marvel')) return 1.2;
  if (p.includes('dc')) return 1.0;
  if (p.includes('image')) return 0.5;
  return 0;
}

export function calculatePriceChange(comic: LegacyPricingInput): number {
  const idHash = comic.id ? hashCode(comic.id) : 0;
  const seed = ((idHash % 10000) / 10000);
  
  const keyBoost = comic.isKeyIssue ? 8 : 0;
  const eraBoost = getEraMomentumBonus(comic.era);
  
  const baseChange = (seed * 18) - 2;
  return Math.round((baseChange + keyBoost + eraBoost) * 10) / 10;
}

export function calculateVolume(comic: LegacyPricingInput): number {
  const baseValue = comic.estimatedValue || 100;
  const idHash = comic.id ? Math.abs(hashCode(comic.id)) : 1000;
  
  const valueMultiplier = Math.min(baseValue / 50, 5);
  const keyMultiplier = comic.isKeyIssue ? 2.5 : 1;
  
  const baseVolume = (idHash % 5000) + 500;
  return Math.floor(baseVolume * valueMultiplier * keyMultiplier);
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

export function getEraMultiplier(era?: string): number {
  if (!era) return 1.0;
  const e = era.toLowerCase();
  if (e.includes('golden')) return 8.5;
  if (e.includes('silver')) return 4.2;
  if (e.includes('bronze')) return 2.1;
  if (e.includes('copper')) return 1.5;
  if (e.includes('modern')) return 1.0;
  return 1.0;
}

export function getPublisherMultiplier(publisher?: string): number {
  if (!publisher) return 1.0;
  const p = publisher.toLowerCase();
  if (p.includes('marvel')) return 1.25;
  if (p.includes('dc')) return 1.20;
  if (p.includes('image')) return 1.08;
  if (p.includes('dark horse')) return 1.05;
  return 1.0;
}

export function getKeyIssueMultiplier(isKeyIssue?: boolean): number {
  return isKeyIssue ? 4.0 : 1.0;
}

export function getScarcityMultiplier(comic: LegacyPricingInput): number {
  const eraMultiplier = getEraMultiplier(comic.era);
  const keyMultiplier = getKeyIssueMultiplier(comic.isKeyIssue);
  return eraMultiplier * keyMultiplier;
}

export { formatPrice, formatPriceChange, formatVolume, SHARES_PER_ASSET_TYPE, getSharesOutstanding };
