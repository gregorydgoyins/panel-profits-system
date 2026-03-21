/**
 * PANEL PROFITS — CURRENCY LAYER ACCEPTANCE TESTS
 * 
 * Validates the Currency Layer implementation against the spec.
 * 
 * ACCEPTANCE CRITERIA (NON-NEGOTIABLE):
 * 1. No currency appears in any portfolio
 * 2. No currency produces return
 * 3. Removing currency does not change pricing math
 * 4. Currency changes only affect presentation
 * 5. Currency updates do not trigger trades or rebalances
 * 6. Currency is visible in Observation Layer
 * 7. Currency cannot be acted upon by players
 */

import {
  GEOGRAPHIC_CURRENCIES,
  CANON_CURRENCIES,
  ERA_CURRENCIES,
  CULTURAL_CURRENCIES,
  RIGHTS_CURRENCIES,
  getGeographicCurrency,
  getCanonCurrency,
  getEraCurrency,
  getCulturalCurrency,
  getRightsCurrency,
  setGeographicRate,
  getGeographicRate,
  translatePrice,
  formatDisplayValue,
  generateAnnotations,
  validateCurrencyCompliance,
  currencyAffectsPricing,
  currencyCanBeTradable,
  currencyCanBeHeld,
  currencyProducesYield,
  initializeCurrencyLayer,
  getUpdateSchedules,
  CURRENCY_LAYER_COMPLIANCE,
  type GeographicCurrencyCode,
  type CanonContext,
  type CulturalDimension,
  type RightsStatus,
  type CurrencyLens,
} from '../services/currencyService';

import { Era } from '../services/stockPricingConstants';

let passed = 0;
let failed = 0;

function test(name: string, fn: () => boolean): void {
  try {
    const result = fn();
    if (result) {
      console.log(`✅ ${name}`);
      passed++;
    } else {
      console.log(`❌ ${name}`);
      failed++;
    }
  } catch (error) {
    console.log(`❌ ${name} — ERROR: ${error}`);
    failed++;
  }
}

function group(name: string): void {
  console.log(`\nGROUP — ${name}\n`);
}

// ============================================================================
// GROUP 1: GEOGRAPHIC CURRENCIES
// ============================================================================

group('1 — GEOGRAPHIC CURRENCIES');

test('1.1 — USD currency exists', () => {
  const usd = getGeographicCurrency('USD');
  return usd.code === 'USD' && usd.symbol === '$';
});

test('1.2 — EUR currency exists', () => {
  const eur = getGeographicCurrency('EUR');
  return eur.code === 'EUR' && eur.symbol === '€';
});

test('1.3 — GBP currency exists', () => {
  const gbp = getGeographicCurrency('GBP');
  return gbp.code === 'GBP' && gbp.symbol === '£';
});

test('1.4 — JPY currency exists with 0 decimal places', () => {
  const jpy = getGeographicCurrency('JPY');
  return jpy.code === 'JPY' && jpy.decimalPlaces === 0;
});

test('1.5 — All 6 geographic currencies defined', () => {
  return Object.keys(GEOGRAPHIC_CURRENCIES).length === 6;
});

test('1.6 — Geographic rate can be set and retrieved', () => {
  setGeographicRate('USD', 'EUR', 0.92);
  const rate = getGeographicRate('USD', 'EUR');
  return rate === 0.92;
});

test('1.7 — Same currency rate is 1.0', () => {
  return getGeographicRate('USD', 'USD') === 1.0;
});

test('1.8 — Inverse rate calculation works', () => {
  setGeographicRate('USD', 'GBP', 0.80);
  const inverse = getGeographicRate('GBP', 'USD');
  return Math.abs(inverse - 1.25) < 0.001;
});

// ============================================================================
// GROUP 2: CANON CURRENCIES
// ============================================================================

group('2 — CANON CURRENCIES');

test('2.1 — Earth-616 (Marvel Prime) exists', () => {
  const canon = getCanonCurrency('Earth-616');
  return canon.id === 'Earth-616' && canon.publisher === 'Marvel';
});

test('2.2 — Prime-Earth (DC Prime) exists', () => {
  const canon = getCanonCurrency('Prime-Earth');
  return canon.id === 'Prime-Earth' && canon.publisher === 'DC';
});

test('2.3 — All 9 canon currencies defined', () => {
  return Object.keys(CANON_CURRENCIES).length === 9;
});

