/**
 * PANEL PROFITS — FRACTIONAL SHARES LAYER ACCEPTANCE TESTS
 * 
 * This layer is precision infrastructure, not an asset class.
 * Tests verify: precision enforcement, math accuracy, proportional yields,
 * structural isolation, and governance non-influence.
 * 
 * Expected: ~45-55 tests
 */

import {
  resetFractionalSharesRegistry,
  bankersRound,
  validatePrecision,
  setAssetTotalSupply,
  getAssetTotalSupply,
  getTotalFractionalOwnership,
  validateOwnershipInvariant,
  buyFractionalPosition,
  sellFractionalPosition,
  distributeYieldToFractionalHolders,
  applyStockSplit,
  liquidatePositionsForFailedAsset,
  getPosition,
  getPositionsByOwner,
  getPositionsByAsset,
  calculatePositionValue,
  calculateUnrealizedGain,
  validateStructuralIsolation,
  hasGovernanceRights,
  getVotingPower,
  canParticipateInMandate,
  canInfluenceSyndicate,
  canAffectCharter,
  verifyNoRoundingLeakage
} from '../services/fractionalSharesService';
import { clearLog, getLog } from '../services/observation/stenographer';

let passed = 0;
let failed = 0;
const failedTests: string[] = [];

function assert(condition: boolean, message: string): void {
  if (condition) {
    passed++;
    console.log(`  ✓ ${message}`);
  } else {
    failed++;
    failedTests.push(message);
    console.log(`  ✗ ${message}`);
  }
}

function group(name: string): void {
  console.log(`\n${name}`);
  console.log('─'.repeat(60));
}

function resetAll(): void {
  resetFractionalSharesRegistry();
  clearLog();
}

function testPrecisionEnforcement(): void {
  group('GROUP 1 — PRECISION ENFORCEMENT');
  resetAll();
  
  assert(validatePrecision(0.123456).valid === true, '6 decimal places valid');
  assert(validatePrecision(0.1234567).valid === false, '7 decimal places invalid');
  assert(validatePrecision(0.000001).valid === true, 'Minimum tradable unit valid');
  assert(validatePrecision(0.0000001).valid === false, 'Below minimum tradable unit invalid');
  assert(validatePrecision(-0.5).valid === false, 'Negative quantity invalid');
  assert(validatePrecision(0).valid === true, 'Zero quantity valid');
  assert(validatePrecision(1.5).valid === true, 'Simple decimal valid');
  assert(validatePrecision(100).valid === true, 'Whole number valid');
}

function testBankersRounding(): void {
  group('GROUP 2 — BANKERS ROUNDING');
  resetAll();
  
  assert(bankersRound(0.5, 0) === 0, 'Bankers round 0.5 → 0 (even)');
  assert(bankersRound(1.5, 0) === 2, 'Bankers round 1.5 → 2 (even)');
  assert(bankersRound(2.5, 0) === 2, 'Bankers round 2.5 → 2 (even)');
  assert(bankersRound(3.5, 0) === 4, 'Bankers round 3.5 → 4 (even)');
  assert(bankersRound(0.1234567, 6) === 0.123457, 'Round to 6 decimals');
  assert(bankersRound(10.255, 2) === 10.26, 'Round to 2 decimals for currency');
  assert(bankersRound(0.999999, 5) === 1, 'Round up when needed');
}

function testBuyMechanics(): void {
  group('GROUP 3 — BUY MECHANICS');
  resetAll();
  
  const result = buyFractionalPosition('PLAYER-001', 'EQUITY-001', 'EQUITY', 0.25, 100);
  assert(result.success === true, 'Buy fractional position succeeds');
  assert(result.position !== undefined, 'Position created');
  assert(result.position?.quantity === 0.25, 'Correct quantity');
  assert(result.position?.costBasis === 25, 'Correct cost basis');
  
  const result2 = buyFractionalPosition('PLAYER-001', 'EQUITY-001', 'EQUITY', 0.25, 100);
  assert(result2.success === true, 'Add to existing position succeeds');
  assert(result2.position?.quantity === 0.5, 'Quantity aggregated');
  assert(result2.position?.costBasis === 50, 'Cost basis aggregated');
  
  const result3 = buyFractionalPosition('PLAYER-001', 'EQUITY-001', 'EQUITY', 0.0000001, 100);
  assert(result3.success === false, 'Reject below minimum unit');
  
  const result4 = buyFractionalPosition('PLAYER-001', 'EQUITY-002', 'REIT', 0.125, 200);
  assert(result4.success === true, 'Buy REIT fractional position');
  assert(result4.position?.underlyingAssetType === 'REIT', 'Correct asset type');
}

