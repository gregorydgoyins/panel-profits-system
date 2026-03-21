/**
 * SYSTEMIC CRISIS ENGINE — ACCEPTANCE TESTS
 * 
 * "When Everything Fails at Once"
 */

import {
  registerNode,
  updateExposure,
  evaluateCrisisTriggers,
  triggerCrisis,
  escalateCrisis,
  propagateContagion,
  activateTradingHalt,
  triggerForcedDeleverageCascade,
  activateCGOEmergencyPowers,
  resolveCrisis,
  requestBailout,
  requestLiquidityBridge,
  getCurrentCrisis,
  getCrisisHistory,
  getContagionGraph,
  getScars,
  getAllScars,
  getEvents,
  getCrisisEvents,
  getCrisisStats,
  resetAll,
  setObservationCallback
} from '../services/crisisEngineService';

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

function group(name: string): void {
  console.log(`\n${name}`);
  console.log('─'.repeat(60));
}

// ============================================================
// TEST GROUPS
// ============================================================

function testContagionGraphManagement(): void {
  group('GROUP 1 — CONTAGION GRAPH MANAGEMENT');
  resetAll();
  
  registerNode('house-001', 'HOUSE', 0.5, ['house-002', 'fund-001'], ['CAPITAL_EXPOSURE']);
  registerNode('house-002', 'HOUSE', 0.3, ['house-001'], ['CAPITAL_EXPOSURE']);
  registerNode('fund-001', 'FUND', 0.7, ['house-001'], ['CAPITAL_EXPOSURE', 'COUNTERPARTY_LINK']);
  
  const graph = getContagionGraph();
  assert(graph.size === 3, 'Three nodes registered');
  
  const house1 = graph.get('house-001');
  assert(house1 !== undefined, 'house-001 exists');
  assert(house1!.exposureLevel === 0.5, 'Exposure level correct');
  assert(house1!.adjacentNodes.includes('house-002'), 'Adjacency recorded');
  
  updateExposure('house-001', 0.8);
  const updated = getContagionGraph().get('house-001');
  assert(updated!.exposureLevel === 0.8, 'Exposure updated');
}

function testCrisisTriggerEvaluation(): void {
  group('GROUP 2 — CRISIS TRIGGER EVALUATION');
  resetAll();
  
  let result = evaluateCrisisTriggers(2, []);
  assert(result.triggered === false, 'No crisis at 2 events');
  
  result = evaluateCrisisTriggers(3, ['HEDGE_FUND_CASCADE']);
  assert(result.triggered === true, 'Crisis at 3 events');
  assert(result.newState === 'VOLATILITY_SHOCK', 'Initial state VOLATILITY_SHOCK');
  
  result = evaluateCrisisTriggers(5, ['HEDGE_FUND_CASCADE', 'MARKET_MAKER_WITHDRAWAL']);
  assert(result.triggered === true, 'Crisis at 5 events');
  
  result = evaluateCrisisTriggers(8, ['HEDGE_FUND_CASCADE', 'CLEARINGHOUSE_STRESS', 'POLITICAL_SHOCK']);
  assert(result.triggered === true, 'Crisis at 8 events');
}

function testCrisisTriggering(): void {
  group('GROUP 3 — CRISIS TRIGGERING');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const result = triggerCrisis(
    ['HEDGE_FUND_CASCADE', 'MARKET_MAKER_WITHDRAWAL'],
    ['house-001', 'house-002'],
    ['HEDGE_FUND', 'MARKET_MAKER']
  );
  
  assert(result.success === true, 'Crisis triggered successfully');
  assert(result.crisisId !== undefined, 'Crisis ID returned');
  
  const crisis = getCurrentCrisis();
  assert(crisis !== null, 'Current crisis exists');
  assert(crisis!.state === 'VOLATILITY_SHOCK', 'Initial state VOLATILITY_SHOCK');
  assert(crisis!.peakSeverity === 30, 'Initial severity = 30');
  assert(crisis!.tradingHalted === false, 'Trading not halted initially');
  assert(crisis!.emergencyPowers === false, 'Emergency powers not active initially');
  
  const triggerObs = observationLog.filter(o => o.event === 'CRISIS_TRIGGERED');
  assert(triggerObs.length === 1, 'CRISIS_TRIGGERED observation logged');
  
  const duplicate = triggerCrisis(['REGULATORY_SHOCK'], ['house-003'], ['CLEARING']);
  assert(duplicate.success === false, 'Cannot trigger second crisis');
}

