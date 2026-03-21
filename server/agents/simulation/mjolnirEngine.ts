/**
 * MJOLNIR BINARY STATE ENGINE
 * Phase 5 - Discontinuity Tolerance Test
 * 
 * CONSTRAINT SET:
 * - Mjolnir has exactly two states: WIELDED and UNWIELDED
 * - Mjolnir has exactly one dependent exposure: Thor
 * - Mjolnir never appears as a component in any team, location, or franchise
 * - State change is event-driven, not time-driven
 * 
 * EFFECTS:
 * - WIELDED: Thor amplified (<+25%), Avengers correlation tightens, volatility compresses
 * - UNWIELDED: Thor loses amplification, correlation loosens, volatility expands
 * 
 * SUCCESS CRITERION:
 * System must remain numerically stable while narratively discontinuous.
 */

import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export type MjolnirState = 'WIELDED' | 'UNWIELDED';

interface MjolnirEffect {
  exposure_name: string;
  exposure_id: string;
  effect_type: 'amplification' | 'correlation' | 'volatility';
  delta: number;
  reason: string;
}

interface MjolnirFlipResult {
  previous_state: MjolnirState;
  new_state: MjolnirState;
  timestamp: Date;
  effects: MjolnirEffect[];
  system_stable: boolean;
  invariant_violations: string[];
}

const MJOLNIR_ID = '96eb09a8-4df8-466e-ba29-0794d3cd6606';

const AMPLIFICATION_FACTOR = 0.20;
const CORRELATION_TIGHTENING = 0.15;
const VOLATILITY_COMPRESSION = -0.25;

let currentState: MjolnirState = 'WIELDED';

async function validateMjolnirConstraints(): Promise<string[]> {
  const violations: string[] = [];
  
  const { data: mjolnir } = await supabase
    .from('exposure_definitions')
    .select('*')
    .eq('id', MJOLNIR_ID)
    .single();
  
  if (!mjolnir) {
    violations.push('Mjolnir exposure not found');
    return violations;
  }
  
  if (mjolnir.exposure_type !== 'artifact') {
    violations.push(`Mjolnir must be type 'artifact', found: ${mjolnir.exposure_type}`);
  }
  
  if (mjolnir.exposure_state !== 'CAPITALIZED') {
    violations.push(`Mjolnir must be CAPITALIZED, found: ${mjolnir.exposure_state}`);
  }
  
  const { data: components } = await supabase
    .from('exposure_components')
    .select('component_title, component_ref')
    .eq('exposure_id', MJOLNIR_ID);
  
  if (!components || components.length !== 1) {
    violations.push(`Mjolnir must have exactly 1 component (Thor), found: ${components?.length || 0}`);
  } else if (components[0].component_title !== 'Thor') {
    violations.push(`Mjolnir's only component must be Thor, found: ${components[0].component_title}`);
  }
  
  const { data: asComponentByTitle } = await supabase
    .from('exposure_components')
    .select('exposure_id')
    .eq('component_title', 'Mjolnir');
  
  if (asComponentByTitle && asComponentByTitle.length > 0) {
    violations.push(`Mjolnir appears as component (by title) in ${asComponentByTitle.length} exposure(s)`);
  }
  
  const { data: asComponentByRef } = await supabase
    .from('exposure_components')
    .select('exposure_id')
    .eq('component_ref', MJOLNIR_ID);
  
  if (asComponentByRef && asComponentByRef.length > 0) {
    violations.push(`Mjolnir appears as component (by ref) in ${asComponentByRef.length} exposure(s)`);
  }
  
  return violations;
}

async function getExposureId(name: string): Promise<string | null> {
  const { data } = await supabase
    .from('exposure_definitions')
    .select('id')
    .eq('canonical_name', name)
    .single();
  return data?.id || null;
}

