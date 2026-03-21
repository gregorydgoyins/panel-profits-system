// ✅ server/routes.ts (multi-asset ticker)

import express from 'express';
import path from 'path';
import fs from 'fs/promises';
import { getTickerData } from './services/eraBasedTickerService.js';
import { multiAssetTickerService } from './services/multiAssetTickerService.js';

const app = express();

// ⏳ Market Status Endpoint
app.get('/api/market/status', async (req, res) => {
  try {
    const now = new Date();
    const hour = now.getUTCHours();
    const status = (hour >= 14 && hour < 20) ? 'open' : 'closed';

    res.json({
      status,
      nextChange: status === 'open' ? '3:30 PM EST' : '9:30 AM EST'
    });
  } catch (error) {
    console.error("Error fetching market status:", error);
    res.status(500).json({ message: "Failed to fetch market status" });
  }
});

// ✅ Enhanced Multi-Asset Market Ticker
app.get('/api/market/ticker', async (req, res) => {
  try {
    const assets = multiAssetTickerService.generateMultiAssetTicker();
    res.json(assets);
  } catch (e) {
    console.error("Error fetching ticker data:", e);
    res.status(500).json([]);
  }
});

// Asset type specific endpoints
app.get('/api/market/ticker/:type', async (req, res) => {
  try {
    const validTypes = ['stock', 'bond', 'etf', 'derivative', 'gadget', 'location', 'franchise', 'superhero', 'superteam', 'keyissue'];
    const type = req.params.type.toLowerCase();
    
    if (!validTypes.includes(type)) {
      return res.status(400).json({ error: 'Invalid asset type' });
    }
    
    const assets = multiAssetTickerService.getAssetsByType(type as any);
    res.json(assets);
  } catch (e) {
    console.error("Error fetching asset type:", e);
    res.status(500).json([]);
  }
});

// Top movers endpoint
app.get('/api/market/movers', async (req, res) => {
  try {
    const count = parseInt(req.query.count as string) || 20;
    const movers = multiAssetTickerService.getTopMovers(count);
    res.json(movers);
  } catch (e) {
    console.error("Error fetching top movers:", e);
    res.status(500).json([]);
  }
});

export default app;
