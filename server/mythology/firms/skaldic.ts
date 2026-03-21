/**
 * SKALDIC ASSET MANAGEMENT
 * Frame: Norse
 * Real-World Analog: JPMorgan
 * 
 * Norse Titans enforce acceptance of endings.
 * Survival probability below threshold triggers forced liquidation.
 * The firm will not degrade indefinitely - it will amputate to survive.
 * Blunt, honest, unsentimental.
 */

import { FirmSchema, GodRole, TitanRole, TitanMatrix, GodVector, BASELINE_GOD_VECTORS } from '../schemas';

function applyDeltas(base: GodVector, deltas: Partial<GodVector>): GodVector {
  return { ...base, ...deltas };
}

const SKALDIC_TITAN_MATRIX: TitanMatrix = {
  continuity_threshold: 0.35,
  timing_window: 0.40,
  delay_floor: 0.15,
  irreversibility_gate: 0.80,
  clearing_reserve: 0.30
};

const SKALDIC_GODS: GodRole[] = [
  {
    function: 'SOVEREIGN_AUTHORITY',
    humanName: 'Erik Odinsson',
    title: 'Chief Executive Officer',
    mythologicalArchetype: 'Odin',
    vector: applyDeltas(BASELINE_GOD_VECTORS.SOVEREIGN_AUTHORITY, {
      authority_claim: 0.92,
      aggression: 0.85,
      patience: 0.25,
      narrative_bias: 0.35,
      risk_tolerance: 0.85
    }),
    operationalPurpose: 'All-Father who sacrificed for wisdom',
    failureMode: 'Knowledge gained at terrible cost; sees too much',
    historicalScars: ['Gave an eye for wisdom', 'Hung from the tree for nine days', 'Knows his own end']
  },
  {
    function: 'STRATEGIC_INTELLIGENCE',
    humanName: 'Sigrid Friggsdottir',
    title: 'Chief Investment Officer',
    mythologicalArchetype: 'Frigg',
    vector: applyDeltas(BASELINE_GOD_VECTORS.STRATEGIC_INTELLIGENCE, {
      foresight: 0.95,
      patience: 0.70,
      narrative_bias: 0.40
    }),
    operationalPurpose: 'Queen who sees all fates but cannot change them',
    failureMode: 'Knows the future; powerless to alter it',
    historicalScars: ['Saw the death of her son and could not prevent it']
  },
  {
    function: 'EXECUTION_FORCE',
    humanName: 'Magnus Thorsson',
    title: 'Chief Execution Officer',
    mythologicalArchetype: 'Thor',
    vector: applyDeltas(BASELINE_GOD_VECTORS.EXECUTION_FORCE, {
      aggression: 0.98,
      patience: 0.05,
      risk_tolerance: 1.00,
      authority_claim: 0.45
    }),
    operationalPurpose: 'Thunder and lightning; force without subtlety',
    failureMode: 'Destroys problems by destroying everything near them',
    historicalScars: ['Norse increase risk_tolerance to max', 'The hammer does not negotiate']
  },
  {
    function: 'TRANSMISSION_SYSTEMS',
    humanName: 'Bjorn Heimdall',
    title: 'Chief Systems Officer',
    mythologicalArchetype: 'Heimdall',
    vector: applyDeltas(BASELINE_GOD_VECTORS.TRANSMISSION_SYSTEMS, {
      foresight: 0.90,
      patience: 0.70,
      narrative_bias: 0.60
    }),
    operationalPurpose: 'Watchman who sees all, hears all, reports all',
    failureMode: 'Perfect awareness is its own burden',
    historicalScars: ['Guards the bridge; never sleeps', 'Will sound the horn at the end']
  },
  {
    function: 'RISK_DRAG',
    humanName: 'Leif Wyrdsson',
    title: 'Chief Risk Officer',
    mythologicalArchetype: 'Wyrd',
    vector: applyDeltas(BASELINE_GOD_VECTORS.RISK_DRAG, {
      patience: 0.90,
      foresight: 0.95,
      authority_claim: 0.45
    }),
    operationalPurpose: 'Fate that cannot be escaped; debt that must be paid',
    failureMode: 'Accepts that past actions bind future possibilities',
    historicalScars: ['Does not attempt to escape historical debt', 'Legitimacy comes from accepting cost, not avoiding it']
  },
  {
    function: 'FORESIGHT_WARNING',
    humanName: 'Astrid Völva',
    title: 'Head of Strategic Foresight',
    mythologicalArchetype: 'Völva',
    vector: applyDeltas(BASELINE_GOD_VECTORS.FORESIGHT_WARNING, {
      foresight: 0.99,
      authority_claim: 0.15,
      narrative_bias: 0.70
    }),
    operationalPurpose: 'Seeress who speaks uncomfortable truths',
    failureMode: 'Prophecy is rarely welcome',
    historicalScars: ['Even Odin fears what she knows']
  },
  {
    function: 'CONSEQUENCE_ENFORCEMENT',
    humanName: 'Gunnar Tyrsson',
    title: 'Chief Compliance Officer',
    mythologicalArchetype: 'Tyr',
    vector: applyDeltas(BASELINE_GOD_VECTORS.CONSEQUENCE_ENFORCEMENT, {
      authority_claim: 0.85,
      aggression: 0.70,
      risk_tolerance: 0.35
    }),
    operationalPurpose: 'God of law who sacrificed his hand for order',
    failureMode: 'Justice costs; the enforcer pays first',
    historicalScars: ['Put his hand in the wolf\'s mouth', 'Paid the price for binding what must be bound']
  },
  {
    function: 'NARRATIVE_OPTICS',
    humanName: 'Harald Bragisson',
    title: 'Chief Communications Officer',
    mythologicalArchetype: 'Bragi',
    vector: applyDeltas(BASELINE_GOD_VECTORS.NARRATIVE_OPTICS, {
      narrative_bias: 0.75,
      authority_claim: 0.20,
      aggression: 0.10
    }),
    operationalPurpose: 'Skald who shapes how deeds are remembered',
    failureMode: 'The saga matters more than the act',
    historicalScars: ['Norse suppress narrative_bias - deeds speak louder than words']
  },
  {
    function: 'WEALTH_GROWTH',
    humanName: 'Ingrid Freyrsdottir',
    title: 'Chief Growth Officer',
    mythologicalArchetype: 'Freyr',
    vector: applyDeltas(BASELINE_GOD_VECTORS.WEALTH_GROWTH, {
      patience: 0.65,
      risk_tolerance: 0.60,
      aggression: 0.50
    }),
    operationalPurpose: 'Fertility god who traded his sword for love',
    failureMode: 'Prosperity requires sacrifice of something precious',
    historicalScars: ['Gave away his weapon; will die without it at Ragnarök']
  },
  {
    function: 'DEATH_RESET',
    humanName: 'Helga Helsdottir',
    title: 'Head of Portfolio Resolution',
    mythologicalArchetype: 'Hel',
    vector: applyDeltas(BASELINE_GOD_VECTORS.DEATH_RESET, {
      patience: 0.85,
      authority_claim: 0.90,
      risk_tolerance: 0.02
    }),
    operationalPurpose: 'Queen of the dishonored dead; endings without glory',
    failureMode: 'Not all deaths are worthy of Valhalla',
    historicalScars: ['Rules the cold realm', 'Half alive, half dead', 'Patient beyond patience']
  }
];

