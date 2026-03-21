/**
 * AI BROKER ADVERSARIES - ACCEPTANCE TESTS
 * 
 * Tests for:
 * - 12 archetypes with distinct characteristics
 * - Decision loop (observe → classify → decide)
 * - Crisis behavior per archetype
 * - Scarring system affecting future decisions
 */

import {
  BrokerAIService,
  BrokerArchetype,
  BrokerProfile,
  CrisisBehavior,
} from '../../services/pricing/brokerAIService';
import { LiquidityDecayEngine } from '../../services/pricing/liquidityDecayEngine';
import { NewsVolatilityService } from '../../services/pricing/newsVolatilityService';
import { AssetClass } from '../../services/ticker/tickerGrammarService';

interface TestResult {
  id: string;
  name: string;
  passed: boolean;
  error?: string;
}

const results: TestResult[] = [];

function test(id: string, name: string, fn: () => void): void {
  try {
    fn();
    results.push({ id, name, passed: true });
  } catch (e) {
    results.push({ id, name, passed: false, error: String(e) });
  }
}

function assertEqual<T>(actual: T, expected: T, msg?: string): void {
  if (actual !== expected) {
    throw new Error(`${msg || 'Assertion failed'}: expected ${expected}, got ${actual}`);
  }
}

function assertTrue(condition: boolean, msg?: string): void {
  if (!condition) {
    throw new Error(msg || 'Expected true but got false');
  }
}

function assertNotNull<T>(value: T | null, msg?: string): asserts value is T {
  if (value === null) {
    throw new Error(msg || 'Expected non-null value');
  }
}

test('BA-001', 'All 12 archetypes are defined', () => {
  const archetypes = BrokerAIService.getAllArchetypes();
  assertEqual(archetypes.length, 12);
});

test('BA-002', 'Momentum chaser archetype exists', () => {
  const chars = BrokerAIService.getArchetypeCharacteristics('momentum_chaser');
  assertTrue(chars !== undefined);
  assertEqual(chars.riskMultiplier, 1.4);
});

test('BA-003', 'Value accumulator archetype exists', () => {
  const chars = BrokerAIService.getArchetypeCharacteristics('value_accumulator');
  assertTrue(chars !== undefined);
  assertEqual(chars.riskMultiplier, 0.7);
});

test('BA-004', 'Arbitrage sniper archetype exists', () => {
  const chars = BrokerAIService.getArchetypeCharacteristics('arbitrage_sniper');
  assertTrue(chars !== undefined);
  assertEqual(chars.riskMultiplier, 1.2);
});

test('BA-005', 'Panic seller archetype exists', () => {
  const chars = BrokerAIService.getArchetypeCharacteristics('panic_seller');
  assertTrue(chars !== undefined);
  assertEqual(chars.crisisBehavior, 'panic_sell');
});

test('BA-006', 'Liquidity provider archetype exists', () => {
  const chars = BrokerAIService.getArchetypeCharacteristics('liquidity_provider');
  assertTrue(chars !== undefined);
  assertEqual(chars.crisisBehavior, 'withdraw_liquidity');
});

test('BA-007', 'Narrative believer archetype exists', () => {
  const chars = BrokerAIService.getArchetypeCharacteristics('narrative_believer');
  assertTrue(chars !== undefined);
  assertEqual(chars.newsInfluence, 1.0);
});

test('BA-008', 'Quant hedger archetype exists', () => {
  const chars = BrokerAIService.getArchetypeCharacteristics('quant_hedger');
  assertTrue(chars !== undefined);
  assertEqual(chars.crisisBehavior, 'reduce_exposure');
});

test('BA-009', 'Distressed vulture archetype exists', () => {
  const chars = BrokerAIService.getArchetypeCharacteristics('distressed_vulture');
  assertTrue(chars !== undefined);
  assertEqual(chars.crisisBehavior, 'aggressive_buy');
});

test('BA-010', 'House loyalist archetype exists', () => {
  const chars = BrokerAIService.getArchetypeCharacteristics('house_loyalist');
  assertTrue(chars !== undefined);
  assertEqual(chars.crisisBehavior, 'hold_firm');
});

test('BA-011', 'Free agent archetype exists', () => {
  const chars = BrokerAIService.getArchetypeCharacteristics('free_agent');
  assertTrue(chars !== undefined);
  assertEqual(chars.crisisBehavior, 'opportunistic');
});

