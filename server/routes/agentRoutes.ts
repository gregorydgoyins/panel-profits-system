/**
 * AGENT NETWORK API ROUTES
 * 
 * Endpoints for monitoring and interacting with the agent network.
 */

import { Router, Request, Response } from 'express';
import { agentCoordinator, AgentEvent } from '../agents/coordinator/AgentCoordinator';
import { eventBus } from '../agents/coordinator/EventBus';
import { signalChain } from '../agents/coordinator/SignalChain';

const router = Router();

// ═══════════════════════════════════════════════════════════════════════════
// HEALTH & STATUS
// ═══════════════════════════════════════════════════════════════════════════

router.get('/status', (_req: Request, res: Response) => {
  const status = agentCoordinator.getStatus();
  const healthy = agentCoordinator.isHealthy();
  
  res.json({
    success: true,
    healthy,
    status,
    eventBus: {
      subscriptions: eventBus.getSubscriptionCount(),
      stats: eventBus.getStats()
    },
    signalChain: {
      circuitBreakers: signalChain.getCircuitBreakerStatus()
    }
  });
});

router.get('/health', (_req: Request, res: Response) => {
  const status = agentCoordinator.getStatus();
  const agents = Object.entries(status.agents).map(([name, health]) => ({
    name,
    status: health.status,
    eventsProcessed: health.eventsProcessed,
    errorCount: health.errorCount,
    avgResponseMs: Math.round(health.avgResponseMs)
  }));

  const allOnline = agents.every(a => a.status === 'ONLINE');
  
  res.status(allOnline ? 200 : 503).json({
    healthy: allOnline,
    agents,
    signalChainActive: status.signalChainActive,
    totalEventsProcessed: status.totalEventsProcessed
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// INDIVIDUAL AGENT STATUS
// ═══════════════════════════════════════════════════════════════════════════

router.get('/agent/:name', (req: Request, res: Response) => {
  const name = req.params.name.toLowerCase() as 'ppib' | 'rorschach' | 'oracle' | 'niteowl';
  
  if (!['ppib', 'rorschach', 'oracle', 'niteowl'].includes(name)) {
    return res.status(400).json({ error: 'Invalid agent name' });
  }

  const health = agentCoordinator.getAgentHealth(name);
  
  res.json({
    success: true,
    agent: health
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// EVENT SUBMISSION
// ═══════════════════════════════════════════════════════════════════════════

router.post('/event', async (req: Request, res: Response) => {
  try {
    const { type, payload, metadata } = req.body;
    
    if (!type || !payload) {
      return res.status(400).json({ error: 'Missing type or payload' });
    }

    const event = eventBus.createEvent(
      type,
      'API',
      payload,
      metadata || {}
    );

    const result = await signalChain.process(event);

    res.json({
      success: true,
      result
    });
  } catch (error) {
    res.status(500).json({ error: String(error) });
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// EVENT HISTORY
// ═══════════════════════════════════════════════════════════════════════════

router.get('/events', (req: Request, res: Response) => {
  const limit = parseInt(req.query.limit as string) || 50;
  const type = req.query.type as string;

  let events;
  if (type) {
    events = eventBus.getEventsByType(type as any, limit);
  } else {
    events = eventBus.getRecentEvents(limit);
  }

  res.json({
    success: true,
    count: events.length,
    events
  });
});

router.get('/events/stats', (_req: Request, res: Response) => {
  res.json({
    success: true,
    stats: eventBus.getStats()
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// SIGNAL CHAIN
// ═══════════════════════════════════════════════════════════════════════════

router.get('/chain/status', (_req: Request, res: Response) => {
  res.json({
    success: true,
    config: signalChain.getConfig(),
    circuitBreakers: signalChain.getCircuitBreakerStatus()
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// INITIALIZATION
// ═══════════════════════════════════════════════════════════════════════════

router.post('/initialize', async (_req: Request, res: Response) => {
  try {
    await agentCoordinator.initialize();
    
    res.json({
      success: true,
      message: 'Agent network initialized',
      status: agentCoordinator.getStatus()
    });
  } catch (error) {
    res.status(500).json({ error: String(error) });
  }
});

router.post('/shutdown', async (_req: Request, res: Response) => {
  try {
    await agentCoordinator.shutdown();
    
    res.json({
      success: true,
      message: 'Agent network shut down'
    });
  } catch (error) {
    res.status(500).json({ error: String(error) });
  }
});

export default router;
