/**
 * INDEPENDENT ERA ROUTES (1992-2010)
 * The Image Comics boom, indie publishers, creator-owned content
 */

import { Router, Request, Response } from 'express';
// NEON DISABLED

const router = Router();
const sql = dbPool;

// SIMPLE BULK INGEST - ONE AI call per country
router.post('/bulk-ingest', async (req: Request, res: Response) => {
  const { country } = req.body || {};
  console.log(`🚀 SIMPLE BULK INGEST: Independent Era ${country || 'all countries'}...`);
  
  import('../services/simpleBulkIngest.js').then(async module => {
    if (country) {
      const result = await module.ingestCountry('independent', country);
      console.log(`✅ ${country}: ${result.series} series, ${result.comics} comics`);
    } else {
      const result = await module.ingestEra('independent');
      console.log(`✅ Independent Era complete: ${result.totalSeries} series, ${result.totalComics} comics`);
    }
  });

  res.json({ 
    success: true, 
    message: country ? `Bulk ingest started for ${country}` : 'Bulk ingest started for ALL countries'
  });
});

// SIMPLE PUBLISHER INGEST
router.post('/bulk-publisher', async (req: Request, res: Response) => {
  const { publisher, country } = req.body || {};
  if (!publisher) {
    return res.status(400).json({ success: false, error: 'Publisher required' });
  }
  
  console.log(`🚀 PUBLISHER INGEST: ${publisher} (Independent Era)...`);
  
  import('../services/simpleBulkIngest.js').then(async module => {
    const result = await module.ingestPublisher('independent', publisher, country || 'USA');
    console.log(`✅ ${publisher}: ${result.series} series, ${result.comics} comics`);
  });

  res.json({ success: true, message: `Bulk ingest started for ${publisher}` });
});

// Get stats
router.get('/stats', async (req: Request, res: Response) => {
  try {
    const result = await sql`
      SELECT 
        COUNT(*) as total,
        COUNT(DISTINCT publisher) as publishers,
        COUNT(DISTINCT series) as series,
        COUNT(DISTINCT country) as countries
      FROM independent_era_comics
    `;
    
    const countryBreakdown = await sql`
      SELECT country, COUNT(*) as count
      FROM independent_era_comics
      WHERE country IS NOT NULL
      GROUP BY country
      ORDER BY count DESC
    `;
    
    res.json({
      success: true,
      era: 'Independent Era (1992-2010)',
      total: result[0]?.total || 0,
      publishers: result[0]?.publishers || 0,
      series: result[0]?.series || 0,
      countries: countryBreakdown
    });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to get stats' });
  }
});

export default router;
