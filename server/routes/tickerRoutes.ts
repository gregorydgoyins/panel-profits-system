/**
 * PANEL PROFITS — CANONICAL TICKER ROUTES (BINDING LAYER)
 * 
 * Two distinct surfaces with different pricing contracts:
 * 
 * /api/tickers/stocks
 * - Equities ONLY (instrumentType === 'common_stock' | 'preferred_stock')
 * - Returns canonical pricing fields from pricing services
 * - If canonical data unavailable, returns nulls
 * 
 * /api/tickers/live-market
 * - Non-stock assets ONLY
 * - Returns WAV/share_price from anchorDerivation bindings
 * - If canonical data unavailable, returns nulls
 * 
 * BINDING RULES:
 * - NO server-side calculation of delta/trend/valuation_state
 * - Data is passed through from canonical sources or returned as null
 * - UI renders values as-is or "—" for nulls
 */

import express from 'express';
type Express = ReturnType<typeof express>;
import { isEquityAsset, isNonStockAsset } from '../../shared/pricing/assetDiscriminator.js';
import { storage } from '../storage.js';
import { getTickerPrices } from '../services/canonicalWavService.js';

/**
 * Fisher-Yates shuffle for true randomization
 * Ensures different assets appear on each request from 830K+ comic universe
 */
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export interface StockTickerItem {
  id: string;
  symbol: string;
  display_name: string;
  
  // 4-LINE TICKER FORMAT
  line1_title: string;           // Title + Issue # + Year
  line2_modifiers: string | null; // 1:100, Newsstand, Signature, etc.
  line3_grade: string;           // CGC 9.8 or Raw
  line4_price: string;           // $125.00 ↑
  
  // Legacy fields
  title_display: string;
  grading_display: string;
  variant_label: string | null;
  instrument_type: 'common_stock' | 'preferred_stock';
  share_price: number | null;
  delta: number | null;
  delta_percent: number | null;
  trend: 'up' | 'down' | 'flat' | 'neutral' | null;
  trend_icon: string;
  grade_label: string | null;
  detail_url: string;
}

export interface LiveMarketTickerItem {
  id: string;
  symbol: string;
  display_name: string;
  asset_type: string;
  wav: number | null;
  share_price: number | null;
  valuation_state: 'stable' | 'appreciating' | 'depreciating' | null;
  scarcity_tier: 'mythic' | 'legendary' | 'epic' | 'rare' | 'uncommon' | 'common' | null;
  cover_image_url: string | null;
  detail_url: string;
}

