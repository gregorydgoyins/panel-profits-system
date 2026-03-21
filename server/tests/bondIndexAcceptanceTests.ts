/**
 * PANEL PROFITS — BOND INDEX ACCEPTANCE TESTS (PHASE 3)
 * 
 * Validates ABI-100 construction, weight caps, and yield dashboards.
 * These tests must pass before ETFs can be implemented.
 * 
 * RULE: Index observes bonds. Index never changes bonds.
 */

import { strict as assert } from 'assert';

import {
  calculateIndexWeights,
  enforceWeightCaps,
  reconstitute,
  rebalanceWeights,
  getIndexYield,
  type IndexConstituent,
  type WeightedConstituent,
  type ABI100Index,
  STABILITY_SCORES_BY_ERA,
  PROVENANCE_FACTORS,
  INDEX_CAPS,
} from '../services/bondIndexService';

import {
  calculateYieldDashboard,
  type YieldDashboardOutput,
} from '../services/yieldDashboardService';

let passed = 0;
let failed = 0;

function runTest(name: string, testFn: () => void) {
  try {
    testFn();
    console.log(`✅ ${name}`);
    passed++;
  } catch (error: any) {
    console.log(`❌ ${name}`);
    console.log(`   Error: ${error.message}`);
    failed++;
  }
}

console.log('========================================');
console.log('PHASE 3 — BOND INDEX ACCEPTANCE TESTS');
console.log('========================================\n');

/* ===============================
   GROUP 1 — WEIGHT CALCULATION
================================ */

console.log('GROUP 1 — WEIGHT CALCULATION\n');

runTest('1.1 — RawWeight = Principal × StabilityScore × ProvenanceFactor', () => {
  const constituent: IndexConstituent = {
    bondId: 'bond-1',
    issuerId: 'issuer-1',
    principal: 1000,
    era: 'golden_age',
    provenanceGrade: 'anchor_grade',
    currentPrice: 1050,
    couponRate: 0.03,
    yearsRemaining: 5,
    currentYield: 0.025,
  };
  
  const expectedRaw = 1000 * 1.00 * 1.05; // 1050
  const weights = calculateIndexWeights([constituent]);
  
  assert.strictEqual(weights[0].rawWeight, expectedRaw, 'Raw weight mismatch');
  assert.strictEqual(weights[0].normalizedWeight, 1.0, 'Single constituent should have 100% weight');
});

runTest('1.2 — StabilityScore by Era (Golden 1.00 → Indie 0.50)', () => {
  assert.strictEqual(STABILITY_SCORES_BY_ERA['golden_age'], 1.00);
  assert.strictEqual(STABILITY_SCORES_BY_ERA['silver_age'], 0.85);
  assert.strictEqual(STABILITY_SCORES_BY_ERA['early_bronze'], 0.75);
  assert.strictEqual(STABILITY_SCORES_BY_ERA['late_bronze_copper'], 0.70);
  assert.strictEqual(STABILITY_SCORES_BY_ERA['modern_mainstream'], 0.55);
  assert.strictEqual(STABILITY_SCORES_BY_ERA['independent'], 0.50);
});

runTest('1.3 — ProvenanceFactor (Anchor 1.05 → Unrated 0.90)', () => {
  assert.strictEqual(PROVENANCE_FACTORS['anchor_grade'], 1.05);
  assert.strictEqual(PROVENANCE_FACTORS['investment_grade'], 1.00);
  assert.strictEqual(PROVENANCE_FACTORS['speculative_survivor'], 0.95);
  assert.strictEqual(PROVENANCE_FACTORS['unrated'], 0.90);
});

