/**
 * HELIOS STRATEGIC PARTNERS
 * Frame: Greek
 * Real-World Analog: BlackRock
 * 
 * The canonical template. Greek mythology is the clearest reference lattice
 * for humans to recognize the pattern. Once players understand Helios,
 * every other firm "clicks".
 */

import { FirmSchema, GodRole, TitanRole, TitanMatrix, BASELINE_GOD_VECTORS } from '../schemas';

const HELIOS_TITAN_MATRIX: TitanMatrix = {
  continuity_threshold: 0.15,
  timing_window: 0.20,
  delay_floor: 0.30,
  irreversibility_gate: 0.40,
  clearing_reserve: 0.60
};

const HELIOS_GODS: GodRole[] = [
  {
    function: 'SOVEREIGN_AUTHORITY',
    humanName: 'Giannis Kostanopoulos',
    title: 'Chief Executive Officer',
    mythologicalArchetype: 'Zeus',
    vector: { ...BASELINE_GOD_VECTORS.SOVEREIGN_AUTHORITY },
    operationalPurpose: 'Final decision under ambiguity; absorbs blame',
    failureMode: 'Permitted rage that exhausts itself against constraints it cannot name',
    historicalScars: ['Learned proximity is not inheritance', 'Runs the firm but does not govern it']
  },
  {
    function: 'STRATEGIC_INTELLIGENCE',
    humanName: 'Marina Stratton',
    title: 'Chief Investment Officer',
    mythologicalArchetype: 'Athena',
    vector: { ...BASELINE_GOD_VECTORS.STRATEGIC_INTELLIGENCE },
    operationalPurpose: 'Long-horizon planning, boundary sensing',
    failureMode: 'Intelligence that reveals ceilings, not paths',
    historicalScars: ['Learned Helios resists reconfiguration, not intelligence', 'Optimizes within boundaries never stated']
  },
  {
    function: 'EXECUTION_FORCE',
    humanName: 'Andreas Kouris',
    title: 'Chief Execution Officer',
    mythologicalArchetype: 'Ares',
    vector: { ...BASELINE_GOD_VECTORS.EXECUTION_FORCE },
    operationalPurpose: 'Forceful action, visible failure',
    failureMode: 'Quarantined for believing action solves structure',
    historicalScars: ['Pushed too hard, too fast', 'Assumed momentum equals legitimacy', 'Gradually starved of relevance, not fired']
  },
  {
    function: 'TRANSMISSION_SYSTEMS',
    humanName: 'Rafael Ionescu',
    title: 'Chief Systems & Connectivity Officer',
    mythologicalArchetype: 'Hermes',
    vector: { ...BASELINE_GOD_VECTORS.TRANSMISSION_SYSTEMS },
    operationalPurpose: 'Information flow, speed, signaling',
    failureMode: 'Built systems that worked too well - got shut down',
    historicalScars: ['Learned truth is not rejected, it is throttled', 'Designs tools with survivable velocity (48-72hr delays)']
  },
  {
    function: 'RISK_DRAG',
    humanName: 'Julian Mercer',
    title: 'Chief Risk & Review Officer',
    mythologicalArchetype: 'Chronos-echo',
    vector: { ...BASELINE_GOD_VECTORS.RISK_DRAG },
    operationalPurpose: 'Slowdown, erosion, survivability',
    failureMode: 'Patience refined into erosion',
    historicalScars: ['Removed from Helios twice, both times quietly', 'Learned survival requires different intelligence than success']
  },
  {
    function: 'FORESIGHT_WARNING',
    humanName: 'Isabella Moreau',
    title: 'Head of Strategic Foresight / Macrosystems',
    mythologicalArchetype: 'Cassandra',
    vector: { ...BASELINE_GOD_VECTORS.FORESIGHT_WARNING },
    operationalPurpose: 'Early signals ignored until late',
    failureMode: 'Lives permanently ahead of consensus, behind action',
    historicalScars: ['Never announces arrival, just appears', 'Compresses optimism, makes ideas feel premature']
  },
  {
    function: 'CONSEQUENCE_ENFORCEMENT',
    humanName: 'Eleni Theodorou',
    title: 'Chief Compliance & Consequence Officer',
    mythologicalArchetype: 'Nemesis',
    vector: { ...BASELINE_GOD_VECTORS.CONSEQUENCE_ENFORCEMENT },
    operationalPurpose: 'Punishment after breach',
    failureMode: 'When something goes wrong, decides who survives',
    historicalScars: ['Triggered by Titan irreversibility breaches']
  },
  {
    function: 'NARRATIVE_OPTICS',
    humanName: 'Demetrios Karas',
    title: 'Chief Communications Officer',
    mythologicalArchetype: 'Apollo',
    vector: { ...BASELINE_GOD_VECTORS.NARRATIVE_OPTICS },
    operationalPurpose: 'Market story, legitimacy framing',
    failureMode: 'Can reframe anything except the truth',
    historicalScars: ['Learns which stories the firm needs told']
  },
  {
    function: 'WEALTH_GROWTH',
    humanName: 'Helena Papadakis',
    title: 'Chief Growth Officer',
    mythologicalArchetype: 'Demeter',
    vector: { ...BASELINE_GOD_VECTORS.WEALTH_GROWTH },
    operationalPurpose: 'Growth, abundance, material cycles',
    failureMode: 'Growth that cannot be sustained becomes burden',
    historicalScars: ['Knows when harvest is possible and when it is premature']
  },
  {
    function: 'DEATH_RESET',
    humanName: 'Nikos Stavridis',
    title: 'Head of Portfolio Resolution',
    mythologicalArchetype: 'Nyx',
    vector: { ...BASELINE_GOD_VECTORS.DEATH_RESET },
    operationalPurpose: 'Capital death, forgetting, cleansing',
    failureMode: 'Rare, terminal, unavoidable',
    historicalScars: ['Called only when positions must die cleanly', 'The firm does not remember what Stavridis ends']
  }
];

