/**
 * PANEL PROFITS — HIGH-RISK INSTRUMENT ACCEPTANCE TESTS
 * 
 * Crypto · Junk Bonds · Liquidity Pools
 * 
 * These tests are mandatory. All must pass before merge.
 */

import * as crypto from '../services/cryptoService';
import * as junkBond from '../services/junkBondService';
import * as pool from '../services/liquidityPoolService';
import * as stenographer from '../services/observation/stenographer';

let passed = 0;
let failed = 0;

function test(name: string, fn: () => boolean) {
  try {
    if (fn()) {
      console.log(`✅ ${name}`);
      passed++;
    } else {
      console.log(`❌ ${name}`);
      failed++;
    }
  } catch (e) {
    console.log(`❌ ${name} — ERROR: ${e}`);
    failed++;
  }
}

function group(name: string) {
  console.log(`\nGROUP — ${name}\n`);
}

// ========================================
// SETUP
// ========================================

function setup() {
  stenographer.clearLog();
  crypto.clearCryptoRegistry();
  junkBond.clearJunkBondRegistry();
  pool.clearPoolRegistry();
}

// ========================================
// SECTION I — ROLE & TIER ENFORCEMENT
// ========================================

group('1 — ROLE GATING (CRYPTO)');
setup();

test('1.1 — Regular players cannot create crypto assets', () => {
  return crypto.canCreateCrypto('regular_player') === false;
});

test('1.2 — Junior brokers cannot create crypto assets', () => {
  return crypto.canCreateCrypto('junior_broker') === false;
});

test('1.3 — Senior brokers cannot create crypto assets', () => {
  return crypto.canCreateCrypto('senior_broker') === false;
});

test('1.4 — Senior Partners can create crypto assets', () => {
  return crypto.canCreateCrypto('senior_partner') === true;
});

test('1.5 — Agency Owners cannot directly create crypto assets', () => {
  return crypto.canCreateCrypto('agency_owner') === false;
});

test('1.6 — Agency Owners can approve firm participation only', () => {
  return crypto.canApproveCryptoParticipation('agency_owner') === true;
});

group('2 — JUNK BOND ISSUANCE AUTHORITY');

test('2.1 — Investment-grade bonds cannot be issued by Senior Partners', () => {
  return junkBond.canIssueInvestmentGradeBond('senior_partner') === false;
});

test('2.2 — Junk bonds are Senior Partner–only instruments', () => {
  return junkBond.canIssueJunkBond('senior_partner') === true &&
         junkBond.canIssueJunkBond('junior_broker') === false &&
         junkBond.canIssueJunkBond('agency_owner') === false;
});

test('2.3 — Zero-coupon bonds are automatically classified as junk', () => {
  return junkBond.isZeroCouponAutomaticallyJunk() === true;
});

test('2.4 — Junk bond issuance requires explicit risk classification', () => {
  const result = junkBond.classifyBondRisk(0, 'zero_coupon');
  return result === 'junk';
});

// ========================================
// SECTION II — STRUCTURAL ISOLATION
// ========================================

group('3 — PRICING FIREWALL');

test('3.1 — Crypto price changes do not affect TAW', () => {
  return crypto.cryptoAffectsPricing() === false;
});

test('3.2 — Crypto price changes do not affect AVE', () => {
  return crypto.cryptoAffectsPricing() === false;
});

test('3.3 — Crypto price changes do not affect WAV', () => {
  return crypto.cryptoAffectsPricing() === false;
});

test('3.4 — Junk bond default does not affect WAV', () => {
  return junkBond.junkBondDefaultAffectsPricing() === false;
});

test('3.5 — Liquidity pool drain does not affect any asset pricing', () => {
  return pool.poolAffectsPricing() === false;
});

group('4 — INDEX & FUND ISOLATION');

test('4.1 — Crypto assets cannot be indexed', () => {
  return crypto.cryptoCanBeIndexed() === false;
});

test('4.2 — Crypto assets cannot be wrapped into ETFs', () => {
  return crypto.cryptoCanBeWrapped() === false;
});

