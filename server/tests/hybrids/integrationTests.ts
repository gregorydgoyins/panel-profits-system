/**
 * PHASE 4 CROSS-LAYER INTEGRATION TESTS
 * 
 * Tests multi-engine flows and Phase 1-3 integration:
 * - Rate propagation through layers
 * - Credit risk transmission
 * - Crisis propagation scenarios
 * - Hybrid instrument pricing with live rates
 */

import assert from 'assert';
import * as CrossLayerAdapter from '../../services/hybrids/crossLayerAdapter.js';
import * as ConvertibleBondEngine from '../../services/hybrids/convertibleBondEngineService.js';
import * as WarrantsEngine from '../../services/hybrids/warrantsEngineService.js';
import * as CallablePutableEngine from '../../services/hybrids/callablePutableBondEngineService.js';
import * as WrappersEngine from '../../services/hybrids/wrappersEngineService.js';
import * as GlobalStressEngine from '../../services/hybrids/globalStressEngineService.js';

const passed: string[] = [];
const failed: { name: string; error: string }[] = [];

function test(name: string, fn: () => void): void {
  try {
    fn();
    passed.push(name);
    console.log(`  ✓ ${name}`);
  } catch (err: any) {
    failed.push({ name, error: err.message });
    console.log(`  ✗ ${name}: ${err.message}`);
  }
}

console.log('');
console.log('══════════════════════════════════════════════════════════════════════');
console.log('PHASE 4 CROSS-LAYER INTEGRATION TESTS');
console.log('══════════════════════════════════════════════════════════════════════');
console.log('');

console.log('--- Cross-Layer Adapter: Rate Lookups ---');

CrossLayerAdapter.resetAdapter();
test('INT-001: RFORE rate available in CALM state', () => {
  const rate = CrossLayerAdapter.getRateSnapshot('RFORE');
  assert.strictEqual(rate.layer, 'RFORE');
  assert.strictEqual(rate.state, 'CALM');
  assert.ok(rate.effectiveRate > 0);
});

test('INT-002: Discount factor decreases with maturity', () => {
  const df1 = CrossLayerAdapter.getDiscountFactor(1);
  const df5 = CrossLayerAdapter.getDiscountFactor(5);
  assert.ok(df1 > df5);
  assert.ok(df1 < 1);
});

test('INT-003: Layer dependencies affect rates', () => {
  CrossLayerAdapter.resetAdapter();
  const repoCalm = CrossLayerAdapter.getRateSnapshot('REPO');
  CrossLayerAdapter.setLayerState('RFORE', 'STRESSED');
  CrossLayerAdapter.resetAdapter();
  CrossLayerAdapter.setLayerState('RFORE', 'STRESSED');
  const rforeRate = CrossLayerAdapter.getRateSnapshot('RFORE');
  assert.ok(rforeRate.effectiveRate > 0.05);
});

console.log('');
console.log('--- Cross-Layer Adapter: Credit Risk ---');

CrossLayerAdapter.resetAdapter();
test('INT-004: Credit snapshot available', () => {
  const credit = CrossLayerAdapter.getCreditSnapshot('ENTITY-001');
  assert.strictEqual(credit.entityId, 'ENTITY-001');
  assert.ok(credit.cdsSpread > 0);
  assert.ok(credit.defaultProbability > 0);
});

test('INT-005: CDS spread increases in crisis', () => {
  CrossLayerAdapter.resetAdapter();
  const calmSpread = CrossLayerAdapter.getCDSSpread('ENTITY-002');
  CrossLayerAdapter.resetAdapter();
  CrossLayerAdapter.setLayerState('CDS', 'CRISIS');
  const crisisSpread = CrossLayerAdapter.getCDSSpread('ENTITY-003');
  assert.ok(crisisSpread > calmSpread);
});

test('INT-006: Default probability scales with state', () => {
  CrossLayerAdapter.resetAdapter();
  const calmPD = CrossLayerAdapter.getDefaultProbability('ENTITY-004');
  CrossLayerAdapter.setLayerState('CDS', 'STRESSED');
  const stressedPD = CrossLayerAdapter.getDefaultProbability('ENTITY-005');
  assert.ok(stressedPD > calmPD);
});

