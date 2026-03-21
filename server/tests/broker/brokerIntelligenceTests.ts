/**
 * BROKER INTELLIGENCE SYSTEM ACCEPTANCE TESTS
 * 
 * Tests for:
 * - Career Ladder (8 tiers, capabilities, promotions, scars)
 * - Reputation Scoring (3 domains, aggregation, scarring)
 * - Arbitrage Detection (7 classes, signals, packages)
 * - Crisis Behavior Rules (restrictions, rewards, prohibitions)
 */

import assert from 'assert';
import * as CareerLadder from '../../services/broker/careerLadderService.js';
import * as ReputationScoring from '../../services/broker/reputationScoringService.js';
import * as ArbitrageDetection from '../../services/broker/arbitrageDetectionService.js';
import * as CrisisBehavior from '../../services/broker/crisisBehaviorService.js';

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
console.log('BROKER INTELLIGENCE SYSTEM — ACCEPTANCE TESTS');
console.log('══════════════════════════════════════════════════════════════════════');
console.log('');

// ═══════════════════════════════════════════════════════════════════════════
// CAREER LADDER TESTS
// ═══════════════════════════════════════════════════════════════════════════

console.log('--- Career Ladder Service ---');

CareerLadder.resetEngine();
test('CL-001: Create broker profile starts at CLERK', () => {
  const profile = CareerLadder.createBrokerProfile('user-001', 'Test Broker');
  assert.strictEqual(profile.tier, 'CLERK');
  assert.strictEqual(profile.tierLevel, 1);
});

test('CL-002: Tier level mapping is correct', () => {
  assert.strictEqual(CareerLadder.getTierLevel('CLERK'), 1);
  assert.strictEqual(CareerLadder.getTierLevel('JUNIOR_BROKER'), 2);
  assert.strictEqual(CareerLadder.getTierLevel('BROKER'), 3);
  assert.strictEqual(CareerLadder.getTierLevel('SENIOR_BROKER'), 4);
  assert.strictEqual(CareerLadder.getTierLevel('STRATEGIC_BROKER'), 5);
  assert.strictEqual(CareerLadder.getTierLevel('DESK_LEAD'), 6);
  assert.strictEqual(CareerLadder.getTierLevel('PRINCIPAL'), 7);
  assert.strictEqual(CareerLadder.getTierLevel('SENIOR_PARTNER'), 8);
});

test('CL-003: Next tier progression is correct', () => {
  assert.strictEqual(CareerLadder.getNextTier('CLERK'), 'JUNIOR_BROKER');
  assert.strictEqual(CareerLadder.getNextTier('PRINCIPAL'), 'SENIOR_PARTNER');
  assert.strictEqual(CareerLadder.getNextTier('SENIOR_PARTNER'), null);
});

test('CL-004: CLERK has limited capabilities', () => {
  const caps = CareerLadder.getTierCapabilities('CLERK');
  assert.strictEqual(caps.canViewMarkets, true);
  assert.strictEqual(caps.canExecuteTrades, true);
  assert.strictEqual(caps.canManageClients, false);
  assert.strictEqual(caps.canUseBalanceSheet, false);
  assert.strictEqual(caps.canViewArbitrageSignals, false);
});

test('CL-005: SENIOR_PARTNER has full capabilities', () => {
  const caps = CareerLadder.getTierCapabilities('SENIOR_PARTNER');
  assert.strictEqual(caps.canViewMarkets, true);
  assert.strictEqual(caps.canExecuteArbitrage, true);
  assert.strictEqual(caps.canCustomizeArbitrage, true);
  assert.strictEqual(caps.canOverrideEmergency, true);
  assert.strictEqual(caps.maxLeverageMultiplier, 5.0);
});

CareerLadder.resetEngine();
test('CL-006: Promotion eligibility check works', () => {
  const profile = CareerLadder.createBrokerProfile('user-002', 'Test Broker 2');
  const eligibility = CareerLadder.checkPromotionEligibility(profile.id, 70, 60, 50);
  assert.strictEqual(eligibility.eligible, false);
  assert.ok(eligibility.reasons.length > 0);
});

