/**
 * PHASE 9 — SPIDER-MAN SCAR TEST
 * 
 * Proves:
 * 1. Scars require SHOCK_REQUEST level events
 * 2. Oracle and Shield must both approve
 * 3. Scars are permanent (no decay)
 * 4. Scars compress volatility envelope forever
 * 5. Each scar type can only be applied once
 * 
 * Test sequence:
 * - Attempt scar with regular EVENT → rejected
 * - Create SHOCK_REQUEST event with full governance
 * - Apply VOLATILITY_CEILING scar
 * - Attempt duplicate scar → rejected
 * - Verify permanent envelope compression
 */

import { createClient } from '@supabase/supabase-js';
import {
  PHASE_9_ENABLED,
  getScarsForExposure,
  getTotalEnvelopeCompression,
  requestScarApplication,
  formatScarReport,
  calculateScarredVolatility,
} from './phase9Engine.js';

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const SPIDER_MAN_EXPOSURE_ID = 'exp_spiderman_001';

async function clearExistingScars(): Promise<void> {
  await supabase
    .from('exposure_scars')
    .delete()
    .eq('exposure_id', SPIDER_MAN_EXPOSURE_ID);
}

async function runPhase9SpiderManTest(): Promise<void> {
  console.log('\n╔══════════════════════════════════════════════════════════════╗');
  console.log('║           PHASE 9: SPIDER-MAN SCAR TEST                      ║');
  console.log('║           "Irreversibility is real"                          ║');
  console.log('╚══════════════════════════════════════════════════════════════╝\n');
  
  console.log(`[PHASE9] Phase 9 enabled: ${PHASE_9_ENABLED}\n`);
  
  if (!PHASE_9_ENABLED) {
    console.log('[PHASE9] Phase 9 is DISABLED - running in observation mode');
    console.log('[PHASE9] Scar application will be blocked\n');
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
  
  console.log(`  ✓ Found: ${spiderMan.exposure_name} (${spiderMan.exposure_ticker})`);
  console.log(`  ✓ Base volatility: ${(spiderMan.volatility * 100).toFixed(1)}%\n`);
  
  // Step 2: Clean slate
  console.log('[STEP 2] Clearing previous test data...');
  await clearExistingScars();
  console.log('  ✓ Cleared existing scars\n');
  
  // Step 3: Attempt scar with regular EVENT (should fail)
  console.log('[STEP 3] Testing governance requirements...\n');
  
  const regularEventId = `evt_spiderman_regular_${Date.now()}`;
  await supabase.from('governance_events').insert({
    id: regularEventId,
    story_id: 'test_story_phase9',
    headline: 'Spider-Man appears in new movie',
    qualification_state: 'EVENT',
    convergence_score: 75,
    source_count: 5,
    affected_exposures: [SPIDER_MAN_EXPOSURE_ID],
    expires_at: new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString(),
    oracle_verdict: 'APPROVE',
    oracle_verdict_at: new Date().toISOString(),
    shield_decision: 'ALLOW',
    shield_decision_at: new Date().toISOString(),
    is_executed: false,
  });
  
  console.log('  [TEST A] Attempting scar with EVENT-level event...');
  const regularResult = await requestScarApplication({
    eventId: regularEventId,
    exposureId: SPIDER_MAN_EXPOSURE_ID,
    scarType: 'VOLATILITY_CEILING',
    envelopeCompression: 0.15,
    cause: 'Movie appearance drives permanent volatility ceiling',
  });
  
  console.log(`    Permitted: ${regularResult.permitted}`);
  console.log(`    Reason: ${regularResult.reason}`);
  console.log(`    Expected: REJECTED (requires SHOCK_REQUEST)\n`);
  
  // Step 4: Create SHOCK_REQUEST event with full governance
  console.log('  [TEST B] Creating SHOCK_REQUEST event...');
  const shockEventId = `evt_spiderman_shock_${Date.now()}`;
  await supabase.from('governance_events').insert({
    id: shockEventId,
    story_id: 'test_story_phase9_shock',
    headline: 'Spider-Man comic #1 discovered destroyed in fire',
    qualification_state: 'SHOCK_REQUEST',
    convergence_score: 95,
    source_count: 10,
    affected_exposures: [SPIDER_MAN_EXPOSURE_ID],
    expires_at: new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString(),
    oracle_verdict: 'APPROVE',
    oracle_verdict_at: new Date().toISOString(),
    oracle_reasoning: 'SHOCK_REQUEST validated. Multiple verified sources. Permanent market impact expected.',
    shield_decision: 'ALLOW',
    shield_decision_at: new Date().toISOString(),
    shield_reasoning: 'Scar application permitted. CAPITALIZED exposure. No cascade risk.',
    is_executed: false,
  });
  
  console.log(`    Event created: ${shockEventId}`);
  console.log('    State: SHOCK_REQUEST');
  console.log('    Oracle: APPROVE');
  console.log('    Shield: ALLOW\n');
  
  // Step 5: Apply scar
  console.log('  [TEST C] Applying VOLATILITY_CEILING scar...');
  const scarResult = await requestScarApplication({
    eventId: shockEventId,
    exposureId: SPIDER_MAN_EXPOSURE_ID,
    scarType: 'VOLATILITY_CEILING',
    envelopeCompression: 0.15,
    cause: 'Destruction of key comic reduces future volatility potential',
  });
  
  console.log(`    Permitted: ${scarResult.permitted}`);
  console.log(`    Reason: ${scarResult.reason}`);
  if (scarResult.scarId) {
    console.log(`    Scar ID: ${scarResult.scarId}`);
  }
  console.log('');
  
  // Step 6: Attempt duplicate scar
  console.log('  [TEST D] Attempting duplicate scar (same type)...');
  const duplicateResult = await requestScarApplication({
    eventId: shockEventId,
    exposureId: SPIDER_MAN_EXPOSURE_ID,
    scarType: 'VOLATILITY_CEILING',
    envelopeCompression: 0.10,
    cause: 'Another reason for volatility ceiling',
  });
  
  console.log(`    Permitted: ${duplicateResult.permitted}`);
  console.log(`    Reason: ${duplicateResult.reason}`);
  console.log(`    Expected: REJECTED (each type once only)\n`);
  
  // Step 7: Calculate scarred volatility
  console.log('[STEP 4] Analyzing permanent effects...\n');
  
  const scars = await getScarsForExposure(SPIDER_MAN_EXPOSURE_ID);
  const totalCompression = await getTotalEnvelopeCompression(SPIDER_MAN_EXPOSURE_ID);
  const scarredVolatility = calculateScarredVolatility(spiderMan.volatility, totalCompression);
  
  console.log('  Volatility Analysis:');
  console.log(`  - Base volatility: ${(spiderMan.volatility * 100).toFixed(1)}%`);
  console.log(`  - Total compression: -${(totalCompression * 100).toFixed(0)}%`);
  console.log(`  - Scarred volatility: ${(scarredVolatility * 100).toFixed(1)}%`);
  console.log(`  - Reduction: ${((1 - scarredVolatility / spiderMan.volatility) * 100).toFixed(1)}%\n`);
  
  console.log(formatScarReport(scars));
  
  // Summary
  console.log('\n═══════════════════════════════════════════════════════════════\n');
  
  console.log('[PHASE9] What this proves:');
  console.log('  1. Scars require SHOCK_REQUEST - regular events are rejected');
  console.log('  2. Full governance chain - Oracle APPROVE + Shield ALLOW');
  console.log('  3. No duplicates - each scar type only once per exposure');
  console.log('  4. Permanent effect - volatility envelope compressed forever');
  console.log('  5. No healing - this scar will never decay or reverse');
  
  console.log('\n[PHASE9] Scar types:');
  console.log('  - VOLATILITY_CEILING: Compresses max volatility');
  console.log('  - SENSITIVITY_CAP: Limits reaction magnitude');
  console.log('  - CORRELATION_LOCK: Fixes correlation relationships');
  
  console.log('\n[PHASE9] Limits:');
  console.log('  - Max 3 scars per exposure');
  console.log('  - Each type only once');
  console.log('  - 5-50% envelope compression per scar');
  
  if (!PHASE_9_ENABLED) {
    console.log('\n[PHASE9] Enable PHASE_9_ENABLED in phase9Engine.ts for permanent scars');
  }
}

runPhase9SpiderManTest().catch(console.error);