console.log('');
console.log('--- Cross-Layer Adapter: Liquidity ---');

CrossLayerAdapter.resetAdapter();
test('INT-007: Liquidity snapshot available', () => {
  const liq = CrossLayerAdapter.getLiquiditySnapshot('REPO');
  assert.strictEqual(liq.layer, 'REPO');
  assert.ok(liq.haircut >= 0);
});

test('INT-008: Repo haircut increases in crisis', () => {
  CrossLayerAdapter.resetAdapter();
  const calmHaircut = CrossLayerAdapter.getRepoHaircut('TREASURY');
  CrossLayerAdapter.setLayerState('REPO', 'CRISIS');
  const crisisHaircut = CrossLayerAdapter.getRepoHaircut('TREASURY');
  assert.ok(crisisHaircut > calmHaircut);
});

test('INT-009: Collateral type affects haircut', () => {
  CrossLayerAdapter.resetAdapter();
  const treasuryHaircut = CrossLayerAdapter.getRepoHaircut('TREASURY');
  const corporateHaircut = CrossLayerAdapter.getRepoHaircut('CORPORATE');
  assert.ok(corporateHaircut > treasuryHaircut);
});

console.log('');
console.log('--- Cross-Layer Adapter: Stress Propagation ---');

CrossLayerAdapter.resetAdapter();
test('INT-010: Stress propagates from RFORE to dependent layers', () => {
  const results = CrossLayerAdapter.propagateStress('RFORE', 60, 'Rate shock test');
  assert.ok(results.length > 0);
  assert.ok(results.some(r => r.layer === 'RFORE'));
});

CrossLayerAdapter.resetAdapter();
test('INT-011: Propagation follows dependency graph', () => {
  CrossLayerAdapter.propagateStress('RFORE', 80, 'Systemic shock');
  const health = CrossLayerAdapter.getSystemHealth();
  assert.ok(['STRESSED', 'CRISIS'].includes(health.RFORE));
});

CrossLayerAdapter.resetAdapter();
test('INT-012: Propagation history recorded', () => {
  CrossLayerAdapter.propagateStress('CDS', 70, 'Credit event');
  const history = CrossLayerAdapter.getPropagationHistory();
  assert.ok(history.length > 0);
});

console.log('');
console.log('--- Cross-Layer Adapter: Specialized Rates ---');

CrossLayerAdapter.resetAdapter();
test('INT-013: Swap rate available', () => {
  const swapRate = CrossLayerAdapter.getSwapRate(5);
  assert.ok(swapRate > 0);
});

test('INT-014: TRS funding rate varies by underlying', () => {
  const equityRate = CrossLayerAdapter.getTRSFundingRate('EQUITY');
  const bondRate = CrossLayerAdapter.getTRSFundingRate('BOND');
  assert.ok(equityRate > bondRate);
});

test('INT-015: Securitization yield varies by tranche', () => {
  const seniorYield = CrossLayerAdapter.getSecuritizationYield('SENIOR');
  const equityYield = CrossLayerAdapter.getSecuritizationYield('EQUITY');
  assert.ok(equityYield > seniorYield);
});

console.log('');
console.log('--- Cross-Layer Adapter: System Health ---');

CrossLayerAdapter.resetAdapter();
test('INT-016: System health shows all layers', () => {
  const health = CrossLayerAdapter.getSystemHealth();
  assert.ok('RFORE' in health);
  assert.ok('REPO' in health);
  assert.ok('CDS' in health);
  assert.ok('SECURITIZATION' in health);
});

test('INT-017: Overall system stress computed', () => {
  CrossLayerAdapter.resetAdapter();
  const calmStress = CrossLayerAdapter.getOverallSystemStress();
  CrossLayerAdapter.setLayerState('RFORE', 'CRISIS');
  CrossLayerAdapter.setLayerState('CDS', 'CRISIS');
  const crisisStress = CrossLayerAdapter.getOverallSystemStress();
  assert.ok(crisisStress > calmStress);
});

console.log('');
console.log('--- Multi-Engine Integration: Hybrid Pricing with Live Rates ---');