function testCrisisEscalation(): void {
  group('GROUP 4 — CRISIS ESCALATION');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  triggerCrisis(['HEDGE_FUND_CASCADE'], ['house-001'], ['HEDGE_FUND']);
  
  escalateCrisis(['MARKET_MAKER_WITHDRAWAL']);
  let crisis = getCurrentCrisis();
  assert(crisis!.triggers.length === 2, 'Triggers accumulated');
  
  escalateCrisis(['CLEARINGHOUSE_STRESS']);
  crisis = getCurrentCrisis();
  assert(crisis!.state === 'LIQUIDITY_STRESS', 'Escalated to LIQUIDITY_STRESS');
  assert(crisis!.peakSeverity === 60, 'Severity = 60');
  
  escalateCrisis(['POLITICAL_SHOCK', 'REGULATORY_SHOCK']);
  crisis = getCurrentCrisis();
  assert(crisis!.state === 'SYSTEMIC_EVENT', 'Escalated to SYSTEMIC_EVENT');
  assert(crisis!.peakSeverity === 90, 'Severity = 90');
  assert(crisis!.tradingHalted === true, 'Trading halted');
  assert(crisis!.emergencyPowers === true, 'Emergency powers active');
  
  const escalateObs = observationLog.filter(o => o.event === 'CRISIS_STAGE_ESCALATED');
  assert(escalateObs.length >= 2, 'Escalation events logged');
}

function testContagionPropagation(): void {
  group('GROUP 5 — CONTAGION PROPAGATION');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  registerNode('origin', 'HOUSE', 0.9, ['adj1', 'adj2'], ['CAPITAL_EXPOSURE']);
  registerNode('adj1', 'FUND', 0.5, ['origin', 'adj3'], ['CAPITAL_EXPOSURE']);
  registerNode('adj2', 'COUNTERPARTY', 0.4, ['origin'], ['COUNTERPARTY_LINK']);
  registerNode('adj3', 'MARKET_MAKER', 0.3, ['adj1'], ['CAPITAL_EXPOSURE']);
  
  const result = propagateContagion('origin', 'FAILURE');
  
  assert(result.affectedEntities.length >= 1, 'At least origin affected');
  assert(result.cascadeDepth >= 0, 'Cascade depth calculated');
  
  const contagionObs = observationLog.filter(o => o.event === 'CONTAGION_PROPAGATED');
  assert(contagionObs.length === 1, 'CONTAGION_PROPAGATED observation logged');
}

function testEmergencyMechanics(): void {
  group('GROUP 6 — EMERGENCY MECHANICS');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const noHalt = activateTradingHalt();
  assert(noHalt.success === false, 'Cannot halt without active crisis');
  
  triggerCrisis(['HEDGE_FUND_CASCADE'], ['house-001'], ['HEDGE_FUND']);
  
  const lowSeverity = activateTradingHalt();
  assert(lowSeverity.success === false, 'Cannot halt at low severity');
  
  escalateCrisis(['MARKET_MAKER_WITHDRAWAL', 'CLEARINGHOUSE_STRESS']);
  escalateCrisis(['POLITICAL_SHOCK', 'REGULATORY_SHOCK']);
  
  const crisis = getCurrentCrisis();
  crisis!.peakSeverity = 85;
  
  const halt = activateTradingHalt();
  assert(halt.success === true, 'Trading halt activated');
  
  const haltObs = observationLog.filter(o => o.event === 'EMERGENCY_HALT_ACTIVATED');
  assert(haltObs.length === 1, 'EMERGENCY_HALT_ACTIVATED observation logged');
}

function testForcedDeleverage(): void {
  group('GROUP 7 — FORCED DELEVERAGE CASCADE');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  registerNode('entity-001', 'FUND', 0.8, [], []);
  registerNode('entity-002', 'FUND', 0.7, [], []);
  
  const noEmergency = triggerForcedDeleverageCascade(['entity-001', 'entity-002']);
  assert(noEmergency.success === false, 'Cannot deleverage without emergency powers');
  
  triggerCrisis(['HEDGE_FUND_CASCADE'], ['house-001'], ['HEDGE_FUND']);
  escalateCrisis(['MARKET_MAKER_WITHDRAWAL', 'CLEARINGHOUSE_STRESS']);
  escalateCrisis(['POLITICAL_SHOCK', 'REGULATORY_SHOCK']);
  activateCGOEmergencyPowers();
  
  const deleverage = triggerForcedDeleverageCascade(['entity-001', 'entity-002']);
  assert(deleverage.success === true, 'Forced deleverage successful');
  assert(deleverage.entitiesAffected === 2, '2 entities affected');
  
  const graph = getContagionGraph();
  const e1 = graph.get('entity-001');
  assert(e1!.exposureLevel < 0.8, 'Exposure reduced');
  
  const deleverageObs = observationLog.filter(o => o.event === 'FORCED_DELEVERAGE_CASCADE');
  assert(deleverageObs.length === 1, 'FORCED_DELEVERAGE_CASCADE observation logged');
}