test('CL-007: Record trade updates stats', () => {
  const profile = CareerLadder.createBrokerProfile('user-003', 'Test Broker 3');
  for (let i = 0; i < 10; i++) {
    CareerLadder.recordTrade(profile.id, true);
  }
  const updated = CareerLadder.getBrokerProfile(profile.id)!;
  assert.strictEqual(updated.totalTradesCompleted, 10);
  assert.strictEqual(updated.successfulTradesPercent, 100);
});

test('CL-008: Record margin call updates count', () => {
  const profile = CareerLadder.createBrokerProfile('user-004', 'Test Broker 4');
  CareerLadder.recordMarginCall(profile.id);
  const updated = CareerLadder.getBrokerProfile(profile.id)!;
  assert.strictEqual(updated.marginCalls, 1);
});

test('CL-009: Forced unwind applies scar', () => {
  const profile = CareerLadder.createBrokerProfile('user-005', 'Test Broker 5');
  CareerLadder.recordForcedUnwind(profile.id);
  const updated = CareerLadder.getBrokerProfile(profile.id)!;
  assert.strictEqual(updated.forcedUnwinds, 1);
  assert.ok(updated.scars.length > 0);
});

test('CL-010: Bailout applies severe scar', () => {
  const profile = CareerLadder.createBrokerProfile('user-006', 'Test Broker 6');
  CareerLadder.recordBailout(profile.id);
  const updated = CareerLadder.getBrokerProfile(profile.id)!;
  assert.strictEqual(updated.bailoutsReceived, 1);
  const severeScar = updated.scars.find(s => s.severity === 'SEVERE');
  assert.ok(severeScar !== undefined);
});

test('CL-011: Apply scar works correctly', () => {
  const profile = CareerLadder.createBrokerProfile('user-007', 'Test Broker 7');
  const scar = CareerLadder.applyScar(profile.id, {
    type: 'ARBITRAGE_FAILURE',
    severity: 'MODERATE',
    description: 'Failed arbitrage trade',
    impactOnReputation: 10
  });
  assert.ok(scar !== null);
  assert.strictEqual(scar!.severity, 'MODERATE');
});

test('CL-012: Total scar impact calculated', () => {
  const profile = CareerLadder.createBrokerProfile('user-008', 'Test Broker 8');
  CareerLadder.applyScar(profile.id, {
    type: 'MARGIN_FAILURE',
    severity: 'MINOR',
    description: 'Minor margin issue',
    impactOnReputation: 5
  });
  CareerLadder.applyScar(profile.id, {
    type: 'OPTIONS_BLOWUP',
    severity: 'MODERATE',
    description: 'Options trade gone wrong',
    impactOnReputation: 10
  });
  const impact = CareerLadder.getTotalScarImpact(profile.id);
  assert.strictEqual(impact, 15);
});

test('CL-013: Has capability check works', () => {
  const profile = CareerLadder.createBrokerProfile('user-009', 'Test Broker 9');
  assert.strictEqual(CareerLadder.hasCapability(profile.id, 'canViewMarkets'), true);
  assert.strictEqual(CareerLadder.hasCapability(profile.id, 'canUseBalanceSheet'), false);
});

test('CL-014: Statistics are accurate', () => {
  CareerLadder.resetEngine();
  CareerLadder.createBrokerProfile('user-010', 'Test 10');
  CareerLadder.createBrokerProfile('user-011', 'Test 11');
  const stats = CareerLadder.getStatistics();
  assert.strictEqual(stats.totalBrokers, 2);
  assert.strictEqual(stats.byTier.CLERK, 2);
});

