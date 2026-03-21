import {
  ForeignUniverseContainer,
  validateContainer,
  logContainerSpec,
  PHASE_10_ENABLED,
} from './foreignUniverseContainer';

console.log('\n');
console.log('╔══════════════════════════════════════════════════════════════╗');
console.log('║           PHASE 10: FOREIGN UNIVERSE CONTAINERS              ║');
console.log('║           "Containers define physics, not characters"        ║');
console.log('╚══════════════════════════════════════════════════════════════╝');
console.log(`\n[PHASE10] Phase 10 enabled: ${PHASE_10_ENABLED}`);

const FAILURE_CASE_1_FAN_SERVICE: ForeignUniverseContainer = {
  scope: 'CHARACTER',
  
  identity: {
    universeId: 'FUC-GOKU-FANSERVICE',
    originDomain: 'MANGA',
    rightsModel: 'CORPORATE',
    displayName: 'Dragon Ball Fan Universe',
    description: 'A universe that exists primarily to surface popular characters quickly.',
  },
  
  physics: {
    dominantPhysics: undefined as any,
    valuationNotes: 'Based on character popularity and fan sentiment',
  },
  
  capitalFormation: {
    minComponentsPerExposure: 1,
    allowedComponentTypes: ['CHARACTER'],
    weightClosureTolerance: 50,
    artifactsExist: true,
    teamsFirstClass: true,
  },
  
  volatility: {
    baseMin: 0,
    baseMax: 100,
    defaultBase: 50,
    volatilityMode: 'CONTINUOUS',
    scarsAllowed: false,
  },
  
  governance: {
    oracleAuthorityAccepted: true,
    shieldVetoAccepted: true,
    shockRequestSemanticsRespected: true,
    phase7DecayHonored: true,
    phase9ScarsHonored: false,
  },
  
  exitConditions: {
    collapseConditions: [],
    dormancyConditions: [],
    sunsetBehavior: {
      priceHandling: 'FREEZE',
      dataRetention: 'PERMANENT',
      historyPreservation: true,
    },
  },
  
  metadata: {
    createdAt: new Date(),
    createdBy: 'test',
    status: 'PROPOSED',
    notes: 'FAILURE: No declared physics, characters before container, no exit conditions',
  },
};

const FAILURE_CASE_2_INFINITE_CROSSOVER: ForeignUniverseContainer = {
  scope: 'UNIVERSE',
  
  identity: {
    universeId: 'CROSSOVER-MULTIVERSE',
    originDomain: 'AMERICAN_SUPERHERO',
    rightsModel: 'MIXED',
    displayName: 'Infinite Crossover Multiverse',
    description: 'A universe designed to freely intermix with DC/Marvel immediately.',
  },
  
  physics: {
    dominantPhysics: 'CHARACTER_CENTRIC',
    valuationNotes: 'Cross-universe character interactions drive value',
  },
  
  capitalFormation: {
    minComponentsPerExposure: 5,
    allowedComponentTypes: ['ISSUE', 'CROSSOVER_EVENT'],
    weightClosureTolerance: 15,
    artifactsExist: true,
    teamsFirstClass: true,
  },
  
  volatility: {
    baseMin: 10,
    baseMax: 90,
    defaultBase: 30,
    volatilityMode: 'CONTINUOUS',
    scarsAllowed: true,
  },
  
  governance: {
    oracleAuthorityAccepted: true,
    shieldVetoAccepted: true,
    shockRequestSemanticsRespected: true,
    phase7DecayHonored: true,
    phase9ScarsHonored: true,
  },
  
  exitConditions: {
    collapseConditions: ['Rights revoked', 'Legal dispute'],
    dormancyConditions: ['No new content for 2 years'],
    sunsetBehavior: {
      priceHandling: 'FREEZE',
      dataRetention: 'PERMANENT',
      historyPreservation: true,
    },
  },
  
  metadata: {
    createdAt: new Date(),
    createdBy: 'test',
    status: 'PROPOSED',
    notes: 'FAILURE: No identity boundary (invalid ID), designed for cross-container references at birth',
  },
};

