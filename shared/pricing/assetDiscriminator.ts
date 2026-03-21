/**
 * PANEL PROFITS — ASSET TYPE DISCRIMINATOR (CANONICAL - LOCKED)
 * 
 * Enforces the boundary between equity and non-equity assets.
 * This is the ONLY place where asset type classification is determined.
 * 
 * EQUITY ASSETS: common_stock, preferred_stock (or 'equities' in AssetType)
 * NON-EQUITY ASSETS: Everything else
 */

import type { AssetType } from '../types/UnifiedAsset';

export const EQUITY_INSTRUMENT_TYPES = ['common_stock', 'preferred_stock'] as const;
export type EquityInstrumentType = typeof EQUITY_INSTRUMENT_TYPES[number];

export const EQUITY_ASSET_TYPES: AssetType[] = ['equities'];

export function isEquityAsset(asset: { asset_type?: AssetType; assetType?: string; instrumentType?: string }): boolean {
  if (!asset.instrumentType) {
    return false;
  }
  return EQUITY_INSTRUMENT_TYPES.includes(asset.instrumentType as EquityInstrumentType);
}

export function isNonStockAsset(asset: { asset_type?: AssetType; assetType?: string; instrumentType?: string }): boolean {
  if (asset.instrumentType) {
    return !EQUITY_INSTRUMENT_TYPES.includes(asset.instrumentType as EquityInstrumentType);
  }
  return true;
}

export function getAssetClassification(asset: { asset_type?: AssetType; assetType?: string; instrumentType?: string }): 'equity' | 'non_stock' {
  return isEquityAsset(asset) ? 'equity' : 'non_stock';
}