test('2.4 — Indie-Original has no publisher', () => {
  const indie = getCanonCurrency('Indie-Original');
  return indie.publisher === null;
});

test('2.5 — Main continuities have weight 1.0', () => {
  const marvel = getCanonCurrency('Earth-616');
  const dc = getCanonCurrency('Prime-Earth');
  const indie = getCanonCurrency('Indie-Original');
  return marvel.continuityWeight === 1.0 && 
         dc.continuityWeight === 1.0 && 
         indie.continuityWeight === 1.0;
});

test('2.6 — Alternate realities have lower weight', () => {
  const whatIf = getCanonCurrency('What-If');
  const elseworlds = getCanonCurrency('Elseworlds');
  return whatIf.continuityWeight < 1.0 && elseworlds.continuityWeight < 1.0;
});

// ============================================================================
// GROUP 3: ERA CURRENCIES
// ============================================================================

group('3 — ERA CURRENCIES');

test('3.1 — Golden Age era exists', () => {
  const era = getEraCurrency('golden_age');
  return era.id === 'golden_age' && era.definition.name === 'Golden Age';
});

test('3.2 — All 7 eras defined', () => {
  return Object.keys(ERA_CURRENCIES).length === 7;
});

test('3.3 — Golden Age has highest scarcity weight', () => {
  const golden = getEraCurrency('golden_age');
  return golden.scarcityWeight === 1.0;
});

test('3.4 — Post-modern has lowest scarcity weight', () => {
  const postModern = getEraCurrency('post_modern');
  return postModern.scarcityWeight === 0.30;
});

test('3.5 — Eras reuse existing definitions', () => {
  const silver = getEraCurrency('silver_age');
  return silver.definition.yearStart === 1956 && silver.definition.yearEnd === 1969;
});

test('3.6 — Survivorship bias decreases with era', () => {
  const golden = getEraCurrency('golden_age');
  const silver = getEraCurrency('silver_age');
  const modern = getEraCurrency('modern_mainstream');
  return golden.survivorshipBias > silver.survivorshipBias && 
         silver.survivorshipBias > modern.survivorshipBias;
});

// ============================================================================
// GROUP 4: CULTURAL CURRENCIES
// ============================================================================

group('4 — CULTURAL CURRENCIES');

test('4.1 — Mainstream attention exists', () => {
  const cultural = getCulturalCurrency('mainstream_attention');
  return cultural.id === 'mainstream_attention';
});

test('4.2 — All 6 cultural dimensions defined', () => {
  return Object.keys(CULTURAL_CURRENCIES).length === 6;
});

test('4.3 — All cultural currencies are observation-only', () => {
  const dimensions: CulturalDimension[] = [
    'mainstream_attention', 'cult_fandom', 'academic_prestige',
    'nostalgia_density', 'media_adaptation', 'collectible_heat'
  ];
  return dimensions.every(d => getCulturalCurrency(d).observationOnly === true);
});

test('4.4 — Volatility levels are defined', () => {
  const mainstream = getCulturalCurrency('mainstream_attention');
  const cult = getCulturalCurrency('cult_fandom');
  return mainstream.volatility === 'high' && cult.volatility === 'low';
});

// ============================================================================
// GROUP 5: LEGAL/RIGHTS CURRENCIES
// ============================================================================

group('5 — LEGAL/RIGHTS CURRENCIES');

test('5.1 — Creator-owned exists', () => {
  const rights = getRightsCurrency('creator_owned');
  return rights.id === 'creator_owned';
});

test('5.2 — All 6 rights statuses defined', () => {
  return Object.keys(RIGHTS_CURRENCIES).length === 6;
});

test('5.3 — Creator-owned has high expansion potential', () => {
  const creatorOwned = getRightsCurrency('creator_owned');
  return creatorOwned.expansionPotential === 1.0;
});

test('5.4 — Disputed rights have low liquidity ceiling', () => {
  const disputed = getRightsCurrency('disputed');
  return disputed.liquidityCeiling === 0.30;
});

test('5.5 — Public domain has free transferability', () => {
  const publicDomain = getRightsCurrency('public_domain');
  return publicDomain.transferability === 'free';
});

// ============================================================================
// GROUP 6: PRICE TRANSLATION (DISPLAY ONLY)
// ============================================================================

group('6 — PRICE TRANSLATION');

initializeCurrencyLayer();

test('6.1 — USD to EUR translation works', () => {
  const lens: CurrencyLens = { geographic: 'EUR' };
  const result = translatePrice(100, lens);
  return result.rawValue === 100 && result.displayValue === 92;
});

