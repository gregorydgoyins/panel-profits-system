/**
 * MODERN AGE ROUTES (1996-present)
 * API endpoints for the biggest era
 */

import { Router, Request, Response } from 'express';
import { runModernAgeManifestV2, getModernAgeManifestStats, stopModernAgeManifest } from '../services/modernAgeManifestV2';
import { expandModernAgeVariants, getModernAgeExpansionStats, stopModernAgeExpansion } from '../services/modernAgeVariantExpansion';
// NEON DISABLED

const router = Router();
const sql = dbPool;

// SIMPLE BULK INGEST - ONE AI call per country
router.post('/bulk-ingest', async (req: Request, res: Response) => {
  const { country } = req.body || {};
  console.log(`🚀 SIMPLE BULK INGEST: Modern Age ${country || 'all countries'}...`);
  
  import('../services/simpleBulkIngest.js').then(async module => {
    if (country) {
      const result = await module.ingestCountry('modern', country);
      console.log(`✅ ${country}: ${result.series} series, ${result.comics} comics`);
    } else {
      const result = await module.ingestEra('modern');
      console.log(`✅ Modern Age complete: ${result.totalSeries} series, ${result.totalComics} comics`);
    }
  });

  res.json({ 
    success: true, 
    message: country ? `Bulk ingest started for ${country}` : 'Bulk ingest started for ALL countries'
  });
});

// SIMPLE PUBLISHER INGEST - ONE AI call per publisher
router.post('/bulk-publisher', async (req: Request, res: Response) => {
  const { publisher, country } = req.body || {};
  if (!publisher) {
    return res.status(400).json({ success: false, error: 'Publisher required' });
  }
  
  console.log(`🚀 PUBLISHER INGEST: ${publisher}...`);
  
  import('../services/simpleBulkIngest.js').then(async module => {
    const result = await module.ingestPublisher('modern', publisher, country || 'USA');
    console.log(`✅ ${publisher}: ${result.series} series, ${result.comics} comics`);
  });

  res.json({ success: true, message: `Bulk ingest started for ${publisher}` });
});

// Start manifest V2
router.post('/manifest-v2', async (req: Request, res: Response) => {
  runModernAgeManifestV2().catch(console.error);
  res.json({ success: true, message: 'Modern Age Manifest V2 started - comprehensive worldwide expansion' });
});

// Stop manifest
router.post('/manifest-v2/stop', async (req: Request, res: Response) => {
  stopModernAgeManifest();
  res.json({ success: true, message: 'Modern Age Manifest V2 stopped' });
});

// Get manifest stats
router.get('/manifest-v2/stats', async (req: Request, res: Response) => {
  const stats = getModernAgeManifestStats();
  res.json(stats);
});

// Start variant expansion
router.post('/expand-variants', async (req: Request, res: Response) => {
  expandModernAgeVariants().catch(console.error);
  res.json({ success: true, message: 'Modern Age variant expansion started - ALL variants, ALL ratios, ALL conventions' });
});

// Stop variant expansion
router.post('/expand-variants/stop', async (req: Request, res: Response) => {
  stopModernAgeExpansion();
  res.json({ success: true, message: 'Modern Age variant expansion stopped' });
});

// Get expansion stats
router.get('/expand-variants/stats', async (req: Request, res: Response) => {
  const stats = getModernAgeExpansionStats();
  res.json(stats);
});

// Get comic counts
router.get('/stats', async (req: Request, res: Response) => {
  try {
    const result = await sql`
      SELECT 
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE cover_url IS NOT NULL) as with_covers,
        COUNT(DISTINCT publisher) as publishers,
        COUNT(DISTINCT series) as series
      FROM modern_age_comics
    `;
    
    const variantBreakdown = await sql`
      SELECT variant_type, COUNT(*) as count
      FROM modern_age_comics
      GROUP BY variant_type
      ORDER BY count DESC
      LIMIT 30
    `;
    
    res.json({
      total: result[0]?.total || 0,
      withCovers: result[0]?.with_covers || 0,
      publishers: result[0]?.publishers || 0,
      series: result[0]?.series || 0,
      variantBreakdown
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get stats' });
  }
});

// Get manifest series count for Modern Age
router.get('/manifest-stats', async (req: Request, res: Response) => {
  try {
    const result = await sql`
      SELECT 
        COUNT(*) as total_series,
        SUM(total_issues) as total_issues,
        COUNT(*) FILTER (WHERE status = 'expanded') as expanded_series
      FROM manifest_series
      WHERE era = 'Modern Age'
    `;
    res.json(result[0]);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get manifest stats' });
  }
});

export default router;