const HELIOS_TITANS: TitanRole[] = [
  {
    function: 'CONTINUITY',
    humanName: 'Dr. Aurelios',
    title: 'Chair, Continuity & Contract Survival',
    house: 'House of Aurelios',
    mythologicalArchetype: 'Chronos',
    constraintEnforced: 'Contracts outlive rulers. Every binding agreement that outlives a regime does so because it passed through Aurelios.',
    speechPatterns: [
      'This is not recognized.',
      'The firm will not proceed.',
      'Continuity requires patience.'
    ],
    behavioralFlavor: 'Formal, ancient, unhurried. The ordinal matters. No one refers to the individual - they say Aurelios.'
  },
  {
    function: 'TIMING',
    humanName: 'Ms. Kallistratou',
    title: 'Chair, Timing & Phase Discipline',
    house: 'House of Kallistratou',
    mythologicalArchetype: 'Kallistratou',
    constraintEnforced: 'Nothing enters early. Nothing enters late. Noise must exhaust itself before capital is permitted to move.',
    speechPatterns: [
      'The timing is incorrect.',
      'The moment has not arrived.',
      'Patience until clarity.'
    ],
    behavioralFlavor: 'If Kallistratou has not appeared, the moment is wrong - even if the data says otherwise.'
  },
  {
    function: 'DELAY',
    humanName: 'Mr. Nomikos',
    title: 'Chair, Delay & Filtration',
    house: 'House of Nomikos',
    mythologicalArchetype: 'Nomikos',
    constraintEnforced: 'Urgency is treated as contamination. Requests that demand speed are automatically suspect.',
    speechPatterns: [
      'This will require time.',
      'Urgency is not grounds for action.',
      'The firm survives because we do not panic.'
    ],
    behavioralFlavor: 'The firm survives because Nomikos ensures panic never becomes policy. People wait because Nomikos always has.'
  },
  {
    function: 'IRREVERSIBILITY',
    humanName: 'Mr. Petronas',
    title: 'Chair, Irreversibility',
    house: 'House of Petronas',
    mythologicalArchetype: 'Petronas',
    constraintEnforced: 'Certain actions cannot be undone. Petronas exists to decide which actions those are - and to prevent them.',
    speechPatterns: [
      'That outcome cannot be unwound.',
      'This crosses a line we do not cross.',
      'The firm will not proceed.'
    ],
    behavioralFlavor: 'Petronas does not argue. Petronas does not compromise. If Petronas withdraws recognition, the action ceases to exist.'
  },
  {
    function: 'CLEARING',
    humanName: 'Ms. Leonti',
    title: 'Chair, Clearing & Absence',
    house: 'House of Leonti',
    mythologicalArchetype: 'Leonti',
    constraintEnforced: 'Vast pools of capital exist whose primary function is confidence, not growth. When markets fall, Leonti does nothing - and that is why they stabilize.',
    speechPatterns: [
      'Clearing will not occur.',
      'The capital remains at rest.',
      'Movement is not required.'
    ],
    behavioralFlavor: 'When markets survive, no one thanks Leonti, because nothing visible occurred. Leonti governs by absence.'
  }
];

export const HELIOS: FirmSchema = {
  id: 'helios',
  name: 'Helios Strategic Partners',
  shortName: 'Helios',
  frame: 'GREEK',
  realWorldAnalog: 'BLACKROCK',
  founded: 1604,
  headquarters: 'London, United Kingdom',
  aum: '$3.62T',
  
  // ═══════════════════════════════════════════════════════════════════════════
  // HELIOS MASS: H ≈ 1.587 (baseline gravity well, highest relative mass)
  // Capital resists motion, structure is ancient, systemic weight
  // H = 1.20 × 1.25 × 1.15 × 0.92 = 1.587
  // ═══════════════════════════════════════════════════════════════════════════
  massParameters: {
    capitalPermanence: 1.20,      // Highest - sticky capital, pension/sovereign base
    structuralDepth: 1.25,        // Highest - many committees, slow direction changes
    institutionalMemory: 1.15,    // High - past never dies, "we've always done it this way"
    regulatoryEntanglement: 0.92  // Moderate - systemic but not sovereign
  },
  
  gods: HELIOS_GODS,
  titans: HELIOS_TITANS,
  titanMatrix: HELIOS_TITAN_MATRIX,
  
  firmBehavioralFlavor: 'Formal, ancient, unhurried. Helios is not a participant in markets - Helios is MASS. Markets curve around it.',
  phraseEndingEverything: 'The firm will not proceed.'
};
