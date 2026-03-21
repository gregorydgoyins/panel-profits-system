/**
 * GOLDEN AGE ROUTES
 * 
 * Status endpoint: GET /api/golden-age/status
 * Returns: total publishers, total verified books, % complete
 */

import type { Express } from 'express';
import { goldenAgeBots, getGoldenAgeStatus } from '../services/goldenAgeBots/index.js';

export function registerGoldenAgeRoutes(app: Express) {
  
  // SIMPLE BULK INGEST - ONE AI call per country
  app.post('/api/golden-age/bulk-ingest', async (req, res) => {
    const { country } = req.body || {};
    console.log(`🚀 SIMPLE BULK INGEST: Golden Age ${country || 'all countries'}...`);
    
    import('../services/simpleBulkIngest.js').then(async module => {
      if (country) {
        const result = await module.ingestCountry('golden', country);
        console.log(`✅ ${country}: ${result.series} series, ${result.comics} comics`);
      } else {
        const result = await module.ingestEra('golden');
        console.log(`✅ Golden Age complete: ${result.totalSeries} series, ${result.totalComics} comics`);
      }
    });

    res.json({ 
      success: true, 
      message: country ? `Bulk ingest started for ${country}` : 'Bulk ingest started for ALL countries'
    });
  });

  // SIMPLE PUBLISHER INGEST
  app.post('/api/golden-age/bulk-publisher', async (req, res) => {
    const { publisher, country } = req.body || {};
    if (!publisher) {
      return res.status(400).json({ success: false, error: 'Publisher required' });
    }
    
    console.log(`🚀 PUBLISHER INGEST: ${publisher} (Golden Age)...`);
    
    import('../services/simpleBulkIngest.js').then(async module => {
      const result = await module.ingestPublisher('golden', publisher, country || 'USA');
      console.log(`✅ ${publisher}: ${result.series} series, ${result.comics} comics`);
    });

    res.json({ success: true, message: `Bulk ingest started for ${publisher}` });
  });

  // Main status endpoint - what user asked for
  app.get('/api/golden-age/status', async (req, res) => {
    try {
      const status = await getGoldenAgeStatus();
      res.json({
        success: true,
        totalPublishers: status.totalPublishers,
        totalVerifiedBooks: status.totalVerifiedBooks,
        percentComplete: status.percentComplete,
        breakdown: status.breakdown,
        readyForDisplay: status.readyForDisplay
      });
    } catch (error) {
      console.error('Error getting Golden Age status:', error);
      res.status(500).json({ success: false, error: 'Failed to get status' });
    }
  });

  // Run ingestion bot (manual trigger)
  app.post('/api/golden-age/ingest', async (req, res) => {
    try {
      const { publishers, limit } = req.body || {};
      
      // Run async - don't wait for completion
      goldenAgeBots.ingestion.run({
        publishers: publishers || undefined,
        limit: limit || 1000
      }).catch(err => console.error('Ingestion error:', err));

      res.json({ success: true, message: 'Ingestion started' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start ingestion' });
    }
  });

  // Run verification bot (manual trigger)
  app.post('/api/golden-age/verify', async (req, res) => {
    try {
      const { limit } = req.body || {};
      
      goldenAgeBots.verification.run({ limit: limit || 100 })
        .catch(err => console.error('Verification error:', err));

      res.json({ success: true, message: 'Verification started' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start verification' });
    }
  });

  // Batch verification for manifest-sourced comics (fast path)
  app.post('/api/golden-age/verify-batch', async (req, res) => {
    try {
      const { limit } = req.body || {};
      
      goldenAgeBots.verification.runBatch({ limit: limit || 50000 })
        .catch(err => console.error('Batch verification error:', err));

      res.json({ success: true, message: 'Batch verification started' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start batch verification' });
    }
  });

  // Run metadata bot (manual trigger)
  app.post('/api/golden-age/enrich', async (req, res) => {
    try {
      const { limit } = req.body || {};
      
      goldenAgeBots.metadata.run({ limit: limit || 100 })
        .catch(err => console.error('Metadata error:', err));

      res.json({ success: true, message: 'Metadata enrichment started' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start enrichment' });
    }
  });

  // Batch enrichment for verified comics (fast path)
  app.post('/api/golden-age/enrich-batch', async (req, res) => {
    try {
      const { limit } = req.body || {};
      
      goldenAgeBots.metadata.runBatch({ limit: limit || 50000 })
        .catch(err => console.error('Batch enrichment error:', err));

      res.json({ success: true, message: 'Batch enrichment started' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start batch enrichment' });
    }
  });

  // Run QA bot (manual trigger)
  app.post('/api/golden-age/certify', async (req, res) => {
    try {
      const { limit } = req.body || {};
      
      goldenAgeBots.qa.run({ limit: limit || 100 })
        .catch(err => console.error('QA error:', err));

      res.json({ success: true, message: 'QA certification started' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start certification' });
    }
  });

  // Batch certification for enriched comics (fast path)
  app.post('/api/golden-age/certify-batch', async (req, res) => {
    try {
      const { limit } = req.body || {};
      
      goldenAgeBots.qa.runBatch({ limit: limit || 50000 })
        .catch(err => console.error('Batch certification error:', err));

      res.json({ success: true, message: 'Batch certification started' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start batch certification' });
    }
  });

  // ============================================================================
  // COVER AGENT ROUTES - Multithreaded Self-Healing Cover Fetcher
  // ============================================================================

  // Start cover agent
  app.post('/api/golden-age/covers/start', async (req, res) => {
    try {
      const { batchSize, maxComics } = req.body || {};
      
      goldenAgeBots.covers.run({ 
        batchSize: batchSize || 500, 
        maxComics: maxComics || 250000 
      }).catch(err => console.error('Cover agent error:', err));

      res.json({ success: true, message: 'Cover agent started' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start cover agent' });
    }
  });

  // Get cover agent stats
  app.get('/api/golden-age/covers/stats', async (req, res) => {
    try {
      const stats = goldenAgeBots.covers.getStats();
      res.json({ success: true, ...stats });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to get cover stats' });
    }
  });

  // Stop cover agent
  app.post('/api/golden-age/covers/stop', async (req, res) => {
    try {
      goldenAgeBots.covers.stop();
      res.json({ success: true, message: 'Cover agent stop requested' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to stop cover agent' });
    }
  });

  // Reset circuit breakers
  app.post('/api/golden-age/covers/reset-circuits', async (req, res) => {
    try {
      goldenAgeBots.covers.resetCircuits();
      res.json({ success: true, message: 'Circuit breakers reset' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to reset circuits' });
    }
  });

  // Get cover counts
  app.get('/api/golden-age/covers/count', async (req, res) => {
    try {
      const sql = dbPool;
      
      const result = await sql`
        SELECT 
          COUNT(*) as total,
          COUNT(cover_url) FILTER (WHERE cover_url IS NOT NULL AND cover_url != '') as with_covers,
          COUNT(*) - COUNT(cover_url) FILTER (WHERE cover_url IS NOT NULL AND cover_url != '') as missing_covers
        FROM golden_age_comics 
        WHERE status = 'certified'
      `;
      
      const bySource = await sql`
        SELECT cover_source, COUNT(*) as count
        FROM golden_age_comics 
        WHERE cover_url IS NOT NULL AND cover_url != ''
        GROUP BY cover_source
        ORDER BY count DESC
      `;
      
      res.json({ 
        success: true, 
        total: parseInt(result[0].total) || 0,
        withCovers: parseInt(result[0].with_covers) || 0,
        missingCovers: parseInt(result[0].missing_covers) || 0,
        bySource: bySource
      });
    } catch (error) {
      console.error('Error getting cover counts:', error);
      res.status(500).json({ success: false, error: 'Failed to get cover counts' });
    }
  });

  // Run full pipeline (all bots in sequence)
  app.post('/api/golden-age/run-pipeline', async (req, res) => {
    try {
      const { publishers, startYear, endYear } = req.body || {};
      
      goldenAgeBots.runFullPipeline({
        publishers,
        startYear: startYear || 1938,
        endYear: endYear || 1956
      }).catch(err => console.error('Pipeline error:', err));

      res.json({ success: true, message: 'Full pipeline started' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start pipeline' });
    }
  });

  // Get display comics (certified, ready to show)
  app.get('/api/golden-age/display', async (req, res) => {
    try {
      const sql = dbPool;
      
      const limit = parseInt(req.query.limit as string) || 50;
      
      const comics = await sql`
        SELECT * FROM display_comics
        ORDER BY created_at DESC
        LIMIT ${limit}
      `;

      res.json({ success: true, count: comics.length, data: comics });
    } catch (error) {
      console.error('Error getting display comics:', error);
      res.status(500).json({ success: false, error: 'Failed to get display comics' });
    }
  });

  // ============================================================================
  // MANIFEST BUILDER ROUTES - AI-Powered Discovery
  // ============================================================================

  // Get manifest status (publishers, series, comics counts)
  app.get('/api/manifest/status', async (req, res) => {
    try {
      const { getManifestStatus } = await import('../services/manifestBuilder/index.js');
      const status = await getManifestStatus();
      res.json({ success: true, ...status });
    } catch (error) {
      console.error('Error getting manifest status:', error);
      res.status(500).json({ success: false, error: 'Failed to get manifest status' });
    }
  });

  // Run AI-powered manifest discovery
  app.post('/api/manifest/discover', async (req, res) => {
    try {
      const { runManifestDiscovery } = await import('../services/manifestBuilder/index.js');
      const { source, publisherLimit, seriesLimit } = req.body || {};
      
      runManifestDiscovery({ source, publisherLimit, seriesLimit })
        .catch(err => console.error('Manifest discovery error:', err));

      res.json({ success: true, message: 'Manifest discovery started' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start discovery' });
    }
  });

  // Sync manifest data to golden_age_comics
  app.post('/api/manifest/sync', async (req, res) => {
    try {
      const { syncManifestToComics } = await import('../services/manifestBuilder/index.js');
      const { limit } = req.body || {};
      
      const synced = await syncManifestToComics({ limit: limit || 1000 });
      res.json({ success: true, message: `Synced ${synced} comics from manifest` });
    } catch (error) {
      console.error('Error syncing manifest:', error);
      res.status(500).json({ success: false, error: 'Failed to sync manifest' });
    }
  });

  // Discover publishers using AI
  app.post('/api/manifest/discover-publishers', async (req, res) => {
    try {
      const { discoverPublishers } = await import('../services/manifestBuilder/publisherDiscovery.js');
      const { limit } = req.body || {};
      
      discoverPublishers({ limit: limit || 50 })
        .catch(err => console.error('Publisher discovery error:', err));

      res.json({ success: true, message: 'Publisher discovery started' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start publisher discovery' });
    }
  });

  // Get all Golden Age publishers from manifest
  app.get('/api/manifest/publishers', async (req, res) => {
    try {
      const sql = dbPool;
      
      const limit = parseInt(req.query.limit as string) || 100;
      
      const publishers = await sql`
        SELECT name, era, series_count, issue_count, status
        FROM manifest_publishers 
        WHERE era = 'Golden Age'
        ORDER BY issue_count DESC
        LIMIT ${limit}
      `;

      res.json({ success: true, count: publishers.length, data: publishers });
    } catch (error) {
      console.error('Error getting manifest publishers:', error);
      res.status(500).json({ success: false, error: 'Failed to get publishers' });
    }
  });

  // Get all Golden Age series from manifest
  app.get('/api/manifest/series', async (req, res) => {
    try {
      const sql = dbPool;
      
      const limit = parseInt(req.query.limit as string) || 100;
      const publisher = req.query.publisher as string;
      
      let series;
      if (publisher) {
        series = await sql`
          SELECT publisher, title, total_issues, years, genre, status
          FROM manifest_series 
          WHERE era = 'Golden Age' AND publisher = ${publisher}
          ORDER BY total_issues DESC
          LIMIT ${limit}
        `;
      } else {
        series = await sql`
          SELECT publisher, title, total_issues, years, genre, status
          FROM manifest_series 
          WHERE era = 'Golden Age'
          ORDER BY total_issues DESC
          LIMIT ${limit}
        `;
      }

      res.json({ success: true, count: series.length, data: series });
    } catch (error) {
      console.error('Error getting manifest series:', error);
      res.status(500).json({ success: false, error: 'Failed to get series' });
    }
  });

  // FULL ENRICHMENT - adds creator data to ALL Golden Age comics
  app.post('/api/golden-age/full-enrichment', async (req, res) => {
    try {
      console.log('📝 Starting Golden Age FULL ENRICHMENT...');
      
      import('../services/goldenAgeFullEnrichment.js').then(module => {
        module.runGoldenAgeEnrichment()
          .then(result => console.log('✅ Golden Age enrichment complete:', result))
          .catch(err => console.error('❌ Golden Age enrichment error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Golden Age full enrichment started - adding creator data to all comics'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start enrichment' });
    }
  });

  // VERIFIED COVER BOT - NO FAKE DATA, only real verified covers
  app.post('/api/golden-age/cover-bot/start', async (req, res) => {
    try {
      const { batchSize, maxCovers } = req.body || {};
      console.log('🖼️ Starting Golden Age VERIFIED COVER BOT (no fake data)...');
      
      import('../services/verifiedCoverBot.js').then(module => {
        module.runVerifiedGoldenAgeCoverBot({ 
          batchSize: batchSize || 50, 
          maxCovers: maxCovers || 250000
        }).catch(err => console.error('❌ Golden Age cover bot error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Golden Age VERIFIED cover bot started - only saving real, working covers'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start cover bot' });
    }
  });

  app.post('/api/golden-age/cover-bot/stop', async (req, res) => {
    try {
      import('../services/verifiedCoverBot.js').then(module => {
        module.stopGoldenAgeCoverBot();
      });
      res.json({ success: true, message: 'Golden Age cover bot stopped' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to stop cover bot' });
    }
  });

  // VERIFIED COVER BOT STATUS
  app.get('/api/cover-bot/status', async (req, res) => {
    try {
      const module = await import('../services/verifiedCoverBot.js');
      const status = await module.getVerifiedCoverStatus();
      res.json({ success: true, ...status });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to get cover bot status' });
    }
  });

  // AI-POWERED COVER RESEARCH BOT - uses OpenRouter to find covers
  app.post('/api/golden-age/ai-cover-research', async (req, res) => {
    try {
      const { batchSize, useAI } = req.body || {};
      console.log('🤖 Starting Golden Age AI COVER RESEARCH BOT...');
      
      import('../services/aiCoverResearchBot.js').then(module => {
        module.runGoldenAgeCoverBot({ 
          batchSize: batchSize || 25, 
          useAI: useAI !== false,
          maxCovers: 250000
        }).catch(err => console.error('❌ Golden Age AI cover research error:', err));
      });

      res.json({ 
        success: true, 
        message: 'Golden Age AI cover research started - using OpenRouter to find covers'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to start AI cover research' });
    }
  });

  console.log('✅ Golden Age routes registered');
  console.log('✅ Manifest Builder routes registered');
}
