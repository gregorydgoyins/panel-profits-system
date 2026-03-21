/**
 * COPPER AGE ROUTES (1985-1996)
 * API endpoints for Copper Age manifest building, variant expansion, verification, enrichment, and cover bot
 */

import type { Express } from 'express';

export function registerCopperAgeRoutes(app: Express) {
  
  // SIMPLE BULK INGEST - ONE AI call per country, direct insert
  app.post('/api/copper-age/bulk-ingest', async (req, res) => {
    try {
      const { country } = req.body || {};
      console.log(`🚀 SIMPLE BULK INGEST: Copper Age ${country || 'all countries'}...`);
      
      import('../services/simpleBulkIngest.js').then(async module => {
        if (country) {
          const result = await module.ingestCountry('copper', country);
          console.log(`✅ ${country}: ${result.series} series, ${result.comics} comics`);
        } else {
          const result = await module.ingestEra('copper');
          console.log(`✅ Copper Age complete: ${result.totalSeries} series, ${result.totalComics} comics`);
        }
      });

      res.json({ 
        success: true, 
        message: country 
          ? `Bulk ingest started for ${country}` 
          : 'Bulk ingest started for ALL countries'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start bulk ingest' });
    }
  });

  // SIMPLE PUBLISHER INGEST - ONE AI call per publisher
  app.post('/api/copper-age/bulk-publisher', async (req, res) => {
    try {
      const { publisher, country } = req.body || {};
      if (!publisher) {
        return res.status(400).json({ success: false, error: 'Publisher required' });
      }
      
      console.log(`🚀 PUBLISHER INGEST: ${publisher}...`);
      
      import('../services/simpleBulkIngest.js').then(async module => {
        const result = await module.ingestPublisher('copper', publisher, country || 'USA');
        console.log(`✅ ${publisher}: ${result.series} series, ${result.comics} comics`);
      });

      res.json({ 
        success: true, 
        message: `Bulk ingest started for ${publisher}`
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start publisher ingest' });
    }
  });

  // MANIFEST V2 - comprehensive worldwide expansion
  app.post('/api/copper-age/manifest-v2', async (req, res) => {
    try {
      console.log('🟤 Starting Copper Age MANIFEST V2...');
      
      import('../services/copperAgeManifestV2.js').then(module => {
        module.runCopperAgeManifestV2()
          .then(result => console.log('✅ Copper Age Manifest V2 complete:', result))
          .catch(err => console.error('❌ Copper Age Manifest V2 error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Copper Age Manifest V2 started - comprehensive worldwide expansion'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start Manifest V2' });
    }
  });

  // VARIANT EXPANSION - expands manifest into comics with all variant types
  app.post('/api/copper-age/expand-variants', async (req, res) => {
    try {
      console.log('🟤 Starting Copper Age variant expansion...');
      
      import('../services/copperAgeVariantExpansion.js').then(module => {
        module.expandCopperAgeVariants()
          .then(result => console.log('✅ Copper Age variants complete:', result))
          .catch(err => console.error('❌ Copper Age variants error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Copper Age variant expansion started - Direct Market, Newsstand, Foil, Convention exclusives'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start variant expansion' });
    }
  });

  // BATCH VERIFICATION - verifies all Copper Age comics
  app.post('/api/copper-age/verify-batch', async (req, res) => {
    try {
      const { limit } = req.body || {};
      console.log('✅ Starting Copper Age BATCH VERIFICATION...');
      
      import('../services/copperAgeVerification.js').then(module => {
        module.runCopperAgeVerification({ limit: limit || 500000 })
          .catch(err => console.error('❌ Copper Age verification error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Copper Age batch verification started'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start verification' });
    }
  });

  // FULL ENRICHMENT - adds creator data via OpenRouter AI
  app.post('/api/copper-age/full-enrichment', async (req, res) => {
    try {
      console.log('📝 Starting Copper Age FULL ENRICHMENT...');
      
      import('../services/copperAgeEnrichment.js').then(module => {
        module.runCopperAgeEnrichment()
          .then(result => console.log('✅ Copper Age enrichment complete:', result))
          .catch(err => console.error('❌ Copper Age enrichment error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Copper Age full enrichment started - adding creator data via AI'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start enrichment' });
    }
  });

  // VERIFIED COVER BOT - NO fake data, only verified covers
  app.post('/api/copper-age/cover-bot/start', async (req, res) => {
    try {
      const { batchSize, maxCovers } = req.body || {};
      console.log('🖼️ Starting Copper Age VERIFIED COVER BOT...');
      
      import('../services/copperAgeCoverBot.js').then(module => {
        module.runCopperAgeCoverBot({ 
          batchSize: batchSize || 50, 
          maxCovers: maxCovers || 500000
        }).catch(err => console.error('❌ Copper Age cover bot error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Copper Age verified cover bot started'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start cover bot' });
    }
  });

  app.post('/api/copper-age/cover-bot/stop', async (req, res) => {
    try {
      import('../services/copperAgeCoverBot.js').then(module => {
        module.stopCopperAgeCoverBot();
      });
      res.json({ success: true, message: 'Copper Age cover bot stopped' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to stop cover bot' });
    }
  });

  // STATS
  app.get('/api/copper-age/stats', async (req, res) => {
    try {
      const module = await import('../services/copperAgeVariantExpansion.js');
      const stats = await module.getCopperAgeStats();
      res.json({ success: true, era: 'Copper Age (1985-1996)', ...stats });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to get stats' });
    }
  });

  // FULL PIPELINE - manifest → variants → verify → enrich
  app.post('/api/copper-age/run-pipeline', async (req, res) => {
    try {
      console.log('🟤 Starting Copper Age FULL PIPELINE...');
      
      (async () => {
        const manifestModule = await import('../services/copperAgeManifestV2.js');
        await manifestModule.runCopperAgeManifestV2();
        console.log('✅ Manifest complete');
        
        const variantModule = await import('../services/copperAgeVariantExpansion.js');
        await variantModule.expandCopperAgeVariants();
        console.log('✅ Variants complete');
        
        const verifyModule = await import('../services/copperAgeVerification.js');
        await verifyModule.runCopperAgeVerification();
        console.log('✅ Verification complete');
        
        const enrichModule = await import('../services/copperAgeEnrichment.js');
        enrichModule.runCopperAgeEnrichment();
        console.log('✅ Enrichment started');
        
        const coverModule = await import('../services/copperAgeCoverBot.js');
        coverModule.runCopperAgeCoverBot();
        console.log('✅ Cover bot started');
      })().catch(err => console.error('❌ Pipeline error:', err));

      res.json({ 
        success: true, 
        message: 'Copper Age full pipeline started (manifest → variants → verify → enrich → covers)'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start pipeline' });
    }
  });

  console.log('✅ Copper Age routes registered');
}
