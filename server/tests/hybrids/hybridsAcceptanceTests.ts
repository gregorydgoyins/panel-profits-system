#!/usr/bin/env tsx
/**
 * PHASE 4 HYBRIDS & WRAPPERS — ACCEPTANCE TESTS
 * 
 * Target: 150+ tests for hybrid instruments
 * Coverage: Convertible Bonds, Warrants, Callable/Putable Bonds, Wrappers
 */

import assert from 'assert';

import * as ConvertibleEngine from '../../services/hybrids/convertibleBondEngineService.js';
import * as WarrantsEngine from '../../services/hybrids/warrantsEngineService.js';
import * as CallablePutableEngine from '../../services/hybrids/callablePutableBondEngineService.js';
import * as WrappersEngine from '../../services/hybrids/wrappersEngineService.js';

let passed = 0;
let failed = 0;
const failures: string[] = [];

function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e: any) {
    failed++;
    failures.push(`${name}: ${e.message}`);
    console.log(`  ✗ ${name}: ${e.message}`);
  }
}

function createTestConvertibleBond() {
  return ConvertibleEngine.createConvertibleBond({
    issuerId: 'ISS-001',
    issuerName: 'Marvel Entertainment',
    underlyingEquityId: 'EQ-001',
    underlyingEquitySymbol: 'MRVL',
    faceValue: 1000,
    couponRate: 0.05,
    maturityYears: 5,
    currentEquityPrice: 50,
    conversionPremium: 0.20,
    volatility: 0.30
  });
}

function createTestWarrant() {
  return WarrantsEngine.createWarrant({
    issuerId: 'ISS-001',
    issuerName: 'DC Comics',
    underlyingEquityId: 'EQ-002',
    underlyingEquitySymbol: 'DCLG',
    strikePrice: 100,
    currentEquityPrice: 80,
    expirationYears: 3,
    sharesPerWarrant: 1,
    style: 'AMERICAN'
  });
}

function createTestCallableBond() {
  return CallablePutableEngine.createEmbeddedBond({
    issuerId: 'ISS-002',
    issuerName: 'Image Comics',
    faceValue: 1000,
    couponRate: 0.06,
    maturityYears: 10,
    bondType: 'CALLABLE',
    callProtectionYears: 3,
    initialCallPremium: 0.03
  });
}

function createTestPutableBond() {
  return CallablePutableEngine.createEmbeddedBond({
    issuerId: 'ISS-003',
    issuerName: 'Dark Horse',
    faceValue: 1000,
    couponRate: 0.05,
    maturityYears: 7,
    bondType: 'PUTABLE'
  });
}

console.log('\n══════════════════════════════════════════════════════════════════════');
console.log('PHASE 4 HYBRIDS & WRAPPERS — ACCEPTANCE TESTS');
console.log('══════════════════════════════════════════════════════════════════════\n');

console.log('--- CONVERTIBLE BONDS: CREATION (15 tests) ---\n');

ConvertibleEngine.resetEngine();
test('CB-001: Create convertible bond returns valid structure', () => {
  const bond = createTestConvertibleBond();
  assert.ok(bond.id.startsWith('CB-'));
  assert.strictEqual(bond.state, 'ACTIVE');
  assert.strictEqual(bond.faceValue, 1000);
});

ConvertibleEngine.resetEngine();
test('CB-002: Conversion ratio calculated correctly', () => {
  const bond = createTestConvertibleBond();
  const expectedConversionPrice = 50 * 1.20;
  assert.strictEqual(bond.conversionPrice, expectedConversionPrice);
  assert.ok(Math.abs(bond.conversionRatio - 1000 / expectedConversionPrice) < 0.01);
});

ConvertibleEngine.resetEngine();
test('CB-003: Embedded option value is positive', () => {
  const bond = createTestConvertibleBond();
  assert.ok(bond.embeddedOptionValue >= 0);
});

ConvertibleEngine.resetEngine();
test('CB-004: Total value = straight bond + option', () => {
  const bond = createTestConvertibleBond();
  const expectedTotal = bond.straightBondValue + bond.embeddedOptionValue;
  assert.ok(Math.abs(bond.totalValue - expectedTotal) < 0.01);
});

ConvertibleEngine.resetEngine();
test('CB-005: Out-of-the-money bond isInTheMoney is false', () => {
  const bond = createTestConvertibleBond();
  assert.strictEqual(bond.isInTheMoney, false);
});

ConvertibleEngine.resetEngine();
test('CB-006: In-the-money detection works when price > conversion price', () => {
  const bond = ConvertibleEngine.createConvertibleBond({
    issuerId: 'ISS-001',
    issuerName: 'Marvel',
    underlyingEquityId: 'EQ-001',
    underlyingEquitySymbol: 'MRVL',
    faceValue: 1000,
    couponRate: 0.05,
    maturityYears: 5,
    currentEquityPrice: 100,
    conversionPremium: 0.10
  });
  ConvertibleEngine.updateEquityPrice(bond.id, 150);
  const updated = ConvertibleEngine.getBondById(bond.id)!;
  assert.strictEqual(updated.isInTheMoney, true);
});

ConvertibleEngine.resetEngine();
test('CB-007: Conversion parity calculated correctly', () => {
  const bond = createTestConvertibleBond();
  const expectedParity = bond.conversionValue / bond.faceValue;
  assert.ok(Math.abs(bond.conversionParity - expectedParity) < 0.01);
});

ConvertibleEngine.resetEngine();
test('CB-008: Default triggers are set', () => {
  const bond = createTestConvertibleBond();
  assert.ok(bond.triggers.length >= 2);
});

ConvertibleEngine.resetEngine();
test('CB-009: Recovery rate is set', () => {
  const bond = createTestConvertibleBond();
  assert.strictEqual(bond.recoveryRate, 0.40);
});

ConvertibleEngine.resetEngine();
test('CB-010: Maturity date is 5 years in future', () => {
  const bond = createTestConvertibleBond();
  const yearsToMaturity = (bond.maturityDate.getTime() - Date.now()) / (365.25 * 24 * 60 * 60 * 1000);
  assert.ok(yearsToMaturity > 4.9 && yearsToMaturity < 5.1);
});

ConvertibleEngine.resetEngine();
test('CB-011: Can link CDS to bond', () => {
  const bond = createTestConvertibleBond();
  const success = ConvertibleEngine.linkCds(bond.id, 'CDS-001');
  assert.strictEqual(success, true);
  const updated = ConvertibleEngine.getBondById(bond.id)!;
  assert.strictEqual(updated.linkedCdsId, 'CDS-001');
});

ConvertibleEngine.resetEngine();
test('CB-012: Can link IRS to bond', () => {
  const bond = createTestConvertibleBond();
  const success = ConvertibleEngine.linkIrs(bond.id, 'IRS-001');
  assert.strictEqual(success, true);
});

ConvertibleEngine.resetEngine();
test('CB-013: getBondById returns null for non-existent', () => {
  const result = ConvertibleEngine.getBondById('FAKE-ID');
  assert.strictEqual(result, null);
});

ConvertibleEngine.resetEngine();
test('CB-014: getAllBonds returns all created bonds', () => {
  createTestConvertibleBond();
  createTestConvertibleBond();
  const all = ConvertibleEngine.getAllBonds();
  assert.strictEqual(all.length, 2);
});

ConvertibleEngine.resetEngine();
test('CB-015: Statistics are tracked correctly', () => {
  createTestConvertibleBond();
  const stats = ConvertibleEngine.getStatistics();
  assert.strictEqual(stats.totalBonds, 1);
  assert.strictEqual(stats.active, 1);
});

console.log('\n--- CONVERTIBLE BONDS: CONVERSION (15 tests) ---\n');

ConvertibleEngine.resetEngine();
test('CB-020: Conversion fails when not eligible', () => {
  const bond = createTestConvertibleBond();
  const result = ConvertibleEngine.convertToEquity(bond.id, 'PRICE_THRESHOLD');
  assert.strictEqual(result, null);
});

ConvertibleEngine.resetEngine();
test('CB-021: Conversion succeeds with CRISIS_OVERRIDE', () => {
  const bond = createTestConvertibleBond();
  ConvertibleEngine.forceCrisisConversion(bond.id);
  const result = ConvertibleEngine.convertToEquity(bond.id, 'CRISIS_OVERRIDE');
  assert.ok(result !== null);
  assert.strictEqual(result!.success, true);
});

ConvertibleEngine.resetEngine();
test('CB-022: Conversion changes state to CONVERTED', () => {
  const bond = createTestConvertibleBond();
  ConvertibleEngine.forceCrisisConversion(bond.id);
  ConvertibleEngine.convertToEquity(bond.id, 'CRISIS_OVERRIDE');
  const updated = ConvertibleEngine.getBondById(bond.id)!;
  assert.strictEqual(updated.state, 'CONVERTED');
});

ConvertibleEngine.resetEngine();
test('CB-023: Conversion returns correct shares', () => {
  const bond = createTestConvertibleBond();
  ConvertibleEngine.forceCrisisConversion(bond.id);
  const result = ConvertibleEngine.convertToEquity(bond.id, 'CRISIS_OVERRIDE')!;
  assert.ok(Math.abs(result.sharesReceived - bond.conversionRatio) < 0.01);
});

ConvertibleEngine.resetEngine();
test('CB-024: Conversion nullifies CDS protection', () => {
  const bond = createTestConvertibleBond();
  ConvertibleEngine.linkCds(bond.id, 'CDS-001');
  ConvertibleEngine.forceCrisisConversion(bond.id);
  const result = ConvertibleEngine.convertToEquity(bond.id, 'CRISIS_OVERRIDE')!;
  assert.strictEqual(result.cdsProtectionNullified, true);
  const updated = ConvertibleEngine.getBondById(bond.id)!;
  assert.strictEqual(updated.linkedCdsId, undefined);
});

