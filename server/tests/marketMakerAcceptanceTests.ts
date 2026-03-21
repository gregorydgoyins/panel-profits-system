/**
 * MARKET MAKER / LIQUIDITY PROVIDER LAYER — ACCEPTANCE TESTS
 * 
 * "Stability is a Paid Service"
 */

import {
  createMarketMaker,
  calculateSpread,
  updateQuote,
  updateInventory,
  forceInventoryRelease,
  checkSpreadCompliance,
  enforceSpreadViolation,
  setSystemStressLevel,
  getSystemStressLevel,
  attemptAccessPE,
  attemptAccessMunicipal,
  attemptAccessIlliquid,
  validateStructuralIsolation,
  getMarketMaker,
  getQuotes,
  getActiveQuotes,
  getInventory,
  getEvents,
  getAllMarketMakers,
  getActiveMarketMakers,
  getMMStats,
  resetAll,
  setObservationCallback,
  MarketMakerIntegrityViolation
} from '../services/marketMakerService';

let passed = 0;
let failed = 0;
const failedTests: string[] = [];
const observationLog: { event: string; data: any }[] = [];

function captureObservation(event: string, data: any): void {
  observationLog.push({ event, data });
}

function resetObservations(): void {
  observationLog.length = 0;
}

function assert(condition: boolean, message: string): void {
  if (condition) {
    console.log(`  ✓ ${message}`);
    passed++;
  } else {
    console.log(`  ✗ ${message}`);
    failed++;
    failedTests.push(message);
  }
}

function assertClose(actual: number, expected: number, tolerance: number, message: string): void {
  const diff = Math.abs(actual - expected);
  if (diff <= tolerance) {
    console.log(`  ✓ ${message}`);
    passed++;
  } else {
    console.log(`  ✗ ${message} (got ${actual}, expected ${expected})`);
    failed++;
    failedTests.push(message);
  }
}

function group(name: string): void {
  console.log(`\n${name}`);
  console.log('─'.repeat(60));
}

// ============================================================
// TEST GROUPS
// ============================================================

