import { Router, Request, Response } from 'express';
import { phase3VerificationService } from '../services/phase3VerificationService';
import { silverAgeCatalogService } from '../services/silverAgeCatalogService';
import { multiSourceVerificationService } from '../services/multiSourceVerificationService';

const router = Router();

router.get('/status', async (req: Request, res: Response) => {
  try {
    const progress = phase3VerificationService.getProgress() as Map<string, any>;
    const publishers = phase3VerificationService.getPublishers();
    
    res.json({
      success: true,
      publishers,
      progress: progress instanceof Map ? Object.fromEntries(progress) : progress
    });
  } catch (error) {
    console.error('[Phase3 API] Status error:', error);
    res.status(500).json({ success: false, error: String(error) });
  }
});

router.get('/status/:publisher', async (req: Request, res: Response) => {
  try {
    const { publisher } = req.params;
    const progress = phase3VerificationService.getProgress(publisher);
    
    res.json({
      success: true,
      publisher,
      progress
    });
  } catch (error) {
    console.error('[Phase3 API] Publisher status error:', error);
    res.status(500).json({ success: false, error: String(error) });
  }
});

router.post('/verify/:publisher', async (req: Request, res: Response) => {
  try {
    const { publisher } = req.params;
    console.log(`[Phase3 API] Starting verification for ${publisher}...`);
    
    res.json({
      success: true,
      message: `Phase 3 verification started for ${publisher}`,
      publisher
    });

    phase3VerificationService.verifyGoldenAgePublisher(publisher).catch(err => {
      console.error(`[Phase3 API] Verification error for ${publisher}:`, err);
    });
  } catch (error) {
    console.error('[Phase3 API] Verify error:', error);
    res.status(500).json({ success: false, error: String(error) });
  }
});

router.post('/verify-series', async (req: Request, res: Response) => {
  try {
    const { title, publisher, startYear, endYear, totalIssues } = req.body;
    
    if (!title || !publisher) {
      return res.status(400).json({ 
        success: false, 
        error: 'Missing required fields: title, publisher' 
      });
    }

    console.log(`[Phase3 API] Verifying single series: ${title}`);
    
    const result = await phase3VerificationService.verifySeriesWithMultipleSources({
      title,
      publisher,
      startYear: startYear || 1940,
      endYear: endYear || 1956,
      totalIssues: totalIssues || 1
    });

    res.json({
      success: true,
      series: result
    });
  } catch (error) {
    console.error('[Phase3 API] Verify series error:', error);
    res.status(500).json({ success: false, error: String(error) });
  }
});

router.post('/verify-issue', async (req: Request, res: Response) => {
  try {
    const { series, issueNumber, publisher } = req.body;
    
    if (!series || !issueNumber || !publisher) {
      return res.status(400).json({ 
        success: false, 
        error: 'Missing required fields: series, issueNumber, publisher' 
      });
    }

    console.log(`[Phase3 API] Full verification for ${series} #${issueNumber}`);
    
    const verifiedSeries = await phase3VerificationService.verifySeriesWithMultipleSources({
      title: series,
      publisher,
      startYear: 1940,
      endYear: 1956,
      totalIssues: issueNumber
    });

    if (!verifiedSeries.verified) {
      return res.json({
        success: false,
        error: 'Series could not be verified with multiple sources',
        series: verifiedSeries
      });
    }

    const issue = await phase3VerificationService['processAndVerifyIssue'](
      verifiedSeries,
      issueNumber
    );

    res.json({
      success: true,
      issue
    });
  } catch (error) {
    console.error('[Phase3 API] Verify issue error:', error);
    res.status(500).json({ success: false, error: String(error) });
  }
});

router.get('/test/:series/:issue', async (req: Request, res: Response) => {
  try {
    const { series, issue } = req.params;
    const publisher = req.query.publisher as string || 'DC Comics';
    
    console.log(`[Phase3 API] Test verification: ${series} #${issue} (${publisher})`);

    const [creators, pricing, cover] = await Promise.all([
      phase3VerificationService['getIssueCreators'](series, parseInt(issue), publisher),
      phase3VerificationService['getFMVPricing'](series, parseInt(issue), publisher),
      phase3VerificationService['getCoverImage'](series, parseInt(issue), publisher)
    ]);

    res.json({
      success: true,
      series,
      issue: parseInt(issue),
      publisher,
      creators,
      pricing,
      cover
    });
  } catch (error) {
    console.error('[Phase3 API] Test error:', error);
    res.status(500).json({ success: false, error: String(error) });
  }
});

router.get('/silver-age/publishers', async (req: Request, res: Response) => {
  try {
    const domestic = await silverAgeCatalogService.getAllDomesticPublishers();
    const foreign = await silverAgeCatalogService.getAllForeignPublishers();
    const currencies = await silverAgeCatalogService.getPriceVariantCurrencies();
    
    res.json({
      success: true,
      era: 'Silver Age (1956-1970)',
      domestic,
      foreign,
      priceVariantCurrencies: currencies
    });
  } catch (error) {
    console.error('[SilverAge API] Publishers error:', error);
    res.status(500).json({ success: false, error: String(error) });
  }
});