test('BA-012', 'Event gambler archetype exists', () => {
  const chars = BrokerAIService.getArchetypeCharacteristics('event_gambler');
  assertTrue(chars !== undefined);
  assertEqual(chars.riskMultiplier, 1.6);
});

test('BA-013', 'Risk officer archetype exists', () => {
  const chars = BrokerAIService.getArchetypeCharacteristics('risk_officer');
  assertTrue(chars !== undefined);
  assertEqual(chars.riskMultiplier, 0.4);
});

test('BA-014', 'Create broker works', () => {
  BrokerAIService.resetEngine();
  
  const broker = BrokerAIService.createBroker({
    name: 'Test Broker',
    archetype: 'momentum_chaser',
    capital: 100000,
  });
  
  assertNotNull(broker);
  assertEqual(broker.name, 'Test Broker');
  assertEqual(broker.archetype, 'momentum_chaser');
  assertEqual(broker.capital, 100000);
});

test('BA-015', 'Get broker retrieves existing broker', () => {
  BrokerAIService.resetEngine();
  
  const created = BrokerAIService.createBroker({
    name: 'Retrieve Test',
    archetype: 'value_accumulator',
  });
  
  const retrieved = BrokerAIService.getBroker(created.id);
  assertNotNull(retrieved);
  assertEqual(retrieved.name, 'Retrieve Test');
});

test('BA-016', 'Update broker capital works', () => {
  BrokerAIService.resetEngine();
  
  const broker = BrokerAIService.createBroker({
    name: 'Capital Test',
    archetype: 'panic_seller',
    capital: 50000,
  });
  
  const result = BrokerAIService.updateBrokerCapital(broker.id, 10000);
  assertTrue(result);
  
  const updated = BrokerAIService.getBroker(broker.id);
  assertNotNull(updated);
  assertEqual(updated.capital, 60000);
});

test('BA-017', 'Capital cannot go negative', () => {
  BrokerAIService.resetEngine();
  
  const broker = BrokerAIService.createBroker({
    name: 'Negative Test',
    archetype: 'risk_officer',
    capital: 1000,
  });
  
  BrokerAIService.updateBrokerCapital(broker.id, -5000);
  
  const updated = BrokerAIService.getBroker(broker.id);
  assertNotNull(updated);
  assertEqual(updated.capital, 0);
});

test('BA-018', 'Scarring factor starts at 0', () => {
  BrokerAIService.resetEngine();
  
  const broker = BrokerAIService.createBroker({
    name: 'Scar Test',
    archetype: 'momentum_chaser',
  });
  
  const scarring = BrokerAIService.calculateScarringFactor(broker);
  assertEqual(scarring, 0);
});

test('BA-019', 'Apply crisis scarring increases level', () => {
  BrokerAIService.resetEngine();
  
  const broker = BrokerAIService.createBroker({
    name: 'Crisis Scar Test',
    archetype: 'panic_seller',
  });
  
  BrokerAIService.applyCrisisScarring(broker.id, 0.8, 0.3);
  
  const updated = BrokerAIService.getBroker(broker.id);
  assertNotNull(updated);
  assertTrue(updated.scarringLevel > 0);
});

test('BA-020', 'Crisis memories are stored', () => {
  BrokerAIService.resetEngine();
  
  const broker = BrokerAIService.createBroker({
    name: 'Memory Test',
    archetype: 'house_loyalist',
  });
  
  BrokerAIService.applyCrisisScarring(broker.id, 0.6, 0.2);
  
  const memories = BrokerAIService.getCrisisMemories(broker.id);
  assertEqual(memories.length, 1);
  assertEqual(memories[0].severity, 0.6);
});

test('BA-021', 'Scarring decays over time', () => {
  BrokerAIService.resetEngine();
  
  const broker = BrokerAIService.createBroker({
    name: 'Decay Test',
    archetype: 'narrative_believer',
  });
  
  BrokerAIService.applyCrisisScarring(broker.id, 0.5, 0.4);
  
  const updated = BrokerAIService.getBroker(broker.id);
  assertNotNull(updated);
  
  const scarNow = BrokerAIService.calculateScarringFactor(updated);
  
  const future = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000);
  const scarLater = BrokerAIService.calculateScarringFactor(updated, future);
  
  assertTrue(scarLater < scarNow);
});

test('BA-022', 'Observe market returns observation', () => {
  BrokerAIService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  NewsVolatilityService.resetEngine();
  
  const obs = BrokerAIService.observeMarket('EQc:MRVL');
  assertEqual(obs.ticker, 'EQc:MRVL');
  assertTrue(obs.currentPrice > 0);
});

