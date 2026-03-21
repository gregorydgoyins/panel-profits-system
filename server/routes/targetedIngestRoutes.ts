/**
 * TARGETED INGEST ROUTES
 * Publisher-specific, variant-focused ingestion
 */

import { Router, Request, Response } from 'express';

const router = Router();

// Ingest specific publisher for an era
router.post('/publisher', async (req: Request, res: Response) => {
  const { era, publisher } = req.body || {};
  if (!era || !publisher) {
    return res.status(400).json({ success: false, error: 'era and publisher required' });
  }
  
  console.log(`📚 TARGETED INGEST: ${publisher} (${era})...`);
  
  import('../services/targetedBulkIngest.js').then(async module => {
    const result = await module.ingestPublisher(era, publisher);
    console.log(`✅ ${publisher}: ${result.series} series, ${result.comics} comics`);
  });

  res.json({ success: true, message: `Targeted ingest started for ${publisher} (${era})` });
});

// Ingest all Copper Age publishers
router.post('/copper-age/full', async (req: Request, res: Response) => {
  console.log('🔶 FULL COPPER AGE INGEST...');
  
  import('../services/targetedBulkIngest.js').then(async module => {
    await module.ingestCopperAge();
  });

  res.json({ success: true, message: 'Full Copper Age ingest started' });
});

// Ingest all Modern Age publishers
router.post('/modern-age/full', async (req: Request, res: Response) => {
  console.log('🔵 FULL MODERN AGE INGEST...');
  
  import('../services/targetedBulkIngest.js').then(async module => {
    await module.ingestModernAge();
  });

  res.json({ success: true, message: 'Full Modern Age ingest started' });
});

// Ingest all Independent publishers
router.post('/independent/full', async (req: Request, res: Response) => {
  console.log('🟣 FULL INDEPENDENT ERA INGEST...');
  
  import('../services/targetedBulkIngest.js').then(async module => {
    await module.ingestAllIndependent();
  });

  res.json({ success: true, message: 'Full Independent Era ingest started' });
});

// Ingest all Post-Modern publishers
router.post('/post-modern/full', async (req: Request, res: Response) => {
  console.log('🟢 FULL POST-MODERN ERA INGEST...');
  
  import('../services/targetedBulkIngest.js').then(async module => {
    await module.ingestPostModern();
  });

  res.json({ success: true, message: 'Full Post-Modern Era ingest started' });
});

export default router;