function testSellMechanics(): void {
  group('GROUP 4 — SELL MECHANICS');
  resetAll();
  
  buyFractionalPosition('PLAYER-001', 'EQUITY-001', 'EQUITY', 1.0, 100);
  
  const result = sellFractionalPosition('PLAYER-001', 'EQUITY-001', 0.5, 120);
  assert(result.success === true, 'Sell partial position succeeds');
  assert(result.proceeds === 60, 'Correct proceeds (0.5 × $120)');
  assert(result.position?.quantity === 0.5, 'Remaining quantity correct');
  
  const result2 = sellFractionalPosition('PLAYER-001', 'EQUITY-001', 0.5, 130);
  assert(result2.success === true, 'Sell remaining position succeeds');
  assert(result2.proceeds === 65, 'Correct final proceeds');
  assert(result2.position === undefined, 'Position closed');
  
  const result3 = sellFractionalPosition('PLAYER-001', 'EQUITY-001', 0.1, 100);
  assert(result3.success === false, 'Cannot sell non-existent position');
  
  resetAll();
  buyFractionalPosition('PLAYER-002', 'EQUITY-002', 'EQUITY', 0.25, 100);
  const result4 = sellFractionalPosition('PLAYER-002', 'EQUITY-002', 0.5, 100);
  assert(result4.success === false, 'Cannot sell more than owned');
}

function testYieldDistribution(): void {
  group('GROUP 5 — YIELD DISTRIBUTION');
  resetAll();
  
  buyFractionalPosition('PLAYER-001', 'REIT-001', 'REIT', 0.25, 100);
  buyFractionalPosition('PLAYER-002', 'REIT-001', 'REIT', 0.5, 100);
  buyFractionalPosition('PLAYER-003', 'REIT-001', 'REIT', 0.25, 100);
  
  const yieldResult = distributeYieldToFractionalHolders('REIT-001', 10);
  assert(yieldResult.distributions.length === 3, 'All holders receive yield');
  assert(yieldResult.distributions[0].amount === 2.5, 'Player 1: 0.25 × $10 = $2.50');
  assert(yieldResult.distributions[1].amount === 5, 'Player 2: 0.5 × $10 = $5.00');
  assert(yieldResult.distributions[2].amount === 2.5, 'Player 3: 0.25 × $10 = $2.50');
  assert(yieldResult.totalDistributed === 10, 'Total distributed = sum of yields');
  
  const emptyResult = distributeYieldToFractionalHolders('REIT-999', 10);
  assert(emptyResult.distributions.length === 0, 'No distributions for unknown asset');
}

function testCorporateActions(): void {
  group('GROUP 6 — CORPORATE ACTIONS');
  resetAll();
  
  buyFractionalPosition('PLAYER-001', 'EQUITY-001', 'EQUITY', 0.5, 100);
  buyFractionalPosition('PLAYER-002', 'EQUITY-001', 'EQUITY', 0.25, 100);
  setAssetTotalSupply('EQUITY-001', 1000);
  
  const splitResult = applyStockSplit('EQUITY-001', 2);
  assert(splitResult.success === true, 'Stock split applied');
  assert(splitResult.positionsUpdated === 2, 'Both positions updated');
  
  const positions = getPositionsByAsset('EQUITY-001');
  assert(positions[0].quantity === 1.0, 'Player 1: 0.5 → 1.0 after 2:1 split');
  assert(positions[1].quantity === 0.5, 'Player 2: 0.25 → 0.5 after 2:1 split');
  assert(getAssetTotalSupply('EQUITY-001') === 2000, 'Total supply doubled');
}

function testFailureLiquidation(): void {
  group('GROUP 7 — FAILURE LIQUIDATION');
  resetAll();
  
  buyFractionalPosition('PLAYER-001', 'REIT-001', 'REIT', 0.5, 100);
  buyFractionalPosition('PLAYER-002', 'REIT-001', 'REIT', 0.3, 100);
  
  const liquidationResult = liquidatePositionsForFailedAsset('REIT-001');
  assert(liquidationResult.success === true, 'Liquidation succeeds');
  assert(liquidationResult.positionsLiquidated === 2, 'Both positions liquidated');
  assert(liquidationResult.totalLoss === 80, 'Total loss = $50 + $30 cost basis');
  
  const remainingPositions = getPositionsByAsset('REIT-001');
  assert(remainingPositions.length === 0, 'No positions remain after liquidation');
}