test('6.2 — Raw value is never modified', () => {
  const lens: CurrencyLens = { geographic: 'JPY' };
  const result = translatePrice(100, lens);
  return result.rawValue === 100;
});

test('6.3 — Display currency is correct', () => {
  const lens: CurrencyLens = { geographic: 'GBP' };
  const result = translatePrice(100, lens);
  return result.displayCurrency.code === 'GBP';
});

test('6.4 — Context annotations include canon', () => {
  const lens: CurrencyLens = { geographic: 'USD', canon: 'Earth-616' };
  const result = translatePrice(100, lens);
  return result.contextAnnotations.some(a => a.includes('Marvel Prime'));
});

test('6.5 — Context annotations include era', () => {
  const lens: CurrencyLens = { geographic: 'USD', era: 'silver_age' };
  const result = translatePrice(100, lens);
  return result.contextAnnotations.some(a => a.includes('Silver Age'));
});

test('6.6 — Context annotations include rights', () => {
  const lens: CurrencyLens = { geographic: 'USD', rights: 'creator_owned' };
  const result = translatePrice(100, lens);
  return result.contextAnnotations.some(a => a.includes('Creator-Owned'));
});

test('6.7 — Format display value correctly', () => {
  const lens: CurrencyLens = { geographic: 'USD' };
  const result = translatePrice(121.50, lens);
  const formatted = formatDisplayValue(result);
  return formatted === '$121.50';
});

test('6.8 — JPY format has no decimals', () => {
  const lens: CurrencyLens = { geographic: 'JPY' };
  const result = translatePrice(100, lens);
  const formatted = formatDisplayValue(result);
  return !formatted.includes('.');
});

// ============================================================================
// GROUP 7: ANNOTATIONS (OBSERVATION LAYER)
// ============================================================================

group('7 — ANNOTATIONS');

test('7.1 — Annotations are generated', () => {
  const lens: CurrencyLens = { geographic: 'USD', canon: 'Earth-616' };
  const annotations = generateAnnotations(lens);
  return annotations.length >= 2;
});

test('7.2 — All annotations are readonly', () => {
  const lens: CurrencyLens = { 
    geographic: 'USD', 
    canon: 'Earth-616',
    era: 'silver_age',
    rights: 'publisher_owned'
  };
  const annotations = generateAnnotations(lens);
  return annotations.every(a => a.readonly === true);
});

test('7.3 — Geographic annotation always present', () => {
  const lens: CurrencyLens = { geographic: 'EUR' };
  const annotations = generateAnnotations(lens);
  return annotations.some(a => a.type === 'geographic');
});

test('7.4 — Cultural annotations are separate', () => {
  const lens: CurrencyLens = { 
    geographic: 'USD',
    cultural: ['mainstream_attention', 'cult_fandom']
  };
  const annotations = generateAnnotations(lens);
  const culturalAnnotations = annotations.filter(a => a.type === 'cultural');
  return culturalAnnotations.length === 2;
});

// ============================================================================
// GROUP 8: COMPLIANCE (HARD PROHIBITIONS)
// ============================================================================

group('8 — COMPLIANCE (PROHIBITIONS)');

test('8.1 — Currency cannot affect pricing', () => {
  return currencyAffectsPricing() === false;
});

test('8.2 — Currency cannot be tradable', () => {
  return currencyCanBeTradable() === false;
});

test('8.3 — Currency cannot be held in portfolios', () => {
  return currencyCanBeHeld() === false;
});

test('8.4 — Currency does not produce yield', () => {
  return currencyProducesYield() === false;
});

test('8.5 — Compliance check passes', () => {
  const result = validateCurrencyCompliance();
  return result.valid === true && result.violations.length === 0;
});

test('8.6 — Compliance constants are correct', () => {
  return CURRENCY_LAYER_COMPLIANCE.noTrading === true &&
         CURRENCY_LAYER_COMPLIANCE.noPortfolios === true &&
         CURRENCY_LAYER_COMPLIANCE.noYield === true &&
         CURRENCY_LAYER_COMPLIANCE.noIndexing === true &&
         CURRENCY_LAYER_COMPLIANCE.noFeedback === true &&
         CURRENCY_LAYER_COMPLIANCE.displayOnly === true;
});

// ============================================================================
// GROUP 9: UPDATE SCHEDULES
// ============================================================================

group('9 — UPDATE SCHEDULES');

