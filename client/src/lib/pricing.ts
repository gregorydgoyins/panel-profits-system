export const SHARES_PER_COPY = 100;

export interface PricingInput {
  estimatedValue: number;
  isKeyIssue?: boolean;
  era?: string;
  publisher?: string;
  issueNumber?: number;
  id?: string;
}

export function getEraMultiplier(era?: string): number {
  if (!era) return 1.0;
  const e = era.toLowerCase();
  if (e.includes('golden')) return 1.35;
  if (e.includes('silver')) return 1.25;
  if (e.includes('bronze')) return 1.15;
  if (e.includes('copper')) return 1.08;
  if (e.includes('modern')) return 1.0;
  return 1.0;
}

export function getPublisherMultiplier(publisher?: string): number {
  if (!publisher) return 1.0;
  const p = publisher.toLowerCase();
  if (p.includes('marvel')) return 1.12;
  if (p.includes('dc')) return 1.10;
  if (p.includes('image')) return 1.05;
  if (p.includes('dark horse')) return 1.03;
  return 1.0;
}

export function getKeyIssueMultiplier(isKeyIssue?: boolean): number {
  return isKeyIssue ? 1.25 : 1.0;
}

export function getScarcityMultiplier(comic: PricingInput): number {
  const eraMultiplier = getEraMultiplier(comic.era);
  const keyMultiplier = getKeyIssueMultiplier(comic.isKeyIssue);
  return eraMultiplier * keyMultiplier;
}

export function calculateSharePrice(comic: PricingInput): number {
  const basePrice = comic.estimatedValue || 0;
  const scarcityMultiplier = getScarcityMultiplier(comic);
  return (basePrice / SHARES_PER_COPY) * scarcityMultiplier;
}

export function calculateMomentum(comic: PricingInput): number {
  const baseValue = comic.estimatedValue || 100;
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

export function calculatePriceChange(comic: PricingInput): number {
  const idHash = comic.id ? hashCode(comic.id) : 0;
  const seed = ((idHash % 10000) / 10000);
  
  const keyBoost = comic.isKeyIssue ? 8 : 0;
  const eraBoost = getEraMomentumBonus(comic.era);
  
  const baseChange = (seed * 18) - 2;
  return Math.round((baseChange + keyBoost + eraBoost) * 10) / 10;
}

export function calculateVolume(comic: PricingInput): number {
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

export function formatPrice(value: number | undefined | null): string {
  if (value === undefined || value === null || isNaN(value)) {
    return '$0.00';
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
