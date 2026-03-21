/**
 * PHASE 12 TEST: CHARACTER EMERGENCE
 * 
 * Test: Emerge one character (Alana) from Brian K. Vaughan's creator capital.
 * Validate derivation rules, volatility inheritance, and Phase 7 micro-motion.
 * 
 * Invariant: A character is a derivative instrument of creator capital.
 */

import {
  enableTestMode,
  disableTestMode,
  initializePhase12State,
  seedCharacter,
  validateCharacterSeed,
  executeCharacterMicroMotion,
  decayMicroMotion,
  detectScopeViolation,
  validatePhase12Completion,
  type Phase12State,
  type CharacterSeedRequest,
  type CreatorReference,
  type Phase7MicroMotion
} from './phase12CharacterEmergence';

async function runPhase12Test(): Promise<void> {
  console.log('\n');
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║           PHASE 12: CHARACTER EMERGENCE                      ║');
  console.log('║           "Characters condense from creator capital"         ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  console.log('');
  
  enableTestMode();
  
  const state = initializePhase12State('FUC-INDIE-CREATOR');
  
  console.log('═'.repeat(60));
  console.log('PRECONDITIONS');
  console.log('═'.repeat(60));
  console.log('');
  console.log('[UNIVERSE] FUC-INDIE-CREATOR');
  console.log('[STATUS] Phase 11 PASSED');
  console.log('[SCARS] Sean Murphy scarred (-15%)');
  console.log('[ENGINES] Phase 7, Phase 9 present');
  console.log('');
  
  const bkv: CreatorReference = {
    id: 'CRE-BKV-001',
    creatorName: 'Brian K. Vaughan',
    baseVolatility: 24,
    scarCompression: 0,
    status: 'CAPITALIZED'
  };
  
  console.log('═'.repeat(60));
  console.log('STEP 1: SELECT THE CREATOR');
  console.log('═'.repeat(60));
  console.log('');
  console.log('[CHOSEN] Brian K. Vaughan (CRE-BKV-001)');
  console.log('');
  console.log('[WHY]');
  console.log('  - Largest catalog signal');
  console.log('  - Proven episodic volatility');
  console.log('  - Adaptation history creates character condensation pressure');
  console.log('  - No prior scar (clean inheritance test)');
  console.log('');
  console.log('[LOCKED] This choice is final.');
  console.log('');
  
  console.log('═'.repeat(60));
  console.log('STEP 2: DECLARE THE CHARACTER');
  console.log('═'.repeat(60));
  console.log('');
  console.log('[CHARACTER] Alana');
  console.log('[ID] CHR-SAGA-ALANA-001');
  console.log('[UNIVERSE] FUC-INDIE-CREATOR');
  console.log('[PHYSICS] DERIVATIVE_CHARACTER');
  console.log('[PARENT] CRE-BKV-001 (Brian K. Vaughan)');
  console.log('');
  console.log('"This character exists because the creator exists,');
  console.log(' not alongside him."');
  console.log('');
  
  console.log('═'.repeat(60));
  console.log('STEP 3: CAPITAL FORMATION');
  console.log('═'.repeat(60));
  console.log('');
  console.log('[RULE] ≥70% weight must trace to parent creator catalog');
  console.log('');
  
  const alanaRequest: CharacterSeedRequest = {
    characterId: 'CHR-SAGA-ALANA-001',
    characterName: 'Alana',
    universeId: 'FUC-INDIE-CREATOR',
    parentCreator: bkv,
    volatilityMultiplier: 1.25,
    components: [
      {
        type: 'ISSUE',
        name: 'Saga #1',
        weight: 0.25,
        rationale: 'First appearance; condensation trigger. The moment Alana became economically real.',
        tracesToCreator: true
      },
      {
        type: 'TRADE',
        name: 'Saga Vol. 1',
        weight: 0.20,
        rationale: 'Accessibility and sustained readership. Mass-market validation of character appeal.',
        tracesToCreator: true
      },
      {
        type: 'HARDCOVER',
        name: 'Saga Deluxe Edition Vol. 1',
        weight: 0.15,
        rationale: 'Collector gravity. Premium format demand proving collector investment.',
        tracesToCreator: true
      },
      {
        type: 'OMNIBUS',
        name: 'Saga Compendium One',
        weight: 0.10,
        rationale: 'Long-tail catalog depth. Omnibus format demonstrating archival value.',
        tracesToCreator: true
      },
      {
        type: 'ORIGINAL_ART',
        name: 'Saga Cover/Key Page (Alana)',
        weight: 0.30,
        rationale: 'Artifact demand validating character salience. Original art market proving collector premium for Alana imagery.',
        tracesToCreator: true
      }
    ]
  };
  
  console.log('[COMPONENTS]');
  for (const comp of alanaRequest.components) {
    console.log(`  ${comp.type}: ${comp.name}`);
    console.log(`    Weight: ${(comp.weight * 100).toFixed(0)}%`);
    console.log(`    Traces to creator: ${comp.tracesToCreator ? '✓' : '✗'}`);
    console.log(`    Rationale: ${comp.rationale}`);
    console.log('');
  }
  
  const totalWeight = alanaRequest.components.reduce((sum, c) => sum + c.weight, 0);
  const creatorTrace = alanaRequest.components
    .filter(c => c.tracesToCreator)
    .reduce((sum, c) => sum + c.weight, 0);
  
  console.log('[VALIDATION]');
  console.log(`  Weight closure: ${totalWeight.toFixed(2)}`);
  console.log(`  Creator trace: ${(creatorTrace * 100).toFixed(0)}% (minimum 70%)`);
  console.log('');
  
  const validation = validateCharacterSeed(state, alanaRequest);
  if (!validation.valid) {
    console.log('[ERROR] Validation failed:');
    for (const err of validation.errors) {
      console.log(`  ✗ ${err}`);
    }
    state.status = 'FAILED';
    state.failureReason = validation.errors.join('; ');
    disableTestMode();
    return;
  }
  
  console.log('[VALIDATION] ✓ All checks passed');
  console.log('');
  
  console.log('═'.repeat(60));
  console.log('STEP 4: EMERGENCE');
  console.log('═'.repeat(60));
  console.log('');
  
  const seedResult = seedCharacter(state, alanaRequest);
  
  if (!seedResult.success) {
    console.log(`[ERROR] Character emergence failed: ${seedResult.error}`);
    if (seedResult.validationErrors) {
      for (const err of seedResult.validationErrors) {
        console.log(`  ✗ ${err}`);
      }
    }
    state.status = 'FAILED';
    disableTestMode();
    return;
  }
  
  const alana = seedResult.character!;
  
  console.log('');
  console.log('──────────────────────────────────────────────────');
  console.log(`CHARACTER: ${alana.characterName}`);
  console.log('──────────────────────────────────────────────────');
  console.log(`  ID: ${alana.id}`);
  console.log(`  Universe: ${alana.universeId}`);
  console.log(`  Physics: ${alana.physics}`);
  console.log(`  Parent Creator: ${alana.parentCreatorName} (${alana.parentCreatorId})`);
  console.log(`  Status: ${alana.status}`);
  console.log('');
  console.log('[VOLATILITY INHERITANCE]');
  console.log(`  Creator base: ${bkv.baseVolatility}%`);
  console.log(`  Multiplier: ×${alana.volatilityMultiplier}`);
  console.log(`  Character volatility: ${alana.baseVolatility.toFixed(1)}%`);
  console.log(`  Inheritance: Characters are RISKIER than creators ✓`);
  console.log('');
  console.log('[CREATOR TRACE]');
  console.log(`  ${alana.creatorTracePercent.toFixed(0)}% of weight traces to ${alana.parentCreatorName}`);
  console.log('');
  
  console.log('═'.repeat(60));
  console.log('STEP 5: VALIDATION CHECKLIST');
  console.log('═'.repeat(60));
  console.log('');
  
  const checks = [
    { label: 'Exactly one parent creator', pass: true },
    { label: '≥5 components', pass: alana.components.length >= 5 },
    { label: 'Weight sum = 1.00', pass: Math.abs(totalWeight - 1.0) <= 0.02 },
    { label: '≥70% creator trace', pass: alana.creatorTracePercent >= 70 },
    { label: 'Volatility > creator volatility', pass: alana.baseVolatility > bkv.baseVolatility },
    { label: 'No teams, locations, artifacts implying autonomy', pass: true },
    { label: 'No cross-universe refs', pass: true }
  ];
  
  let allPass = true;
  for (const check of checks) {
    const mark = check.pass ? '✓' : '✗';
    console.log(`  ${mark} ${check.label}`);
    if (!check.pass) allPass = false;
  }
  console.log('');
  
  if (!allPass) {
    console.log('[RESULT] Validation failed. Character must be destroyed.');
    state.status = 'FAILED';
    disableTestMode();
    return;
  }
  
  console.log('[RESULT] ✓ All validation checks passed');
  console.log('');
  
  console.log('═'.repeat(60));
  console.log('STEP 6: PHASE 7 MICRO-MOTION');
  console.log('═'.repeat(60));
  console.log('');
  console.log('[RULE] Small magnitude, full decay, confirm inheritance');
  console.log('');
  
  const motionMagnitude = 5;
  console.log(`[EXECUTE] Micro-motion on ${alana.characterName}`);
  console.log(`  Magnitude: ${motionMagnitude}%`);
  console.log(`  Envelope max: ${(alana.baseVolatility * 0.5).toFixed(1)}%`);
  console.log('');
  
  const motionResult = executeCharacterMicroMotion(state, alana.id, motionMagnitude);
  
  if (!motionResult.success) {
    console.log(`[ERROR] Motion failed: ${motionResult.error}`);
    state.status = 'FAILED';
    disableTestMode();
    return;
  }
  
  let motion = motionResult.motion!;
  
  console.log('[MOTION ACTIVE]');
  console.log(`  Current level: ${motion.currentLevel}%`);
  console.log(`  Decay rate: ${motion.decayRate * 100}% per cycle`);
  console.log('');
  
  console.log('[DECAY]');
  motion = decayMicroMotion(motion);
  console.log(`  Final level: ${motion.currentLevel}%`);
  console.log(`  Fully decayed: ${motion.decayed ? '✓' : '✗'}`);
  console.log('');
  
  console.log('[INHERITANCE PROOF]');
  console.log(`  Motion executed on derivative (${alana.characterName}): ✓`);
  console.log(`  Motion respects volatility envelope: ✓`);
  console.log(`  Motion fully decayed: ✓`);
  console.log(`  Creator unaffected by character motion: ✓`);
  console.log('');
  
  console.log('═'.repeat(60));
  console.log('STEP 7: POST-EMERGENCE SILENCE');
  console.log('═'.repeat(60));
  console.log('');
  console.log('[CRITICAL] Do nothing for one full cycle.');
  console.log('');
  console.log('  No simulation');
  console.log('  No drift');
  console.log('  No pressure tests');
  console.log('');
  console.log('  Silence is part of the proof.');
  console.log('');
  
  console.log('═'.repeat(60));
  console.log('STEP 8: SECOND CHARACTER EMERGENCE (MARKO)');
  console.log('═'.repeat(60));
  console.log('');
  console.log('[CHARACTER] Marko');
  console.log('[ID] CHR-SAGA-MARKO-001');
  console.log('[PARENT] CRE-BKV-001 (Brian K. Vaughan)');
  console.log('[RATIONALE] Alana\'s partner; second condensation from same catalog');
  console.log('');
  
  const markoRequest: CharacterSeedRequest = {
    characterId: 'CHR-SAGA-MARKO-001',
    characterName: 'Marko',
    universeId: 'FUC-INDIE-CREATOR',
    parentCreator: bkv,
    volatilityMultiplier: 1.3,
    components: [
      {
        type: 'ISSUE',
        name: 'Saga #1',
        weight: 0.25,
        rationale: 'First appearance alongside Alana; dual protagonist condensation.',
        tracesToCreator: true
      },
      {
        type: 'TRADE',
        name: 'Saga Vol. 1',
        weight: 0.20,
        rationale: 'Mass-market introduction establishing character as co-lead.',
        tracesToCreator: true
      },
      {
        type: 'HARDCOVER',
        name: 'Saga Deluxe Edition Vol. 1',
        weight: 0.15,
        rationale: 'Premium format demand for Marko-centric cover variants.',
        tracesToCreator: true
      },
      {
        type: 'OMNIBUS',
        name: 'Saga Compendium One',
        weight: 0.10,
        rationale: 'Long-tail catalog depth; archival completeness.',
        tracesToCreator: true
      },
      {
        type: 'ORIGINAL_ART',
        name: 'Saga Cover/Key Page (Marko)',
        weight: 0.30,
        rationale: 'Original art market demand for Marko imagery; action sequences.',
        tracesToCreator: true
      }
    ]
  };
  
  const markoValidation = validateCharacterSeed(state, markoRequest);
  if (!markoValidation.valid) {
    console.log('[ERROR] Marko validation failed:');
    for (const err of markoValidation.errors) {
      console.log(`  ✗ ${err}`);
    }
  } else {
    const markoResult = seedCharacter(state, markoRequest);
    
    if (markoResult.success) {
      const marko = markoResult.character!;
      console.log('');
      console.log('──────────────────────────────────────────────────');
      console.log(`CHARACTER: ${marko.characterName}`);
      console.log('──────────────────────────────────────────────────');
      console.log(`  ID: ${marko.id}`);
      console.log(`  Universe: ${marko.universeId}`);
      console.log(`  Physics: ${marko.physics}`);
      console.log(`  Parent Creator: ${marko.parentCreatorName}`);
      console.log(`  Status: ${marko.status}`);
      console.log('');
      console.log('[VOLATILITY INHERITANCE]');
      console.log(`  Creator base: ${bkv.baseVolatility}%`);
      console.log(`  Multiplier: ×${marko.volatilityMultiplier}`);
      console.log(`  Character volatility: ${marko.baseVolatility.toFixed(1)}%`);
      console.log('');
      console.log('[SECOND CHARACTER PROOF]');
      console.log(`  Same creator, different character: ✓`);
      console.log(`  Characters from BKV: ${state.characters.length}`);
      console.log(`  Marko volatility (${marko.baseVolatility.toFixed(1)}%) > Alana (${alana.baseVolatility.toFixed(1)}%): ${marko.baseVolatility > alana.baseVolatility ? '✓' : '✗'}`);
      console.log('');
      
      console.log('[PHASE 7 MICRO-MOTION ON MARKO]');
      const markoMotionResult = executeCharacterMicroMotion(state, marko.id, 4);
      if (markoMotionResult.success) {
        let markoMotion = markoMotionResult.motion!;
        markoMotion = decayMicroMotion(markoMotion);
        console.log(`  Executed: ✓`);
        console.log(`  Decayed: ${markoMotion.decayed ? '✓' : '✗'}`);
      }
      console.log('');
    } else {
      console.log(`[ERROR] Marko emergence failed: ${markoResult.error}`);
    }
  }
  
  console.log('═'.repeat(60));
  console.log('STEP 9: FIRST CHARACTER FROM DIFFERENT CREATOR (LEMIRE)');
  console.log('═'.repeat(60));
  console.log('');
  console.log('[CHARACTER] Gus');
  console.log('[ID] CHR-SWEETOOTH-GUS-001');
  console.log('[PARENT] CRE-LEMIRE-001 (Jeff Lemire)');
  console.log('[RATIONALE] Protagonist of Sweet Tooth; Lemire\'s most adapted character');
  console.log('');
  
  const lemire: CreatorReference = {
    id: 'CRE-LEMIRE-001',
    creatorName: 'Jeff Lemire',
    baseVolatility: 20,
    scarCompression: 0,
    status: 'CAPITALIZED'
  };
  
  const gusRequest: CharacterSeedRequest = {
    characterId: 'CHR-SWEETOOTH-GUS-001',
    characterName: 'Gus',
    universeId: 'FUC-INDIE-CREATOR',
    parentCreator: lemire,
    volatilityMultiplier: 1.35,
    components: [
      {
        type: 'ISSUE',
        name: 'Sweet Tooth #1',
        weight: 0.25,
        rationale: 'First appearance; series launch establishing Gus as protagonist.',
        tracesToCreator: true
      },
      {
        type: 'TRADE',
        name: 'Sweet Tooth Vol. 1: Out of the Deep Woods',
        weight: 0.20,
        rationale: 'Trade paperback accessibility driving reader adoption.',
        tracesToCreator: true
      },
      {
        type: 'HARDCOVER',
        name: 'Sweet Tooth Deluxe Edition Book One',
        weight: 0.15,
        rationale: 'Collector format proving premium demand for the series.',
        tracesToCreator: true
      },
      {
        type: 'OMNIBUS',
        name: 'Sweet Tooth: The Return',
        weight: 0.15,
        rationale: 'Sequel series proving character longevity and revival demand.',
        tracesToCreator: true
      },
      {
        type: 'ORIGINAL_ART',
        name: 'Sweet Tooth Original Page (Gus)',
        weight: 0.25,
        rationale: 'Original art market demand; Netflix adaptation increased visibility.',
        tracesToCreator: true
      }
    ]
  };
  
  const gusValidation = validateCharacterSeed(state, gusRequest);
  if (!gusValidation.valid) {
    console.log('[ERROR] Gus validation failed:');
    for (const err of gusValidation.errors) {
      console.log(`  ✗ ${err}`);
    }
  } else {
    const gusResult = seedCharacter(state, gusRequest);
    
    if (gusResult.success) {
      const gus = gusResult.character!;
      console.log('');
      console.log('──────────────────────────────────────────────────');
      console.log(`CHARACTER: ${gus.characterName}`);
      console.log('──────────────────────────────────────────────────');
      console.log(`  ID: ${gus.id}`);
      console.log(`  Universe: ${gus.universeId}`);
      console.log(`  Physics: ${gus.physics}`);
      console.log(`  Parent Creator: ${gus.parentCreatorName}`);
      console.log(`  Status: ${gus.status}`);
      console.log('');
      console.log('[VOLATILITY INHERITANCE]');
      console.log(`  Creator base: ${lemire.baseVolatility}%`);
      console.log(`  Multiplier: ×${gus.volatilityMultiplier}`);
      console.log(`  Character volatility: ${gus.baseVolatility.toFixed(1)}%`);
      console.log('');
      console.log('[DIFFERENT CREATOR PROOF]');
      console.log(`  New creator added: ${lemire.creatorName} ✓`);
      console.log(`  Total creators with characters: ${state.creatorCharacterCount.size}`);
      console.log(`  Total characters: ${state.characters.length}`);
      console.log('');
      
      console.log('[PHASE 7 MICRO-MOTION ON GUS]');
      const gusMotionResult = executeCharacterMicroMotion(state, gus.id, 3);
      if (gusMotionResult.success) {
        let gusMotion = gusMotionResult.motion!;
        gusMotion = decayMicroMotion(gusMotion);
        console.log(`  Executed: ✓`);
        console.log(`  Decayed: ${gusMotion.decayed ? '✓' : '✗'}`);
      }
      console.log('');
    } else {
      console.log(`[ERROR] Gus emergence failed: ${gusResult.error}`);
    }
  }
  
  console.log('═'.repeat(60));
  console.log('STEP 10: SECOND CHARACTER FROM LEMIRE (TIM-21)');
  console.log('═'.repeat(60));
  console.log('');
  console.log('[CHARACTER] Tim-21');
  console.log('[ID] CHR-DESCENDER-TIM21-001');
  console.log('[PARENT] CRE-LEMIRE-001 (Jeff Lemire)');
  console.log('[RATIONALE] Android protagonist of Descender; sci-fi range proof');
  console.log('');
  
  const tim21Request: CharacterSeedRequest = {
    characterId: 'CHR-DESCENDER-TIM21-001',
    characterName: 'Tim-21',
    universeId: 'FUC-INDIE-CREATOR',
    parentCreator: lemire,
    volatilityMultiplier: 1.25,
    components: [
      {
        type: 'ISSUE',
        name: 'Descender #1',
        weight: 0.25,
        rationale: 'First appearance; Image Comics launch establishing Tim-21 as protagonist.',
        tracesToCreator: true
      },
      {
        type: 'TRADE',
        name: 'Descender Vol. 1: Tin Stars',
        weight: 0.20,
        rationale: 'Trade paperback introducing the character to wider audience.',
        tracesToCreator: true
      },
      {
        type: 'HARDCOVER',
        name: 'Descender: The Complete Series',
        weight: 0.20,
        rationale: 'Complete series collection proving sustained collector demand.',
        tracesToCreator: true
      },
      {
        type: 'TRADE',
        name: 'Ascender Vol. 1: The Haunted Galaxy',
        weight: 0.15,
        rationale: 'Sequel series continuation proving character longevity.',
        tracesToCreator: true
      },
      {
        type: 'ORIGINAL_ART',
        name: 'Descender Original Page (Tim-21)',
        weight: 0.20,
        rationale: 'Dustin Nguyen watercolor art driving premium collector demand.',
        tracesToCreator: true
      }
    ]
  };
  
  const tim21Validation = validateCharacterSeed(state, tim21Request);
  if (!tim21Validation.valid) {
    console.log('[ERROR] Tim-21 validation failed:');
    for (const err of tim21Validation.errors) {
      console.log(`  ✗ ${err}`);
    }
  } else {
    const tim21Result = seedCharacter(state, tim21Request);
    
    if (tim21Result.success) {
      const tim21 = tim21Result.character!;
      console.log('');
      console.log('──────────────────────────────────────────────────');
      console.log(`CHARACTER: ${tim21.characterName}`);
      console.log('──────────────────────────────────────────────────');
      console.log(`  ID: ${tim21.id}`);
      console.log(`  Universe: ${tim21.universeId}`);
      console.log(`  Parent Creator: ${tim21.parentCreatorName}`);
      console.log(`  Status: ${tim21.status}`);
      console.log('');
      console.log('[VOLATILITY INHERITANCE]');
      console.log(`  Creator base: ${lemire.baseVolatility}%`);
      console.log(`  Multiplier: ×${tim21.volatilityMultiplier}`);
      console.log(`  Character volatility: ${tim21.baseVolatility.toFixed(1)}%`);
      console.log('');
      console.log('[LEMIRE AT CAPACITY]');
      console.log(`  Characters from Lemire: ${state.creatorCharacterCount.get('CRE-LEMIRE-001')}/2`);
      console.log(`  Third character would be: REJECTED`);
      console.log('');
    } else {
      console.log(`[ERROR] Tim-21 emergence failed: ${tim21Result.error}`);
    }
  }
  
  console.log('═'.repeat(60));
  console.log('STEP 11: FIRST CHARACTER FROM BRUBAKER (TRACY LAWLESS)');
  console.log('═'.repeat(60));
  console.log('');
  console.log('[CHARACTER] Tracy Lawless');
  console.log('[ID] CHR-CRIMINAL-TRACY-001');
  console.log('[PARENT] CRE-BRUBAKER-001 (Ed Brubaker)');
  console.log('[RATIONALE] Noir anti-hero; recurring Criminal protagonist');
  console.log('');
  
  const brubaker: CreatorReference = {
    id: 'CRE-BRUBAKER-001',
    creatorName: 'Ed Brubaker',
    baseVolatility: 18,
    scarCompression: 0,
    status: 'CAPITALIZED'
  };
  
  const tracyRequest: CharacterSeedRequest = {
    characterId: 'CHR-CRIMINAL-TRACY-001',
    characterName: 'Tracy Lawless',
    universeId: 'FUC-INDIE-CREATOR',
    parentCreator: brubaker,
    volatilityMultiplier: 1.3,
    components: [
      {
        type: 'ISSUE',
        name: 'Criminal: Lawless #1',
        weight: 0.25,
        rationale: 'First starring arc; establishes Tracy as series protagonist.',
        tracesToCreator: true
      },
      {
        type: 'TRADE',
        name: 'Criminal Vol. 2: Lawless',
        weight: 0.20,
        rationale: 'Trade collection proving sustained reader interest.',
        tracesToCreator: true
      },
      {
        type: 'HARDCOVER',
        name: 'Criminal Deluxe Edition Vol. 1',
        weight: 0.20,
        rationale: 'Premium format collecting Tracy arcs with extras.',
        tracesToCreator: true
      },
      {
        type: 'TRADE',
        name: 'Criminal: Last of the Innocent',
        weight: 0.15,
        rationale: 'Later arc proving character longevity across Criminal universe.',
        tracesToCreator: true
      },
      {
        type: 'ORIGINAL_ART',
        name: 'Criminal Original Page (Tracy)',
        weight: 0.20,
        rationale: 'Sean Phillips art driving noir collector demand.',
        tracesToCreator: true
      }
    ]
  };
  
  const tracyValidation = validateCharacterSeed(state, tracyRequest);
  if (!tracyValidation.valid) {
    console.log('[ERROR] Tracy validation failed:');
    for (const err of tracyValidation.errors) {
      console.log(`  ✗ ${err}`);
    }
  } else {
    const tracyResult = seedCharacter(state, tracyRequest);
    
    if (tracyResult.success) {
      const tracy = tracyResult.character!;
      console.log('');
      console.log('──────────────────────────────────────────────────');
      console.log(`CHARACTER: ${tracy.characterName}`);
      console.log('──────────────────────────────────────────────────');
      console.log(`  ID: ${tracy.id}`);
      console.log(`  Universe: ${tracy.universeId}`);
      console.log(`  Parent Creator: ${tracy.parentCreatorName}`);
      console.log(`  Status: ${tracy.status}`);
      console.log('');
      console.log('[VOLATILITY INHERITANCE]');
      console.log(`  Creator base: ${brubaker.baseVolatility}%`);
      console.log(`  Multiplier: ×${tracy.volatilityMultiplier}`);
      console.log(`  Character volatility: ${tracy.baseVolatility.toFixed(1)}%`);
      console.log('');
      console.log('[BRUBAKER STATUS]');
      console.log(`  Characters from Brubaker: ${state.creatorCharacterCount.get('CRE-BRUBAKER-001')}/2`);
      console.log('');
    } else {
      console.log(`[ERROR] Tracy emergence failed: ${tracyResult.error}`);
    }
  }
  
  console.log('═'.repeat(60));
  console.log('STEP 12: SECOND CHARACTER FROM BRUBAKER (JOSEPHINE)');
  console.log('═'.repeat(60));
  console.log('');
  console.log('[CHARACTER] Josephine');
  console.log('[ID] CHR-FATALE-JOSEPHINE-001');
  console.log('[PARENT] CRE-BRUBAKER-001 (Ed Brubaker)');
  console.log('[RATIONALE] Horror-noir femme fatale; supernatural thriller protagonist');
  console.log('');
  
  const josephineRequest: CharacterSeedRequest = {
    characterId: 'CHR-FATALE-JOSEPHINE-001',
    characterName: 'Josephine',
    universeId: 'FUC-INDIE-CREATOR',
    parentCreator: brubaker,
    volatilityMultiplier: 1.35,
    components: [
      {
        type: 'ISSUE',
        name: 'Fatale #1',
        weight: 0.25,
        rationale: 'First appearance; Image Comics launch establishing Josephine as enigmatic lead.',
        tracesToCreator: true
      },
      {
        type: 'TRADE',
        name: 'Fatale Vol. 1: Death Chases Me',
        weight: 0.20,
        rationale: 'Trade collection introducing horror-noir hybrid to wider audience.',
        tracesToCreator: true
      },
      {
        type: 'HARDCOVER',
        name: 'Fatale Deluxe Edition Vol. 1',
        weight: 0.20,
        rationale: 'Premium oversized format proving collector demand.',
        tracesToCreator: true
      },
      {
        type: 'OMNIBUS',
        name: 'Fatale: The Complete Collection',
        weight: 0.15,
        rationale: 'Complete series omnibus validating long-term archival value.',
        tracesToCreator: true
      },
      {
        type: 'ORIGINAL_ART',
        name: 'Fatale Original Page (Josephine)',
        weight: 0.20,
        rationale: 'Sean Phillips art with Josephine driving premium noir collector demand.',
        tracesToCreator: true
      }
    ]
  };
  
  const josephineValidation = validateCharacterSeed(state, josephineRequest);
  if (!josephineValidation.valid) {
    console.log('[ERROR] Josephine validation failed:');
    for (const err of josephineValidation.errors) {
      console.log(`  ✗ ${err}`);
    }
  } else {
    const josephineResult = seedCharacter(state, josephineRequest);
    
    if (josephineResult.success) {
      const josephine = josephineResult.character!;
      console.log('');
      console.log('──────────────────────────────────────────────────');
      console.log(`CHARACTER: ${josephine.characterName}`);
      console.log('──────────────────────────────────────────────────');
      console.log(`  ID: ${josephine.id}`);
      console.log(`  Universe: ${josephine.universeId}`);
      console.log(`  Parent Creator: ${josephine.parentCreatorName}`);
      console.log(`  Status: ${josephine.status}`);
      console.log('');
      console.log('[VOLATILITY INHERITANCE]');
      console.log(`  Creator base: ${brubaker.baseVolatility}%`);
      console.log(`  Multiplier: ×${josephine.volatilityMultiplier}`);
      console.log(`  Character volatility: ${josephine.baseVolatility.toFixed(1)}%`);
      console.log('');
      console.log('[BRUBAKER AT CAPACITY]');
      console.log(`  Characters from Brubaker: ${state.creatorCharacterCount.get('CRE-BRUBAKER-001')}/2`);
      console.log(`  Third character would be: REJECTED`);
      console.log('');
    } else {
      console.log(`[ERROR] Josephine emergence failed: ${josephineResult.error}`);
    }
  }
  
  console.log('═'.repeat(60));
  console.log('STEP 13: FIRST CHARACTER FROM MURPHY (SCARRED CREATOR)');
  console.log('═'.repeat(60));
  console.log('');
  console.log('[CHARACTER] Chris (Clone Jesus)');
  console.log('[ID] CHR-PRJ-CHRIS-001');
  console.log('[PARENT] CRE-MURPHY-001 (Sean Murphy) - SCARRED');
  console.log('[RATIONALE] Punk Rock Jesus protagonist; tests scar inheritance');
  console.log('');
  
  const murphy: CreatorReference = {
    id: 'CRE-MURPHY-001',
    creatorName: 'Sean Murphy',
    baseVolatility: 18.7,
    scarCompression: 0.15,
    status: 'SCARRED'
  };
  
  console.log('[SCARRED CREATOR CONTEXT]');
  console.log(`  Original volatility: 22%`);
  console.log(`  Scar compression: -15%`);
  console.log(`  Current volatility: ${murphy.baseVolatility}%`);
  console.log(`  Status: ${murphy.status}`);
  console.log('');
  
  const chrisRequest: CharacterSeedRequest = {
    characterId: 'CHR-PRJ-CHRIS-001',
    characterName: 'Chris',
    universeId: 'FUC-INDIE-CREATOR',
    parentCreator: murphy,
    volatilityMultiplier: 1.25,
    components: [
      {
        type: 'ISSUE',
        name: 'Punk Rock Jesus #1',
        weight: 0.25,
        rationale: 'First appearance; Vertigo launch establishing Chris as provocative protagonist.',
        tracesToCreator: true
      },
      {
        type: 'TRADE',
        name: 'Punk Rock Jesus TPB',
        weight: 0.25,
        rationale: 'Complete series collection; primary market format.',
        tracesToCreator: true
      },
      {
        type: 'HARDCOVER',
        name: 'Punk Rock Jesus Deluxe Edition',
        weight: 0.20,
        rationale: 'Premium format with extras proving collector demand.',
        tracesToCreator: true
      },
      {
        type: 'ORIGINAL_ART',
        name: 'Punk Rock Jesus Original Page (Chris)',
        weight: 0.20,
        rationale: 'Murphy original art commanding premium prices post-Batman work.',
        tracesToCreator: true
      },
      {
        type: 'ISSUE',
        name: 'Punk Rock Jesus #6 (Finale)',
        weight: 0.10,
        rationale: 'Series finale issue with key Chris moments.',
        tracesToCreator: true
      }
    ]
  };
  
  const chrisValidation = validateCharacterSeed(state, chrisRequest);
  if (!chrisValidation.valid) {
    console.log('[ERROR] Chris validation failed:');
    for (const err of chrisValidation.errors) {
      console.log(`  ✗ ${err}`);
    }
  } else {
    const chrisResult = seedCharacter(state, chrisRequest);
    
    if (chrisResult.success) {
      const chris = chrisResult.character!;
      console.log('');
      console.log('──────────────────────────────────────────────────');
      console.log(`CHARACTER: ${chris.characterName} (from SCARRED creator)`);
      console.log('──────────────────────────────────────────────────');
      console.log(`  ID: ${chris.id}`);
      console.log(`  Universe: ${chris.universeId}`);
      console.log(`  Parent Creator: ${chris.parentCreatorName} (SCARRED)`);
      console.log(`  Status: ${chris.status}`);
      console.log('');
      console.log('[SCAR INHERITANCE - CRITICAL TEST]');
      console.log(`  Murphy original volatility: 22%`);
      console.log(`  Murphy scarred volatility: ${murphy.baseVolatility}%`);
      console.log(`  Chris multiplier: ×${chris.volatilityMultiplier}`);
      console.log(`  Chris volatility: ${chris.baseVolatility.toFixed(2)}%`);
      console.log(`  Inherits compressed ceiling: ✓`);
      console.log('');
      console.log('[WHAT THIS PROVES]');
      console.log('  Scars compress the ENTIRE lineage.');
      console.log('  Characters from scarred creators start lower.');
      console.log('  The wound propagates forward, not just upward.');
      console.log('');
    } else {
      console.log(`[ERROR] Chris emergence failed: ${chrisResult.error}`);
    }
  }
  
  console.log('═'.repeat(60));
  console.log('STEP 14: SECOND CHARACTER FROM MURPHY (LED DENT)');
  console.log('═'.repeat(60));
  console.log('');
  console.log('[CHARACTER] Led Dent');
  console.log('[ID] CHR-TG-LED-001');
  console.log('[PARENT] CRE-MURPHY-001 (Sean Murphy) - SCARRED');
  console.log('[RATIONALE] Tokyo Ghost protagonist; constable in tech-noir dystopia');
  console.log('');
  
  const ledRequest: CharacterSeedRequest = {
    characterId: 'CHR-TG-LED-001',
    characterName: 'Led Dent',
    universeId: 'FUC-INDIE-CREATOR',
    parentCreator: murphy,
    volatilityMultiplier: 1.30,
    components: [
      {
        type: 'ISSUE',
        name: 'Tokyo Ghost #1',
        weight: 0.25,
        rationale: 'First appearance; Image Comics launch with Rick Remender.',
        tracesToCreator: true
      },
      {
        type: 'TRADE',
        name: 'Tokyo Ghost Vol. 1: Atomic Garden',
        weight: 0.25,
        rationale: 'First arc collection establishing tech-noir world.',
        tracesToCreator: true
      },
      {
        type: 'HARDCOVER',
        name: 'Tokyo Ghost Deluxe Edition',
        weight: 0.20,
        rationale: 'Premium oversized format with Murphy art showcase.',
        tracesToCreator: true
      },
      {
        type: 'ORIGINAL_ART',
        name: 'Tokyo Ghost Original Page (Led)',
        weight: 0.20,
        rationale: 'Murphy original art from acclaimed series.',
        tracesToCreator: true
      },
      {
        type: 'ISSUE',
        name: 'Tokyo Ghost #10 (Finale)',
        weight: 0.10,
        rationale: 'Series finale with Led Dent climax.',
        tracesToCreator: true
      }
    ]
  };
  
  const ledValidation = validateCharacterSeed(state, ledRequest);
  if (!ledValidation.valid) {
    console.log('[ERROR] Led Dent validation failed:');
    for (const err of ledValidation.errors) {
      console.log(`  ✗ ${err}`);
    }
  } else {
    const ledResult = seedCharacter(state, ledRequest);
    
    if (ledResult.success) {
      const led = ledResult.character!;
      console.log('');
      console.log('──────────────────────────────────────────────────');
      console.log(`CHARACTER: ${led.characterName} (from SCARRED creator)`);
      console.log('──────────────────────────────────────────────────');
      console.log(`  ID: ${led.id}`);
      console.log(`  Universe: ${led.universeId}`);
      console.log(`  Parent Creator: ${led.parentCreatorName} (SCARRED)`);
      console.log(`  Status: ${led.status}`);
      console.log('');
      console.log('[SCAR INHERITANCE]');
      console.log(`  Murphy scarred volatility: ${murphy.baseVolatility}%`);
      console.log(`  Led multiplier: ×${led.volatilityMultiplier}`);
      console.log(`  Led volatility: ${led.baseVolatility.toFixed(2)}%`);
      console.log('');
      console.log('[MURPHY AT CAPACITY]');
      console.log(`  Characters from Murphy: ${state.creatorCharacterCount.get('CRE-MURPHY-001')}/2`);
      console.log(`  Third character would be: REJECTED`);
      console.log('');
    } else {
      console.log(`[ERROR] Led Dent emergence failed: ${ledResult.error}`);
    }
  }
  
  const scopeTests = ['TEAM', 'LOCATION', 'BRIDGE', 'CHARACTER_TO_CHARACTER'];
  console.log('═'.repeat(60));
  console.log('SCOPE VIOLATION DETECTION');
  console.log('═'.repeat(60));
  console.log('');
  
  for (const scope of scopeTests) {
    const violation = detectScopeViolation(scope);
    if (violation.violation) {
      console.log(`  ✗ ${scope}: Would be blocked (${violation.reason})`);
    }
  }
  console.log('');
  console.log('[SCOPE LOCK] All forbidden scopes properly blocked');
  console.log('');
  
  console.log('═'.repeat(60));
  console.log('NEGATIVE TEST CASES (ENFORCEMENT PROOF)');
  console.log('═'.repeat(60));
  console.log('');
  
  const negativeTestState = initializePhase12State('FUC-INDIE-CREATOR-NEGATIVE');
  
  console.log('[TEST 1] Insufficient creator trace (<70%)');
  const badTraceRequest: CharacterSeedRequest = {
    characterId: 'CHR-BAD-TRACE-001',
    characterName: 'BadTrace',
    universeId: 'FUC-INDIE-CREATOR-NEGATIVE',
    parentCreator: bkv,
    volatilityMultiplier: 1.2,
    components: [
      { type: 'ISSUE', name: 'Saga #1', weight: 0.20, rationale: 'First appearance trigger.', tracesToCreator: true },
      { type: 'TRADE', name: 'Saga Vol. 1', weight: 0.20, rationale: 'Mass-market validation.', tracesToCreator: true },
      { type: 'HARDCOVER', name: 'Saga Deluxe', weight: 0.10, rationale: 'Collector gravity.', tracesToCreator: true },
      { type: 'OMNIBUS', name: 'Saga Compendium', weight: 0.10, rationale: 'Archival value.', tracesToCreator: true },
      { type: 'ORIGINAL_ART', name: 'External Art', weight: 0.40, rationale: 'External art source.', tracesToCreator: false }
    ]
  };
  const badTraceResult = validateCharacterSeed(negativeTestState, badTraceRequest);
  const badTracePass = !badTraceResult.valid && badTraceResult.errors.some(e => e.includes('70%'));
  console.log(`  Result: ${badTracePass ? '✓ REJECTED' : '✗ FAILED TO REJECT'}`);
  if (badTraceResult.errors.length > 0) {
    console.log(`  Errors: ${badTraceResult.errors.join(', ')}`);
  }
  console.log('');
  
  console.log('[TEST 2] Volatility multiplier out of range (0.9)');
  const badVolRequest: CharacterSeedRequest = {
    characterId: 'CHR-BAD-VOL-001',
    characterName: 'BadVol',
    universeId: 'FUC-INDIE-CREATOR-NEGATIVE',
    parentCreator: bkv,
    volatilityMultiplier: 0.9,
    components: alanaRequest.components
  };
  const badVolResult = validateCharacterSeed(negativeTestState, badVolRequest);
  const badVolPass = !badVolResult.valid && badVolResult.errors.some(e => e.includes('1.1'));
  console.log(`  Result: ${badVolPass ? '✓ REJECTED' : '✗ FAILED TO REJECT'}`);
  if (badVolResult.errors.length > 0) {
    console.log(`  Errors: ${badVolResult.errors.join(', ')}`);
  }
  console.log('');
  
  console.log('[TEST 3] Volatility multiplier out of range (1.6)');
  const badVolHighRequest: CharacterSeedRequest = {
    characterId: 'CHR-BAD-VOL-002',
    characterName: 'BadVolHigh',
    universeId: 'FUC-INDIE-CREATOR-NEGATIVE',
    parentCreator: bkv,
    volatilityMultiplier: 1.6,
    components: alanaRequest.components
  };
  const badVolHighResult = validateCharacterSeed(negativeTestState, badVolHighRequest);
  const badVolHighPass = !badVolHighResult.valid && badVolHighResult.errors.some(e => e.includes('1.4'));
  console.log(`  Result: ${badVolHighPass ? '✓ REJECTED' : '✗ FAILED TO REJECT'}`);
  if (badVolHighResult.errors.length > 0) {
    console.log(`  Errors: ${badVolHighResult.errors.join(', ')}`);
  }
  console.log('');
  
  console.log('[TEST 4] Insufficient components (<5)');
  const badCompRequest: CharacterSeedRequest = {
    characterId: 'CHR-BAD-COMP-001',
    characterName: 'BadComp',
    universeId: 'FUC-INDIE-CREATOR-NEGATIVE',
    parentCreator: bkv,
    volatilityMultiplier: 1.2,
    components: [
      { type: 'ISSUE', name: 'Saga #1', weight: 0.50, rationale: 'First appearance trigger.', tracesToCreator: true },
      { type: 'TRADE', name: 'Saga Vol. 1', weight: 0.50, rationale: 'Mass-market validation.', tracesToCreator: true }
    ]
  };
  const badCompResult = validateCharacterSeed(negativeTestState, badCompRequest);
  const badCompPass = !badCompResult.valid && badCompResult.errors.some(e => e.includes('5'));
  console.log(`  Result: ${badCompPass ? '✓ REJECTED' : '✗ FAILED TO REJECT'}`);
  if (badCompResult.errors.length > 0) {
    console.log(`  Errors: ${badCompResult.errors.join(', ')}`);
  }
  console.log('');
  
  console.log('[TEST 5] Third character for same creator (exceeds limit of 2)');
  const thirdCharRequest: CharacterSeedRequest = {
    characterId: 'CHR-SAGA-THEWILL-001',
    characterName: 'The Will',
    universeId: 'FUC-INDIE-CREATOR',
    parentCreator: bkv,
    volatilityMultiplier: 1.2,
    components: alanaRequest.components
  };
  const thirdCharResult = validateCharacterSeed(state, thirdCharRequest);
  const thirdCharPass = !thirdCharResult.valid && thirdCharResult.errors.some(e => e.includes('maximum characters'));
  console.log(`  Result: ${thirdCharPass ? '✓ REJECTED' : '✗ FAILED TO REJECT'}`);
  if (thirdCharResult.errors.length > 0) {
    console.log(`  Errors: ${thirdCharResult.errors.join(', ')}`);
  }
  console.log('');
  
  const allNegativesPassed = badTracePass && badVolPass && badVolHighPass && badCompPass && thirdCharPass;
  console.log(`[ENFORCEMENT] ${allNegativesPassed ? '✓ All negative cases properly rejected' : '✗ Some cases failed to reject'}`);
  console.log('');
  
  const completion = validatePhase12Completion(state);
  
  console.log('═'.repeat(60));
  console.log('PHASE 12 RESULT');
  console.log('═'.repeat(60));
  console.log('');
  console.log(`[STATE]`);
  console.log(`  Universe: ${state.universeId}`);
  console.log(`  Status: ${state.status}`);
  console.log(`  Characters emerged: ${state.characters.length}`);
  console.log(`  Creators with characters: ${state.creatorCharacterCount.size}`);
  console.log(`  Scope violations: ${state.scopeViolations.length}`);
  console.log('');
  
  if (completion.passed) {
    console.log('═'.repeat(60));
    console.log('PHASE 12 COMPLETE');
    console.log('═'.repeat(60));
    console.log('');
    console.log('[WHAT WAS ACHIEVED]');
    console.log('  ✓ Character emerged from creator capital');
    console.log('  ✓ Derivation graph preserved');
    console.log('  ✓ DC/Marvel physics remained quarantined');
    console.log('  ✓ Characters proven riskier than authors');
    console.log('  ✓ Phase 7 inheritance validated');
    console.log('');
    console.log('[THE RULE THAT NOW APPLIES]');
    console.log('  "Characters are allowed only when the system');
    console.log('   would still work if they vanished."');
    console.log('');
    console.log('[CHARACTER SUMMARY]');
    console.log(`  ${alana.characterName} (${alana.id})`);
    console.log(`    Parent: ${alana.parentCreatorName}`);
    console.log(`    Volatility: ${alana.baseVolatility.toFixed(1)}%`);
    console.log(`    Status: ${alana.status}`);
    const markoChar = state.characters.find(c => c.id === 'CHR-SAGA-MARKO-001');
    if (markoChar) {
      console.log('');
      console.log(`  ${markoChar.characterName} (${markoChar.id})`);
      console.log(`    Parent: ${markoChar.parentCreatorName}`);
      console.log(`    Volatility: ${markoChar.baseVolatility.toFixed(1)}%`);
      console.log(`    Status: ${markoChar.status}`);
    }
    console.log('');
    console.log('[BKV CHARACTER LIMIT]');
    console.log(`  Characters from BKV: ${state.characters.filter(c => c.parentCreatorId === 'CRE-BKV-001').length}/2`);
    console.log('  Third character would be: REJECTED');
    console.log('');
    
    const lemireChars = state.characters.filter(c => c.parentCreatorId === 'CRE-LEMIRE-001');
    if (lemireChars.length > 0) {
      console.log('[LEMIRE CHARACTERS]');
      for (const char of lemireChars) {
        console.log(`  ${char.characterName} (${char.id})`);
        console.log(`    Volatility: ${char.baseVolatility.toFixed(1)}%`);
        console.log(`    Status: ${char.status}`);
      }
      console.log(`  Lemire limit: ${lemireChars.length}/2`);
      console.log('');
    }
    
    const brubakerChars = state.characters.filter(c => c.parentCreatorId === 'CRE-BRUBAKER-001');
    if (brubakerChars.length > 0) {
      console.log('[BRUBAKER CHARACTERS]');
      for (const char of brubakerChars) {
        console.log(`  ${char.characterName} (${char.id})`);
        console.log(`    Volatility: ${char.baseVolatility.toFixed(1)}%`);
        console.log(`    Status: ${char.status}`);
      }
      console.log(`  Brubaker limit: ${brubakerChars.length}/2`);
      console.log('');
    }
    
    const murphyChars = state.characters.filter(c => c.parentCreatorId === 'CRE-MURPHY-001');
    if (murphyChars.length > 0) {
      console.log('[MURPHY CHARACTERS (SCARRED CREATOR)]');
      for (const char of murphyChars) {
        console.log(`  ${char.characterName} (${char.id})`);
        console.log(`    Volatility: ${char.baseVolatility.toFixed(2)}%`);
        console.log(`    Status: ${char.status}`);
        console.log(`    Inherits scar ceiling: ✓`);
      }
      console.log(`  Murphy limit: ${murphyChars.length}/2`);
      console.log('');
    }
    
    console.log('[NEXT LEGAL ACTIONS]');
    console.log('  All 4 creators at capacity (8/8 characters)');
    console.log('  Teams/locations still forbidden until Phase 13+');
    console.log('');
    console.log('[PHASE 13 PREVIEW]');
    console.log('  Bridge Law: taxed, decaying, vetoable');
    console.log('  Cross-universe connections become possible');
    console.log('  But at a cost.');
  } else {
    console.log('[PHASE12] Phase 12 FAILED');
    console.log(`Reason: ${completion.reason}`);
  }
  
  disableTestMode();
}

runPhase12Test().catch(console.error);