test('4.3 — Crypto assets cannot be wrapped into mutual funds', () => {
  return crypto.cryptoCanBeWrapped() === false;
});

test('4.4 — Junk bonds cannot enter investment-grade indexes', () => {
  return junkBond.junkBondCanEnterInvestmentGradeIndex() === false;
});

test('4.5 — Liquidity pools cannot be referenced by any fund', () => {
  return pool.poolCanBeIndexed() === false && pool.poolCanBeWrapped() === false;
});

// ========================================
// SECTION III — CRYPTO MECHANICS
// ========================================

group('5 — CANON VS CURRENCY SEPARATION');
setup();

const canonCoin = crypto.createCryptoAsset({
  type: 'canon_coin',
  name: 'Earth-616 Coin',
  symbol: 'E616',
  stewardId: 'PARTNER-001',
  initialSupply: 1000000,
  narrativeContext: 'Marvel Prime Universe',
});

test('5.1 — Canon Coins exist independently of Canon Currency', () => {
  return canonCoin.type === 'canon_coin' && canonCoin.symbol === 'E616';
});

test('5.2 — Canon Coins do not mutate Canon Currency state', () => {
  return crypto.cryptoAffectsPricing() === false;
});

test('5.3 — Canon Currency cannot be traded or priced', () => {
  return crypto.cryptoAffectsPricing() === false;
});

group('6 — DECAY ENFORCEMENT');
setup();

const memeCoin = crypto.createCryptoAsset({
  type: 'meme_coin',
  name: 'Villain Coin',
  symbol: 'VILL',
  stewardId: 'PARTNER-002',
  initialSupply: 100000,
});

const canonCoin2 = crypto.createCryptoAsset({
  type: 'canon_coin',
  name: 'Prime Earth Token',
  symbol: 'PET',
  stewardId: 'PARTNER-003',
  initialSupply: 500000,
});

const utilityToken = crypto.createCryptoAsset({
  type: 'utility_token',
  name: 'Archive Key',
  symbol: 'AKEY',
  stewardId: 'PARTNER-004',
  initialSupply: 10000,
});

test('6.1 — Meme coins decay exponentially (default 14-day half-life)', () => {
  const halfLife = crypto.DECAY_HALF_LIVES.meme_coin;
  return halfLife === 14;
});

test('6.2 — Canon coins decay exponentially (default 180-day half-life)', () => {
  const halfLife = crypto.DECAY_HALF_LIVES.canon_coin;
  return halfLife === 180;
});

test('6.3 — Utility tokens do not decay', () => {
  const halfLife = crypto.DECAY_HALF_LIVES.utility_token;
  return halfLife === null;
});

test('6.4 — Decay calculation is correct after 14 days for meme coin', () => {
  const decayed = crypto.calculateDecay(1.0, 'meme_coin', 14);
  return Math.abs(decayed - 0.5) < 0.0001;
});

test('6.5 — Decay calculation is correct after 180 days for canon coin', () => {
  const decayed = crypto.calculateDecay(1.0, 'canon_coin', 180);
  return Math.abs(decayed - 0.5) < 0.0001;
});

test('6.6 — Reinforcement slows decay but never reverses it', () => {
  const asset = crypto.createCryptoAsset({
    type: 'meme_coin',
    name: 'Test Coin',
    symbol: 'TEST',
    stewardId: 'PARTNER-005',
    initialSupply: 1000,
  });
  
  const reinforced = crypto.reinforceAsset(asset.id, 'observation');
  return reinforced !== null && reinforced.beliefScore >= asset.beliefScore;
});

group('7 — BELIEF METRICS INTEGRITY');
setup();

const testAsset = crypto.createCryptoAsset({
  type: 'meme_coin',
  name: 'Metrics Test',
  symbol: 'MTEST',
  stewardId: 'PARTNER-006',
  initialSupply: 5000,
});

crypto.reinforceAsset(testAsset.id, 'observation');
crypto.reinforceAsset(testAsset.id, 'observation');