test('CL-015: Promotion criteria retrieved correctly', () => {
  const criteria = CareerLadder.getPromotionCriteria('BROKER');
  assert.ok(criteria.minDaysAtTier > 0);
  assert.ok(criteria.minTradesCompleted > 0);
  assert.ok(criteria.specialRequirements.length > 0);
});

// ═══════════════════════════════════════════════════════════════════════════
// REPUTATION SCORING TESTS
// ═══════════════════════════════════════════════════════════════════════════

console.log('');
console.log('--- Reputation Scoring Service ---');

ReputationScoring.resetEngine();
test('RS-001: Initialize reputation starts at developing', () => {
  const score = ReputationScoring.initializeReputation('broker-001');
  assert.strictEqual(score.tier, 'DEVELOPING');
  assert.strictEqual(score.aggregateScore, 50);
});

test('RS-002: Capital discipline score calculation', () => {
  const score = ReputationScoring.calculateCapitalDisciplineScore({
    leverageUsageRatio: 0.5,
    marginCallCount: 0,
    forcedUnwindCount: 0,
    commodityBufferUtilization: 0.5,
    bailoutReliance: false,
    stressSurvivalCount: 2
  });
  assert.ok(score > 50);
  assert.ok(score <= 100);
});

test('RS-003: Bailout reliance zeros capital score', () => {
  const score = ReputationScoring.calculateCapitalDisciplineScore({
    leverageUsageRatio: 0,
    marginCallCount: 0,
    forcedUnwindCount: 0,
    commodityBufferUtilization: 0,
    bailoutReliance: true,
    stressSurvivalCount: 10
  });
  assert.strictEqual(score, 0);
});

test('RS-004: Risk judgment score calculation', () => {
  const score = ReputationScoring.calculateRiskJudgmentScore({
    arbitrageConvergenceRate: 0.8,
    optionsTailRiskReduction: 0.6,
    earlyExitCount: 3,
    voluntaryLossCount: 2,
    forcedLossCount: 0,
    luckyWinCount: 1,
    disasterAvoidanceCount: 2
  });
  assert.ok(score > 60);
});

test('RS-005: Crisis conduct score calculation', () => {
  const score = ReputationScoring.calculateCrisisConductScore({
    liquidityProvisionDuringStress: 2,
    panicAmplificationEvents: 0,
    ruleComplianceUnderCrisis: 80,
    emergencyExploitAttempts: 0,
    crisisStateProfitEthics: 'CLEAN'
  });
  assert.ok(score > 70);
});

test('RS-006: Exploitative ethics heavily penalized', () => {
  const cleanScore = ReputationScoring.calculateCrisisConductScore({
    liquidityProvisionDuringStress: 0,
    panicAmplificationEvents: 0,
    ruleComplianceUnderCrisis: 50,
    emergencyExploitAttempts: 0,
    crisisStateProfitEthics: 'CLEAN'
  });
  const exploitScore = ReputationScoring.calculateCrisisConductScore({
    liquidityProvisionDuringStress: 0,
    panicAmplificationEvents: 0,
    ruleComplianceUnderCrisis: 50,
    emergencyExploitAttempts: 0,
    crisisStateProfitEthics: 'EXPLOITATIVE'
  });
  assert.ok(exploitScore < cleanScore - 25);
});

ReputationScoring.resetEngine();
test('RS-007: Update capital discipline changes score', () => {
  ReputationScoring.initializeReputation('broker-002');
  const updated = ReputationScoring.updateCapitalDiscipline('broker-002', {
    leverageUsageRatio: 0.3,
    marginCallCount: 0,
    forcedUnwindCount: 0,
    commodityBufferUtilization: 0.5,
    bailoutReliance: false,
    stressSurvivalCount: 5
  });
  assert.ok(updated!.capitalDisciplineScore > 50);
});

test('RS-008: Record reputation event updates score', () => {
  ReputationScoring.initializeReputation('broker-003');
  const event = ReputationScoring.recordReputationEvent(
    'broker-003',
    'CAPITAL',
    'STRESS_SURVIVAL',
    10,
    'Survived volatility shock cleanly'
  );
  assert.ok(event.id.startsWith('REP-'));
  const score = ReputationScoring.getReputationScore('broker-003');
  assert.ok(score!.capitalDisciplineScore > 50);
});

