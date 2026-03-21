import express from 'express';
import { trueKeyService } from '../services/trueKeyService';

const router = express.Router();

router.post('/analyze', async (req, res) => {
  try {
    const { 
      comicId, 
      comicTitle, 
      issueNumber, 
      publisher, 
      firstAppearanceEntities = [], 
      isOriginStory = false, 
      isMilestoneIssue = false,
      marketData = {}
    } = req.body;

    if (!comicId || !comicTitle) {
      return res.status(400).json({ error: 'comicId and comicTitle are required' });
    }

    const analysis = await trueKeyService.calculateTrueKeyScore(
      comicId,
      comicTitle,
      issueNumber,
      publisher,
      firstAppearanceEntities,
      isOriginStory,
      isMilestoneIssue,
      marketData
    );

    await trueKeyService.saveTrueKeyScore(analysis);

    for (const entity of analysis.franchiseEntities) {
      if (entity.tier === 'FRANCHISE') {
        await trueKeyService.saveFranchiseProfile({
          entityName: entity.name,
          entityType: entity.type,
          tier: entity.tier,
          tierScore: entity.tierScore,
          reason: `Franchise character detected in ${comicTitle}`,
          mediaReach: entity.tierScore,
          publisher
        });
      }
    }

    res.json(analysis);
  } catch (error) {
    console.error('Error analyzing True Key:', error);
    res.status(500).json({ error: 'Failed to analyze comic for True Key status' });
  }
});

router.post('/analyze-comic/:comicId', async (req, res) => {
  try {
    const { comicId } = req.params;
    
    const analysis = await trueKeyService.analyzeComicForTrueKey(comicId);
    
    if (!analysis) {
      return res.status(404).json({ error: 'Comic not found' });
    }

    await trueKeyService.saveTrueKeyScore(analysis);

    res.json(analysis);
  } catch (error) {
    console.error('Error analyzing comic for True Key:', error);
    res.status(500).json({ error: 'Failed to analyze comic' });
  }
});

router.post('/classify-entity', async (req, res) => {
  try {
    const { entityName, entityType, publisher, additionalContext = {} } = req.body;

    if (!entityName || !entityType) {
      return res.status(400).json({ error: 'entityName and entityType are required' });
    }

    const result = await trueKeyService.classifyEntityTier(
      entityName,
      entityType,
      publisher,
      additionalContext
    );

    await trueKeyService.saveFranchiseProfile(result);

    res.json(result);
  } catch (error) {
    console.error('Error classifying entity:', error);
    res.status(500).json({ error: 'Failed to classify entity' });
  }
});

router.get('/scores', async (req, res) => {
  try {
    const { limit = '20', classification } = req.query;
    
    const scores = await trueKeyService.getTrueKeyScores(
      parseInt(limit as string),
      classification as string | undefined
    );

    res.json({ scores });
  } catch (error) {
    console.error('Error fetching True Key scores:', error);
    res.status(500).json({ error: 'Failed to fetch scores' });
  }
});

router.get('/franchise-profiles', async (req, res) => {
  try {
    const { tier, limit = '50' } = req.query;
    
    const profiles = await trueKeyService.getFranchiseProfiles(
      tier as string | undefined,
      parseInt(limit as string)
    );

    res.json({ profiles });
  } catch (error) {
    console.error('Error fetching franchise profiles:', error);
    res.status(500).json({ error: 'Failed to fetch profiles' });
  }
});

router.post('/batch-analyze', async (req, res) => {
  try {
    const { comicIds } = req.body;

    if (!Array.isArray(comicIds) || comicIds.length === 0) {
      return res.status(400).json({ error: 'comicIds array is required' });
    }

    const results: any[] = [];
    
    for (const comicId of comicIds.slice(0, 10)) {
      const analysis = await trueKeyService.analyzeComicForTrueKey(comicId);
      if (analysis) {
        await trueKeyService.saveTrueKeyScore(analysis);
        results.push(analysis);
      }
    }

    res.json({ 
      analyzed: results.length,
      results 
    });
  } catch (error) {
    console.error('Error batch analyzing comics:', error);
    res.status(500).json({ error: 'Failed to batch analyze comics' });
  }
});

router.get('/demo-analysis', async (req, res) => {
  try {
    const demoAnalysis = await trueKeyService.calculateTrueKeyScore(
      'demo-hulk-181',
      'The Incredible Hulk',
      '181',
      'Marvel Comics',
      ['Wolverine', 'Logan', 'Wendigo'],
      false,
      true,
      { price: 35000, volume: 250, watchlistCount: 5000 }
    );

    const demoAnalysis2 = await trueKeyService.calculateTrueKeyScore(
      'demo-asm-129',
      'The Amazing Spider-Man',
      '129',
      'Marvel Comics',
      ['The Punisher', 'Frank Castle', 'Jackal'],
      false,
      false,
      { price: 15000, volume: 180, watchlistCount: 3500 }
    );

    const demoAnalysis3 = await trueKeyService.calculateTrueKeyScore(
      'demo-dc-27',
      'Detective Comics',
      '27',
      'DC Comics',
      ['Batman', 'Bruce Wayne', 'Commissioner Gordon'],
      true,
      true,
      { price: 500000, volume: 50, watchlistCount: 10000 }
    );

    const demoAnalysis4 = await trueKeyService.calculateTrueKeyScore(
      'demo-common-comic',
      'Generic Hero Adventures',
      '15',
      'Small Press',
      ['Minor Hero'],
      false,
      false,
      { price: 5, volume: 2, watchlistCount: 10 }
    );

    res.json({
      message: 'True Key Demo Analysis',
      samples: [
        demoAnalysis,
        demoAnalysis2,
        demoAnalysis3,
        demoAnalysis4
      ]
    });
  } catch (error) {
    console.error('Error generating demo analysis:', error);
    res.status(500).json({ error: 'Failed to generate demo analysis' });
  }
});

export default router;