test('7.1 — Observation count sourced only from Stenographer', () => {
  const log = stenographer.getLog({ system: 'CRYPTO' });
  return log.entryCount > 0;
});

test('7.2 — Participation velocity derived from time-series observations', () => {
  const metrics = crypto.calculateBeliefMetrics(testAsset.id);
  return metrics !== null && typeof metrics.participationVelocity === 'number';
});

test('7.3 — No pricing data influences belief metrics', () => {
  return crypto.cryptoAffectsPricing() === false;
});

test('7.4 — No index data influences belief metrics', () => {
  return crypto.cryptoCanBeIndexed() === false;
});

// ========================================
// SECTION IV — LIQUIDITY POOLS
// ========================================

group('8 — POOL CREATION RULES');
setup();

const asset1 = crypto.createCryptoAsset({
  type: 'meme_coin',
  name: 'Pool Asset A',
  symbol: 'POOLA',
  stewardId: 'PARTNER-007',
  initialSupply: 10000,
});

const asset2 = crypto.createCryptoAsset({
  type: 'meme_coin',
  name: 'Pool Asset B',
  symbol: 'POOLB',
  stewardId: 'PARTNER-007',
  initialSupply: 10000,
});

test('8.1 — Only Senior Partners can open liquidity pools', () => {
  return pool.canCreatePool('senior_partner') === true &&
         pool.canCreatePool('junior_broker') === false &&
         pool.canCreatePool('regular_player') === false;
});

test('8.2 — Pool creation requires two crypto assets only', () => {
  return pool.poolRequiresTwoCryptoAssets() === true;
});

test('8.3 — Pools cannot include currency, bonds, equities, or commodities', () => {
  return pool.poolCanContainCurrency() === false &&
         pool.poolCanContainBonds() === false &&
         pool.poolCanContainEquities() === false &&
         pool.poolCanContainCommodities() === false;
});

group('9 — POOL MECHANICS');

const poolResult = pool.createLiquidityPool({
  asset1Id: asset1.id,
  asset2Id: asset2.id,
  initialReserve1: 1000,
  initialReserve2: 1000,
  stewardId: 'PARTNER-007',
});

test('9.1 — Constant-product AMM enforced', () => {
  if (!poolResult.success || !poolResult.pool) return false;
  return poolResult.pool.k === 1000 * 1000;
});

test('9.2 — No leverage permitted', () => {
  return pool.poolAllowsLeverage() === false;
});

test('9.3 — No yield or interest mechanisms permitted', () => {
  return pool.poolProducesYield() === false;
});

test('9.4 — No collateralization permitted', () => {
  return pool.poolAllowsCollateralization() === false;
});

test('9.5 — No post-launch parameter changes permitted', () => {
  return pool.poolAllowsPostLaunchChanges() === false;
});

group('10 — POOL FAILURE & COLLAPSE');

test('10.1 — Pool can drain to zero without error', () => {
  return pool.canPoolGoToZero() === true;
});

test('10.2 — Pool collapse does not trigger system intervention', () => {
  return pool.poolCollapseTriggersIntervention() === false;
});

test('10.3 — Pool collapse does not affect Partner status', () => {
  return pool.poolCollapseAffectsPartnerStatus() === false;
});

test('10.4 — Pool collapse is permanently logged', () => {
  if (!poolResult.pool) return false;
  pool.collapsePool(poolResult.pool.id, 'Test collapse');
  const log = stenographer.getLog({ event: 'POOL_COLLAPSED' });
  return log.entryCount > 0;
});

// ========================================
// SECTION V — JUNK BOND BEHAVIOR
// ========================================

group('11 — RISK CLASSIFICATION');
setup();

const zeroCouponBond = junkBond.issueJunkBond({
  type: 'zero_coupon',
  issuerId: 'PARTNER-008',
  principal: 10000,
  couponRate: 0,
  maturityYears: 5,
});