runTest('1.4 — Weights Normalize to Σ = 1.000', () => {
  const constituents: IndexConstituent[] = [
    { bondId: 'b1', issuerId: 'i1', principal: 1000, era: 'golden_age', provenanceGrade: 'anchor_grade', currentPrice: 1000, couponRate: 0.03, yearsRemaining: 5, currentYield: 0.03 },
    { bondId: 'b2', issuerId: 'i2', principal: 2000, era: 'silver_age', provenanceGrade: 'investment_grade', currentPrice: 2000, couponRate: 0.04, yearsRemaining: 7, currentYield: 0.04 },
    { bondId: 'b3', issuerId: 'i3', principal: 500, era: 'independent', provenanceGrade: 'unrated', currentPrice: 480, couponRate: 0.08, yearsRemaining: 3, currentYield: 0.083 },
  ];
  
  const weights = calculateIndexWeights(constituents);
  const totalWeight = weights.reduce((sum, w) => sum + w.normalizedWeight, 0);
  
  assert(Math.abs(totalWeight - 1.0) < 0.0001, `Total weight ${totalWeight} != 1.0`);
});

runTest('1.5 — Deterministic Output (Same Inputs = Same Weights)', () => {
  const constituents: IndexConstituent[] = [
    { bondId: 'b1', issuerId: 'i1', principal: 1000, era: 'golden_age', provenanceGrade: 'anchor_grade', currentPrice: 1000, couponRate: 0.03, yearsRemaining: 5, currentYield: 0.03 },
    { bondId: 'b2', issuerId: 'i2', principal: 1500, era: 'silver_age', provenanceGrade: 'investment_grade', currentPrice: 1500, couponRate: 0.04, yearsRemaining: 7, currentYield: 0.04 },
  ];
  
  const weights1 = calculateIndexWeights(constituents);
  const weights2 = calculateIndexWeights(constituents);
  const weights3 = calculateIndexWeights(constituents);
  
  assert.strictEqual(weights1[0].normalizedWeight, weights2[0].normalizedWeight);
  assert.strictEqual(weights2[0].normalizedWeight, weights3[0].normalizedWeight);
  console.log(`   Same inputs → Same weights: ${weights1[0].normalizedWeight.toFixed(4)}, ${weights2[0].normalizedWeight.toFixed(4)}, ${weights3[0].normalizedWeight.toFixed(4)}`);
});

/* ===============================
   GROUP 2 — WEIGHT CAPS
================================ */

console.log('\nGROUP 2 — WEIGHT CAPS\n');

runTest('2.1 — Single Bond Cap (Max 2%)', () => {
  assert.strictEqual(INDEX_CAPS.SINGLE_BOND_MAX, 0.02, 'Bond cap should be 2%');
  
  const constituents: IndexConstituent[] = [
    { bondId: 'giant', issuerId: 'i1', principal: 100000, era: 'golden_age', provenanceGrade: 'anchor_grade', currentPrice: 100000, couponRate: 0.03, yearsRemaining: 5, currentYield: 0.03 },
    ...Array.from({ length: 10 }, (_, i) => ({
      bondId: `small-${i}`,
      issuerId: `issuer-${i}`,
      principal: 100,
      era: 'silver_age' as const,
      provenanceGrade: 'investment_grade' as const,
      currentPrice: 100,
      couponRate: 0.04,
      yearsRemaining: 5,
      currentYield: 0.04,
    })),
  ];
  
  const rawWeights = calculateIndexWeights(constituents);
  const capped = enforceWeightCaps(rawWeights);
  
  const giantWeight = capped.find(w => w.bondId === 'giant')!.normalizedWeight;
  assert(giantWeight <= INDEX_CAPS.SINGLE_BOND_MAX + 0.0001, `Giant bond weight ${giantWeight} exceeds 2% cap`);
  console.log(`   Giant bond capped at: ${(giantWeight * 100).toFixed(2)}%`);
});

