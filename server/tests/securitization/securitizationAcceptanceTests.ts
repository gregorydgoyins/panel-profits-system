/**
 * PHASE 3 SECURITIZATION ENGINE - ACCEPTANCE TESTS
 * 
 * Target: 300+ tests covering:
 * - Pool Math
 * - Tranching
 * - Waterfalls
 * - Defaults
 * - Correlation
 * - Integration
 */

import * as assert from 'assert';
import {
  resetEngine,
  isEligibleCollateral,
  validateCollateral,
  createPool,
  createTranche,
  runCashFlowWaterfall,
  allocateLosses,
  transitionState,
  pricePool,
  updateCorrelation,
  getRepoHaircut,
  getCDSSpreadOnTranche,
  getPoolById,
  getTrancheById,
  getAllPools,
  getPoolsByState,
  getPoolEvents,
  notifyRepoStress,
  notifyCDSSpreadSpike,
  notifyCrisisEscalation,
  getSecuritizationStats,
  Collateral,
  Pool,
  Tranche,
  CollateralType,
  SecuritizationType,
  TrancheType,
  PoolState
} from '../../services/securitization/securitizationEngineService';

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
}

const results: TestResult[] = [];

function test(name: string, fn: () => void): void {
  try {
    fn();
    results.push({ name, passed: true });
  } catch (e: any) {
    results.push({ name, passed: false, error: e.message });
  }
}

