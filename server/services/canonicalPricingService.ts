/**
 * CANONICAL PRICING SERVICE
 * 
 * Populates canonical_* pricing fields on asset records using APPROVED formulas only.
 * 
 * APPROVED FORMULAS (from shared/pricing):
 * - WAV: Whole Asset Valuation (passed in from trade/ingestion)
 * - share_price = WAV / 100 (calculateSharePrice)
 * - delta = newPrice - previousPrice
 * - delta_percent = (delta / previousPrice) * 100
 * - trend = 'up' | 'down' | 'neutral' based on delta sign
 * 
 * FORBIDDEN:
 * - Placeholder numbers
 * - Fabricated deltas
 * - Implicit recalculation
 * - Backfilling with estimates
 * 
 * BINDING RULES:
 * - On asset ingestion: populate canonical_wav, canonical_share_price, canonical_valuation_state
 * - On trade execution: update canonical_share_price, canonical_delta, canonical_delta_percent, canonical_trend
 * - For non-stock assets: WAV-derived pricing only, no fabricated deltas
 */

import { calculateSharePrice } from '../../shared/pricing/anchorDerivation.js';
import { isEquityAsset, isNonStockAsset } from '../../shared/pricing/assetDiscriminator.js';
import { storage } from '../storage.js';

export interface CanonicalPricingFields {
  canonical_wav: number | null;
  canonical_share_price: number | null;
  canonical_delta: number | null;
  canonical_delta_percent: number | null;
  canonical_trend: 'up' | 'down' | 'neutral' | null;
  canonical_valuation_state: 'stable' | 'appreciating' | 'depreciating' | null;
  canonical_scarcity_tier: 'mythic' | 'legendary' | 'epic' | 'rare' | 'uncommon' | 'common' | null;
  canonical_last_trade_price: number | null;
  canonical_last_trade_at: Date | null;
}

export interface TradeCanonicalUpdate {
  assetId: string;
  newWav: number;
  previousWav: number | null;
  tradePrice: number;
  tradeSide: 'buy' | 'sell';
  tradeQuantity: number;
  executedAt: Date;
}

export interface AssetIngestionCanonicalInput {
  assetId: string;
  wav: number;
  scarcityTier?: 'mythic' | 'legendary' | 'epic' | 'rare' | 'uncommon' | 'common';
  instrumentType?: string;
}

function determineTrend(delta: number): 'up' | 'down' | 'neutral' {
  if (delta > 0) return 'up';
  if (delta < 0) return 'down';
  return 'neutral';
}

function determineValuationState(deltaPercent: number | null): 'stable' | 'appreciating' | 'depreciating' | null {
  if (deltaPercent === null) return null;
  if (deltaPercent > 1) return 'appreciating';
  if (deltaPercent < -1) return 'depreciating';
  return 'stable';
}

export class CanonicalPricingService {
  private static instance: CanonicalPricingService;

  private constructor() {}

  static getInstance(): CanonicalPricingService {
    if (!CanonicalPricingService.instance) {
      CanonicalPricingService.instance = new CanonicalPricingService();
    }
    return CanonicalPricingService.instance;
  }

  /**
   * Called on asset ingestion to set initial canonical pricing fields.
   * Uses approved calculateSharePrice formula: WAV / 100
   */
  async populateOnIngestion(input: AssetIngestionCanonicalInput): Promise<CanonicalPricingFields> {
    const { assetId, wav, scarcityTier, instrumentType } = input;

    const sharePrice = calculateSharePrice(wav);
    
    const canonicalFields: CanonicalPricingFields = {
      canonical_wav: wav,
      canonical_share_price: sharePrice,
      canonical_delta: null,
      canonical_delta_percent: null,
      canonical_trend: null,
      canonical_valuation_state: null,
      canonical_scarcity_tier: scarcityTier || null,
      canonical_last_trade_price: null,
      canonical_last_trade_at: null,
    };

    await this.persistCanonicalFields(assetId, canonicalFields);

    console.log(`[CANONICAL PRICING] Ingestion populated for asset ${assetId}: WAV=${wav}, sharePrice=${sharePrice}`);

    return canonicalFields;
  }