runTest('2.2 — Single Issuer Cap (Max 5%)', () => {
  assert.strictEqual(INDEX_CAPS.SINGLE_ISSUER_MAX, 0.05, 'Issuer cap should be 5%');
  
  const constituents: IndexConstituent[] = [
    { bondId: 'b1', issuerId: 'dominant', principal: 10000, era: 'golden_age', provenanceGrade: 'anchor_grade', currentPrice: 10000, couponRate: 0.03, yearsRemaining: 5, currentYield: 0.03 },
    { bondId: 'b2', issuerId: 'dominant', principal: 8000, era: 'golden_age', provenanceGrade: 'anchor_grade', currentPrice: 8000, couponRate: 0.03, yearsRemaining: 5, currentYield: 0.03 },
    { bondId: 'b3', issuerId: 'dominant', principal: 5000, era: 'golden_age', provenanceGrade: 'anchor_grade', currentPrice: 5000, couponRate: 0.03, yearsRemaining: 5, currentYield: 0.03 },
    ...Array.from({ length: 20 }, (_, i) => ({
      bondId: `other-${i}`,
      issuerId: `issuer-${i}`,
      principal: 500,
      era: 'silver_age' as const,
      provenanceGrade: 'investment_grade' as const,
      currentPrice: 500,
      couponRate: 0.04,
      yearsRemaining: 5,
      currentYield: 0.04,
    })),
  ];
  
  const rawWeights = calculateIndexWeights(constituents);
  const capped = enforceWeightCaps(rawWeights);
  
  const dominantWeight = capped
    .filter(w => w.issuerId === 'dominant')
    .reduce((sum, w) => sum + w.normalizedWeight, 0);
  
  assert(dominantWeight <= INDEX_CAPS.SINGLE_ISSUER_MAX + 0.0001, `Dominant issuer weight ${dominantWeight} exceeds 5% cap`);
  console.log(`   Dominant issuer total: ${(dominantWeight * 100).toFixed(2)}%`);
});

runTest('2.3 — Excess Weight Redistributed Pro-Rata', () => {
  // Need 50+ bonds so each can hold up to 2% to absorb 100% total weight
  const constituents: IndexConstituent[] = [
    { bondId: 'big', issuerId: 'i1', principal: 10000, era: 'golden_age', provenanceGrade: 'anchor_grade', currentPrice: 10000, couponRate: 0.03, yearsRemaining: 5, currentYield: 0.03 },
    ...Array.from({ length: 60 }, (_, i) => ({
      bondId: `other-${i}`,
      issuerId: `issuer-${i}`,
      principal: 100,
      era: 'silver_age' as const,
      provenanceGrade: 'investment_grade' as const,
      currentPrice: 100,
      couponRate: 0.04,
      yearsRemaining: 5,
      currentYield: 0.04,
    })),
  ];
  
  const rawWeights = calculateIndexWeights(constituents);
  const capped = enforceWeightCaps(rawWeights);
  
  // Big bond should be capped at 2%
  const bigWeight = capped.find(w => w.bondId === 'big')!.normalizedWeight;
  assert(bigWeight <= INDEX_CAPS.SINGLE_BOND_MAX + 0.0001, 'Big bond not capped');
  
  // Others should have absorbed the excess (pro-rata)
  const otherWeights = capped.filter(w => w.bondId !== 'big');
  const totalOthers = otherWeights.reduce((sum, w) => sum + w.normalizedWeight, 0);
  
  // Total should be close to 1.0 (some excess may remain if all at cap)
  const totalAfterCap = capped.reduce((sum, w) => sum + w.normalizedWeight, 0);
  
  // With 61 bonds at 2% max = 122% capacity, we should hit 100%
  assert(totalAfterCap >= 0.99, `Total after cap ${totalAfterCap} should approach 1.0`);
  
  console.log(`   Big bond: ${(bigWeight * 100).toFixed(2)}%, Others total: ${(totalOthers * 100).toFixed(2)}%`);
});

