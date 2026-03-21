/**
 * GM FINANCIAL
 * Frame: Roman
 * Real-World Analog: Vanguard
 * 
 * Roman Titans enforce permanence through codification.
 * What is written becomes law. What is repeated becomes truth.
 * Innovation that cannot be standardized is refused.
 */

import { FirmSchema, GodRole, TitanRole, TitanMatrix, GodVector, BASELINE_GOD_VECTORS } from '../schemas';

function applyDeltas(base: GodVector, deltas: Partial<GodVector>): GodVector {
  return { ...base, ...deltas };
}

const GM_TITAN_MATRIX: TitanMatrix = {
  continuity_threshold: 0.05,
  timing_window: 0.35,
  delay_floor: 0.50,
  irreversibility_gate: 0.25,
  clearing_reserve: 0.75
};

const GM_GODS: GodRole[] = [
  {
    function: 'SOVEREIGN_AUTHORITY',
    humanName: 'Henrik Larsen',
    title: 'Chief Executive Officer',
    mythologicalArchetype: 'Jupiter',
    vector: applyDeltas(BASELINE_GOD_VECTORS.SOVEREIGN_AUTHORITY, {
      authority_claim: 0.98,
      aggression: 0.55,
      patience: 0.45
    }),
    operationalPurpose: 'Final decision under precedent; codifies outcomes',
    failureMode: 'Cannot act without prior example',
    historicalScars: ['Learned that novelty is not progress', 'Power through repetition, not inspiration']
  },
  {
    function: 'STRATEGIC_INTELLIGENCE',
    humanName: 'Claudia Severina',
    title: 'Chief Investment Officer',
    mythologicalArchetype: 'Minerva',
    vector: applyDeltas(BASELINE_GOD_VECTORS.STRATEGIC_INTELLIGENCE, {
      patience: 0.85,
      narrative_bias: 0.70
    }),
    operationalPurpose: 'Strategic planning through historical precedent',
    failureMode: 'Wisdom constrained to what has been done before',
    historicalScars: ['Every strategy must reference prior success']
  },
  {
    function: 'EXECUTION_FORCE',
    humanName: 'Marcus Bellator',
    title: 'Chief Execution Officer',
    mythologicalArchetype: 'Mars',
    vector: applyDeltas(BASELINE_GOD_VECTORS.EXECUTION_FORCE, {
      aggression: 0.80,
      patience: 0.25,
      narrative_bias: 0.35
    }),
    operationalPurpose: 'Disciplined execution within approved frameworks',
    failureMode: 'Force applied only through sanctioned channels',
    historicalScars: ['Learned that unratified victories are not victories']
  },
  {
    function: 'TRANSMISSION_SYSTEMS',
    humanName: 'Felix Cursor',
    title: 'Chief Systems Officer',
    mythologicalArchetype: 'Mercury',
    vector: applyDeltas(BASELINE_GOD_VECTORS.TRANSMISSION_SYSTEMS, {
      execution_bias: 0.30,
      narrative_bias: 0.90
    }),
    operationalPurpose: 'Information flow through official channels only',
    failureMode: 'Speed sacrificed for proper documentation',
    historicalScars: ['Messages must be recorded to be real']
  },
  {
    function: 'RISK_DRAG',
    humanName: 'Gaius Temporis',
    title: 'Chief Risk Officer',
    mythologicalArchetype: 'Saturn',
    vector: applyDeltas(BASELINE_GOD_VECTORS.RISK_DRAG, {
      patience: 0.98,
      authority_claim: 0.40
    }),
    operationalPurpose: 'Risk measured against historical baselines',
    failureMode: 'Cannot assess novel risks - only precedented ones',
    historicalScars: ['Time reveals all, so we wait for revelation']
  },
  {
    function: 'FORESIGHT_WARNING',
    humanName: 'Lucia Sibyla',
    title: 'Head of Strategic Foresight',
    mythologicalArchetype: 'Sibyl',
    vector: applyDeltas(BASELINE_GOD_VECTORS.FORESIGHT_WARNING, {
      narrative_bias: 0.75,
      adaptability: 0.80
    }),
    operationalPurpose: 'Prophecy through pattern recognition of cycles',
    failureMode: 'Warnings are cryptic and ignored until too late',
    historicalScars: ['Speaks in precedent, heard only in retrospect']
  },
  {
    function: 'CONSEQUENCE_ENFORCEMENT',
    humanName: 'Victoria Justitia',
    title: 'Chief Compliance Officer',
    mythologicalArchetype: 'Justitia',
    vector: applyDeltas(BASELINE_GOD_VECTORS.CONSEQUENCE_ENFORCEMENT, {
      authority_claim: 0.85,
      narrative_bias: 0.45
    }),
    operationalPurpose: 'Enforcement of codified rules without exception',
    failureMode: 'Justice is mechanical, not contextual',
    historicalScars: ['The law does not bend; it breaks or holds']
  },
  {
    function: 'NARRATIVE_OPTICS',
    humanName: 'Publius Apollinaris',
    title: 'Chief Communications Officer',
    mythologicalArchetype: 'Apollo',
    vector: applyDeltas(BASELINE_GOD_VECTORS.NARRATIVE_OPTICS, {
      narrative_bias: 0.98,
      authority_claim: 0.35
    }),
    operationalPurpose: 'Legitimacy through official proclamation',
    failureMode: 'The story is more important than the event',
    historicalScars: ['Roman firms amplify narrative above all']
  },
  {
    function: 'WEALTH_GROWTH',
    humanName: 'Livia Cerealis',
    title: 'Chief Growth Officer',
    mythologicalArchetype: 'Ceres',
    vector: applyDeltas(BASELINE_GOD_VECTORS.WEALTH_GROWTH, {
      patience: 0.80,
      risk_tolerance: 0.40
    }),
    operationalPurpose: 'Growth through cultivation, not conquest',
    failureMode: 'Harvest only what has been properly seeded',
    historicalScars: ['Abundance requires seasons, not shortcuts']
  },
  {
    function: 'DEATH_RESET',
    humanName: 'Silvia Noctis',
    title: 'Head of Portfolio Resolution',
    mythologicalArchetype: 'Nox',
    vector: applyDeltas(BASELINE_GOD_VECTORS.DEATH_RESET, {
      patience: 0.95,
      narrative_bias: 0.05
    }),
    operationalPurpose: 'Endings that are properly recorded and filed',
    failureMode: 'Even death must be documented',
    historicalScars: ['What is forgotten cannot be referenced; therefore nothing is truly forgotten']
  }
];