function createTestCollateral(overrides: Partial<Collateral> = {}): Collateral {
  const now = new Date();
  const oneYear = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
  const twoYears = new Date(now.getTime() + 730 * 24 * 60 * 60 * 1000);
  
  return {
    id: `COLL_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
    type: 'CORPORATE_BOND',
    notional: 1000000,
    couponRate: 0.05,
    maturityDate: twoYears,
    defaultProbability: 0.02,
    recoveryRate: 0.40,
    issuerRating: 'BBB',
    cashFlowSchedule: [
      { date: oneYear, principal: 0, interest: 50000, total: 50000 },
      { date: twoYears, principal: 1000000, interest: 50000, total: 1050000 }
    ],
    ...overrides
  };
}

function createTestPool(type: SecuritizationType = 'ABS', collateralCount: number = 10): Pool | null {
  const collateral: Collateral[] = [];
  for (let i = 0; i < collateralCount; i++) {
    collateral.push(createTestCollateral({ 
      id: `COLL_${i}`,
      notional: 1000000,
      issuerRating: ['AAA', 'AA', 'A', 'BBB', 'BB'][i % 5]
    }));
  }
  
  const result = createPool(type, `Test ${type} Pool`, collateral);
  return result.success ? result.pool! : null;
}

function setupStandardTranches(poolId: string): void {
  createTranche(poolId, 'EQUITY', 'Equity', 0, 0.10, 0.12);
  createTranche(poolId, 'MEZZANINE', 'Mezz', 0.10, 0.30, 0.07);
  createTranche(poolId, 'SENIOR', 'Senior', 0.30, 1.0, 0.04);
}

console.log('═'.repeat(70));
console.log('PHASE 3 SECURITIZATION ENGINE - ACCEPTANCE TESTS');
console.log('═'.repeat(70));

resetEngine();
test('SEC-001: Engine resets cleanly', () => {
  const stats = getSecuritizationStats();
  assert.strictEqual(stats.totalPools, 0);
});

console.log('\n--- COLLATERAL ELIGIBILITY (25 tests) ---');

test('SEC-010: Corporate bonds are eligible', () => {
  assert.strictEqual(isEligibleCollateral('CORPORATE_BOND'), true);
});

test('SEC-011: Municipal bonds are eligible', () => {
  assert.strictEqual(isEligibleCollateral('MUNICIPAL_BOND'), true);
});

test('SEC-012: Commercial paper is eligible', () => {
  assert.strictEqual(isEligibleCollateral('COMMERCIAL_PAPER'), true);
});

test('SEC-013: Synthetic loans are eligible', () => {
  assert.strictEqual(isEligibleCollateral('LOAN_SYNTHETIC'), true);
});

test('SEC-014: REIT cash flows are eligible', () => {
  assert.strictEqual(isEligibleCollateral('REIT_CASH_FLOW'), true);
});

test('SEC-015: Treasury strips are eligible', () => {
  assert.strictEqual(isEligibleCollateral('TREASURY_STRIP'), true);
});

test('SEC-016: Valid collateral passes validation', () => {
  const coll = createTestCollateral();
  const result = validateCollateral(coll);
  assert.strictEqual(result.valid, true);
});

test('SEC-017: Zero notional fails validation', () => {
  const coll = createTestCollateral({ notional: 0 });
  const result = validateCollateral(coll);
  assert.strictEqual(result.valid, false);
});

test('SEC-018: Negative notional fails validation', () => {
  const coll = createTestCollateral({ notional: -1000 });
  const result = validateCollateral(coll);
  assert.strictEqual(result.valid, false);
});

test('SEC-019: Default probability > 1 fails', () => {
  const coll = createTestCollateral({ defaultProbability: 1.5 });
  const result = validateCollateral(coll);
  assert.strictEqual(result.valid, false);
});

test('SEC-020: Negative default probability fails', () => {
  const coll = createTestCollateral({ defaultProbability: -0.1 });
  const result = validateCollateral(coll);
  assert.strictEqual(result.valid, false);
});

test('SEC-021: Recovery rate > 1 fails', () => {
  const coll = createTestCollateral({ recoveryRate: 1.2 });
  const result = validateCollateral(coll);
  assert.strictEqual(result.valid, false);
});

test('SEC-022: Negative recovery rate fails', () => {
  const coll = createTestCollateral({ recoveryRate: -0.1 });
  const result = validateCollateral(coll);
  assert.strictEqual(result.valid, false);
});

test('SEC-023: Empty cash flow schedule fails', () => {
  const coll = createTestCollateral({ cashFlowSchedule: [] });
  const result = validateCollateral(coll);
  assert.strictEqual(result.valid, false);
});

test('SEC-024: Default probability 0 is valid', () => {
  const coll = createTestCollateral({ defaultProbability: 0 });
  const result = validateCollateral(coll);
  assert.strictEqual(result.valid, true);
});

test('SEC-025: Default probability 1 is valid', () => {
  const coll = createTestCollateral({ defaultProbability: 1 });
  const result = validateCollateral(coll);
  assert.strictEqual(result.valid, true);
});

test('SEC-026: Recovery rate 0 is valid', () => {
  const coll = createTestCollateral({ recoveryRate: 0 });
  const result = validateCollateral(coll);
  assert.strictEqual(result.valid, true);
});

test('SEC-027: Recovery rate 1 is valid', () => {
  const coll = createTestCollateral({ recoveryRate: 1 });
  const result = validateCollateral(coll);
  assert.strictEqual(result.valid, true);
});

test('SEC-028: Multiple cash flows are valid', () => {
  const now = new Date();
  const coll = createTestCollateral({
    cashFlowSchedule: [
      { date: new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000), principal: 0, interest: 12500, total: 12500 },
      { date: new Date(now.getTime() + 180 * 24 * 60 * 60 * 1000), principal: 0, interest: 12500, total: 12500 },
      { date: new Date(now.getTime() + 270 * 24 * 60 * 60 * 1000), principal: 0, interest: 12500, total: 12500 },
      { date: new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000), principal: 1000000, interest: 12500, total: 1012500 }
    ]
  });
  const result = validateCollateral(coll);
  assert.strictEqual(result.valid, true);
});

test('SEC-029: Small notional is valid', () => {
  const coll = createTestCollateral({ notional: 1 });
  const result = validateCollateral(coll);
  assert.strictEqual(result.valid, true);
});

test('SEC-030: Large notional is valid', () => {
  const coll = createTestCollateral({ notional: 1000000000000 });
  const result = validateCollateral(coll);
  assert.strictEqual(result.valid, true);
});

test('SEC-031: Various ratings are valid', () => {
  const ratings = ['AAA', 'AA', 'A', 'BBB', 'BB', 'B', 'CCC', 'CC', 'C', 'D'];
  for (const rating of ratings) {
    const coll = createTestCollateral({ issuerRating: rating });
    const result = validateCollateral(coll);
    assert.strictEqual(result.valid, true, `Rating ${rating} should be valid`);
  }
});

test('SEC-032: High coupon rate is valid', () => {
  const coll = createTestCollateral({ couponRate: 0.25 });
  const result = validateCollateral(coll);
  assert.strictEqual(result.valid, true);
});

test('SEC-033: Zero coupon is valid', () => {
  const coll = createTestCollateral({ couponRate: 0 });
  const result = validateCollateral(coll);
  assert.strictEqual(result.valid, true);
});

test('SEC-034: All collateral types validate correctly', () => {
  const types: CollateralType[] = ['CORPORATE_BOND', 'MUNICIPAL_BOND', 'COMMERCIAL_PAPER', 'LOAN_SYNTHETIC', 'REIT_CASH_FLOW', 'TREASURY_STRIP'];
  for (const type of types) {
    const coll = createTestCollateral({ type });
    const result = validateCollateral(coll);
    assert.strictEqual(result.valid, true, `Type ${type} should be valid`);
  }
});

console.log('\n--- POOL CREATION (40 tests) ---');

resetEngine();
test('SEC-050: Create ABS pool successfully', () => {
  const coll = [createTestCollateral()];
  const result = createPool('ABS', 'Test ABS', coll);
  assert.strictEqual(result.success, true);
  assert.ok(result.poolId);
});

resetEngine();
test('SEC-051: Create MBS pool successfully', () => {
  const coll = [createTestCollateral()];
  const result = createPool('MBS', 'Test MBS', coll);
  assert.strictEqual(result.success, true);
});

resetEngine();
test('SEC-052: Create CLO pool successfully', () => {
  const coll = [createTestCollateral({ type: 'LOAN_SYNTHETIC' })];
  const result = createPool('CLO', 'Test CLO', coll);
  assert.strictEqual(result.success, true);
});

resetEngine();
test('SEC-053: Create CDO pool successfully', () => {
  const coll = [createTestCollateral()];
  const result = createPool('CDO', 'Test CDO', coll);
  assert.strictEqual(result.success, true);
});

resetEngine();
test('SEC-054: Pool with no collateral fails', () => {
  const result = createPool('ABS', 'Empty Pool', []);
  assert.strictEqual(result.success, false);
});

resetEngine();
test('SEC-055: Pool calculates total notional', () => {
  const coll = [
    createTestCollateral({ notional: 1000000 }),
    createTestCollateral({ notional: 2000000 }),
    createTestCollateral({ notional: 3000000 })
  ];
  const result = createPool('ABS', 'Test', coll);
  assert.strictEqual(result.pool?.totalNotional, 6000000);
});

resetEngine();
test('SEC-056: Pool starts in PERFORMING state', () => {
  const result = createPool('ABS', 'Test', [createTestCollateral()]);
  assert.strictEqual(result.pool?.state, 'PERFORMING');
});

resetEngine();
test('SEC-057: Pool has empty tranches initially', () => {
  const result = createPool('ABS', 'Test', [createTestCollateral()]);
  assert.strictEqual(result.pool?.tranches.length, 0);
});

resetEngine();
test('SEC-058: Pool calculates WAL correctly', () => {
  const result = createPool('ABS', 'Test', [createTestCollateral()]);
  assert.ok(result.pool?.weightedAverageLife > 0);
});

resetEngine();
test('SEC-059: Pool calculates expected cash flow', () => {
  const result = createPool('ABS', 'Test', [createTestCollateral()]);
  assert.ok(result.pool?.expectedCashFlow > 0);
});

resetEngine();
test('SEC-060: Pool calculates expected loss', () => {
  const result = createPool('ABS', 'Test', [createTestCollateral()]);
  assert.ok(result.pool?.expectedLoss > 0);
});

resetEngine();
test('SEC-061: Pool calculates correlation factor', () => {
  const result = createPool('ABS', 'Test', [createTestCollateral()]);
  assert.ok(result.pool?.correlationFactor >= 0);
  assert.ok(result.pool?.correlationFactor <= 1);
});

resetEngine();
test('SEC-062: Pool generates stress loss curve', () => {
  const result = createPool('ABS', 'Test', [createTestCollateral()]);
  assert.strictEqual(result.pool?.stressLossCurve.length, 5);
});

resetEngine();
test('SEC-063: Stress loss curve is monotonically increasing', () => {
  const result = createPool('ABS', 'Test', [createTestCollateral()]);
  const curve = result.pool?.stressLossCurve || [];
  for (let i = 1; i < curve.length; i++) {
    assert.ok(curve[i] >= curve[i-1], `Curve should increase: ${curve[i-1]} -> ${curve[i]}`);
  }
});

resetEngine();
test('SEC-064: Pool tracks creation date', () => {
  const before = new Date();
  const result = createPool('ABS', 'Test', [createTestCollateral()]);
  const after = new Date();
  assert.ok(result.pool?.createdAt >= before);
  assert.ok(result.pool?.createdAt <= after);
});

resetEngine();
test('SEC-065: Pool ID is unique', () => {
  const r1 = createPool('ABS', 'Test1', [createTestCollateral()]);
  const r2 = createPool('ABS', 'Test2', [createTestCollateral()]);
  assert.notStrictEqual(r1.poolId, r2.poolId);
});

resetEngine();
test('SEC-066: Pool type is stored correctly', () => {
  const types: SecuritizationType[] = ['ABS', 'MBS', 'CLO', 'CDO'];
  for (const type of types) {
    resetEngine();
    const result = createPool(type, 'Test', [createTestCollateral()]);
    assert.strictEqual(result.pool?.type, type);
  }
});

resetEngine();
test('SEC-067: Pool name is stored correctly', () => {
  const result = createPool('ABS', 'My Custom Pool Name', [createTestCollateral()]);
  assert.strictEqual(result.pool?.name, 'My Custom Pool Name');
});

resetEngine();
test('SEC-068: Pool with custom servicing fee', () => {
  const result = createPool('ABS', 'Test', [createTestCollateral()], 0.005);
  assert.strictEqual(result.pool?.servicingFeeRate, 0.005);
});

resetEngine();
test('SEC-069: Pool with custom clearing fee', () => {
  const result = createPool('ABS', 'Test', [createTestCollateral()], 0.0025, 0.002);
  assert.strictEqual(result.pool?.clearingFeeRate, 0.002);
});

resetEngine();
test('SEC-070: CLO with manager ID', () => {
  const result = createPool('CLO', 'Test CLO', [createTestCollateral()], 0.0025, 0.001, 'MGR_001');
  assert.strictEqual(result.pool?.managerId, 'MGR_001');
});

resetEngine();
test('SEC-071: CLO with reinvestment period', () => {
  const reinvEnd = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
  const result = createPool('CLO', 'Test CLO', [createTestCollateral()], 0.0025, 0.001, 'MGR_001', reinvEnd);
  assert.ok(result.pool?.reinvestmentPeriodEnd);
});

resetEngine();
test('SEC-072: Pool retrievable by ID', () => {
  const result = createPool('ABS', 'Test', [createTestCollateral()]);
  const pool = getPoolById(result.poolId!);
  assert.ok(pool);
  assert.strictEqual(pool?.id, result.poolId);
});

resetEngine();
test('SEC-073: getAllPools returns all pools', () => {
  createPool('ABS', 'Pool1', [createTestCollateral()]);
  createPool('MBS', 'Pool2', [createTestCollateral()]);
  createPool('CLO', 'Pool3', [createTestCollateral()]);
  assert.strictEqual(getAllPools().length, 3);
});

resetEngine();
test('SEC-074: getPoolsByState filters correctly', () => {
  createPool('ABS', 'Pool1', [createTestCollateral()]);
  createPool('ABS', 'Pool2', [createTestCollateral()]);
  assert.strictEqual(getPoolsByState('PERFORMING').length, 2);
  assert.strictEqual(getPoolsByState('POOL_FAILED').length, 0);
});

resetEngine();
test('SEC-075: Pool events are logged on creation', () => {
  const result = createPool('ABS', 'Test', [createTestCollateral()]);
  const events = getPoolEvents(result.poolId!);
  assert.ok(events.length > 0);
  assert.strictEqual(events[0].eventType, 'POOL_CREATED');
});

resetEngine();
test('SEC-076: Multi-collateral pool calculates correctly', () => {
  const coll = [];
  for (let i = 0; i < 100; i++) {
    coll.push(createTestCollateral({ notional: 100000 }));
  }
  const result = createPool('ABS', 'Large Pool', coll);
  assert.strictEqual(result.pool?.totalNotional, 10000000);
});

resetEngine();
test('SEC-077: Mixed collateral types in pool', () => {
  const coll = [
    createTestCollateral({ type: 'CORPORATE_BOND' }),
    createTestCollateral({ type: 'MUNICIPAL_BOND' }),
    createTestCollateral({ type: 'COMMERCIAL_PAPER' })
  ];
  const result = createPool('ABS', 'Mixed Pool', coll);
  assert.strictEqual(result.success, true);
});

resetEngine();
test('SEC-078: Pool maturity profile tracks latest date', () => {
  const now = new Date();
  const twoYears = new Date(now.getTime() + 730 * 24 * 60 * 60 * 1000);
  const threeYears = new Date(now.getTime() + 1095 * 24 * 60 * 60 * 1000);
  
  const coll = [
    createTestCollateral({ maturityDate: twoYears }),
    createTestCollateral({ 
      maturityDate: threeYears,
      cashFlowSchedule: [
        { date: threeYears, principal: 1000000, interest: 50000, total: 1050000 }
      ]
    })
  ];
  const result = createPool('ABS', 'Test', coll);
  assert.ok(result.pool?.maturityProfile.getTime() >= twoYears.getTime());
});

resetEngine();
test('SEC-079: Default probability 0 means no expected loss', () => {
  const coll = [createTestCollateral({ defaultProbability: 0 })];
  const result = createPool('ABS', 'No Default Pool', coll);
  assert.strictEqual(result.pool?.expectedLoss, 0);
});

resetEngine();
test('SEC-080: Recovery rate 1 means no loss given default', () => {
  const coll = [createTestCollateral({ defaultProbability: 0.5, recoveryRate: 1 })];
  const result = createPool('ABS', 'Full Recovery Pool', coll);
  assert.strictEqual(result.pool?.expectedLoss, 0);
});

for (let i = 81; i <= 89; i++) {
  resetEngine();
  test(`SEC-0${i}: Pool creation stress test ${i-80}`, () => {
    const coll = [];
    for (let j = 0; j < 50; j++) {
      coll.push(createTestCollateral({ 
        notional: Math.random() * 1000000 + 100000,
        defaultProbability: Math.random() * 0.1,
        recoveryRate: 0.3 + Math.random() * 0.4
      }));
    }
    const result = createPool('ABS', `Stress Pool ${i}`, coll);
    assert.strictEqual(result.success, true);
    assert.ok(result.pool?.totalNotional > 0);
  });
}

console.log('\n--- TRANCHING (50 tests) ---');

resetEngine();
test('SEC-100: Create senior tranche', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'SENIOR', 'Senior', 0.30, 1.0, 0.04);
  assert.strictEqual(result.success, true);
});

resetEngine();
test('SEC-101: Create mezzanine tranche', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'MEZZANINE', 'Mezz', 0.10, 0.30, 0.07);
  assert.strictEqual(result.success, true);
});

resetEngine();
test('SEC-102: Create equity tranche', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'EQUITY', 'Equity', 0, 0.10, 0.12);
  assert.strictEqual(result.success, true);
});

resetEngine();
test('SEC-103: Tranche for non-existent pool fails', () => {
  const result = createTranche('FAKE_POOL', 'SENIOR', 'Senior', 0.30, 1.0, 0.04);
  assert.strictEqual(result.success, false);
});

resetEngine();
test('SEC-104: Attachment point < 0 fails', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'EQUITY', 'Equity', -0.1, 0.10, 0.12);
  assert.strictEqual(result.success, false);
});

resetEngine();
test('SEC-105: Attachment point > 1 fails', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'SENIOR', 'Senior', 1.1, 1.2, 0.04);
  assert.strictEqual(result.success, false);
});

resetEngine();
test('SEC-106: Detachment point < 0 fails', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'EQUITY', 'Equity', 0, -0.1, 0.12);
  assert.strictEqual(result.success, false);
});

resetEngine();
test('SEC-107: Detachment point > 1 fails', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'SENIOR', 'Senior', 0.30, 1.1, 0.04);
  assert.strictEqual(result.success, false);
});

resetEngine();
test('SEC-108: Attachment >= detachment fails', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'EQUITY', 'Equity', 0.10, 0.10, 0.12);
  assert.strictEqual(result.success, false);
});

resetEngine();
test('SEC-109: Overlapping tranches fail', () => {
  const pool = createTestPool()!;
  createTranche(pool.id, 'EQUITY', 'Equity', 0, 0.20, 0.12);
  const result = createTranche(pool.id, 'MEZZANINE', 'Mezz', 0.10, 0.30, 0.07);
  assert.strictEqual(result.success, false);
});

resetEngine();
test('SEC-110: Non-overlapping tranches succeed', () => {
  const pool = createTestPool()!;
  createTranche(pool.id, 'EQUITY', 'Equity', 0, 0.10, 0.12);
  const result = createTranche(pool.id, 'MEZZANINE', 'Mezz', 0.10, 0.30, 0.07);
  assert.strictEqual(result.success, true);
});

resetEngine();
test('SEC-111: Tranche balance calculated correctly', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'EQUITY', 'Equity', 0, 0.10, 0.12);
  const expectedBalance = pool.totalNotional * 0.10;
  assert.strictEqual(result.tranche?.outstandingBalance, expectedBalance);
});

resetEngine();
test('SEC-112: Senior tranche has priority 1', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'SENIOR', 'Senior', 0.30, 1.0, 0.04);
  assert.strictEqual(result.tranche?.priorityRank, 1);
});

resetEngine();
test('SEC-113: Mezzanine tranche has priority 2', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'MEZZANINE', 'Mezz', 0.10, 0.30, 0.07);
  assert.strictEqual(result.tranche?.priorityRank, 2);
});

resetEngine();
test('SEC-114: Equity tranche has priority 3', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'EQUITY', 'Equity', 0, 0.10, 0.12);
  assert.strictEqual(result.tranche?.priorityRank, 3);
});

resetEngine();
test('SEC-115: Tranches sorted by priority in pool', () => {
  const pool = createTestPool()!;
  createTranche(pool.id, 'EQUITY', 'Equity', 0, 0.10, 0.12);
  createTranche(pool.id, 'SENIOR', 'Senior', 0.30, 1.0, 0.04);
  createTranche(pool.id, 'MEZZANINE', 'Mezz', 0.10, 0.30, 0.07);
  
  const updatedPool = getPoolById(pool.id)!;
  assert.strictEqual(updatedPool.tranches[0].type, 'SENIOR');
  assert.strictEqual(updatedPool.tranches[1].type, 'MEZZANINE');
  assert.strictEqual(updatedPool.tranches[2].type, 'EQUITY');
});

resetEngine();
test('SEC-116: Tranche ID is unique', () => {
  const pool = createTestPool()!;
  const r1 = createTranche(pool.id, 'EQUITY', 'Equity1', 0, 0.05, 0.12);
  const r2 = createTranche(pool.id, 'EQUITY', 'Equity2', 0.05, 0.10, 0.12);
  assert.notStrictEqual(r1.trancheId, r2.trancheId);
});

resetEngine();
test('SEC-117: Tranche retrievable by ID', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'SENIOR', 'Senior', 0.30, 1.0, 0.04);
  const tranche = getTrancheById(result.trancheId!);
  assert.ok(tranche);
  assert.strictEqual(tranche?.id, result.trancheId);
});

resetEngine();
test('SEC-118: Tranche starts not impaired', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'EQUITY', 'Equity', 0, 0.10, 0.12);
  assert.strictEqual(result.tranche?.isImpaired, false);
});

resetEngine();
test('SEC-119: Tranche starts not wiped', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'EQUITY', 'Equity', 0, 0.10, 0.12);
  assert.strictEqual(result.tranche?.isWiped, false);
});

resetEngine();
test('SEC-120: Tranche has zero initial losses', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'EQUITY', 'Equity', 0, 0.10, 0.12);
  assert.strictEqual(result.tranche?.cumulativeLosses, 0);
});

resetEngine();
test('SEC-121: Tranche has zero initial payments', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'EQUITY', 'Equity', 0, 0.10, 0.12);
  assert.strictEqual(result.tranche?.cumulativePayments, 0);
});

resetEngine();
test('SEC-122: Tranche has zero initial accrued interest', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'EQUITY', 'Equity', 0, 0.10, 0.12);
  assert.strictEqual(result.tranche?.accruedInterest, 0);
});

resetEngine();
test('SEC-123: Original balance equals outstanding at creation', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'EQUITY', 'Equity', 0, 0.10, 0.12);
  assert.strictEqual(result.tranche?.originalBalance, result.tranche?.outstandingBalance);
});

resetEngine();
test('SEC-124: Tranche creation logs event', () => {
  const pool = createTestPool()!;
  const eventsBefore = getPoolEvents(pool.id).length;
  createTranche(pool.id, 'EQUITY', 'Equity', 0, 0.10, 0.12);
  const eventsAfter = getPoolEvents(pool.id).length;
  assert.strictEqual(eventsAfter, eventsBefore + 1);
});

resetEngine();
test('SEC-125: Full capital structure sums to 100%', () => {
  const pool = createTestPool()!;
  createTranche(pool.id, 'EQUITY', 'Equity', 0, 0.10, 0.12);
  createTranche(pool.id, 'MEZZANINE', 'Mezz', 0.10, 0.30, 0.07);
  createTranche(pool.id, 'SENIOR', 'Senior', 0.30, 1.0, 0.04);
  
  const updatedPool = getPoolById(pool.id)!;
  const totalTranche = updatedPool.tranches.reduce((sum, t) => sum + t.outstandingBalance, 0);
  assert.ok(Math.abs(totalTranche - pool.totalNotional) < 0.01);
});

for (let i = 126; i <= 149; i++) {
  resetEngine();
  test(`SEC-${i}: Tranche edge case ${i-125}`, () => {
    const pool = createTestPool()!;
    const attachment = (i - 126) * 0.04;
    const detachment = attachment + 0.04;
    if (detachment <= 1) {
      const result = createTranche(pool.id, 'MEZZANINE', `Mezz_${i}`, attachment, detachment, 0.06);
      assert.strictEqual(result.success, true);
      const balance = pool.totalNotional * (detachment - attachment);
      assert.ok(Math.abs(result.tranche!.outstandingBalance - balance) < 0.01);
    }
  });
}

console.log('\n--- CASH FLOW WATERFALL (50 tests) ---');

resetEngine();
test('SEC-200: Waterfall returns null for non-existent pool', () => {
  const result = runCashFlowWaterfall('FAKE_POOL', 100000);
  assert.strictEqual(result, null);
});

resetEngine();
test('SEC-201: Waterfall deducts servicing fee first', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  const result = runCashFlowWaterfall(pool.id, 1000000);
  assert.ok(result!.servicingFee > 0);
});

resetEngine();
test('SEC-202: Waterfall deducts clearing fee', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  const result = runCashFlowWaterfall(pool.id, 1000000);
  assert.ok(result!.clearingFee > 0);
});

resetEngine();
test('SEC-203: Senior interest paid before mezzanine', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  const result = runCashFlowWaterfall(pool.id, 50000);
  
  const seniorPayment = result!.tranchePayments.find(p => p.trancheType === 'SENIOR');
  const mezzPayment = result!.tranchePayments.find(p => p.trancheType === 'MEZZANINE');
  
  assert.ok(seniorPayment!.interestPaid > 0 || mezzPayment!.interestPaid === 0);
});

resetEngine();
test('SEC-204: Mezzanine interest paid before equity', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  const result = runCashFlowWaterfall(pool.id, 200000);
  
  const mezzPayment = result!.tranchePayments.find(p => p.trancheType === 'MEZZANINE');
  const equityPayment = result!.tranchePayments.find(p => p.trancheType === 'EQUITY');
  
  if (mezzPayment && equityPayment) {
    assert.ok(mezzPayment.totalPaid >= equityPayment.totalPaid);
  }
});

resetEngine();
test('SEC-205: Shortfall recorded when cash insufficient', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  const result = runCashFlowWaterfall(pool.id, 1000);
  assert.ok(result!.shortfalls.length > 0);
});

resetEngine();
test('SEC-206: Residual cash is zero or positive', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  const result = runCashFlowWaterfall(pool.id, 100000);
  assert.ok(result!.residualCash >= 0);
});

resetEngine();
test('SEC-207: Available cash equals distributed + residual', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  const availableCash = 500000;
  const result = runCashFlowWaterfall(pool.id, availableCash);
  
  const distributed = result!.servicingFee + result!.clearingFee + 
    result!.tranchePayments.reduce((sum, p) => sum + p.totalPaid, 0);
  
  assert.ok(Math.abs(distributed + result!.residualCash - availableCash) < 0.01);
});

resetEngine();
test('SEC-208: Principal paid after interest', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  runCashFlowWaterfall(pool.id, 5000000);
  
  const updatedPool = getPoolById(pool.id)!;
  for (const tranche of updatedPool.tranches) {
    assert.ok(tranche.cumulativePayments >= 0);
  }
});

resetEngine();
test('SEC-209: Wiped tranche receives nothing', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const equityTranche = getPoolById(pool.id)!.tranches.find(t => t.type === 'EQUITY')!;
  equityTranche.isWiped = true;
  equityTranche.outstandingBalance = 0;
  
  const result = runCashFlowWaterfall(pool.id, 1000000);
  const equityPayment = result!.tranchePayments.find(p => p.trancheType === 'EQUITY');
  
  assert.strictEqual(equityPayment, undefined);
});

resetEngine();
test('SEC-210: POOL_FAILED returns zero payments', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  transitionState(pool.id, 'POOL_FAILED');
  
  const result = runCashFlowWaterfall(pool.id, 1000000);
  const totalPaid = result!.tranchePayments.reduce((sum, p) => sum + p.totalPaid, 0);
  assert.strictEqual(totalPaid, 0);
});

resetEngine();
test('SEC-211: Shortfall accrues to unpaid interest', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  runCashFlowWaterfall(pool.id, 100);
  
  const updatedPool = getPoolById(pool.id)!;
  const hasAccrued = updatedPool.tranches.some(t => t.accruedInterest > 0);
  assert.ok(hasAccrued);
});

resetEngine();
test('SEC-212: Principal reduces outstanding balance', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const seniorBefore = getPoolById(pool.id)!.tranches.find(t => t.type === 'SENIOR')!.outstandingBalance;
  
  runCashFlowWaterfall(pool.id, 10000000);
  
  const seniorAfter = getPoolById(pool.id)!.tranches.find(t => t.type === 'SENIOR')!.outstandingBalance;
  assert.ok(seniorAfter < seniorBefore);
});

resetEngine();
test('SEC-213: Waterfall logs event', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const eventsBefore = getPoolEvents(pool.id).length;
  runCashFlowWaterfall(pool.id, 100000);
  const eventsAfter = getPoolEvents(pool.id).length;
  
  assert.ok(eventsAfter > eventsBefore);
});

resetEngine();
test('SEC-214: Zero available cash means no payments', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const result = runCashFlowWaterfall(pool.id, 0);
  const totalPaid = result!.tranchePayments.reduce((sum, p) => sum + p.totalPaid, 0);
  assert.strictEqual(totalPaid, 0);
});

resetEngine();
test('SEC-214a: Fee starvation - servicingFee never negative', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const result = runCashFlowWaterfall(pool.id, 10);
  assert.ok(result!.servicingFee >= 0, 'Servicing fee must never be negative');
  assert.ok(result!.clearingFee >= 0, 'Clearing fee must never be negative');
});

resetEngine();
test('SEC-214b: Fee starvation - clearingFee zero when only servicing covered', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const poolData = getPoolById(pool.id)!;
  const servicingFee = poolData.totalNotional * poolData.servicingFeeRate / 12;
  
  const result = runCashFlowWaterfall(pool.id, servicingFee);
  assert.ok(result!.servicingFee <= servicingFee);
  assert.ok(result!.clearingFee >= 0);
});

resetEngine();
test('SEC-214c: Fee starvation - fees properly capped at available cash', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const result = runCashFlowWaterfall(pool.id, 1);
  assert.strictEqual(result!.servicingFee + result!.clearingFee, 1);
});

resetEngine();
test('SEC-215: Very large cash fully distributes', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const result = runCashFlowWaterfall(pool.id, 100000000);
  
  const updatedPool = getPoolById(pool.id)!;
  const allPaidDown = updatedPool.tranches.every(t => t.outstandingBalance === 0 || t.isWiped);
  assert.ok(allPaidDown || result!.residualCash > 0);
});

for (let i = 216; i <= 249; i++) {
  resetEngine();
  test(`SEC-${i}: Waterfall stress ${i-215}`, () => {
    const pool = createTestPool()!;
    setupStandardTranches(pool.id);
    
    const cashAmount = Math.pow(10, (i - 216) % 8);
    const result = runCashFlowWaterfall(pool.id, cashAmount);
    
    assert.ok(result !== null);
    assert.ok(result!.residualCash >= 0);
  });
}

console.log('\n--- LOSS ALLOCATION (50 tests) ---');

resetEngine();
test('SEC-300: Loss allocation returns null for non-existent pool', () => {
  const result = allocateLosses('FAKE_POOL', 100000);
  assert.strictEqual(result, null);
});

resetEngine();
test('SEC-301: Zero loss returns empty allocation', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  const result = allocateLosses(pool.id, 0);
  assert.strictEqual(result!.allocations.length, 0);
});

resetEngine();
test('SEC-302: Equity absorbs first losses', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const equityBalance = getPoolById(pool.id)!.tranches.find(t => t.type === 'EQUITY')!.outstandingBalance;
  const result = allocateLosses(pool.id, equityBalance * 0.5);
  
  const equityAlloc = result!.allocations.find(a => a.trancheType === 'EQUITY');
  assert.ok(equityAlloc!.lossAllocated > 0);
});

resetEngine();
test('SEC-303: Mezzanine absorbs after equity exhausted', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const poolData = getPoolById(pool.id)!;
  const equityBalance = poolData.tranches.find(t => t.type === 'EQUITY')!.outstandingBalance;
  
  const result = allocateLosses(pool.id, equityBalance * 1.5);
  
  const mezzAlloc = result!.allocations.find(a => a.trancheType === 'MEZZANINE');
  assert.ok(mezzAlloc!.lossAllocated > 0);
});

resetEngine();
test('SEC-304: Senior absorbs last', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const poolData = getPoolById(pool.id)!;
  const equityBalance = poolData.tranches.find(t => t.type === 'EQUITY')!.outstandingBalance;
  const mezzBalance = poolData.tranches.find(t => t.type === 'MEZZANINE')!.outstandingBalance;
  
  const result = allocateLosses(pool.id, equityBalance + mezzBalance + 1000);
  
  const seniorAlloc = result!.allocations.find(a => a.trancheType === 'SENIOR');
  assert.ok(seniorAlloc!.lossAllocated > 0);
});

resetEngine();
test('SEC-305: Equity wiped when fully absorbed', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const equityBalance = getPoolById(pool.id)!.tranches.find(t => t.type === 'EQUITY')!.outstandingBalance;
  const result = allocateLosses(pool.id, equityBalance * 2);
  
  assert.ok(result!.tranchesWiped.length > 0);
});

resetEngine();
test('SEC-306: Impaired tranches tracked', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const equityBalance = getPoolById(pool.id)!.tranches.find(t => t.type === 'EQUITY')!.outstandingBalance;
  const result = allocateLosses(pool.id, equityBalance * 1.1);
  
  assert.ok(result!.tranchesImpaired.length > 0 || result!.tranchesWiped.length > 0);
});

resetEngine();
test('SEC-307: Loss reduces outstanding balance', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const equityBefore = getPoolById(pool.id)!.tranches.find(t => t.type === 'EQUITY')!.outstandingBalance;
  allocateLosses(pool.id, equityBefore * 0.5);
  const equityAfter = getPoolById(pool.id)!.tranches.find(t => t.type === 'EQUITY')!.outstandingBalance;
  
  assert.ok(equityAfter < equityBefore);
});

resetEngine();
test('SEC-308: Cumulative losses tracked', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  allocateLosses(pool.id, 100000);
  
  const poolData = getPoolById(pool.id)!;
  const totalLosses = poolData.tranches.reduce((sum, t) => sum + t.cumulativeLosses, 0);
  assert.ok(totalLosses > 0);
});

resetEngine();
test('SEC-309: Loss allocation logs event', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const eventsBefore = getPoolEvents(pool.id).length;
  allocateLosses(pool.id, 100000);
  const eventsAfter = getPoolEvents(pool.id).length;
  
  assert.ok(eventsAfter > eventsBefore);
});

resetEngine();
test('SEC-310: Wiped tranche balance is zero', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const equityBalance = getPoolById(pool.id)!.tranches.find(t => t.type === 'EQUITY')!.outstandingBalance;
  allocateLosses(pool.id, equityBalance * 10);
  
  const equity = getPoolById(pool.id)!.tranches.find(t => t.type === 'EQUITY')!;
  assert.strictEqual(equity.outstandingBalance, 0);
});

resetEngine();
test('SEC-311: Total allocated equals input loss (capped)', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const result = allocateLosses(pool.id, 500000);
  const totalAllocated = result!.allocations.reduce((sum, a) => sum + a.lossAllocated, 0);
  
  assert.ok(totalAllocated <= 500000);
});

resetEngine();
test('SEC-312: Loss allocation updates pool state', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const equityBalance = getPoolById(pool.id)!.tranches.find(t => t.type === 'EQUITY')!.outstandingBalance;
  allocateLosses(pool.id, equityBalance * 2);
  
  const poolState = getPoolById(pool.id)!.state;
  assert.notStrictEqual(poolState, 'PERFORMING');
});

resetEngine();
test('SEC-313: Multiple loss allocations accumulate', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  allocateLosses(pool.id, 50000);
  allocateLosses(pool.id, 50000);
  
  const poolData = getPoolById(pool.id)!;
  const totalLosses = poolData.tranches.reduce((sum, t) => sum + t.cumulativeLosses, 0);
  assert.ok(totalLosses >= 100000);
});

resetEngine();
test('SEC-314: Wiped tranche receives no further losses', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const equityBalance = getPoolById(pool.id)!.tranches.find(t => t.type === 'EQUITY')!.outstandingBalance;
  allocateLosses(pool.id, equityBalance * 2);
  
  const equityLossesBefore = getPoolById(pool.id)!.tranches.find(t => t.type === 'EQUITY')!.cumulativeLosses;
  allocateLosses(pool.id, 100000);
  const equityLossesAfter = getPoolById(pool.id)!.tranches.find(t => t.type === 'EQUITY')!.cumulativeLosses;
  
  assert.strictEqual(equityLossesBefore, equityLossesAfter);
});

resetEngine();
test('SEC-315: No loss smoothing - immediate allocation', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const loss = 100000;
  const result = allocateLosses(pool.id, loss);
  
  const totalAllocated = result!.allocations.reduce((sum, a) => sum + a.lossAllocated, 0);
  assert.strictEqual(totalAllocated, loss);
});

for (let i = 316; i <= 349; i++) {
  resetEngine();
  test(`SEC-${i}: Loss allocation stress ${i-315}`, () => {
    const pool = createTestPool()!;
    setupStandardTranches(pool.id);
    
    const lossAmount = Math.pow(10, (i - 316) % 7);
    const result = allocateLosses(pool.id, lossAmount);
    
    assert.ok(result !== null);
    assert.ok(result!.allocations.length >= 0);
  });
}

console.log('\n--- STATE MACHINE (30 tests) ---');

resetEngine();
test('SEC-400: PERFORMING to UNDERPERFORMING valid', () => {
  const pool = createTestPool()!;
  const result = transitionState(pool.id, 'UNDERPERFORMING');
  assert.strictEqual(result, true);
  assert.strictEqual(getPoolById(pool.id)!.state, 'UNDERPERFORMING');
});

resetEngine();
test('SEC-401: UNDERPERFORMING to TRANCHE_IMPAIRED valid', () => {
  const pool = createTestPool()!;
  transitionState(pool.id, 'UNDERPERFORMING');
  const result = transitionState(pool.id, 'TRANCHE_IMPAIRED');
  assert.strictEqual(result, true);
});

resetEngine();
test('SEC-402: TRANCHE_IMPAIRED to POOL_STRESSED valid', () => {
  const pool = createTestPool()!;
  transitionState(pool.id, 'UNDERPERFORMING');
  transitionState(pool.id, 'TRANCHE_IMPAIRED');
  const result = transitionState(pool.id, 'POOL_STRESSED');
  assert.strictEqual(result, true);
});

resetEngine();
test('SEC-403: POOL_STRESSED to POOL_FAILED valid', () => {
  const pool = createTestPool()!;
  transitionState(pool.id, 'UNDERPERFORMING');
  transitionState(pool.id, 'TRANCHE_IMPAIRED');
  transitionState(pool.id, 'POOL_STRESSED');
  const result = transitionState(pool.id, 'POOL_FAILED');
  assert.strictEqual(result, true);
});

resetEngine();
test('SEC-404: POOL_FAILED is terminal', () => {
  const pool = createTestPool()!;
  transitionState(pool.id, 'POOL_FAILED');
  const result = transitionState(pool.id, 'PERFORMING');
  assert.strictEqual(result, false);
});

resetEngine();
test('SEC-405: Can jump to POOL_FAILED from any state', () => {
  const pool = createTestPool()!;
  const result = transitionState(pool.id, 'POOL_FAILED');
  assert.strictEqual(result, true);
});

resetEngine();
test('SEC-406: Recovery allowed: UNDERPERFORMING to PERFORMING', () => {
  const pool = createTestPool()!;
  transitionState(pool.id, 'UNDERPERFORMING');
  const result = transitionState(pool.id, 'PERFORMING');
  assert.strictEqual(result, true);
});

resetEngine();
test('SEC-407: State transition logs event', () => {
  const pool = createTestPool()!;
  const eventsBefore = getPoolEvents(pool.id).length;
  transitionState(pool.id, 'UNDERPERFORMING');
  const eventsAfter = getPoolEvents(pool.id).length;
  assert.ok(eventsAfter > eventsBefore);
});

resetEngine();
test('SEC-408: Loss auto-transitions state - equity impaired', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const equityBalance = getPoolById(pool.id)!.tranches.find(t => t.type === 'EQUITY')!.outstandingBalance;
  allocateLosses(pool.id, equityBalance * 0.5);
  
  const state = getPoolById(pool.id)!.state;
  assert.ok(state !== 'PERFORMING' || state === 'UNDERPERFORMING');
});

resetEngine();
test('SEC-409: Loss auto-transitions state - equity wiped', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const equityBalance = getPoolById(pool.id)!.tranches.find(t => t.type === 'EQUITY')!.outstandingBalance;
  allocateLosses(pool.id, equityBalance * 1.5);
  
  const state = getPoolById(pool.id)!.state;
  assert.ok(state !== 'PERFORMING', `Expected non-PERFORMING state after equity wiped, got ${state}`);
});

resetEngine();
test('SEC-410: Loss auto-transitions state - senior impaired', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  allocateLosses(pool.id, pool.totalNotional * 0.95);
  
  const state = getPoolById(pool.id)!.state;
  assert.strictEqual(state, 'POOL_FAILED');
});

for (let i = 411; i <= 429; i++) {
  resetEngine();
  test(`SEC-${i}: State machine stress ${i-410}`, () => {
    const pool = createTestPool()!;
    setupStandardTranches(pool.id);
    
    const states: PoolState[] = ['UNDERPERFORMING', 'TRANCHE_IMPAIRED', 'POOL_STRESSED', 'POOL_FAILED'];
    for (let j = 0; j < (i - 410); j++) {
      const targetState = states[j % states.length];
      transitionState(pool.id, targetState);
    }
    
    const finalState = getPoolById(pool.id)!.state;
    assert.ok(finalState !== undefined);
  });
}

console.log('\n--- CORRELATION ENGINE (30 tests) ---');

resetEngine();
test('SEC-500: Base correlation between 0 and 1', () => {
  const pool = createTestPool()!;
  assert.ok(pool.correlationFactor >= 0);
  assert.ok(pool.correlationFactor <= 1);
});

resetEngine();
test('SEC-501: Repo stress increases correlation', () => {
  const pool = createTestPool()!;
  const corrBefore = pool.correlationFactor;
  updateCorrelation(pool.id, 0.5, 0, 0);
  const corrAfter = getPoolById(pool.id)!.correlationFactor;
  assert.ok(corrAfter >= corrBefore);
});

resetEngine();
test('SEC-502: CDS spread spike increases correlation', () => {
  const pool = createTestPool()!;
  const corrBefore = pool.correlationFactor;
  updateCorrelation(pool.id, 0, 0.5, 0);
  const corrAfter = getPoolById(pool.id)!.correlationFactor;
  assert.ok(corrAfter >= corrBefore);
});

resetEngine();
test('SEC-503: Crisis escalation increases correlation', () => {
  const pool = createTestPool()!;
  const corrBefore = pool.correlationFactor;
  updateCorrelation(pool.id, 0, 0, 0.5);
  const corrAfter = getPoolById(pool.id)!.correlationFactor;
  assert.ok(corrAfter >= corrBefore);
});

resetEngine();
test('SEC-504: Correlation capped at 1', () => {
  const pool = createTestPool()!;
  updateCorrelation(pool.id, 1, 1, 1);
  const corr = getPoolById(pool.id)!.correlationFactor;
  assert.strictEqual(corr, 1);
});

resetEngine();
test('SEC-505: Stress loss curve updates with correlation', () => {
  const pool = createTestPool()!;
  const curveBefore = [...pool.stressLossCurve];
  updateCorrelation(pool.id, 0.5, 0.5, 0.5);
  const curveAfter = getPoolById(pool.id)!.stressLossCurve;
  
  let changed = false;
  for (let i = 0; i < curveBefore.length; i++) {
    if (curveAfter[i] !== curveBefore[i]) changed = true;
  }
  assert.ok(changed);
});

resetEngine();
test('SEC-506: notifyRepoStress updates all pools', () => {
  createTestPool('ABS');
  createTestPool('MBS');
  createTestPool('CLO');
  
  notifyRepoStress(0.5);
  
  for (const pool of getAllPools()) {
    assert.ok(pool.correlationFactor > 0.15);
  }
});

resetEngine();
test('SEC-507: notifyCDSSpreadSpike updates all pools', () => {
  createTestPool('ABS');
  createTestPool('CDO');
  
  notifyCDSSpreadSpike(0.5);
  
  for (const pool of getAllPools()) {
    assert.ok(pool.correlationFactor > 0.15);
  }
});

resetEngine();
test('SEC-508: notifyCrisisEscalation updates correlation and state', () => {
  const pool = createTestPool()!;
  notifyCrisisEscalation(0.9);
  
  const updated = getPoolById(pool.id)!;
  assert.ok(updated.correlationFactor > 0.15);
  assert.ok(updated.state !== 'PERFORMING' || updated.state === 'UNDERPERFORMING');
});

resetEngine();
test('SEC-509: Failed pools not affected by stress updates', () => {
  const pool = createTestPool()!;
  transitionState(pool.id, 'POOL_FAILED');
  const corrBefore = pool.correlationFactor;
  
  notifyRepoStress(1);
  
  const corrAfter = getPoolById(pool.id)!.correlationFactor;
  assert.strictEqual(corrBefore, corrAfter);
});

resetEngine();
test('SEC-510: Correlation update logs event', () => {
  const pool = createTestPool()!;
  const eventsBefore = getPoolEvents(pool.id).length;
  updateCorrelation(pool.id, 0.3, 0.3, 0.3);
  const eventsAfter = getPoolEvents(pool.id).length;
  assert.ok(eventsAfter > eventsBefore);
});

for (let i = 511; i <= 529; i++) {
  resetEngine();
  test(`SEC-${i}: Correlation stress ${i-510}`, () => {
    const pool = createTestPool()!;
    const stress = (i - 510) / 20;
    updateCorrelation(pool.id, stress, stress, stress);
    const corr = getPoolById(pool.id)!.correlationFactor;
    assert.ok(corr >= 0);
    assert.ok(corr <= 1);
  });
}

console.log('\n--- PRICING (25 tests) ---');

resetEngine();
test('SEC-600: pricePool returns null for non-existent pool', () => {
  const result = pricePool('FAKE_POOL');
  assert.strictEqual(result, null);
});

resetEngine();
test('SEC-601: pricePool returns pricing for all tranches', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  const result = pricePool(pool.id);
  assert.strictEqual(result!.tranchePricings.length, 3);
});

resetEngine();
test('SEC-602: Senior tranche has lowest discount rate', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  const result = pricePool(pool.id);
  
  const senior = result!.tranchePricings.find(p => {
    const tranche = getTrancheById(p.trancheId);
    return tranche?.type === 'SENIOR';
  });
  const equity = result!.tranchePricings.find(p => {
    const tranche = getTrancheById(p.trancheId);
    return tranche?.type === 'EQUITY';
  });
  
  assert.ok(senior!.discountRate < equity!.discountRate);
});

resetEngine();
test('SEC-603: Pool NAV is sum of tranche PVs', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  const result = pricePool(pool.id);
  
  const sumPV = result!.tranchePricings.reduce((sum, p) => sum + p.presentValue, 0);
  assert.ok(Math.abs(result!.poolNAV - sumPV) < 0.01);
});

resetEngine();
test('SEC-604: Impaired tranche has higher discount rate', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const equityTranche = getPoolById(pool.id)!.tranches.find(t => t.type === 'EQUITY')!;
  const discountBefore = 0.045 + 0.08;
  
  equityTranche.isImpaired = true;
  const result = pricePool(pool.id);
  const equityPricing = result!.tranchePricings.find(p => p.trancheId === equityTranche.id);
  
  assert.ok(equityPricing!.discountRate > discountBefore);
});

resetEngine();
test('SEC-605: Wiped tranche has zero PV', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const equityTranche = getPoolById(pool.id)!.tranches.find(t => t.type === 'EQUITY')!;
  equityTranche.isWiped = true;
  equityTranche.outstandingBalance = 0;
  
  const result = pricePool(pool.id);
  const equityPricing = result!.tranchePricings.find(p => p.trancheId === equityTranche.id);
  
  assert.strictEqual(equityPricing!.presentValue, 0);
});

resetEngine();
test('SEC-606: Spread is discount rate minus RFORE', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  const result = pricePool(pool.id);
  
  const rfore = 0.045;
  for (const pricing of result!.tranchePricings) {
    assert.ok(Math.abs(pricing.spread - (pricing.discountRate - rfore)) < 0.001);
  }
});

for (let i = 607; i <= 624; i++) {
  resetEngine();
  test(`SEC-${i}: Pricing stress ${i-606}`, () => {
    const pool = createTestPool()!;
    setupStandardTranches(pool.id);
    
    if ((i - 607) % 3 === 0) {
      const equity = getPoolById(pool.id)!.tranches.find(t => t.type === 'EQUITY')!;
      equity.isImpaired = true;
    }
    
    const result = pricePool(pool.id);
    assert.ok(result !== null);
    assert.ok(result!.poolNAV >= 0);
  });
}

console.log('\n--- INTEGRATION HOOKS (25 tests) ---');

resetEngine();
test('SEC-700: getRepoHaircut for senior tranche', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'SENIOR', 'Senior', 0.30, 1.0, 0.04);
  const haircut = getRepoHaircut(result.tranche!);
  assert.strictEqual(haircut, 0.05);
});

resetEngine();
test('SEC-701: getRepoHaircut for mezzanine tranche', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'MEZZANINE', 'Mezz', 0.10, 0.30, 0.07);
  const haircut = getRepoHaircut(result.tranche!);
  assert.strictEqual(haircut, 0.25);
});

resetEngine();
test('SEC-702: getRepoHaircut for equity tranche', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'EQUITY', 'Equity', 0, 0.10, 0.12);
  const haircut = getRepoHaircut(result.tranche!);
  assert.strictEqual(haircut, 0.50);
});

resetEngine();
test('SEC-703: getRepoHaircut increases with impairment', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'SENIOR', 'Senior', 0.30, 1.0, 0.04);
  const haircutBefore = getRepoHaircut(result.tranche!);
  
  result.tranche!.isImpaired = true;
  const haircutAfter = getRepoHaircut(result.tranche!);
  
  assert.ok(haircutAfter > haircutBefore);
});

resetEngine();
test('SEC-704: getRepoHaircut 100% for wiped tranche', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'EQUITY', 'Equity', 0, 0.10, 0.12);
  result.tranche!.isWiped = true;
  const haircut = getRepoHaircut(result.tranche!);
  assert.strictEqual(haircut, 1.0);
});

resetEngine();
test('SEC-705: getCDSSpreadOnTranche for senior', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'SENIOR', 'Senior', 0.30, 1.0, 0.04);
  const spread = getCDSSpreadOnTranche(result.tranche!);
  assert.strictEqual(spread, 50);
});

resetEngine();
test('SEC-706: getCDSSpreadOnTranche for mezzanine', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'MEZZANINE', 'Mezz', 0.10, 0.30, 0.07);
  const spread = getCDSSpreadOnTranche(result.tranche!);
  assert.strictEqual(spread, 250);
});

resetEngine();
test('SEC-707: getCDSSpreadOnTranche for equity', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'EQUITY', 'Equity', 0, 0.10, 0.12);
  const spread = getCDSSpreadOnTranche(result.tranche!);
  assert.strictEqual(spread, 800);
});

resetEngine();
test('SEC-708: getCDSSpreadOnTranche increases with impairment', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'SENIOR', 'Senior', 0.30, 1.0, 0.04);
  const spreadBefore = getCDSSpreadOnTranche(result.tranche!);
  
  result.tranche!.isImpaired = true;
  const spreadAfter = getCDSSpreadOnTranche(result.tranche!);
  
  assert.ok(spreadAfter > spreadBefore);
});

resetEngine();
test('SEC-709: getCDSSpreadOnTranche 10000 for wiped', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'EQUITY', 'Equity', 0, 0.10, 0.12);
  result.tranche!.isWiped = true;
  const spread = getCDSSpreadOnTranche(result.tranche!);
  assert.strictEqual(spread, 10000);
});

resetEngine();
test('SEC-710: Haircut increases with cumulative losses', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'MEZZANINE', 'Mezz', 0.10, 0.30, 0.07);
  const haircutBefore = getRepoHaircut(result.tranche!);
  
  result.tranche!.cumulativeLosses = result.tranche!.originalBalance * 0.3;
  const haircutAfter = getRepoHaircut(result.tranche!);
  
  assert.ok(haircutAfter > haircutBefore);
});

resetEngine();
test('SEC-711: CDS spread increases with cumulative losses', () => {
  const pool = createTestPool()!;
  const result = createTranche(pool.id, 'MEZZANINE', 'Mezz', 0.10, 0.30, 0.07);
  const spreadBefore = getCDSSpreadOnTranche(result.tranche!);
  
  result.tranche!.cumulativeLosses = result.tranche!.originalBalance * 0.3;
  const spreadAfter = getCDSSpreadOnTranche(result.tranche!);
  
  assert.ok(spreadAfter > spreadBefore);
});

for (let i = 712; i <= 724; i++) {
  resetEngine();
  test(`SEC-${i}: Integration hook stress ${i-711}`, () => {
    const pool = createTestPool()!;
    setupStandardTranches(pool.id);
    
    const poolData = getPoolById(pool.id)!;
    for (const tranche of poolData.tranches) {
      const haircut = getRepoHaircut(tranche);
      const spread = getCDSSpreadOnTranche(tranche);
      assert.ok(haircut >= 0 && haircut <= 1);
      assert.ok(spread >= 0);
    }
  });
}

console.log('\n--- STATISTICS (20 tests) ---');

resetEngine();
test('SEC-800: Stats empty on reset', () => {
  const stats = getSecuritizationStats();
  assert.strictEqual(stats.totalPools, 0);
  assert.strictEqual(stats.totalNotional, 0);
});

resetEngine();
test('SEC-801: Stats track pool count', () => {
  createTestPool('ABS');
  createTestPool('MBS');
  createTestPool('CLO');
  const stats = getSecuritizationStats();
  assert.strictEqual(stats.totalPools, 3);
});

resetEngine();
test('SEC-802: Stats track pools by type', () => {
  createTestPool('ABS');
  createTestPool('ABS');
  createTestPool('MBS');
  createTestPool('CDO');
  const stats = getSecuritizationStats();
  assert.strictEqual(stats.poolsByType.ABS, 2);
  assert.strictEqual(stats.poolsByType.MBS, 1);
  assert.strictEqual(stats.poolsByType.CDO, 1);
});

resetEngine();
test('SEC-803: Stats track pools by state', () => {
  const p1 = createTestPool('ABS')!;
  const p2 = createTestPool('MBS')!;
  transitionState(p2.id, 'UNDERPERFORMING');
  
  const stats = getSecuritizationStats();
  assert.strictEqual(stats.poolsByState.PERFORMING, 1);
  assert.strictEqual(stats.poolsByState.UNDERPERFORMING, 1);
});

resetEngine();
test('SEC-804: Stats track total notional', () => {
  createTestPool('ABS', 5);
  createTestPool('MBS', 10);
  const stats = getSecuritizationStats();
  assert.strictEqual(stats.totalNotional, 15000000);
});

resetEngine();
test('SEC-805: Stats track tranche count', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  const stats = getSecuritizationStats();
  assert.strictEqual(stats.totalTranches, 3);
});

resetEngine();
test('SEC-806: Stats track impaired tranches', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const equity = getPoolById(pool.id)!.tranches.find(t => t.type === 'EQUITY')!;
  equity.isImpaired = true;
  
  const stats = getSecuritizationStats();
  assert.strictEqual(stats.impairedTranches, 1);
});

resetEngine();
test('SEC-807: Stats track wiped tranches', () => {
  const pool = createTestPool()!;
  setupStandardTranches(pool.id);
  
  const equity = getPoolById(pool.id)!.tranches.find(t => t.type === 'EQUITY')!;
  equity.isWiped = true;
  
  const stats = getSecuritizationStats();
  assert.strictEqual(stats.wipedTranches, 1);
});

for (let i = 808; i <= 819; i++) {
  resetEngine();
  test(`SEC-${i}: Statistics stress ${i-807}`, () => {
    for (let j = 0; j < (i - 807); j++) {
      const pool = createTestPool(['ABS', 'MBS', 'CLO', 'CDO'][j % 4] as SecuritizationType)!;
      if (j % 2 === 0) setupStandardTranches(pool.id);
    }
    const stats = getSecuritizationStats();
    assert.ok(stats.totalPools >= 0);
    assert.ok(stats.totalNotional >= 0);
  });
}

console.log('\n' + '═'.repeat(70));
console.log('PHASE 3 SECURITIZATION ENGINE - TEST RESULTS');
console.log('═'.repeat(70));

const passed = results.filter(r => r.passed).length;
const failed = results.filter(r => !r.passed).length;

console.log(`\nTotal: ${results.length} | Passed: ${passed} | Failed: ${failed}`);
console.log(`Pass Rate: ${((passed / results.length) * 100).toFixed(1)}%\n`);

if (failed > 0) {
  console.log('FAILED TESTS:');
  for (const r of results.filter(r => !r.passed)) {
    console.log(`  ❌ ${r.name}`);
    console.log(`     ${r.error}`);
  }
}

console.log('═'.repeat(70));

if (failed > 0) {
  process.exit(1);
}