runTest('2.4 — No Bypass via Multiple Tranches', () => {
  const constituents: IndexConstituent[] = [
    { bondId: 'tranche-1', issuerId: 'sneaky', principal: 5000, era: 'golden_age', provenanceGrade: 'anchor_grade', currentPrice: 5000, couponRate: 0.03, yearsRemaining: 5, currentYield: 0.03 },
    { bondId: 'tranche-2', issuerId: 'sneaky', principal: 5000, era: 'golden_age', provenanceGrade: 'anchor_grade', currentPrice: 5000, couponRate: 0.03, yearsRemaining: 5, currentYield: 0.03 },
    { bondId: 'tranche-3', issuerId: 'sneaky', principal: 5000, era: 'golden_age', provenanceGrade: 'anchor_grade', currentPrice: 5000, couponRate: 0.03, yearsRemaining: 5, currentYield: 0.03 },
    { bondId: 'tranche-4', issuerId: 'sneaky', principal: 5000, era: 'golden_age', provenanceGrade: 'anchor_grade', currentPrice: 5000, couponRate: 0.03, yearsRemaining: 5, currentYield: 0.03 },
    { bondId: 'tranche-5', issuerId: 'sneaky', principal: 5000, era: 'golden_age', provenanceGrade: 'anchor_grade', currentPrice: 5000, couponRate: 0.03, yearsRemaining: 5, currentYield: 0.03 },
    ...Array.from({ length: 10 }, (_, i) => ({
      bondId: `other-${i}`,
      issuerId: `issuer-${i}`,
      principal: 1000,
      era: 'silver_age' as const,
      provenanceGrade: 'investment_grade' as const,
      currentPrice: 1000,
      couponRate: 0.04,
      yearsRemaining: 5,
      currentYield: 0.04,
    })),
  ];
  
  const rawWeights = calculateIndexWeights(constituents);
  const capped = enforceWeightCaps(rawWeights);
  
  const sneakyTotal = capped
    .filter(w => w.issuerId === 'sneaky')
    .reduce((sum, w) => sum + w.normalizedWeight, 0);
  
  assert(sneakyTotal <= INDEX_CAPS.SINGLE_ISSUER_MAX + 0.0001, `Sneaky issuer ${sneakyTotal} bypassed cap via tranches`);
  console.log(`   5 tranches from same issuer: ${(sneakyTotal * 100).toFixed(2)}% (capped at 5%)`);
});

/* ===============================
   GROUP 3 — RECONSTITUTION & REBALANCE
================================ */

console.log('\nGROUP 3 — RECONSTITUTION & REBALANCE\n');

runTest('3.1 — Quarterly Reconstitution Adds/Removes Constituents', () => {
  const currentConstituents: IndexConstituent[] = [
    { bondId: 'keeper', issuerId: 'i1', principal: 1000, era: 'golden_age', provenanceGrade: 'anchor_grade', currentPrice: 1000, couponRate: 0.03, yearsRemaining: 5, currentYield: 0.03 },
    { bondId: 'remove-me', issuerId: 'i2', principal: 1000, era: 'silver_age', provenanceGrade: 'investment_grade', currentPrice: 1000, couponRate: 0.04, yearsRemaining: 0.1, currentYield: 0.04 }, // Near maturity
  ];
  
  const eligibleBonds: IndexConstituent[] = [
    { bondId: 'keeper', issuerId: 'i1', principal: 1000, era: 'golden_age', provenanceGrade: 'anchor_grade', currentPrice: 1000, couponRate: 0.03, yearsRemaining: 5, currentYield: 0.03 },
    { bondId: 'new-addition', issuerId: 'i3', principal: 1500, era: 'early_bronze', provenanceGrade: 'investment_grade', currentPrice: 1500, couponRate: 0.05, yearsRemaining: 7, currentYield: 0.05 },
  ];
  
  const result = reconstitute(currentConstituents, eligibleBonds);
  
  assert(result.constituents.some(c => c.bondId === 'keeper'), 'Keeper should remain');
  assert(result.constituents.some(c => c.bondId === 'new-addition'), 'New addition should be added');
  assert(!result.constituents.some(c => c.bondId === 'remove-me'), 'Near-maturity bond should be removed');
  
  console.log(`   Kept: keeper, Added: new-addition, Removed: remove-me`);
});

