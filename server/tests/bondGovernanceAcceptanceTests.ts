/**
 * Bond Governance Acceptance Tests
 * 
 * PURPOSE: Verify Phase 2 governance layer works correctly
 * 
 * These are POLICY tests, not pricing tests.
 * All pricing logic was locked in Phase 1.
 */

import {
  createEmptyIssuerState,
  checkIssuanceEligibility,
  processWAVShock,
  recordIssuance,
  getIssuanceCapacity,
  ISSUANCE_GOVERNANCE,
  type IssuerState,
  type TrancheRecord
} from '../services/bondIssuanceGovernance';

import {
  createEmptyPortfolio,
  addHolding,
  calculatePortfolioMetrics,
  checkBondPurchaseAllowed,
  getRebalanceActions,
  processCouponPayment,
  canAutoReinvestCoupons,
  PORTFOLIO_LIMITS,
  type PortfolioHolding
} from '../services/portfolioConstraints';

import {
  createMarketState,
  checkTradeAllowed,
  initiateHalt,
  liftHalt,
  triggerLiquidityFreeze,
  updateSpread,
  lockSpread,
  initiateMarketWideHalt,
  liftMarketWideHalt,
  MARKET_CONDUCT_RULES
} from '../services/marketConduct';

import {
  createEmptyProvenance,
  recordCouponPayment as recordProvenanceCoupon,
  recordWAVShock as recordProvenanceShock,
  getProvenanceSummary,
  PROVENANCE_THRESHOLDS
} from '../services/bondProvenance';

type TestResult = { passed: boolean; details: string };
const tests: { name: string; fn: () => TestResult }[] = [];

function test(name: string, fn: () => TestResult) {
  tests.push({ name, fn });
}

// ============================================================================
// GROUP 1 — ISSUANCE GOVERNANCE
// ============================================================================

test('1.1 — Cumulative Issuance Cap', () => {
  const issuer = createEmptyIssuerState('issuer1', 'Test Comics');
  const wavConditioned = 10000;
  
  const capacity = getIssuanceCapacity(issuer, wavConditioned);
  const expectedMax = wavConditioned * ISSUANCE_GOVERNANCE.MAX_CUMULATIVE_ISSUANCE_RATIO;
  
  const passed = capacity === expectedMax;
  return {
    passed,
    details: `Capacity: $${capacity}, Expected: $${expectedMax} (40% of $${wavConditioned})`
  };
});

test('1.2 — Cannot Exceed Issuance Cap', () => {
  let issuer = createEmptyIssuerState('issuer1', 'Test Comics');
  const wavConditioned = 10000;
  
  const tranche: TrancheRecord = {
    trancheId: 't1',
    principal: 3500,
    issuanceDate: new Date('2025-01-01'),
    maturityDate: new Date('2035-01-01'),
    couponRate: 0.03,
    status: 'active'
  };
  issuer = recordIssuance(issuer, tranche);
  
  const futureDate = new Date('2025-01-15');
  const decision = checkIssuanceEligibility(issuer, {
    issuerId: 'issuer1',
    requestedPrincipal: 1000,
    wavConditioned,
    currentDate: futureDate
  });
  
  const passed = !decision.approved && decision.reason.includes('exceeds remaining capacity');
  return {
    passed,
    details: `Second issuance blocked: ${!decision.approved}, Reason: ${decision.reason}`
  };
});

test('1.3 — Cooldown Period Enforced', () => {
  let issuer = createEmptyIssuerState('issuer1', 'Test Comics');
  
  const tranche: TrancheRecord = {
    trancheId: 't1',
    principal: 1000,
    issuanceDate: new Date('2025-01-01'),
    maturityDate: new Date('2035-01-01'),
    couponRate: 0.03,
    status: 'active'
  };
  issuer = recordIssuance(issuer, tranche);
  
  const tooSoon = new Date('2025-01-05');
  const decision = checkIssuanceEligibility(issuer, {
    issuerId: 'issuer1',
    requestedPrincipal: 500,
    wavConditioned: 10000,
    currentDate: tooSoon
  });
  
  const passed = !decision.approved && decision.reason.includes('Cooldown');
  return {
    passed,
    details: `Cooldown enforced: ${!decision.approved}, Reason: ${decision.reason}`
  };
});