  /**
   * Called on trade execution to update canonical pricing fields.
   * 
   * FOR EQUITIES (common_stock, preferred_stock):
   * - Updates share_price, delta, delta_percent, trend
   * 
   * FOR NON-STOCK ASSETS:
   * - Updates WAV and share_price only
   * - Only populates delta if WAV truly changed
   */
  async updateOnTrade(update: TradeCanonicalUpdate): Promise<CanonicalPricingFields> {
    const { assetId, newWav, previousWav, tradePrice, executedAt } = update;

    const existingAsset = await storage.getAsset(assetId);
    const instrumentType = (existingAsset as any)?.instrumentType || (existingAsset as any)?.instrument_type;
    
    const isEquity = isEquityAsset({ instrumentType });
    
    const newSharePrice = calculateSharePrice(newWav);
    
    let delta: number | null = null;
    let deltaPercent: number | null = null;
    let trend: 'up' | 'down' | 'neutral' | null = null;
    let valuationState: 'stable' | 'appreciating' | 'depreciating' | null = null;

    if (previousWav !== null && previousWav > 0) {
      const previousSharePrice = calculateSharePrice(previousWav);
      
      if (isEquity) {
        delta = newSharePrice - previousSharePrice;
        deltaPercent = (delta / previousSharePrice) * 100;
        trend = determineTrend(delta);
      } else {
        const wavDelta = newWav - previousWav;
        if (Math.abs(wavDelta) > 0.01) {
          delta = newSharePrice - previousSharePrice;
          deltaPercent = (delta / previousSharePrice) * 100;
          valuationState = determineValuationState(deltaPercent);
        }
      }
    }

    const canonicalFields: CanonicalPricingFields = {
      canonical_wav: newWav,
      canonical_share_price: newSharePrice,
      canonical_delta: delta,
      canonical_delta_percent: deltaPercent,
      canonical_trend: isEquity ? trend : null,
      canonical_valuation_state: isEquity ? null : valuationState,
      canonical_scarcity_tier: (existingAsset as any)?.canonical_scarcity_tier || null,
      canonical_last_trade_price: tradePrice,
      canonical_last_trade_at: executedAt,
    };

    await this.persistCanonicalFields(assetId, canonicalFields);

    console.log(`[CANONICAL PRICING] Trade update for asset ${assetId}: WAV=${newWav}, sharePrice=${newSharePrice}, delta=${delta}`);

    return canonicalFields;
  }

  /**
   * Persist canonical fields to the asset record via storage.updateAsset
   */
  private async persistCanonicalFields(assetId: string, fields: CanonicalPricingFields): Promise<void> {
    try {
      await storage.updateAsset(assetId, {
        ...fields,
        updatedAt: new Date(),
      } as any);
    } catch (error) {
      console.error(`[CANONICAL PRICING] Failed to persist fields for asset ${assetId}:`, error);
    }
  }

  /**
   * Batch populate canonical fields for multiple assets (useful for migration/backfill)
   * Only processes assets that have pricing history - does NOT fabricate data
   */
  async batchPopulateFromPricingHistory(assetIds: string[]): Promise<{ processed: number; skipped: number }> {
    let processed = 0;
    let skipped = 0;

    for (const assetId of assetIds) {
      try {
        const existingAsset = await storage.getAsset(assetId);
        if (!existingAsset) {
          skipped++;
          continue;
        }

        const currentPrice = (existingAsset as any).currentPrice || 
                            (existingAsset as any).current_price ||
                            (existingAsset as any).wav;
        
        if (!currentPrice || currentPrice <= 0) {
          skipped++;
          continue;
        }

        const wav = typeof currentPrice === 'string' ? parseFloat(currentPrice) : currentPrice;
        
        await this.populateOnIngestion({
          assetId,
          wav,
          scarcityTier: (existingAsset as any).scarcityTier || (existingAsset as any).scarcity_tier,
          instrumentType: (existingAsset as any).instrumentType || (existingAsset as any).instrument_type,
        });

        processed++;
      } catch (error) {
        console.error(`[CANONICAL PRICING] Batch populate failed for ${assetId}:`, error);
        skipped++;
      }
    }

    console.log(`[CANONICAL PRICING] Batch complete: ${processed} processed, ${skipped} skipped`);
    return { processed, skipped };
  }

  /**
   * Get canonical pricing fields for an asset (read-only)
   */
  async getCanonicalPricing(assetId: string): Promise<CanonicalPricingFields | null> {
    const asset = await storage.getAsset(assetId);
    if (!asset) return null;

    return {
      canonical_wav: (asset as any).canonical_wav ?? null,
      canonical_share_price: (asset as any).canonical_share_price ?? null,
      canonical_delta: (asset as any).canonical_delta ?? null,
      canonical_delta_percent: (asset as any).canonical_delta_percent ?? null,
      canonical_trend: (asset as any).canonical_trend ?? null,
      canonical_valuation_state: (asset as any).canonical_valuation_state ?? null,
      canonical_scarcity_tier: (asset as any).canonical_scarcity_tier ?? null,
      canonical_last_trade_price: (asset as any).canonical_last_trade_price ?? null,
      canonical_last_trade_at: (asset as any).canonical_last_trade_at ?? null,
    };
  }
}

export const canonicalPricingService = CanonicalPricingService.getInstance();
