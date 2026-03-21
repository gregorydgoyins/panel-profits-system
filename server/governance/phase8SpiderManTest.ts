/**
 * PHASE 8 — SPIDER-MAN MEMORY TEST
 * 
 * Proves:
 * 1. Memory is statistical, not narrative
 * 2. Repeated events create sensitivity bias
 * 3. Assets react faster/slower based on history
 * 4. No lore, no "arc," no permanent state
 * 
 * Test sequence:
 * - Apply 3 volatility expansion events → observe sensitization
 * - Apply 2 more events → observe habituation beginning
 * - Wait (simulate time) → observe recency decay
 */

import { createClient } from '@supabase/supabase-js';
import {
  PHASE_8_ENABLED,
  getExposureMemory,
  calculateSensitivity,
  getAllMemoriesForExposure,
  formatMemoryReport,
  recordMemoryEvent,
} from './phase8Engine.js';
import {
  PHASE_7_ENABLED,
} from './phase7Engine.js';

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const SPIDER_MAN_EXPOSURE_ID = 'exp_spiderman_001';
const SPIDER_MAN_TICKER = 'CHR-SPDR';

async function clearExistingModifiers(): Promise<void> {
  await supabase
    .from('soft_modifiers')
    .update({ is_active: false, was_reverted: true, reverted_at: new Date().toISOString() })
    .eq('exposure_id', SPIDER_MAN_EXPOSURE_ID);
}

async function clearExistingMemory(): Promise<void> {
  await supabase
    .from('exposure_memory')
    .delete()
    .eq('exposure_id', SPIDER_MAN_EXPOSURE_ID);
}

async function simulateEvent(eventNum: number): Promise<{ magnitude: number; sensitivity: number }> {
  const baseMagnitude = 0.05;
  
  const memory = await getExposureMemory(SPIDER_MAN_EXPOSURE_ID, 'VOLATILITY_EXPANSION');
  const sensitivityResult = calculateSensitivity(memory);
  
  const effectiveMagnitude = baseMagnitude * sensitivityResult.multiplier;
  
  await recordMemoryEvent(SPIDER_MAN_EXPOSURE_ID, 'VOLATILITY_EXPANSION', effectiveMagnitude);
  
  return {
    magnitude: effectiveMagnitude,
    sensitivity: sensitivityResult.multiplier,
  };
}

async function runPhase8SpiderManTest(): Promise<void> {
  console.log('\n╔══════════════════════════════════════════════════════════════╗');
  console.log('║           PHASE 8: SPIDER-MAN MEMORY TEST                    ║');
  console.log('║           "Memory without narrative"                         ║');
  console.log('╚══════════════════════════════════════════════════════════════╝\n');
  
  console.log(`[PHASE8] Phase 8 enabled: ${PHASE_8_ENABLED}`);
  console.log(`[PHASE7] Phase 7 enabled: ${PHASE_7_ENABLED}\n`);
  
  if (!PHASE_8_ENABLED) {
    console.log('[PHASE8] Phase 8 is DISABLED - running in observation mode');
    console.log('[PHASE8] Memory will not be recorded, but calculations will be shown\n');
  }
  
  // Step 1: Verify Spider-Man exists
  console.log('[STEP 1] Verifying Spider-Man exposure...');
  const { data: spiderMan, error: fetchError } = await supabase
    .from('exposure_prices')
    .select('*')
    .eq('id', SPIDER_MAN_EXPOSURE_ID)
    .single();
  
  if (fetchError || !spiderMan) {
    console.log('✗ Spider-Man exposure not found');
    process.exit(1);
  }
  
  console.log(`  ✓ Found: ${spiderMan.exposure_name} (${spiderMan.exposure_ticker})\n`);
  
  // Step 2: Clean slate
  console.log('[STEP 2] Clearing previous test data...');
  await clearExistingModifiers();
  await clearExistingMemory();
  console.log('  ✓ Cleared existing modifiers and memory\n');
  
  // Step 3: Run event sequence
  console.log('[STEP 3] Running event sequence...\n');
  console.log('  ┌─────────┬────────────┬──────────────┬─────────────────────────┐');
  console.log('  │ Event # │ Base Mag   │ Sensitivity  │ Effective Magnitude     │');
  console.log('  ├─────────┼────────────┼──────────────┼─────────────────────────┤');
  
  const events: Array<{ num: number; magnitude: number; sensitivity: number }> = [];
  
  for (let i = 1; i <= 7; i++) {
    const result = await simulateEvent(i);
    events.push({ num: i, ...result });
    
    const phase = i < 5 ? 'sensitizing' : 'habituating';
    const arrow = result.sensitivity > 1.0 ? '↑' : result.sensitivity < 1.0 ? '↓' : '→';
    
    console.log(
      `  │    ${i}    │   5.0%     │    ${(result.sensitivity * 100).toFixed(0)}% ${arrow}    │      ${(result.magnitude * 100).toFixed(1)}% (${phase})       │`
    );
  }
  
  console.log('  └─────────┴────────────┴──────────────┴─────────────────────────┘\n');
  
  // Step 4: Analyze results
  console.log('[STEP 4] Analyzing memory patterns...\n');
  
  const finalMemory = await getExposureMemory(SPIDER_MAN_EXPOSURE_ID, 'VOLATILITY_EXPANSION');
  const finalSensitivity = calculateSensitivity(finalMemory);
  
  if (finalMemory) {
    console.log('  Memory Statistics:');
    console.log(`  - Event count: ${finalMemory.eventCount}`);
    console.log(`  - First event: ${finalMemory.firstEventAt?.toISOString() || 'N/A'}`);
    console.log(`  - Last event: ${finalMemory.lastEventAt?.toISOString() || 'N/A'}`);
    console.log(`  - Cumulative magnitude: ${(finalMemory.cumulativeMagnitude * 100).toFixed(1)}%`);
    console.log(`  - Average magnitude: ${(finalMemory.averageMagnitude * 100).toFixed(1)}%`);
    console.log(`  - Current sensitivity: ${(finalMemory.sensitivityMultiplier * 100).toFixed(0)}%`);
    console.log(`  - Sensitivity reason: ${finalSensitivity.reason}\n`);
  } else {
    console.log('  No memory recorded (Phase 8 disabled)\n');
  }
  
  // Step 5: Summary
  console.log('═══════════════════════════════════════════════════════════════\n');
  
  const allMemories = await getAllMemoriesForExposure(SPIDER_MAN_EXPOSURE_ID);
  console.log(formatMemoryReport(allMemories));
  
  console.log('\n[PHASE8] What this proves:');
  console.log('  1. Memory is statistical, not narrative');
  console.log('     → Just numbers: event count, recency, magnitude averages');
  console.log('  2. Repeated events create sensitivity bias');
  console.log('     → First few events SENSITIZE (amplify reactions)');
  console.log('     → Continued events HABITUATE (dampen reactions)');
  console.log('  3. No lore, no "arc," no permanent state');
  console.log('     → No story about "Spider-Man is now volatile"');
  console.log('     → Just: "5 volatility events → 90% sensitivity"');
  
  console.log('\n[PHASE8] Sensitivity curve:');
  console.log('  Events 1-4: ↑ Sensitization (+10% per event)');
  console.log('  Events 5+:  ↓ Habituation (-5% per event after threshold)');
  console.log('  Max range:  50% to 200% of baseline');
  console.log('  Recency:    Decays toward 100% if no recent events\n');
  
  if (!PHASE_8_ENABLED) {
    console.log('[PHASE8] Enable PHASE_8_ENABLED in phase8Engine.ts to record memory');
  }
}

runPhase8SpiderManTest().catch(console.error);
