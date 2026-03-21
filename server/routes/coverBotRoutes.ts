import { Router } from 'express';
import { runCoverBot, getCoverBotStats, startCoverBotBackground } from '../services/parallelCoverBot.js';

const router = Router();

let botRunning = false;

router.get('/api/cover-bot/stats', (req, res) => {
  try {
    const stats = getCoverBotStats();
    res.json({
      ...stats,
      isRunning: botRunning,
      uptimeSeconds: Math.floor((Date.now() - stats.startTime) / 1000),
      successRate: stats.totalProcessed > 0 
        ? ((stats.realCoversFound / stats.totalProcessed) * 100).toFixed(2) + '%'
        : '0%',
    });
  } catch (e) {
    console.error('[CoverBot] Stats error:', e);
    res.status(500).json({ error: 'Failed to get stats' });
  }
});

router.post('/api/cover-bot/start', async (req, res) => {
  if (botRunning) {
    return res.json({ message: 'Cover bot is already running', stats: getCoverBotStats() });
  }
  
  const { batchSize = 50, concurrency = 3, prioritizeKeys = true } = req.body || {};
  
  botRunning = true;
  
  startCoverBotBackground();
  
  res.json({
    message: 'Cover bot started in background',
    config: { batchSize, concurrency, prioritizeKeys },
    stats: getCoverBotStats(),
  });
});

router.post('/api/cover-bot/run-batch', async (req, res) => {
  try {
    const { batchSize = 100, concurrency = 5, prioritizeKeys = true } = req.body || {};
    
    console.log('[CoverBot] Running single batch...');
    const stats = await runCoverBot({
      batchSize,
      concurrency,
      prioritizeKeys,
      continuous: false,
    });
    
    res.json({
      message: 'Batch complete',
      stats,
    });
  } catch (e) {
    console.error('[CoverBot] Batch error:', e);
    res.status(500).json({ error: 'Failed to run batch' });
  }
});

router.get('/api/cover-bot/placeholder-count', async (req, res) => {
  try {
    
      headers: {
        'Prefer': 'count=exact',
      },
    });
    
    const count = countRes.headers.get('content-range')?.split('/')[1] || '0';
    
      headers: {
        'Prefer': 'count=exact',
      },
    });
    
    const total = totalRes.headers.get('content-range')?.split('/')[1] || '0';
    
    res.json({
      placeholderCount: parseInt(count),
      totalComics: parseInt(total),
      realCoversCount: parseInt(total) - parseInt(count),
      percentageReal: parseInt(total) > 0 
        ? (((parseInt(total) - parseInt(count)) / parseInt(total)) * 100).toFixed(2) + '%'
        : '0%',
    });
  } catch (e) {
    console.error('[CoverBot] Count error:', e);
    res.status(500).json({ error: 'Failed to get counts' });
  }
});

export default router;