test('1.4 — Eligibility Revoked After 3 WAV Shocks', () => {
  let issuer = createEmptyIssuerState('issuer1', 'Volatile Comics');
  
  for (let i = 0; i < 3; i++) {
    issuer = processWAVShock(issuer, {
      issuerId: 'issuer1',
      previousWav: 1000,
      newWav: 700,
      shockMagnitude: 0.30,
      eventDate: new Date(`2025-0${i + 1}-15`)
    });
  }
  
  const passed = issuer.eligibilityStatus === 'revoked';
  return {
    passed,
    details: `Status after 3 shocks: ${issuer.eligibilityStatus}, Shock count: ${issuer.wavShockCount}`
  };
});

test('1.5 — Revoked Issuer Cannot Issue Bonds', () => {
  let issuer = createEmptyIssuerState('issuer1', 'Volatile Comics');
  issuer = { ...issuer, eligibilityStatus: 'revoked', revocationReason: 'Too many shocks' };
  
  const decision = checkIssuanceEligibility(issuer, {
    issuerId: 'issuer1',
    requestedPrincipal: 100,
    wavConditioned: 10000,
    currentDate: new Date()
  });
  
  const passed = !decision.approved && decision.reason.includes('revoked');
  return {
    passed,
    details: `Revoked issuer blocked: ${!decision.approved}`
  };
});

// ============================================================================
// GROUP 2 — PORTFOLIO CONSTRAINTS
// ============================================================================

test('2.1 — Max 50% Bond Exposure', () => {
  let portfolio = createEmptyPortfolio('p1', 'user1');
  
  portfolio = addHolding(portfolio, {
    assetId: 'equity1',
    assetType: 'equity',
    quantity: 100,
    currentValue: 5000,
    riskWeight: 1.0
  });
  
  portfolio = addHolding(portfolio, {
    assetId: 'bond1',
    assetType: 'bond',
    quantity: 50,
    currentValue: 5000,
    riskWeight: 0.5
  });
  
  const metrics = calculatePortfolioMetrics(portfolio);
  const bondExposure = metrics.bondExposure;
  
  const passed = bondExposure === 0.5;
  return {
    passed,
    details: `Bond exposure: ${(bondExposure * 100).toFixed(1)}%, Limit: ${(PORTFOLIO_LIMITS.MAX_BOND_EXPOSURE * 100)}%`
  };
});

test('2.2 — Bond Purchase Blocked When Cap Exceeded', () => {
  let portfolio = createEmptyPortfolio('p1', 'user1');
  
  portfolio = addHolding(portfolio, {
    assetId: 'equity1',
    assetType: 'equity',
    quantity: 100,
    currentValue: 4000,
    riskWeight: 1.0
  });
  
  portfolio = addHolding(portfolio, {
    assetId: 'bond1',
    assetType: 'bond',
    quantity: 50,
    currentValue: 4000,
    riskWeight: 0.5
  });
  
  const check = checkBondPurchaseAllowed(portfolio, 2000);
  
  const passed = !check.allowed;
  return {
    passed,
    details: `Purchase blocked: ${!check.allowed}, Reason: ${check.reason}, Max allowed: $${check.maxAllowedPurchase.toFixed(2)}`
  };
});

test('2.3 — Forced Rebalance Triggered', () => {
  let portfolio = createEmptyPortfolio('p1', 'user1');
  
  portfolio = addHolding(portfolio, {
    assetId: 'equity1',
    assetType: 'equity',
    quantity: 40,
    currentValue: 4000,
    riskWeight: 1.0
  });
  
  portfolio = addHolding(portfolio, {
    assetId: 'bond1',
    assetType: 'bond',
    quantity: 60,
    currentValue: 6000,
    riskWeight: 0.5
  });
  
  const metrics = calculatePortfolioMetrics(portfolio);
  const actions = getRebalanceActions(portfolio);
  
  const passed = metrics.rebalanceRequired && actions.length > 0;
  return {
    passed,
    details: `Rebalance required: ${metrics.rebalanceRequired}, Actions: ${actions.length}, Bond exposure: ${(metrics.bondExposure * 100).toFixed(1)}%`
  };
});