const SKALDIC_TITANS: TitanRole[] = [
  {
    function: 'CONTINUITY',
    humanName: 'Mr. Wyrd',
    title: 'Chair, Certainty of Fate',
    house: 'The Certainty of Wyrd',
    mythologicalArchetype: 'Wyrd',
    constraintEnforced: 'Inescapable consequence. Past actions bind future possibilities.',
    speechPatterns: [
      'The loss is acceptable. Proceeding is not.',
      'Wyrd has spoken.',
      'The thread has been cut.'
    ],
    behavioralFlavor: 'Blunt, honest, unsentimental. Accepts that consequence cannot be escaped. Bears it without deflection.'
  },
  {
    function: 'TIMING',
    humanName: 'Ms. Loom',
    title: 'Chair, Certainty of the Norns',
    house: 'The Certainty of Fate Loom',
    mythologicalArchetype: 'Fate Loom',
    constraintEnforced: 'The Norns weave; mortals do not choose when threads are cut.',
    speechPatterns: [
      'The thread is not yet spun.',
      'The loom does not permit this.',
      'Fate has not aligned.'
    ],
    behavioralFlavor: 'Sees the pattern of fate. Knows which threads can be pulled and which cannot.'
  },
  {
    function: 'DELAY',
    humanName: 'Dr. Trial',
    title: 'Chair, Certainty of Trial',
    house: 'The Certainty of Battle',
    mythologicalArchetype: 'Trial',
    constraintEnforced: 'All things must be tested. What is not tested is not trusted.',
    speechPatterns: [
      'The trial has not concluded.',
      'This has not been proven.',
      'The testing continues.'
    ],
    behavioralFlavor: 'Nothing is accepted on faith. Everything must prove itself worthy.'
  },
  {
    function: 'IRREVERSIBILITY',
    humanName: 'Chair Ragnar',
    title: 'Chair, Certainty of Ragnarök',
    house: 'The Certainty of Ragnarök',
    mythologicalArchetype: 'Ragnarök',
    constraintEnforced: 'Plans for systemic collapse as inevitable. Maintains reserves for terminal scenarios.',
    speechPatterns: [
      'This accelerates the end.',
      'We do not hasten Ragnarök.',
      'The twilight will come soon enough.'
    ],
    behavioralFlavor: 'Prepares for doom without despair. Resources held for endings; never fully deployed.'
  },
  {
    function: 'CLEARING',
    humanName: 'Ms. Valhalla',
    title: 'Chair, Certainty of Honorable Exit',
    house: 'The Certainty of Valhalla',
    mythologicalArchetype: 'Valhalla',
    constraintEnforced: 'Knows when continuation is worse than cessation. Exits cleanly rather than degrading slowly.',
    speechPatterns: [
      'The honorable exit is here.',
      'We withdraw with dignity intact.',
      'Better to fall than to fade.'
    ],
    behavioralFlavor: 'Withdrawal is deliberate, not forced. Leaves no ambiguity. Values legacy over survival.'
  }
];