function testOwnershipInvariant(): void {
  group('GROUP 8 — OWNERSHIP INVARIANT');
  resetAll();
  
  setAssetTotalSupply('EQUITY-001', 100);
  
  buyFractionalPosition('PLAYER-001', 'EQUITY-001', 'EQUITY', 50, 10);
  assert(validateOwnershipInvariant('EQUITY-001').valid === true, 'Under supply is valid');
  
  buyFractionalPosition('PLAYER-002', 'EQUITY-001', 'EQUITY', 30, 10);
  assert(validateOwnershipInvariant('EQUITY-001').valid === true, '80% ownership valid');
  
  const result = buyFractionalPosition('PLAYER-003', 'EQUITY-001', 'EQUITY', 30, 10);
  assert(result.success === false, 'Cannot exceed total supply');
  assert(result.error?.includes('exceed total supply'), 'Correct error message');
  
  assert(getTotalFractionalOwnership('EQUITY-001') === 80, 'Total ownership = 80');
}

function testRoundingLeakage(): void {
  group('GROUP 9 — ROUNDING SAFETY');
  resetAll();
  
  const trades = [
    { quantity: 0.333333, price: 99.99 },
    { quantity: 0.666666, price: 99.99 },
    { quantity: 0.000001, price: 99.99 }
  ];
  
  const leakageCheck = verifyNoRoundingLeakage(trades);
  assert(leakageCheck.balanced === true, 'No phantom value from rounding');
  assert(leakageCheck.residual < 0.01, 'Residual below 1 cent');
  
  buyFractionalPosition('PLAYER-001', 'EQUITY-001', 'EQUITY', 0.333333, 99.99);
  const pos = getPositionsByOwner('PLAYER-001')[0];
  assert(pos.costBasis === 33.33, 'Cost basis rounded to cents');
}

function testGovernanceNonInfluence(): void {
  group('GROUP 10 — GOVERNANCE NON-INFLUENCE');
  resetAll();
  
  const result = buyFractionalPosition('PLAYER-001', 'EQUITY-001', 'EQUITY', 0.999999, 100);
  const positionId = result.position!.id;
  
  assert(hasGovernanceRights(positionId) === false, 'Fractional has no governance rights');
  assert(getVotingPower(positionId) === 0, 'Fractional has no voting power');
  assert(canParticipateInMandate(positionId) === false, 'Fractional cannot participate in mandate');
  assert(canInfluenceSyndicate(positionId) === false, 'Fractional cannot influence syndicate');
  assert(canAffectCharter(positionId) === false, 'Fractional cannot affect charter');
}

function testStructuralIsolation(): void {
  group('GROUP 11 — STRUCTURAL ISOLATION');
  resetAll();
  
  const isolation = validateStructuralIsolation();
  assert(isolation.canAffectPricing === false, 'Cannot affect pricing');
  assert(isolation.canAffectGovernance === false, 'Cannot affect governance');
  assert(isolation.canBeLeveraged === false, 'Cannot be leveraged');
  assert(isolation.canBeMargined === false, 'Cannot be margined');
  assert(isolation.canBeCollateralized === false, 'Cannot be collateralized');
  assert(isolation.canBeShorted === false, 'Cannot be shorted independently');
}

function testAssetTypes(): void {
  group('GROUP 12 — ASSET TYPE SUPPORT');
  resetAll();
  
  const equity = buyFractionalPosition('PLAYER-001', 'EQ-001', 'EQUITY', 0.5, 100);
  assert(equity.success === true, 'EQUITY fractional allowed');
  
  const reit = buyFractionalPosition('PLAYER-001', 'REIT-001', 'REIT', 0.5, 100);
  assert(reit.success === true, 'REIT fractional allowed');
  
  const etf = buyFractionalPosition('PLAYER-001', 'ETF-001', 'ETF', 0.5, 100);
  assert(etf.success === true, 'ETF fractional allowed');
  
  const indexFund = buyFractionalPosition('PLAYER-001', 'IF-001', 'INDEX_FUND', 0.5, 100);
  assert(indexFund.success === true, 'INDEX_FUND fractional allowed');
  
  const mutualFund = buyFractionalPosition('PLAYER-001', 'MF-001', 'MUTUAL_FUND', 0.5, 100);
  assert(mutualFund.success === true, 'MUTUAL_FUND fractional allowed');
}

