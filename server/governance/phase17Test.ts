/**
 * PHASE 17 TEST — CAREER MODE / LEGACY
 * 
 * "This is where the system starts telling stories about players."
 */

import {
  PHASE_17_ENABLED,
  CAREER_PARAMS,
  CareerState,
  TradeRecord,
  createPlayerCareer,
  recordTrade,
  updateCareerState,
  analyzeSurvivorBias,
  generateLeaderboard
} from './phase17CareerMode';

async function runPhase17Test(): Promise<void> {
  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║  PHASE 17 — CAREER MODE / LEGACY                             ║');
  console.log('║  "The system starts telling stories about players."          ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  console.log('');
  
  if (!PHASE_17_ENABLED) {
    console.log('[ERROR] Phase 17 disabled.');
    return;
  }
  
  console.log('═'.repeat(60));
  console.log('CAREER STATES');
  console.log('═'.repeat(60));
  console.log('');
  
  const states: CareerState[] = ['NASCENT', 'EMERGING', 'ESTABLISHED', 'ELITE', 'LEGENDARY', 'DECLINING', 'BLOWN_UP', 'RETIRED'];
  
  console.log('Career progression:');
  console.log(`  NASCENT → EMERGING (${CAREER_PARAMS.EMERGING_THRESHOLD} ticks)`);
  console.log(`  EMERGING → ESTABLISHED (${CAREER_PARAMS.ESTABLISHED_THRESHOLD} ticks + profit)`);
  console.log(`  ESTABLISHED → ELITE (${CAREER_PARAMS.ELITE_THRESHOLD} ticks + 55% win rate)`);
  console.log(`  ELITE → LEGENDARY (${CAREER_PARAMS.LEGENDARY_THRESHOLD} ticks + 60% win rate)`);
  console.log('');
  console.log('Blowup triggers:');
  console.log(`  Drawdown > ${CAREER_PARAMS.BLOWUP_DRAWDOWN_THRESHOLD}%`);
  console.log(`  Consecutive losses > ${CAREER_PARAMS.BLOWUP_CONSECUTIVE_LOSSES}`);
  console.log('');
  
  console.log('═'.repeat(60));
  console.log('CAREER SIMULATION');
  console.log('═'.repeat(60));
  console.log('');
  
  let career = createPlayerCareer('PLAYER-001', 'The Collector', 100000);
  
  console.log(`[CREATED] ${career.displayName}`);
  console.log(`  State: ${career.state}`);
  console.log(`  Value: $${career.currentValue.toLocaleString()}`);
  console.log('');
  
  const trades: TradeRecord[] = [
    { id: 'T1', exposureId: 'SM', exposureName: 'Spider-Man', entryPrice: 100, exitPrice: 115, entryTick: 1, exitTick: 10, pnl: 1500, pnlPercent: 15, wasForced: false, scarIncurred: false },
    { id: 'T2', exposureId: 'BM', exposureName: 'Batman', entryPrice: 80, exitPrice: 88, entryTick: 11, exitTick: 20, pnl: 800, pnlPercent: 10, wasForced: false, scarIncurred: false },
    { id: 'T3', exposureId: 'XM', exposureName: 'X-Men', entryPrice: 50, exitPrice: 45, entryTick: 21, exitTick: 30, pnl: -500, pnlPercent: -10, wasForced: false, scarIncurred: false },
    { id: 'T4', exposureId: 'AV', exposureName: 'Avengers', entryPrice: 120, exitPrice: 140, entryTick: 31, exitTick: 40, pnl: 2000, pnlPercent: 16.7, wasForced: false, scarIncurred: false },
    { id: 'T5', exposureId: 'SG', exposureName: 'Saga', entryPrice: 30, exitPrice: 25, entryTick: 41, exitTick: 50, pnl: -500, pnlPercent: -16.7, wasForced: true, scarIncurred: true }
  ];
  
  for (const trade of trades) {
    career = recordTrade(career, trade);
    const pnlStr = trade.pnl >= 0 ? `+$${trade.pnl}` : `-$${Math.abs(trade.pnl)}`;
    console.log(`[TRADE] ${trade.exposureName}: ${pnlStr}${trade.wasForced ? ' (FORCED)' : ''}`);
  }
  console.log('');
  
  console.log('[CAREER AFTER TRADES]');
  console.log(`  State: ${career.state}`);
  console.log(`  Lifetime P&L: $${career.lifetimePnL.toLocaleString()}`);
  console.log(`  Win rate: ${(career.metrics.winRate * 100).toFixed(0)}%`);
  console.log(`  Max drawdown: ${career.metrics.maxDrawdown.toFixed(1)}%`);
  console.log(`  Scars: ${career.scarsReceived}`);
  console.log(`  Forced liquidations: ${career.liquidationsForced}`);
  console.log('');
  
  console.log('═'.repeat(60));
  console.log('SURVIVOR BIAS ANALYSIS');
  console.log('═'.repeat(60));
  console.log('');
  
  const careers = [
    career,
    { ...createPlayerCareer('P2', 'Winner', 100000), state: 'ELITE' as CareerState, lifetimePnL: 50000 },
    { ...createPlayerCareer('P3', 'Loser', 100000), state: 'BLOWN_UP' as CareerState, lifetimePnL: -80000 },
    { ...createPlayerCareer('P4', 'Retired', 100000), state: 'RETIRED' as CareerState, lifetimePnL: 10000 },
    { ...createPlayerCareer('P5', 'Survivor', 100000), state: 'ESTABLISHED' as CareerState, lifetimePnL: 25000 }
  ];
  
  const bias = analyzeSurvivorBias(careers);
  
  console.log('[POPULATION]');
  console.log(`  Total players: ${bias.totalPlayersStarted}`);
  console.log(`  Active: ${bias.playersActive}`);
  console.log(`  Blown up: ${bias.playersBlownUp}`);
  console.log(`  Retired: ${bias.playersRetired}`);
  console.log('');
  console.log('[SURVIVOR BIAS]');
  console.log(`  Survivorship rate: ${(bias.survivorshipRate * 100).toFixed(0)}%`);
  console.log(`  Avg survivor return: $${bias.averageSurvivorReturn.toLocaleString()}`);
  console.log(`  Avg non-survivor return: $${bias.averageNonSurvivorReturn.toLocaleString()}`);
  console.log(`  Bias amount: $${bias.biasAmount.toLocaleString()}`);
  console.log('');
  console.log('[THE LESSON]');
  console.log('  The leaderboard only shows survivors.');
  console.log('  The dead don\'t get to tell their story.');
  console.log('');
  
  console.log('═'.repeat(60));
  console.log('LEADERBOARD');
  console.log('═'.repeat(60));
  console.log('');
  
  const leaderboard = generateLeaderboard(careers, false);
  
  console.log('┌──────┬────────────────┬────────────┬──────────┐');
  console.log('│ Rank │     Name       │   P&L      │ Win Rate │');
  console.log('├──────┼────────────────┼────────────┼──────────┤');
  
  for (const entry of leaderboard) {
    const pnl = entry.lifetimePnL >= 0 ? `+$${entry.lifetimePnL.toLocaleString()}` : `-$${Math.abs(entry.lifetimePnL).toLocaleString()}`;
    console.log(`│  ${entry.rank.toString().padStart(2)}  │ ${entry.displayName.padEnd(14)} │ ${pnl.padStart(10)} │   ${(entry.winRate * 100).toFixed(0).padStart(3)}%  │`);
  }
  console.log('└──────┴────────────────┴────────────┴──────────┘');
  console.log('');
  console.log('(Blown-up players excluded from default view)');
  console.log('');
  
  console.log('════════════════════════════════════════════════════════════');
  console.log('PHASE 17 COMPLETE');
  console.log('════════════════════════════════════════════════════════════');
  console.log('');
  console.log('[WHAT PHASE 17 ADDS]');
  console.log('  ✓ Player reputation');
  console.log('  ✓ Track records');
  console.log('  ✓ Long-term consequences');
  console.log('  ✓ "Blown-up fund" states');
  console.log('  ✓ Survivor bias');
  console.log('');
}

runPhase17Test().catch(console.error);