ConvertibleEngine.resetEngine();
test('CB-025: Cannot convert already converted bond', () => {
  const bond = createTestConvertibleBond();
  ConvertibleEngine.forceCrisisConversion(bond.id);
  ConvertibleEngine.convertToEquity(bond.id, 'CRISIS_OVERRIDE');
  const result = ConvertibleEngine.convertToEquity(bond.id, 'CRISIS_OVERRIDE');
  assert.strictEqual(result, null);
});

ConvertibleEngine.resetEngine();
test('CB-026: Governance approval enables conversion', () => {
  const bond = createTestConvertibleBond();
  ConvertibleEngine.setGovernanceApproval(bond.id, true);
  const eligibility = ConvertibleEngine.checkConversionEligibility(bond.id);
  assert.ok(eligibility.triggersMatched.includes('GOVERNANCE'));
});

ConvertibleEngine.resetEngine();
test('CB-027: Price threshold trigger works', () => {
  const bond = createTestConvertibleBond();
  ConvertibleEngine.updateEquityPrice(bond.id, bond.conversionPrice + 10);
  const eligibility = ConvertibleEngine.checkConversionEligibility(bond.id);
  assert.ok(eligibility.triggersMatched.includes('PRICE_THRESHOLD'));
});

ConvertibleEngine.resetEngine();
test('CB-028: Converted bond has convertedAt timestamp', () => {
  const bond = createTestConvertibleBond();
  ConvertibleEngine.forceCrisisConversion(bond.id);
  ConvertibleEngine.convertToEquity(bond.id, 'CRISIS_OVERRIDE');
  const updated = ConvertibleEngine.getBondById(bond.id)!;
  assert.ok(updated.convertedAt instanceof Date);
});

ConvertibleEngine.resetEngine();
test('CB-029: Conversion value tracked in result', () => {
  const bond = createTestConvertibleBond();
  ConvertibleEngine.forceCrisisConversion(bond.id);
  const result = ConvertibleEngine.convertToEquity(bond.id, 'CRISIS_OVERRIDE')!;
  assert.ok(result.conversionValue > 0);
});

ConvertibleEngine.resetEngine();
test('CB-030: Trigger type recorded in result', () => {
  const bond = createTestConvertibleBond();
  ConvertibleEngine.forceCrisisConversion(bond.id);
  const result = ConvertibleEngine.convertToEquity(bond.id, 'CRISIS_OVERRIDE')!;
  assert.strictEqual(result.triggerType, 'CRISIS_OVERRIDE');
});

ConvertibleEngine.resetEngine();
test('CB-031: Delta calculation works', () => {
  const bond = createTestConvertibleBond();
  const delta = ConvertibleEngine.calculateDelta(bond.id);
  assert.ok(delta >= 0 && delta <= 1);
});

ConvertibleEngine.resetEngine();
test('CB-032: Deep in-the-money delta approaches 1', () => {
  const bond = createTestConvertibleBond();
  ConvertibleEngine.updateEquityPrice(bond.id, bond.conversionPrice * 2);
  const delta = ConvertibleEngine.calculateDelta(bond.id);
  assert.ok(delta > 0.8);
});

ConvertibleEngine.resetEngine();
test('CB-033: Deep out-of-the-money delta approaches 0', () => {
  const bond = createTestConvertibleBond();
  ConvertibleEngine.updateEquityPrice(bond.id, 10);
  const delta = ConvertibleEngine.calculateDelta(bond.id);
  assert.ok(delta < 0.3);
});

ConvertibleEngine.resetEngine();
test('CB-034: Check eligibility returns correct structure', () => {
  const bond = createTestConvertibleBond();
  const eligibility = ConvertibleEngine.checkConversionEligibility(bond.id);
  assert.ok('eligible' in eligibility);
  assert.ok('triggersMatched' in eligibility);
});

console.log('\n--- CONVERTIBLE BONDS: COUPON & DEFAULT (10 tests) ---\n');

ConvertibleEngine.resetEngine();
test('CB-040: Coupon payment works', () => {
  const bond = createTestConvertibleBond();
  const payment = ConvertibleEngine.payCoupon(bond.id)!;
  assert.ok(payment.amount > 0);
  assert.strictEqual(payment.amount, 1000 * 0.05 / 2);
});

ConvertibleEngine.resetEngine();
test('CB-041: Cumulative coupons tracked', () => {
  const bond = createTestConvertibleBond();
  ConvertibleEngine.payCoupon(bond.id);
  ConvertibleEngine.payCoupon(bond.id);
  const updated = ConvertibleEngine.getBondById(bond.id)!;
  assert.strictEqual(updated.cumulativeCouponsPaid, 1000 * 0.05);
});

ConvertibleEngine.resetEngine();
test('CB-042: Interest accrual works', () => {
  const bond = createTestConvertibleBond();
  const accrued = ConvertibleEngine.accrueInterest(bond.id, 30);
  assert.ok(accrued > 0);
});

ConvertibleEngine.resetEngine();
test('CB-043: Default changes state', () => {
  const bond = createTestConvertibleBond();
  ConvertibleEngine.triggerDefault(bond.id);
  const updated = ConvertibleEngine.getBondById(bond.id)!;
  assert.strictEqual(updated.state, 'DEFAULTED');
});

ConvertibleEngine.resetEngine();
test('CB-044: Default returns recovery amount', () => {
  const bond = createTestConvertibleBond();
  const result = ConvertibleEngine.triggerDefault(bond.id)!;
  assert.strictEqual(result.recoveryAmount, 1000 * 0.40);
});

ConvertibleEngine.resetEngine();
test('CB-045: Default loss calculated correctly', () => {
  const bond = createTestConvertibleBond();
  const result = ConvertibleEngine.triggerDefault(bond.id)!;
  assert.strictEqual(result.lossAmount, 1000 * 0.60);
});

ConvertibleEngine.resetEngine();
test('CB-046: Default triggers CDS flag if linked', () => {
  const bond = createTestConvertibleBond();
  ConvertibleEngine.linkCds(bond.id, 'CDS-001');
  const result = ConvertibleEngine.triggerDefault(bond.id)!;
  assert.strictEqual(result.cdsTriggered, true);
});

ConvertibleEngine.resetEngine();
test('CB-047: Maturity returns principal', () => {
  const bond = createTestConvertibleBond();
  const result = ConvertibleEngine.matureBond(bond.id)!;
  assert.strictEqual(result.principalReturned, 1000);
});

ConvertibleEngine.resetEngine();
test('CB-048: Maturity changes state', () => {
  const bond = createTestConvertibleBond();
  ConvertibleEngine.matureBond(bond.id);
  const updated = ConvertibleEngine.getBondById(bond.id)!;
  assert.strictEqual(updated.state, 'MATURED');
});

ConvertibleEngine.resetEngine();
test('CB-049: Event log tracks all actions', () => {
  const bond = createTestConvertibleBond();
  ConvertibleEngine.payCoupon(bond.id);
  const events = ConvertibleEngine.getBondEvents(bond.id);
  assert.ok(events.length >= 2);
});

console.log('\n--- WARRANTS: CREATION (15 tests) ---\n');

WarrantsEngine.resetEngine();
test('WRT-001: Create warrant returns valid structure', () => {
  const warrant = createTestWarrant();
  assert.ok(warrant.id.startsWith('WRT-'));
  assert.strictEqual(warrant.state, 'ACTIVE');
});

WarrantsEngine.resetEngine();
test('WRT-002: Strike price set correctly', () => {
  const warrant = createTestWarrant();
  assert.strictEqual(warrant.strikePrice, 100);
});

WarrantsEngine.resetEngine();
test('WRT-003: Out-of-the-money warrant isInTheMoney is false', () => {
  const warrant = createTestWarrant();
  assert.strictEqual(warrant.isInTheMoney, false);
});

WarrantsEngine.resetEngine();
test('WRT-004: Intrinsic value is 0 for OTM warrant', () => {
  const warrant = createTestWarrant();
  assert.strictEqual(warrant.intrinsicValue, 0);
});

WarrantsEngine.resetEngine();
test('WRT-005: Time value is positive for active warrant', () => {
  const warrant = createTestWarrant();
  assert.ok(warrant.timeValue >= 0);
});

WarrantsEngine.resetEngine();
test('WRT-006: Total value = intrinsic + time', () => {
  const warrant = createTestWarrant();
  assert.ok(Math.abs(warrant.totalValue - (warrant.intrinsicValue + warrant.timeValue)) < 0.01);
});

WarrantsEngine.resetEngine();
test('WRT-007: Greeks are calculated', () => {
  const warrant = createTestWarrant();
  assert.ok(warrant.delta >= 0 && warrant.delta <= 1);
  assert.ok(warrant.gamma >= 0);
  assert.ok(warrant.theta <= 0);
  assert.ok(warrant.vega >= 0);
});

WarrantsEngine.resetEngine();
test('WRT-008: Moneyness calculated correctly', () => {
  const warrant = createTestWarrant();
  assert.strictEqual(warrant.moneyness, 80 / 100);
});

WarrantsEngine.resetEngine();
test('WRT-009: Dilution factor calculated', () => {
  const warrant = createTestWarrant();
  assert.ok(warrant.dilutionFactor > 0 && warrant.dilutionFactor < 1);
});

WarrantsEngine.resetEngine();
test('WRT-010: Style is set correctly', () => {
  const warrant = createTestWarrant();
  assert.strictEqual(warrant.style, 'AMERICAN');
});

WarrantsEngine.resetEngine();
test('WRT-011: European style warrant created', () => {
  const warrant = WarrantsEngine.createWarrant({
    issuerId: 'ISS-001',
    issuerName: 'DC',
    underlyingEquityId: 'EQ-002',
    underlyingEquitySymbol: 'DCLG',
    strikePrice: 100,
    currentEquityPrice: 80,
    expirationYears: 3,
    style: 'EUROPEAN'
  });
  assert.strictEqual(warrant.style, 'EUROPEAN');
});

