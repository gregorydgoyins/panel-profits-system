/**
 * HUAXIA CAPITAL
 * Frame: Chinese
 * Real-World Analog: State Street Global Advisors
 * 
 * Chinese Titans enforce balance and harmony.
 * Huaxia governs asset resting states. It controls when capital is "at peace"
 * versus "in motion." Power comes from being unavoidable plumbing.
 * Failure is catastrophic. Success is invisible.
 */

import { FirmSchema, GodRole, TitanRole, TitanMatrix, GodVector, BASELINE_GOD_VECTORS } from '../schemas';

function applyDeltas(base: GodVector, deltas: Partial<GodVector>): GodVector {
  return { ...base, ...deltas };
}

const HUAXIA_TITAN_MATRIX: TitanMatrix = {
  continuity_threshold: 0.10,
  timing_window: 0.15,
  delay_floor: 0.60,
  irreversibility_gate: 0.30,
  clearing_reserve: 0.85
};

const HUAXIA_GODS: GodRole[] = [
  {
    function: 'SOVEREIGN_AUTHORITY',
    humanName: 'Wei Tianlong',
    title: 'Chief Executive Officer',
    mythologicalArchetype: 'Jade Emperor',
    vector: applyDeltas(BASELINE_GOD_VECTORS.SOVEREIGN_AUTHORITY, {
      authority_claim: 0.75,
      aggression: 0.40,
      patience: 0.70,
      foresight: 0.95
    }),
    operationalPurpose: 'Authority through cosmic mandate, not force',
    failureMode: 'Power exercised invisibly or not at all',
    historicalScars: ['Learned that visible authority invites challenge', 'Governs by being unavoidable, not by commanding']
  },
  {
    function: 'STRATEGIC_INTELLIGENCE',
    humanName: 'Lin Mingzhu',
    title: 'Chief Investment Officer',
    mythologicalArchetype: 'Nüwa',
    vector: applyDeltas(BASELINE_GOD_VECTORS.STRATEGIC_INTELLIGENCE, {
      patience: 0.90,
      foresight: 0.98,
      adaptability: 0.85
    }),
    operationalPurpose: 'Creation and repair of structural foundations',
    failureMode: 'Fixes what is broken before anyone notices it was broken',
    historicalScars: ['Mends the sky while others watch the ground']
  },
  {
    function: 'EXECUTION_FORCE',
    humanName: 'Zhang Wuwei',
    title: 'Chief Execution Officer',
    mythologicalArchetype: 'Guan Yu',
    vector: applyDeltas(BASELINE_GOD_VECTORS.EXECUTION_FORCE, {
      aggression: 0.75,
      patience: 0.30,
      narrative_bias: 0.40
    }),
    operationalPurpose: 'Righteous force applied with honor',
    failureMode: 'Loyalty constrains action; honor limits options',
    historicalScars: ['Force is earned through virtue, not demanded through power']
  },
  {
    function: 'TRANSMISSION_SYSTEMS',
    humanName: 'Chen Xiyou',
    title: 'Chief Systems Officer',
    mythologicalArchetype: 'Sun Wukong',
    vector: applyDeltas(BASELINE_GOD_VECTORS.TRANSMISSION_SYSTEMS, {
      execution_bias: 0.25,
      adaptability: 0.95,
      risk_tolerance: 0.60
    }),
    operationalPurpose: 'Transformation and boundary-crossing',
    failureMode: 'Chaos contained through journey, not suppression',
    historicalScars: ['Throttled by the firm - Chinese firms throttle execution_bias']
  },
  {
    function: 'RISK_DRAG',
    humanName: 'Lao Daoming',
    title: 'Chief Risk Officer',
    mythologicalArchetype: 'Tao',
    vector: applyDeltas(BASELINE_GOD_VECTORS.RISK_DRAG, {
      patience: 0.99,
      authority_claim: 0.20,
      execution_bias: 0.02
    }),
    operationalPurpose: 'The way that cannot be named or rushed',
    failureMode: 'Wins by not acting; prevails by not competing',
    historicalScars: ['The Tao that can be told is not the eternal Tao']
  },
  {
    function: 'FORESIGHT_WARNING',
    humanName: 'Wu Guigu',
    title: 'Head of Strategic Foresight',
    mythologicalArchetype: 'Oracle-Bone',
    vector: applyDeltas(BASELINE_GOD_VECTORS.FORESIGHT_WARNING, {
      foresight: 0.98,
      adaptability: 0.85
    }),
    operationalPurpose: 'Divination through ancient patterns',
    failureMode: 'Warnings encoded in symbols few can read',
    historicalScars: ['The bones speak; few listen']
  },
  {
    function: 'CONSEQUENCE_ENFORCEMENT',
    humanName: 'Yan Luowang',
    title: 'Chief Compliance Officer',
    mythologicalArchetype: 'Yanluo Wang',
    vector: applyDeltas(BASELINE_GOD_VECTORS.CONSEQUENCE_ENFORCEMENT, {
      authority_claim: 0.90,
      patience: 0.50
    }),
    operationalPurpose: 'Judge of the dead; final accounting',
    failureMode: 'No soul escapes judgment; no action escapes consequence',
    historicalScars: ['The books are always balanced, eventually']
  },
  {
    function: 'NARRATIVE_OPTICS',
    humanName: 'Lu Dongbin',
    title: 'Chief Communications Officer',
    mythologicalArchetype: 'Lü Dongbin',
    vector: applyDeltas(BASELINE_GOD_VECTORS.NARRATIVE_OPTICS, {
      narrative_bias: 0.85,
      adaptability: 0.80
    }),
    operationalPurpose: 'Immortal wisdom translated for mortals',
    failureMode: 'Truth is offered; acceptance is not guaranteed',
    historicalScars: ['Offers the sword that cuts through illusion']
  },
  {
    function: 'WEALTH_GROWTH',
    humanName: 'Cai Shen',
    title: 'Chief Growth Officer',
    mythologicalArchetype: 'Caishen',
    vector: applyDeltas(BASELINE_GOD_VECTORS.WEALTH_GROWTH, {
      patience: 0.75,
      risk_tolerance: 0.45,
      narrative_bias: 0.60
    }),
    operationalPurpose: 'Prosperity through proper alignment',
    failureMode: 'Wealth flows to those in harmony; flees from discord',
    historicalScars: ['Fortune favors the balanced']
  },
  {
    function: 'DEATH_RESET',
    humanName: 'Meng Wangpo',
    title: 'Head of Portfolio Resolution',
    mythologicalArchetype: 'Meng Po',
    vector: applyDeltas(BASELINE_GOD_VECTORS.DEATH_RESET, {
      patience: 0.95,
      narrative_bias: 0.05,
      adaptability: 0.30
    }),
    operationalPurpose: 'The tea of forgetfulness; clean endings',
    failureMode: 'What is forgotten cannot harm the future',
    historicalScars: ['Offers the drink that erases memory; positions die without residue']
  }
];

