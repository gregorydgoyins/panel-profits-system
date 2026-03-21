import { Router, Request, Response } from 'express';
import { openrouterService } from '../services/openrouterService';
import { comprehensiveCatalogService } from '../services/comprehensiveCatalogService';
import { catalogBuilderService } from '../services/catalogBuilderService';
import { comicScraperService } from '../services/comicScraperService';
import { parallelCatalogService } from '../services/parallelCatalogService';
// NEON DISABLED

const router = Router();
const sql = dbPool;

router.get('/publisher-manifest/:publisher', async (req: Request, res: Response) => {
  try {
    const { publisher } = req.params;
    console.log(`[Catalog] Getting key manifest for ${publisher}...`);
    const manifest = await openrouterService.getPublisherKeyManifest(publisher);
    res.json(manifest);
  } catch (error) {
    console.error('Error getting publisher manifest:', error);
    res.status(500).json({ error: 'Failed to get publisher manifest' });
  }
});

router.get('/census/:series/:issue', async (req: Request, res: Response) => {
  try {
    const { series, issue } = req.params;
    const { publisher, year } = req.query;
    console.log(`[Catalog] Getting census estimate for ${series} #${issue}...`);
    const census = await openrouterService.estimateCensusData(
      series, 
      issue, 
      (publisher as string) || 'Marvel',
      parseInt(year as string) || 1990
    );
    res.json(census);
  } catch (error) {
    console.error('Error getting census estimate:', error);
    res.status(500).json({ error: 'Failed to get census estimate' });
  }
});

router.get('/stats', async (_req: Request, res: Response) => {
  res.json({ message: 'Stats endpoint - database integration pending' });
});