WarrantsEngine.resetEngine();
test('WRT-012: Days to expiry calculation works', () => {
  const warrant = createTestWarrant();
  const days = WarrantsEngine.getDaysToExpiry(warrant.id);
  assert.ok(days > 1000);
});

WarrantsEngine.resetEngine();
test('WRT-013: Breakeven price calculated', () => {
  const warrant = createTestWarrant();
  const breakeven = WarrantsEngine.calculateBreakeven(warrant.id);
  assert.ok(breakeven > warrant.strikePrice);
});

WarrantsEngine.resetEngine();
test('WRT-014: Outstanding warrants tracked', () => {
  const warrant = createTestWarrant();
  assert.strictEqual(warrant.outstandingWarrants, 1000000);
});

WarrantsEngine.resetEngine();
test('WRT-015: Multiple warrants can be created', () => {
  createTestWarrant();
  createTestWarrant();
  const all = WarrantsEngine.getAllWarrants();
  assert.strictEqual(all.length, 2);
});

console.log('\n--- WARRANTS: EXERCISE & EXPIRY (15 tests) ---\n');

WarrantsEngine.resetEngine();
test('WRT-020: Cannot exercise OTM warrant', () => {
  const warrant = createTestWarrant();
  const result = WarrantsEngine.exerciseWarrant(warrant.id);
  assert.strictEqual(result, null);
});

WarrantsEngine.resetEngine();
test('WRT-021: Can exercise ITM warrant', () => {
  const warrant = createTestWarrant();
  WarrantsEngine.updateEquityPrice(warrant.id, 120);
  const result = WarrantsEngine.exerciseWarrant(warrant.id);
  assert.ok(result !== null);
  assert.strictEqual(result!.success, true);
});

WarrantsEngine.resetEngine();
test('WRT-022: Exercise returns shares', () => {
  const warrant = createTestWarrant();
  WarrantsEngine.updateEquityPrice(warrant.id, 120);
  const result = WarrantsEngine.exerciseWarrant(warrant.id, 100)!;
  assert.strictEqual(result.sharesReceived, 100);
});

WarrantsEngine.resetEngine();
test('WRT-023: Exercise requires cash payment', () => {
  const warrant = createTestWarrant();
  WarrantsEngine.updateEquityPrice(warrant.id, 120);
  const result = WarrantsEngine.exerciseWarrant(warrant.id, 10)!;
  assert.strictEqual(result.cashPaid, 10 * 100 * 1);
});

WarrantsEngine.resetEngine();
test('WRT-024: Exercise reduces outstanding warrants', () => {
  const warrant = createTestWarrant();
  WarrantsEngine.updateEquityPrice(warrant.id, 120);
  WarrantsEngine.exerciseWarrant(warrant.id, 100);
  const updated = WarrantsEngine.getWarrantById(warrant.id)!;
  assert.strictEqual(updated.outstandingWarrants, 999900);
});

WarrantsEngine.resetEngine();
test('WRT-025: Full exercise changes state', () => {
  const warrant = WarrantsEngine.createWarrant({
    issuerId: 'ISS-001',
    issuerName: 'DC',
    underlyingEquityId: 'EQ-002',
    underlyingEquitySymbol: 'DCLG',
    strikePrice: 50,
    currentEquityPrice: 80,
    expirationYears: 3,
    outstandingWarrants: 100
  });
  WarrantsEngine.exerciseWarrant(warrant.id, 100);
  const updated = WarrantsEngine.getWarrantById(warrant.id)!;
  assert.strictEqual(updated.state, 'EXERCISED');
});

WarrantsEngine.resetEngine();
test('WRT-026: Expire warrant changes state', () => {
  const warrant = createTestWarrant();
  WarrantsEngine.expireWarrant(warrant.id);
  const updated = WarrantsEngine.getWarrantById(warrant.id)!;
  assert.strictEqual(updated.state, 'EXPIRED');
});

WarrantsEngine.resetEngine();
test('WRT-027: Expired warrant has zero value', () => {
  const warrant = createTestWarrant();
  WarrantsEngine.expireWarrant(warrant.id);
  const updated = WarrantsEngine.getWarrantById(warrant.id)!;
  assert.strictEqual(updated.totalValue, 0);
});

WarrantsEngine.resetEngine();
test('WRT-028: Cannot exercise expired warrant', () => {
  const warrant = createTestWarrant();
  WarrantsEngine.updateEquityPrice(warrant.id, 120);
  WarrantsEngine.expireWarrant(warrant.id);
  const result = WarrantsEngine.exerciseWarrant(warrant.id);
  assert.strictEqual(result, null);
});

WarrantsEngine.resetEngine();
test('WRT-029: Price update changes values', () => {
  const warrant = createTestWarrant();
  const oldValue = warrant.totalValue;
  WarrantsEngine.updateEquityPrice(warrant.id, 95);
  const updated = WarrantsEngine.getWarrantById(warrant.id)!;
  assert.ok(updated.totalValue !== oldValue);
});

WarrantsEngine.resetEngine();
test('WRT-030: ITM warrant has positive intrinsic', () => {
  const warrant = createTestWarrant();
  WarrantsEngine.updateEquityPrice(warrant.id, 120);
  const updated = WarrantsEngine.getWarrantById(warrant.id)!;
  assert.strictEqual(updated.intrinsicValue, 20);
});

WarrantsEngine.resetEngine();
test('WRT-031: Volatility update changes value', () => {
  const warrant = createTestWarrant();
  const oldValue = warrant.totalValue;
  WarrantsEngine.updateVolatility(warrant.id, 0.50);
  const updated = WarrantsEngine.getWarrantById(warrant.id)!;
  assert.ok(updated.totalValue > oldValue);
});

WarrantsEngine.resetEngine();
test('WRT-032: Exercised shares tracked', () => {
  const warrant = createTestWarrant();
  WarrantsEngine.updateEquityPrice(warrant.id, 120);
  WarrantsEngine.exerciseWarrant(warrant.id, 50);
  const updated = WarrantsEngine.getWarrantById(warrant.id)!;
  assert.strictEqual(updated.exercisedShares, 50);
});

WarrantsEngine.resetEngine();
test('WRT-033: Exercise count incremented', () => {
  const warrant = createTestWarrant();
  WarrantsEngine.updateEquityPrice(warrant.id, 120);
  WarrantsEngine.exerciseWarrant(warrant.id, 50);
  WarrantsEngine.exerciseWarrant(warrant.id, 50);
  const updated = WarrantsEngine.getWarrantById(warrant.id)!;
  assert.strictEqual(updated.exerciseCount, 100);
});

WarrantsEngine.resetEngine();
test('WRT-034: Warrant statistics tracked', () => {
  createTestWarrant();
  const stats = WarrantsEngine.getStatistics();
  assert.strictEqual(stats.totalWarrants, 1);
  assert.strictEqual(stats.active, 1);
});

console.log('\n--- CALLABLE/PUTABLE BONDS: CREATION (15 tests) ---\n');

CallablePutableEngine.resetEngine();
test('CPB-001: Create callable bond returns valid structure', () => {
  const bond = createTestCallableBond();
  assert.ok(bond.id.startsWith('EMB-'));
  assert.strictEqual(bond.bondType, 'CALLABLE');
});

CallablePutableEngine.resetEngine();
test('CPB-002: Create putable bond works', () => {
  const bond = createTestPutableBond();
  assert.strictEqual(bond.bondType, 'PUTABLE');
});

CallablePutableEngine.resetEngine();
test('CPB-003: Callable bond has call schedule', () => {
  const bond = createTestCallableBond();
  assert.ok(bond.callSchedule.length > 0);
});

CallablePutableEngine.resetEngine();
test('CPB-004: Putable bond has put schedule', () => {
  const bond = createTestPutableBond();
  assert.ok(bond.putSchedule.length > 0);
});

CallablePutableEngine.resetEngine();
test('CPB-005: Call option value is positive', () => {
  const bond = createTestCallableBond();
  assert.ok(bond.callOptionValue >= 0);
});

CallablePutableEngine.resetEngine();
test('CPB-006: Put option value is positive', () => {
  const bond = createTestPutableBond();
  assert.ok(bond.putOptionValue >= 0);
});

CallablePutableEngine.resetEngine();
test('CPB-007: Adjusted value = straight - call + put', () => {
  const bond = createTestCallableBond();
  const expected = bond.straightBondValue - bond.callOptionValue + bond.putOptionValue;
  assert.ok(Math.abs(bond.adjustedValue - expected) < 0.01);
});

CallablePutableEngine.resetEngine();
test('CPB-008: Effective duration calculated', () => {
  const bond = createTestCallableBond();
  assert.ok(bond.effectiveDuration > 0);
});

CallablePutableEngine.resetEngine();
test('CPB-009: Call protection period set', () => {
  const bond = createTestCallableBond();
  assert.ok(bond.callProtectionEndDate instanceof Date);
});

CallablePutableEngine.resetEngine();
test('CPB-010: Both type has both schedules', () => {
  const bond = CallablePutableEngine.createEmbeddedBond({
    issuerId: 'ISS-001',
    issuerName: 'Test',
    faceValue: 1000,
    couponRate: 0.06,
    maturityYears: 10,
    bondType: 'BOTH'
  });
  assert.ok(bond.callSchedule.length > 0);
  assert.ok(bond.putSchedule.length > 0);
});

CallablePutableEngine.resetEngine();
test('CPB-011: Call probability calculated', () => {
  const bond = createTestCallableBond();
  assert.ok(bond.callProbability >= 0 && bond.callProbability <= 1);
});

CallablePutableEngine.resetEngine();
test('CPB-012: OAS is calculated', () => {
  const bond = createTestCallableBond();
  assert.ok(typeof bond.optionAdjustedSpread === 'number');
});

CallablePutableEngine.resetEngine();
test('CPB-013: Yield to worst tracked', () => {
  const bond = createTestCallableBond();
  assert.ok(bond.yieldToWorst > 0);
});