function testCGOEmergencyPowers(): void {
  group('GROUP 8 — CGO EMERGENCY POWERS');
  resetAll();
  
  const noCrisis = activateCGOEmergencyPowers();
  assert(noCrisis.success === false, 'Cannot activate without crisis');
  
  triggerCrisis(['HEDGE_FUND_CASCADE'], ['house-001'], ['HEDGE_FUND']);
  
  const notSystemic = activateCGOEmergencyPowers();
  assert(notSystemic.success === false, 'Cannot activate before SYSTEMIC_EVENT');
  
  escalateCrisis(['MARKET_MAKER_WITHDRAWAL', 'CLEARINGHOUSE_STRESS']);
  escalateCrisis(['POLITICAL_SHOCK', 'REGULATORY_SHOCK']);
  
  const activate = activateCGOEmergencyPowers();
  assert(activate.success === true, 'Emergency powers activated');
  
  const crisis = getCurrentCrisis();
  assert(crisis!.emergencyPowers === true, 'Emergency powers flag set');
}

function testCrisisResolution(): void {
  group('GROUP 9 — CRISIS RESOLUTION');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  triggerCrisis(
    ['HEDGE_FUND_CASCADE', 'MARKET_MAKER_WITHDRAWAL'],
    ['house-001', 'house-002'],
    ['HEDGE_FUND', 'MARKET_MAKER']
  );
  
  const resolution = resolveCrisis();
  assert(resolution.success === true, 'Crisis resolved');
  assert(resolution.scarsApplied === 2, '2 scars applied');
  
  const current = getCurrentCrisis();
  assert(current === null, 'No current crisis');
  
  const history = getCrisisHistory();
  assert(history.length === 1, 'Crisis added to history');
  assert(history[0].state === 'RESOLUTION', 'Final state is RESOLUTION');
  
  const resolveObs = observationLog.filter(o => o.event === 'CRISIS_RESOLVED');
  assert(resolveObs.length === 1, 'CRISIS_RESOLVED observation logged');
  
  const scarObs = observationLog.filter(o => o.event === 'POST_CRISIS_SCARRING_APPLIED');
  assert(scarObs.length === 1, 'POST_CRISIS_SCARRING_APPLIED observation logged');
}

function testPostCrisisScarring(): void {
  group('GROUP 10 — POST-CRISIS SCARRING');
  resetAll();
  
  triggerCrisis(
    ['HEDGE_FUND_CASCADE'],
    ['house-001', 'house-002', 'house-003'],
    ['HEDGE_FUND']
  );
  
  escalateCrisis(['MARKET_MAKER_WITHDRAWAL', 'CLEARINGHOUSE_STRESS']);
  
  resolveCrisis();
  
  const scars1 = getScars('house-001');
  assert(scars1.length === 1, 'house-001 has scar');
  assert(scars1[0].reputationDamage > 0, 'Reputation damage applied');
  assert(scars1[0].leverageCapReduction > 0, 'Leverage cap reduction applied');
  
  const allScars = getAllScars();
  assert(allScars.length === 3, 'All 3 houses scarred');
}

function testNoBailoutRule(): void {
  group('GROUP 11 — NO BAILOUT RULE');
  resetAll();
  
  const bailout = requestBailout('house-001');
  assert(bailout.success === false, 'Bailout rejected');
  assert(bailout.error.includes('NO_BAILOUT_RULE'), 'Error mentions no bailout rule');
  
  const insufficientBridge = requestLiquidityBridge('house-001', 1000000, 1000000);
  assert(insufficientBridge.success === false, 'Bridge with 100% collateral rejected');
  
  const validBridge = requestLiquidityBridge('house-001', 1000000, 1300000);
  assert(validBridge.success === true, 'Bridge with 130% collateral accepted');
  assert(validBridge.bridgeTerms!.interestRate === 0.08, 'Normal rate = 8%');
  
  triggerCrisis(['HEDGE_FUND_CASCADE'], ['house-001'], ['HEDGE_FUND']);
  
  const crisisBridge = requestLiquidityBridge('house-002', 1000000, 1300000);
  assert(crisisBridge.success === true, 'Bridge during crisis accepted');
  assert(crisisBridge.bridgeTerms!.interestRate === 0.15, 'Crisis rate = 15%');
  
  resolveCrisis();
}

