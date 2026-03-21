import { Router } from 'express';
import { goldenAgeCatalogService } from '../services/goldenAgeCatalogService.js';

const router = Router();

router.get('/publishers', async (req, res) => {
  try {
    const publishers = goldenAgeCatalogService.getPublishers();
    res.json({ success: true, publishers, count: publishers.length });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to get publishers' });
  }
});

router.get('/summary', async (req, res) => {
  try {
    const summary = await goldenAgeCatalogService.getSummary();
    res.json({ success: true, data: summary });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to get summary' });
  }
});

router.get('/manifest/:publisher', async (req, res) => {
  try {
    const { publisher } = req.params;
    const series = await goldenAgeCatalogService.getPublisherSeriesManifest(decodeURIComponent(publisher));
    res.json({ success: true, publisher, series, count: series.length });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to get series manifest' });
  }
});

router.post('/process/:publisher', async (req, res) => {
  try {
    const { publisher } = req.params;
    console.log(`[GoldenAge API] Starting cataloging for ${publisher}...`);
    
    const result = await goldenAgeCatalogService.processPublisher(decodeURIComponent(publisher));
    
    res.json({
      success: true,
      publisher,
      result
    });
  } catch (error) {
    console.error('[GoldenAge API] Error:', error);
    res.status(500).json({ success: false, error: 'Failed to process publisher' });
  }
});

router.post('/process-all', async (req, res) => {
  try {
    console.log('[GoldenAge API] Starting full Golden Age cataloging...');
    
    const publishers = goldenAgeCatalogService.getPublishers();
    const results: Record<string, any> = {};
    
    for (const publisher of publishers) {
      console.log(`[GoldenAge API] Processing ${publisher}...`);
      results[publisher] = await goldenAgeCatalogService.processPublisher(publisher);
    }
    
    const totals = {
      publishers: publishers.length,
      series: Object.values(results).reduce((sum: number, r: any) => sum + r.series, 0),
      issues: Object.values(results).reduce((sum: number, r: any) => sum + r.issues, 0),
      covers: Object.values(results).reduce((sum: number, r: any) => sum + r.covers, 0),
      prices: Object.values(results).reduce((sum: number, r: any) => sum + r.prices, 0)
    };
    
    res.json({ success: true, results, totals });
  } catch (error) {
    console.error('[GoldenAge API] Full cataloging error:', error);
    res.status(500).json({ success: false, error: 'Failed to process all publishers' });
  }
});

router.get('/inventory', async (req, res) => {
  try {
    console.log('[GoldenAge API] Building comprehensive inventory from all sources...');
    
    const publishers = goldenAgeCatalogService.getPublishers();
    const inventory: any = {
      era: 'Golden Age (1938-1956)',
      publishers: {},
      totals: {
        publishers: 0,
        series: 0,
        issues: 0,
        variants: {
          newsstand: 0,
          canadian: 0,
          pence: 0,
          australian: 0,
          direct: 0,
          ashcan: 0
        },
        totalAssets: 0
      }
    };
    
    for (const publisher of publishers) {
      try {
        const seriesList = await goldenAgeCatalogService.getPublisherSeriesManifest(publisher);
        
        let pubIssues = 0;
        let pubVariants: Record<string, number> = { newsstand: 0, canadian: 0, pence: 0, australian: 0, direct: 0, ashcan: 0 };
        
        for (const series of seriesList) {
          pubIssues += series.totalIssues;
          for (const variant of series.variants || ['newsstand']) {
            const v = variant.toLowerCase();
            if (v.includes('newsstand')) pubVariants.newsstand += series.totalIssues;
            else if (v.includes('canadian')) pubVariants.canadian += series.totalIssues;
            else if (v.includes('pence')) pubVariants.pence += series.totalIssues;
            else if (v.includes('australian') || v.includes('aussie')) pubVariants.australian += series.totalIssues;
            else if (v.includes('direct')) pubVariants.direct += series.totalIssues;
            else if (v.includes('ashcan')) pubVariants.ashcan += series.totalIssues;
          }
        }
        
        inventory.publishers[publisher] = {
          series: seriesList.length,
          issues: pubIssues,
          variants: pubVariants,
          seriesList: seriesList.map((s: any) => ({
            title: s.title,
            years: `${s.startYear}-${s.endYear}`,
            issues: s.totalIssues,
            variants: s.variants
          }))
        };
        
        inventory.totals.publishers++;
        inventory.totals.series += seriesList.length;
        inventory.totals.issues += pubIssues;
        Object.keys(pubVariants).forEach(v => {
          inventory.totals.variants[v] += pubVariants[v];
        });
        
        await new Promise(r => setTimeout(r, 1500));
      } catch (pubError) {
        console.log(`[GoldenAge API] Error for ${publisher}:`, pubError);
        inventory.publishers[publisher] = { error: 'Failed to fetch', series: 0, issues: 0 };
      }
    }
    
    inventory.totals.totalAssets = inventory.totals.issues + 
      Object.values(inventory.totals.variants).reduce((a: number, b: any) => a + b, 0);
    
    res.json({ success: true, inventory });
  } catch (error) {
    console.error('[GoldenAge API] Inventory error:', error);
    res.status(500).json({ success: false, error: 'Failed to build inventory' });
  }
});

export default router;