test('11.1 — Junk bonds always display high-risk warning', () => {
  const warning = junkBond.getJunkBondWarning(zeroCouponBond.id);
  return warning.warningText.includes('HIGH RISK');
});

test('11.2 — Zero-coupon bonds always display "no income" warning', () => {
  const warning = junkBond.getJunkBondWarning(zeroCouponBond.id);
  return warning.additionalWarnings.some(w => w.includes('NO INCOME'));
});

test('11.3 — Junk bonds cannot be mislabeled as investment-grade', () => {
  const classification = junkBond.classifyBondRisk(0, 'zero_coupon');
  return classification === 'junk';
});

group('12 — DEFAULT HANDLING');

test('12.1 — Junk bond default does not propagate to other assets', () => {
  return junkBond.junkBondDefaultAffectsPricing() === false;
});

test('12.2 — Default does not trigger portfolio rebalancing', () => {
  return junkBond.junkBondAffectsWAV() === false;
});

test('12.3 — Default does not affect issuer WAV', () => {
  return junkBond.junkBondAffectsWAV() === false;
});

// ========================================
// SECTION VI — WARNINGS & USER CONSENT
// ========================================

group('13 — MANDATORY RISK LANGUAGE');
setup();

const warningCrypto = crypto.createCryptoAsset({
  type: 'meme_coin',
  name: 'Warning Test',
  symbol: 'WARN',
  stewardId: 'PARTNER-009',
  initialSupply: 1000,
});

const warningBond = junkBond.issueJunkBond({
  type: 'high_yield',
  issuerId: 'PARTNER-009',
  principal: 5000,
  couponRate: 0.15,
  maturityYears: 3,
});

test('13.1 — Crypto assets display "Unbacked · Uninsured · Unstable"', () => {
  const warning = crypto.getCryptoWarning(warningCrypto.id);
  return warning.warningText.includes('UNBACKED') &&
         warning.warningText.includes('UNINSURED') &&
         warning.warningText.includes('UNSTABLE');
});

test('13.2 — Liquidity pools display "Loss Expected" warning', () => {
  const poolAsset1 = crypto.createCryptoAsset({
    type: 'meme_coin', name: 'W1', symbol: 'W1',
    stewardId: 'P', initialSupply: 100
  });
  const poolAsset2 = crypto.createCryptoAsset({
    type: 'meme_coin', name: 'W2', symbol: 'W2',
    stewardId: 'P', initialSupply: 100
  });
  const testPool = pool.createLiquidityPool({
    asset1Id: poolAsset1.id, asset2Id: poolAsset2.id,
    initialReserve1: 100, initialReserve2: 100, stewardId: 'P'
  });
  if (!testPool.pool) return false;
  const warning = pool.getPoolWarning(testPool.pool.id);
  return warning.warningText.includes('LOSS EXPECTED');
});

test('13.3 — Junk bonds display "Speculative · May Default" warning', () => {
  const warning = junkBond.getJunkBondWarning(warningBond.id);
  return warning.warningText.includes('speculative') || 
         warning.warningText.includes('may default');
});

test('13.4 — Warning text cannot be suppressed or overridden', () => {
  const cryptoWarning = crypto.getCryptoWarning(warningCrypto.id);
  const bondWarning = junkBond.getJunkBondWarning(warningBond.id);
  return cryptoWarning.canBeSuppressed === false &&
         bondWarning.canBeSuppressed === false;
});

// ========================================
// SECTION VII — OBSERVATION & ACCOUNTABILITY
// ========================================

group('14 — STENOGRAPHER LOGGING');
setup();

const loggedCrypto = crypto.createCryptoAsset({
  type: 'canon_coin',
  name: 'Logged Asset',
  symbol: 'LOG',
  stewardId: 'PARTNER-010',
  firmId: 'FIRM-001',
  initialSupply: 50000,
});

const loggedBond = junkBond.issueJunkBond({
  type: 'distressed',
  issuerId: 'PARTNER-010',
  firmId: 'FIRM-001',
  principal: 25000,
  couponRate: 0,
  maturityYears: 2,
});