test('BA-023', 'Classify market condition works', () => {
  BrokerAIService.resetEngine();
  
  const obs = {
    ticker: 'EQc:TEST',
    currentPrice: 100,
    priceChange24h: 0,
    volatility: 0.05,
    confidenceState: 'LIVE' as const,
    newsImpact: 0,
    spreadBps: 10,
    volume24h: 1000,
  };
  
  const condition = BrokerAIService.classifyMarketCondition(obs);
  assertEqual(condition, 'NORMAL');
});

test('BA-024', 'High volatility triggers stress classification', () => {
  const obs = {
    ticker: 'EQc:TEST',
    currentPrice: 100,
    priceChange24h: -0.1,
    volatility: 0.5,
    confidenceState: 'THIN' as const,
    newsImpact: 0.5,
    spreadBps: 100,
    volume24h: 500,
  };
  
  const condition = BrokerAIService.classifyMarketCondition(obs);
  assertEqual(condition, 'SYSTEMIC_EVENT');
});

test('BA-025', 'Decide action returns decision', () => {
  BrokerAIService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  NewsVolatilityService.resetEngine();
  
  const broker = BrokerAIService.createBroker({
    name: 'Decision Test',
    archetype: 'value_accumulator',
  });
  
  const obs = BrokerAIService.observeMarket('EQc:MRVL');
  const decision = BrokerAIService.decideAction(broker, obs);
  
  assertEqual(decision.brokerId, broker.id);
  assertEqual(decision.archetype, 'value_accumulator');
  assertTrue(decision.quantity >= 0);
});

test('BA-026', 'Crisis behavior for panic seller is panic_sell', () => {
  const behavior = BrokerAIService.getCrisisBehavior('panic_seller');
  assertEqual(behavior, 'panic_sell');
});

test('BA-027', 'Crisis behavior for distressed vulture is aggressive_buy', () => {
  const behavior = BrokerAIService.getCrisisBehavior('distressed_vulture');
  assertEqual(behavior, 'aggressive_buy');
});

test('BA-028', 'Risk multiplier reflects archetype', () => {
  const eventGambler = BrokerAIService.getRiskMultiplier('event_gambler');
  const riskOfficer = BrokerAIService.getRiskMultiplier('risk_officer');
  
  assertTrue(eventGambler > riskOfficer);
  assertEqual(eventGambler, 1.6);
  assertEqual(riskOfficer, 0.4);
});

test('BA-029', 'News influence varies by archetype', () => {
  const narrativeBeliever = BrokerAIService.getNewsInfluence('narrative_believer');
  const arbitrageSniper = BrokerAIService.getNewsInfluence('arbitrage_sniper');
  
  assertTrue(narrativeBeliever > arbitrageSniper);
  assertEqual(narrativeBeliever, 1.0);
  assertEqual(arbitrageSniper, 0.2);
});

test('BA-030', 'Decision history is tracked', () => {
  BrokerAIService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  NewsVolatilityService.resetEngine();
  
  const broker = BrokerAIService.createBroker({
    name: 'History Test',
    archetype: 'momentum_chaser',
  });
  
  const obs = BrokerAIService.observeMarket('EQc:DC');
  BrokerAIService.decideAction(broker, obs);
  BrokerAIService.decideAction(broker, obs);
  
  const history = BrokerAIService.getDecisionHistory(broker.id);
  assertEqual(history.length, 2);
});

test('BA-031', 'Get brokers by archetype works', () => {
  BrokerAIService.resetEngine();
  
  BrokerAIService.createBroker({ name: 'MC1', archetype: 'momentum_chaser' });
  BrokerAIService.createBroker({ name: 'MC2', archetype: 'momentum_chaser' });
  BrokerAIService.createBroker({ name: 'VA1', archetype: 'value_accumulator' });
  
  const momentumChasers = BrokerAIService.getBrokersByArchetype('momentum_chaser');
  assertEqual(momentumChasers.length, 2);
});

test('BA-032', 'Get brokers by agency works', () => {
  BrokerAIService.resetEngine();
  
  BrokerAIService.createBroker({ name: 'A1', archetype: 'house_loyalist', agencyId: 'agency-1' });
  BrokerAIService.createBroker({ name: 'A2', archetype: 'house_loyalist', agencyId: 'agency-1' });
  BrokerAIService.createBroker({ name: 'B1', archetype: 'free_agent', agencyId: 'agency-2' });
  
  const agency1 = BrokerAIService.getBrokersByAgency('agency-1');
  assertEqual(agency1.length, 2);
});

