/**
 * PHASE 16 TEST — INFORMATION ASYMMETRY
 * 
 * "Different players see different truths."
 */

import {
  PHASE_16_ENABLED,
  INFO_PARAMS,
  InformationTier,
  RawSignal,
  createPlayerInfoState,
  perceiveSignal,
  calculateDispersion,
  analyzeEdge,
  resolvePrediction,
  Prediction
} from './phase16InfoAsymmetry';

async function runPhase16Test(): Promise<void> {
  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║  PHASE 16 — INFORMATION ASYMMETRY                            ║');
  console.log('║  "Different players see different truths."                   ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  console.log('');
  
  if (!PHASE_16_ENABLED) {
    console.log('[ERROR] Phase 16 disabled.');
    return;
  }
  
  console.log('═'.repeat(60));
  console.log('INFORMATION TIERS');
  console.log('═'.repeat(60));
  console.log('');
  
  const tiers: InformationTier[] = ['INSIDER', 'PROFESSIONAL', 'RETAIL', 'NOISE'];
  
  console.log('┌───────────────┬─────────┬──────────┐');
  console.log('│     Tier      │  Delay  │ Accuracy │');
  console.log('├───────────────┼─────────┼──────────┤');
  console.log(`│ INSIDER       │   ${INFO_PARAMS.INSIDER_DELAY_TICKS} tk  │   ${(INFO_PARAMS.INSIDER_ACCURACY * 100).toFixed(0)}%   │`);
  console.log(`│ PROFESSIONAL  │   ${INFO_PARAMS.PROFESSIONAL_DELAY_TICKS} tk  │   ${(INFO_PARAMS.PROFESSIONAL_ACCURACY * 100).toFixed(0)}%   │`);
  console.log(`│ RETAIL        │   ${INFO_PARAMS.RETAIL_DELAY_TICKS} tk  │   ${(INFO_PARAMS.RETAIL_ACCURACY * 100).toFixed(0)}%   │`);
  console.log(`│ NOISE         │   ${INFO_PARAMS.NOISE_DELAY_TICKS} tk  │   ${(INFO_PARAMS.NOISE_ACCURACY * 100).toFixed(0)}%   │`);
  console.log('└───────────────┴─────────┴──────────┘');
  console.log('');
  
  console.log('═'.repeat(60));
  console.log('SIGNAL PERCEPTION TEST');
  console.log('═'.repeat(60));
  console.log('');
  
  const signal: RawSignal = {
    id: 'SIG-001',
    type: 'PRICE_MOVEMENT',
    exposureId: 'SPIDERMAN',
    trueValue: 10.0,
    magnitude: 'HIGH',
    timestamp: 0
  };
  
  console.log('[RAW SIGNAL]');
  console.log(`  Type: ${signal.type}`);
  console.log(`  True value: +${signal.trueValue}%`);
  console.log(`  Timestamp: tick 0`);
  console.log('');
  
  console.log('[PERCEPTION AT TICK 3]');
  for (const tier of tiers) {
    const perceived = perceiveSignal(signal, tier, 3);
    if (perceived) {
      console.log(`  ${tier}:`);
      console.log(`    Perceived: +${perceived.perceivedValue.toFixed(1)}%`);
      console.log(`    Confidence: ${(perceived.confidence * 100).toFixed(0)}%`);
      console.log(`    Misinformation: ${perceived.isMisinformation ? 'YES' : 'NO'}`);
    } else {
      console.log(`  ${tier}: [NOT YET VISIBLE]`);
    }
  }
  console.log('');
  
  console.log('═'.repeat(60));
  console.log('PROFESSIONAL VS RETAIL EDGE');
  console.log('═'.repeat(60));
  console.log('');
  
  const professional = createPlayerInfoState('PRO-001', 'PROFESSIONAL');
  const retail = createPlayerInfoState('RETAIL-001', 'RETAIL');
  
  const edgeAnalysis = analyzeEdge(professional, retail);
  
  console.log('[PROFESSIONAL]');
  console.log(`  Information edge: +${professional.informationEdge.toFixed(0)}`);
  console.log('');
  console.log('[RETAIL]');
  console.log(`  Information edge: ${retail.informationEdge.toFixed(0)}`);
  console.log('');
  console.log('[EDGE ANALYSIS]');
  console.log(`  Timing advantage: ${edgeAnalysis.timingAdvantage} ticks`);
  console.log(`  Accuracy gap: ${(edgeAnalysis.accuracyGap * 100).toFixed(0)}%`);
  console.log(`  Expected outperformance: +${edgeAnalysis.expectedOutperformance.toFixed(0)} points`);
  console.log('');
  
  console.log('═'.repeat(60));
  console.log('REPUTATION TRACKING');
  console.log('═'.repeat(60));
  console.log('');
  
  let player = createPlayerInfoState('TEST-001', 'PROFESSIONAL');
  console.log(`[INITIAL] Reputation: ${player.reputation}`);
  
  const correctPrediction: Prediction = {
    id: 'PRED-001',
    playerId: 'TEST-001',
    exposureId: 'SPIDERMAN',
    direction: 'UP',
    magnitude: 5,
    confidence: 0.8,
    madeAtTick: 0,
    resolvesAtTick: 5,
    resolved: false,
    wasCorrect: null
  };
  
  player = resolvePrediction(correctPrediction, 6, player);
  console.log(`[CORRECT PREDICTION] Reputation: ${player.reputation.toFixed(0)}`);
  
  const wrongPrediction: Prediction = {
    id: 'PRED-002',
    playerId: 'TEST-001',
    exposureId: 'SPIDERMAN',
    direction: 'UP',
    magnitude: 10,
    confidence: 0.9,
    madeAtTick: 5,
    resolvesAtTick: 10,
    resolved: false,
    wasCorrect: null
  };
  
  player = resolvePrediction(wrongPrediction, -8, player);
  console.log(`[WRONG PREDICTION] Reputation: ${player.reputation.toFixed(0)}`);
  console.log('');
  
  console.log('[REPUTATION RULES]');
  console.log(`  Correct: +${INFO_PARAMS.REPUTATION_GAIN_CORRECT} × confidence`);
  console.log(`  Wrong: -${INFO_PARAMS.REPUTATION_LOSS_WRONG} × confidence`);
  console.log('');
  
  console.log('════════════════════════════════════════════════════════════');
  console.log('PHASE 16 COMPLETE');
  console.log('════════════════════════════════════════════════════════════');
  console.log('');
  console.log('[WHAT PHASE 16 ADDS]');
  console.log('  ✓ Delayed information (not everyone sees news at once)');
  console.log('  ✓ Partial signals (incomplete data)');
  console.log('  ✓ Confidence-weighted misinformation');
  console.log('  ✓ Reputation effects for accuracy');
  console.log('');
  console.log('[WHY THIS MATTERS]');
  console.log('  Why professionals beat amateurs');
  console.log('  Why timing beats insight');
  console.log('  Why certainty is usually fake');
  console.log('');
}

runPhase16Test().catch(console.error);
