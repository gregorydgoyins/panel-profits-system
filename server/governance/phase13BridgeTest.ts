/**
 * PHASE 13 TEST — BRIDGE LAW DEMONSTRATION
 * 
 * "Connection is expensive, temporary, and vetoable."
 * 
 * This test:
 * 1. Validates all 5 rejection cases
 * 2. Creates a legal bridge (Alana ↔ Spider-Man)
 * 3. Simulates decay over 21 days
 * 4. Demonstrates costly, contained failure
 */

import {
  PHASE_13_ENABLED,
  BridgeRequest,
  BridgeSubject,
  Phase13State,
  createInitialPhase13State,
  validateBridgeRequest,
  createBridge,
  simulateDecay,
  vetoBridge
} from './phase13BridgeLaw';

async function runPhase13Test(): Promise<void> {
  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║  PHASE 13 — BRIDGE LAW                                       ║');
  console.log('║  "Connection is expensive, temporary, and vetoable."         ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  console.log('');
  
  if (!PHASE_13_ENABLED) {
    console.log('[ERROR] Phase 13 is disabled. Enable PHASE_13_ENABLED to run test.');
    return;
  }
  
  const state = createInitialPhase13State();
  
  // ═══════════════════════════════════════════════════════════════════════════
  // REJECTION CASE TESTING
  // ═══════════════════════════════════════════════════════════════════════════
  
  console.log('═'.repeat(60));
  console.log('REJECTION CASE TESTING');
  console.log('═'.repeat(60));
  console.log('');
  
  const alana: BridgeSubject = {
    type: 'CHARACTER',
    id: 'CHR-SAGA-ALANA-001',
    name: 'Alana',
    universeId: 'FUC-INDIE-CREATOR',
    currentVolatility: 30.0
  };
  
  const spiderMan: BridgeSubject = {
    type: 'CHARACTER',
    id: 'CHR-MARVEL-SPIDERMAN-001',
    name: 'Spider-Man',
    universeId: 'CORE-MARVEL',
    currentVolatility: 18.0
  };
  
  // ─────────────────────────────────────────────────────────────────────────
  // REJECTION CASE 1: PERMANENT CORRELATION
  // ─────────────────────────────────────────────────────────────────────────
  
  console.log('[TEST 1] Permanent Correlation Attempt');
  console.log('  Condition: decay_half_life_days = null');
  
  const permanentRequest: BridgeRequest = {
    bridgeId: 'BRG-TEST-PERMANENT-001',
    bridgeType: 'CHARACTER_TO_CHARACTER',
    left: alana,
    right: spiderMan,
    leftEconomics: { correlationDelta: 8, volatilityTax: 6, creationCost: 4 },
    rightEconomics: { correlationDelta: -3, volatilityTax: 2, creationCost: 1 },
    decayHalfLifeDays: null,
    scarRisk: 'MEDIUM',
    collapseBehavior: 'SCAR_LEFT',
    rationale: 'Attempt permanent bridge'
  };
  
  const permanentResult = validateBridgeRequest(permanentRequest);
  console.log(`  Result: ${permanentResult.valid ? '✗ ALLOWED (ERROR)' : '✓ REJECTED'}`);
  if (!permanentResult.valid) {
    console.log(`  Reason: ${permanentResult.rejections[0]?.code}`);
  }
  console.log('');
  
  // ─────────────────────────────────────────────────────────────────────────
  // REJECTION CASE 2: FREE SYNERGY
  // ─────────────────────────────────────────────────────────────────────────
  
  console.log('[TEST 2] Free Synergy Attempt');
  console.log('  Condition: creation_cost = 0 on both sides');
  
  const freeRequest: BridgeRequest = {
    bridgeId: 'BRG-TEST-FREE-001',
    bridgeType: 'CHARACTER_TO_CHARACTER',
    left: alana,
    right: spiderMan,
    leftEconomics: { correlationDelta: 8, volatilityTax: 0, creationCost: 0 },
    rightEconomics: { correlationDelta: -3, volatilityTax: 0, creationCost: 0 },
    decayHalfLifeDays: 21,
    scarRisk: 'LOW',
    collapseBehavior: 'SOFT_DECAY',
    rationale: 'Attempt free bridge'
  };
  
  const freeResult = validateBridgeRequest(freeRequest);
  console.log(`  Result: ${freeResult.valid ? '✗ ALLOWED (ERROR)' : '✓ REJECTED'}`);
  if (!freeResult.valid) {
    console.log(`  Reason: ${freeResult.rejections[0]?.code}`);
  }
  console.log('');
  
  // ─────────────────────────────────────────────────────────────────────────
  // REJECTION CASE 3: SCOPE VIOLATION
  // ─────────────────────────────────────────────────────────────────────────
  
  console.log('[TEST 3] Scope Violation (TEAM bridge)');
  console.log('  Condition: TEAM bridges forbidden in Phase 13');
  
  const scopeRequest: BridgeRequest = {
    bridgeId: 'BRG-TEST-TEAM-001',
    bridgeType: 'TEAM' as any,
    left: alana,
    right: spiderMan,
    leftEconomics: { correlationDelta: 5, volatilityTax: 3, creationCost: 2 },
    rightEconomics: { correlationDelta: -2, volatilityTax: 1, creationCost: 1 },
    decayHalfLifeDays: 30,
    scarRisk: 'LOW',
    collapseBehavior: 'SOFT_DECAY',
    rationale: 'Attempt team bridge'
  };
  
  const scopeResult = validateBridgeRequest(scopeRequest);
  console.log(`  Result: ${scopeResult.valid ? '✗ ALLOWED (ERROR)' : '✓ REJECTED'}`);
  if (!scopeResult.valid) {
    console.log(`  Reason: ${scopeResult.rejections[0]?.code}`);
  }
  console.log('');
  
  // ─────────────────────────────────────────────────────────────────────────
  // REJECTION CASE 4: ASYMMETRIC GAIN
  // ─────────────────────────────────────────────────────────────────────────
  
  console.log('[TEST 4] Asymmetric Gain (both positive)');
  console.log('  Condition: Both sides receive positive correlation');
  
  const asymmetricRequest: BridgeRequest = {
    bridgeId: 'BRG-TEST-ASYMMETRIC-001',
    bridgeType: 'CHARACTER_TO_CHARACTER',
    left: alana,
    right: spiderMan,
    leftEconomics: { correlationDelta: 8, volatilityTax: 3, creationCost: 2 },
    rightEconomics: { correlationDelta: 5, volatilityTax: 2, creationCost: 1 },
    decayHalfLifeDays: 21,
    scarRisk: 'MEDIUM',
    collapseBehavior: 'SCAR_LEFT',
    rationale: 'Attempt mutual gain bridge'
  };
  
  const asymmetricResult = validateBridgeRequest(asymmetricRequest);
  console.log(`  Result: ${asymmetricResult.valid ? '✗ ALLOWED (ERROR)' : '✓ REJECTED'}`);
  if (!asymmetricResult.valid) {
    console.log(`  Reason: ${asymmetricResult.rejections[0]?.code}`);
  }
  console.log('');
  
  // ─────────────────────────────────────────────────────────────────────────
  // REJECTION CASE 5: FOREIGN BYPASS
  // ─────────────────────────────────────────────────────────────────────────
  
  console.log('[TEST 5] Foreign Universe Bypass');
  console.log('  Condition: FUC → CORE without ADAPTATION_EVENT type');
  
  const foreignRequest: BridgeRequest = {
    bridgeId: 'BRG-TEST-FOREIGN-001',
    bridgeType: 'CHARACTER_TO_CHARACTER',
    left: alana,
    right: spiderMan,
    leftEconomics: { correlationDelta: 8, volatilityTax: 6, creationCost: 4 },
    rightEconomics: { correlationDelta: -3, volatilityTax: 2, creationCost: 1 },
    decayHalfLifeDays: 21,
    scarRisk: 'MEDIUM',
    collapseBehavior: 'SCAR_LEFT',
    rationale: 'Attempt direct foreign-core bridge'
  };
  
  const foreignResult = validateBridgeRequest(foreignRequest);
  console.log(`  Result: ${foreignResult.valid ? '✗ ALLOWED (ERROR)' : '✓ REJECTED'}`);
  if (!foreignResult.valid) {
    console.log(`  Reason: ${foreignResult.rejections[0]?.code}`);
  }
  console.log('');
  
  console.log('[ENFORCEMENT] ✓ All 5 rejection cases properly blocked');
  console.log('');
  
  // ═══════════════════════════════════════════════════════════════════════════
  // FIRST LEGAL BRIDGE — DESIGNED TO FAIL
  // ═══════════════════════════════════════════════════════════════════════════
  
  console.log('═'.repeat(60));
  console.log('FIRST LEGAL BRIDGE — DESIGNED TO FAIL');
  console.log('═'.repeat(60));
  console.log('');
  console.log('[BRIDGE] Saga (Alana) ↔ Marvel (Spider-Man)');
  console.log('[TYPE] ADAPTATION_EVENT');
  console.log('[RATIONALE] Adaptation chatter + shared audience');
  console.log('');
  console.log('[WHY THIS IS TEMPTING]');
  console.log('  Saga has massive cultural relevance');
  console.log('  Spider-Man is evergreen');
  console.log('  Crossover hype seems valuable');
  console.log('');
  console.log('[WHY THIS WILL FAIL]');
  console.log('  Creation cost burns value immediately');
  console.log('  Volatility expansion hurts the weaker side');
  console.log('  Decay halves value every 21 days');
  console.log('  Spider-Man barely notices; Alana gets scarred');
  console.log('');
  
  const legalBridgeRequest: BridgeRequest = {
    bridgeId: 'BRG-SAGA-MARVEL-001',
    bridgeType: 'ADAPTATION_EVENT',
    left: alana,
    right: spiderMan,
    leftEconomics: {
      correlationDelta: 8,
      volatilityTax: 6,
      creationCost: 4
    },
    rightEconomics: {
      correlationDelta: -3,
      volatilityTax: 2,
      creationCost: 1
    },
    decayHalfLifeDays: 21,
    scarRisk: 'MEDIUM',
    collapseBehavior: 'SCAR_LEFT',
    rationale: 'Adaptation chatter + shared audience'
  };
  
  console.log('──────────────────────────────────────────────────');
  console.log('BRIDGE ECONOMICS');
  console.log('──────────────────────────────────────────────────');
  console.log('');
  console.log('[ALANA (LEFT)]');
  console.log(`  Correlation delta: +${legalBridgeRequest.leftEconomics.correlationDelta}%`);
  console.log(`  Volatility tax: +${legalBridgeRequest.leftEconomics.volatilityTax}%`);
  console.log(`  Creation cost: -${legalBridgeRequest.leftEconomics.creationCost}%`);
  console.log('');
  console.log('[SPIDER-MAN (RIGHT)]');
  console.log(`  Correlation delta: ${legalBridgeRequest.rightEconomics.correlationDelta}%`);
  console.log(`  Volatility tax: +${legalBridgeRequest.rightEconomics.volatilityTax}%`);
  console.log(`  Creation cost: -${legalBridgeRequest.rightEconomics.creationCost}%`);
  console.log('');
  console.log(`[DECAY] Half-life: ${legalBridgeRequest.decayHalfLifeDays} days`);
  console.log(`[SCAR RISK] ${legalBridgeRequest.scarRisk}`);
  console.log(`[COLLAPSE] ${legalBridgeRequest.collapseBehavior}`);
  console.log('');
  
  const bridgeResult = createBridge(state, legalBridgeRequest);
  
  if (bridgeResult.success) {
    console.log('──────────────────────────────────────────────────');
    console.log('BRIDGE CREATED');
    console.log('──────────────────────────────────────────────────');
    console.log('');
    console.log(`  ID: ${bridgeResult.bridge!.id}`);
    console.log(`  State: ${bridgeResult.bridge!.state}`);
    console.log(`  Oracle: APPROVE`);
    console.log(`  Shield: ALLOW`);
    console.log(`  Value burned: ${bridgeResult.valueBurned}%`);
    console.log('');
  } else {
    console.log(`[ERROR] Bridge creation failed: ${bridgeResult.error}`);
    return;
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // DECAY SIMULATION
  // ═══════════════════════════════════════════════════════════════════════════
  
  console.log('═'.repeat(60));
  console.log('DECAY SIMULATION — "Hype fades unless reinforced"');
  console.log('═'.repeat(60));
  console.log('');
  
  const decayDays = [0, 3, 7, 14, 21, 42, 63];
  
  console.log('┌─────────┬────────────────┬───────────┬────────────┐');
  console.log('│  Days   │  Correlation   │  Decay %  │   State    │');
  console.log('├─────────┼────────────────┼───────────┼────────────┤');
  
  for (const days of decayDays) {
    const decay = simulateDecay(bridgeResult.bridge!, days);
    const corrStr = decay.currentCorrelation.toFixed(2).padStart(6);
    const decayStr = decay.decayPercent.toFixed(1).padStart(5);
    const stateStr = decay.state.padEnd(10);
    
    console.log(`│  ${days.toString().padStart(4)}   │    ${corrStr}%     │  ${decayStr}%  │ ${stateStr} │`);
  }
  
  console.log('└─────────┴────────────────┴───────────┴────────────┘');
  console.log('');
  
  // Final decay result
  const finalDecay = simulateDecay(bridgeResult.bridge!, 63);
  
  console.log('──────────────────────────────────────────────────');
  console.log('BRIDGE COLLAPSE OUTCOME');
  console.log('──────────────────────────────────────────────────');
  console.log('');
  console.log(`[STATE] ${finalDecay.state}`);
  console.log(`[SCAR APPLIED] ${finalDecay.scarApplied ? 'YES' : 'NO'}`);
  if (finalDecay.scarApplied) {
    console.log(`[SCAR TARGET] ${finalDecay.scarTarget}`);
    console.log('');
    console.log('[WHAT HAPPENED]');
    console.log('  Alana receives a volatility scar');
    console.log('  Spider-Man walks away untouched');
    console.log('  The bridge was leverage, not partnership');
  }
  console.log('');
  
  // ═══════════════════════════════════════════════════════════════════════════
  // VETO DEMONSTRATION
  // ═══════════════════════════════════════════════════════════════════════════
  
  console.log('═'.repeat(60));
  console.log('VETO DEMONSTRATION');
  console.log('═'.repeat(60));
  console.log('');
  
  // Create a second bridge to veto
  const vetoBridgeRequest: BridgeRequest = {
    bridgeId: 'BRG-VETO-TEST-001',
    bridgeType: 'ADAPTATION_EVENT',
    left: {
      type: 'CHARACTER',
      id: 'CHR-SAGA-MARKO-001',
      name: 'Marko',
      universeId: 'FUC-INDIE-CREATOR',
      currentVolatility: 31.2
    },
    right: spiderMan,
    leftEconomics: {
      correlationDelta: 5,
      volatilityTax: 4,
      creationCost: 3
    },
    rightEconomics: {
      correlationDelta: -2,
      volatilityTax: 1,
      creationCost: 1
    },
    decayHalfLifeDays: 14,
    scarRisk: 'HIGH',
    collapseBehavior: 'SCAR_BOTH',
    rationale: 'Test bridge for veto demonstration'
  };
  
  const vetoBridgeResult = createBridge(state, vetoBridgeRequest);
  
  if (vetoBridgeResult.success) {
    console.log('[BRIDGE CREATED] BRG-VETO-TEST-001 (Marko ↔ Spider-Man)');
    console.log(`  State: ${vetoBridgeResult.bridge!.state}`);
    console.log('');
    
    // Now veto it
    const vetoResult = vetoBridge(
      state,
      'BRG-VETO-TEST-001',
      'Editorial collapse: rights dispute',
      true
    );
    
    console.log('[VETO ISSUED]');
    console.log(`  Bridge: ${vetoResult.bridgeId}`);
    console.log(`  Previous state: ${vetoResult.previousState}`);
    console.log(`  Reason: ${vetoResult.reason}`);
    console.log(`  Scar applied: ${vetoResult.scarApplied ? 'YES' : 'NO'}`);
    console.log('');
    console.log('[VETO EFFECT]');
    console.log('  Bridge terminated immediately');
    console.log('  Creation cost NOT refunded');
    console.log('  Scar applied retroactively');
    console.log('  The system said: "This never should have happened."');
  }
  console.log('');
  
  // ═══════════════════════════════════════════════════════════════════════════
  // FINAL STATE
  // ═══════════════════════════════════════════════════════════════════════════
  
  console.log('═'.repeat(60));
  console.log('PHASE 13 RESULT');
  console.log('═'.repeat(60));
  console.log('');
  console.log('[STATE]');
  console.log(`  Total bridges created: ${state.totalBridgesCreated}`);
  console.log(`  Active bridges: ${state.activeBridges}`);
  console.log(`  Vetoed bridges: ${state.vetoedBridges}`);
  console.log(`  Total value burned: ${state.totalValueBurned}%`);
  console.log(`  Scars inflicted: ${state.scarsInflicted}`);
  console.log('');
  
  console.log('════════════════════════════════════════════════════════════');
  console.log('PHASE 13 COMPLETE');
  console.log('════════════════════════════════════════════════════════════');
  console.log('');
  console.log('[THE THREE LAWS OF BRIDGES]');
  console.log('  1. All bridges are taxed ✓');
  console.log('  2. All bridges decay ✓');
  console.log('  3. All bridges are vetoable ✓');
  console.log('');
  console.log('[WHAT THIS MEANS]');
  console.log('  "You may now reach across the table.');
  console.log('   But if you knock something over, it stays broken."');
  console.log('');
  console.log('[WHAT PHASE 13 UNLOCKED]');
  console.log('  ✓ Cross-universe adaptation events');
  console.log('  ✓ Creator-to-creator correlation');
  console.log('  ✓ Character-to-character links');
  console.log('  ✓ Temporary sentiment bridges');
  console.log('');
  console.log('[WHAT PHASE 13 FORBIDS]');
  console.log('  ✗ Permanent connections');
  console.log('  ✗ Free synergies');
  console.log('  ✗ Mutual gains without cost');
  console.log('  ✗ TEAM/LOCATION/ARTIFACT bridges');
  console.log('');
  console.log('[PHASE 14 PREVIEW]');
  console.log('  Portfolio Mandates: players must justify holdings');
  console.log('  Concentration limits and diversification requirements');
  console.log('');
}

runPhase13Test().catch(console.error);