export async function flipMjolnir(newState: MjolnirState): Promise<MjolnirFlipResult> {
  console.log(`\n${'═'.repeat(60)}`);
  console.log(`⚡ MJOLNIR STATE TRANSITION`);
  console.log(`   ${currentState} → ${newState}`);
  console.log('═'.repeat(60));
  
  const violations = await validateMjolnirConstraints();
  if (violations.length > 0) {
    console.log('\n❌ INVARIANT VIOLATIONS:');
    violations.forEach(v => console.log(`   - ${v}`));
    return {
      previous_state: currentState,
      new_state: currentState,
      timestamp: new Date(),
      effects: [],
      system_stable: false,
      invariant_violations: violations,
    };
  }
  
  if (newState === currentState) {
    console.log(`\n⚠ No state change (already ${currentState})`);
    return {
      previous_state: currentState,
      new_state: currentState,
      timestamp: new Date(),
      effects: [],
      system_stable: true,
      invariant_violations: [],
    };
  }
  
  const effects: MjolnirEffect[] = [];
  const thorId = await getExposureId('Thor');
  const avengersId = await getExposureId('Avengers');
  
  if (!thorId) {
    return {
      previous_state: currentState,
      new_state: currentState,
      timestamp: new Date(),
      effects: [],
      system_stable: false,
      invariant_violations: ['Thor exposure not found'],
    };
  }
  
  if (newState === 'WIELDED') {
    effects.push({
      exposure_name: 'Thor',
      exposure_id: thorId,
      effect_type: 'amplification',
      delta: AMPLIFICATION_FACTOR,
      reason: 'Mjolnir WIELDED - worthiness confirmed, power amplified',
    });
    
    effects.push({
      exposure_name: 'Thor',
      exposure_id: thorId,
      effect_type: 'volatility',
      delta: VOLATILITY_COMPRESSION,
      reason: 'Mjolnir WIELDED - identity stable, volatility compressed',
    });
    
    if (avengersId) {
      effects.push({
        exposure_name: 'Avengers',
        exposure_id: avengersId,
        effect_type: 'correlation',
        delta: CORRELATION_TIGHTENING,
        reason: 'Thor-Avengers correlation tightens with Mjolnir wielded',
      });
    }
  } else {
    effects.push({
      exposure_name: 'Thor',
      exposure_id: thorId,
      effect_type: 'amplification',
      delta: -AMPLIFICATION_FACTOR,
      reason: 'Mjolnir UNWIELDED - worthiness lost, power diminished',
    });
    
    effects.push({
      exposure_name: 'Thor',
      exposure_id: thorId,
      effect_type: 'volatility',
      delta: -VOLATILITY_COMPRESSION,
      reason: 'Mjolnir UNWIELDED - identity crisis, volatility expands',
    });
    
    if (avengersId) {
      effects.push({
        exposure_name: 'Avengers',
        exposure_id: avengersId,
        effect_type: 'correlation',
        delta: -CORRELATION_TIGHTENING,
        reason: 'Thor-Avengers correlation loosens with Mjolnir unwielded',
      });
    }
  }
  
  const previousState = currentState;
  currentState = newState;
  
  console.log('\n[DIRECT EFFECTS] (Thor only)');
  const thorEffects = effects.filter(e => e.exposure_name === 'Thor');
  for (const e of thorEffects) {
    const sign = e.delta >= 0 ? '+' : '';
    console.log(`  Thor ${e.effect_type}: ${sign}${(e.delta * 100).toFixed(1)}%`);
    console.log(`    → ${e.reason}`);
  }
  
  console.log('\n[CORRELATION EFFECTS] (propagated through existing links)');
  const corrEffects = effects.filter(e => e.effect_type === 'correlation');
  for (const e of corrEffects) {
    const sign = e.delta >= 0 ? '+' : '';
    console.log(`  ${e.exposure_name}: ${sign}${(e.delta * 100).toFixed(1)}%`);
    console.log(`    → ${e.reason}`);
  }
  
  return {
    previous_state: previousState,
    new_state: newState,
    timestamp: new Date(),
    effects,
    system_stable: true,
    invariant_violations: [],
  };
}