function testMarketMakerCreation(): void {
  group('GROUP 1 — MARKET MAKER CREATION');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const mm = createMarketMaker('Veidt Capital', 1000000, 'house-001', 'lo-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  assert(mm.success === true, 'Market maker created successfully');
  assert(mm.mmId !== undefined, 'MM ID returned');
  
  const fetched = getMarketMaker(mm.mmId!);
  assert(fetched !== undefined, 'MM can be fetched');
  assert(fetched!.name === 'Veidt Capital', 'Name stored correctly');
  assert(fetched!.capital === 1000000, 'Capital stored correctly');
  assert(fetched!.state === 'ACTIVE', 'Initial state is ACTIVE');
  assert(fetched!.quotesActive === true, 'Quotes active by default');
  
  const badRole = createMarketMaker('Bad MM', 500000, 'house-002', 'lo-002', 'ro-002', 'owner-002', 'PM');
  assert(badRole.success === false, 'Non-Agency Owner cannot create MM');
  
  const badCapital = createMarketMaker('No Capital', 0, 'house-003', 'lo-003', 'ro-003', 'owner-003', 'AGENCY_OWNER');
  assert(badCapital.success === false, 'Zero capital rejected');
}

function testSpreadCalculation(): void {
  group('GROUP 2 — SPREAD MECHANICS');
  resetAll();
  
  const mm = createMarketMaker('Spread Test', 1000000, 'house-001', 'lo-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  const baseSpread = calculateSpread(mm.mmId!, 0, 0);
  assert(baseSpread === 5, 'Base spread is 5 bps');
  
  const volSpread = calculateSpread(mm.mmId!, 1.0, 0);
  assert(volSpread === 15, 'Volatility adds 10 bps per 1%');
  
  const imbalanceSpread = calculateSpread(mm.mmId!, 0, 0.5);
  assertClose(imbalanceSpread, 12.5, 0.5, 'Imbalance adds spread');
  
  setSystemStressLevel(1);
  const stressSpread = calculateSpread(mm.mmId!, 0, 0);
  assert(stressSpread === 25, 'Stress level adds 20 bps');
  
  setSystemStressLevel(2);
  const crisisSpread = calculateSpread(mm.mmId!, 0, 0);
  assert(crisisSpread === 45, 'Crisis level adds 40 bps');
  
  setSystemStressLevel(0);
}

function testQuoteUpdates(): void {
  group('GROUP 3 — QUOTE MANAGEMENT');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const mm = createMarketMaker('Quote Test', 1000000, 'house-001', 'lo-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  const quote = updateQuote(mm.mmId!, 'A1', 'WAV', 100, 1000, 1000, 0, 'LO');
  assert(quote.success === true, 'Quote created successfully');
  assert(quote.quote!.bidPrice < quote.quote!.askPrice, 'Bid < Ask');
  assert(quote.quote!.spread === 5, 'Spread recorded correctly');
  
  const quotes = getActiveQuotes(mm.mmId!);
  assert(quotes.length === 1, 'One active quote');
  
  const badRole = updateQuote(mm.mmId!, 'A2', 'WAV', 100, 1000, 1000, 0, 'PM');
  assert(badRole.success === false, 'Non-LO cannot update quotes');
  
  const ineligible = updateQuote(mm.mmId!, 'B1', 'MUNICIPAL' as any, 100, 1000, 1000, 0, 'LO');
  assert(ineligible.success === false, 'Ineligible asset class rejected');
}

function testInventoryManagement(): void {
  group('GROUP 4 — INVENTORY MANAGEMENT');
  resetAll();
  
  const mm = createMarketMaker('Inventory Test', 1000000, 'house-001', 'lo-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  const buy = updateInventory(mm.mmId!, 'A1', 'WAV', 100, 50, 'LO');
  assert(buy.success === true, 'Inventory update successful');
  
  const inventory = getInventory(mm.mmId!);
  assert(inventory.length === 1, 'One position in inventory');
  assert(inventory[0].quantity === 100, 'Quantity correct');
  
  const sell = updateInventory(mm.mmId!, 'A1', 'WAV', -50, 55, 'LO');
  assert(sell.success === true, 'Sell updates inventory');
  
  const afterSell = getInventory(mm.mmId!);
  assert(afterSell[0].quantity === 50, 'Quantity reduced after sell');
  
  const badRole = updateInventory(mm.mmId!, 'A1', 'WAV', 100, 50, 'PM');
  assert(badRole.success === false, 'Non-LO cannot update inventory');
}

function testInventoryImbalance(): void {
  group('GROUP 5 — INVENTORY IMBALANCE STATES');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const mm = createMarketMaker('Imbalance Test', 100000, 'house-001', 'lo-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  for (let i = 0; i < 5; i++) {
    updateInventory(mm.mmId!, `A${i}`, 'WAV', 100, 1000, 'LO');
  }
  
  const afterBuys = getMarketMaker(mm.mmId!);
  assert(afterBuys!.inventoryImbalance === 1.0, 'Full long imbalance detected (all longs, no shorts)');
  assert(afterBuys!.inventoryValue > 0, 'Inventory value calculated');
  
  updateInventory(mm.mmId!, 'A0', 'WAV', -200, 1000, 'LO');
  const afterShort = getMarketMaker(mm.mmId!);
  assert(afterShort!.inventoryImbalance < 1.0, 'Imbalance reduced after short position');
}

function testForcedRelease(): void {
  group('GROUP 6 — FORCED INVENTORY RELEASE');
  resetAll();
  
  const mm = createMarketMaker('Release Test', 100000, 'house-001', 'lo-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  for (let i = 0; i < 10; i++) {
    updateInventory(mm.mmId!, `A${i}`, 'WAV', 100, 1000, 'LO');
  }
  
  const mmObj = getMarketMaker(mm.mmId!);
  mmObj!.state = 'STRESSED';
  
  const release = forceInventoryRelease(mm.mmId!, 0.2, 'RO');
  assert(release.success === true, 'Forced release successful');
  assert(release.releasedValue! > 0, 'Some value released');
  
  const badRole = forceInventoryRelease(mm.mmId!, 0.1, 'PM');
  assert(badRole.success === false, 'Non-RO cannot force release');
}

function testSpreadCompliance(): void {
  group('GROUP 7 — SPREAD COMPLIANCE');
  resetAll();
  
  const mm = createMarketMaker('Compliance Test', 1000000, 'house-001', 'lo-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  const compliance = checkSpreadCompliance(mm.mmId!);
  assert(compliance.compliant === true, 'Initially compliant');
  
  const mmObj = getMarketMaker(mm.mmId!);
  mmObj!.currentSpread = 150;
  
  const violation = checkSpreadCompliance(mm.mmId!);
  assert(violation.compliant === false, 'Spread violation detected');
  
  const enforce = enforceSpreadViolation(mm.mmId!, 'CGO');
  assert(enforce.success === true, 'Violation enforced');
  
  const afterEnforce = getMarketMaker(mm.mmId!);
  assert(afterEnforce!.reputationScore < 100, 'Reputation reduced');
  
  const badRole = enforceSpreadViolation(mm.mmId!, 'PM');
  assert(badRole.success === false, 'Non-CGO cannot enforce');
}

function testSystemStress(): void {
  group('GROUP 8 — SYSTEM STRESS LEVELS');
  resetAll();
  
  assert(getSystemStressLevel() === 0, 'Default stress level is 0');
  
  setSystemStressLevel(1);
  assert(getSystemStressLevel() === 1, 'Stress level set to 1');
  
  setSystemStressLevel(2);
  assert(getSystemStressLevel() === 2, 'Stress level set to 2');
  
  setSystemStressLevel(5);
  assert(getSystemStressLevel() === 2, 'Stress level capped at 2');
  
  setSystemStressLevel(-1);
  assert(getSystemStressLevel() === 0, 'Stress level floored at 0');
  
  setSystemStressLevel(0);
}

function testStructuralIsolation(): void {
  group('GROUP 9 — STRUCTURAL ISOLATION');
  resetAll();
  
  const mm = createMarketMaker('Isolation Test', 1000000, 'house-001', 'lo-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  let peThrown = false;
  try {
    attemptAccessPE(mm.mmId!);
  } catch (e) {
    peThrown = e instanceof MarketMakerIntegrityViolation;
  }
  assert(peThrown === true, 'PE access throws integrity violation');
  
  let muniThrown = false;
  try {
    attemptAccessMunicipal(mm.mmId!);
  } catch (e) {
    muniThrown = e instanceof MarketMakerIntegrityViolation;
  }
  assert(muniThrown === true, 'Municipal access throws integrity violation');
  
  let illiquidThrown = false;
  try {
    attemptAccessIlliquid(mm.mmId!);
  } catch (e) {
    illiquidThrown = e instanceof MarketMakerIntegrityViolation;
  }
  assert(illiquidThrown === true, 'Illiquid access throws integrity violation');
  
  const isolation = validateStructuralIsolation();
  assert(isolation.canAccessPE === false, 'Cannot access PE');
  assert(isolation.canAccessMunicipal === false, 'Cannot access Municipal');
  assert(isolation.canAccessIlliquid === false, 'Cannot access Illiquid');
  assert(isolation.eligibleMarkets.includes('WAV'), 'WAV eligible');
  assert(isolation.eligibleMarkets.includes('AVE'), 'AVE eligible');
  assert(isolation.eligibleMarkets.includes('TAW'), 'TAW eligible');
}

function testStateTransitions(): void {
  group('GROUP 10 — STATE TRANSITIONS');
  resetAll();
  
  const mm = createMarketMaker('State Test', 1000000, 'house-001', 'lo-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  assert(getMarketMaker(mm.mmId!)!.state === 'ACTIVE', 'Initial state ACTIVE');
  
  const mmObj = getMarketMaker(mm.mmId!);
  mmObj!.state = 'IMBALANCED';
  assert(getMarketMaker(mm.mmId!)!.state === 'IMBALANCED', 'Can transition to IMBALANCED');
  
  mmObj!.state = 'STRESSED';
  assert(getMarketMaker(mm.mmId!)!.state === 'STRESSED', 'Can transition to STRESSED');
  
  mmObj!.state = 'WITHDRAWAL';
  assert(getMarketMaker(mm.mmId!)!.state === 'WITHDRAWAL', 'Can transition to WITHDRAWAL');
  
  mmObj!.state = 'REMOVED';
  assert(getMarketMaker(mm.mmId!)!.state === 'REMOVED', 'Can transition to REMOVED');
}

function testLicenseRevocation(): void {
  group('GROUP 11 — LICENSE REVOCATION');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const mm = createMarketMaker('Revoke Test', 1000000, 'house-001', 'lo-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  const mmObj = getMarketMaker(mm.mmId!);
  mmObj!.stressEvents = 3;
  mmObj!.inventoryImbalance = 0.8;
  
  for (let i = 0; i < 5; i++) {
    updateInventory(mm.mmId!, `X${i}`, 'WAV', 1000, 100, 'LO');
  }
  
  const afterStress = getMarketMaker(mm.mmId!);
  assert(afterStress!.state === 'REMOVED', 'License revoked after 3 stress events');
  assert(afterStress!.quotesActive === false, 'Quotes disabled');
  
  const quote = updateQuote(mm.mmId!, 'A1', 'WAV', 100, 1000, 1000, 0, 'LO');
  assert(quote.success === false, 'Cannot update quotes after revocation');
}

function testQueries(): void {
  group('GROUP 12 — QUERIES');
  resetAll();
  
  createMarketMaker('MM1', 1000000, 'house-001', 'lo-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  createMarketMaker('MM2', 2000000, 'house-002', 'lo-002', 'ro-002', 'owner-002', 'AGENCY_OWNER');
  createMarketMaker('MM3', 3000000, 'house-001', 'lo-003', 'ro-003', 'owner-003', 'AGENCY_OWNER');
  
  assert(getAllMarketMakers().length === 3, 'getAllMarketMakers returns 3');
  assert(getActiveMarketMakers().length === 3, 'getActiveMarketMakers returns 3');
}

function testStatistics(): void {
  group('GROUP 13 — STATISTICS');
  resetAll();
  
  const mm1 = createMarketMaker('Stats MM1', 1000000, 'house-001', 'lo-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  const mm2 = createMarketMaker('Stats MM2', 2000000, 'house-002', 'lo-002', 'ro-002', 'owner-002', 'AGENCY_OWNER');
  
  const stats = getMMStats();
  assert(stats.totalMMs === 2, 'Total MMs = 2');
  assert(stats.activeMMs === 2, 'Active MMs = 2');
  assert(stats.totalCapital === 3000000, 'Total capital = 3M');
  assert(stats.stressedMMs === 0, 'No stressed MMs');
  assert(stats.removedMMs === 0, 'No removed MMs');
}

function testObservationLogging(): void {
  group('GROUP 14 — OBSERVATION LOGGING');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const mm = createMarketMaker('Obs Test', 1000000, 'house-001', 'lo-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  const activatedObs = observationLog.filter(o => o.event === 'MM_ACTIVATED');
  assert(activatedObs.length === 1, 'MM_ACTIVATED observation logged');
  
  updateQuote(mm.mmId!, 'A1', 'WAV', 100, 1000, 1000, 0, 'LO');
  
  const quoteObs = observationLog.filter(o => o.event === 'MM_QUOTE_UPDATED');
  assert(quoteObs.length === 1, 'MM_QUOTE_UPDATED observation logged');
}

function testEventHistory(): void {
  group('GROUP 15 — EVENT HISTORY');
  resetAll();
  
  const mm = createMarketMaker('Event Test', 1000000, 'house-001', 'lo-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  updateQuote(mm.mmId!, 'A1', 'WAV', 100, 1000, 1000, 0, 'LO');
  updateInventory(mm.mmId!, 'A1', 'WAV', 100, 100, 'LO');
  
  const events = getEvents(mm.mmId!);
  assert(events.length >= 2, 'Multiple events recorded');
  assert(events.every(e => e.immutable === true), 'All events are immutable');
}

function testInvariants(): void {
  group('INVARIANT TESTS');
  resetAll();
  
  const isolation = validateStructuralIsolation();
  assert(
    !isolation.canAccessPE && !isolation.canAccessMunicipal && !isolation.canAccessIlliquid,
    'Full structural isolation maintained'
  );
  
  const mm = createMarketMaker('Invariant Test', 1000000, 'house-001', 'lo-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  const spread = calculateSpread(mm.mmId!, 0, 0);
  assert(spread === 5, 'Base spread = 5 bps');
  
  const events = getEvents(mm.mmId!);
  assert(events.every(e => e.immutable === true), 'All events are immutable');
}

// ============================================================
// RUN ALL TESTS
// ============================================================

console.log('═══════════════════════════════════════════════════════════════════');
console.log('MARKET MAKER / LIQUIDITY PROVIDER LAYER — ACCEPTANCE TEST SUITE');
console.log('"Stability is a Paid Service"');
console.log('═══════════════════════════════════════════════════════════════════');

testMarketMakerCreation();
testSpreadCalculation();
testQuoteUpdates();
testInventoryManagement();
testInventoryImbalance();
testForcedRelease();
testSpreadCompliance();
testSystemStress();
testStructuralIsolation();
testStateTransitions();
testLicenseRevocation();
testQueries();
testStatistics();
testObservationLogging();
testEventHistory();
testInvariants();

console.log('\n' + '═'.repeat(40));
console.log(`PASSED: ${passed}/${passed + failed}`);
console.log(`FAILED: ${failed}/${passed + failed}`);
console.log('═'.repeat(40));

if (failed > 0) {
  console.log('\nFailed tests:');
  failedTests.forEach(t => console.log(`  - ${t}`));
  console.log('\n❌ SOME TESTS FAILED — REVIEW REQUIRED');
  process.exit(1);
} else {
  console.log('\n✅ ALL TESTS PASSED — MARKET MAKER LAYER READY');
  console.log('"Stability is a Paid Service"');
}