test('2.4 — Coupon Income Goes to Cash Only', () => {
  let portfolio = createEmptyPortfolio('p1', 'user1');
  portfolio = { ...portfolio, cashBalance: 100 };
  
  const payment = {
    bondId: 'bond1',
    amount: 50,
    paymentDate: new Date(),
    destination: 'cash' as const
  };
  
  portfolio = processCouponPayment(portfolio, payment);
  
  const passed = portfolio.cashBalance === 150 && !canAutoReinvestCoupons();
  return {
    passed,
    details: `Cash balance after coupon: $${portfolio.cashBalance}, Auto-reinvest allowed: ${canAutoReinvestCoupons()}`
  };
});

test('2.5 — Bond Risk Weighting in Portfolio', () => {
  let portfolio = createEmptyPortfolio('p1', 'user1');
  
  portfolio = addHolding(portfolio, {
    assetId: 'equity1',
    assetType: 'equity',
    quantity: 100,
    currentValue: 5000,
    riskWeight: 1.0
  });
  
  portfolio = addHolding(portfolio, {
    assetId: 'bond1',
    assetType: 'bond',
    quantity: 100,
    currentValue: 5000,
    riskWeight: 0.5
  });
  
  const metrics = calculatePortfolioMetrics(portfolio);
  
  const passed = metrics.riskScore > 0 && metrics.riskScore < 1;
  return {
    passed,
    details: `Risk score: ${metrics.riskScore.toFixed(3)} (bonds lower risk than equities)`
  };
});

// ============================================================================
// GROUP 3 — MARKET CONDUCT
// ============================================================================

test('3.1 — Trading Blocked During Halt', () => {
  let marketState = createMarketState();
  
  const { marketState: newState } = initiateHalt(
    marketState,
    'bond1',
    'liquidity_freeze',
    'Insufficient trading activity'
  );
  
  const decision = checkTradeAllowed(newState, {
    assetId: 'bond1',
    tradeType: 'buy',
    quantity: 10,
    timestamp: new Date(),
    userId: 'user1'
  });
  
  const passed = !decision.allowed && decision.reason.includes('halted');
  return {
    passed,
    details: `Trade blocked: ${!decision.allowed}, Reason: ${decision.reason}`
  };
});

test('3.2 — Liquidity Freeze Auto-Triggered', () => {
  let marketState = createMarketState();
  
  marketState = triggerLiquidityFreeze(marketState, 'illiquid-bond', 1);
  
  const hasHalt = marketState.activeHalts.some(h => 
    h.assetId === 'illiquid-bond' && h.reason === 'liquidity_freeze'
  );
  
  const passed = hasHalt;
  return {
    passed,
    details: `Freeze triggered for 1 trade/30d: ${hasHalt}, Threshold: ${MARKET_CONDUCT_RULES.LIQUIDITY_FREEZE_THRESHOLD}`
  };
});

test('3.3 — Market-Wide Halt Blocks All Trades', () => {
  let marketState = createMarketState();
  marketState = initiateMarketWideHalt(marketState, 'System maintenance');
  
  const decision = checkTradeAllowed(marketState, {
    assetId: 'any-bond',
    tradeType: 'sell',
    quantity: 5,
    timestamp: new Date(),
    userId: 'user1'
  });
  
  const passed = !decision.allowed && marketState.isMarketWideHalt;
  return {
    passed,
    details: `All trades blocked: ${!decision.allowed}, Market halt active: ${marketState.isMarketWideHalt}`
  };
});

