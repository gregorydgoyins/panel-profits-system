/**
 * GOLDEN TEST VECTORS — MANDATORY
 * These must pass bit-for-bit or the system is broken.
 */

import { priceEquity, priceRawEquity, priceGradedEquity } from './equityPricer';

// Test A — Raw vs Graded
// RAW $15 → GRADED 9.8 UNIVERSAL
function testA_RawVsGraded() {
  // Raw: $15 base, key=none, direct, scarcity=1.2, era=1.0
  const rawResult = priceRawEquity(15, 'none', 'direct', 1.2, 1.0, 0.06);
  
  // RAW_ADJUSTED = 15 × 1.0 × 1.0 × 1.2 × 1.0 = 18.00
  // WAV = 18.00 (no grading cost for raw)
  // TSP = 18.00 / 100 = 0.18
  console.log('Test A - Raw:');
  console.log(`  Expected WAV: 18.00, Got: ${rawResult.WAV}`);
  console.log(`  Expected TSP: 0.18, Got: ${rawResult.TSP}`);
  console.assert(rawResult.WAV === 18, `Raw WAV should be 18, got ${rawResult.WAV}`);
  console.assert(rawResult.TSP === 0.18, `Raw TSP should be 0.18, got ${rawResult.TSP}`);

  // Graded 9.8 Universal: same base
  const gradedResult = priceGradedEquity(15, 9.8, 'universal', 'CGC', 'none', 'direct', 0, 0, 1.2, 1.0, 0.06);
  
  // RAW_ADJUSTED = 18.00
  // GRADED = 18 × 3.0 = 54.00
  // + $25 grading = 79.00
  // TSP = 79.00 / 100 = 0.79
  console.log('Test A - Graded 9.8 Universal:');
  console.log(`  Expected WAV: 79.00, Got: ${gradedResult.WAV}`);
  console.log(`  Expected TSP: 0.79, Got: ${gradedResult.TSP}`);
  console.assert(gradedResult.WAV === 79, `Graded WAV should be 79, got ${gradedResult.WAV}`);
  console.assert(gradedResult.TSP === 0.79, `Graded TSP should be 0.79, got ${gradedResult.TSP}`);
  
  return rawResult.WAV === 18 && gradedResult.WAV === 79;
}

// Test B — Qualified Destruction
// Same as above, but QUALIFIED state
function testB_QualifiedDestruction() {
  const result = priceGradedEquity(15, 9.8, 'qualified', 'CGC', 'none', 'direct', 0, 0, 1.2, 1.0, 0.06);
  
  // RAW_ADJUSTED = 18.00
  // GRADED = 18 × 3.0 = 54.00
  // QUALIFIED = 54 × 0.6 = 32.40
  // + $25 grading = 57.40
  // TSP = 57.40 / 100 = 0.574
  console.log('Test B - Qualified Destruction:');
  console.log(`  Expected WAV: 57.40, Got: ${result.WAV}`);
  console.assert(result.WAV === 57.4, `Qualified WAV should be 57.40, got ${result.WAV}`);
  
  return result.WAV === 57.4;
}

// Test C — Signature Stack
// 2 Major, 1 Minor on graded 9.8
function testC_SignatureStack() {
  const result = priceGradedEquity(15, 9.8, 'universal', 'CGC', 'none', 'direct', 2, 1, 1.2, 1.0, 0.06);
  
  // RAW_ADJUSTED = 18.00
  // GRADED = 18 × 3.0 = 54.00
  // SIGNATURE = 54 × 1.2² × 1.1 = 54 × 1.584 = 85.536
  // + $25 grading + $25 sig auth = 135.536 → rounds to 135.54
  // TSP = 135.54 / 100 = 1.3554 → 1.36
  const expectedMultiplier = Math.pow(1.2, 2) * 1.1; // 1.584
  console.log('Test C - Signature Stack:');
  console.log(`  Signature multiplier: ${expectedMultiplier}`);
  console.log(`  Expected WAV: ~135.54, Got: ${result.WAV}`);
  console.assert(result.WAV > 130 && result.WAV < 140, `Signed WAV should be ~135, got ${result.WAV}`);
  
  return result.WAV > 130 && result.WAV < 140;
}

// Test D — Newsstand vs Direct
// Newsstand must be exactly 15% higher before grading
function testD_NewsstandVsDirect() {
  const directRaw = priceRawEquity(100, 'none', 'direct', 1.0, 1.0, 0.06);
  const newsstandRaw = priceRawEquity(100, 'none', 'newsstand', 1.0, 1.0, 0.06);
  
  console.log('Test D - Newsstand vs Direct:');
  console.log(`  Direct WAV: ${directRaw.WAV}`);
  console.log(`  Newsstand WAV: ${newsstandRaw.WAV}`);
  console.log(`  Ratio: ${newsstandRaw.WAV / directRaw.WAV}`);
  
  const ratio = newsstandRaw.WAV / directRaw.WAV;
  console.assert(ratio === 1.15, `Newsstand should be 1.15x direct, got ${ratio}`);
  
  return ratio === 1.15;
}

// Test E — No Penny Collapse
// Any WAV < 10.00 for graded 9.8 ⇒ FAIL
function testE_NoPennyCollapse() {
  // Even a $5 raw base should produce meaningful graded value
  const result = priceGradedEquity(5, 9.8, 'universal', 'CGC', 'none', 'direct', 0, 0, 1.0, 1.0, 0.06);
  
  // WAV = (5 × 3.0) + 25 = 40.00
  // TSP = 0.40
  console.log('Test E - No Penny Collapse:');
  console.log(`  WAV: ${result.WAV} (must be >= 10)`);
  console.log(`  TSP: ${result.TSP} (must be >= 0.10 for graded 9.8)`);
  
  console.assert(result.WAV >= 10, `WAV must be >= 10, got ${result.WAV}`);
  console.assert(result.TSP >= 0.10, `TSP must be >= 0.10 for graded 9.8, got ${result.TSP}`);
  
  return result.WAV >= 10 && result.TSP >= 0.10;
}

// Run all tests
export function runAllTests() {
  console.log('='.repeat(50));
  console.log('EQUITY PRICING HARNESS - GOLDEN TEST VECTORS');
  console.log('='.repeat(50));
  
  const results = {
    testA: testA_RawVsGraded(),
    testB: testB_QualifiedDestruction(),
    testC: testC_SignatureStack(),
    testD: testD_NewsstandVsDirect(),
    testE: testE_NoPennyCollapse(),
  };
  
  console.log('\n' + '='.repeat(50));
  console.log('RESULTS:');
  Object.entries(results).forEach(([test, passed]) => {
    console.log(`  ${test}: ${passed ? '✅ PASS' : '❌ FAIL'}`);
  });
  
  const allPassed = Object.values(results).every(r => r);
  console.log(`\nOverall: ${allPassed ? '✅ ALL TESTS PASS' : '❌ SOME TESTS FAILED'}`);
  console.log('='.repeat(50));
  
  return allPassed;
}

// Auto-run if executed directly
runAllTests();
