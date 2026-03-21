/**
 * ENRICHMENT ROUTES
 * Cover + metadata enrichment for all era tables
 */

import { Router, Request, Response } from 'express';

const router = Router();

// Enrich single era table
router.post('/era/:era', async (req: Request, res: Response) => {
  const { era } = req.params;
  const { batchSize } = req.body || {};
  
  const tableMap: Record<string, string> = {
    'golden': 'golden_age_comics',
    'silver': 'silver_age_comics',
    'bronze': 'bronze_age_comics',
    'copper': 'copper_age_comics',
    'modern': 'modern_age_comics',
    'independent': 'independent_era_comics',
    'postmodern': 'post_modern_comics'
  };
  
  const table = tableMap[era];
  if (!table) {
    return res.status(400).json({ success: false, error: 'Unknown era' });
  }
  
  console.log(`🎨 Starting enrichment for ${era}...`);
  
  import('../services/bulkEnrichment.js').then(async module => {
    const result = await module.enrichBatch(table, batchSize || 100);
    console.log(`✅ ${era}: ${result.covers} covers, ${result.metadata} metadata`);
  });

  res.json({ success: true, message: `Enrichment started for ${era}` });
});

// Enrich all eras
router.post('/all', async (req: Request, res: Response) => {
  const { batchSize } = req.body || {};
  
  console.log('🎨 Starting enrichment for ALL eras...');
  
  import('../services/bulkEnrichment.js').then(async module => {
    await module.enrichAllEras(batchSize || 100);
  });

  res.json({ success: true, message: 'Enrichment started for all eras' });
});

// Quick key issue detection via AI
router.post('/key-issues/:era', async (req: Request, res: Response) => {
  const { era } = req.params;
  const { batchSize } = req.body || {};
  
  const tableMap: Record<string, string> = {
    'golden': 'golden_age_comics',
    'silver': 'silver_age_comics',
    'bronze': 'bronze_age_comics',
    'copper': 'copper_age_comics',
    'modern': 'modern_age_comics',
    'independent': 'independent_era_comics',
    'postmodern': 'post_modern_comics'
  };
  
  const table = tableMap[era];
  if (!table) {
    return res.status(400).json({ success: false, error: 'Unknown era' });
  }
  
  console.log(`🧠 AI Key Issue detection for ${era}...`);
  
  import('../services/bulkEnrichment.js').then(async module => {
    const result = await module.enrichMetadataBatch(table, batchSize || 50);
    console.log(`✅ ${era}: ${result.enriched} key issues found`);
  });

  res.json({ success: true, message: `Key issue detection started for ${era}` });
});

export default router;
