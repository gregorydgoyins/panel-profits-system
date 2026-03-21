/**
 * AGENT NETWORK TEST
 * 
 * Tests the unified agent network: PPiB, Rorschach, Oracle, NiteOwl
 */

import { agentCoordinator } from './AgentCoordinator';
import { eventBus } from './EventBus';
import { signalChain } from './SignalChain';

async function runAgentNetworkTest(): Promise<void> {
  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║  AGENT NETWORK TEST                                          ║');
  console.log('║  PPiB • Rorschach • Oracle • NiteOwl                         ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  console.log('');

  // Initialize the network
  console.log('═'.repeat(60));
  console.log('INITIALIZING AGENT NETWORK');
  console.log('═'.repeat(60));
  console.log('');

  await agentCoordinator.initialize();
  
  const status = agentCoordinator.getStatus();
  console.log('');
  console.log('[NETWORK STATUS]');
  console.log(`  Initialized: ${status.initialized}`);
  console.log(`  Signal Chain Active: ${status.signalChainActive}`);
  console.log('');

  console.log('[AGENT STATUS]');
  for (const [name, health] of Object.entries(status.agents)) {
    console.log(`  ${health.name}: ${health.status}`);
  }
  console.log('');

  // Test event processing
  console.log('═'.repeat(60));
  console.log('TESTING SIGNAL CHAIN');
  console.log('═'.repeat(60));
  console.log('');

  // Test 1: News event
  console.log('[TEST 1] News Ingestion Event');
  const newsEvent = eventBus.createEvent(
    'NEWS_INGESTED',
    'NewsDataIO',
    { headline: 'Marvel announces new Spider-Man series', sentiment: 'positive' },
    { exposureId: 'SPIDERMAN', priority: 'NORMAL' }
  );

  const newsResult = await signalChain.process(newsEvent);
  console.log(`  Event ID: ${newsResult.eventId}`);
  console.log(`  Success: ${newsResult.success}`);
  console.log(`  Final Action: ${newsResult.finalAction}`);
  console.log(`  Time: ${newsResult.totalTimeMs}ms`);
  console.log('  Stages:');
  for (const [stage, result] of Object.entries(newsResult.stages)) {
    console.log(`    ${stage}: ${result.processed ? 'PASS' : 'FAIL'}`);
  }
  console.log('');

  // Test 2: Price change event
  console.log('[TEST 2] Price Change Event');
  const priceEvent = eventBus.createEvent(
    'PRICE_CHANGE',
    'PricingEngine',
    { exposureId: 'BATMAN', oldPrice: 100, newPrice: 115, changePct: 15 },
    { exposureId: 'BATMAN', priority: 'HIGH' }
  );

  const priceResult = await signalChain.process(priceEvent);
  console.log(`  Event ID: ${priceResult.eventId}`);
  console.log(`  Success: ${priceResult.success}`);
  console.log(`  Final Action: ${priceResult.finalAction}`);
  console.log(`  Time: ${priceResult.totalTimeMs}ms`);
  console.log('');

  // Test 3: Governance check
  console.log('[TEST 3] Governance Check Event');
  const govEvent = eventBus.createEvent(
    'GOVERNANCE_CHECK',
    'TradeEngine',
    { action: 'BUY', exposureId: 'XMEN', amount: 10000 },
    { playerId: 'PLAYER-001', exposureId: 'XMEN', careerTier: 'PROFESSIONAL', priority: 'HIGH' }
  );

  const govResult = await signalChain.process(govEvent);
  console.log(`  Event ID: ${govResult.eventId}`);
  console.log(`  Success: ${govResult.success}`);
  console.log(`  Final Action: ${govResult.finalAction}`);
  console.log(`  Time: ${govResult.totalTimeMs}ms`);
  console.log('');

  // Test 4: Critical event (SHOCK_REQUEST)
  console.log('[TEST 4] Critical Event (SHOCK_REQUEST)');
  const criticalEvent = eventBus.createEvent(
    'EXPOSURE_UPDATE',
    'RiskEngine',
    { type: 'SCAR', exposureId: 'SAGA', damage: 25, reason: 'Market collapse' },
    { exposureId: 'SAGA', priority: 'CRITICAL' }
  );

  const criticalResult = await signalChain.process(criticalEvent);
  console.log(`  Event ID: ${criticalResult.eventId}`);
  console.log(`  Success: ${criticalResult.success}`);
  console.log(`  Final Action: ${criticalResult.finalAction}`);
  console.log(`  Time: ${criticalResult.totalTimeMs}ms`);
  console.log('');

  // Event bus stats
  console.log('═'.repeat(60));
  console.log('EVENT BUS STATS');
  console.log('═'.repeat(60));
  console.log('');

  const busStats = eventBus.getStats();
  console.log(`  Total Published: ${busStats.totalPublished}`);
  console.log(`  Total Delivered: ${busStats.totalDelivered}`);
  console.log(`  Total Failed: ${busStats.totalFailed}`);
  console.log(`  Avg Delivery: ${busStats.avgDeliveryMs.toFixed(1)}ms`);
  console.log('');

  // Circuit breaker status
  console.log('═'.repeat(60));
  console.log('CIRCUIT BREAKER STATUS');
  console.log('═'.repeat(60));
  console.log('');

  const breakers = signalChain.getCircuitBreakerStatus();
  for (const [stage, status] of Object.entries(breakers)) {
    console.log(`  ${stage}: ${status.open ? 'OPEN (FAILED)' : 'CLOSED (OK)'} - ${status.count} failures`);
  }
  console.log('');

  // Final health check
  console.log('═'.repeat(60));
  console.log('FINAL HEALTH CHECK');
  console.log('═'.repeat(60));
  console.log('');

  const healthy = agentCoordinator.isHealthy();
  const finalStatus = agentCoordinator.getStatus();

  console.log(`  Network Healthy: ${healthy ? 'YES' : 'NO'}`);
  console.log(`  Total Events Processed: ${finalStatus.totalEventsProcessed}`);
  console.log('');

  for (const [name, health] of Object.entries(finalStatus.agents)) {
    console.log(`  [${health.name}]`);
    console.log(`    Status: ${health.status}`);
    console.log(`    Events: ${health.eventsProcessed}`);
    console.log(`    Errors: ${health.errorCount}`);
    console.log(`    Avg Response: ${health.avgResponseMs.toFixed(1)}ms`);
  }
  console.log('');

  console.log('════════════════════════════════════════════════════════════');
  console.log('AGENT NETWORK TEST COMPLETE');
  console.log('════════════════════════════════════════════════════════════');
  console.log('');
  console.log('[SIGNAL CHAIN]');
  console.log('  Event → Rorschach → Oracle → NiteOwl → PPiB');
  console.log('');
  console.log('[WHAT THE NETWORK DOES]');
  console.log('  ✓ Rorschach: Classifies events, extracts stakeholders');
  console.log('  ✓ Oracle: Scores confidence, generates attestations');
  console.log('  ✓ NiteOwl: Filters visibility by career tier');
  console.log('  ✓ PPiB: Enforces governance rules');
  console.log('');
  console.log('[API ENDPOINTS]');
  console.log('  GET  /api/agents/status    - Full network status');
  console.log('  GET  /api/agents/health    - Health check');
  console.log('  GET  /api/agents/agent/:name - Individual agent status');
  console.log('  POST /api/agents/event     - Submit event to signal chain');
  console.log('  GET  /api/agents/events    - Event history');
  console.log('  POST /api/agents/initialize - Start network');
  console.log('');

  // Shutdown
  await agentCoordinator.shutdown();
  console.log('[NETWORK SHUTDOWN]');
}

runAgentNetworkTest().catch(console.error);