test('9.1 — Geographic updates daily', () => {
  const schedules = getUpdateSchedules();
  const geo = schedules.find(s => s.dimension === 'geographic');
  return geo?.cadence === 'daily';
});

test('9.2 — Canon never updates', () => {
  const schedules = getUpdateSchedules();
  const canon = schedules.find(s => s.dimension === 'canon');
  return canon?.cadence === 'never';
});

test('9.3 — Era never updates', () => {
  const schedules = getUpdateSchedules();
  const era = schedules.find(s => s.dimension === 'era');
  return era?.cadence === 'never';
});

test('9.4 — Cultural updates quarterly', () => {
  const schedules = getUpdateSchedules();
  const cultural = schedules.find(s => s.dimension === 'cultural');
  return cultural?.cadence === 'quarterly';
});

test('9.5 — Rights updates monthly', () => {
  const schedules = getUpdateSchedules();
  const rights = schedules.find(s => s.dimension === 'rights');
  return rights?.cadence === 'monthly';
});

// ============================================================================
// GROUP 10: NO FEEDBACK LOOPS
// ============================================================================

group('10 — NO FEEDBACK LOOPS');

test('10.1 — Currency service has no portfolio functions', () => {
  const service = require('../services/currencyService');
  return typeof service.addToPortfolio === 'undefined' &&
         typeof service.removeFromPortfolio === 'undefined';
});

test('10.2 — Currency service has no trading functions', () => {
  const service = require('../services/currencyService');
  return typeof service.executeTrade === 'undefined' &&
         typeof service.placeOrder === 'undefined';
});

test('10.3 — Currency service has no yield functions', () => {
  const service = require('../services/currencyService');
  return typeof service.calculateYield === 'undefined' &&
         typeof service.distributeYield === 'undefined';
});

test('10.4 — Currency service has no index functions', () => {
  const service = require('../services/currencyService');
  return typeof service.addToIndex === 'undefined' &&
         typeof service.rebalanceIndex === 'undefined';
});

test('10.5 — No WAV/AVE modification functions', () => {
  const service = require('../services/currencyService');
  return typeof service.modifyWAV === 'undefined' &&
         typeof service.modifyAVE === 'undefined' &&
         typeof service.adjustPricing === 'undefined';
});

// ============================================================================
// GROUP 11: INITIALIZATION
// ============================================================================

group('11 — INITIALIZATION');

test('11.1 — Initialization seeds default rates', () => {
  initializeCurrencyLayer();
  const eurRate = getGeographicRate('USD', 'EUR');
  return eurRate > 0;
});

test('11.2 — All default rates are positive', () => {
  const codes: GeographicCurrencyCode[] = ['EUR', 'GBP', 'JPY', 'CAD', 'AUD'];
  return codes.every(code => getGeographicRate('USD', code) > 0);
});

// ============================================================================
// GROUP 12: LENS COMPOSITION
// ============================================================================

group('12 — LENS COMPOSITION');

test('12.1 — Full lens with all dimensions', () => {
  const lens: CurrencyLens = {
    geographic: 'GBP',
    canon: 'Earth-616',
    era: 'golden_age',
    cultural: ['mainstream_attention', 'nostalgia_density'],
    rights: 'publisher_owned'
  };
  const result = translatePrice(1000, lens);
  return result.contextAnnotations.length >= 4;
});

test('12.2 — Minimal lens (geographic only)', () => {
  const lens: CurrencyLens = { geographic: 'USD' };
  const result = translatePrice(100, lens);
  return result.contextAnnotations.length === 0;
});

test('12.3 — Lens preserves all context types', () => {
  const lens: CurrencyLens = {
    geographic: 'EUR',
    canon: 'Prime-Earth',
    era: 'modern_mainstream',
    rights: 'creator_owned'
  };
  const annotations = generateAnnotations(lens);
  const types = annotations.map(a => a.type);
  return types.includes('geographic') &&
         types.includes('canon') &&
         types.includes('era') &&
         types.includes('rights');
});

// ============================================================================
// SUMMARY
// ============================================================================

console.log('\n========================================');
console.log(`PASSED: ${passed}/${passed + failed}`);
console.log(`FAILED: ${failed}/${passed + failed}`);
console.log('========================================\n');

if (failed === 0) {
  console.log('✅ ALL TESTS PASSED — CURRENCY LAYER COMPLIANT');
} else {
  console.log('❌ SOME TESTS FAILED — REVIEW CURRENCY LAYER');
  process.exit(1);
}