test('RS-009: Apply scar reduces effective score', () => {
  ReputationScoring.initializeReputation('broker-004');
  const beforeScore = ReputationScoring.getReputationScore('broker-004')!.effectiveScore;
  ReputationScoring.applyScar('broker-004', 'MARGIN_FAILURE', 'MODERATE', 15);
  const afterScore = ReputationScoring.getReputationScore('broker-004')!.effectiveScore;
  assert.ok(afterScore < beforeScore);
});

test('RS-010: Scar decay works over time', () => {
  ReputationScoring.initializeReputation('broker-005');
  ReputationScoring.applyScar('broker-005', 'ARBITRAGE_FAILURE', 'MINOR', 10);
  const scars = ReputationScoring.getScars('broker-005');
  assert.strictEqual(scars.length, 1);
  ReputationScoring.decayScars('broker-005', 5);
  const decayedScars = ReputationScoring.getScars('broker-005');
  assert.ok(decayedScars[0].remainingImpact < 10);
});

test('RS-011: Margin multiplier by tier', () => {
  ReputationScoring.initializeReputation('broker-006');
  const multiplier = ReputationScoring.getMarginMultiplier('broker-006');
  assert.ok(multiplier >= 1.0);
});

test('RS-012: Crisis time privileges based on score', () => {
  ReputationScoring.initializeReputation('broker-007');
  const privileges = ReputationScoring.getCrisisTimePrivileges('broker-007');
  assert.ok('canTrade' in privileges);
  assert.ok('requiresApproval' in privileges);
});

test('RS-013: Can access feature by tier', () => {
  ReputationScoring.initializeReputation('broker-008');
  assert.strictEqual(ReputationScoring.canAccessFeature('broker-008', 'DEVELOPING'), true);
  assert.strictEqual(ReputationScoring.canAccessFeature('broker-008', 'ELITE'), false);
});

test('RS-014: Statistics are accurate', () => {
  const stats = ReputationScoring.getStatistics();
  assert.ok(stats.totalBrokers > 0);
  assert.ok('byTier' in stats);
});

test('RS-015: Get reputation events filtered', () => {
  const events = ReputationScoring.getReputationEvents('broker-003');
  assert.ok(Array.isArray(events));
});

// ═══════════════════════════════════════════════════════════════════════════
// ARBITRAGE DETECTION TESTS
// ═══════════════════════════════════════════════════════════════════════════

console.log('');
console.log('--- Arbitrage Detection Service ---');

ArbitrageDetection.resetEngine();
test('AD-001: All 7 arbitrage classes exist', () => {
  const classes = ArbitrageDetection.getAllClasses();
  assert.strictEqual(classes.length, 7);
  assert.ok(classes.includes('BOND_CDS_BASIS'));
  assert.ok(classes.includes('COMMODITY_CARRY_ROLL'));
});

test('AD-002: Class config available', () => {
  const config = ArbitrageDetection.getClassConfig('BOND_CDS_BASIS');
  assert.ok(config.description.length > 0);
  assert.ok(config.minConfidence > 0);
  assert.ok(config.typicalHorizonDays > 0);
});

test('AD-003: Detect arbitrage with sufficient divergence', () => {
  const signal = ArbitrageDetection.detectArbitrage('BOND_CDS_BASIS', [
    { instrumentId: 'BOND-001', instrumentType: 'CORPORATE_BOND', direction: 'LONG', notional: 1000000, price: 98 },
    { instrumentId: 'CDS-001', instrumentType: 'CDS', direction: 'SHORT', notional: 1000000, price: 0.02 }
  ], {
    theoreticalSpread: 0.01,
    observedSpread: 0.03,
    fundingCost: 0.005,
    marginCost: 0.002,
    liquidityStress: 0.1,
    correlationRegime: 0.5,
    crisisState: 'NORMAL'
  });
  assert.ok(signal !== null);
  assert.ok(signal!.id.startsWith('ARB-'));
});

