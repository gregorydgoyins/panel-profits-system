import type { CSSProperties } from 'react';

/**
 * CANONICAL PRICING HELPERS
 * 
 * LOCKED RULES:
 * - Anchor/WAV values are INTERNAL ONLY - never user-facing prices
 * - UI surfaces MUST display ONLY canonical_share_price, canonical_unit_price, or canonical_exposure_price
 * - If canonical data doesn't exist, display "—" NOT fallback to anchor/WAV
 * - No client-side calculation of prices from anchor values
 */

export interface CanonicalPricingFields {
  canonical_share_price?: number | null;
  canonical_unit_price?: number | null;
  canonical_exposure_price?: number | null;
  canonical_delta?: number | null;
  canonical_delta_percent?: number | null;
  instrument_type?: string;
  instrumentType?: string;
  asset_type?: string;
}

export type AssetClass = 'equity' | 'fund' | 'etf' | 'franchise' | 'creator' | 'index' | 'unknown';

export function getAssetClass(asset: CanonicalPricingFields): AssetClass {
  const instrumentType = asset.instrument_type || asset.instrumentType;
  
  if (instrumentType === 'common_stock' || instrumentType === 'preferred_stock') {
    return 'equity';
  }
  if (instrumentType === 'fund' || instrumentType === 'mutual_fund') {
    return 'fund';
  }
  if (instrumentType === 'etf') {
    return 'etf';
  }
  if (instrumentType === 'franchise' || asset.asset_type === 'franchise') {
    return 'franchise';
  }
  if (instrumentType === 'creator' || asset.asset_type === 'creator') {
    return 'creator';
  }
  if (instrumentType === 'index') {
    return 'index';
  }
  
  return 'unknown';
}

export function getCanonicalPrice(asset: CanonicalPricingFields): number | null {
  const assetClass = getAssetClass(asset);
  
  switch (assetClass) {
    case 'equity':
      return asset.canonical_share_price ?? null;
    case 'fund':
    case 'etf':
      return asset.canonical_unit_price ?? null;
    case 'franchise':
    case 'creator':
    case 'index':
      return asset.canonical_exposure_price ?? null;
    default:
      return asset.canonical_share_price ?? 
             asset.canonical_unit_price ?? 
             asset.canonical_exposure_price ?? 
             null;
  }
}

export function getCanonicalDelta(asset: CanonicalPricingFields): number | null {
  return asset.canonical_delta ?? null;
}

export function getCanonicalDeltaPercent(asset: CanonicalPricingFields): number | null {
  return asset.canonical_delta_percent ?? null;
}

export function formatCanonicalPrice(price: number | null): string {
  if (price === null) return '—';
  return `$${price.toFixed(2)}`;
}

export function formatCanonicalDelta(delta: number | null): string {
  if (delta === null) return '—';
  const sign = delta >= 0 ? '+' : '';
  return `${sign}$${delta.toFixed(2)}`;
}

export function formatCanonicalDeltaPercent(deltaPercent: number | null): string {
  if (deltaPercent === null) return '—';
  const sign = deltaPercent >= 0 ? '+' : '';
  return `${sign}${deltaPercent.toFixed(2)}%`;
}

export function getTrend(deltaPercent: number | null): 'up' | 'down' | 'neutral' | null {
  if (deltaPercent === null) return null;
  if (deltaPercent > 0) return 'up';
  if (deltaPercent < 0) return 'down';
  return 'neutral';
}

export function getValuationState(deltaPercent: number | null): 'appreciating' | 'depreciating' | 'stable' | null {
  if (deltaPercent === null) return null;
  if (deltaPercent > 1) return 'appreciating';
  if (deltaPercent < -1) return 'depreciating';
  return 'stable';
}

export function hasCanonicalPrice(asset: CanonicalPricingFields): boolean {
  return getCanonicalPrice(asset) !== null;
}

/**
 * Format volume for display
 * - Returns "zero" (italicized) when volume is 0 (no trades executed)
 * - Returns formatted number with commas when volume > 0
 * 
 * Use with: fontFamily: 'Hind, sans-serif', fontWeight: 300, fontStyle: 'italic' for zero
 */
export function formatVolume(volume: number): { text: string; isZero: boolean } {
  if (volume === 0) {
    return { text: '0', isZero: true };
  }
  return { text: volume.toLocaleString(), isZero: false };
}

/**
 * Volume style helper for consistent Hind 300 italic styling
 */
export function getVolumeStyle(isZero: boolean): CSSProperties {
  return {
    fontFamily: 'Hind, sans-serif',
    fontWeight: 300,
    fontStyle: isZero ? 'italic' : 'normal',
    color: isZero ? '#6b7280' : 'white'
  };
}