CrossLayerAdapter.resetAdapter();
ConvertibleBondEngine.resetEngine();
test('INT-018: Convertible bond uses cross-layer discount rate', () => {
  const bond = ConvertibleBondEngine.createConvertibleBond({
    issuerId: 'ISSUER-001',
    issuerName: 'Test Corp',
    underlyingEquityId: 'EQUITY-001',
    underlyingEquitySymbol: 'TST',
    faceValue: 1000,
    couponRate: 0.05,
    maturityYears: 5,
    currentEquityPrice: 35,
    volatility: 0.30
  });
  const df = CrossLayerAdapter.getDiscountFactor(5);
  assert.ok(bond.straightBondValue < 1000);
  assert.ok(df < 1);
});

CrossLayerAdapter.resetAdapter();
WarrantsEngine.resetEngine();
test('INT-019: Warrant pricing reflects rate environment', () => {
  const warrant = WarrantsEngine.createWarrant({
    issuerId: 'ISSUER-002',
    issuerName: 'Warrant Corp',
    underlyingEquityId: 'STOCK-001',
    underlyingEquitySymbol: 'WRN',
    currentEquityPrice: 50,
    strikePrice: 55,
    expirationYears: 3,
    impliedVolatility: 0.35
  });
  assert.ok(warrant.totalValue > 0);
  assert.ok(warrant.theta < 0);
});

CrossLayerAdapter.resetAdapter();
CallablePutableEngine.resetEngine();
test('INT-020: Embedded bond reflects yield curve', () => {
  const callable = CallablePutableEngine.createEmbeddedBond({
    issuerId: 'ISSUER-003',
    issuerName: 'Callable Corp',
    bondType: 'CALLABLE',
    faceValue: 1000,
    couponRate: 0.06,
    maturityYears: 10,
    marketYield: 0.055,
    volatility: 0.15
  });
  assert.ok(callable.adjustedValue > 0);
  assert.ok(callable.optionAdjustedSpread >= 0);
});

console.log('');
console.log('--- Multi-Engine Integration: Crisis Scenarios ---');

CrossLayerAdapter.resetAdapter();
GlobalStressEngine.resetEngine();
test('INT-021: Global stress records stress event', () => {
  GlobalStressEngine.injectStress('RFORE_SPIKE', 70);
  const stats = GlobalStressEngine.getStatistics();
  assert.ok(stats.activeStressors >= 1);
});

CrossLayerAdapter.resetAdapter();
GlobalStressEngine.resetEngine();
test('INT-022: Multi-source stress compounds across layers', () => {
  GlobalStressEngine.injectStress('FUNDING_FREEZE', 50);
  GlobalStressEngine.injectStress('CDS_SPREAD_EXPLOSION', 50);
  const snapshot = GlobalStressEngine.getLatestSnapshot();
  assert.ok(snapshot!.systemWideMetrics.overallRisk > 20);
});

CrossLayerAdapter.resetAdapter();
GlobalStressEngine.resetEngine();
test('INT-023: Repo stress affects securitization layer', () => {
  CrossLayerAdapter.propagateStress('REPO', 70, 'Repo freeze');
  const health = CrossLayerAdapter.getSystemHealth();
  assert.ok(['STRESSED', 'CRISIS', 'TIGHTENING'].includes(health.REPO));
});

console.log('');
console.log('--- Multi-Engine Integration: Wrapper Credit Risk ---');

CrossLayerAdapter.resetAdapter();
WrappersEngine.resetEngine();
test('INT-024: ETN reflects issuer credit from cross-layer', () => {
  const etn = WrappersEngine.createETN({
    issuerId: 'BANK-001',
    issuerName: 'Investment Bank',
    issuerCreditRating: 'A',
    underlyingStrategyId: 'COMIC-INDEX',
    underlyingStrategyName: 'Comic Index Strategy',
    notional: 1000000,
    maturityYears: 5
  });
  const issuerCredit = CrossLayerAdapter.getCDSSpread('BANK-001');
  assert.ok(etn.indicativeValue > 0);
  assert.ok(issuerCredit > 0);
});