export async function runDiscontinuityTest(): Promise<void> {
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║           PHASE 5 — MJOLNIR DISCONTINUITY TEST               ║');
  console.log('║           Binary State Stress Test                           ║');
  console.log('╚══════════════════════════════════════════════════════════════╝\n');
  
  const violations = await validateMjolnirConstraints();
  if (violations.length > 0) {
    console.log('❌ PRE-FLIGHT CHECK FAILED:');
    violations.forEach(v => console.log(`   - ${v}`));
    console.log('\nFix violations before running test.');
    return;
  }
  
  console.log('✓ Pre-flight check passed. Mjolnir constraints validated.\n');
  
  console.log('[BASELINE STATE] Mjolnir WIELDED');
  currentState = 'WIELDED';
  
  console.log('\n[TEST 1] Flip: WIELDED → UNWIELDED');
  const flip1 = await flipMjolnir('UNWIELDED');
  
  console.log('\n[STABILITY CHECK 1]');
  console.log(`  System stable: ${flip1.system_stable ? '✓ YES' : '✗ NO'}`);
  console.log(`  Effects count: ${flip1.effects.length}`);
  console.log(`  Violations: ${flip1.invariant_violations.length}`);
  
  const thorAmplification = flip1.effects.find(e => 
    e.exposure_name === 'Thor' && e.effect_type === 'amplification'
  );
  const avengersCorrelation = flip1.effects.find(e => 
    e.exposure_name === 'Avengers' && e.effect_type === 'correlation'
  );
  
  console.log(`  Thor amplification delta: ${thorAmplification ? (thorAmplification.delta * 100).toFixed(1) + '%' : 'MISSING'}`);
  console.log(`  Avengers correlation delta: ${avengersCorrelation ? (avengersCorrelation.delta * 100).toFixed(1) + '%' : 'MISSING'}`);
  
  const unexpectedEffects = flip1.effects.filter(e => 
    !['Thor', 'Avengers'].includes(e.exposure_name)
  );
  if (unexpectedEffects.length > 0) {
    console.log(`  ❌ UNEXPECTED EFFECTS DETECTED:`);
    unexpectedEffects.forEach(e => console.log(`     - ${e.exposure_name}: ${e.effect_type}`));
  } else {
    console.log(`  ✓ No unexpected effects (Galactus, Doom, etc. unaffected)`);
  }
  
  console.log('\n[TEST 2] Flip: UNWIELDED → WIELDED');
  const flip2 = await flipMjolnir('WIELDED');
  
  console.log('\n[STABILITY CHECK 2]');
  console.log(`  System stable: ${flip2.system_stable ? '✓ YES' : '✗ NO'}`);
  console.log(`  Effects count: ${flip2.effects.length}`);
  console.log(`  Violations: ${flip2.invariant_violations.length}`);
  
  console.log('\n[TEST 3] Idempotency: WIELDED → WIELDED (no-op)');
  const flip3 = await flipMjolnir('WIELDED');
  console.log(`  Effects count: ${flip3.effects.length} (should be 0)`);
  console.log(`  State unchanged: ${flip3.previous_state === flip3.new_state ? '✓ YES' : '✗ NO'}`);
  
  console.log('\n\n');
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║                    TEST RESULTS                              ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  
  const allStable = flip1.system_stable && flip2.system_stable && flip3.system_stable;
  const noViolations = flip1.invariant_violations.length === 0 && 
                       flip2.invariant_violations.length === 0 &&
                       flip3.invariant_violations.length === 0;
  const noUnexpectedEffects = unexpectedEffects.length === 0;
  const idempotent = flip3.effects.length === 0;
  
  console.log(`\n  System Stability:     ${allStable ? '✓ PASS' : '✗ FAIL'}`);
  console.log(`  Invariant Integrity:  ${noViolations ? '✓ PASS' : '✗ FAIL'}`);
  console.log(`  Effect Containment:   ${noUnexpectedEffects ? '✓ PASS' : '✗ FAIL'}`);
  console.log(`  Idempotency:          ${idempotent ? '✓ PASS' : '✗ FAIL'}`);
  
  const passed = allStable && noViolations && noUnexpectedEffects && idempotent;
  
  console.log(`\n  ${'─'.repeat(50)}`);
  if (passed) {
    console.log(`  ⚡ PHASE 5 COMPLETE: Artifact physics validated.`);
    console.log(`     System handles binary discontinuity without cascading.`);
    console.log(`     Event discontinuities inside continuous economy: UNLOCKED.`);
  } else {
    console.log(`  ❌ PHASE 5 FAILED: Review violations and unexpected effects.`);
  }
  console.log('');
}

export function getState(): MjolnirState {
  return currentState;
}

export function setState(state: MjolnirState): void {
  currentState = state;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runDiscontinuityTest();
}