test('3.4 — Spread Persistence Enforced', () => {
  let marketState = createMarketState();
  const now = new Date();
  
  const { marketState: state1 } = updateSpread(marketState, 'bond1', 0.025, now);
  
  const tooSoon = new Date(now.getTime() + 30 * 60 * 1000);
  const { accepted, reason } = updateSpread(state1, 'bond1', 0.030, tooSoon);
  
  const passed = !accepted && reason.includes('interval');
  return {
    passed,
    details: `Rapid spread change blocked: ${!accepted}, Reason: ${reason}`
  };
});

test('3.5 — Halt Can Be Lifted', () => {
  let marketState = createMarketState();
  
  const { marketState: haltedState, halt } = initiateHalt(
    marketState,
    'bond1',
    'governance_review',
    'Temporary review'
  );
  
  const liftedState = liftHalt(haltedState, halt.haltId, 'Review complete');
  
  const decision = checkTradeAllowed(liftedState, {
    assetId: 'bond1',
    tradeType: 'buy',
    quantity: 10,
    timestamp: new Date(),
    userId: 'user1'
  });
  
  const passed = decision.allowed;
  return {
    passed,
    details: `Trade allowed after lift: ${decision.allowed}`
  };
});

test('3.6 — Audit Trail Created', () => {
  let marketState = createMarketState();
  
  const decision = checkTradeAllowed(marketState, {
    assetId: 'bond1',
    tradeType: 'buy',
    quantity: 10,
    timestamp: new Date(),
    userId: 'user1'
  });
  
  const hasAudit = decision.auditLog && 
    decision.auditLog.assetId === 'bond1' &&
    decision.auditLog.decision === 'approved';
  
  const passed = hasAudit;
  return {
    passed,
    details: `Audit log created: ${hasAudit}, Decision: ${decision.auditLog?.decision}`
  };
});

// ============================================================================
// GROUP 4 — BOND PROVENANCE (NARRATIVE LAYER)
// ============================================================================

test('4.1 — Coupon Streak Tracking', () => {
  let provenance = createEmptyProvenance('bond1', 'issuer1', new Date('2020-01-01'));
  
  for (let i = 0; i < 12; i++) {
    provenance = recordProvenanceCoupon(provenance, {
      paymentDate: new Date(`2020-${(i + 1).toString().padStart(2, '0')}-15`),
      amount: 30,
      paid: true,
      late: false
    });
  }
  
  const passed = provenance.couponStreak === 12 && provenance.longestStreak === 12;
  return {
    passed,
    details: `Streak: ${provenance.couponStreak}, Longest: ${provenance.longestStreak}`
  };
});

test('4.2 — Late Payment Breaks Streak', () => {
  let provenance = createEmptyProvenance('bond1', 'issuer1', new Date('2020-01-01'));
  
  for (let i = 0; i < 5; i++) {
    provenance = recordProvenanceCoupon(provenance, {
      paymentDate: new Date(`2020-${(i + 1).toString().padStart(2, '0')}-15`),
      amount: 30,
      paid: true,
      late: false
    });
  }
  
  provenance = recordProvenanceCoupon(provenance, {
    paymentDate: new Date('2020-06-15'),
    amount: 30,
    paid: true,
    late: true
  });
  
  const passed = provenance.couponStreak === 0 && provenance.longestStreak === 5;
  return {
    passed,
    details: `Current streak: ${provenance.couponStreak}, Longest: ${provenance.longestStreak}, Late payments: ${provenance.latePayments}`
  };
});

test('4.3 — Anchor Grade Requires Perfect Record', () => {
  let provenance = createEmptyProvenance('bond1', 'issuer1', new Date('2015-01-01'));
  
  for (let i = 0; i < 25; i++) {
    provenance = recordProvenanceCoupon(provenance, {
      paymentDate: new Date(2015 + Math.floor(i / 4), (i % 4) * 3, 15),
      amount: 30,
      paid: true,
      late: false
    });
  }
  
  const passed = provenance.provenanceGrade === 'anchor_grade';
  return {
    passed,
    details: `Grade: ${provenance.provenanceGrade}, Streak: ${provenance.couponStreak}`
  };
});

