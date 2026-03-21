#!/usr/bin/env npx tsx
/**
 * STRESS TEST RUNNER
 * 
 * Runs all invariant stress tests and reports results.
 * Same seed + Same ticks = Same outcome.
 * 
 * Usage: npx tsx server/tests/stress/runStressTests.ts
 */

import { runAllInvariantStressTests, formatTestResults } from './invariantStressTests';

console.log('\n');
console.log('Starting Invariant Stress Tests...');
console.log('');

const results = runAllInvariantStressTests();
const report = formatTestResults(results);

console.log(report);

const allPassed = results.every(r => r.passed);

if (!allPassed) {
  console.error('\n❌ INVARIANT VIOLATIONS DETECTED');
  console.error('Enforcement systems may have modified prices or broken separation of concerns.');
  process.exit(1);
} else {
  console.log('\n✅ ALL INVARIANTS VERIFIED');
  console.log('Same seed + Same ticks = Same outcome. No price modifications detected.');
  process.exit(0);
}