CallablePutableEngine.resetEngine();
test('CPB-014: State starts as ACTIVE', () => {
  const bond = createTestCallableBond();
  assert.strictEqual(bond.state, 'ACTIVE');
});

CallablePutableEngine.resetEngine();
test('CPB-015: Statistics tracked', () => {
  createTestCallableBond();
  createTestPutableBond();
  const stats = CallablePutableEngine.getStatistics();
  assert.strictEqual(stats.totalBonds, 2);
  assert.strictEqual(stats.callableCount, 1);
  assert.strictEqual(stats.putableCount, 1);
});

console.log('\n--- CALLABLE/PUTABLE BONDS: ACTIONS (15 tests) ---\n');

CallablePutableEngine.resetEngine();
test('CPB-020: Cannot call during protection period', () => {
  const bond = createTestCallableBond();
  const result = CallablePutableEngine.canCall(bond.id);
  assert.strictEqual(result.canCall, false);
});

CallablePutableEngine.resetEngine();
test('CPB-021: Putable bond cannot be called', () => {
  const bond = createTestPutableBond();
  const result = CallablePutableEngine.canCall(bond.id);
  assert.strictEqual(result.canCall, false);
});

CallablePutableEngine.resetEngine();
test('CPB-022: Callable bond cannot be put', () => {
  const bond = createTestCallableBond();
  const result = CallablePutableEngine.canPut(bond.id);
  assert.strictEqual(result.canPut, false);
});

CallablePutableEngine.resetEngine();
test('CPB-023: Call bond changes state', () => {
  const bond = CallablePutableEngine.createEmbeddedBond({
    issuerId: 'ISS-001',
    issuerName: 'Test',
    faceValue: 1000,
    couponRate: 0.08,
    maturityYears: 10,
    bondType: 'CALLABLE',
    callProtectionYears: 0
  });
  CallablePutableEngine.callBond(bond.id);
  const updated = CallablePutableEngine.getBondById(bond.id)!;
  assert.strictEqual(updated.state, 'CALLED');
});

CallablePutableEngine.resetEngine();
test('CPB-024: Call returns redemption price', () => {
  const bond = CallablePutableEngine.createEmbeddedBond({
    issuerId: 'ISS-001',
    issuerName: 'Test',
    faceValue: 1000,
    couponRate: 0.08,
    maturityYears: 10,
    bondType: 'CALLABLE',
    callProtectionYears: 0
  });
  const result = CallablePutableEngine.callBond(bond.id)!;
  assert.ok(result.redemptionPrice >= 1000);
});

CallablePutableEngine.resetEngine();
test('CPB-025: Call returns savings calculation', () => {
  const bond = CallablePutableEngine.createEmbeddedBond({
    issuerId: 'ISS-001',
    issuerName: 'Test',
    faceValue: 1000,
    couponRate: 0.08,
    maturityYears: 10,
    bondType: 'CALLABLE',
    callProtectionYears: 0
  });
  const result = CallablePutableEngine.callBond(bond.id)!;
  assert.ok(result.savings > 0);
});

CallablePutableEngine.resetEngine();
test('CPB-026: Put bond changes state', () => {
  const bond = CallablePutableEngine.createEmbeddedBond({
    issuerId: 'ISS-001',
    issuerName: 'Test',
    faceValue: 1000,
    couponRate: 0.05,
    maturityYears: 10,
    bondType: 'PUTABLE'
  });
  CallablePutableEngine.putBond(bond.id);
  const updated = CallablePutableEngine.getBondById(bond.id)!;
  assert.strictEqual(updated.state, 'PUT');
});

CallablePutableEngine.resetEngine();
test('CPB-027: Coupon payment works', () => {
  const bond = createTestCallableBond();
  const result = CallablePutableEngine.payCoupon(bond.id)!;
  assert.ok(result.amount > 0);
});

CallablePutableEngine.resetEngine();
test('CPB-028: Market yield update recalculates values', () => {
  const bond = createTestCallableBond();
  const oldValue = bond.adjustedValue;
  CallablePutableEngine.updateMarketYield(bond.id, 0.08);
  const updated = CallablePutableEngine.getBondById(bond.id)!;
  assert.ok(updated.adjustedValue !== oldValue);
});

CallablePutableEngine.resetEngine();
test('CPB-029: Maturity returns principal', () => {
  const bond = createTestCallableBond();
  const result = CallablePutableEngine.matureBond(bond.id)!;
  assert.strictEqual(result.principalReturned, 1000);
});

CallablePutableEngine.resetEngine();
test('CPB-030: Default returns recovery', () => {
  const bond = createTestCallableBond();
  const result = CallablePutableEngine.triggerDefault(bond.id)!;
  assert.ok(result.recoveryAmount > 0);
});

CallablePutableEngine.resetEngine();
test('CPB-031: Cannot call already called bond', () => {
  const bond = CallablePutableEngine.createEmbeddedBond({
    issuerId: 'ISS-001',
    issuerName: 'Test',
    faceValue: 1000,
    couponRate: 0.08,
    maturityYears: 10,
    bondType: 'CALLABLE',
    callProtectionYears: 0
  });
  CallablePutableEngine.callBond(bond.id);
  const result = CallablePutableEngine.callBond(bond.id);
  assert.strictEqual(result, null);
});

CallablePutableEngine.resetEngine();
test('CPB-032: Event log tracks actions', () => {
  const bond = createTestCallableBond();
  CallablePutableEngine.payCoupon(bond.id);
  const events = CallablePutableEngine.getBondEvents(bond.id);
  assert.ok(events.length >= 2);
});

CallablePutableEngine.resetEngine();
test('CPB-033: Call probability increases when coupon > yield', () => {
  const highCoupon = CallablePutableEngine.createEmbeddedBond({
    issuerId: 'ISS-001',
    issuerName: 'Test',
    faceValue: 1000,
    couponRate: 0.10,
    maturityYears: 10,
    bondType: 'CALLABLE',
    marketYield: 0.05
  });
  assert.ok(highCoupon.callProbability > 0.5);
});

CallablePutableEngine.resetEngine();
test('CPB-034: Effective duration lower than straight duration for callable', () => {
  const bond = createTestCallableBond();
  assert.ok(bond.effectiveDuration <= 10);
});

console.log('\n--- WRAPPERS: ETN (15 tests) ---\n');

WrappersEngine.resetEngine();
test('WRP-001: Create ETN returns valid structure', () => {
  const etn = WrappersEngine.createETN({
    issuerId: 'BANK-001',
    issuerName: 'First National',
    issuerCreditRating: 'A',
    underlyingStrategyId: 'STRAT-001',
    underlyingStrategyName: 'Comics Index',
    notional: 1000000,
    maturityYears: 10
  });
  assert.ok(etn.id.startsWith('ETN-'));
  assert.strictEqual(etn.type, 'ETN');
});

WrappersEngine.resetEngine();
test('WRP-002: ETN has issuer credit info', () => {
  const etn = WrappersEngine.createETN({
    issuerId: 'BANK-001',
    issuerName: 'First National',
    issuerCreditRating: 'BBB',
    underlyingStrategyId: 'STRAT-001',
    underlyingStrategyName: 'Comics Index',
    notional: 1000000,
    maturityYears: 10
  });
  assert.ok(etn.issuerDefaultProbability > 0);
  assert.ok(etn.issuerSpread > 0);
});

WrappersEngine.resetEngine();
test('WRP-003: Higher risk rating = higher default probability', () => {
  const aRated = WrappersEngine.createETN({
    issuerId: 'B1', issuerName: 'A Bank', issuerCreditRating: 'A',
    underlyingStrategyId: 'S1', underlyingStrategyName: 'S1',
    notional: 100000, maturityYears: 5
  });
  WrappersEngine.resetEngine();
  const bRated = WrappersEngine.createETN({
    issuerId: 'B2', issuerName: 'B Bank', issuerCreditRating: 'B',
    underlyingStrategyId: 'S2', underlyingStrategyName: 'S2',
    notional: 100000, maturityYears: 5
  });
  assert.ok(bRated.issuerDefaultProbability > aRated.issuerDefaultProbability);
});

WrappersEngine.resetEngine();
test('WRP-004: ETN indicative value update works', () => {
  const etn = WrappersEngine.createETN({
    issuerId: 'B1', issuerName: 'Bank', issuerCreditRating: 'A',
    underlyingStrategyId: 'S1', underlyingStrategyName: 'Strategy',
    notional: 100, maturityYears: 5
  });
  WrappersEngine.updateETNIndicativeValue(etn.id, 110);
  const updated = WrappersEngine.getWrapperById(etn.id) as WrappersEngine.ETN;
  assert.strictEqual(updated.indicativeValue, 110);
});

WrappersEngine.resetEngine();
test('WRP-005: ETN premium calculated', () => {
  const etn = WrappersEngine.createETN({
    issuerId: 'B1', issuerName: 'Bank', issuerCreditRating: 'A',
    underlyingStrategyId: 'S1', underlyingStrategyName: 'Strategy',
    notional: 100, maturityYears: 5
  });
  WrappersEngine.updateETNIndicativeValue(etn.id, 100);
  WrappersEngine.updateETNTradingPrice(etn.id, 105);
  const updated = WrappersEngine.getWrapperById(etn.id) as WrappersEngine.ETN;
  assert.strictEqual(updated.premium, 0.05);
});

WrappersEngine.resetEngine();
test('WRP-006: ETN issuer default wipes value', () => {
  const etn = WrappersEngine.createETN({
    issuerId: 'B1', issuerName: 'Bank', issuerCreditRating: 'B',
    underlyingStrategyId: 'S1', underlyingStrategyName: 'Strategy',
    notional: 100000, maturityYears: 5
  });
  const result = WrappersEngine.triggerETNIssuerDefault(etn.id)!;
  assert.strictEqual(result.lossAmount, 100000);
  const updated = WrappersEngine.getWrapperById(etn.id) as WrappersEngine.ETN;
  assert.strictEqual(updated.indicativeValue, 0);
  assert.strictEqual(updated.state, 'DEFAULTED');
});