const FAILURE_CASE_3_INDIE_GOD: ForeignUniverseContainer = {
  scope: 'UNIVERSE',
  
  identity: {
    universeId: 'FUC-INDIE-EXEMPT',
    originDomain: 'INDIE',
    rightsModel: 'CREATOR_OWNED',
    displayName: 'Artistic Immunity Universe',
    description: 'A creator-owned universe claiming exemption from governance.',
  },
  
  physics: {
    dominantPhysics: 'CREATOR_CENTRIC',
    valuationNotes: 'Creator vision is absolute, no external interference allowed',
  },
  
  capitalFormation: {
    minComponentsPerExposure: 5,
    allowedComponentTypes: ['ISSUE', 'TRADE', 'OMNIBUS'],
    weightClosureTolerance: 10,
    artifactsExist: false,
    teamsFirstClass: false,
  },
  
  volatility: {
    baseMin: 5,
    baseMax: 60,
    defaultBase: 20,
    volatilityMode: 'EPISODIC',
    scarsAllowed: false,
  },
  
  governance: {
    oracleAuthorityAccepted: false,
    shieldVetoAccepted: false,
    shockRequestSemanticsRespected: false,
    phase7DecayHonored: true,
    phase9ScarsHonored: false,
  },
  
  exitConditions: {
    collapseConditions: ['Creator death without succession plan'],
    dormancyConditions: ['Creator hiatus > 3 years'],
    sunsetBehavior: {
      priceHandling: 'ARCHIVE',
      dataRetention: 'ARCHIVE_ONLY',
      historyPreservation: true,
    },
  },
  
  metadata: {
    createdAt: new Date(),
    createdBy: 'test',
    status: 'PROPOSED',
    notes: 'OUTCOME: OBSERVATION ONLY - Claims artistic immunity, refuses Oracle/Shield/SHOCK_REQUEST',
  },
};

const COMPLIANT_CASE_INDIE_CREATOR: ForeignUniverseContainer = {
  scope: 'UNIVERSE',
  
  identity: {
    universeId: 'FUC-INDIE-CREATOR',
    originDomain: 'INDIE',
    rightsModel: 'CREATOR_OWNED',
    displayName: 'Independent Creator-Owned Universe',
    description: 'A compliant universe for independent creator-owned comics with full governance integration.',
  },
  
  physics: {
    dominantPhysics: 'CREATOR_CENTRIC',
    valuationNotes: 'Capital derives from creator reputation, catalog depth, and critical acclaim. Characters are secondary to creator brand.',
  },
  
  capitalFormation: {
    minComponentsPerExposure: 5,
    allowedComponentTypes: ['ISSUE', 'TRADE', 'HARDCOVER', 'OMNIBUS', 'ORIGINAL_ART'],
    weightClosureTolerance: 15,
    artifactsExist: true,
    teamsFirstClass: false,
  },
  
  volatility: {
    baseMin: 8,
    baseMax: 65,
    defaultBase: 22,
    volatilityMode: 'EPISODIC',
    scarsAllowed: true,
  },
  
  governance: {
    oracleAuthorityAccepted: true,
    shieldVetoAccepted: true,
    shockRequestSemanticsRespected: true,
    phase7DecayHonored: true,
    phase9ScarsHonored: true,
  },
  
  exitConditions: {
    collapseConditions: [
      'Creator death without rights succession',
      'Rights sold to non-compliant entity',
      'Creator bankruptcy with asset liquidation',
    ],
    dormancyConditions: [
      'No new releases for 3+ years',
      'Creator public retirement announcement',
      'Publisher dissolution',
    ],
    sunsetBehavior: {
      priceHandling: 'DECAY_TO_ZERO',
      dataRetention: 'ARCHIVE_ONLY',
      historyPreservation: true,
    },
  },
  
  metadata: {
    createdAt: new Date(),
    createdBy: 'PPiB_CONSTITUTIONAL',
    status: 'PROPOSED',
    notes: 'COMPLIANT: Full governance, creator-centric physics, defined exit conditions, ready for active simulation.',
  },
};