export function registerTickerRoutes(app: Express) {
  /**
   * /api/tickers/stocks
   * 
   * Returns ONLY equity instruments (common_stock, preferred_stock)
   * with canonical pricing fields. If canonical source not bound, returns nulls.
   * 
   * UI renders values as-is or "—" for nulls. No client-side calculation.
   */
  app.get("/api/tickers/stocks", async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
      
      const allAssets = await storage.getAssets();
      
      const equityAssets = allAssets.filter(asset => {
        return isEquityAsset({ 
          instrumentType: (asset as any).instrumentType || (asset as any).instrument_type
        });
      });

      // Shuffle for randomization - prevents same comics appearing repeatedly
      const shuffledEquities = shuffleArray(equityAssets);
      
      const stockItems: StockTickerItem[] = shuffledEquities.slice(0, limit).map(asset => {
        const a = asset as any;
        const canonicalSharePrice = a.canonical_share_price ?? a.share_price ?? null;
        const canonicalDelta = a.canonical_delta ?? a.delta ?? null;
        const canonicalDeltaPercent = a.canonical_delta_percent ?? a.delta_percent ?? null;
        const canonicalTrend = a.canonical_trend ?? a.trend ?? 'flat';
        
        // Extract display fields
        const name = a.name || a.displayName || a.title || '';
        const series = a.series || name.split('#')[0]?.trim() || name;
        const issue = a.issue || name.match(/#(\d+)/)?.[1] || '';
        const volume = a.volume;
        const coverYear = a.cover_year || a.coverYear;
        const gradingCompany = a.grading_company || a.gradingCompany || 'CGC';
        const gradeValue = a.grade_value || a.gradeValue || 0;
        const variantType = a.variant_type || a.variantType || null;
        const labelType = a.label_type || a.labelType || 'UNIVERSAL';
        
        // Extract variant from name if embedded in brackets [VARIANT]
        const bracketMatch = name.match(/\[([^\]]+)\]/);
        const embeddedVariant = bracketMatch ? bracketMatch[1] : null;
        
        // Clean series name (remove bracket content)
        const cleanSeries = series.replace(/\s*\[[^\]]+\]\s*/g, '').trim();
        
        // LINE 1: Title + Issue # + Year (clean, no brackets)
        let line1_title = cleanSeries;
        if (issue) line1_title += ` #${issue}`;
        if (volume && parseInt(volume) > 1) line1_title = `${cleanSeries} Vol. ${volume} #${issue}`;
        if (coverYear && parseInt(coverYear) < 1980) line1_title += ` (${coverYear})`;
        
        // LINE 2: Modifiers (1:100, Newsstand, Signature, etc.)
        const modifierParts: string[] = [];
        
        // Parse embedded variant from brackets
        if (embeddedVariant) {
          // Check for ratio variants (1:100, 1:25, etc.)
          const ratioMatch = embeddedVariant.match(/(\d+:\d+)/);
          if (ratioMatch) {
            modifierParts.push(ratioMatch[1]);
          }
          // Check for known variant types
          // NOTE: Direct Edition is standard, no need to call it out
          const varLower = embeddedVariant.toLowerCase();
          if (varLower.includes('newsstand')) modifierParts.push('Newsstand');
          else if (varLower.includes('direct')) { /* skip - Direct is standard */ }
          else if (varLower.includes('virgin')) modifierParts.push('Virgin');
          else if (varLower.includes('foil')) modifierParts.push('Foil');
          else if (varLower.includes('sketch')) modifierParts.push('Sketch');
          else if (varLower.includes('store')) modifierParts.push('Store Exclusive');
          else if (!ratioMatch && embeddedVariant.length < 30) {
            modifierParts.push(embeddedVariant);
          }
        }
        
        // Also check variantType field
        // NOTE: Direct Edition is the default, no need to call it out
        if (variantType && !modifierParts.includes(variantType)) {
          const varTypeLower = variantType.toLowerCase();
          if (variantType.match(/\d+:\d+/)) {
            if (!modifierParts.some(m => m.match(/\d+:\d+/))) modifierParts.push(variantType);
          } else if (varTypeLower.includes('newsstand')) {
            if (!modifierParts.includes('Newsstand')) modifierParts.push('Newsstand');
          } else if (varTypeLower.includes('direct')) {
            // Direct Edition is standard - skip it
          } else if (variantType !== 'Standard' && variantType.length < 30) {
            modifierParts.push(variantType);
          }
        }
        
        // Add label type modifiers
        if (labelType === 'SIGNATURE' || labelType === 'Signature Series') modifierParts.push('Signature Series');
        if (labelType === 'QUALIFIED') modifierParts.push('Qualified');
        if (labelType === 'RESTORED' || labelType === 'MODIFIED') modifierParts.push('Restored');
        if (labelType === 'CON' || labelType === 'Conserved') modifierParts.push('Conserved');
        
        const line2_modifiers = modifierParts.length > 0 ? modifierParts.join(' • ') : null;
        
        // LINE 3: Grading company + grade (or "Raw")
        const line3_grade = gradeValue > 0 
          ? `${gradingCompany} ${parseFloat(gradeValue).toFixed(1)}`
          : 'Raw';
        
        // LINE 4: Price + trend icon
        const trendIcon = canonicalTrend === 'up' ? '↑' : canonicalTrend === 'down' ? '↓' : '→';
        const priceStr = canonicalSharePrice !== null 
          ? `$${canonicalSharePrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
          : '—';
        const line4_price = `${priceStr} ${trendIcon}`;
        
        return {
          id: a.id?.toString() || '',
          symbol: a.symbol || '',
          display_name: name,
          
          // 4-LINE FORMAT
          line1_title,
          line2_modifiers,
          line3_grade,
          line4_price,
          
          // Legacy fields
          title_display: a.title_display || line1_title,
          grading_display: a.grading_display || `${gradingCompany} ${gradeValue} ${labelType}`,
          variant_label: variantType,
          instrument_type: (a.instrumentType || a.instrument_type || 'common_stock') as 'common_stock' | 'preferred_stock',
          share_price: canonicalSharePrice,
          delta: canonicalDelta,
          delta_percent: canonicalDeltaPercent,
          trend: canonicalTrend as 'up' | 'down' | 'flat' | 'neutral',
          trend_icon: trendIcon,
          grade_label: line3_grade,
          detail_url: `/stock/${encodeURIComponent(a.id || a.symbol || '')}`
        };
      });

      res.json({
        success: true,
        data: stockItems,
        count: stockItems.length,
        surface: 'stocks',
        pricing_engine: 'canonicalPriceEngine',
        binding_status: stockItems.length === 0 ? 'no_equities' : 'bound'
      });
    } catch (error) {
      console.error('Error fetching stock ticker:', error);
      res.status(500).json({ 
        success: false, 
        error: 'Failed to fetch stock data',
        data: [],
        count: 0
      });
    }
  });

  /**
   * /api/tickers/live-market
   * 
   * Returns ONLY non-stock assets
   * with WAV/share_price from anchorDerivation bindings.
   * 
   * If canonical source not bound, returns nulls.
   * UI renders values as-is or "—" for nulls. No client-side calculation.
   */
  app.get("/api/tickers/live-market", async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
      
      const allAssets = await storage.getAssets();
      
      const nonStockAssets = allAssets.filter(asset => {
        return isNonStockAsset({ 
          instrumentType: (asset as any).instrumentType || (asset as any).instrument_type
        });
      });

      // Shuffle for randomization - ensures variety across millions of assets
      const shuffledNonStock = shuffleArray(nonStockAssets);
      
      const liveMarketItems: LiveMarketTickerItem[] = shuffledNonStock.slice(0, limit).map(asset => {
        const canonicalWav = (asset as any).canonical_wav ?? null;
        const canonicalSharePrice = (asset as any).canonical_share_price ?? null;
        const canonicalValuationState = (asset as any).canonical_valuation_state ?? null;
        const canonicalScarcityTier = (asset as any).canonical_scarcity_tier ?? null;

        return {
          id: (asset as any).id?.toString() || '',
          symbol: (asset as any).symbol || '',
          display_name: (asset as any).name || (asset as any).displayName || (asset as any).title || '',
          asset_type: (asset as any).asset_type || (asset as any).assetType || 'comic',
          wav: canonicalWav,
          share_price: canonicalSharePrice,
          valuation_state: canonicalValuationState,
          scarcity_tier: canonicalScarcityTier,
          cover_image_url: (asset as any).coverImageUrl || (asset as any).cover_image_url || null,
          detail_url: `/collectible/${encodeURIComponent((asset as any).symbol || '')}`
        };
      });

      res.json({
        success: true,
        data: liveMarketItems,
        count: liveMarketItems.length,
        surface: 'live-market',
        pricing_engine: 'anchorDerivation',
        binding_status: 'bound'
      });
    } catch (error) {
      console.error('Error fetching live market ticker:', error);
      res.status(500).json({ 
        success: false, 
        error: 'Failed to fetch live market data',
        data: [],
        count: 0
      });
    }
  });

}