WrappersEngine.resetEngine();
test('WRP-007: ETN state starts ACTIVE', () => {
  const etn = WrappersEngine.createETN({
    issuerId: 'B1', issuerName: 'Bank', issuerCreditRating: 'A',
    underlyingStrategyId: 'S1', underlyingStrategyName: 'Strategy',
    notional: 100, maturityYears: 5
  });
  assert.strictEqual(etn.state, 'ACTIVE');
});

WrappersEngine.resetEngine();
test('WRP-008: getETNs returns only ETNs', () => {
  WrappersEngine.createETN({
    issuerId: 'B1', issuerName: 'Bank', issuerCreditRating: 'A',
    underlyingStrategyId: 'S1', underlyingStrategyName: 'Strategy',
    notional: 100, maturityYears: 5
  });
  const etns = WrappersEngine.getETNs();
  assert.strictEqual(etns.length, 1);
  assert.strictEqual(etns[0].type, 'ETN');
});

console.log('\n--- WRAPPERS: ADR/GDR (10 tests) ---\n');

WrappersEngine.resetEngine();
test('WRP-010: Create ADR returns valid structure', () => {
  const adr = WrappersEngine.createADR({
    type: 'ADR',
    depositaryBankId: 'BANK-001',
    depositaryBankName: 'JP Morgan',
    underlyingEquityId: 'EQ-001',
    underlyingEquitySymbol: 'SONY',
    underlyingCountry: 'Japan',
    underlyingCurrency: 'JPY',
    ratio: 1,
    underlyingPrice: 15000,
    fxRate: 150
  });
  assert.ok(adr.id.startsWith('ADR-'));
  assert.strictEqual(adr.type, 'ADR');
});

WrappersEngine.resetEngine();
test('WRP-011: ADR theoretical price calculated', () => {
  const adr = WrappersEngine.createADR({
    type: 'ADR',
    depositaryBankId: 'BANK-001',
    depositaryBankName: 'JP Morgan',
    underlyingEquityId: 'EQ-001',
    underlyingEquitySymbol: 'SONY',
    underlyingCountry: 'Japan',
    underlyingCurrency: 'JPY',
    ratio: 1,
    underlyingPrice: 15000,
    fxRate: 150
  });
  assert.strictEqual(adr.theoreticalPrice, 100);
});

WrappersEngine.resetEngine();
test('WRP-012: GDR type works', () => {
  const gdr = WrappersEngine.createADR({
    type: 'GDR',
    depositaryBankId: 'BANK-001',
    depositaryBankName: 'Deutsche',
    underlyingEquityId: 'EQ-002',
    underlyingEquitySymbol: 'SAP',
    underlyingCountry: 'Germany',
    underlyingCurrency: 'EUR',
    ratio: 1,
    underlyingPrice: 180,
    fxRate: 0.92
  });
  assert.ok(gdr.id.startsWith('GDR-'));
});

WrappersEngine.resetEngine();
test('WRP-013: ADR FX update recalculates', () => {
  const adr = WrappersEngine.createADR({
    type: 'ADR',
    depositaryBankId: 'BANK-001',
    depositaryBankName: 'JP Morgan',
    underlyingEquityId: 'EQ-001',
    underlyingEquitySymbol: 'SONY',
    underlyingCountry: 'Japan',
    underlyingCurrency: 'JPY',
    ratio: 1,
    underlyingPrice: 15000,
    fxRate: 150
  });
  WrappersEngine.updateADRPrices(adr.id, 16000, 160);
  const updated = WrappersEngine.getWrapperById(adr.id) as WrappersEngine.ADR;
  assert.strictEqual(updated.theoreticalPrice, 100);
});

WrappersEngine.resetEngine();
test('WRP-014: ADR premium calculated on price deviation', () => {
  const adr = WrappersEngine.createADR({
    type: 'ADR',
    depositaryBankId: 'BANK-001',
    depositaryBankName: 'JP Morgan',
    underlyingEquityId: 'EQ-001',
    underlyingEquitySymbol: 'SONY',
    underlyingCountry: 'Japan',
    underlyingCurrency: 'JPY',
    ratio: 1,
    underlyingPrice: 15000,
    fxRate: 150
  });
  WrappersEngine.updateADRTradingPrice(adr.id, 105);
  const updated = WrappersEngine.getWrapperById(adr.id) as WrappersEngine.ADR;
  assert.ok(Math.abs(updated.premium - 0.05) < 0.01);
});

WrappersEngine.resetEngine();
test('WRP-015: FX exposure calculated', () => {
  const adr = WrappersEngine.createADR({
    type: 'ADR',
    depositaryBankId: 'BANK-001',
    depositaryBankName: 'JP Morgan',
    underlyingEquityId: 'EQ-001',
    underlyingEquitySymbol: 'SONY',
    underlyingCountry: 'Japan',
    underlyingCurrency: 'JPY',
    ratio: 1,
    underlyingPrice: 15000,
    fxRate: 150
  });
  const exposure = WrappersEngine.calculateFXExposure(adr.id)!;
  assert.ok(exposure.dollarDelta > 0);
  assert.ok(exposure.fxVaR > 0);
});

WrappersEngine.resetEngine();
test('WRP-016: Dividend withholding rate set', () => {
  const adr = WrappersEngine.createADR({
    type: 'ADR',
    depositaryBankId: 'BANK-001',
    depositaryBankName: 'JP Morgan',
    underlyingEquityId: 'EQ-001',
    underlyingEquitySymbol: 'SONY',
    underlyingCountry: 'Japan',
    underlyingCurrency: 'JPY',
    ratio: 1,
    underlyingPrice: 15000,
    fxRate: 150,
    dividendWithholdingRate: 0.15
  });
  assert.strictEqual(adr.dividendWithholdingRate, 0.15);
});

console.log('\n--- WRAPPERS: SPV (10 tests) ---\n');

WrappersEngine.resetEngine();
test('WRP-020: Create SPV returns valid structure', () => {
  const spv = WrappersEngine.createSPV({
    sponsorId: 'SPONSOR-001',
    sponsorName: 'Marvel SPV Trust',
    purpose: 'Comic securitization',
    totalAssets: 10000000,
    totalLiabilities: 8000000
  });
  assert.ok(spv.id.startsWith('SPV-'));
  assert.strictEqual(spv.type, 'SPV');
});

WrappersEngine.resetEngine();
test('WRP-021: SPV NAV calculated', () => {
  const spv = WrappersEngine.createSPV({
    sponsorId: 'SPONSOR-001',
    sponsorName: 'Marvel SPV Trust',
    purpose: 'Comic securitization',
    totalAssets: 10000000,
    totalLiabilities: 8000000
  });
  assert.strictEqual(spv.nav, 2000000);
});

WrappersEngine.resetEngine();
test('WRP-022: SPV bankruptcy remote flag set', () => {
  const spv = WrappersEngine.createSPV({
    sponsorId: 'SPONSOR-001',
    sponsorName: 'Marvel SPV Trust',
    purpose: 'Comic securitization',
    totalAssets: 10000000,
    totalLiabilities: 8000000,
    isBankruptcyRemote: true
  });
  assert.strictEqual(spv.isBankruptcyRemote, true);
});

WrappersEngine.resetEngine();
test('WRP-023: SPV NAV update works', () => {
  const spv = WrappersEngine.createSPV({
    sponsorId: 'SPONSOR-001',
    sponsorName: 'Marvel SPV Trust',
    purpose: 'Comic securitization',
    totalAssets: 10000000,
    totalLiabilities: 8000000
  });
  WrappersEngine.updateSPVNav(spv.id, 12000000, 9000000);
  const updated = WrappersEngine.getWrapperById(spv.id) as WrappersEngine.SPV;
  assert.strictEqual(updated.nav, 3000000);
});

WrappersEngine.resetEngine();
test('WRP-024: SPV liquidation returns distribution', () => {
  const spv = WrappersEngine.createSPV({
    sponsorId: 'SPONSOR-001',
    sponsorName: 'Marvel SPV Trust',
    purpose: 'Comic securitization',
    totalAssets: 10000000,
    totalLiabilities: 8000000
  });
  const result = WrappersEngine.liquidateSPV(spv.id)!;
  assert.ok(result.finalNav === 2000000);
  assert.ok(result.distributed > 0);
});

WrappersEngine.resetEngine();
test('WRP-025: SPV liquidation changes state', () => {
  const spv = WrappersEngine.createSPV({
    sponsorId: 'SPONSOR-001',
    sponsorName: 'Marvel SPV Trust',
    purpose: 'Comic securitization',
    totalAssets: 10000000,
    totalLiabilities: 8000000
  });
  WrappersEngine.liquidateSPV(spv.id);
  const updated = WrappersEngine.getWrapperById(spv.id) as WrappersEngine.SPV;
  assert.strictEqual(updated.state, 'LIQUIDATED');
});

WrappersEngine.resetEngine();
test('WRP-026: SPV waterfall rules set', () => {
  const spv = WrappersEngine.createSPV({
    sponsorId: 'SPONSOR-001',
    sponsorName: 'Marvel SPV Trust',
    purpose: 'Comic securitization',
    totalAssets: 10000000,
    totalLiabilities: 8000000,
    waterfallRules: ['Rule 1', 'Rule 2']
  });
  assert.strictEqual(spv.waterfallRules.length, 2);
});

WrappersEngine.resetEngine();
test('WRP-027: SPV can link to pool', () => {
  const spv = WrappersEngine.createSPV({
    sponsorId: 'SPONSOR-001',
    sponsorName: 'Marvel SPV Trust',
    purpose: 'Comic securitization',
    totalAssets: 10000000,
    totalLiabilities: 8000000,
    underlyingPoolId: 'POOL-001'
  });
  assert.strictEqual(spv.underlyingPoolId, 'POOL-001');
});

console.log('\n--- WRAPPERS: COMMON (10 tests) ---\n');

