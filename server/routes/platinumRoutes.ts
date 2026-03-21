import type { Express } from 'express';
import { rankAllPools } from '../services/platinumRankingEngine.js';
import { computeTelemetry } from '../services/platinumTelemetry.js';

export function registerPlatinumRoutes(app: Express): void {
  app.get('/api/platinum/market-view', async (_req, res) => {
    try {
      const result    = await rankAllPools();
      const telemetry = computeTelemetry(result);
      res.json({
        poolA:     result.poolA,
        poolB:     result.poolB,
        poolC:     result.poolC,
        subSpine:  result.subSpine,
        telemetry,
      });
    } catch (err) {
      console.error('[platinumRoutes] /api/platinum/market-view error:', err);
      res.status(500).json({ error: (err as Error).message });
    }
  });
}
