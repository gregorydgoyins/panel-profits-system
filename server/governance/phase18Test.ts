/**
 * PHASE 18 TEST — EXIT / CLOSURE
 * 
 * "When is it over?"
 * Most systems never answer this.
 */

import {
  PHASE_18_ENABLED,
  EXIT_PARAMS,
  ExitType,
  ExitRequest,
  FinalStats,
  validateExit,
  processExit,
  createArchive,
  addToArchive,
  checkFinality
} from './phase18Exit';

async function runPhase18Test(): Promise<void> {
  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║  PHASE 18 — EXIT / CLOSURE                                   ║');
  console.log('║  "When is it over?"                                          ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  console.log('');
  
  if (!PHASE_18_ENABLED) {
    console.log('[ERROR] Phase 18 disabled.');
    return;
  }
  
  console.log('═'.repeat(60));
  console.log('EXIT TYPES');
  console.log('═'.repeat(60));
  console.log('');
  
  const exitTypes: ExitType[] = ['GRACEFUL_RETIREMENT', 'FORCED_EXIT', 'CAPITAL_EXTRACTION', 'LEGACY_TRANSFER', 'ARCHIVE_ONLY'];
  
  for (const type of exitTypes) {
    console.log(`[${type}]`);
    switch (type) {
      case 'GRACEFUL_RETIREMENT':
        console.log(`  Min ticks: ${EXIT_PARAMS.GRACEFUL_EXIT_MIN_TICKS}`);
        console.log(`  Bonus: +${EXIT_PARAMS.GRACEFUL_EXIT_BONUS}%`);
        break;
      case 'CAPITAL_EXTRACTION':
        console.log(`  Tax: ${EXIT_PARAMS.EXTRACTION_TAX_RATE}%`);
        console.log(`  Min amount: $${EXIT_PARAMS.EXTRACTION_MIN_AMOUNT}`);
        console.log(`  Cooldown: ${EXIT_PARAMS.EXTRACTION_COOLDOWN_TICKS} ticks`);
        break;
      case 'LEGACY_TRANSFER':
        console.log(`  Tax: ${EXIT_PARAMS.LEGACY_TRANSFER_TAX}%`);
        console.log(`  Min reputation: ${EXIT_PARAMS.LEGACY_MIN_REPUTATION}`);
        break;
      case 'FORCED_EXIT':
        console.log('  No bonus, standard taxes apply');
        break;
      case 'ARCHIVE_ONLY':
        console.log('  No capital returned');
        console.log(`  Retention: ${EXIT_PARAMS.ARCHIVE_RETENTION_DAYS} days`);
        break;
    }
    console.log('');
  }
  
  console.log('═'.repeat(60));
  console.log('GRACEFUL RETIREMENT');
  console.log('═'.repeat(60));
  console.log('');
  
  const gracefulRequest: ExitRequest = {
    id: 'EXIT-001',
    playerId: 'PLAYER-001',
    type: 'GRACEFUL_RETIREMENT',
    requestedAt: new Date(),
    amount: null,
    recipientId: null,
    reason: 'Achieved financial goals'
  };
  
  const stats: FinalStats = {
    ticksPlayed: 500,
    totalTrades: 150,
    lifetimePnL: 45000,
    peakValue: 160000,
    finalValue: 145000,
    winRate: 0.58,
    maxDrawdown: 18,
    scarsReceived: 2,
    liquidationsForced: 1,
    achievementsEarned: 8
  };
  
  const validation = validateExit(gracefulRequest, 145000, 500, 75, null, 500);
  
  console.log('[VALIDATION]');
  console.log(`  Valid: ${validation.valid ? 'YES' : 'NO'}`);
  console.log(`  Estimated net value: $${validation.estimatedNetValue.toLocaleString()}`);
  if (validation.warnings.length > 0) {
    console.log(`  Warnings: ${validation.warnings.join(', ')}`);
  }
  console.log('');
  
  const exitResult = processExit(gracefulRequest, 145000, 500, stats);
  
  console.log('[EXIT RESULT]');
  console.log(`  Status: ${exitResult.status}`);
  console.log(`  Gross value: $${exitResult.grossValue.toLocaleString()}`);
  console.log(`  Bonus earned: $${exitResult.bonusEarned.toLocaleString()}`);
  console.log(`  Taxes paid: $${exitResult.taxesPaid.toLocaleString()}`);
  console.log(`  Net value: $${exitResult.netValue.toLocaleString()}`);
  console.log('');
  
  console.log('═'.repeat(60));
  console.log('LEGACY RECORD');
  console.log('═'.repeat(60));
  console.log('');
  
  if (exitResult.legacyRecord) {
    const legacy = exitResult.legacyRecord;
    console.log(`[${legacy.displayName}]`);
    console.log(`  Legacy tier: ${legacy.legacyTier}`);
    console.log(`  Epitaph: "${legacy.epitaph}"`);
    console.log(`  Memorable trades: ${legacy.memorableTradesCount}`);
    console.log(`  Expires: ${legacy.expiresAt ? legacy.expiresAt.toDateString() : 'NEVER (IMMORTAL)'}`);
  }
  console.log('');
  
  console.log('═'.repeat(60));
  console.log('ARCHIVE');
  console.log('═'.repeat(60));
  console.log('');
  
  let archive = createArchive();
  if (exitResult.legacyRecord) {
    archive = addToArchive(archive, exitResult.legacyRecord);
  }
  
  console.log('[ARCHIVE STATUS]');
  console.log(`  Total archived: ${archive.totalPlayersArchived}`);
  console.log(`  Immortal: ${archive.immortalCount}`);
  console.log(`  Legendary: ${archive.legendaryCount}`);
  console.log('');
  
  console.log('═'.repeat(60));
  console.log('FINALITY CHECK');
  console.log('═'.repeat(60));
  console.log('');
  
  const finality = checkFinality(exitResult);
  
  console.log('[FINALITY]');
  console.log(`  Can reset: ${finality.canReset}`);
  console.log(`  Can undo: ${finality.canUndo}`);
  console.log(`  Reason: ${finality.reason}`);
  console.log('');
  
  console.log('════════════════════════════════════════════════════════════');
  console.log('PHASE 18 COMPLETE');
  console.log('════════════════════════════════════════════════════════════');
  console.log('');
  console.log('[WHAT PHASE 18 ADDS]');
  console.log('  ✓ Retirement');
  console.log('  ✓ Capital extraction');
  console.log('  ✓ System exit');
  console.log('  ✓ Historical archiving');
  console.log('  ✓ No-reset finality');
  console.log('');
  console.log('[THE ANSWER]');
  console.log('  "When is it over?"');
  console.log('  When you choose—or when the market chooses for you.');
  console.log('');
  console.log('[WHY THIS MATTERS]');
  console.log('  This is the phase that prevents addiction.');
  console.log('  Every game needs an ending.');
  console.log('');
  
  console.log('════════════════════════════════════════════════════════════');
  console.log('ALL PHASES COMPLETE (7 → 18)');
  console.log('════════════════════════════════════════════════════════════');
  console.log('');
  console.log('[PHASE SUMMARY]');
  console.log('  7:  Permissioned Motion (temporary modifiers)');
  console.log('  8:  Memory Without Narrative (statistical bias)');
  console.log('  9:  Permanent Scars (irreversible damage)');
  console.log('  10: Foreign Universe Containers (external IPs)');
  console.log('  11: Foreign Universe Seeding (creator capital)');
  console.log('  12: Character Emergence (derivatives of creators)');
  console.log('  13: Bridge Law (taxed cross-universe connections)');
  console.log('  14: Constraint Schema (portfolio limits, liquidation)');
  console.log('  15: Market Ecology (crowding, slippage, cascades)');
  console.log('  16: Information Asymmetry (delayed/partial signals)');
  console.log('  17: Career Mode (reputation, track records)');
  console.log('  18: Exit / Closure (retirement, finality)');
  console.log('');
  console.log('[THE SYSTEM IS COMPLETE]');
  console.log('  It can create, move, damage, and connect value.');
  console.log('  It can punish bad allocation.');
  console.log('  It can tell stories about players.');
  console.log('  And it knows when to end.');
  console.log('');
}

runPhase18Test().catch(console.error);