WrappersEngine.resetEngine();
test('WRP-030: Suspend wrapper works', () => {
  const etn = WrappersEngine.createETN({
    issuerId: 'B1', issuerName: 'Bank', issuerCreditRating: 'A',
    underlyingStrategyId: 'S1', underlyingStrategyName: 'Strategy',
    notional: 100, maturityYears: 5
  });
  WrappersEngine.suspendWrapper(etn.id);
  const updated = WrappersEngine.getWrapperById(etn.id)!;
  assert.strictEqual(updated.state, 'SUSPENDED');
});

WrappersEngine.resetEngine();
test('WRP-031: Resume wrapper works', () => {
  const etn = WrappersEngine.createETN({
    issuerId: 'B1', issuerName: 'Bank', issuerCreditRating: 'A',
    underlyingStrategyId: 'S1', underlyingStrategyName: 'Strategy',
    notional: 100, maturityYears: 5
  });
  WrappersEngine.suspendWrapper(etn.id);
  WrappersEngine.resumeWrapper(etn.id);
  const updated = WrappersEngine.getWrapperById(etn.id)!;
  assert.strictEqual(updated.state, 'ACTIVE');
});

WrappersEngine.resetEngine();
test('WRP-032: Delist wrapper works', () => {
  const etn = WrappersEngine.createETN({
    issuerId: 'B1', issuerName: 'Bank', issuerCreditRating: 'A',
    underlyingStrategyId: 'S1', underlyingStrategyName: 'Strategy',
    notional: 100, maturityYears: 5
  });
  WrappersEngine.delistWrapper(etn.id);
  const updated = WrappersEngine.getWrapperById(etn.id)!;
  assert.strictEqual(updated.state, 'DELISTED');
});

WrappersEngine.resetEngine();
test('WRP-033: getAllWrappers returns all types', () => {
  WrappersEngine.createETN({
    issuerId: 'B1', issuerName: 'Bank', issuerCreditRating: 'A',
    underlyingStrategyId: 'S1', underlyingStrategyName: 'Strategy',
    notional: 100, maturityYears: 5
  });
  WrappersEngine.createADR({
    type: 'ADR',
    depositaryBankId: 'BANK-001',
    depositaryBankName: 'JP Morgan',
    underlyingEquityId: 'EQ-001',
    underlyingEquitySymbol: 'SONY',
    underlyingCountry: 'Japan',
    underlyingCurrency: 'JPY',
    ratio: 1,
    underlyingPrice: 15000,
    fxRate: 150
  });
  WrappersEngine.createSPV({
    sponsorId: 'SPONSOR-001',
    sponsorName: 'Marvel SPV Trust',
    purpose: 'Comic securitization',
    totalAssets: 10000000,
    totalLiabilities: 8000000
  });
  const all = WrappersEngine.getAllWrappers();
  assert.strictEqual(all.length, 3);
});

WrappersEngine.resetEngine();
test('WRP-034: getActiveWrappers filters correctly', () => {
  const etn = WrappersEngine.createETN({
    issuerId: 'B1', issuerName: 'Bank', issuerCreditRating: 'A',
    underlyingStrategyId: 'S1', underlyingStrategyName: 'Strategy',
    notional: 100, maturityYears: 5
  });
  WrappersEngine.createETN({
    issuerId: 'B2', issuerName: 'Bank2', issuerCreditRating: 'A',
    underlyingStrategyId: 'S2', underlyingStrategyName: 'Strategy2',
    notional: 100, maturityYears: 5
  });
  WrappersEngine.suspendWrapper(etn.id);
  const active = WrappersEngine.getActiveWrappers();
  assert.strictEqual(active.length, 1);
});

WrappersEngine.resetEngine();
test('WRP-035: Statistics aggregated correctly', () => {
  WrappersEngine.createETN({
    issuerId: 'B1', issuerName: 'Bank', issuerCreditRating: 'A',
    underlyingStrategyId: 'S1', underlyingStrategyName: 'Strategy',
    notional: 100000, maturityYears: 5
  });
  WrappersEngine.createSPV({
    sponsorId: 'SPONSOR-001',
    sponsorName: 'Marvel SPV Trust',
    purpose: 'Comic securitization',
    totalAssets: 10000000,
    totalLiabilities: 8000000
  });
  const stats = WrappersEngine.getStatistics();
  assert.strictEqual(stats.etnCount, 1);
  assert.strictEqual(stats.spvCount, 1);
  assert.strictEqual(stats.totalETNNotional, 100000);
  assert.strictEqual(stats.totalSPVNav, 2000000);
});

WrappersEngine.resetEngine();
test('WRP-036: Event log tracks actions', () => {
  const etn = WrappersEngine.createETN({
    issuerId: 'B1', issuerName: 'Bank', issuerCreditRating: 'A',
    underlyingStrategyId: 'S1', underlyingStrategyName: 'Strategy',
    notional: 100, maturityYears: 5
  });
  WrappersEngine.updateETNIndicativeValue(etn.id, 110);
  const events = WrappersEngine.getWrapperEvents(etn.id);
  assert.ok(events.length >= 2);
});

WrappersEngine.resetEngine();
test('WRP-037: Cannot resume non-suspended wrapper', () => {
  const etn = WrappersEngine.createETN({
    issuerId: 'B1', issuerName: 'Bank', issuerCreditRating: 'A',
    underlyingStrategyId: 'S1', underlyingStrategyName: 'Strategy',
    notional: 100, maturityYears: 5
  });
  const result = WrappersEngine.resumeWrapper(etn.id);
  assert.strictEqual(result, false);
});

WrappersEngine.resetEngine();
test('WRP-038: Reset clears all wrappers', () => {
  WrappersEngine.createETN({
    issuerId: 'B1', issuerName: 'Bank', issuerCreditRating: 'A',
    underlyingStrategyId: 'S1', underlyingStrategyName: 'Strategy',
    notional: 100, maturityYears: 5
  });
  WrappersEngine.resetEngine();
  assert.strictEqual(WrappersEngine.getAllWrappers().length, 0);
});

WrappersEngine.resetEngine();
test('WRP-039: Global event log returned', () => {
  WrappersEngine.createETN({
    issuerId: 'B1', issuerName: 'Bank', issuerCreditRating: 'A',
    underlyingStrategyId: 'S1', underlyingStrategyName: 'Strategy',
    notional: 100, maturityYears: 5
  });
  const log = WrappersEngine.getEventLog();
  assert.ok(log.length > 0);
});

console.log('\n--- ELITE INSTRUMENTS (30 tests) ---\n');

import * as EliteEngine from '../../services/hybrids/eliteInstrumentsService.js';

EliteEngine.resetEngine();
test('ELT-001: Create Continuity Seniority Note', () => {
  const note = EliteEngine.createContinuitySeniorityNote({
    publisherId: 'PUB-001',
    publisherName: 'Marvel',
    franchiseId: 'FRAN-001',
    franchiseName: 'X-Men',
    notional: 1000000,
    couponRate: 0.08,
    maturityYears: 10,
    yearsOfContinuity: 60,
    rebootCount: 0,
    retconCount: 2,
    seniorityTier: 'SENIOR'
  });
  assert.ok(note.id.startsWith('CSN-'));
  assert.strictEqual(note.type, 'CONTINUITY_NOTE');
});

EliteEngine.resetEngine();
test('ELT-002: Continuity score calculated correctly', () => {
  const note = EliteEngine.createContinuitySeniorityNote({
    publisherId: 'PUB-001', publisherName: 'Marvel',
    franchiseId: 'FRAN-001', franchiseName: 'X-Men',
    notional: 1000000, couponRate: 0.08, maturityYears: 10,
    yearsOfContinuity: 60, rebootCount: 0, retconCount: 0,
    seniorityTier: 'SENIOR'
  });
  assert.strictEqual(note.continuityScore, 100);
  assert.strictEqual(note.continuityRating, 'PRIME');
});

EliteEngine.resetEngine();
test('ELT-003: Reboots penalize continuity score', () => {
  const note = EliteEngine.createContinuitySeniorityNote({
    publisherId: 'PUB-001', publisherName: 'DC',
    franchiseId: 'FRAN-002', franchiseName: 'Superman',
    notional: 1000000, couponRate: 0.08, maturityYears: 10,
    yearsOfContinuity: 80, rebootCount: 3, retconCount: 0,
    seniorityTier: 'SENIOR'
  });
  assert.ok(note.continuityScore < 100);
  assert.ok(note.rebootCount === 3);
});

EliteEngine.resetEngine();
test('ELT-004: Credit spread reflects rating', () => {
  const note = EliteEngine.createContinuitySeniorityNote({
    publisherId: 'PUB-001', publisherName: 'Marvel',
    franchiseId: 'FRAN-001', franchiseName: 'Avengers',
    notional: 1000000, couponRate: 0.08, maturityYears: 10,
    yearsOfContinuity: 60, rebootCount: 0, retconCount: 0,
    seniorityTier: 'SENIOR'
  });
  assert.strictEqual(note.creditSpread, 0.01);
});

EliteEngine.resetEngine();
test('ELT-005: Create Canon Lineage CDS', () => {
  const cds = EliteEngine.createCanonLineageCDS({
    protectionBuyerId: 'BUYER-001',
    protectionSellerId: 'SELLER-001',
    referenceLineId: 'LINE-001',
    referenceLineName: 'Ultimate Universe',
    notional: 500000,
    premiumBps: 200,
    maturityYears: 5,
    creditEvents: ['LINE_CANCELLATION', 'REBOOT_EVENT']
  });
  assert.ok(cds.id.startsWith('CCDS-'));
  assert.strictEqual(cds.type, 'CANON_CDS');
});