test('BA-033', 'Market population stats are accurate', () => {
  BrokerAIService.resetEngine();
  
  BrokerAIService.createBroker({ name: 'B1', archetype: 'momentum_chaser', capital: 100000 });
  BrokerAIService.createBroker({ name: 'B2', archetype: 'value_accumulator', capital: 200000 });
  
  const stats = BrokerAIService.getMarketPopulationStats();
  assertEqual(stats.totalBrokers, 2);
  assertEqual(stats.byArchetype['momentum_chaser'], 1);
  assertEqual(stats.avgCapital, 150000);
});

test('BA-034', 'Simulate population creates brokers', () => {
  BrokerAIService.resetEngine();
  
  BrokerAIService.simulatePopulationDistribution(100);
  
  const stats = BrokerAIService.getMarketPopulationStats();
  assertTrue(stats.totalBrokers >= 90);
});

test('BA-035', 'Broker with agency is loyalist', () => {
  BrokerAIService.resetEngine();
  
  const broker = BrokerAIService.createBroker({
    name: 'Agency Broker',
    archetype: 'house_loyalist',
    agencyId: 'AGENCY-XYZ',
  });
  
  assertEqual(broker.agencyId, 'AGENCY-XYZ');
});

test('BA-036', 'Broker tier defaults to 1', () => {
  BrokerAIService.resetEngine();
  
  const broker = BrokerAIService.createBroker({
    name: 'Tier Test',
    archetype: 'free_agent',
  });
  
  assertEqual(broker.tier, 1);
});

test('BA-037', 'Broker tier can be set', () => {
  BrokerAIService.resetEngine();
  
  const broker = BrokerAIService.createBroker({
    name: 'Senior Broker',
    archetype: 'arbitrage_sniper',
    tier: 6,
  });
  
  assertEqual(broker.tier, 6);
});

test('BA-038', 'Decision quantity affected by scarring', () => {
  BrokerAIService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  NewsVolatilityService.resetEngine();
  
  const broker = BrokerAIService.createBroker({
    name: 'Scarred Broker',
    archetype: 'momentum_chaser',
    capital: 100000,
  });
  
  const obs = BrokerAIService.observeMarket('EQc:MRVL');
  const decisionBefore = BrokerAIService.decideAction(broker, obs);
  
  BrokerAIService.applyCrisisScarring(broker.id, 1.0, 0.5);
  
  const scarredBroker = BrokerAIService.getBroker(broker.id)!;
  const decisionAfter = BrokerAIService.decideAction(scarredBroker, obs);
  
  assertTrue(decisionAfter.quantity <= decisionBefore.quantity);
});

test('BA-039', 'Reset engine clears all data', () => {
  BrokerAIService.resetEngine();
  
  BrokerAIService.createBroker({ name: 'Test', archetype: 'panic_seller' });
  
  BrokerAIService.resetEngine();
  
  const stats = BrokerAIService.getMarketPopulationStats();
  assertEqual(stats.totalBrokers, 0);
});

test('BA-040', 'Decision includes rationale', () => {
  BrokerAIService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  NewsVolatilityService.resetEngine();
  
  const broker = BrokerAIService.createBroker({
    name: 'Rationale Test',
    archetype: 'value_accumulator',
  });
  
  const obs = BrokerAIService.observeMarket('EQc:TEST');
  const decision = BrokerAIService.decideAction(broker, obs);
  
  assertTrue(decision.rationale.length > 0);
  assertTrue(decision.confidence >= 0 && decision.confidence <= 1);
});

export function runBrokerAITests(): { passed: number; failed: number; results: TestResult[] } {
  BrokerAIService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  NewsVolatilityService.resetEngine();
  
  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  
  console.log(`\n=== AI BROKER ADVERSARIES TESTS ===`);
  console.log(`Passed: ${passed}/${results.length}`);
  console.log(`Failed: ${failed}/${results.length}`);
  
  if (failed > 0) {
    console.log('\nFailed tests:');
    results.filter(r => !r.passed).forEach(r => {
      console.log(`  ${r.id}: ${r.name}`);
      console.log(`    Error: ${r.error}`);
    });
  }
  
  return { passed, failed, results };
}

if (require.main === module) {
  runBrokerAITests();
}
