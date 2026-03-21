/**
 * WAV PRICING ROUTES (CANONICAL - MATERIALIZED)
 * 
 * Exposes pre-computed WAV/TSP from canonical_comic_prices table.
 * 
 * ENDPOINTS:
 * - GET /api/wav/prices - Get canonical prices with WAV/TSP
 * - GET /api/wav/prices/:id - Get single asset with full breakdown
 * - GET /api/wav/search - Search prices
 * - GET /api/wav/summary - Market summary
 * - GET /api/wav/ticker - Ticker-ready prices (shuffled, high-value)
 */

import { Router } from 'express';
import {
  getCanonicalPrices,
  getCanonicalPriceById,
  searchCanonicalPrices,
  getMarketSummary,
  getTickerPrices
} from '../services/canonicalWavService.js';

const router = Router();

router.get('/prices', async (req, res) => {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
    const offset = req.query.offset ? parseInt(req.query.offset as string) : 0;
    const minRawPrice = req.query.minRawPrice ? parseFloat(req.query.minRawPrice as string) : 0;
    const minWav = req.query.minWav ? parseFloat(req.query.minWav as string) : 0;
    const era = req.query.era as string | undefined;
    const rarity = req.query.rarity as string | undefined;
    const publisher = req.query.publisher as string | undefined;
    const sortBy = (req.query.sortBy as string) || 'wav';
    const sortDir = (req.query.sortDir as string) || 'desc';
    
    const prices = await getCanonicalPrices({ 
      limit, offset, minRawPrice, minWav, era, rarity, publisher,
      sortBy: sortBy as any,
      sortDir: sortDir as any
    });
    
    res.json({
      success: true,
      data: prices,
      count: prices.length,
      offset,
      limit,
      pricing_engine: 'canonical_wav_engine_materialized',
      formula: 'WAV = RawPrice × Era × Genre × Key × Scarcity × Float × Rarity (cap 20x) → TSP = WAV / 100'
    });
  } catch (error) {
    console.error('[WAV ROUTE] Error getting prices:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch canonical prices' 
    });
  }
});

router.get('/prices/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const price = await getCanonicalPriceById(id);
    
    if (!price) {
      return res.status(404).json({
        success: false,
        error: 'Price not found'
      });
    }
    
    res.json({
      success: true,
      data: price,
      pricing_engine: 'canonical_wav_engine_materialized'
    });
  } catch (error) {
    console.error('[WAV ROUTE] Error getting price by ID:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch price' 
    });
  }
});

router.get('/search', async (req, res) => {
  try {
    const q = req.query.q as string;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
    const grade = req.query.grade as string | undefined;
    
    if (!q) {
      return res.status(400).json({
        success: false,
        error: 'Search query (q) is required'
      });
    }
    
    const prices = await searchCanonicalPrices(q, { limit, grade });
    
    res.json({
      success: true,
      data: prices,
      count: prices.length,
      query: q,
      pricing_engine: 'canonical_wav_engine_materialized'
    });
  } catch (error) {
    console.error('[WAV ROUTE] Error searching prices:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to search prices' 
    });
  }
});

router.get('/summary', async (req, res) => {
  try {
    const summary = await getMarketSummary();
    
    res.json({
      success: true,
      data: summary,
      pricing_engine: 'canonical_wav_engine_materialized',
      formula: 'WAV = RawPrice × Era × Genre × Key × Scarcity × Float × Rarity (cap 20x) → TSP = WAV / 100'
    });
  } catch (error) {
    console.error('[WAV ROUTE] Error getting market summary:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch market summary' 
    });
  }
});

router.get('/ticker', async (req, res) => {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;
    const minWav = req.query.minWav ? parseFloat(req.query.minWav as string) : 100;
    
    const prices = await getTickerPrices({ limit, minWav, shuffle: true });
    
    res.json({
      success: true,
      data: prices,
      count: prices.length,
      pricing_engine: 'canonical_wav_engine_materialized',
      surface: 'ticker'
    });
  } catch (error) {
    console.error('[WAV ROUTE] Error getting ticker prices:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch ticker prices' 
    });
  }
});

export default router;