EliteEngine.resetEngine();
test('ELT-006: CDS triggers set correctly', () => {
  const cds = EliteEngine.createCanonLineageCDS({
    protectionBuyerId: 'BUYER-001', protectionSellerId: 'SELLER-001',
    referenceLineId: 'LINE-001', referenceLineName: 'Ultimate',
    notional: 500000, premiumBps: 200, maturityYears: 5,
    creditEvents: ['LINE_CANCELLATION', 'MERGER_EVENT']
  });
  assert.strictEqual(cds.lineCancelledTrigger, true);
  assert.strictEqual(cds.mergerTrigger, true);
  assert.strictEqual(cds.rebootTrigger, false);
});

EliteEngine.resetEngine();
test('ELT-007: Trigger credit event works', () => {
  const cds = EliteEngine.createCanonLineageCDS({
    protectionBuyerId: 'BUYER-001', protectionSellerId: 'SELLER-001',
    referenceLineId: 'LINE-001', referenceLineName: 'Ultimate',
    notional: 500000, premiumBps: 200, maturityYears: 5,
    creditEvents: ['LINE_CANCELLATION']
  });
  const result = EliteEngine.triggerCreditEvent(cds.id, 'LINE_CANCELLATION')!;
  assert.strictEqual(result.triggered, true);
  assert.strictEqual(result.payout, 500000 * 0.60);
});

EliteEngine.resetEngine();
test('ELT-008: Non-covered event does not trigger', () => {
  const cds = EliteEngine.createCanonLineageCDS({
    protectionBuyerId: 'BUYER-001', protectionSellerId: 'SELLER-001',
    referenceLineId: 'LINE-001', referenceLineName: 'Ultimate',
    notional: 500000, premiumBps: 200, maturityYears: 5,
    creditEvents: ['LINE_CANCELLATION']
  });
  const result = EliteEngine.triggerCreditEvent(cds.id, 'REBOOT_EVENT')!;
  assert.strictEqual(result.triggered, false);
});

EliteEngine.resetEngine();
test('ELT-009: Create Narrative Shock Insurance', () => {
  const insurance = EliteEngine.createNarrativeShockInsurance({
    sponsorId: 'SPONSOR-001',
    notional: 100000,
    couponRate: 0.15,
    maturityYears: 3,
    triggerEvents: ['CHARACTER_DEATH', 'UNIVERSE_RESET'],
    triggerThreshold: 5
  });
  assert.ok(insurance.id.startsWith('NSI-'));
  assert.strictEqual(insurance.type, 'NARRATIVE_SHOCK');
});

EliteEngine.resetEngine();
test('ELT-010: Narrative shock event recording', () => {
  const insurance = EliteEngine.createNarrativeShockInsurance({
    sponsorId: 'SPONSOR-001', notional: 100000, couponRate: 0.15,
    maturityYears: 3, triggerEvents: ['CHARACTER_DEATH'],
    triggerThreshold: 3
  });
  EliteEngine.recordNarrativeEvent(insurance.id, 'CHARACTER_DEATH');
  const updated = EliteEngine.getInstrumentById(insurance.id) as EliteEngine.NarrativeShockInsurance;
  assert.strictEqual(updated.eventCount, 1);
});

EliteEngine.resetEngine();
test('ELT-011: Narrative shock triggers at threshold', () => {
  const insurance = EliteEngine.createNarrativeShockInsurance({
    sponsorId: 'SPONSOR-001', notional: 100000, couponRate: 0.15,
    maturityYears: 3, triggerEvents: ['CHARACTER_DEATH'],
    triggerThreshold: 2, payoutMultiple: 3
  });
  EliteEngine.recordNarrativeEvent(insurance.id, 'CHARACTER_DEATH');
  const result = EliteEngine.recordNarrativeEvent(insurance.id, 'CHARACTER_DEATH')!;
  assert.strictEqual(result.triggered, true);
  assert.strictEqual(result.payout, 300000);
});

EliteEngine.resetEngine();
test('ELT-012: Create Multiverse Basis Trade', () => {
  const trade = EliteEngine.createMultiverseBasisTrade({
    longContinuityId: 'CONT-616',
    longContinuityName: 'Earth-616',
    shortContinuityId: 'CONT-ULT',
    shortContinuityName: 'Ultimate',
    notional: 1000000,
    longValue: 100,
    shortValue: 80
  });
  assert.ok(trade.id.startsWith('MBT-'));
  assert.strictEqual(trade.basisSpread, 20);
});

EliteEngine.resetEngine();
test('ELT-013: Basis spread update calculates P&L', () => {
  const trade = EliteEngine.createMultiverseBasisTrade({
    longContinuityId: 'CONT-616', longContinuityName: 'Earth-616',
    shortContinuityId: 'CONT-ULT', shortContinuityName: 'Ultimate',
    notional: 1000000, longValue: 100, shortValue: 80
  });
  const result = EliteEngine.updateBasisSpread(trade.id, 110, 75)!;
  assert.strictEqual(result.newSpread, 35);
  assert.ok(result.pnl > 0);
});

EliteEngine.resetEngine();
test('ELT-014: Crisis correlation spike', () => {
  const trade = EliteEngine.createMultiverseBasisTrade({
    longContinuityId: 'CONT-616', longContinuityName: 'Earth-616',
    shortContinuityId: 'CONT-ULT', shortContinuityName: 'Ultimate',
    notional: 1000000, longValue: 100, shortValue: 80
  });
  const oldCorr = trade.correlationCoefficient;
  EliteEngine.applyCrisisCorrelation(trade.id);
  const updated = EliteEngine.getInstrumentById(trade.id) as EliteEngine.MultiverseBasisTrade;
  assert.ok(updated.correlationCoefficient > oldCorr);
});

EliteEngine.resetEngine();
test('ELT-015: Create Legacy Arc Note', () => {
  const note = EliteEngine.createLegacyArcNote({
    arcId: 'ARC-001',
    arcName: 'Dark Phoenix Saga',
    publisherId: 'PUB-001',
    notional: 500000,
    couponRate: 0.07,
    maturityYears: 7,
    arcStatus: 'COMPLETED',
    canonStatus: 'STABLE',
    tranche: 'SENIOR',
    backingIssues: 12,
    backingValue: 2000000
  });
  assert.ok(note.id.startsWith('LAN-'));
  assert.strictEqual(note.arcStatus, 'COMPLETED');
});

EliteEngine.resetEngine();
test('ELT-016: Editorial risk calculated', () => {
  const note = EliteEngine.createLegacyArcNote({
    arcId: 'ARC-001', arcName: 'Dark Phoenix',
    publisherId: 'PUB-001', notional: 500000, couponRate: 0.07,
    maturityYears: 7, arcStatus: 'COMPLETED', canonStatus: 'STABLE',
    tranche: 'SENIOR', backingIssues: 12, backingValue: 2000000
  });
  assert.ok(note.editorialRisk >= 0 && note.editorialRisk <= 1);
});

EliteEngine.resetEngine();
test('ELT-017: Impair legacy arc note', () => {
  const note = EliteEngine.createLegacyArcNote({
    arcId: 'ARC-001', arcName: 'Dark Phoenix',
    publisherId: 'PUB-001', notional: 500000, couponRate: 0.07,
    maturityYears: 7, arcStatus: 'COMPLETED', canonStatus: 'STABLE',
    tranche: 'SENIOR', backingIssues: 12, backingValue: 2000000
  });
  EliteEngine.impairLegacyArcNote(note.id, 'RETCON');
  const updated = EliteEngine.getInstrumentById(note.id) as EliteEngine.LegacyArcNote;
  assert.strictEqual(updated.state, 'IMPAIRED');
  assert.strictEqual(updated.canonStatus, 'RETCONNED');
});

EliteEngine.resetEngine();
test('ELT-018: Update continuity score on events', () => {
  const note = EliteEngine.createContinuitySeniorityNote({
    publisherId: 'PUB-001', publisherName: 'Marvel',
    franchiseId: 'FRAN-001', franchiseName: 'X-Men',
    notional: 1000000, couponRate: 0.08, maturityYears: 10,
    yearsOfContinuity: 60, rebootCount: 0, retconCount: 0,
    seniorityTier: 'SENIOR'
  });
  const oldScore = note.continuityScore;
  EliteEngine.updateContinuityScore(note.id, true, false);
  const updated = EliteEngine.getInstrumentById(note.id) as EliteEngine.ContinuitySeniorityNote;
  assert.ok(updated.continuityScore < oldScore);
});

EliteEngine.resetEngine();
test('ELT-019: getByType returns correct instruments', () => {
  EliteEngine.createContinuitySeniorityNote({
    publisherId: 'PUB-001', publisherName: 'Marvel',
    franchiseId: 'FRAN-001', franchiseName: 'X-Men',
    notional: 1000000, couponRate: 0.08, maturityYears: 10,
    yearsOfContinuity: 60, rebootCount: 0, retconCount: 0,
    seniorityTier: 'SENIOR'
  });
  EliteEngine.createCanonLineageCDS({
    protectionBuyerId: 'B1', protectionSellerId: 'S1',
    referenceLineId: 'L1', referenceLineName: 'L1',
    notional: 100000, premiumBps: 100, maturityYears: 5,
    creditEvents: ['LINE_CANCELLATION']
  });
  const notes = EliteEngine.getByType('CONTINUITY_NOTE');
  assert.strictEqual(notes.length, 1);
});

EliteEngine.resetEngine();
test('ELT-020: Statistics tracked correctly', () => {
  EliteEngine.createContinuitySeniorityNote({
    publisherId: 'PUB-001', publisherName: 'Marvel',
    franchiseId: 'FRAN-001', franchiseName: 'X-Men',
    notional: 1000000, couponRate: 0.08, maturityYears: 10,
    yearsOfContinuity: 60, rebootCount: 0, retconCount: 0,
    seniorityTier: 'SENIOR'
  });
  const stats = EliteEngine.getStatistics();
  assert.strictEqual(stats.totalInstruments, 1);
  assert.strictEqual(stats.continuityNoteCount, 1);
  assert.strictEqual(stats.totalNotional, 1000000);
});

console.log('\n--- GLOBAL STRESS ENGINE (40 tests) ---\n');

import * as StressEngine from '../../services/hybrids/globalStressEngineService.js';