function testValueCalculation(): void {
  group('GROUP 13 — VALUE CALCULATION');
  resetAll();
  
  const result = buyFractionalPosition('PLAYER-001', 'EQUITY-001', 'EQUITY', 0.5, 100);
  const position = result.position!;
  
  const value = calculatePositionValue(position, 120);
  assert(value === 60, 'Position value = 0.5 × $120 = $60');
  
  const gain = calculateUnrealizedGain(position, 120);
  assert(gain === 10, 'Unrealized gain = $60 - $50 = $10');
  
  const loss = calculateUnrealizedGain(position, 80);
  assert(loss === -10, 'Unrealized loss = $40 - $50 = -$10');
}

function testObservationLogging(): void {
  group('GROUP 14 — OBSERVATION LAYER (MINIMAL)');
  resetAll();
  
  buyFractionalPosition('PLAYER-001', 'EQUITY-001', 'EQUITY', 0.5, 100);
  let log = getLog({ system: 'FRACTIONAL' });
  assert(log.entries.some(e => e.event === 'FRACTIONAL_POSITION_CREATED'), 'CREATED logged');
  
  buyFractionalPosition('PLAYER-001', 'EQUITY-001', 'EQUITY', 0.25, 100);
  log = getLog({ system: 'FRACTIONAL' });
  assert(log.entries.some(e => e.event === 'FRACTIONAL_POSITION_UPDATED'), 'UPDATED logged');
  
  sellFractionalPosition('PLAYER-001', 'EQUITY-001', 0.75, 100);
  log = getLog({ system: 'FRACTIONAL' });
  assert(log.entries.some(e => e.event === 'FRACTIONAL_POSITION_CLOSED'), 'CLOSED logged');
  
  assert(log.entries.length <= 5, 'Minimal logging (≤5 entries for 3 operations)');
}

function testInvariants(): void {
  group('INVARIANT TESTS');
  resetAll();
  
  setAssetTotalSupply('EQUITY-001', 1000);
  
  for (let i = 0; i < 10; i++) {
    buyFractionalPosition(`PLAYER-${i}`, 'EQUITY-001', 'EQUITY', 10, 100);
  }
  
  const total = getTotalFractionalOwnership('EQUITY-001');
  assert(total === 100, 'Σ fractional = 100 (10 × 10)');
  assert(total <= getAssetTotalSupply('EQUITY-001'), 'Σ fractional ≤ total supply');
  
  const positions = getPositionsByAsset('EQUITY-001');
  let sumQuantity = 0;
  for (const p of positions) {
    sumQuantity += p.quantity;
  }
  assert(bankersRound(sumQuantity) === 100, 'Sum of positions = total ownership');
  
  assert(validateOwnershipInvariant('EQUITY-001').valid === true, 'Ownership invariant holds');
  
  const isolation = validateStructuralIsolation();
  assert(Object.values(isolation).every(v => v === false), 'All isolation checks pass');
}

function runAllTests(): void {
  console.log('========================================');
  console.log('FRACTIONAL SHARES LAYER ACCEPTANCE TESTS');
  console.log('========================================');
  
  testPrecisionEnforcement();
  testBankersRounding();
  testBuyMechanics();
  testSellMechanics();
  testYieldDistribution();
  testCorporateActions();
  testFailureLiquidation();
  testOwnershipInvariant();
  testRoundingLeakage();
  testGovernanceNonInfluence();
  testStructuralIsolation();
  testAssetTypes();
  testValueCalculation();
  testObservationLogging();
  testInvariants();
  
  console.log('\n========================================');
  console.log(`PASSED: ${passed}/${passed + failed}`);
  console.log(`FAILED: ${failed}/${passed + failed}`);
  console.log('========================================');
  
  if (failedTests.length > 0) {
    console.log('\nFailed tests:');
    for (const test of failedTests) {
      console.log(`  - ${test}`);
    }
    console.log('\n❌ SOME TESTS FAILED — REVIEW REQUIRED');
    process.exit(1);
  } else {
    console.log('\n✅ ALL TESTS PASSED — FRACTIONAL SHARES LAYER READY');
  }
}

runAllTests();