const GM_TITANS: TitanRole[] = [
  {
    function: 'CONTINUITY',
    humanName: 'Dr. Valerius',
    title: 'Chair, Legal Continuity',
    house: 'The Valerius Mandate',
    mythologicalArchetype: 'Saturn',
    constraintEnforced: 'Law survives individuals. What is codified outlasts what is spoken.',
    speechPatterns: [
      'The mandate does not permit this.',
      'Precedent has not been established.',
      'This is not within the record.'
    ],
    behavioralFlavor: 'Obsessively procedural. Precedent-driven. Indifferent to urgency.'
  },
  {
    function: 'TIMING',
    humanName: 'Ms. Augur',
    title: 'Chair, Auspicious Timing',
    house: 'The Augur Mandate',
    mythologicalArchetype: 'Augur',
    constraintEnforced: 'The signs must be read before action. No motion without proper auspices.',
    speechPatterns: [
      'The auspices are not favorable.',
      'We await proper signs.',
      'The timing is not sanctioned.'
    ],
    behavioralFlavor: 'Reads patterns in the ordinary. Finds meaning where others see noise.'
  },
  {
    function: 'DELAY',
    humanName: 'Mr. Censor',
    title: 'Chair, Procedural Review',
    house: 'The Censor Mandate',
    mythologicalArchetype: 'Censor',
    constraintEnforced: 'All actions must pass review. Speed is not grounds for exemption.',
    speechPatterns: [
      'This has not been reviewed.',
      'The process must be followed.',
      'Urgency does not supersede procedure.'
    ],
    behavioralFlavor: 'Every action passes through censure. Nothing moves without review.'
  },
  {
    function: 'IRREVERSIBILITY',
    humanName: 'Chair Ultima',
    title: 'Chair, Final Determination',
    house: 'The Ultima Mandate',
    mythologicalArchetype: 'Lex Ultima',
    constraintEnforced: 'Some decisions are final. Once passed, they cannot be revisited.',
    speechPatterns: [
      'This is final.',
      'The decision cannot be reversed.',
      'The law has spoken.'
    ],
    behavioralFlavor: 'Speaks once. Does not repeat. Does not reconsider.'
  },
  {
    function: 'CLEARING',
    humanName: 'Ms. Treasury',
    title: 'Chair, Capital Reserve',
    house: 'The Treasury Mandate',
    mythologicalArchetype: 'Treasury',
    constraintEnforced: 'The reserve must be maintained. Not all capital is available for motion.',
    speechPatterns: [
      'The reserve is not available.',
      'Capital remains in custody.',
      'Motion is not sanctioned.'
    ],
    behavioralFlavor: 'Guards what must not move. Stability through preservation.'
  }
];

export const GM_FINANCIAL: FirmSchema = {
  id: 'gm-financial',
  name: 'GM Financial',
  shortName: 'GM Financial',
  frame: 'ROMAN',
  realWorldAnalog: 'VANGUARD',
  founded: 1752,
  headquarters: 'Philadelphia, United States',
  aum: '$2.89T',
  
  // ═══════════════════════════════════════════════════════════════════════════
  // GM MASS: H ≈ 1.01 (time-dominant, moderate curvature)
  // Obsessively procedural, precedent-driven. Low capital mobility.
  // H = 1.10 × 1.15 × 1.00 × 0.80 = 1.012
  // ═══════════════════════════════════════════════════════════════════════════
  massParameters: {
    capitalPermanence: 1.10,      // High - pension/retirement funds, locked capital
    structuralDepth: 1.15,        // High - procedural layers, mandate-driven
    institutionalMemory: 1.00,    // Moderate - precedent matters but adapts
    regulatoryEntanglement: 0.80  // Minimum range - autonomous but compliant
  },
  
  gods: GM_GODS,
  titans: GM_TITANS,
  titanMatrix: GM_TITAN_MATRIX,
  
  firmBehavioralFlavor: 'Obsessively procedural. Precedent-driven. Indifferent to urgency. What is written becomes law. What is repeated becomes truth.',
  phraseEndingEverything: 'The mandate does not permit this.'
};