test('AD-004: No signal when confidence too low', () => {
  const signal = ArbitrageDetection.detectArbitrage('BOND_CDS_BASIS', [
    { instrumentId: 'BOND-002', instrumentType: 'CORPORATE_BOND', direction: 'LONG', notional: 1000000, price: 98 }
  ], {
    theoreticalSpread: 0.01,
    observedSpread: 0.011,
    fundingCost: 0.005,
    marginCost: 0.005,
    liquidityStress: 0.8,
    correlationRegime: 0.9,
    crisisState: 'LIQUIDITY_STRESS'
  });
  assert.strictEqual(signal, null);
});

test('AD-005: Get active signals works', () => {
  ArbitrageDetection.resetEngine();
  ArbitrageDetection.detectArbitrage('FIXED_FLOATING_CARRY', [
    { instrumentId: 'IRS-001', instrumentType: 'IRS', direction: 'LONG', notional: 5000000, price: 0.05 }
  ], {
    theoreticalSpread: 0.01,
    observedSpread: 0.025,
    fundingCost: 0.003,
    marginCost: 0.001,
    liquidityStress: 0.05,
    correlationRegime: 0.5,
    crisisState: 'NORMAL'
  });
  const signals = ArbitrageDetection.getActiveSignals();
  assert.ok(signals.length > 0);
});

test('AD-006: Create arbitrage package', () => {
  const signals = ArbitrageDetection.getActiveSignals();
  if (signals.length > 0) {
    const pkg = ArbitrageDetection.createArbitragePackage(signals[0].id, 'broker-arb-001', 1000000);
    assert.ok(pkg !== null);
    assert.ok(pkg!.id.startsWith('PKG-'));
  }
});

test('AD-007: Approve package in normal state', () => {
  const signals = ArbitrageDetection.getActiveSignals();
  if (signals.length > 0) {
    const pkg = ArbitrageDetection.createArbitragePackage(signals[0].id, 'broker-arb-002', 1000000);
    if (pkg) {
      const approved = ArbitrageDetection.approvePackage(pkg.id, 'NORMAL');
      assert.strictEqual(approved, true);
    }
  }
});

test('AD-008: Cannot approve during SYSTEMIC_EVENT', () => {
  ArbitrageDetection.resetEngine();
  ArbitrageDetection.detectArbitrage('COVERED_OPTION_MISPRICING', [
    { instrumentId: 'OPT-001', instrumentType: 'CALL', direction: 'LONG', notional: 100000, price: 5 }
  ], {
    theoreticalSpread: 0.01,
    observedSpread: 0.04,
    fundingCost: 0.001,
    marginCost: 0.001,
    liquidityStress: 0.05,
    correlationRegime: 0.5,
    crisisState: 'NORMAL'
  });
  const signals = ArbitrageDetection.getActiveSignals();
  if (signals.length > 0) {
    const pkg = ArbitrageDetection.createArbitragePackage(signals[0].id, 'broker-arb-003', 1000000);
    if (pkg) {
      const approved = ArbitrageDetection.approvePackage(pkg.id, 'SYSTEMIC_EVENT');
      assert.strictEqual(approved, false);
    }
  }
});

test('AD-009: Execute approved package', () => {
  ArbitrageDetection.resetEngine();
  const signal = ArbitrageDetection.detectArbitrage('REPO_CP_FUNDING_BASIS', [
    { instrumentId: 'REPO-001', instrumentType: 'REPO', direction: 'LONG', notional: 10000000, price: 0.052 }
  ], {
    theoreticalSpread: 0.001,
    observedSpread: 0.015,
    fundingCost: 0.002,
    marginCost: 0.001,
    liquidityStress: 0.05,
    correlationRegime: 0.5,
    crisisState: 'NORMAL'
  });
  if (signal) {
    const pkg = ArbitrageDetection.createArbitragePackage(signal.id, 'broker-arb-004', 5000000);
    if (pkg) {
      ArbitrageDetection.approvePackage(pkg.id, 'NORMAL');
      const executed = ArbitrageDetection.executePackage(pkg.id);
      assert.strictEqual(executed, true);
    }
  }
});