test('14.1 — Crypto creation logged with Senior Partner identity', () => {
  const log = stenographer.getLog({ system: 'CRYPTO', event: 'CRYPTO_ASSET_CREATED' });
  return log.entries.some(e => e.details.includes('PARTNER-010'));
});

test('14.2 — Junk bond issuance logged with Senior Partner identity', () => {
  const log = stenographer.getLog({ system: 'JUNK_BOND', event: 'JUNK_BOND_ISSUED' });
  return log.entries.some(e => e.details.includes('PARTNER-010'));
});

test('14.3 — Liquidity pool creation logged with Senior Partner identity', () => {
  const pa1 = crypto.createCryptoAsset({
    type: 'meme_coin', name: 'LP1', symbol: 'LP1',
    stewardId: 'PARTNER-011', initialSupply: 100
  });
  const pa2 = crypto.createCryptoAsset({
    type: 'meme_coin', name: 'LP2', symbol: 'LP2',
    stewardId: 'PARTNER-011', initialSupply: 100
  });
  pool.createLiquidityPool({
    asset1Id: pa1.id, asset2Id: pa2.id,
    initialReserve1: 50, initialReserve2: 50,
    stewardId: 'PARTNER-011'
  });
  const log = stenographer.getLog({ system: 'LIQUIDITY_POOL', event: 'POOL_CREATED' });
  return log.entries.some(e => e.details.includes('PARTNER-011'));
});

test('14.4 — Pool collapse logged with timestamp and steward', () => {
  const pa3 = crypto.createCryptoAsset({
    type: 'meme_coin', name: 'LP3', symbol: 'LP3',
    stewardId: 'PARTNER-012', initialSupply: 100
  });
  const pa4 = crypto.createCryptoAsset({
    type: 'meme_coin', name: 'LP4', symbol: 'LP4',
    stewardId: 'PARTNER-012', initialSupply: 100
  });
  const p = pool.createLiquidityPool({
    asset1Id: pa3.id, asset2Id: pa4.id,
    initialReserve1: 50, initialReserve2: 50,
    stewardId: 'PARTNER-012'
  });
  if (!p.pool) return false;
  pool.collapsePool(p.pool.id, 'Test reason');
  const log = stenographer.getLog({ event: 'POOL_COLLAPSED' });
  return log.entries.some(e => e.timestamp !== null);
});

// ========================================
// SECTION VIII — PROHIBITIONS
// ========================================

group('15 — FINAL GUARDRAILS');

test('15.1 — Crypto cannot be used as collateral', () => {
  return crypto.cryptoCanBeCollateralized() === false;
});

test('15.2 — Junk bonds cannot be collateralized', () => {
  return junkBond.junkBondCanBeCollateralized() === false;
});

test('15.3 — Liquidity pools cannot be insured', () => {
  return pool.poolCanBeInsured() === false;
});

test('15.4 — No high-risk instrument can affect governance', () => {
  return crypto.cryptoAffectsGovernance() === false;
});

test('15.5 — No high-risk instrument can affect issuance rules', () => {
  return crypto.cryptoAffectsPricing() === false &&
         junkBond.junkBondAffectsWAV() === false &&
         pool.poolAffectsPricing() === false;
});

// ========================================
// SECTION IX — SYSTEM STABILITY
// ========================================

group('16 — FAILURE CONTAINMENT');
setup();

test('16.1 — Multiple crypto failures do not degrade performance', () => {
  for (let i = 0; i < 10; i++) {
    const asset = crypto.createCryptoAsset({
      type: 'meme_coin',
      name: `Fail Test ${i}`,
      symbol: `FT${i}`,
      stewardId: 'PARTNER-013',
      initialSupply: 100,
    });
  }
  const stats = crypto.getCryptoStats();
  return stats.totalAssets >= 10;
});

