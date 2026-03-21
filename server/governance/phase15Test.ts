/**
 * PHASE 15 TEST — MARKET ECOLOGY
 * 
 * "I was right" still loses to "Everyone tried to sell at once."
 */

import {
  PHASE_15_ENABLED,
  LIQUIDITY_PARAMS,
  LiquidityState,
  createOrderBook,
  analyzeCrowding,
  calculateSlippage,
  simulateExitCascade,
  calculateStressedPrice,
  analyzeMarket
} from './phase15MarketEcology';

async function runPhase15Test(): Promise<void> {
  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║  PHASE 15 — MARKET ECOLOGY                                   ║');
  console.log('║  "I was right" still loses to "Everyone sold at once."       ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  console.log('');
  
  if (!PHASE_15_ENABLED) {
    console.log('[ERROR] Phase 15 disabled.');
    return;
  }
  
  console.log('═'.repeat(60));
  console.log('LIQUIDITY STATES');
  console.log('═'.repeat(60));
  console.log('');
  
  const states: LiquidityState[] = ['DEEP', 'NORMAL', 'THIN', 'STRESSED', 'LOCKED'];
  
  console.log('┌────────────┬──────────┬─────────────┐');
  console.log('│   State    │  Spread  │  Slippage   │');
  console.log('├────────────┼──────────┼─────────────┤');
  
  for (const state of states) {
    const book = createOrderBook('TEST', 100, state);
    console.log(`│ ${state.padEnd(10)} │  ${book.spread.toFixed(1).padStart(4)}%  │    ${getSlippage(state).toFixed(1).padStart(4)}%    │`);
  }
  console.log('└────────────┴──────────┴─────────────┘');
  console.log('');
  
  console.log('═'.repeat(60));
  console.log('CROWDING ANALYSIS');
  console.log('═'.repeat(60));
  console.log('');
  
  const crowdingTests = [
    { holders: 2, weight: 30 },
    { holders: 5, weight: 60 },
    { holders: 10, weight: 120 },
    { holders: 15, weight: 180 }
  ];
  
  for (const test of crowdingTests) {
    const analysis = analyzeCrowding('SPIDERMAN', test.holders, test.weight);
    console.log(`[${test.holders} holders, ${test.weight}% aggregate]`);
    console.log(`  Level: ${analysis.crowdingLevel}`);
    console.log(`  Slippage multiplier: ${analysis.slippageMultiplier.toFixed(2)}×`);
    console.log(`  Exit risk: ${(analysis.exitRisk * 100).toFixed(0)}%`);
    console.log('');
  }
  
  console.log('═'.repeat(60));
  console.log('EXIT CASCADE SIMULATION');
  console.log('═'.repeat(60));
  console.log('');
  
  const positions = new Map<string, number>();
  positions.set('PLAYER-A', 25);
  positions.set('PLAYER-B', 18);
  positions.set('PLAYER-C', 15);
  positions.set('PLAYER-D', 12);
  positions.set('PLAYER-E', 10);
  
  console.log('[INITIAL STATE]');
  console.log('  5 players holding Spider-Man');
  console.log('  Aggregate weight: 80%');
  console.log('  Liquidity: NORMAL');
  console.log('');
  
  console.log('[TRIGGER] Player-A exits first');
  console.log('');
  
  const cascade = simulateExitCascade('SPIDERMAN', 'PLAYER-A', positions, 'NORMAL');
  
  console.log('[CASCADE EVENTS]');
  for (const event of cascade.events) {
    console.log(`  Tick ${event.tick}: ${event.sellers.join(', ')} sell`);
    console.log(`    Price impact: -${event.priceImpact.toFixed(1)}%`);
    console.log(`    Liquidity → ${event.liquidityStateAfter}`);
  }
  console.log('');
  
  console.log('[CASCADE RESULT]');
  console.log(`  Initial state: ${cascade.initialState}`);
  console.log(`  Final state: ${cascade.finalState}`);
  console.log(`  Total price impact: -${cascade.totalPriceImpact.toFixed(1)}%`);
  console.log(`  Cascade depth: ${cascade.cascadeDepth} ticks`);
  console.log('');
  
  console.log('═'.repeat(60));
  console.log('STRESSED PRICE DISCOVERY');
  console.log('═'.repeat(60));
  console.log('');
  
  const crowding = analyzeCrowding('SPIDERMAN', 10, 100);
  const stressedPrice = calculateStressedPrice(100, 'STRESSED', crowding, cascade);
  
  console.log(`[FAIR VALUE] $${stressedPrice.fairValue.toFixed(2)}`);
  console.log(`[STRESSED PRICE] $${stressedPrice.stressedPrice.toFixed(2)}`);
  console.log(`[DISCOUNT] -${stressedPrice.discount.toFixed(1)}%`);
  console.log(`[RECOVERY TIME] ~${stressedPrice.recoveryTimeEstimate} days`);
  console.log(`[BID COLLAPSE RISK] ${stressedPrice.bidCollapseRisk ? 'YES' : 'NO'}`);
  console.log('');
  
  console.log('════════════════════════════════════════════════════════════');
  console.log('PHASE 15 COMPLETE');
  console.log('════════════════════════════════════════════════════════════');
  console.log('');
  console.log('[WHAT PHASE 15 ADDS]');
  console.log('  ✓ Crowding effects (too many in same position)');
  console.log('  ✓ Liquidity pools (thin vs thick markets)');
  console.log('  ✓ Price discovery under stress (slippage, bid collapse)');
  console.log('  ✓ Exit cascades and momentum');
  console.log('');
  console.log('[THE LESSON]');
  console.log('  "Being right" loses to "everyone sold at once."');
  console.log('');
}

function getSlippage(state: LiquidityState): number {
  switch (state) {
    case 'DEEP': return LIQUIDITY_PARAMS.DEEP_SLIPPAGE;
    case 'NORMAL': return LIQUIDITY_PARAMS.NORMAL_SLIPPAGE;
    case 'THIN': return LIQUIDITY_PARAMS.THIN_SLIPPAGE;
    case 'STRESSED': return LIQUIDITY_PARAMS.STRESSED_SLIPPAGE;
    case 'LOCKED': return LIQUIDITY_PARAMS.LOCKED_SLIPPAGE;
  }
}

runPhase15Test().catch(console.error);