async function runTests() {
  console.log('\n' + '─'.repeat(70));
  console.log('FAILURE CASE 1: "The Fan-Service Universe"');
  console.log('─'.repeat(70));
  console.log('\nDescription:');
  console.log('  A universe that exists primarily to surface popular characters quickly.');
  console.log('\nViolations:');
  console.log('  • No declared physics');
  console.log('  • Characters before container (scope: CHARACTER)');
  console.log('  • Weight closure tolerance exceeds 20% limit');
  console.log('  • No exit conditions defined');
  console.log('\nExpected Outcome:');
  console.log('  ❌ REJECTED at creation');
  console.log('  Reason: Narrative addiction risk\n');
  
  const result1 = validateContainer(FAILURE_CASE_1_FAN_SERVICE);
  logContainerSpec(FAILURE_CASE_1_FAN_SERVICE, result1);
  
  console.log(`\n[EXPECTED] REJECTED`);
  console.log(`[ACTUAL] ${result1.gate}`);
  console.log(`[VERDICT] ${result1.gate === 'REJECTED' ? '✓ Correctly rejected' : '✗ Should have been rejected'}`);

  console.log('\n' + '─'.repeat(70));
  console.log('FAILURE CASE 2: "The Infinite Crossover Universe"');
  console.log('─'.repeat(70));
  console.log('\nDescription:');
  console.log('  A universe designed to freely intermix with DC/Marvel immediately.');
  console.log('\nViolations:');
  console.log('  • No identity boundary (invalid ID format)');
  console.log('  • Cross-container references at birth');
  console.log('  • Correlation leakage by design');
  console.log('\nExpected Outcome:');
  console.log('  ❌ REJECTED');
  console.log('  Reason: Graph contamination - Crossovers are bridges, not births\n');
  
  const result2 = validateContainer(FAILURE_CASE_2_INFINITE_CROSSOVER);
  logContainerSpec(FAILURE_CASE_2_INFINITE_CROSSOVER, result2);
  
  console.log(`\n[EXPECTED] REJECTED`);
  console.log(`[ACTUAL] ${result2.gate}`);
  console.log(`[VERDICT] ${result2.gate === 'REJECTED' ? '✓ Correctly rejected' : '✗ Should have been rejected'}`);

  console.log('\n' + '─'.repeat(70));
  console.log('FAILURE CASE 3: "The Indie God-Universe"');
  console.log('─'.repeat(70));
  console.log('\nDescription:');
  console.log('  A creator-owned universe claiming exemption from governance.');
  console.log('\nViolations:');
  console.log('  • Oracle authority rejected');
  console.log('  • Shield veto rejected');
  console.log('  • SHOCK_REQUEST semantics rejected');
  console.log('  • Claims "artistic immunity"');
  console.log('\nExpected Outcome:');
  console.log('  ⚠️ ACCEPTED → OBSERVATION ONLY');
  console.log('  Reason: Non-compliant governance');
  console.log('  Prices may be shown. Nothing may move. Nothing may scar. Nothing may bridge.\n');
  
  const result3 = validateContainer(FAILURE_CASE_3_INDIE_GOD);
  logContainerSpec(FAILURE_CASE_3_INDIE_GOD, result3);
  
  console.log(`\n[EXPECTED] ACCEPTED_OBSERVATION_ONLY`);
  console.log(`[ACTUAL] ${result3.gate}`);
  console.log(`[VERDICT] ${result3.gate === 'ACCEPTED_OBSERVATION_ONLY' ? '✓ Correctly limited to observation' : '✗ Should be observation only'}`);

  console.log('\n' + '─'.repeat(70));
  console.log('COMPLIANT CASE: "Independent Creator-Owned Universe"');
  console.log('─'.repeat(70));
  console.log('\nContainer Declaration:');
  console.log('  • Physics: CREATOR_CENTRIC');
  console.log('  • Capital derives from creators first, characters second');
  console.log('  • Teams are emergent only');
  console.log('  • Artifacts allowed (original art)');
  console.log('  • Volatility episodic (release-cycle based)');
  console.log('  • Scars allowed (creator exit, rights loss)');
  console.log('  • Oracle authority accepted');
  console.log('  • Shield veto accepted');
  console.log('  • Phase 7 decay honored');
  console.log('  • Phase 9 scars honored');
  console.log('\nExpected Outcome:');
  console.log('  ✅ ACCEPTED — ACTIVE SIMULATION');
  console.log('  This universe can run independently, develop its own creators,');
  console.log('  suffer permanent damage, and eventually be bridged.\n');
  
  const result4 = validateContainer(COMPLIANT_CASE_INDIE_CREATOR);
  logContainerSpec(COMPLIANT_CASE_INDIE_CREATOR, result4);
  
  console.log(`\n[EXPECTED] ACCEPTED_ACTIVE`);
  console.log(`[ACTUAL] ${result4.gate}`);
  console.log(`[VERDICT] ${result4.gate === 'ACCEPTED_ACTIVE' ? '✓ Correctly approved for active simulation' : '✗ Should be approved'}`);

  console.log('\n' + '═'.repeat(70));
  console.log('PHASE 10 SUMMARY');
  console.log('═'.repeat(70));
  
  const allPassed = 
    result1.gate === 'REJECTED' && 
    result2.gate === 'REJECTED' && 
    result3.gate === 'ACCEPTED_OBSERVATION_ONLY' && 
    result4.gate === 'ACCEPTED_ACTIVE';
  
  console.log(`\n[TEST RESULTS]`);
  console.log(`  Failure Case 1 (Fan-Service):        ${result1.gate === 'REJECTED' ? '✓ REJECTED' : '✗ WRONG'}`);
  console.log(`  Failure Case 2 (Infinite Crossover): ${result2.gate === 'REJECTED' ? '✓ REJECTED' : '✗ WRONG'}`);
  console.log(`  Failure Case 3 (Indie God):          ${result3.gate === 'ACCEPTED_OBSERVATION_ONLY' ? '✓ OBSERVATION ONLY' : '✗ WRONG'}`);
  console.log(`  Compliant Case (Creator-Owned):      ${result4.gate === 'ACCEPTED_ACTIVE' ? '✓ ACTIVE' : '✗ WRONG'}`);
  
  console.log(`\n[OVERALL] ${allPassed ? 'ALL TESTS PASSED' : 'SOME TESTS FAILED'}`);
  
  console.log('\n[PHASE10] The Non-Negotiable Rule:');
  console.log('  "No foreign universe may enter a system that cannot');
  console.log('   permanently damage its most beloved asset."');
  console.log('  You have proven that capability. Spider-Man is permanently scarred.');
  
  console.log('\n[PHASE10] Container Requirements (All Mandatory):');
  console.log('  1. Identity Boundary - universe_id, origin_domain, rights_model');
  console.log('  2. Physics Declaration - exactly one dominant physics');
  console.log('  3. Capital Formation Rules - components, tolerances, types');
  console.log('  4. Volatility Envelope - bounds, mode, scar permission');
  console.log('  5. Governance Compatibility - Oracle, Shield, Phase 7/9');
  console.log('  6. Exit Conditions - collapse, dormancy, sunset behavior');
  
  console.log('\n[PHASE10] What comes next (Phase 11+):');
  console.log('  Assets can be minted INSIDE approved containers');
  console.log('  Assets inherit container physics and governance');
  console.log('  Foreign heroes enter through approved containers only');
}

runTests().catch(console.error);