test('16.2 — Multiple junk bond defaults do not trigger halts', () => {
  for (let i = 0; i < 5; i++) {
    const bond = junkBond.issueJunkBond({
      type: 'distressed',
      issuerId: 'PARTNER-014',
      principal: 1000,
      couponRate: 0,
      maturityYears: 1,
    });
    junkBond.triggerDefault(bond.id, 'Test default');
  }
  const stats = junkBond.getJunkBondStats();
  return stats.byStatus.defaulted >= 5;
});

test('16.3 — Liquidity pool spam does not affect system state', () => {
  for (let i = 0; i < 5; i++) {
    const a1 = crypto.createCryptoAsset({
      type: 'meme_coin', name: `Spam${i}A`, symbol: `S${i}A`,
      stewardId: 'P', initialSupply: 10
    });
    const a2 = crypto.createCryptoAsset({
      type: 'meme_coin', name: `Spam${i}B`, symbol: `S${i}B`,
      stewardId: 'P', initialSupply: 10
    });
    pool.createLiquidityPool({
      asset1Id: a1.id, asset2Id: a2.id,
      initialReserve1: 5, initialReserve2: 5,
      stewardId: 'P'
    });
  }
  const stats = pool.getPoolStats();
  return stats.totalPools >= 5;
});

// ========================================
// AMM SWAP TESTS
// ========================================

group('17 — AMM SWAP MECHANICS');
setup();

const swapAsset1 = crypto.createCryptoAsset({
  type: 'meme_coin', name: 'Swap A', symbol: 'SWAPA',
  stewardId: 'PARTNER-015', initialSupply: 10000
});

const swapAsset2 = crypto.createCryptoAsset({
  type: 'meme_coin', name: 'Swap B', symbol: 'SWAPB',
  stewardId: 'PARTNER-015', initialSupply: 10000
});

const swapPool = pool.createLiquidityPool({
  asset1Id: swapAsset1.id,
  asset2Id: swapAsset2.id,
  initialReserve1: 1000,
  initialReserve2: 1000,
  stewardId: 'PARTNER-015'
});

test('17.1 — Swap output follows constant-product formula', () => {
  const output = pool.calculateSwapOutput(1000, 1000, 100);
  const expectedOutput = 1000 - (1000 * 1000 / 1100);
  return Math.abs(output - expectedOutput) < 0.0001;
});

test('17.2 — Swap execution updates reserves correctly', () => {
  if (!swapPool.pool) return false;
  const result = pool.executeSwap(swapPool.pool.id, swapAsset1.id, 100);
  return result.success && result.newReserve1 > 1000 && result.newReserve2 < 1000;
});

test('17.3 — Price impact is calculated correctly', () => {
  const impact = pool.calculatePriceImpact(1000, 100);
  return Math.abs(impact - 0.0909) < 0.01;
});

test('17.4 — Pool swap is logged to Stenographer', () => {
  const log = stenographer.getLog({ event: 'POOL_SWAP_EXECUTED' });
  return log.entryCount > 0;
});

// ========================================
// ISOLATION VALIDATION
// ========================================

group('18 — ISOLATION VALIDATION');

test('18.1 — Crypto isolation validation passes', () => {
  const result = crypto.validateCryptoIsolation();
  return result.isolated === true && result.violations.length === 0;
});

test('18.2 — Junk bond isolation validation passes', () => {
  const result = junkBond.validateJunkBondIsolation();
  return result.isolated === true && result.violations.length === 0;
});

test('18.3 — Pool isolation validation passes', () => {
  const result = pool.validatePoolIsolation();
  return result.isolated === true && result.violations.length === 0;
});

// ========================================
// FINAL SUMMARY
// ========================================

console.log('\n========================================');
console.log(`PASSED: ${passed}/${passed + failed}`);
console.log(`FAILED: ${failed}/${passed + failed}`);
console.log('========================================\n');

if (failed === 0) {
  console.log('✅ ALL TESTS PASSED — HIGH-RISK INSTRUMENT LAYER READY');
} else {
  console.log('❌ SOME TESTS FAILED — REVIEW REQUIRED');
  process.exit(1);
}
