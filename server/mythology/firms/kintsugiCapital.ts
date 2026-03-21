/**
 * KINTSUGI CAPITAL
 * Frame: Japanese
 * Real-World Analog: Fidelity
 * 
 * Japanese Titans enforce discipline through mastery.
 * The five disciplines are not negotiable.
 * Execution Integrity, Process Honor, Incremental Mastery,
 * Failure Containment, Craft Memory.
 */

import { FirmSchema, GodRole, TitanRole, TitanMatrix, GodVector, BASELINE_GOD_VECTORS } from '../schemas';

function applyDeltas(base: GodVector, deltas: Partial<GodVector>): GodVector {
  return { ...base, ...deltas };
}

const KINTSUGI_TITAN_MATRIX: TitanMatrix = {
  continuity_threshold: 0.20,
  timing_window: 0.25,
  delay_floor: 0.45,
  irreversibility_gate: 0.20,
  clearing_reserve: 0.50
};

const KINTSUGI_GODS: GodRole[] = [
  {
    function: 'SOVEREIGN_AUTHORITY',
    humanName: 'Yamamoto Takeshi',
    title: 'Chief Executive Officer',
    mythologicalArchetype: 'Tennō',
    vector: applyDeltas(BASELINE_GOD_VECTORS.SOVEREIGN_AUTHORITY, {
      authority_claim: 0.80,
      aggression: 0.45,
      patience: 0.65,
      narrative_bias: 0.60
    }),
    operationalPurpose: 'Heavenly authority expressed through restraint',
    failureMode: 'Authority diminished by its own exercise',
    historicalScars: ['Learned that silence can be louder than command', 'Presence is authority; speech is not required']
  },
  {
    function: 'STRATEGIC_INTELLIGENCE',
    humanName: 'Tanaka Hikari',
    title: 'Chief Investment Officer',
    mythologicalArchetype: 'Amaterasu',
    vector: applyDeltas(BASELINE_GOD_VECTORS.STRATEGIC_INTELLIGENCE, {
      foresight: 0.98,
      patience: 0.85,
      narrative_bias: 0.65
    }),
    operationalPurpose: 'Light that reveals without blinding',
    failureMode: 'Illumination that makes shadows sharper',
    historicalScars: ['The sun rises daily; consistency is power']
  },
  {
    function: 'EXECUTION_FORCE',
    humanName: 'Watanabe Raiden',
    title: 'Chief Execution Officer',
    mythologicalArchetype: 'Susanoo',
    vector: applyDeltas(BASELINE_GOD_VECTORS.EXECUTION_FORCE, {
      aggression: 0.85,
      patience: 0.15,
      risk_tolerance: 0.85
    }),
    operationalPurpose: 'Storm force contained by discipline',
    failureMode: 'Power without control is exile',
    historicalScars: ['Japanese firms reduce aggression slightly - but storms still break', 'Chaos serves order, eventually']
  },
  {
    function: 'TRANSMISSION_SYSTEMS',
    humanName: 'Suzuki Kaori',
    title: 'Chief Systems Officer',
    mythologicalArchetype: 'Ame-no-Uzume',
    vector: applyDeltas(BASELINE_GOD_VECTORS.TRANSMISSION_SYSTEMS, {
      narrative_bias: 0.90,
      adaptability: 0.90,
      patience: 0.55
    }),
    operationalPurpose: 'Joy and performance that draws others out',
    failureMode: 'Entertainment masks the serious work',
    historicalScars: ['The dance brings light back to the world']
  },
  {
    function: 'RISK_DRAG',
    humanName: 'Nakamura Mugen',
    title: 'Chief Risk Officer',
    mythologicalArchetype: 'Mono no Aware',
    vector: applyDeltas(BASELINE_GOD_VECTORS.RISK_DRAG, {
      patience: 0.98,
      foresight: 0.85,
      narrative_bias: 0.55
    }),
    operationalPurpose: 'Awareness of impermanence; beauty in transience',
    failureMode: 'Melancholy that sees endings before beginnings',
    historicalScars: ['All things pass; planning for permanence is folly']
  },
  {
    function: 'FORESIGHT_WARNING',
    humanName: 'Ito Misaki',
    title: 'Head of Strategic Foresight',
    mythologicalArchetype: 'Miko',
    vector: applyDeltas(BASELINE_GOD_VECTORS.FORESIGHT_WARNING, {
      foresight: 0.99,
      adaptability: 0.88,
      narrative_bias: 0.70
    }),
    operationalPurpose: 'Shrine maiden who speaks for what cannot be seen',
    failureMode: 'Messages from the invisible often go unheeded',
    historicalScars: ['The kami speak; mortals often do not listen']
  },
  {
    function: 'CONSEQUENCE_ENFORCEMENT',
    humanName: 'Sato Enma',
    title: 'Chief Compliance Officer',
    mythologicalArchetype: 'Enma',
    vector: applyDeltas(BASELINE_GOD_VECTORS.CONSEQUENCE_ENFORCEMENT, {
      authority_claim: 0.88,
      patience: 0.45,
      narrative_bias: 0.25
    }),
    operationalPurpose: 'King of judgment; weighs all deeds',
    failureMode: 'Justice without mercy; accounting without forgiveness',
    historicalScars: ['The ledger is always balanced; karma is exact']
  },
  {
    function: 'NARRATIVE_OPTICS',
    humanName: 'Kobayashi Hinata',
    title: 'Chief Communications Officer',
    mythologicalArchetype: 'Kagutsuchi',
    vector: applyDeltas(BASELINE_GOD_VECTORS.NARRATIVE_OPTICS, {
      narrative_bias: 0.88,
      risk_tolerance: 0.40,
      aggression: 0.20
    }),
    operationalPurpose: 'Fire that illuminates and transforms',
    failureMode: 'Creation and destruction are the same flame',
    historicalScars: ['What burns away reveals what remains']
  },
  {
    function: 'WEALTH_GROWTH',
    humanName: 'Mori Inari',
    title: 'Chief Growth Officer',
    mythologicalArchetype: 'Inari',
    vector: applyDeltas(BASELINE_GOD_VECTORS.WEALTH_GROWTH, {
      patience: 0.80,
      foresight: 0.70,
      adaptability: 0.75
    }),
    operationalPurpose: 'Fertility, rice, industry; growth through cultivation',
    failureMode: 'Abundance requires proper offering; neglect brings famine',
    historicalScars: ['The foxes know when the harvest will be good']
  },
  {
    function: 'DEATH_RESET',
    humanName: 'Hayashi Yomi',
    title: 'Head of Portfolio Resolution',
    mythologicalArchetype: 'Izanami',
    vector: applyDeltas(BASELINE_GOD_VECTORS.DEATH_RESET, {
      patience: 0.92,
      authority_claim: 0.88,
      adaptability: 0.35
    }),
    operationalPurpose: 'Queen of the land of the dead; endings with dignity',
    failureMode: 'Some returns from death are not possible; some doors close forever',
    historicalScars: ['What descends to Yomi does not return unchanged']
  }
];

