/**
 * BRONZE AGE ROUTES (1970-1985)
 * API endpoints for Bronze Age manifest building, variant expansion, and cover bot
 */

import type { Express } from 'express';

export function registerBronzeAgeRoutes(app: Express) {
  
  // SIMPLE BULK INGEST - ONE AI call per country
  app.post('/api/bronze-age/bulk-ingest', async (req, res) => {
    const { country } = req.body || {};
    console.log(`🚀 SIMPLE BULK INGEST: Bronze Age ${country || 'all countries'}...`);
    
    import('../services/simpleBulkIngest.js').then(async module => {
      if (country) {
        const result = await module.ingestCountry('bronze', country);
        console.log(`✅ ${country}: ${result.series} series, ${result.comics} comics`);
      } else {
        const result = await module.ingestEra('bronze');
        console.log(`✅ Bronze Age complete: ${result.totalSeries} series, ${result.totalComics} comics`);
      }
    });

    res.json({ 
      success: true, 
      message: country ? `Bulk ingest started for ${country}` : 'Bulk ingest started for ALL countries'
    });
  });

  // SIMPLE PUBLISHER INGEST
  app.post('/api/bronze-age/bulk-publisher', async (req, res) => {
    const { publisher, country } = req.body || {};
    if (!publisher) {
      return res.status(400).json({ success: false, error: 'Publisher required' });
    }
    
    console.log(`🚀 PUBLISHER INGEST: ${publisher} (Bronze Age)...`);
    
    import('../services/simpleBulkIngest.js').then(async module => {
      const result = await module.ingestPublisher('bronze', publisher, country || 'USA');
      console.log(`✅ ${publisher}: ${result.series} series, ${result.comics} comics`);
    });

    res.json({ success: true, message: `Bulk ingest started for ${publisher}` });
  });

  // BUILD MANIFEST - creates publishers, series, and base issues
  app.post('/api/bronze-age/build-manifest', async (req, res) => {
    try {
      console.log('🥉 Starting Bronze Age manifest build...');
      
      import('../services/bronzeAgeManifestBuilder.js').then(module => {
        module.buildBronzeAgeManifest()
          .then(result => console.log('✅ Bronze Age manifest complete:', result))
          .catch(err => console.error('❌ Bronze Age manifest error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Bronze Age manifest build started'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start manifest build' });
    }
  });

  // VARIANT EXPANSION - expands base issues into all variant types
  app.post('/api/bronze-age/expand-variants', async (req, res) => {
    try {
      console.log('🥉 Starting Bronze Age variant expansion...');
      
      import('../services/bronzeAgeVariantExpansion.js').then(module => {
        module.expandBronzeAgeVariants()
          .then(result => console.log('✅ Bronze Age variants complete:', result))
          .catch(err => console.error('❌ Bronze Age variants error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Bronze Age variant expansion started - adding Direct Market, Whitman, UK Pence, CPV, Mark Jewelers'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start variant expansion' });
    }
  });

  // RUN FULL PIPELINE - manifest + variants in sequence
  app.post('/api/bronze-age/run-pipeline', async (req, res) => {
    try {
      console.log('🥉 Starting Bronze Age FULL PIPELINE...');
      
      (async () => {
        const manifestModule = await import('../services/bronzeAgeManifestBuilder.js');
        const manifestResult = await manifestModule.buildBronzeAgeManifest();
        console.log('✅ Manifest complete:', manifestResult);
        
        const variantModule = await import('../services/bronzeAgeVariantExpansion.js');
        const variantResult = await variantModule.expandBronzeAgeVariants();
        console.log('✅ Variants complete:', variantResult);
      })().catch(err => console.error('❌ Pipeline error:', err));

      res.json({ 
        success: true, 
        message: 'Bronze Age full pipeline started (manifest → variants)'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start pipeline' });
    }
  });

  // GET STATS
  app.get('/api/bronze-age/stats', async (req, res) => {
    try {
      const module = await import('../services/bronzeAgeVariantExpansion.js');
      const stats = await module.getBronzeAgeStats();
      res.json({ success: true, era: 'Bronze Age (1970-1985)', ...stats });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to get stats' });
    }
  });

  // COVER BOT - verified covers only
  app.post('/api/bronze-age/cover-bot/start', async (req, res) => {
    try {
      const { batchSize, maxCovers } = req.body || {};
      console.log('🖼️ Starting Bronze Age VERIFIED COVER BOT...');
      
      import('../services/bronzeAgeCoverBot.js').then(module => {
        module.runBronzeAgeCoverBot({ 
          batchSize: batchSize || 50, 
          maxCovers: maxCovers || 200000
        }).catch(err => console.error('❌ Bronze Age cover bot error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Bronze Age verified cover bot started'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start cover bot' });
    }
  });

  app.post('/api/bronze-age/cover-bot/stop', async (req, res) => {
    try {
      import('../services/bronzeAgeCoverBot.js').then(module => {
        module.stopBronzeAgeCoverBot();
      });
      res.json({ success: true, message: 'Bronze Age cover bot stopped' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to stop cover bot' });
    }
  });

  // MANIFEST EXPANSION - convert manifest_series to bronze_age_comics with variants
  app.post('/api/bronze-age/manifest-expansion', async (req, res) => {
    try {
      console.log('📚 Starting Bronze Age MANIFEST EXPANSION...');
      
      import('../services/bronzeAgeManifestExpander.js').then(module => {
        module.runBronzeAgeManifestExpansion()
          .then(result => console.log('✅ Bronze Age manifest expansion complete:', result))
          .catch(err => console.error('❌ Bronze Age manifest expansion error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Bronze Age manifest expansion started - converting manifest_series to comics with variants'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start manifest expansion' });
    }
  });

  // AI EXPANSION - uses OpenRouter to research foreign + domestic publishers
  app.post('/api/bronze-age/ai-expansion', async (req, res) => {
    try {
      console.log('🤖 Starting Bronze Age AI EXPANSION (foreign + domestic)...');
      
      import('../services/bronzeAgeAIExpansion.js').then(module => {
        module.runBronzeAgeAIExpansion()
          .then(result => console.log('✅ Bronze Age AI expansion complete:', result))
          .catch(err => console.error('❌ Bronze Age AI expansion error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Bronze Age AI expansion started - researching foreign + domestic publishers via OpenRouter'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start AI expansion' });
    }
  });

  // V2 COMPREHENSIVE MANIFEST - follows Silver Age pattern for 300K+ comics
  app.post('/api/bronze-age/manifest-v2', async (req, res) => {
    try {
      console.log('🤖 Starting Bronze Age MANIFEST V2 - COMPREHENSIVE EXPANSION...');
      
      import('../services/bronzeAgeManifestV2.js').then(module => {
        module.runBronzeAgeManifestV2()
          .then(result => console.log('✅ Bronze Age Manifest V2 complete:', result))
          .catch(err => console.error('❌ Bronze Age Manifest V2 error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Bronze Age Manifest V2 started - comprehensive worldwide expansion targeting 300K+ comics'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start Manifest V2' });
    }
  });

  // BATCH VERIFICATION - verifies all Bronze Age comics
  app.post('/api/bronze-age/verify-batch', async (req, res) => {
    try {
      const { limit } = req.body || {};
      console.log('✅ Starting Bronze Age BATCH VERIFICATION...');
      
      import('../services/bronzeAgeVerification.js').then(module => {
        module.runBronzeAgeVerification({ limit: limit || 500000 })
          .catch(err => console.error('❌ Bronze Age verification error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Bronze Age batch verification started'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start verification' });
    }
  });

  // FULL ENRICHMENT - adds creator data to all Bronze Age comics
  app.post('/api/bronze-age/full-enrichment', async (req, res) => {
    try {
      console.log('📝 Starting Bronze Age FULL ENRICHMENT...');
      
      import('../services/bronzeAgeEnrichment.js').then(module => {
        module.runBronzeAgeEnrichment()
          .then(result => console.log('✅ Bronze Age enrichment complete:', result))
          .catch(err => console.error('❌ Bronze Age enrichment error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Bronze Age full enrichment started - adding creator data to all comics'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start enrichment' });
    }
  });

  // AI-POWERED COVER RESEARCH BOT - uses OpenRouter to find covers
  app.post('/api/bronze-age/ai-cover-research', async (req, res) => {
    try {
      const { batchSize, useAI } = req.body || {};
      console.log('🤖 Starting Bronze Age AI COVER RESEARCH BOT...');
      
      import('../services/bronzeAgeCoverBot.js').then(module => {
        module.runBronzeAgeCoverBot({ 
          batchSize: batchSize || 25, 
          maxCovers: 300000
        }).catch(err => console.error('❌ Bronze Age AI cover research error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Bronze Age AI cover research started'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start AI cover research' });
    }
  });

  console.log('✅ Bronze Age routes registered');
}