test('4.4 — Speculative Survivor After Shocks', () => {
  let provenance = createEmptyProvenance('bond1', 'issuer1', new Date('2020-01-01'));
  
  provenance = recordProvenanceCoupon(provenance, {
    paymentDate: new Date('2020-03-15'),
    amount: 30,
    paid: true,
    late: false
  });
  
  for (let i = 0; i < 3; i++) {
    provenance = recordProvenanceShock(provenance, new Date(`2020-0${i + 4}-01`));
  }
  
  const passed = provenance.provenanceGrade === 'speculative_survivor';
  return {
    passed,
    details: `Grade: ${provenance.provenanceGrade}, Shocks survived: ${provenance.wavShocksSurvived}`
  };
});

test('4.5 — Badges Awarded Correctly', () => {
  let provenance = createEmptyProvenance('bond1', 'issuer1', new Date('2015-01-01'));
  
  for (let i = 0; i < 15; i++) {
    provenance = recordProvenanceCoupon(provenance, {
      paymentDate: new Date(2015 + Math.floor(i / 4), (i % 4) * 3, 15),
      amount: 30,
      paid: true,
      late: false
    });
  }
  
  const hasPerfectYear = provenance.badges.some(b => b.badgeId === 'perfect_year');
  const hasNeverLate = provenance.badges.some(b => b.badgeId === 'never_late');
  
  const passed = hasPerfectYear && hasNeverLate;
  return {
    passed,
    details: `Badges: ${provenance.badges.map(b => b.name).join(', ')}`
  };
});

test('4.6 — Provenance Has No Price Impact', () => {
  const summary = getProvenanceSummary(
    createEmptyProvenance('bond1', 'issuer1', new Date())
  );
  
  const hasNoPrice = !('price' in summary) && !('yield' in summary);
  
  const passed = hasNoPrice;
  return {
    passed,
    details: `Summary keys: ${Object.keys(summary).join(', ')} (no price/yield)`
  };
});

// ============================================================================
// RUN ALL TESTS
// ============================================================================

console.log('========================================');
console.log('PANEL PROFITS — BOND GOVERNANCE TESTS');
console.log('========================================\n');

const groups = [
  { name: 'GROUP 1 — ISSUANCE GOVERNANCE', tests: tests.filter(t => t.name.startsWith('1.')) },
  { name: 'GROUP 2 — PORTFOLIO CONSTRAINTS', tests: tests.filter(t => t.name.startsWith('2.')) },
  { name: 'GROUP 3 — MARKET CONDUCT', tests: tests.filter(t => t.name.startsWith('3.')) },
  { name: 'GROUP 4 — BOND PROVENANCE', tests: tests.filter(t => t.name.startsWith('4.')) },
];

let passed = 0;
let failed = 0;
const results: { name: string; passed: boolean; details: string }[] = [];

for (const group of groups) {
  console.log(group.name + '\n');
  for (const test of group.tests) {
    try {
      const result = test.fn();
      results.push({ name: test.name, ...result });
      if (result.passed) passed++;
      else failed++;
    } catch (e) {
      const error = e instanceof Error ? e.message : String(e);
      results.push({ name: test.name, passed: false, details: `ERROR: ${error}` });
      failed++;
    }
  }
}

console.log('========================================');
console.log('FINAL RESULTS');
console.log('========================================\n');

for (const r of results) {
  console.log(`${r.passed ? '✅' : '❌'} ${r.name}`);
  console.log(`   ${r.details}\n`);
}

console.log('----------------------------------------');
console.log(`PASSED: ${passed}/${passed + failed}`);
console.log(`FAILED: ${failed}/${passed + failed}`);
console.log('----------------------------------------\n');

if (failed === 0) {
  console.log('✅ ALL TESTS PASSED — PHASE 2 GOVERNANCE COMPLETE');
} else {
  console.log('❌ TESTS FAILED — FIX BEFORE PROCEEDING');
}