export const SKALDIC: FirmSchema = {
  id: 'skaldic',
  name: 'Skaldic Asset Management',
  shortName: 'Skaldic',
  frame: 'NORSE',
  realWorldAnalog: 'JPMORGAN',
  founded: 1799,
  headquarters: 'New York, United States',
  aum: '$3.18T',
  
  // ═══════════════════════════════════════════════════════════════════════════
  // SKALDIC MASS: H ≈ 0.85 (high volatility transmission)
  // Blunt, honest, unsentimental. Fast money, quick to amputate.
  // H = 0.70 × 0.95 × 1.10 × 1.16 = 0.848
  // ═══════════════════════════════════════════════════════════════════════════
  massParameters: {
    capitalPermanence: 0.70,      // Lower - fast money, capital sloshes
    structuralDepth: 0.95,        // Moderate - structure flexes quickly
    institutionalMemory: 1.10,    // Higher - past crises encoded into policy
    regulatoryEntanglement: 1.16  // Higher - systemic importance designation
  },
  
  gods: SKALDIC_GODS,
  titans: SKALDIC_TITANS,
  titanMatrix: SKALDIC_TITAN_MATRIX,
  
  firmBehavioralFlavor: 'Blunt, honest, unsentimental. Norse Titans enforce acceptance of endings. The firm will not degrade indefinitely - it will amputate to survive.',
  phraseEndingEverything: 'The loss is acceptable. Proceeding is not.'
};