runTest('3.2 — Monthly Rebalance Adjusts Weights Only', () => {
  // ABI-100 needs 50+ bonds to absorb weights within 2% cap
  const constituents: WeightedConstituent[] = Array.from({ length: 60 }, (_, i) => ({
    bondId: `bond-${i}`,
    issuerId: `issuer-${i}`,
    principal: 100 + (i % 10) * 10, // Varying principals
    era: i % 3 === 0 ? 'golden_age' : i % 3 === 1 ? 'silver_age' : 'early_bronze' as const,
    provenanceGrade: i % 4 === 0 ? 'anchor_grade' : 'investment_grade' as const,
    currentPrice: 100 + (i % 10) * 10,
    couponRate: 0.03 + (i % 5) * 0.005,
    yearsRemaining: 3 + (i % 7),
    currentYield: 0.03 + (i % 5) * 0.005,
    rawWeight: 100,
    normalizedWeight: 1 / 60,
  }));
  
  const index: ABI100Index = {
    indexId: 'abi-100',
    name: 'Anchor Bond Index 100',
    generatedAt: new Date(),
    constituents,
    totalValue: 6000,
    weightedYield: 0.04,
  };
  
  const originalCount = index.constituents.length;
  const rebalanced = rebalanceWeights(index);
  
  assert.strictEqual(rebalanced.constituents.length, originalCount, 'Constituent count should not change during rebalance');
  
  const totalWeight = rebalanced.constituents.reduce((sum, c) => sum + c.normalizedWeight, 0);
  assert(totalWeight >= 0.99, 'Weights should sum close to 1.0 after rebalance');
  
  console.log(`   Rebalanced ${originalCount} constituents, Σweight = ${totalWeight.toFixed(4)}`);
});

runTest('3.3 — No Constituent Churn During Monthly Rebalance', () => {
  const index: ABI100Index = {
    indexId: 'abi-100',
    name: 'Anchor Bond Index 100',
    generatedAt: new Date(),
    constituents: [
      { bondId: 'b1', issuerId: 'i1', principal: 1000, era: 'golden_age', provenanceGrade: 'anchor_grade', currentPrice: 1000, couponRate: 0.03, yearsRemaining: 5, currentYield: 0.03, rawWeight: 1050, normalizedWeight: 0.5 },
      { bondId: 'b2', issuerId: 'i2', principal: 1000, era: 'silver_age', provenanceGrade: 'investment_grade', currentPrice: 1000, couponRate: 0.04, yearsRemaining: 7, currentYield: 0.04, rawWeight: 850, normalizedWeight: 0.5 },
    ],
    totalValue: 2000,
    weightedYield: 0.035,
  };
  
  const rebalanced = rebalanceWeights(index);
  
  const originalIds = new Set(index.constituents.map(c => c.bondId));
  const rebalancedIds = new Set(rebalanced.constituents.map(c => c.bondId));
  
  assert.deepStrictEqual(originalIds, rebalancedIds, 'Bond IDs should be identical after rebalance');
  console.log(`   No churn: {${[...originalIds].join(', ')}} preserved`);
});

/* ===============================
   GROUP 4 — YIELD MATH
================================ */

console.log('\nGROUP 4 — YIELD MATH\n');