const KINTSUGI_TITANS: TitanRole[] = [
  {
    function: 'CONTINUITY',
    humanName: 'Dr. Takahashi',
    title: 'Chair, Discipline of Impermanence',
    house: 'The Discipline of Impermanence',
    mythologicalArchetype: 'Impermanence',
    constraintEnforced: 'All things change. The discipline is to change with them, not to resist.',
    speechPatterns: [
      'This would damage the discipline.',
      'The form must be preserved.',
      'Continuity requires acceptance of change.'
    ],
    behavioralFlavor: 'Impeccably polite, absolutely inflexible. Discomfort comes from opposing them, not from their manner.'
  },
  {
    function: 'TIMING',
    humanName: 'Ms. Mori',
    title: 'Chair, Discipline of Ma',
    house: 'The Discipline of Ma',
    mythologicalArchetype: 'Ma',
    constraintEnforced: 'The space between. Timing is not about action but about the pause that precedes it.',
    speechPatterns: [
      'The interval has not completed.',
      'We await the proper spacing.',
      'Ma must be honored.'
    ],
    behavioralFlavor: 'Understands that the space between notes makes music. Action without pause is noise.'
  },
  {
    function: 'DELAY',
    humanName: 'Mr. Sato',
    title: 'Chair, Discipline of Interval',
    house: 'The Discipline of Interval',
    mythologicalArchetype: 'Interval',
    constraintEnforced: 'Proper intervals must be observed. Rushing dishonors the process.',
    speechPatterns: [
      'The interval has not been observed.',
      'Patience is the discipline.',
      'We proceed when the process completes.'
    ],
    behavioralFlavor: 'Every tea ceremony takes exactly as long as it should. Every decision deserves its interval.'
  },
  {
    function: 'IRREVERSIBILITY',
    humanName: 'Chair Ito',
    title: 'Chair, Discipline of Karma',
    house: 'The Discipline of Karma',
    mythologicalArchetype: 'Karma',
    constraintEnforced: 'Actions create consequences. Some consequences cannot be undone.',
    speechPatterns: [
      'The karma of this action is unacceptable.',
      'This cannot be unwound.',
      'The consequence exceeds the benefit.'
    ],
    behavioralFlavor: 'Speaks of cause and effect with absolute certainty. Karma is mathematics, not metaphor.'
  },
  {
    function: 'CLEARING',
    humanName: 'Ms. Nakamura',
    title: 'Chair, Discipline of Mu',
    house: 'The Discipline of Mu',
    mythologicalArchetype: 'Mu',
    constraintEnforced: 'Emptiness. Not-having. The space where nothing exists is also form.',
    speechPatterns: [
      'The reserve remains empty.',
      'Mu cannot be filled.',
      'The absence is intentional.'
    ],
    behavioralFlavor: 'Understands that some resources must remain untouched. Emptiness is a kind of fullness.'
  }
];

export const KINTSUGI_CAPITAL: FirmSchema = {
  id: 'kintsugi-capital',
  name: 'Kintsugi Capital',
  shortName: 'Kintsugi',
  frame: 'JAPANESE',
  realWorldAnalog: 'FIDELITY',
  founded: 1868,
  headquarters: 'Tokyo, Japan',
  aum: '$1.87T',
  
  // ═══════════════════════════════════════════════════════════════════════════
  // KINTSUGI MASS: H ≈ 0.80 (precision, low tolerance)
  // Impeccably polite, absolutely inflexible. Narrow execution windows.
  // H = 0.85 × 1.20 × 0.90 × 0.87 = 0.798
  // ═══════════════════════════════════════════════════════════════════════════
  massParameters: {
    capitalPermanence: 0.85,      // Moderate - some capital mobility
    structuralDepth: 1.20,        // High - rigid discipline, many layers
    institutionalMemory: 0.90,    // Moderate - tradition matters but evolves
    regulatoryEntanglement: 0.87  // Moderate - domestic regulatory ties
  },
  
  gods: KINTSUGI_GODS,
  titans: KINTSUGI_TITANS,
  titanMatrix: KINTSUGI_TITAN_MATRIX,
  
  firmBehavioralFlavor: 'Impeccably polite, absolutely inflexible. Deeply uncomfortable to oppose. The discipline is preserved through perfect form.',
  phraseEndingEverything: 'This would damage the discipline.'
};