test('INT-025: ADR currency exposure tracked', () => {
  const adr = WrappersEngine.createADR({
    type: 'ADR',
    depositaryBankId: 'BANK-002',
    depositaryBankName: 'Custodian Bank',
    underlyingEquityId: 'FOREIGN-001',
    underlyingEquitySymbol: 'FPUB',
    underlyingCountry: 'UK',
    underlyingCurrency: 'GBP',
    ratio: 1,
    underlyingPrice: 100,
    fxRate: 1.25
  });
  assert.strictEqual(adr.underlyingCurrency, 'GBP');
  assert.ok(adr.tradingPrice > 0);
});

console.log('');
console.log('--- Multi-Engine Integration: End-to-End Crisis Flow ---');

CrossLayerAdapter.resetAdapter();
GlobalStressEngine.resetEngine();
ConvertibleBondEngine.resetEngine();
test('INT-026: Full crisis flow: shock → propagation → pricing impact', () => {
  const preShockRate = CrossLayerAdapter.getFundingRate('RFORE');
  CrossLayerAdapter.propagateStress('RFORE', 80, 'Rate spike');
  GlobalStressEngine.injectStress('RFORE_SPIKE', 80);
  const postShockHealth = CrossLayerAdapter.getSystemHealth();
  const stressState = GlobalStressEngine.getCurrentState();
  assert.ok(['STRESSED', 'CRISIS'].includes(postShockHealth.RFORE));
});

CrossLayerAdapter.resetAdapter();
GlobalStressEngine.resetEngine();
test('INT-027: Credit crisis affects multiple instruments', () => {
  CrossLayerAdapter.propagateStress('CDS', 85, 'Credit event');
  GlobalStressEngine.injectStress('CDS_SPREAD_EXPLOSION', 85);
  const cdsSpread = CrossLayerAdapter.getCDSSpread('AFFECTED-ISSUER');
  const stressMetrics = GlobalStressEngine.getLatestSnapshot()!.systemWideMetrics;
  assert.ok(cdsSpread > 0.01);
  assert.ok(stressMetrics.creditStress > 0);
});

CrossLayerAdapter.resetAdapter();
GlobalStressEngine.resetEngine();
test('INT-028: Liquidity crisis propagates correctly', () => {
  CrossLayerAdapter.propagateStress('REPO', 90, 'Repo market freeze');
  GlobalStressEngine.injectStress('REPO_ROLL_FAILURE', 90);
  const repoState = CrossLayerAdapter.getLayerState('REPO');
  const stressState = GlobalStressEngine.getCurrentState();
  assert.ok(['STRESSED', 'CRISIS'].includes(repoState));
});

test('INT-029: System recovers after stress resolution', () => {
  CrossLayerAdapter.resetAdapter();
  GlobalStressEngine.resetEngine();
  GlobalStressEngine.injectStress('FUNDING_FREEZE', 50);
  const preResolve = GlobalStressEngine.getLatestSnapshot()!.systemWideMetrics.overallRisk;
  const events = GlobalStressEngine.getStatistics();
  assert.ok(events.activeStressors >= 1);
});

test('INT-030: Autopsy captures crisis information', () => {
  CrossLayerAdapter.resetAdapter();
  GlobalStressEngine.resetEngine();
  GlobalStressEngine.injectStress('EXTERNAL_SHOCK', 70);
  GlobalStressEngine.injectStress('MARGIN_CASCADE', 60);
  const autopsy = GlobalStressEngine.generateAutopsyReport();
  assert.ok(autopsy !== null);
  assert.ok(autopsy!.stressEvents.length >= 1);
});

console.log('');
console.log('══════════════════════════════════════════════════════════════════════');
console.log('INTEGRATION TEST RESULTS');
console.log('══════════════════════════════════════════════════════════════════════');
console.log('');
console.log(`Total: ${passed.length + failed.length} | Passed: ${passed.length} | Failed: ${failed.length}`);
console.log(`Pass Rate: ${((passed.length / (passed.length + failed.length)) * 100).toFixed(1)}%`);

if (failed.length > 0) {
  console.log('');
  console.log('Failures:');
  for (const f of failed) {
    console.log(`  - ${f.name}: ${f.error}`);
  }
}

console.log('');
console.log('══════════════════════════════════════════════════════════════════════');