runTest('4.1 — Index Yield = Weighted Average of Constituent Yields', () => {
  const constituents = [
    { bondId: 'b1', issuerId: 'i1', principal: 1000, era: 'golden_age', provenanceGrade: 'anchor_grade' as const, currentPrice: 1000, couponRate: 0.03, yearsRemaining: 5, currentYield: 0.03, rawWeight: 1050, normalizedWeight: 0.60 },
    { bondId: 'b2', issuerId: 'i2', principal: 1000, era: 'silver_age', provenanceGrade: 'investment_grade' as const, currentPrice: 1000, couponRate: 0.05, yearsRemaining: 7, currentYield: 0.05, rawWeight: 850, normalizedWeight: 0.40 },
  ];
  
  const index: ABI100Index = {
    indexId: 'abi-100',
    name: 'Anchor Bond Index 100',
    generatedAt: new Date(),
    constituents,
    totalValue: 2000,
    weightedYield: 0,
  };
  
  const calculatedYield = getIndexYield(index);
  const expectedYield = (0.03 * 0.60) + (0.05 * 0.40); // 0.018 + 0.020 = 0.038
  
  assert(Math.abs(calculatedYield - expectedYield) < 0.0001, `Yield ${calculatedYield} != expected ${expectedYield}`);
  console.log(`   Weighted yield: ${(calculatedYield * 100).toFixed(2)}% = (3%×60%) + (5%×40%)`);
});

runTest('4.2 — Yield Dashboard Matches Index Constituents', () => {
  const index: ABI100Index = {
    indexId: 'abi-100',
    name: 'Anchor Bond Index 100',
    generatedAt: new Date(),
    constituents: [
      { bondId: 'b1', issuerId: 'i1', principal: 1000, era: 'golden_age', provenanceGrade: 'anchor_grade', currentPrice: 1000, couponRate: 0.025, yearsRemaining: 5, currentYield: 0.025, rawWeight: 1050, normalizedWeight: 0.5 },
      { bondId: 'b2', issuerId: 'i2', principal: 1000, era: 'silver_age', provenanceGrade: 'investment_grade', currentPrice: 1000, couponRate: 0.035, yearsRemaining: 7, currentYield: 0.035, rawWeight: 850, normalizedWeight: 0.5 },
    ],
    totalValue: 2000,
    weightedYield: 0.03,
  };
  
  const dashboard = calculateYieldDashboard(index);
  const indexYield = getIndexYield(index);
  
  assert(Math.abs(dashboard.abiYield - indexYield) < 0.0001, 'Dashboard yield should match index yield');
  console.log(`   Dashboard yield: ${(dashboard.abiYield * 100).toFixed(2)}%, Index yield: ${(indexYield * 100).toFixed(2)}%`);
});

/* ===============================
   GROUP 5 — NO FEEDBACK LOOPS
================================ */

console.log('\nGROUP 5 — NO FEEDBACK LOOPS\n');

runTest('5.1 — Index Inclusion Does Not Change Bond Price', () => {
  const bondBeforeInclusion = {
    bondId: 'test-bond',
    currentPrice: 950.00,
    currentYield: 0.04,
  };
  
  const constituent: IndexConstituent = {
    bondId: 'test-bond',
    issuerId: 'i1',
    principal: 1000,
    era: 'golden_age',
    provenanceGrade: 'anchor_grade',
    currentPrice: 950.00,
    couponRate: 0.03,
    yearsRemaining: 5,
    currentYield: 0.04,
  };
  
  const weights = calculateIndexWeights([constituent]);
  
  assert.strictEqual(constituent.currentPrice, bondBeforeInclusion.currentPrice, 'Bond price should not change after index inclusion');
  assert.strictEqual(constituent.currentYield, bondBeforeInclusion.currentYield, 'Bond yield should not change after index inclusion');
  console.log(`   Price before: $${bondBeforeInclusion.currentPrice}, after: $${constituent.currentPrice} (unchanged)`);
});

