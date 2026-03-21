/**
 * NEWS → VOLATILITY SERVICE - ACCEPTANCE TESTS
 * 
 * Tests for:
 * - News classification (scope, type, credibility, surprise, sentiment)
 * - Volatility injection formula
 * - Cross-asset propagation (root=100%, character=70%, team=50%, publisher=30%)
 * - Volatility decay curves
 */

import {
  NewsVolatilityService,
  NewsClassification,
  NewsItem,
} from '../../services/pricing/newsVolatilityService';
import { AssetClass } from '../../services/ticker/tickerGrammarService';
import { LiquidityDecayEngine } from '../../services/pricing/liquidityDecayEngine';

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

function assertApproxEqual(actual: number, expected: number, tolerance: number = 0.01, msg?: string): void {
  if (Math.abs(actual - expected) > tolerance) {
    throw new Error(`${msg || 'Assertion failed'}: expected ~${expected}, got ${actual}`);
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

test('NV-001', 'Base impact for earnings is 0.10', () => {
  const impact = NewsVolatilityService.getBaseImpact('earnings');
  assertEqual(impact, 0.10);
});

test('NV-002', 'Base impact for editorial is 0.20', () => {
  const impact = NewsVolatilityService.getBaseImpact('editorial');
  assertEqual(impact, 0.20);
});

test('NV-003', 'Base impact for legal is 0.35', () => {
  const impact = NewsVolatilityService.getBaseImpact('legal');
  assertEqual(impact, 0.35);
});

test('NV-004', 'Base impact for death is 0.50', () => {
  const impact = NewsVolatilityService.getBaseImpact('death');
  assertEqual(impact, 0.50);
});

test('NV-005', 'Base impact for merger is 0.45', () => {
  const impact = NewsVolatilityService.getBaseImpact('merger');
  assertEqual(impact, 0.45);
});

test('NV-006', 'Base impact for retcon is 0.40', () => {
  const impact = NewsVolatilityService.getBaseImpact('retcon');
  assertEqual(impact, 0.40);
});

test('NV-007', 'Credibility Tier 1 multiplier is 1.0', () => {
  const mult = NewsVolatilityService.getCredibilityMultiplier(1);
  assertEqual(mult, 1.0);
});

test('NV-008', 'Credibility Tier 2 multiplier is 0.7', () => {
  const mult = NewsVolatilityService.getCredibilityMultiplier(2);
  assertEqual(mult, 0.7);
});

test('NV-009', 'Credibility Tier 3 multiplier is 0.4', () => {
  const mult = NewsVolatilityService.getCredibilityMultiplier(3);
  assertEqual(mult, 0.4);
});

test('NV-010', 'Surprise expected multiplier is 0.6', () => {
  const mult = NewsVolatilityService.getSurpriseMultiplier('expected');
  assertEqual(mult, 0.6);
});

test('NV-011', 'Surprise mixed multiplier is 1.0', () => {
  const mult = NewsVolatilityService.getSurpriseMultiplier('mixed');
  assertEqual(mult, 1.0);
});

test('NV-012', 'Surprise shock multiplier is 1.4', () => {
  const mult = NewsVolatilityService.getSurpriseMultiplier('shock');
  assertEqual(mult, 1.4);
});

test('NV-013', 'Scope single multiplier is 1.0', () => {
  const mult = NewsVolatilityService.getScopeMultiplier('single');
  assertEqual(mult, 1.0);
});

test('NV-014', 'Scope basket multiplier is 0.8', () => {
  const mult = NewsVolatilityService.getScopeMultiplier('basket');
  assertEqual(mult, 0.8);
});

test('NV-015', 'Scope market multiplier is 0.5', () => {
  const mult = NewsVolatilityService.getScopeMultiplier('market');
  assertEqual(mult, 0.5);
});

test('NV-016', 'Propagation same_root is 100%', () => {
  const factor = NewsVolatilityService.getPropagationFactor('same_root');
  assertEqual(factor, 1.00);
});

test('NV-017', 'Propagation same_character is 70%', () => {
  const factor = NewsVolatilityService.getPropagationFactor('same_character');
  assertEqual(factor, 0.70);
});

test('NV-018', 'Propagation same_team is 50%', () => {
  const factor = NewsVolatilityService.getPropagationFactor('same_team');
  assertEqual(factor, 0.50);
});

test('NV-019', 'Propagation same_publisher is 30%', () => {
  const factor = NewsVolatilityService.getPropagationFactor('same_publisher');
  assertEqual(factor, 0.30);
});

test('NV-020', 'Propagation market_wide is 15%', () => {
  const factor = NewsVolatilityService.getPropagationFactor('market_wide');
  assertEqual(factor, 0.15);
});

test('NV-021', 'Volatility decay half-life EQ is 3 hours', () => {
  const halfLife = NewsVolatilityService.getVolatilityDecayHalfLife(AssetClass.EQ);
  assertEqual(halfLife, 3);
});

test('NV-022', 'Volatility decay half-life OP is 1 hour', () => {
  const halfLife = NewsVolatilityService.getVolatilityDecayHalfLife(AssetClass.OP);
  assertEqual(halfLife, 1);
});

test('NV-023', 'Volatility decay half-life BD is 6 hours', () => {
  const halfLife = NewsVolatilityService.getVolatilityDecayHalfLife(AssetClass.BD);
  assertEqual(halfLife, 6);
});

test('NV-024', 'Volatility decay at 0 hours is 1.0', () => {
  const decay = NewsVolatilityService.calculateVolatilityDecay(0, AssetClass.EQ);
  assertEqual(decay, 1.0);
});

test('NV-025', 'Volatility decay at half-life is 0.5', () => {
  const decay = NewsVolatilityService.calculateVolatilityDecay(3, AssetClass.EQ);
  assertApproxEqual(decay, 0.5, 0.001);
});

test('NV-026', 'Raw volatility injection formula works', () => {
  const classification: NewsClassification = {
    scope: 'single',
    type: 'death',
    credibility: 1,
    surprise: 'shock',
    sentiment: 'negative',
  };
  
  const raw = NewsVolatilityService.calculateRawVolatilityInjection(classification);
  const expected = 0.50 * 1.0 * 1.4 * 1.0;
  assertApproxEqual(raw, expected, 0.001);
});

test('NV-027', 'Lower credibility reduces volatility', () => {
  const tier1: NewsClassification = {
    scope: 'single',
    type: 'legal',
    credibility: 1,
    surprise: 'mixed',
    sentiment: 'negative',
  };
  
  const tier3: NewsClassification = {
    scope: 'single',
    type: 'legal',
    credibility: 3,
    surprise: 'mixed',
    sentiment: 'negative',
  };
  
  const vol1 = NewsVolatilityService.calculateRawVolatilityInjection(tier1);
  const vol3 = NewsVolatilityService.calculateRawVolatilityInjection(tier3);
  
  assertTrue(vol3 < vol1, 'Tier 3 should have less impact');
});

test('NV-028', 'Inject news creates primary injection', () => {
  NewsVolatilityService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  const result = NewsVolatilityService.injectNews({
    headline: 'Spider-Man creator passes away',
    classification: {
      scope: 'single',
      type: 'death',
      credibility: 1,
      surprise: 'shock',
      sentiment: 'negative',
    },
    primaryTicker: 'NC:SPDRM',
    relatedTickers: [],
    publishedAt: new Date(),
    source: 'Marvel News',
  });
  
  assertNotNull(result.newsId);
  assertEqual(result.primaryInjection.ticker, 'NC:SPDRM');
  assertTrue(result.primaryInjection.deltaVolatility > 0);
});

test('NV-029', 'Inject news creates propagations', () => {
  NewsVolatilityService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  const result = NewsVolatilityService.injectNews({
    headline: 'Marvel announces major crossover',
    classification: {
      scope: 'basket',
      type: 'merger',
      credibility: 1,
      surprise: 'mixed',
      sentiment: 'positive',
    },
    primaryTicker: 'EQc:MRVL',
    relatedTickers: ['EQc:SPDRM', 'EQc:XMEN', 'EQc:AVNGR'],
    publishedAt: new Date(),
    source: 'Marvel News',
  });
  
  assertEqual(result.propagations.length, 3);
});

test('NV-030', 'Propagated volatility is reduced', () => {
  NewsVolatilityService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  const result = NewsVolatilityService.injectNews({
    headline: 'Marvel stock surge',
    classification: {
      scope: 'single',
      type: 'earnings',
      credibility: 1,
      surprise: 'shock',
      sentiment: 'positive',
    },
    primaryTicker: 'EQc:MRVL',
    relatedTickers: ['EQc:DC'],
    publishedAt: new Date(),
    source: 'Financial Times',
  });
  
  const primaryVol = result.primaryInjection.deltaVolatility;
  const propagatedVol = result.propagations[0].deltaVolatility;
  
  assertTrue(propagatedVol < primaryVol, 'Propagated should be less than primary');
});

test('NV-031', 'Get current volatility works', () => {
  NewsVolatilityService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  NewsVolatilityService.injectNews({
    headline: 'Breaking news',
    classification: {
      scope: 'single',
      type: 'legal',
      credibility: 1,
      surprise: 'shock',
      sentiment: 'negative',
    },
    primaryTicker: 'EQc:MRVL',
    relatedTickers: [],
    publishedAt: new Date(),
    source: 'News',
  });
  
  const vol = NewsVolatilityService.getCurrentVolatility('EQc:MRVL');
  assertTrue(vol > 0, 'Should have volatility');
});

test('NV-032', 'Volatility decays over time', () => {
  NewsVolatilityService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  const now = new Date();
  
  NewsVolatilityService.injectNews({
    headline: 'Test news',
    classification: {
      scope: 'single',
      type: 'editorial',
      credibility: 1,
      surprise: 'mixed',
      sentiment: 'neutral',
    },
    primaryTicker: 'EQc:TEST',
    relatedTickers: [],
    publishedAt: now,
    source: 'Test',
  });
  
  const volNow = NewsVolatilityService.getCurrentVolatility('EQc:TEST', now);
  const volLater = NewsVolatilityService.getCurrentVolatility(
    'EQc:TEST',
    new Date(now.getTime() + 3 * 60 * 60 * 1000)
  );
  
  assertTrue(volLater < volNow, 'Volatility should decay');
  assertApproxEqual(volLater / volNow, 0.5, 0.05);
});

test('NV-033', 'Get active injections filters expired', () => {
  NewsVolatilityService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  const now = new Date();
  
  NewsVolatilityService.injectNews({
    headline: 'Fresh news',
    classification: {
      scope: 'single',
      type: 'earnings',
      credibility: 1,
      surprise: 'expected',
      sentiment: 'positive',
    },
    primaryTicker: 'EQc:FRESH',
    relatedTickers: [],
    publishedAt: now,
    source: 'Test',
  });
  
  const active = NewsVolatilityService.getActiveInjections('EQc:FRESH', now);
  assertEqual(active.length, 1);
});

test('NV-034', 'Cleanup removes expired injections', () => {
  NewsVolatilityService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  const now = new Date();
  
  NewsVolatilityService.injectNews({
    headline: 'Old news',
    classification: {
      scope: 'single',
      type: 'earnings',
      credibility: 1,
      surprise: 'expected',
      sentiment: 'positive',
    },
    primaryTicker: 'EQc:OLD',
    relatedTickers: [],
    publishedAt: now,
    source: 'Test',
  });
  
  const farFuture = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const cleaned = NewsVolatilityService.cleanupExpiredInjections(farFuture);
  
  assertTrue(cleaned > 0, 'Should have cleaned something');
});

test('NV-035', 'Get news item retrieves stored news', () => {
  NewsVolatilityService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  const result = NewsVolatilityService.injectNews({
    headline: 'Retrievable news',
    classification: {
      scope: 'single',
      type: 'editorial',
      credibility: 2,
      surprise: 'mixed',
      sentiment: 'neutral',
    },
    primaryTicker: 'EQc:MRVL',
    relatedTickers: [],
    publishedAt: new Date(),
    source: 'Test',
  });
  
  const news = NewsVolatilityService.getNewsItem(result.newsId);
  assertNotNull(news);
  assertEqual(news.headline, 'Retrievable news');
});

test('NV-036', 'Get recent news returns sorted list', () => {
  NewsVolatilityService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  const now = new Date();
  const earlier = new Date(now.getTime() - 60000);
  
  NewsVolatilityService.injectNews({
    headline: 'First',
    classification: { scope: 'single', type: 'earnings', credibility: 1, surprise: 'expected', sentiment: 'neutral' },
    primaryTicker: 'EQc:A',
    relatedTickers: [],
    publishedAt: earlier,
    source: 'Test',
  });
  
  NewsVolatilityService.injectNews({
    headline: 'Second',
    classification: { scope: 'single', type: 'earnings', credibility: 1, surprise: 'expected', sentiment: 'neutral' },
    primaryTicker: 'EQc:B',
    relatedTickers: [],
    publishedAt: now,
    source: 'Test',
  });
  
  const recent = NewsVolatilityService.getRecentNews(5);
  assertEqual(recent.length, 2);
  assertEqual(recent[0].headline, 'Second');
});

test('NV-037', 'Prevent duplicate headlines works', () => {
  NewsVolatilityService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  NewsVolatilityService.injectNews({
    headline: 'Unique headline',
    classification: { scope: 'single', type: 'earnings', credibility: 1, surprise: 'expected', sentiment: 'neutral' },
    primaryTicker: 'EQc:TEST',
    relatedTickers: [],
    publishedAt: new Date(),
    source: 'Test',
  });
  
  const isDupe = NewsVolatilityService.preventDuplicateHeadlines('Unique headline', 60);
  assertTrue(isDupe, 'Should detect duplicate');
  
  const isNew = NewsVolatilityService.preventDuplicateHeadlines('Different headline', 60);
  assertTrue(!isNew, 'Should not be duplicate');
});

test('NV-038', 'Volatility stats are accurate', () => {
  NewsVolatilityService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  NewsVolatilityService.injectNews({
    headline: 'Stats test',
    classification: { scope: 'single', type: 'legal', credibility: 1, surprise: 'shock', sentiment: 'negative' },
    primaryTicker: 'EQc:STATS',
    relatedTickers: ['EQc:RELATED'],
    publishedAt: new Date(),
    source: 'Test',
  });
  
  const stats = NewsVolatilityService.getVolatilityStats();
  assertTrue(stats.tickersWithVolatility >= 2);
  assertTrue(stats.totalActiveInjections >= 2);
  assertEqual(stats.newsItemCount, 1);
});

test('NV-039', 'Calculate propagation targets works', () => {
  const targets = NewsVolatilityService.calculatePropagationTargets(
    'EQc:MRVL',
    ['EQc:SPDRM', 'EQc:DC', 'EQc:XMEN']
  );
  
  assertEqual(targets.length, 3);
  assertTrue(targets[0].propagationFactor >= targets[1].propagationFactor);
});

test('NV-040', 'Get news for ticker returns related news', () => {
  NewsVolatilityService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  NewsVolatilityService.injectNews({
    headline: 'Marvel news',
    classification: { scope: 'single', type: 'editorial', credibility: 1, surprise: 'mixed', sentiment: 'positive' },
    primaryTicker: 'EQc:MRVL',
    relatedTickers: [],
    publishedAt: new Date(),
    source: 'Test',
  });
  
  const news = NewsVolatilityService.getNewsForTicker('EQc:MRVL');
  assertEqual(news.length, 1);
  assertEqual(news[0].headline, 'Marvel news');
});

export function runNewsVolatilityTests(): { passed: number; failed: number; results: TestResult[] } {
  NewsVolatilityService.resetEngine();
  LiquidityDecayEngine.resetEngine();
  
  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  
  console.log(`\n=== NEWS VOLATILITY TESTS ===`);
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
  runNewsVolatilityTests();
}