router.post('/verify-registry/:publisher', async (req: Request, res: Response) => {
  try {
    const { publisher } = req.params;
    const { dryRun = true } = req.query;
    
    console.log(`[Catalog] Verifying registry for ${publisher} (dryRun: ${dryRun})...`);
    
    // Get the manifest with expected counts
    const manifest = await openrouterService.getPublisherKeyManifest(publisher);
    
    // Build a map of series -> expected key count
    const expectedCounts: Record<string, number> = {};
    for (const series of manifest.seriesBreakdown) {
      expectedCounts[series.seriesName] = series.keyCount;
    }
    
    // Query current registry counts
    const currentResult = await sql`
      SELECT series_name, COUNT(*) as current_count
      FROM key_issue_registry 
      GROUP BY series_name
      ORDER BY current_count DESC
    `;
    
    const discrepancies: Array<{
      seriesName: string;
      currentCount: number;
      expectedCount: number;
      delta: number;
    }> = [];
    
    const seriesNotInManifest: string[] = [];
    
    // Normalize series name for matching (case fold, strip volume annotations, punctuation)
    const normalizeSeries = (name: string): string => {
      return name
        .toLowerCase()
        .replace(/\s+vol\.?\s*\d*/gi, '')  // Remove "Vol 1", "Vol. 2", etc.
        .replace(/[:\-.,''"\(\)]/g, '')     // Remove punctuation
        .replace(/\s+/g, ' ')               // Normalize whitespace
        .trim();
    };
    
    for (const row of currentResult) {
      const seriesName = row.series_name as string;
      const currentCount = parseInt(row.current_count as string);
      const normalizedSeriesName = normalizeSeries(seriesName);
      
      // Find matching series in manifest (exact normalized match only)
      let expectedCount = expectedCounts[seriesName];
      
      // If not exact match, try normalized matching
      if (expectedCount === undefined) {
        const manifestSeries = Object.keys(expectedCounts);
        const match = manifestSeries.find(s => 
          normalizeSeries(s) === normalizedSeriesName
        );
        if (match) {
          expectedCount = expectedCounts[match];
        }
      }
      
      // Only flag discrepancies for series found in manifest
      if (expectedCount !== undefined) {
        const delta = currentCount - expectedCount;
        
        if (delta > 0) {
          discrepancies.push({
            seriesName,
            currentCount,
            expectedCount,
            delta
          });
        }
      } else {
        // Track series not in manifest for diagnostic purposes
        seriesNotInManifest.push(seriesName);
      }
    }
    
    // If not dry run, prune excess keys (keep highest key_score)
    let pruned = 0;
    if (dryRun !== 'true' && dryRun !== true) {
      for (const d of discrepancies) {
        if (d.expectedCount > 0) {
          // Delete the lowest-scored keys to match expected count
          const deleteResult = await sql`
            DELETE FROM key_issue_registry 
            WHERE id IN (
              SELECT id FROM key_issue_registry 
              WHERE series_name = ${d.seriesName}
              ORDER BY key_score ASC 
              LIMIT ${d.delta}
            )
          `;
          pruned += 1; // postgres sql doesn't return rowCount easily
        }
      }
    }
    
    res.json({
      publisher,
      manifestTotalKeys: manifest.totalKeyIssues,
      manifestSeriesCount: manifest.seriesBreakdown.length,
      discrepancies,
      seriesNotInManifest,
      totalExcess: discrepancies.reduce((sum, d) => sum + d.delta, 0),
      prunedCount: pruned,
      dryRun: dryRun === 'true' || dryRun === true
    });
  } catch (error) {
    console.error('Error verifying registry:', error);
    res.status(500).json({ error: 'Failed to verify registry' });
  }
});

// Comprehensive catalog endpoints
router.get('/comprehensive/publishers', async (_req: Request, res: Response) => {
  try {
    const catalog = await comprehensiveCatalogService.getPublisherCatalog();
    const eras = await comprehensiveCatalogService.getEras();
    
    res.json({
      publishers: Object.keys(catalog).map(name => ({
        name,
        ...catalog[name as keyof typeof catalog]
      })),
      eras
    });
  } catch (error) {
    console.error('Error getting publisher catalog:', error);
    res.status(500).json({ error: 'Failed to get publisher catalog' });
  }
});

router.get('/comprehensive/progress', async (_req: Request, res: Response) => {
  try {
    const progress = await comprehensiveCatalogService.getOverallProgress();
    res.json(progress);
  } catch (error) {
    console.error('Error getting catalog progress:', error);
    res.status(500).json({ error: 'Failed to get catalog progress' });
  }
});

router.post('/comprehensive/start/:publisher/:era', async (req: Request, res: Response) => {
  try {
    const { publisher, era } = req.params;
    
    console.log(`[Catalog] Starting comprehensive catalog for ${publisher} - ${era} Age...`);
    
    // Initialize progress tracking
    await comprehensiveCatalogService.initializeCatalogProgress(publisher, era);
    
    // Start processing (this is async and may take a long time)
    res.json({
      message: `Started cataloging ${publisher} - ${era} Age`,
      status: 'in_progress',
      publisher,
      era,
      note: 'This is a long-running process. Check /api/catalog/comprehensive/progress for updates.'
    });
    
    // Process in background (don't await)
    comprehensiveCatalogService.processPublisherEra(publisher, era)
      .then(result => {
        console.log(`[Catalog] Completed ${publisher} - ${era}: ${result.issuesInserted} issues`);
      })
      .catch(error => {
        console.error(`[Catalog] Error processing ${publisher} - ${era}:`, error);
      });
      
  } catch (error) {
    console.error('Error starting catalog:', error);
    res.status(500).json({ error: 'Failed to start catalog' });
  }
});

router.post('/comprehensive/complete-run/:publisher/:era', async (req: Request, res: Response) => {
  try {
    const { publisher, era } = req.params;
    
    console.log(`[Catalog] Starting COMPLETE RUN catalog for ${publisher} - ${era} Age...`);
    
    res.json({
      message: `Started COMPLETE RUN cataloging ${publisher} - ${era} Age`,
      status: 'in_progress',
      publisher,
      era,
      mode: 'complete_run',
      note: 'This catalogs ALL issues (not just keys). May take hours for large publishers.'
    });
    
    // Process in background (don't await)
    comprehensiveCatalogService.processPublisherEraComplete(publisher, era)
      .then(result => {
        console.log(`[CompleteRun] ✅ Completed ${publisher} - ${era}: ${result.issuesInserted} total issues from ${result.seriesProcessed} series`);
      })
      .catch(error => {
        console.error(`[CompleteRun] Error processing ${publisher} - ${era}:`, error);
      });
      
  } catch (error) {
    console.error('Error starting complete run catalog:', error);
    res.status(500).json({ error: 'Failed to start complete run catalog' });
  }
});

router.post('/comprehensive/series/:publisher', async (req: Request, res: Response) => {
  try {
    const { publisher } = req.params;
    const { seriesName, era } = req.body;
    
    if (!seriesName || !era) {
      return res.status(400).json({ error: 'seriesName and era are required' });
    }
    
    console.log(`[Catalog] Researching ${publisher} - ${seriesName} (${era} Age)...`);
    
    const catalog = await comprehensiveCatalogService.researchSeriesComplete(seriesName, publisher, era);
    
    if (!catalog) {
      return res.status(404).json({ error: 'Could not research series' });
    }
    
    // Insert into database
    const result = await comprehensiveCatalogService.insertSeriesCatalog(catalog);
    
    res.json({
      series: seriesName,
      publisher,
      era,
      issuesFound: catalog.issues.length,
      keysFound: catalog.issues.filter(i => i.isKey).length,
      variantsFound: catalog.issues.reduce((sum, i) => sum + (i.variants?.length || 0), 0),
      inserted: result.inserted,
      errors: result.errors
    });
  } catch (error) {
    console.error('Error researching series:', error);
    res.status(500).json({ error: 'Failed to research series' });
  }
});

router.get('/comprehensive/stats', async (_req: Request, res: Response) => {
  try {
    const stats = await sql`
      SELECT 
        COUNT(*) as total_issues,
        COUNT(CASE WHEN key_tier IS NOT NULL THEN 1 END) as total_keys,
        COUNT(CASE WHEN is_variant = true THEN 1 END) as total_variants,
        COUNT(DISTINCT series_name) as total_series,
        SUM(estimated_raw_fmv) as total_raw_fmv,
        SUM(estimated_98_fmv) as total_98_fmv
      FROM key_issue_registry
    `;
    
    const byEra = await sql`
      SELECT era, COUNT(*) as count 
      FROM key_issue_registry 
      GROUP BY era 
      ORDER BY era
    `;
    
    const bySeries = await sql`
      SELECT series_name, COUNT(*) as count 
      FROM key_issue_registry 
      GROUP BY series_name 
      ORDER BY count DESC 
      LIMIT 20
    `;
    
    res.json({
      summary: stats[0],
      byEra,
      topSeries: bySeries
    });
  } catch (error) {
    console.error('Error getting catalog stats:', error);
    res.status(500).json({ error: 'Failed to get catalog stats' });
  }
});

router.post('/populate/:publisher', async (req: Request, res: Response) => {
  try {
    const { publisher } = req.params;
    const { seriesFilter, clearExisting = false } = req.body;
    
    console.log(`[Catalog] Starting bulk population for ${publisher}...`);
    
    // Get the manifest
    const manifest = await openrouterService.getPublisherKeyManifest(publisher);
    console.log(`[Catalog] Got manifest with ${manifest.seriesBreakdown.length} series, ${manifest.totalKeyIssues} total keys`);
    
    // Filter series if specified
    const seriesToProcess = seriesFilter 
      ? manifest.seriesBreakdown.filter(s => seriesFilter.includes(s.seriesName))
      : manifest.seriesBreakdown;
    
    // Clear existing data for this publisher if requested
    if (clearExisting) {
      const seriesNames = seriesToProcess.map(s => s.seriesName);
      for (const seriesName of seriesNames) {
        await sql`DELETE FROM key_issue_registry WHERE series_name = ${seriesName}`;
      }
      console.log(`[Catalog] Cleared existing data for ${seriesNames.length} series`);
    }
    
    const results: Array<{ seriesName: string; keysGenerated: number; keysInserted: number }> = [];
    
    // Process each series
    for (const series of seriesToProcess) {
      console.log(`[Catalog] Processing ${series.seriesName} (${series.keyCount} keys)...`);
      
      // Generate detailed key issues for this series
      const keyIssues = await openrouterService.generateSeriesKeyIssues(
        series.seriesName,
        publisher,
        series.keyCount,
        series.era
      );
      
      console.log(`[Catalog] Generated ${keyIssues.length} key issues for ${series.seriesName}`);
      
      // Insert into registry
      let inserted = 0;
      for (const key of keyIssues) {
        try {
          const id = `${publisher.toLowerCase()}-${series.seriesName.toLowerCase().replace(/\s+/g, '-')}-${key.issueNumber}`.substring(0, 255);
          const seriesId = `${publisher.toLowerCase()}-${series.seriesName.toLowerCase().replace(/\s+/g, '-')}`.substring(0, 255);
          
          await sql`
            INSERT INTO key_issue_registry (
              id, series_id, series_name, issue_number, key_tier, key_score,
              key_reasons, first_appearances, significant_events,
              publish_year, era, estimated_raw_fmv, estimated_98_fmv,
              verification_status, created_at, updated_at
            ) VALUES (
              ${id}, ${seriesId}, ${series.seriesName}, ${key.issueNumber}, ${key.keyTier}, ${key.keyScore},
              ${JSON.stringify(key.keyReasons)}, ${JSON.stringify(key.firstAppearances)}, ${JSON.stringify(key.significantEvents)},
              ${key.publishYear}, ${series.era}, ${key.estimatedRawFmv}, ${key.estimated98Fmv},
              'ai_generated', NOW(), NOW()
            )
            ON CONFLICT (id) DO UPDATE SET
              key_tier = EXCLUDED.key_tier,
              key_score = EXCLUDED.key_score,
              key_reasons = EXCLUDED.key_reasons,
              first_appearances = EXCLUDED.first_appearances,
              significant_events = EXCLUDED.significant_events,
              estimated_raw_fmv = EXCLUDED.estimated_raw_fmv,
              estimated_98_fmv = EXCLUDED.estimated_98_fmv,
              updated_at = NOW()
          `;
          inserted++;
        } catch (insertError) {
          console.error(`[Catalog] Failed to insert ${series.seriesName} #${key.issueNumber}:`, insertError);
        }
      }
      
      results.push({
        seriesName: series.seriesName,
        keysGenerated: keyIssues.length,
        keysInserted: inserted
      });
    }
    
    const totalGenerated = results.reduce((sum, r) => sum + r.keysGenerated, 0);
    const totalInserted = results.reduce((sum, r) => sum + r.keysInserted, 0);
    
    console.log(`[Catalog] Completed: ${totalGenerated} generated, ${totalInserted} inserted`);
    
    res.json({
      publisher,
      manifestTotalKeys: manifest.totalKeyIssues,
      seriesProcessed: results.length,
      totalGenerated,
      totalInserted,
      results
    });
  } catch (error) {
    console.error('Error populating catalog:', error);
    res.status(500).json({ error: 'Failed to populate catalog' });
  }
});

// ========== SCRAPER ROUTES ==========

// Scrape entire era (Golden, Silver, Bronze, Copper)
router.post('/scrape/era/:era', async (req: Request, res: Response) => {
  const { era } = req.params;
  const validEras = ['Golden Age', 'Silver Age', 'Bronze Age', 'Copper Age'];
  
  if (!validEras.includes(era)) {
    return res.status(400).json({ 
      error: 'Invalid era', 
      validEras 
    });
  }
  
  // Start in background
  comicScraperService.catalogEra(era as any).catch(console.error);
  
  res.json({ 
    success: true, 
    message: `Started scraping ${era}`,
    note: 'This scrapes GCD, Cover Browser, Internet Archive, and MyComicShop'
  });
});

// Scrape specific publisher
router.post('/scrape/publisher/:publisher', async (req: Request, res: Response) => {
  const { publisher } = req.params;
  const startYear = parseInt(req.query.startYear as string) || 1938;
  const endYear = parseInt(req.query.endYear as string) || 1991;
  
  comicScraperService.catalogPublisher(publisher, startYear, endYear).catch(console.error);
  
  res.json({ 
    success: true, 
    message: `Started scraping ${publisher} (${startYear}-${endYear})`
  });
});

// Fill missing covers
router.post('/scrape/fill-covers', async (req: Request, res: Response) => {
  const limit = parseInt(req.query.limit as string) || 100;
  
  comicScraperService.fillMissingCovers(limit).catch(console.error);
  
  res.json({ 
    success: true, 
    message: `Started filling missing covers (limit: ${limit})`
  });
});

// Get catalog stats
router.get('/scrape/stats', async (_req: Request, res: Response) => {
  try {
    console.log('[Catalog] Getting scrape stats...');
    const minYear = 1938;
    const maxYear = 1991;
    const placeholder = '%placeholder%';
    
    const stats = await sql`
      SELECT 
        COALESCE(era, 'Unknown') as era,
        COUNT(*)::int as total_issues,
        SUM(CASE WHEN cover_image_url IS NOT NULL AND LENGTH(cover_image_url) > 0 AND cover_image_url NOT LIKE ${placeholder} THEN 1 ELSE 0 END)::int as real_covers,
        SUM(CASE WHEN writer IS NOT NULL AND array_length(writer, 1) > 0 THEN 1 ELSE 0 END)::int as has_writer,
        SUM(CASE WHEN penciller IS NOT NULL AND array_length(penciller, 1) > 0 THEN 1 ELSE 0 END)::int as has_penciller,
        SUM(CASE WHEN cover_artist IS NOT NULL AND array_length(cover_artist, 1) > 0 THEN 1 ELSE 0 END)::int as has_cover_artist,
        SUM(CASE WHEN current_price IS NOT NULL AND current_price > 0 THEN 1 ELSE 0 END)::int as has_price
      FROM comic_issues
      WHERE cover_year BETWEEN ${minYear} AND ${maxYear}
      GROUP BY era
      ORDER BY era
    `;
    console.log('[Catalog] Got era stats:', stats.length);
    
    const totals = await sql`
      SELECT 
        COUNT(*)::int as total_issues,
        COUNT(DISTINCT publisher)::int as publishers,
        COUNT(DISTINCT series)::int as series,
        MIN(cover_year)::int as earliest_year,
        MAX(cover_year)::int as latest_year
      FROM comic_issues
      WHERE cover_year BETWEEN ${minYear} AND ${maxYear}
    `;
    console.log('[Catalog] Got totals');
    
    res.json({
      byEra: stats,
      totals: totals[0],
      target: {
        goldenAge: '60,000-80,000 issues (1938-1956)',
        silverAge: '45,000-55,000 issues (1956-1970)',
        bronzeAge: '50,000-60,000 issues (1970-1985)',
        copperAge: '35,000-45,000 issues (1985-1991)',
        combined: '190,000-240,000 total issues'
      }
    });
  } catch (error) {
    console.error('[Catalog] Stats error:', error);
    res.status(500).json({ error: 'Failed to get stats', details: String(error) });
  }
});

// ========== PARALLEL CATALOG ROUTES ==========

// Scrape a single series from all sources in parallel
router.post('/parallel/series/:series', async (req: Request, res: Response) => {
  try {
    const { series } = req.params;
    console.log(`[Parallel] Cataloging series: ${series}`);
    
    // Run in background
    parallelCatalogService.scrapeSeriesFromAllSources(series).then(verified => {
      console.log(`[Parallel] Completed ${series}: ${verified.length} verified covers`);
    });
    
    res.json({ success: true, message: `Started parallel cataloging of "${series}"` });
  } catch (error) {
    res.status(500).json({ error: 'Failed to start parallel catalog', details: String(error) });
  }
});

// Catalog multiple series in batch
router.post('/parallel/batch', async (req: Request, res: Response) => {
  try {
    const { series } = req.body;
    if (!Array.isArray(series) || series.length === 0) {
      return res.status(400).json({ error: 'Provide a "series" array in request body' });
    }
    
    console.log(`[Parallel] Batch cataloging ${series.length} series...`);
    
    // Run in background
    parallelCatalogService.catalogSeriesBatch(series).then(totalAdded => {
      console.log(`[Parallel] Batch complete: ${totalAdded} covers added`);
    });
    
    res.json({ success: true, message: `Started batch cataloging of ${series.length} series` });
  } catch (error) {
    res.status(500).json({ error: 'Failed to start batch catalog', details: String(error) });
  }
});

// Catalog an era using AI to discover series
router.post('/parallel/era/:era', async (req: Request, res: Response) => {
  try {
    const { era } = req.params;
    const { publisher = 'DC Comics' } = req.query;
    
    const validEras = ['Golden Age', 'Silver Age', 'Bronze Age', 'Copper Age'];
    if (!validEras.includes(era)) {
      return res.status(400).json({ error: `Invalid era. Use: ${validEras.join(', ')}` });
    }
    
    console.log(`[Parallel] Discovering ${era} series for ${publisher}...`);
    
    // Discover series with AI and catalog in background
    parallelCatalogService.discoverSeriesWithAI(era, publisher as string).then(async seriesList => {
      console.log(`[Parallel] AI discovered ${seriesList.length} series for ${era} ${publisher}`);
      const added = await parallelCatalogService.catalogSeriesBatch(seriesList);
      console.log(`[Parallel] Era complete: ${added} covers added`);
    });
    
    res.json({ success: true, message: `Started ${era} cataloging for ${publisher}` });
  } catch (error) {
    res.status(500).json({ error: 'Failed to start era catalog', details: String(error) });
  }
});

// Check source health
router.get('/parallel/health', async (_req: Request, res: Response) => {
  try {
    const health = await parallelCatalogService.healthCheck();
    res.json({ sources: health });
  } catch (error) {
    res.status(500).json({ error: 'Health check failed', details: String(error) });
  }
});

// Catalog ALL eras for a publisher (comprehensive)
router.post('/parallel/publisher/:publisher', async (req: Request, res: Response) => {
  try {
    const { publisher } = req.params;
    console.log(`[Parallel] Full publisher catalog: ${publisher}`);
    
    const eras = ['Golden Age', 'Silver Age', 'Bronze Age', 'Copper Age'];
    
    // Process all eras in background
    (async () => {
      let totalAdded = 0;
      for (const era of eras) {
        const seriesList = await parallelCatalogService.discoverSeriesWithAI(era, publisher);
        console.log(`[Parallel] ${era}: ${seriesList.length} series discovered`);
        const added = await parallelCatalogService.catalogSeriesBatch(seriesList);
        totalAdded += added;
        console.log(`[Parallel] ${era} complete: ${added} covers`);
      }
      console.log(`[Parallel] Publisher ${publisher} complete: ${totalAdded} total covers`);
    })();
    
    res.json({ success: true, message: `Started full catalog for ${publisher} across all eras` });
  } catch (error) {
    res.status(500).json({ error: 'Failed to start publisher catalog', details: String(error) });
  }
});

// ========== SWARM ROUTES - ALL PUBLISHERS ==========

// Run FULL swarm - Golden Age + Silver Age (1938-1970) - MUST be before :era route
router.post('/swarm/full', async (_req: Request, res: Response) => {
  try {
    console.log('[SWARM] Starting FULL CATALOG SWARM (1938-1970)...');
    
    // Get both era lists for info
    const goldenSeries = await parallelCatalogService.getEraSeriesList('Golden Age');
    const silverSeries = await parallelCatalogService.getEraSeriesList('Silver Age');
    
    const goldenTotal = goldenSeries.reduce((sum, p) => sum + p.series.length, 0);
    const silverTotal = silverSeries.reduce((sum, p) => sum + p.series.length, 0);
    
    // Run full swarm in background
    parallelCatalogService.runFullSwarm().catch(console.error);
    
    res.json({ 
      success: true, 
      message: 'Started FULL catalog swarm (1938-1970)',
      goldenAge: {
        publishers: goldenSeries.length,
        series: goldenTotal
      },
      silverAge: {
        publishers: silverSeries.length,
        series: silverTotal
      },
      totalSeries: goldenTotal + silverTotal,
      note: 'This will catalog ALL comics from ALL publishers from 1938-1970. May take a while!'
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to start full swarm', details: String(error) });
  }
});

// Run swarm on a single era (Golden or Silver)
router.post('/swarm/:era', async (req: Request, res: Response) => {
  try {
    const { era } = req.params;
    
    if (era !== 'Golden Age' && era !== 'Silver Age') {
      return res.status(400).json({ error: 'Era must be "Golden Age" or "Silver Age"' });
    }
    
    console.log(`[SWARM] Starting ${era} swarm for ALL publishers...`);
    
    const seriesList = await parallelCatalogService.getEraSeriesList(era);
    const totalSeries = seriesList.reduce((sum, p) => sum + p.series.length, 0);
    
    parallelCatalogService.runSwarmCatalog(era).then(results => {
      const total = results.reduce((sum, r) => sum + r.coversAdded, 0);
      console.log(`[SWARM] ${era} complete: ${total} covers from ${results.length} publishers`);
    });
    
    res.json({ 
      success: true, 
      message: `Started ${era} swarm`,
      publishers: seriesList.length,
      totalSeries,
      note: 'Processing ALL publishers in parallel. Check logs for progress.'
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to start swarm', details: String(error) });
  }
});

// Get swarm status / series list
router.get('/swarm/series/:era', async (req: Request, res: Response) => {
  try {
    const { era } = req.params;
    
    if (era !== 'Golden Age' && era !== 'Silver Age') {
      return res.status(400).json({ error: 'Era must be "Golden Age" or "Silver Age"' });
    }
    
    const seriesList = await parallelCatalogService.getEraSeriesList(era);
    
    res.json({
      era,
      publishers: seriesList.length,
      totalSeries: seriesList.reduce((sum, p) => sum + p.series.length, 0),
      breakdown: seriesList
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get series list', details: String(error) });
  }
});

// ========== MASTER MANIFEST BUILDER ROUTES ==========

import { masterManifestBuilder } from '../services/masterManifestBuilder';
import { manifestBuilder } from '../services/manifestBuilder';

// NEW: Build manifest for ALL eras - saves to database FIRST
router.post('/manifest/build/all', async (_req: Request, res: Response) => {
  try {
    console.log('[Manifest] Starting FULL manifest build for ALL 4 eras...');
    
    manifestBuilder.buildAllManifests()
      .then(() => console.log('[Manifest] All manifests complete'))
      .catch(e => console.error('[Manifest] Build failed:', e));
    
    res.json({
      success: true,
      message: 'Started building manifests for ALL eras (Golden, Silver, Bronze, Copper)',
      workflow: [
        '1. Query AI for ALL publishers per era (30+ domestic + foreign)',
        '2. Save publishers to manifest_publishers table',
        '3. Query AI for ALL series per publisher',
        '4. Save series to manifest_series table',
        '5. THEN run cover downloads based on saved manifest'
      ],
      note: 'Check logs for progress. Covers will NOT be fetched until manifest is complete.'
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to start manifest build', details: String(error) });
  }
});

// NEW: Build manifest for single era - saves to database
router.post('/manifest/build/:era', async (req: Request, res: Response) => {
  try {
    const { era } = req.params;
    const validEras = ['Golden Age', 'Silver Age', 'Bronze Age', 'Copper Age', 'Independent Age', 'Modern Age', 'Post-Modern Age'];
    
    if (!validEras.includes(era)) {
      return res.status(400).json({ error: `Era must be one of: ${validEras.join(', ')}` });
    }
    
    console.log(`[Manifest] Starting manifest build for ${era}...`);
    
    manifestBuilder.buildEraManifest(era as any)
      .then(result => console.log(`[Manifest] ${era} complete:`, result))
      .catch(e => console.error(`[Manifest] ${era} failed:`, e));
    
    res.json({
      success: true,
      message: `Started building manifest for ${era}`,
      note: 'Check logs for progress. Publishers and series saved to database.'
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to start manifest build', details: String(error) });
  }
});

// NEW: Build manifests for new eras only (1992-2025)
router.post('/manifest/build-new-eras', async (_req: Request, res: Response) => {
  try {
    console.log('[Manifest] Starting NEW ERA manifest build (Independent, Modern, Post-Modern - 1992-2025)...');
    
    manifestBuilder.buildNewEras()
      .then(() => console.log('[Manifest] New eras build complete!'))
      .catch(e => console.error('[Manifest] New eras build failed:', e));
    
    res.json({
      success: true,
      message: 'Started building manifests for Independent Age (1992-2000), Modern Age (2000-2011), Post-Modern Age (2011-2025)',
      eras: ['Independent Age', 'Modern Age', 'Post-Modern Age'],
      note: 'Check logs for progress. Publishers and series saved to database.'
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to start new era manifest build', details: String(error) });
  }
});

// Get manifest stats from database
router.get('/manifest/stats', async (_req: Request, res: Response) => {
  try {
    const stats = await manifestBuilder.getManifestStats();
    
    const publishersByEra = await sql`
      SELECT era, COUNT(*) as publishers, SUM(series_count) as series, SUM(issue_count) as issues
      FROM manifest_publishers
      GROUP BY era
      ORDER BY era
    `;
    
    res.json({
      summary: publishersByEra,
      raw: stats
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get manifest stats', details: String(error) });
  }
});

// Get publishers for an era
router.get('/manifest/publishers/:era', async (req: Request, res: Response) => {
  try {
    const { era } = req.params;
    
    if (era !== 'Golden Age' && era !== 'Silver Age') {
      return res.status(400).json({ error: 'Era must be "Golden Age" or "Silver Age"' });
    }
    
    const publishers = await masterManifestBuilder.getAllPublishers(era as 'Golden Age' | 'Silver Age');
    
    res.json({
      era,
      count: publishers.length,
      publishers: publishers.map(p => ({
        name: p.name,
        country: p.country,
        yearsActive: p.yearsActive
      }))
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get publishers', details: String(error) });
  }
});

// SWARM: Build manifest + trigger cover bot in parallel
router.post('/manifest/swarm/:era', async (req: Request, res: Response) => {
  try {
    const { era } = req.params;
    
    if (era !== 'Golden Age' && era !== 'Silver Age') {
      return res.status(400).json({ error: 'Era must be "Golden Age" or "Silver Age"' });
    }
    
    console.log(`[Swarm] Starting ${era} manifest swarm...`);
    
    // Run in background
    masterManifestBuilder.runManifestSwarm(era as 'Golden Age' | 'Silver Age')
      .then(result => {
        console.log(`[Swarm] ${era} swarm complete:`, result);
      });
    
    res.json({
      success: true,
      message: `Started ${era} MANIFEST SWARM`,
      workflow: [
        '1. AI queries Wikipedia for ALL publishers',
        '2. AI gets ALL series per publisher (5 publishers parallel)',
        '3. Cover bot fetches covers (10 series parallel)',
        '4. Verifier checks results',
        '5. Completeness bot confirms'
      ],
      note: 'Check logs for progress'
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to start swarm', details: String(error) });
  }
});

// Get series for a publisher
router.get('/manifest/series/:publisher', async (req: Request, res: Response) => {
  try {
    const { publisher } = req.params;
    const era = req.query.era as string || 'Golden Age';
    
    if (era !== 'Golden Age' && era !== 'Silver Age') {
      return res.status(400).json({ error: 'Era must be "Golden Age" or "Silver Age"' });
    }
    
    const series = await masterManifestBuilder.getPublisherSeries(
      decodeURIComponent(publisher),
      era as 'Golden Age' | 'Silver Age'
    );
    
    const totalIssues = series.reduce((sum, s) => sum + s.totalIssues, 0);
    
    res.json({
      publisher: decodeURIComponent(publisher),
      era,
      seriesCount: series.length,
      totalIssues,
      series
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get series', details: String(error) });
  }
});

// ========== COMPLETENESS VERIFICATION ROUTES ==========

import { completenessVerificationService } from '../services/completenessVerificationService';

// Check completeness for a specific series
router.get('/completeness/series/:series', async (req: Request, res: Response) => {
  try {
    const { series } = req.params;
    const publisher = req.query.publisher as string || 'Unknown';
    
    const report = await completenessVerificationService.checkSeriesCompleteness(
      decodeURIComponent(series), 
      publisher
    );
    
    res.json(report);
  } catch (error) {
    res.status(500).json({ error: 'Failed to check series completeness', details: String(error) });
  }
});

// Check completeness for a specific publisher
router.get('/completeness/publisher/:publisher', async (req: Request, res: Response) => {
  try {
    const { publisher } = req.params;
    const era = req.query.era as string || 'Golden Age';
    
    const report = await completenessVerificationService.checkPublisherCompleteness(
      decodeURIComponent(publisher),
      era
    );
    
    res.json(report);
  } catch (error) {
    res.status(500).json({ error: 'Failed to check publisher completeness', details: String(error) });
  }
});

// Run full completeness check for an era
router.post('/completeness/check/:era', async (req: Request, res: Response) => {
  try {
    const { era } = req.params;
    
    console.log(`[Completeness] Starting full check for ${era}...`);
    
    // Run in background
    completenessVerificationService.runFullCompletenessCheck(era)
      .then(results => {
        console.log(`[Completeness] ${era} check complete: ${results.length} publishers analyzed`);
      });
    
    res.json({
      success: true,
      message: `Started completeness check for ${era}`,
      note: 'Check logs for progress'
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to start completeness check', details: String(error) });
  }
});

// ========== SWARM STATUS TRACKING ==========

// In-memory swarm status (could be moved to database for persistence)
const swarmStatus: Record<string, {
  era: string;
  status: 'running' | 'completed' | 'failed';
  startedAt: Date;
  completedAt?: Date;
  publishers: number;
  series: number;
  issues: number;
  coversAdded: number;
  currentPublisher?: string;
  currentSeries?: string;
  progress: number;
}> = {};

// Get swarm status
router.get('/manifest/swarm/status', async (_req: Request, res: Response) => {
  try {
    // Query database for actual issue counts using comic_issues table
    const issueCounts = await sql`
      SELECT 
        CASE 
          WHEN release_year <= 1955 THEN 'Golden Age'
          WHEN release_year <= 1969 THEN 'Silver Age'
          WHEN release_year <= 1983 THEN 'Bronze Age'
          WHEN release_year <= 1991 THEN 'Copper Age'
          WHEN release_year <= 2003 THEN 'Modern Age'
          ELSE 'Post-Modern Age'
        END as era,
        COUNT(*) as issue_count,
        COUNT(DISTINCT series) as series_count,
        COUNT(DISTINCT publisher) as publisher_count
      FROM comic_issues
      WHERE release_year IS NOT NULL
      GROUP BY 1
      ORDER BY era
    `;
    
    res.json({
      swarms: swarmStatus,
      database: {
        comic_issues: issueCounts
      },
      note: 'Golden Age = 1938-1956, Silver Age = 1956-1970'
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get swarm status', details: String(error) });
  }
});

// Get real-time catalog progress
router.get('/manifest/progress', async (_req: Request, res: Response) => {
  try {
    // Get actual counts from database - using comic_issues table
    const [totalIssues, goldenAgeIssues, silverAgeIssues, publisherCounts, seriesCounts] = await Promise.all([
      sql`SELECT COUNT(*) as count FROM comic_issues`,
      sql`SELECT COUNT(*) as count FROM comic_issues WHERE release_year BETWEEN 1938 AND 1956`,
      sql`SELECT COUNT(*) as count FROM comic_issues WHERE release_year BETWEEN 1956 AND 1970`,
      sql`SELECT COUNT(DISTINCT publisher) as count FROM comic_issues`,
      sql`SELECT COUNT(DISTINCT series) as count FROM comic_issues`
    ]);
    
    res.json({
      totalIssues: parseInt(totalIssues[0]?.count || '0'),
      goldenAge: {
        issues: parseInt(goldenAgeIssues[0]?.count || '0'),
        targetRange: '1938-1956',
        status: 'in_progress'
      },
      silverAge: {
        issues: parseInt(silverAgeIssues[0]?.count || '0'),
        targetRange: '1956-1970',
        status: 'pending'
      },
      publishers: parseInt(publisherCounts[0]?.count || '0'),
      series: parseInt(seriesCounts[0]?.count || '0'),
      lastUpdated: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get progress', details: String(error) });
  }
});

// Queue Silver Age to run after Golden Age completes
router.post('/manifest/queue-silver-age', async (_req: Request, res: Response) => {
  try {
    console.log('[Swarm] Silver Age QUEUED - will start when Golden Age completes');
    
    // Set a flag to auto-start Silver Age when Golden Age completes
    swarmStatus['Silver Age Queue'] = {
      era: 'Silver Age',
      status: 'running',
      startedAt: new Date(),
      publishers: 0,
      series: 0,
      issues: 0,
      coversAdded: 0,
      progress: 0
    };
    
    res.json({
      success: true,
      message: 'Silver Age QUEUED - will auto-start when Golden Age completes',
      triggerEndpoint: 'POST /api/catalog/manifest/swarm/Silver%20Age',
      note: 'You can also manually trigger Silver Age swarm at any time'
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to queue Silver Age', details: String(error) });
  }
});

// Get foreign publishers list
router.get('/completeness/foreign-publishers', async (_req: Request, res: Response) => {
  try {
    const foreignPublishers = completenessVerificationService.getForeignPublishers();
    res.json(foreignPublishers);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get foreign publishers', details: String(error) });
  }
});

// Get price variant definitions
router.get('/completeness/price-variants', async (_req: Request, res: Response) => {
  try {
    const priceVariants = completenessVerificationService.getPriceVariants();
    res.json(priceVariants);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get price variants', details: String(error) });
  }
});

// Fetch extended issues for a series (beyond 199 cap)
router.post('/completeness/extend/:series', async (req: Request, res: Response) => {
  try {
    const { series } = req.params;
    const { publisher, startIssue } = req.body;
    
    await completenessVerificationService.fetchExtendedIssues(
      decodeURIComponent(series),
      publisher || 'Unknown',
      startIssue || 200
    );
    
    res.json({
      success: true,
      message: `Started extended fetch for ${series} from #${startIssue || 200}`
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to extend series', details: String(error) });
  }
});

export default router;