runTest('5.2 — Index Weight Changes Do Not Affect Bond Pricing', () => {
  const constituent: IndexConstituent = {
    bondId: 'test-bond',
    issuerId: 'i1',
    principal: 1000,
    era: 'golden_age',
    provenanceGrade: 'anchor_grade',
    currentPrice: 1020.00,
    couponRate: 0.03,
    yearsRemaining: 5,
    currentYield: 0.029,
  };
  
  const originalPrice = constituent.currentPrice;
  const originalYield = constituent.currentYield;
  
  const weights1 = calculateIndexWeights([constituent]);
  const weights2 = calculateIndexWeights([
    constituent,
    { bondId: 'diluter', issuerId: 'i2', principal: 5000, era: 'silver_age', provenanceGrade: 'investment_grade', currentPrice: 5000, couponRate: 0.04, yearsRemaining: 7, currentYield: 0.04 },
  ]);
  
  assert.strictEqual(constituent.currentPrice, originalPrice, 'Price should not change when weight changes');
  assert.strictEqual(constituent.currentYield, originalYield, 'Yield should not change when weight changes');
  console.log(`   Weight changed from ${(weights1[0].normalizedWeight * 100).toFixed(1)}% to ${((weights2.find(w => w.bondId === 'test-bond')?.normalizedWeight ?? 0) * 100).toFixed(1)}%, price unchanged`);
});

runTest('5.3 — Provenance Affects Weight Only, Not Price or Yield', () => {
  const anchorBond: IndexConstituent = {
    bondId: 'anchor',
    issuerId: 'i1',
    principal: 1000,
    era: 'golden_age',
    provenanceGrade: 'anchor_grade',
    currentPrice: 1000,
    couponRate: 0.03,
    yearsRemaining: 5,
    currentYield: 0.03,
  };
  
  const unratedBond: IndexConstituent = {
    bondId: 'unrated',
    issuerId: 'i2',
    principal: 1000,
    era: 'golden_age',
    provenanceGrade: 'unrated',
    currentPrice: 1000,
    couponRate: 0.03,
    yearsRemaining: 5,
    currentYield: 0.03,
  };
  
  const weights = calculateIndexWeights([anchorBond, unratedBond]);
  const anchorWeight = weights.find(w => w.bondId === 'anchor')!;
  const unratedWeight = weights.find(w => w.bondId === 'unrated')!;
  
  assert(anchorWeight.rawWeight > unratedWeight.rawWeight, 'Anchor-grade should have higher raw weight');
  assert.strictEqual(anchorBond.currentPrice, unratedBond.currentPrice, 'Prices should be identical');
  assert.strictEqual(anchorBond.currentYield, unratedBond.currentYield, 'Yields should be identical');
  
  console.log(`   Anchor weight: ${anchorWeight.rawWeight}, Unrated weight: ${unratedWeight.rawWeight}`);
  console.log(`   Both prices: $${anchorBond.currentPrice}, Both yields: ${(anchorBond.currentYield * 100).toFixed(1)}%`);
});

runTest('5.4 — Dashboard Is Read-Only (No Write Paths)', () => {
  const index: ABI100Index = {
    indexId: 'abi-100',
    name: 'Anchor Bond Index 100',
    generatedAt: new Date(),
    constituents: [
      { bondId: 'b1', issuerId: 'i1', principal: 1000, era: 'golden_age', provenanceGrade: 'anchor_grade', currentPrice: 1000, couponRate: 0.03, yearsRemaining: 5, currentYield: 0.03, rawWeight: 1050, normalizedWeight: 1.0 },
    ],
    totalValue: 1000,
    weightedYield: 0.03,
  };
  
  const dashboard = calculateYieldDashboard(index);
  
  assert(typeof dashboard.abiYield === 'number', 'Dashboard should return yield');
  assert(typeof dashboard.weightedDuration === 'number', 'Dashboard should return duration');
  assert(typeof dashboard.volatilityBand === 'string', 'Dashboard should return volatility band');
  assert(!('updateBond' in dashboard), 'Dashboard should have no mutation methods');
  assert(!('setBondPrice' in dashboard), 'Dashboard should have no price setters');
  
  console.log(`   Dashboard returns: yield=${(dashboard.abiYield * 100).toFixed(2)}%, duration=${dashboard.weightedDuration}yr, volatility=${dashboard.volatilityBand}`);
});

/* ===============================
   GROUP 6 — PORTFOLIO INCOME
================================ */