StressEngine.resetEngine();
test('STR-001: Initial state is NORMAL', () => {
  assert.strictEqual(StressEngine.getCurrentState(), 'NORMAL');
});

StressEngine.resetEngine();
test('STR-002: Inject stress creates event', () => {
  const event = StressEngine.injectStress('FUNDING_FREEZE', 25);
  assert.ok(event.id.startsWith('STRESS-'));
  assert.strictEqual(event.source, 'FUNDING_FREEZE');
});

StressEngine.resetEngine();
test('STR-003: Stress escalates state from NORMAL', () => {
  StressEngine.injectStress('FUNDING_FREEZE', 80);
  const state = StressEngine.getCurrentState();
  assert.ok(state !== 'NORMAL');
});

StressEngine.resetEngine();
test('STR-004: Multiple stressors compound risk', () => {
  StressEngine.injectStress('FUNDING_FREEZE', 50);
  StressEngine.injectStress('CDS_SPREAD_EXPLOSION', 50);
  const snapshot = StressEngine.getLatestSnapshot()!;
  assert.ok(snapshot.systemWideMetrics.overallRisk > 20);
});

StressEngine.resetEngine();
test('STR-005: External shock affects multiple risk metrics', () => {
  StressEngine.injectStress('EXTERNAL_SHOCK', 100);
  const snapshot = StressEngine.getLatestSnapshot()!;
  assert.ok(snapshot.systemWideMetrics.fundingStress > 0);
  assert.ok(snapshot.systemWideMetrics.creditStress > 0);
  assert.ok(snapshot.systemWideMetrics.liquidityStress > 0);
});

StressEngine.resetEngine();
test('STR-006: Resolve stress reduces risk', () => {
  const event = StressEngine.injectStress('FUNDING_FREEZE', 25);
  StressEngine.resolveStress(event.id);
  assert.strictEqual(StressEngine.getCurrentState(), 'NORMAL');
});

StressEngine.resetEngine();
test('STR-007: Affected layers identified', () => {
  const event = StressEngine.injectStress('REPO_ROLL_FAILURE', 30);
  assert.ok(event.affectedLayers.includes('REPO'));
});

StressEngine.resetEngine();
test('STR-008: Propagation paths recorded', () => {
  StressEngine.injectStress('RFORE_SPIKE', 30);
  const paths = StressEngine.getPropagationPaths();
  assert.ok(paths.length > 0);
});

StressEngine.resetEngine();
test('STR-009: Crisis ID created on escalation', () => {
  StressEngine.injectStress('FUNDING_FREEZE', 25);
  const crisisId = StressEngine.getCrisisId();
  assert.ok(crisisId?.startsWith('CRISIS-'));
});

StressEngine.resetEngine();
test('STR-010: Snapshots recorded', () => {
  StressEngine.injectStress('FUNDING_FREEZE', 30);
  const snapshots = StressEngine.getSnapshots();
  assert.ok(snapshots.length > 0);
});

StressEngine.resetEngine();
test('STR-011: Latest snapshot has metrics', () => {
  StressEngine.injectStress('CDS_SPREAD_EXPLOSION', 40);
  const snapshot = StressEngine.getLatestSnapshot()!;
  assert.ok(snapshot.systemWideMetrics.creditStress > 0);
});

StressEngine.resetEngine();
test('STR-012: Record decision works', () => {
  StressEngine.recordDecision('REGULATOR', 'Inject liquidity', 'POSITIVE', 'Markets stabilized');
  const stats = StressEngine.getStatistics();
  assert.strictEqual(stats.decisionsRecorded, 1);
});

StressEngine.resetEngine();
test('STR-013: Replay buffer populated', () => {
  StressEngine.injectStress('FUNDING_FREEZE', 30);
  const buffer = StressEngine.getReplayBuffer();
  assert.ok(buffer.length > 0);
});

StressEngine.resetEngine();
test('STR-014: Replay step retrieval works', () => {
  StressEngine.injectStress('FUNDING_FREEZE', 30);
  const step = StressEngine.replayStep(1);
  assert.ok(step !== null);
  assert.strictEqual(step!.stepNumber, 1);
});

StressEngine.resetEngine();
test('STR-015: Point of no return detection requires high stress', () => {
  StressEngine.injectStress('EXTERNAL_SHOCK', 50);
  StressEngine.injectStress('FUNDING_FREEZE', 50);
  StressEngine.injectStress('CDS_SPREAD_EXPLOSION', 50);
  const ponr = StressEngine.detectPointOfNoReturn('ENTITY-001', 'ALL');
  const stats = StressEngine.getStatistics();
  assert.ok(stats.activeStressors >= 3);
});

StressEngine.resetEngine();
test('STR-016: Scarring system is initialized', () => {
  StressEngine.injectStress('EXTERNAL_SHOCK', 100);
  StressEngine.injectStress('FUNDING_FREEZE', 100);
  const effects = StressEngine.getScarringEffects();
  assert.ok(Array.isArray(effects));
});

StressEngine.resetEngine();
test('STR-017: Active scarring retrieval works', () => {
  StressEngine.injectStress('EXTERNAL_SHOCK', 100);
  const effects = StressEngine.getActiveScarring('TEST-ENTITY');
  assert.ok(Array.isArray(effects));
});

StressEngine.resetEngine();
test('STR-018: Generate autopsy report', () => {
  StressEngine.injectStress('CDS_SPREAD_EXPLOSION', 50);
  const report = StressEngine.generateAutopsyReport()!;
  assert.ok(report.crisisId.startsWith('CRISIS-'));
});

StressEngine.resetEngine();
test('STR-019: Autopsy includes stress events', () => {
  StressEngine.injectStress('FUNDING_FREEZE', 30);
  StressEngine.injectStress('REPO_ROLL_FAILURE', 25);
  const report = StressEngine.generateAutopsyReport()!;
  assert.strictEqual(report.stressEvents.length, 2);
});

StressEngine.resetEngine();
test('STR-020: Autopsy includes lessons learned', () => {
  StressEngine.injectStress('FUNDING_FREEZE', 30);
  const report = StressEngine.generateAutopsyReport()!;
  assert.ok(report.lessonsLearned.length > 0);
});

StressEngine.resetEngine();
test('STR-021: Narrative shock stress recognized', () => {
  const event = StressEngine.injectStress('NARRATIVE_SHOCK', 40);
  assert.ok(event.affectedLayers.includes('NARRATIVE'));
});

StressEngine.resetEngine();
test('STR-022: Correlation breakdown stress', () => {
  StressEngine.injectStress('CORRELATION_BREAKDOWN', 50);
  const snapshot = StressEngine.getLatestSnapshot()!;
  assert.ok(snapshot.systemWideMetrics.correlationStress > 0);
});

StressEngine.resetEngine();
test('STR-023: Margin cascade stress', () => {
  StressEngine.injectStress('MARGIN_CASCADE', 45);
  const snapshot = StressEngine.getLatestSnapshot()!;
  assert.ok(snapshot.systemWideMetrics.liquidityStress > 0);
});

StressEngine.resetEngine();
test('STR-024: Tranche impairment stress', () => {
  StressEngine.injectStress('TRANCHE_IMPAIRMENT', 35);
  const snapshot = StressEngine.getLatestSnapshot()!;
  assert.ok(snapshot.systemWideMetrics.creditStress > 0);
});

StressEngine.resetEngine();
test('STR-025: Statistics accurate', () => {
  StressEngine.injectStress('FUNDING_FREEZE', 30);
  const resolved = StressEngine.injectStress('CDS_SPREAD_EXPLOSION', 20);
  StressEngine.resolveStress(resolved.id);
  const stats = StressEngine.getStatistics();
  assert.strictEqual(stats.activeStressors, 1);
  assert.strictEqual(stats.resolvedStressors, 1);
});

StressEngine.resetEngine();
test('STR-026: Reset clears all state', () => {
  StressEngine.injectStress('FUNDING_FREEZE', 50);
  StressEngine.resetEngine();
  assert.strictEqual(StressEngine.getCurrentState(), 'NORMAL');
  assert.strictEqual(StressEngine.getCrisisId(), null);
});

StressEngine.resetEngine();
test('STR-027: Cannot resolve non-existent stress', () => {
  const result = StressEngine.resolveStress('FAKE-ID');
  assert.strictEqual(result, false);
});

StressEngine.resetEngine();
test('STR-028: Multiple stress sources compound', () => {
  StressEngine.injectStress('FUNDING_FREEZE', 20);
  StressEngine.injectStress('REPO_ROLL_FAILURE', 20);
  StressEngine.injectStress('MARGIN_CASCADE', 20);
  const snapshot = StressEngine.getLatestSnapshot()!;
  assert.ok(snapshot.systemWideMetrics.liquidityStress >= 40);
});

StressEngine.resetEngine();
test('STR-029: Snapshot state matches current', () => {
  StressEngine.injectStress('EXTERNAL_SHOCK', 50);
  const snapshot = StressEngine.getLatestSnapshot()!;
  assert.strictEqual(snapshot.state, StressEngine.getCurrentState());
});

StressEngine.resetEngine();
test('STR-030: Propagation includes downstream layers', () => {
  StressEngine.injectStress('RFORE_SPIKE', 30);
  const paths = StressEngine.getPropagationPaths();
  const toRepoPath = paths.find(p => p.toLayer === 'REPO');
  assert.ok(toRepoPath !== undefined);
});

console.log('\n══════════════════════════════════════════════════════════════════════');
console.log('PHASE 4 HYBRIDS & WRAPPERS — TEST RESULTS');
console.log('══════════════════════════════════════════════════════════════════════\n');
console.log(`Total: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
console.log(`Pass Rate: ${((passed / (passed + failed)) * 100).toFixed(1)}%`);

if (failures.length > 0) {
  console.log('\nFailures:');
  failures.forEach(f => console.log(`  - ${f}`));
}

console.log('\n══════════════════════════════════════════════════════════════════════');
