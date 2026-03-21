/**
 * SILVER AGE ROUTES
 * Silver Age: 1956-1970
 * 
 * Manifest Discovery: POST /api/silver-age/discover - Full AI-powered discovery
 * Status endpoint: GET /api/silver-age/status
 * Returns: total publishers, total verified books, % complete
 */

import type { Express } from 'express';
import { silverAgeBots, getSilverAgeStatus } from '../services/silverAgeBots/index.js';
import { 
  runSilverAgeManifestDiscovery, 
  getSilverAgeManifestStatus,
  discoverSilverAgePublishers,
  discoverAllSilverAgeSeries,
  generateAllSilverAgeIssues,
  getSilverAgePublishers
} from '../services/silverAgeManifestBuilder/index.js';

export function registerSilverAgeRoutes(app: Express) {
  
  // SIMPLE BULK INGEST - ONE AI call per country
  app.post('/api/silver-age/bulk-ingest', async (req, res) => {
    const { country } = req.body || {};
    console.log(`🚀 SIMPLE BULK INGEST: Silver Age ${country || 'all countries'}...`);
    
    import('../services/simpleBulkIngest.js').then(async module => {
      if (country) {
        const result = await module.ingestCountry('silver', country);
        console.log(`✅ ${country}: ${result.series} series, ${result.comics} comics`);
      } else {
        const result = await module.ingestEra('silver');
        console.log(`✅ Silver Age complete: ${result.totalSeries} series, ${result.totalComics} comics`);
      }
    });

    res.json({ 
      success: true, 
      message: country ? `Bulk ingest started for ${country}` : 'Bulk ingest started for ALL countries'
    });
  });

  // SIMPLE PUBLISHER INGEST
  app.post('/api/silver-age/bulk-publisher', async (req, res) => {
    const { publisher, country } = req.body || {};
    if (!publisher) {
      return res.status(400).json({ success: false, error: 'Publisher required' });
    }
    
    console.log(`🚀 PUBLISHER INGEST: ${publisher} (Silver Age)...`);
    
    import('../services/simpleBulkIngest.js').then(async module => {
      const result = await module.ingestPublisher('silver', publisher, country || 'USA');
      console.log(`✅ ${publisher}: ${result.series} series, ${result.comics} comics`);
    });

    res.json({ success: true, message: `Bulk ingest started for ${publisher}` });
  });

  app.get('/api/silver-age/status', async (req, res) => {
    try {
      const status = await getSilverAgeStatus();
      res.json({
        success: true,
        era: 'Silver Age (1956-1970)',
        totalPublishers: status.totalPublishers,
        totalCertified: status.totalVerifiedBooks,
        percentComplete: status.percentComplete,
        breakdown: status.breakdown,
        withCovers: status.withCovers
      });
    } catch (error) {
      console.error('Error getting Silver Age status:', error);
      res.status(500).json({ success: false, error: 'Failed to get status' });
    }
  });

  app.post('/api/silver-age/ingest', async (req, res) => {
    try {
      const { publishers, limit } = req.body || {};
      
      silverAgeBots.ingestion.run({
        publishers: publishers || undefined,
        limit: limit || 100000
      }).catch(err => console.error('Ingestion error:', err));

      res.json({ success: true, message: 'Silver Age ingestion started' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start ingestion' });
    }
  });

  app.post('/api/silver-age/verify-batch', async (req, res) => {
    try {
      const { limit } = req.body || {};
      
      silverAgeBots.verification.runBatch({ limit: limit || 100000 })
        .catch(err => console.error('Batch verification error:', err));

      res.json({ success: true, message: 'Silver Age batch verification started' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start batch verification' });
    }
  });

  app.post('/api/silver-age/enrich-batch', async (req, res) => {
    try {
      const { limit } = req.body || {};
      
      silverAgeBots.metadata.runBatch({ limit: limit || 100000 })
        .catch(err => console.error('Batch enrichment error:', err));

      res.json({ success: true, message: 'Silver Age batch enrichment started' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start batch enrichment' });
    }
  });

  app.post('/api/silver-age/certify-batch', async (req, res) => {
    try {
      const { limit } = req.body || {};
      
      silverAgeBots.qa.runBatch({ limit: limit || 100000 })
        .catch(err => console.error('Batch certification error:', err));

      res.json({ success: true, message: 'Silver Age batch certification started' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start batch certification' });
    }
  });

  app.post('/api/silver-age/pipeline', async (req, res) => {
    try {
      const { publishers, limit } = req.body || {};
      
      silverAgeBots.runFullPipeline({
        publishers: publishers || undefined,
        batchSize: limit || 100000
      }).catch(err => console.error('Pipeline error:', err));

      res.json({ success: true, message: 'Silver Age full pipeline started' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start pipeline' });
    }
  });

  app.post('/api/silver-age/covers/start', async (req, res) => {
    try {
      const { batchSize, maxComics } = req.body || {};
      
      silverAgeBots.covers.start({
        batchSize: batchSize || 50,
        maxComics: maxComics || 1000
      }).catch(err => console.error('Cover agent error:', err));

      res.json({ success: true, message: 'Silver Age cover agent started' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start cover agent' });
    }
  });

  app.post('/api/silver-age/covers/stop', async (req, res) => {
    try {
      silverAgeBots.covers.stop();
      res.json({ success: true, message: 'Silver Age cover agent stopping' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to stop cover agent' });
    }
  });

  app.get('/api/silver-age/covers/stats', async (req, res) => {
    try {
      const stats = silverAgeBots.covers.getStats();
      res.json({ success: true, ...stats });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to get cover stats' });
    }
  });

  app.post('/api/silver-age/covers/reset-circuits', async (req, res) => {
    try {
      silverAgeBots.covers.resetCircuits();
      res.json({ success: true, message: 'Circuit breakers reset' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to reset circuits' });
    }
  });

  // MANIFEST DISCOVERY ROUTES - AI-powered catalog building
  
  app.post('/api/silver-age/discover', async (req, res) => {
    try {
      console.log('🚀 Starting Silver Age manifest discovery...');
      
      runSilverAgeManifestDiscovery()
        .then(result => console.log('✅ Silver Age discovery complete:', result))
        .catch(err => console.error('❌ Silver Age discovery error:', err));

      res.json({ 
        success: true, 
        message: 'Silver Age manifest discovery started - this will take several minutes',
        stages: ['Publisher Discovery', 'Series Discovery', 'Issue Generation', 'Verification Pipeline']
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start discovery' });
    }
  });

  app.post('/api/silver-age/discover/publishers', async (req, res) => {
    try {
      const result = await discoverSilverAgePublishers();
      res.json({ success: true, ...result });
    } catch (error) {
      console.error('Publisher discovery error:', error);
      res.status(500).json({ success: false, error: 'Failed to discover publishers' });
    }
  });

  app.get('/api/silver-age/publishers', async (req, res) => {
    try {
      const publishers = await getSilverAgePublishers();
      res.json({ success: true, count: publishers.length, publishers });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to get publishers' });
    }
  });

  app.post('/api/silver-age/discover/series', async (req, res) => {
    try {
      const { comprehensive } = req.body || {};
      console.log(`📖 Starting Silver Age series discovery (comprehensive: ${comprehensive || false})...`);
      
      discoverAllSilverAgeSeries({ comprehensive: comprehensive || false })
        .then(result => console.log('✅ Series discovery complete:', result))
        .catch(err => console.error('❌ Series discovery error:', err));

      res.json({ success: true, message: 'Series discovery started', comprehensive: comprehensive || false });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start series discovery' });
    }
  });

  // Comprehensive discovery - includes annuals, spinoffs, and all related titles
  app.post('/api/silver-age/discover/series-comprehensive', async (req, res) => {
    try {
      console.log('📖 Starting COMPREHENSIVE Silver Age series discovery...');
      console.log('   This will discover ALL series, annuals, spinoffs, specials');
      
      discoverAllSilverAgeSeries({ comprehensive: true })
        .then(result => console.log('✅ Comprehensive series discovery complete:', result))
        .catch(err => console.error('❌ Comprehensive series discovery error:', err));

      res.json({ 
        success: true, 
        message: 'Comprehensive series discovery started - discovering ALL series, annuals, spinoffs, specials'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start comprehensive discovery' });
    }
  });

  app.post('/api/silver-age/discover/issues', async (req, res) => {
    try {
      console.log('📰 Starting Silver Age issue generation...');
      
      generateAllSilverAgeIssues()
        .then(result => console.log('✅ Issue generation complete:', result))
        .catch(err => console.error('❌ Issue generation error:', err));

      res.json({ success: true, message: 'Issue generation started' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start issue generation' });
    }
  });

  app.get('/api/silver-age/manifest-status', async (req, res) => {
    try {
      const status = await getSilverAgeManifestStatus();
      res.json({ success: true, ...status });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to get manifest status' });
    }
  });

  // MULTI-SOURCE INGESTION - Comprehensive data from Kaggle + Metron + AI
  app.post('/api/silver-age/multi-source-ingest', async (req, res) => {
    try {
      console.log('🚀 Starting Silver Age multi-source ingestion...');
      console.log('   Sources: Kaggle CSV + Metron API + AI Expansion');
      
      import('../services/silverAgeMultiSourceIngester.js').then(module => {
        module.runSilverAgeMultiSourceIngestion()
          .then(result => console.log('✅ Multi-source ingestion complete:', result))
          .catch(err => console.error('❌ Multi-source ingestion error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Silver Age multi-source ingestion started',
        sources: ['Kaggle CSV (DC 53K, Marvel 40K)', 'Metron API', 'AI Series Discovery'],
        target: '200K+ comics'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start multi-source ingestion' });
    }
  });

  // MANIFEST EXPANSION - AI-powered catalog expansion
  app.post('/api/silver-age/expand-manifest', async (req, res) => {
    try {
      console.log('🚀 Starting Silver Age manifest expansion...');
      
      import('../services/silverAgeManifestExpander.js').then(module => {
        module.runSilverAgeManifestExpansion()
          .then(result => console.log('✅ Manifest expansion complete:', result))
          .catch(err => console.error('❌ Manifest expansion error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Silver Age manifest expansion started',
        stages: ['CSV Load', 'AI Series Discovery', 'Manifest Sync', 'Variant Generation', 'Verification']
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start manifest expansion' });
    }
  });

  // MANIFEST SYNC - Deterministic issue generation from verified catalogs (like Golden Age)
  app.post('/api/silver-age/manifest-sync', async (req, res) => {
    try {
      console.log('🚀 Starting Silver Age MANIFEST SYNC...');
      console.log('   Deterministic issue generation from verified catalogs');
      console.log('   Includes: US + UK + Canada + Australia + Europe');
      
      import('../services/silverAgeManifestSync.js').then(module => {
        module.runSilverAgeManifestSync()
          .then(result => console.log('✅ Manifest sync complete:', result))
          .catch(err => console.error('❌ Manifest sync error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Silver Age manifest sync started',
        approach: 'Deterministic issue generation (like Golden Age 250K)',
        coverage: ['USA', 'UK', 'Canada', 'Australia', 'France', 'Germany', 'Mexico', 'Italy', 'Brazil'],
        target: '200K+ comics'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start manifest sync' });
    }
  });

  // EXPANDED MANIFEST SYNC - Full 200K+ target matching Golden Age
  app.post('/api/silver-age/manifest-sync-expanded', async (req, res) => {
    try {
      console.log('🚀 Starting EXPANDED Silver Age MANIFEST SYNC...');
      console.log('   60+ publishers, 500+ series, all variants');
      console.log('   Target: 200K+ comics matching Golden Age 229K');
      
      import('../services/silverAgeManifestSyncExpanded.js').then(module => {
        module.runExpandedSilverAgeManifestSync()
          .then(result => console.log('✅ Expanded manifest sync complete:', result))
          .catch(err => console.error('❌ Expanded manifest sync error:', err));
      });

      res.json({ 
        success: true, 
        message: 'EXPANDED Silver Age manifest sync started',
        publishers: '60+ publishers',
        series: '500+ series',
        variants: ['UK pence', 'Canadian', 'Australian'],
        target: '200K+ comics'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start expanded manifest sync' });
    }
  });

  // V3 MAXIMUM EXPANSION - 80+ publishers, 800+ series
  app.post('/api/silver-age/manifest-sync-v3', async (req, res) => {
    try {
      console.log('🚀 Starting V3 MAXIMUM Silver Age MANIFEST SYNC...');
      
      import('../services/silverAgeManifestSyncV3.js').then(module => {
        module.runSilverAgeManifestSyncV3()
          .then(result => console.log('✅ V3 manifest sync complete:', result))
          .catch(err => console.error('❌ V3 manifest sync error:', err));
      });

      res.json({ 
        success: true, 
        message: 'V3 MAXIMUM Silver Age manifest sync started',
        publishers: '80+ publishers',
        series: '800+ series',
        target: '200K+ comics'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start V3 manifest sync' });
    }
  });

  // VARIANT EXPANSION - newsstand, direct market, price variants
  app.post('/api/silver-age/expand-variants', async (req, res) => {
    try {
      console.log('🔄 Starting Silver Age VARIANT EXPANSION...');
      
      import('../services/silverAgeVariantExpansion.js').then(module => {
        module.expandSilverAgeVariants()
          .then(result => console.log('✅ Variant expansion complete:', result))
          .catch(err => console.error('❌ Variant expansion error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Silver Age variant expansion started',
        variants: ['newsstand', 'direct market', 'UK pence', 'Canadian', 'Australian']
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start variant expansion' });
    }
  });

  // FULL ENRICHMENT - adds creator data to ALL comics including certified
  app.post('/api/silver-age/full-enrichment', async (req, res) => {
    try {
      console.log('📝 Starting Silver Age FULL ENRICHMENT...');
      
      import('../services/silverAgeFullEnrichment.js').then(module => {
        module.runFullEnrichment()
          .then(result => console.log('✅ Full enrichment complete:', result))
          .catch(err => console.error('❌ Full enrichment error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Silver Age full enrichment started - adding creator data to all comics'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start full enrichment' });
    }
  });

  // VERIFIED COVER BOT - NO FAKE DATA, only real verified covers
  app.post('/api/silver-age/cover-bot/start', async (req, res) => {
    try {
      const { batchSize, maxCovers } = req.body || {};
      console.log('🖼️ Starting Silver Age VERIFIED COVER BOT (no fake data)...');
      
      import('../services/verifiedCoverBot.js').then(module => {
        module.runVerifiedSilverAgeCoverBot({ 
          batchSize: batchSize || 50, 
          maxCovers: maxCovers || 350000
        }).catch(err => console.error('❌ Silver Age cover bot error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Silver Age VERIFIED cover bot started - only saving real, working covers'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start cover bot' });
    }
  });

  app.post('/api/silver-age/cover-bot/stop', async (req, res) => {
    try {
      import('../services/verifiedCoverBot.js').then(module => {
        module.stopSilverAgeCoverBot();
      });
      res.json({ success: true, message: 'Silver Age cover bot stopped' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to stop cover bot' });
    }
  });

  // AI EXPANSION - uses OpenRouter to research comprehensive publishers/titles
  app.post('/api/silver-age/ai-expansion', async (req, res) => {
    try {
      console.log('🤖 Starting Silver Age AI EXPANSION...');
      
      import('../services/silverAgeAIExpansion.js').then(module => {
        module.runSilverAgeAIExpansion()
          .then(result => console.log('✅ Silver Age AI expansion complete:', result))
          .catch(err => console.error('❌ Silver Age AI expansion error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Silver Age AI expansion started - researching comprehensive superhero origins'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start AI expansion' });
    }
  });

  // AI-POWERED COVER RESEARCH BOT - uses OpenRouter to find covers
  app.post('/api/silver-age/ai-cover-research', async (req, res) => {
    try {
      const { batchSize, useAI } = req.body || {};
      console.log('🤖 Starting Silver Age AI COVER RESEARCH BOT...');
      
      import('../services/aiCoverResearchBot.js').then(module => {
        module.runSilverAgeCoverBot({ 
          batchSize: batchSize || 25, 
          useAI: useAI !== false,
          maxCovers: 350000
        }).catch(err => console.error('❌ Silver Age AI cover research error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Silver Age AI cover research started - using OpenRouter to find covers'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start AI cover research' });
    }
  });

  console.log('✅ Silver Age routes registered');
}