console.log('\nGROUP 6 — PORTFOLIO INCOME\n');

runTest('6.1 — Annualized Coupon Income Calculated Correctly', () => {
  const index: ABI100Index = {
    indexId: 'abi-100',
    name: 'Anchor Bond Index 100',
    generatedAt: new Date(),
    constituents: [
      { bondId: 'b1', issuerId: 'i1', principal: 1000, era: 'golden_age', provenanceGrade: 'anchor_grade', currentPrice: 1000, couponRate: 0.03, yearsRemaining: 5, currentYield: 0.03, rawWeight: 1000, normalizedWeight: 0.5 },
      { bondId: 'b2', issuerId: 'i2', principal: 1000, era: 'silver_age', provenanceGrade: 'investment_grade', currentPrice: 1000, couponRate: 0.05, yearsRemaining: 7, currentYield: 0.05, rawWeight: 1000, normalizedWeight: 0.5 },
    ],
    totalValue: 2000,
    weightedYield: 0.04,
  };
  
  const dashboard = calculateYieldDashboard(index);
  const expectedIncome = (1000 * 0.03) + (1000 * 0.05); // $30 + $50 = $80
  
  assert.strictEqual(dashboard.annualCouponIncome, expectedIncome, `Income ${dashboard.annualCouponIncome} != expected ${expectedIncome}`);
  console.log(`   Annual coupon income: $${dashboard.annualCouponIncome} (= $30 + $50)`);
});

runTest('6.2 — Era Breakdown Shows Yield by Era', () => {
  const index: ABI100Index = {
    indexId: 'abi-100',
    name: 'Anchor Bond Index 100',
    generatedAt: new Date(),
    constituents: [
      { bondId: 'b1', issuerId: 'i1', principal: 1000, era: 'golden_age', provenanceGrade: 'anchor_grade', currentPrice: 1000, couponRate: 0.025, yearsRemaining: 5, currentYield: 0.025, rawWeight: 1000, normalizedWeight: 0.4 },
      { bondId: 'b2', issuerId: 'i2', principal: 1000, era: 'silver_age', provenanceGrade: 'investment_grade', currentPrice: 1000, couponRate: 0.035, yearsRemaining: 7, currentYield: 0.035, rawWeight: 850, normalizedWeight: 0.35 },
      { bondId: 'b3', issuerId: 'i3', principal: 1000, era: 'independent', provenanceGrade: 'speculative_survivor', currentPrice: 1000, couponRate: 0.08, yearsRemaining: 3, currentYield: 0.08, rawWeight: 475, normalizedWeight: 0.25 },
    ],
    totalValue: 3000,
    weightedYield: 0.045,
  };
  
  const dashboard = calculateYieldDashboard(index);
  
  assert(dashboard.eraBreakdown['golden_age'] !== undefined, 'Should have golden_age breakdown');
  assert(dashboard.eraBreakdown['silver_age'] !== undefined, 'Should have silver_age breakdown');
  assert(dashboard.eraBreakdown['independent'] !== undefined, 'Should have independent breakdown');
  
  console.log(`   Golden: ${(dashboard.eraBreakdown['golden_age']?.avgYield * 100 || 0).toFixed(2)}%, Silver: ${(dashboard.eraBreakdown['silver_age']?.avgYield * 100 || 0).toFixed(2)}%, Indie: ${(dashboard.eraBreakdown['independent']?.avgYield * 100 || 0).toFixed(2)}%`);
});

/* ===============================
   SUMMARY
================================ */

console.log('\n----------------------------------------');
console.log(`PASSED: ${passed}/${passed + failed}`);
console.log(`FAILED: ${failed}/${passed + failed}`);
console.log('----------------------------------------\n');

if (failed === 0) {
  console.log('✅ ALL TESTS PASSED — ETF GATE CLEARED');
} else {
  console.log('❌ TESTS FAILED — ETF BLOCKED');
  process.exit(1);
}