router.post('/silver-age/verify/:publisher', async (req: Request, res: Response) => {
  try {
    const { publisher } = req.params;
    const country = req.query.country as string || 'USA';
    
    console.log(`[SilverAge API] Starting verification for ${publisher} (${country})...`);
    
    res.json({
      success: true,
      message: `Silver Age verification started for ${publisher}`,
      publisher,
      country,
      era: 'Silver Age (1956-1970)'
    });

    silverAgeCatalogService.verifySilverAgePublisher(publisher, country).catch(err => {
      console.error(`[SilverAge API] Verification error for ${publisher}:`, err);
    });
  } catch (error) {
    console.error('[SilverAge API] Verify error:', error);
    res.status(500).json({ success: false, error: String(error) });
  }
});

router.get('/silver-age/series/:publisher', async (req: Request, res: Response) => {
  try {
    const { publisher } = req.params;
    const country = req.query.country as string || 'USA';
    
    console.log(`[SilverAge API] Fetching series manifest for ${publisher}...`);
    
    const series = await silverAgeCatalogService.getPublisherSeriesManifest(publisher, country);
    
    res.json({
      success: true,
      publisher,
      country,
      seriesCount: series.length,
      series
    });
  } catch (error) {
    console.error('[SilverAge API] Series error:', error);
    res.status(500).json({ success: false, error: String(error) });
  }
});

router.get('/silver-age/price-variants/:series/:issue', async (req: Request, res: Response) => {
  try {
    const { series, issue } = req.params;
    const publisher = req.query.publisher as string || 'Marvel Comics';
    const year = parseInt(req.query.year as string) || 1965;
    
    const variants = await silverAgeCatalogService.getPriceVariants(series, issue, year, publisher);
    const editions = await silverAgeCatalogService.getEditionTypes(series, issue, year);
    
    res.json({
      success: true,
      series,
      issue,
      publisher,
      year,
      priceVariants: variants,
      editions
    });
  } catch (error) {
    console.error('[SilverAge API] Price variants error:', error);
    res.status(500).json({ success: false, error: String(error) });
  }
});

router.post('/multi-source/verify-all', async (req: Request, res: Response) => {
  try {
    console.log('[MultiSource API] Starting complete verification of ALL publishers...');
    
    res.json({
      success: true,
      message: 'Multi-source verification started for ALL 21 publishers',
      publishers: multiSourceVerificationService.getPublisherList(),
      note: 'Cross-referencing GCD, ComicVine, and League of Comic Geeks'
    });

    multiSourceVerificationService.verifyAllPublishers().catch(err => {
      console.error('[MultiSource API] Verification error:', err);
    });
  } catch (error) {
    console.error('[MultiSource API] Verify all error:', error);
    res.status(500).json({ success: false, error: String(error) });
  }
});

router.post('/multi-source/verify/:publisher', async (req: Request, res: Response) => {
  try {
    const { publisher } = req.params;
    console.log(`[MultiSource API] Starting comprehensive verification for ${publisher}...`);
    
    res.json({
      success: true,
      message: `Multi-source verification started for ${publisher}`,
      publisher,
      sources: ['GCD', 'ComicVine', 'League of Comic Geeks', 'OpenRouter AI']
    });

    multiSourceVerificationService.verifyPublisherComplete(publisher).then(result => {
      console.log(`[MultiSource API] Completed verification for ${publisher}:`, {
        totalSeries: result.totalSeries,
        completeness: `${result.completeness.toFixed(1)}%`,
        gaps: result.gaps.length
      });
    }).catch(err => {
      console.error(`[MultiSource API] Verification error for ${publisher}:`, err);
    });
  } catch (error) {
    console.error('[MultiSource API] Verify publisher error:', error);
    res.status(500).json({ success: false, error: String(error) });
  }
});

router.get('/multi-source/gap-report/:publisher/:series', async (req: Request, res: Response) => {
  try {
    const { publisher, series } = req.params;
    console.log(`[MultiSource API] Generating gap report for ${publisher} - ${series}...`);
    
    const gapReport = await multiSourceVerificationService.generateGapReport(publisher, series);
    
    res.json({
      success: true,
      gapReport
    });
  } catch (error) {
    console.error('[MultiSource API] Gap report error:', error);
    res.status(500).json({ success: false, error: String(error) });
  }
});

router.post('/multi-source/auto-fill', async (req: Request, res: Response) => {
  try {
    const { publisher, series, maxIssues } = req.body;
    
    if (!publisher || !series) {
      return res.status(400).json({ 
        success: false, 
        error: 'Missing required fields: publisher, series' 
      });
    }

    console.log(`[MultiSource API] Auto-filling missing issues for ${publisher} - ${series}...`);
    
    const gapReport = await multiSourceVerificationService.generateGapReport(publisher, series);
    
    if (gapReport.missingIssues.length === 0) {
      return res.json({
        success: true,
        message: 'No missing issues found - series is complete!',
        gapReport
      });
    }

    if (gapReport.missingIssues.length > (maxIssues || 50)) {
      return res.json({
        success: false,
        message: `Too many missing issues (${gapReport.missingIssues.length}). Set maxIssues to allow more.`,
        gapReport
      });
    }

    res.json({
      success: true,
      message: `Auto-filling ${gapReport.missingIssues.length} missing issues...`,
      gapReport
    });

    multiSourceVerificationService.autoFillMissingIssues(gapReport).catch(err => {
      console.error('[MultiSource API] Auto-fill error:', err);
    });
  } catch (error) {
    console.error('[MultiSource API] Auto-fill error:', error);
    res.status(500).json({ success: false, error: String(error) });
  }
});

export default router;