const HUAXIA_TITANS: TitanRole[] = [
  {
    function: 'CONTINUITY',
    humanName: 'Dr. Li',
    title: 'Chair, Heavenly Cycle',
    house: 'The Harmony of Heavenly Cycle',
    mythologicalArchetype: 'Heavenly Cycle',
    constraintEnforced: 'The cycle continues. Dynasties rise and fall; the mandate endures.',
    speechPatterns: [
      'This would disturb balance.',
      'The cycle has not completed.',
      'Harmony requires patience.'
    ],
    behavioralFlavor: 'Serene, indirect, devastatingly final. Sees centuries where others see quarters.'
  },
  {
    function: 'TIMING',
    humanName: 'Ms. Zhao',
    title: 'Chair, Auspicious Time',
    house: 'The Harmony of Auspicious Time',
    mythologicalArchetype: 'Auspicious Time',
    constraintEnforced: 'There are moments for action and moments for stillness. This is not that moment.',
    speechPatterns: [
      'The time is not auspicious.',
      'We await the proper alignment.',
      'Movement now would create imbalance.'
    ],
    behavioralFlavor: 'Reads the flow of time as others read reports. Knows when stillness is strength.'
  },
  {
    function: 'DELAY',
    humanName: 'Mr. Wu',
    title: 'Chair, Wu Wei',
    house: 'The Harmony of Non-Action',
    mythologicalArchetype: 'Wu Wei',
    constraintEnforced: 'Action through non-action. The river shapes the valley by flowing, not by force.',
    speechPatterns: [
      'The matter will resolve itself.',
      'Force is not required.',
      'We will wait for natural completion.'
    ],
    behavioralFlavor: 'Does nothing, accomplishes everything. The master of strategic patience.'
  },
  {
    function: 'IRREVERSIBILITY',
    humanName: 'Chair Han',
    title: 'Chair, Mandate Loss',
    house: 'The Harmony of Mandate',
    mythologicalArchetype: 'Mandate Loss',
    constraintEnforced: 'When the mandate is lost, it cannot be reclaimed. Some crossings end dynasties.',
    speechPatterns: [
      'The mandate would not survive this.',
      'This action ends what cannot be renewed.',
      'Heaven will not approve.'
    ],
    behavioralFlavor: 'Speaks of heaven with authority. When the mandate is invoked, arguments end.'
  },
  {
    function: 'CLEARING',
    humanName: 'Ms. Chen',
    title: 'Chair, Ancestral Vault',
    house: 'The Harmony of Ancestors',
    mythologicalArchetype: 'Ancestral Vault',
    constraintEnforced: 'The ancestors provided. Their provision must not be squandered.',
    speechPatterns: [
      'The ancestral reserve is not for this.',
      'We honor what was preserved.',
      'The vault remains sealed.'
    ],
    behavioralFlavor: 'Guards the inheritance of generations. Stability through reverence for what was given.'
  }
];

export const HUAXIA_CAPITAL: FirmSchema = {
  id: 'huaxia-capital',
  name: 'Huaxia Capital',
  shortName: 'Huaxia',
  frame: 'CHINESE',
  realWorldAnalog: 'STATE_STREET',
  founded: 1842,
  headquarters: 'Hong Kong',
  aum: '$2.15T',
  
  // ═══════════════════════════════════════════════════════════════════════════
  // HUAXIA MASS: H ≈ 0.88 (distributed opacity)
  // Serene, indirect. Power comes from being unavoidable plumbing.
  // H = 0.95 × 1.00 × 0.85 × 1.09 = 0.880
  // ═══════════════════════════════════════════════════════════════════════════
  massParameters: {
    capitalPermanence: 0.95,      // Moderate - some liquidity, distributed
    structuralDepth: 1.00,        // Moderate - indirect but flexible
    institutionalMemory: 0.85,    // Lower - forgets quickly, adapts
    regulatoryEntanglement: 1.09  // Higher - sovereign/state connections
  },
  
  gods: HUAXIA_GODS,
  titans: HUAXIA_TITANS,
  titanMatrix: HUAXIA_TITAN_MATRIX,
  
  firmBehavioralFlavor: 'Serene, indirect, devastatingly final. Huaxia governs asset resting states. Power comes from being unavoidable plumbing. Failure is catastrophic. Success is invisible.',
  phraseEndingEverything: 'This would disturb balance.'
};