function testCrisisStats(): void {
  group('GROUP 12 — CRISIS STATISTICS');
  resetAll();
  
  registerNode('node-001', 'HOUSE', 0.5, [], []);
  registerNode('node-002', 'FUND', 0.3, [], []);
  
  let stats = getCrisisStats();
  assert(stats.isActive === false, 'No active crisis initially');
  assert(stats.contagionGraphSize === 2, 'Contagion graph has 2 nodes');
  
  triggerCrisis(['HEDGE_FUND_CASCADE'], ['house-001'], ['HEDGE_FUND']);
  
  stats = getCrisisStats();
  assert(stats.isActive === true, 'Crisis is active');
  assert(stats.currentState === 'VOLATILITY_SHOCK', 'Current state correct');
  assert(stats.currentSeverity === 30, 'Current severity correct');
  
  resolveCrisis();
  
  stats = getCrisisStats();
  assert(stats.isActive === false, 'Crisis resolved');
  assert(stats.totalCrises === 1, 'One crisis in history');
  assert(stats.totalScars === 1, 'One scar applied');
}

function testEventHistory(): void {
  group('GROUP 13 — EVENT HISTORY');
  resetAll();
  
  const result = triggerCrisis(
    ['HEDGE_FUND_CASCADE'],
    ['house-001'],
    ['HEDGE_FUND']
  );
  
  escalateCrisis(['MARKET_MAKER_WITHDRAWAL']);
  resolveCrisis();
  
  const events = getEvents();
  assert(events.length >= 1, 'Events recorded');
  assert(events.every(e => e.immutable === true), 'All events are immutable');
  
  const crisisEvents = getCrisisEvents(result.crisisId!);
  assert(crisisEvents.length >= 1, 'Crisis-specific events exist');
}

function testMultipleCrises(): void {
  group('GROUP 14 — MULTIPLE CRISES');
  resetAll();
  
  triggerCrisis(['HEDGE_FUND_CASCADE'], ['house-001'], ['HEDGE_FUND']);
  resolveCrisis();
  
  triggerCrisis(['REGULATORY_SHOCK'], ['house-002'], ['CLEARING']);
  resolveCrisis();
  
  triggerCrisis(['POLITICAL_SHOCK'], ['house-003'], ['TREASURY']);
  resolveCrisis();
  
  const history = getCrisisHistory();
  assert(history.length === 3, 'Three crises in history');
  
  const stats = getCrisisStats();
  assert(stats.totalCrises === 3, 'Total crises = 3');
}

function testInvariants(): void {
  group('INVARIANT TESTS');
  resetAll();
  
  const bailout = requestBailout('any-house');
  assert(bailout.success === false, 'Bailouts always rejected');
  
  triggerCrisis(['HEDGE_FUND_CASCADE'], ['house-001'], ['HEDGE_FUND']);
  resolveCrisis();
  
  const events = getEvents();
  assert(events.every(e => e.immutable === true), 'All events are immutable');
  
  const scars = getAllScars();
  assert(scars.every(s => s.reputationDamage >= 0), 'All scars have valid damage');
}

// ============================================================
// RUN ALL TESTS
// ============================================================

console.log('═══════════════════════════════════════════════════════════════════');
console.log('SYSTEMIC CRISIS ENGINE — ACCEPTANCE TEST SUITE');
console.log('"When Everything Fails at Once"');
console.log('═══════════════════════════════════════════════════════════════════');

testContagionGraphManagement();
testCrisisTriggerEvaluation();
testCrisisTriggering();
testCrisisEscalation();
testContagionPropagation();
testEmergencyMechanics();
testForcedDeleverage();
testCGOEmergencyPowers();
testCrisisResolution();
testPostCrisisScarring();
testNoBailoutRule();
testCrisisStats();
testEventHistory();
testMultipleCrises();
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
  console.log('\n✅ ALL TESTS PASSED — CRISIS ENGINE READY');
  console.log('"When Everything Fails at Once"');
}