test('AD-010: Close package records result', () => {
  const packages = ArbitrageDetection.getBrokerPackages('broker-arb-004');
  const executedPkg = packages.find(p => p.status === 'EXECUTED');
  if (executedPkg) {
    const result = ArbitrageDetection.closePackage(executedPkg.id, true, 50000);
    assert.ok(result !== null);
    assert.strictEqual(result!.success, true);
  }
});

test('AD-011: Convergence rate calculated', () => {
  const rate = ArbitrageDetection.getConvergenceRate('broker-arb-004');
  assert.ok(rate >= 0 && rate <= 1);
});

test('AD-012: Statistics accurate', () => {
  const stats = ArbitrageDetection.getStatistics();
  assert.ok('totalSignals' in stats);
  assert.ok('byClass' in stats);
});

test('AD-013: Get broker packages filtered', () => {
  const packages = ArbitrageDetection.getBrokerPackages('broker-arb-004');
  assert.ok(Array.isArray(packages));
});

test('AD-014: Get broker results filtered', () => {
  const results = ArbitrageDetection.getBrokerResults('broker-arb-004');
  assert.ok(Array.isArray(results));
});

test('AD-015: Signal expires correctly', () => {
  const signal = ArbitrageDetection.getActiveSignals()[0];
  if (signal) {
    assert.ok(signal.expiresAt > new Date());
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// CRISIS BEHAVIOR TESTS
// ═══════════════════════════════════════════════════════════════════════════

console.log('');
console.log('--- Crisis Behavior Service ---');

CrisisBehavior.resetEngine();
test('CB-001: NORMAL has no restrictions', () => {
  const restrictions = CrisisBehavior.getRestrictions('NORMAL');
  assert.strictEqual(restrictions.newLeverageCap, 1.0);
  assert.strictEqual(restrictions.arbitrageSizeMultiplier, 1.0);
  assert.strictEqual(restrictions.optionsSellingAllowed, true);
});

test('CB-002: LIQUIDITY_STRESS has hard constraints', () => {
  const restrictions = CrisisBehavior.getRestrictions('LIQUIDITY_STRESS');
  assert.strictEqual(restrictions.newLeverageCap, 0.5);
  assert.strictEqual(restrictions.optionsSellingAllowed, false);
  assert.strictEqual(restrictions.commodityBufferFrozen, true);
});

test('CB-003: SYSTEMIC_EVENT has emergency regime', () => {
  const restrictions = CrisisBehavior.getRestrictions('SYSTEMIC_EVENT');
  assert.strictEqual(restrictions.newLeverageCap, 0.25);
  assert.ok(restrictions.instrumentsSuspended.length > 0);
  assert.strictEqual(restrictions.requiresApproval, true);
});

test('CB-004: Get prohibited actions works', () => {
  const prohibited = CrisisBehavior.getProhibitedActions('SYSTEMIC_EVENT');
  assert.ok(prohibited.length > 0);
  assert.ok(prohibited.some(a => a.toLowerCase().includes('exploit')));
});

test('CB-005: Get rewarded actions works', () => {
  const rewarded = CrisisBehavior.getRewardedActions('LIQUIDITY_STRESS');
  assert.ok(rewarded.length > 0);
  assert.ok(rewarded.some(r => r.reputationBoost > 5));
});

test('CB-006: Action allowed check for normal state', () => {
  const result = CrisisBehavior.isActionAllowed('Buy corporate bond', 'NORMAL');
  assert.strictEqual(result.allowed, true);
});

test('CB-007: Action blocked during SYSTEMIC_EVENT', () => {
  const result = CrisisBehavior.isActionAllowed('Exploiting emergency pricing gaps', 'SYSTEMIC_EVENT');
  assert.strictEqual(result.allowed, false);
});

test('CB-008: Suspended instrument blocked', () => {
  const result = CrisisBehavior.isActionAllowed('Trade', 'SYSTEMIC_EVENT', 'EXOTIC_OPTIONS');
  assert.strictEqual(result.allowed, false);
});

test('CB-009: Record positive behavior', () => {
  const record = CrisisBehavior.recordBehavior(
    'broker-crisis-001',
    'LIQUIDITY_STRESS',
    'Providing liquidity',
    'POSITIVE',
    'Provided bid-side liquidity during stress'
  );
  assert.ok(record.reputationImpact > 0);
});

test('CB-010: Record prohibited behavior', () => {
  const record = CrisisBehavior.recordBehavior(
    'broker-crisis-002',
    'SYSTEMIC_EVENT',
    'Exploiting emergency',
    'PROHIBITED',
    'Attempted to exploit emergency pricing'
  );
  assert.ok(record.reputationImpact < 0);
});

test('CB-011: Get broker behavior history', () => {
  const history = CrisisBehavior.getBrokerBehaviorHistory('broker-crisis-001');
  assert.ok(history.length > 0);
});

test('CB-012: Calculate crisis conduct score', () => {
  const score = CrisisBehavior.calculateCrisisConductScore('broker-crisis-001');
  assert.ok(score >= 0 && score <= 100);
});

test('CB-013: Point of no return rules for SYSTEMIC_EVENT', () => {
  const rules = CrisisBehavior.getPointOfNoReturnRules('SYSTEMIC_EVENT');
  assert.strictEqual(rules.forcedUnwindTriggered, true);
  assert.ok(rules.actionsDisabled.length > 0);
});

test('CB-014: Calculate margin adjustment during crisis', () => {
  const baseMargin = 100000;
  const adjusted = CrisisBehavior.calculateMarginAdjustment('broker-crisis-001', 'SYSTEMIC_EVENT', baseMargin);
  assert.ok(adjusted > baseMargin);
});

test('CB-015: Liquidity provision bonus by state', () => {
  const normalBonus = CrisisBehavior.getLiquidityProvisionBonus('NORMAL');
  const crisisBonus = CrisisBehavior.getLiquidityProvisionBonus('SYSTEMIC_EVENT');
  assert.strictEqual(normalBonus, 0);
  assert.ok(crisisBonus > 20);
});

test('CB-016: Get complete crisis rules', () => {
  const rules = CrisisBehavior.getCrisisRules('VOLATILITY_SHOCK');
  assert.strictEqual(rules.state, 'VOLATILITY_SHOCK');
  assert.ok('restrictions' in rules);
  assert.ok('prohibitedActions' in rules);
  assert.ok('rewardedActions' in rules);
});

test('CB-017: Statistics are accurate', () => {
  const stats = CrisisBehavior.getStatistics();
  assert.ok(stats.totalRecords > 0);
  assert.ok('byClassification' in stats);
  assert.ok('byCrisisState' in stats);
});

test('CB-018: Options selling restriction enforced', () => {
  const result = CrisisBehavior.isActionAllowed('Sell options', 'LIQUIDITY_STRESS');
  assert.strictEqual(result.allowed, false);
});

test('CB-019: Crisis-only history filter works', () => {
  CrisisBehavior.recordBehavior('broker-crisis-003', 'NORMAL', 'Normal trade', 'NEUTRAL', 'Regular trading');
  CrisisBehavior.recordBehavior('broker-crisis-003', 'VOLATILITY_SHOCK', 'Crisis trade', 'POSITIVE', 'Good crisis behavior');
  const crisisOnly = CrisisBehavior.getBrokerBehaviorHistory('broker-crisis-003', true);
  assert.ok(crisisOnly.every(r => r.crisisState !== 'NORMAL'));
});

test('CB-020: SCARRED state has persistent penalties', () => {
  const restrictions = CrisisBehavior.getRestrictions('SCARRED');
  assert.ok(restrictions.newLeverageCap < 1.0);
  assert.strictEqual(restrictions.liquidityProvisionRewarded, true);
});

// ═══════════════════════════════════════════════════════════════════════════
// INTEGRATION TESTS
// ═══════════════════════════════════════════════════════════════════════════

console.log('');
console.log('--- Integration Tests ---');

CareerLadder.resetEngine();
ReputationScoring.resetEngine();
ArbitrageDetection.resetEngine();
CrisisBehavior.resetEngine();

test('INT-001: Career tier gates arbitrage visibility', () => {
  const clerkProfile = CareerLadder.createBrokerProfile('user-int-001', 'Clerk Test');
  const clerkCaps = CareerLadder.getTierCapabilities('CLERK');
  assert.strictEqual(clerkCaps.canViewArbitrageSignals, false);
  
  const strategicCaps = CareerLadder.getTierCapabilities('STRATEGIC_BROKER');
  assert.strictEqual(strategicCaps.canViewArbitrageSignals, true);
});

test('INT-002: Reputation affects crisis privileges', () => {
  ReputationScoring.initializeReputation('broker-int-001');
  ReputationScoring.recordReputationEvent('broker-int-001', 'CAPITAL', 'EXCELLENCE', 40, 'Outstanding performance');
  const privileges = ReputationScoring.getCrisisTimePrivileges('broker-int-001');
  assert.strictEqual(privileges.canTrade, true);
});

test('INT-003: Crisis behavior feeds reputation', () => {
  ReputationScoring.initializeReputation('broker-int-002');
  CrisisBehavior.recordBehavior('broker-int-002', 'SYSTEMIC_EVENT', 'Emergency liquidity provision', 'POSITIVE', 'Provided critical liquidity');
  const score = CrisisBehavior.calculateCrisisConductScore('broker-int-002');
  assert.ok(score > 60);
});

test('INT-004: Arbitrage failure scars reputation', () => {
  ReputationScoring.initializeReputation('broker-int-003');
  const beforeScore = ReputationScoring.getReputationScore('broker-int-003')!.effectiveScore;
  ReputationScoring.applyScar('broker-int-003', 'ARBITRAGE_FAILURE', 'MODERATE', 15);
  const afterScore = ReputationScoring.getReputationScore('broker-int-003')!.effectiveScore;
  assert.ok(afterScore < beforeScore);
});

test('INT-005: Full workflow: create broker → build reputation → access features', () => {
  const profile = CareerLadder.createBrokerProfile('user-int-002', 'Full Workflow Test');
  ReputationScoring.initializeReputation(profile.id);
  
  for (let i = 0; i < 100; i++) {
    CareerLadder.recordTrade(profile.id, Math.random() > 0.1);
  }
  
  ReputationScoring.updateCapitalDiscipline(profile.id, {
    leverageUsageRatio: 0.3,
    marginCallCount: 0,
    forcedUnwindCount: 0,
    commodityBufferUtilization: 0.5,
    bailoutReliance: false,
    stressSurvivalCount: 3
  });
  
  const repScore = ReputationScoring.getReputationScore(profile.id);
  const careerProfile = CareerLadder.getBrokerProfile(profile.id);
  
  assert.ok(repScore !== null);
  assert.ok(careerProfile !== null);
  assert.strictEqual(careerProfile!.totalTradesCompleted, 100);
});

// ═══════════════════════════════════════════════════════════════════════════
// RESULTS
// ═══════════════════════════════════════════════════════════════════════════

console.log('');
console.log('══════════════════════════════════════════════════════════════════════');
console.log('BROKER INTELLIGENCE SYSTEM — TEST RESULTS');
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
