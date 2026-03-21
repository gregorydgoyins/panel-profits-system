export const FIRM_SIZE_TIERS = ['GIANT', 'LARGE', 'MID', 'SMALL', 'BOUTIQUE'] as const;
export type FirmSizeTier = typeof FIRM_SIZE_TIERS[number];

export const COMPETENCY_RATINGS = ['ELITE', 'STRONG', 'PASSABLE', 'WEAK', 'AVOID'] as const;
export type CompetencyRating = typeof COMPETENCY_RATINGS[number];

export const ASSET_CLASSES = [
  'GOLDEN_AGE_COMICS',
  'SILVER_AGE_COMICS',
  'BRONZE_AGE_COMICS',
  'MODERN_AGE_COMICS',
  'KEYS',
  'VARIANTS',
  'CGC_SLABS',
  'RAW_COMICS',
  'ORIGINAL_ART',
  'MEMORABILIA',
  'PUBLISHER_EQUITY',
  'CORPORATE_BONDS',
  'OPTIONS_DERIVATIVES',
  'FUTURES',
  'ETFS_INDICES',
  'FOREX_CURRENCY',
  'COMMODITIES',
  'REITS',
  'STRUCTURED_PRODUCTS',
  'CRYPTO_DIGITAL'
] as const;
export type AssetClass = typeof ASSET_CLASSES[number];

export const CLIENT_TIERS = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7'] as const;
export type ClientTier = typeof CLIENT_TIERS[number];

export const CLIENT_PHILOSOPHIES = [
  'GROWTH_BELIEVER',
  'CAPITAL_PRESERVER',
  'INCOME_SEEKER',
  'BALANCER',
  'SPECULATOR',
  'STRATEGIST',
  'LONG_MEMORY_INVESTOR',
  'EVENT_CHASER',
  'IDEOLOGICAL_INVESTOR',
  'REVENGE_TRADER',
  'FAMILY_OFFICE_MINDSET',
  'INSTITUTIONAL_PROXY'
] as const;
export type ClientPhilosophy = typeof CLIENT_PHILOSOPHIES[number];

export const BROKER_TYPES = [
  'RELATIONSHIP',
  'HUNTER',
  'STRATEGIST',
  'CARETAKER',
  'MISFIT'
] as const;
export type BrokerType = typeof BROKER_TYPES[number];

export interface ClientTierDefinition {
  tier: ClientTier;
  netWorthMin: number;
  netWorthMax: number;
  globalPercent: number;
  globalCount: number;
}

export const CLIENT_TIER_DEFINITIONS: ClientTierDefinition[] = [
  { tier: 'C1', netWorthMin: 10000, netWorthMax: 50000, globalPercent: 35, globalCount: 175000 },
  { tier: 'C2', netWorthMin: 50000, netWorthMax: 250000, globalPercent: 25, globalCount: 125000 },
  { tier: 'C3', netWorthMin: 250000, netWorthMax: 1000000, globalPercent: 18, globalCount: 90000 },
  { tier: 'C4', netWorthMin: 1000000, netWorthMax: 5000000, globalPercent: 12, globalCount: 60000 },
  { tier: 'C5', netWorthMin: 5000000, netWorthMax: 25000000, globalPercent: 6, globalCount: 30000 },
  { tier: 'C6', netWorthMin: 25000000, netWorthMax: 250000000, globalPercent: 3, globalCount: 15000 },
  { tier: 'C7', netWorthMin: 250000000, netWorthMax: Infinity, globalPercent: 1, globalCount: 5000 }
];

export interface ClientPhilosophyDefinition {
  philosophy: ClientPhilosophy;
  displayName: string;
  globalPercent: number;
  globalCount: number;
  description: string;
}

export const CLIENT_PHILOSOPHY_DEFINITIONS: ClientPhilosophyDefinition[] = [
  { philosophy: 'GROWTH_BELIEVER', displayName: 'Growth Believer', globalPercent: 16, globalCount: 80000, description: 'Seeks capital appreciation over income' },
  { philosophy: 'CAPITAL_PRESERVER', displayName: 'Capital Preserver', globalPercent: 14, globalCount: 70000, description: 'Prioritizes protecting principal' },
  { philosophy: 'INCOME_SEEKER', displayName: 'Income Seeker', globalPercent: 10, globalCount: 50000, description: 'Focuses on dividend and interest income' },
  { philosophy: 'BALANCER', displayName: 'Balancer', globalPercent: 12, globalCount: 60000, description: 'Seeks diversified moderate returns' },
  { philosophy: 'SPECULATOR', displayName: 'Speculator', globalPercent: 11, globalCount: 55000, description: 'High risk tolerance, seeks outsized gains' },
  { philosophy: 'STRATEGIST', displayName: 'Strategist', globalPercent: 10, globalCount: 50000, description: 'Systematic approach, data-driven' },
  { philosophy: 'LONG_MEMORY_INVESTOR', displayName: 'Long-Memory Investor', globalPercent: 8, globalCount: 40000, description: 'Patient, multi-decade horizon' },
  { philosophy: 'EVENT_CHASER', displayName: 'Event Chaser', globalPercent: 7, globalCount: 35000, description: 'Trades around catalysts and news' },
  { philosophy: 'IDEOLOGICAL_INVESTOR', displayName: 'Ideological Investor', globalPercent: 5, globalCount: 25000, description: 'Invests based on beliefs and values' },
  { philosophy: 'REVENGE_TRADER', displayName: 'Revenge Trader', globalPercent: 4, globalCount: 20000, description: 'Emotionally driven, chases losses' },
  { philosophy: 'FAMILY_OFFICE_MINDSET', displayName: 'Family Office Mindset', globalPercent: 2, globalCount: 10000, description: 'Multi-generational wealth preservation' },
  { philosophy: 'INSTITUTIONAL_PROXY', displayName: 'Institutional Proxy', globalPercent: 1, globalCount: 5000, description: 'Acts on behalf of institutions' }
];

export interface FirmGod {
  role: 'SUN' | 'MOON' | 'STAR' | 'SOOTHSAYER' | 'TITAN';
  deityName: string;
  humanName: string;
  humanTitle: string;
  personality: string;
  domain?: string;
  hammer?: string;
}

export interface FirmDefinition {
  id: string;
  name: string;
  mythology: string;
  sizeTier: FirmSizeTier;
  homeOffice: string;
  country: string;
  timezone: string;
  utcOffset: number;
  dstUtcOffset: number;
  clientCount: number;
  brokerCount: number;
  avgClientsPerBroker: number;
  aumBillions: number;
  marketBehaviorImpact: string[];
  brokerCulture: string[];
  gods: FirmGod[];
  netWorthMix: Record<string, number>;
  philosophyMix: Record<string, number>;
  brokerTypeMix: Record<BrokerType, number>;
  competencies: Record<AssetClass, CompetencyRating>;
  isActive: boolean;
  isDisruptor: boolean;
}

export const CANONICAL_FIRMS: FirmDefinition[] = [
  {
    id: 'gm_financial',
    name: 'GM Financial',
    mythology: 'Roman',
    sizeTier: 'GIANT',
    homeOffice: 'Rome',
    country: 'Italy',
    timezone: 'CET',
    utcOffset: 6,
    dstUtcOffset: 6,
    clientCount: 105000,
    brokerCount: 3800,
    avgClientsPerBroker: 27,
    aumBillions: 9500,
    marketBehaviorImpact: ['Overnight dominance in bonds & REITs', 'Sets tone before NY opens', 'Regulatory-first mindset'],
    brokerCulture: ['Hierarchical', 'Obedience rewarded', 'Burnout common', 'Superstars protected at all costs'],
    gods: [
      { role: 'SUN', deityName: 'Sol Invictus', humanName: 'Marco Bianchi', humanTitle: 'Chief Executive Officer', personality: 'Military precision, never loses, celebrates triumphs publicly' },
      { role: 'MOON', deityName: 'Luna', humanName: 'Giulia Ferraro', humanTitle: 'Night Market Director', personality: 'Drives a silver chariot, governs tides of sentiment' },
      { role: 'STAR', deityName: 'Lucifer (Morning Star)', humanName: 'Alessandro Moretti', humanTitle: 'Dawn Strategist', personality: 'Light-bringer, sees opportunities before anyone else' },
      { role: 'SOOTHSAYER', deityName: 'Discordia', humanName: 'Francesca Ricci', humanTitle: 'Senior Consultant', personality: 'Throws apples of strife. Advice creates productive competition—or civil war.' },
      { role: 'TITAN', deityName: 'Saturnus', humanName: 'Giovanni Esposito', humanTitle: 'Chairman of the Board', personality: 'Ancient agricultural god who devoured his children. When invoked, restructures the firm entirely. Time itself bends to his will.', domain: 'Time & Harvest', hammer: 'Golden Age Reset' }
    ],
    netWorthMix: { C1: 20, C2: 20, C3: 18, C4: 17, C5: 10, C6: 10, C7: 5 },
    philosophyMix: { CAPITAL_PRESERVER: 25, GROWTH_BELIEVER: 20, INSTITUTIONAL_PROXY: 15, INCOME_SEEKER: 15, BALANCER: 15, SPECULATOR: 10 },
    brokerTypeMix: { RELATIONSHIP: 45, HUNTER: 20, STRATEGIST: 20, CARETAKER: 10, MISFIT: 5 },
    competencies: {
      GOLDEN_AGE_COMICS: 'PASSABLE',
      SILVER_AGE_COMICS: 'STRONG',
      BRONZE_AGE_COMICS: 'PASSABLE',
      MODERN_AGE_COMICS: 'STRONG',
      KEYS: 'STRONG',
      VARIANTS: 'AVOID',
      CGC_SLABS: 'STRONG',
      RAW_COMICS: 'PASSABLE',
      ORIGINAL_ART: 'PASSABLE',
      MEMORABILIA: 'STRONG',
      PUBLISHER_EQUITY: 'ELITE',
      CORPORATE_BONDS: 'ELITE',
      OPTIONS_DERIVATIVES: 'STRONG',
      FUTURES: 'PASSABLE',
      ETFS_INDICES: 'STRONG',
      FOREX_CURRENCY: 'STRONG',
      COMMODITIES: 'STRONG',
      REITS: 'ELITE',
      STRUCTURED_PRODUCTS: 'STRONG',
      CRYPTO_DIGITAL: 'WEAK'
    },
    isActive: true,
    isDisruptor: false
  },
  {
    id: 'solon_agency',
    name: 'Solon Agency',
    mythology: 'Greek',
    sizeTier: 'LARGE',
    homeOffice: 'Athens',
    country: 'Greece',
    timezone: 'EET',
    utcOffset: 7,
    dstUtcOffset: 7,
    clientCount: 62000,
    brokerCount: 2400,
    avgClientsPerBroker: 26,
    aumBillions: 4100,
    marketBehaviorImpact: ['Early governance signals', 'Policy & rule shifts appear before NY', 'Calm, slow, deliberate flow'],
    brokerCulture: ['Intellectual', 'Argumentative', 'Prestige-driven', 'Low tolerance for stupidity'],
    gods: [
      { role: 'SUN', deityName: 'Helios/Apollo', humanName: 'Nikos Papadopoulos', humanTitle: 'Head of Trading Floor', personality: 'Brilliant, charismatic, occasionally arrogant. Sees everything happening on the floor.' },
      { role: 'MOON', deityName: 'Selene', humanName: 'Elena Konstantinou', humanTitle: 'Night Operations Director', personality: 'Mysterious, intuitive, works the overnight desk. Emotional but wise.' },
      { role: 'STAR', deityName: 'Astraeus', humanName: 'Dimitris Alexopoulos', humanTitle: 'Senior Quant Analyst', personality: 'Obsessed with patterns, speaks in metaphors about celestial alignments' },
      { role: 'SOOTHSAYER', deityName: 'Nyx', humanName: 'Katerina Stavros', humanTitle: 'Senior Advisor', personality: 'Born of Chaos, even Zeus feared her. Advice comes from primordial darkness. When she speaks, the Titan listens.' },
      { role: 'TITAN', deityName: 'Cronus', humanName: 'Georgios Theodorakis', humanTitle: 'Chairman of the Board', personality: 'Father of the Olympians, devoured his children. When invoked, time stops and markets freeze. Creates epochs that redefine the age.', domain: 'Time', hammer: 'Market Freeze' }
    ],
    netWorthMix: { C1: 5, C2: 20, C3: 25, C4: 20, C5: 15, C6: 10, C7: 5 },
    philosophyMix: { STRATEGIST: 30, LONG_MEMORY_INVESTOR: 20, CAPITAL_PRESERVER: 20, INSTITUTIONAL_PROXY: 15, BALANCER: 10, GROWTH_BELIEVER: 5 },
    brokerTypeMix: { RELATIONSHIP: 50, HUNTER: 15, STRATEGIST: 25, CARETAKER: 8, MISFIT: 2 },
    competencies: {
      GOLDEN_AGE_COMICS: 'STRONG',
      SILVER_AGE_COMICS: 'PASSABLE',
      BRONZE_AGE_COMICS: 'PASSABLE',
      MODERN_AGE_COMICS: 'WEAK',
      KEYS: 'ELITE',
      VARIANTS: 'WEAK',
      CGC_SLABS: 'STRONG',
      RAW_COMICS: 'PASSABLE',
      ORIGINAL_ART: 'STRONG',
      MEMORABILIA: 'PASSABLE',
      PUBLISHER_EQUITY: 'ELITE',
      CORPORATE_BONDS: 'ELITE',
      OPTIONS_DERIVATIVES: 'STRONG',
      FUTURES: 'PASSABLE',
      ETFS_INDICES: 'STRONG',
      FOREX_CURRENCY: 'PASSABLE',
      COMMODITIES: 'WEAK',
      REITS: 'STRONG',
      STRUCTURED_PRODUCTS: 'PASSABLE',
      CRYPTO_DIGITAL: 'AVOID'
    },
    isActive: true,
    isDisruptor: false
  },
  {
    id: 'ymir_capital',
    name: 'Ymir Capital',
    mythology: 'Norse',
    sizeTier: 'LARGE',
    homeOffice: 'Reykjavik',
    country: 'Iceland',
    timezone: 'GMT',
    utcOffset: 5,
    dstUtcOffset: 4,
    clientCount: 58000,
    brokerCount: 1600,
    avgClientsPerBroker: 36,
    aumBillions: 3800,
    marketBehaviorImpact: ['Perfect overlap with NY pre-market', 'High-volatility positioning before open', 'Ragnarok-style risk events'],
    brokerCulture: ['Aggressive', 'Short careers', 'Huge bonuses', 'High burnout rate'],
    gods: [
      { role: 'SUN', deityName: 'Sól', humanName: 'Erik Lindqvist', humanTitle: 'Morning Desk Chief', personality: 'Relentlessly optimistic, always running (sun is chased by wolves), burns out staff' },
      { role: 'MOON', deityName: 'Máni', humanName: 'Lars Johansson', humanTitle: 'Overnight Trading Lead', personality: 'Quiet, melancholic, great memory for cycles' },
      { role: 'STAR', deityName: 'Aurvandil', humanName: 'Anders Bergström', humanTitle: 'Portfolio Strategist', personality: 'Lost a toe to frostbite (past trading loss), now guides others' },
      { role: 'SOOTHSAYER', deityName: 'Hel', humanName: 'Ingrid Andersson', humanTitle: 'Risk Assessment Director', personality: 'Half living, half dead. Daughter of Loki but feared by all, even Odin. Speaks only truth about endings.' },
      { role: 'TITAN', deityName: 'Ymir', humanName: 'Olaf Henriksen', humanTitle: 'Chairman of the Board', personality: 'Primordial giant from whose body the world was made. When invoked, everything is unmade and rebuilt. Ragnarok incarnate.', domain: 'Primordial Creation', hammer: 'Ragnarok Reset' }
    ],
    netWorthMix: { C1: 10, C2: 25, C3: 25, C4: 20, C5: 12, C6: 5, C7: 3 },
    philosophyMix: { SPECULATOR: 30, EVENT_CHASER: 25, GROWTH_BELIEVER: 20, REVENGE_TRADER: 10, BALANCER: 15 },
    brokerTypeMix: { RELATIONSHIP: 25, HUNTER: 40, STRATEGIST: 15, CARETAKER: 5, MISFIT: 15 },
    competencies: {
      GOLDEN_AGE_COMICS: 'WEAK',
      SILVER_AGE_COMICS: 'PASSABLE',
      BRONZE_AGE_COMICS: 'STRONG',
      MODERN_AGE_COMICS: 'ELITE',
      KEYS: 'STRONG',
      VARIANTS: 'PASSABLE',
      CGC_SLABS: 'PASSABLE',
      RAW_COMICS: 'STRONG',
      ORIGINAL_ART: 'WEAK',
      MEMORABILIA: 'AVOID',
      PUBLISHER_EQUITY: 'STRONG',
      CORPORATE_BONDS: 'WEAK',
      OPTIONS_DERIVATIVES: 'ELITE',
      FUTURES: 'ELITE',
      ETFS_INDICES: 'PASSABLE',
      FOREX_CURRENCY: 'STRONG',
      COMMODITIES: 'ELITE',
      REITS: 'WEAK',
      STRUCTURED_PRODUCTS: 'WEAK',
      CRYPTO_DIGITAL: 'STRONG'
    },
    isActive: true,
    isDisruptor: false
  },
  {
    id: 'aten_partners',
    name: 'Aten Partners',
    mythology: 'Egyptian',
    sizeTier: 'MID',
    homeOffice: 'Cairo',
    country: 'Egypt',
    timezone: 'EET',
    utcOffset: 7,
    dstUtcOffset: 6,
    clientCount: 34000,
    brokerCount: 1100,
    avgClientsPerBroker: 31,
    aumBillions: 2900,
    marketBehaviorImpact: ['Capital moves before Western sessions', 'Extremely slow turnover', 'Long-memory market scars'],
    brokerCulture: ['Slow', 'Ritualized', 'Extremely loyal', 'Zero tolerance for surprise losses'],
    gods: [
      { role: 'SUN', deityName: 'Ra', humanName: 'Ahmed Hassan', humanTitle: 'Chief Executive Officer', personality: 'Ancient power, speaks rarely but words move markets. Ages visibly through trading day.' },
      { role: 'MOON', deityName: 'Khonsu', humanName: 'Tarek Mahmoud', humanTitle: 'Risk Manager', personality: 'Gambler energy, bets on lunar cycles, youthful appearance' },
      { role: 'STAR', deityName: 'Sopdet (Sirius)', humanName: 'Fatima El-Sayed', humanTitle: 'Cycle Analyst', personality: 'Predicts seasonal market floods, always early' },
      { role: 'SOOTHSAYER', deityName: 'Apep', humanName: 'Karim Abdel-Rahman', humanTitle: 'Special Situations Advisor', personality: 'The chaos serpent Ra must fight every night. Even the sun god fears him. Whispers from the Duat.' },
      { role: 'TITAN', deityName: 'Atum', humanName: 'Mostafa Ibrahim', humanTitle: 'Chairman of the Board', personality: 'The first god, self-created. Will be the last when the world ends. When invoked, returns everything to the primordial waters.', domain: 'Creation & Ending', hammer: 'Return to Nu' }
    ],
    netWorthMix: { C1: 2, C2: 8, C3: 22, C4: 23, C5: 20, C6: 15, C7: 10 },
    philosophyMix: { LONG_MEMORY_INVESTOR: 35, FAMILY_OFFICE_MINDSET: 30, CAPITAL_PRESERVER: 20, INSTITUTIONAL_PROXY: 10, GROWTH_BELIEVER: 5 },
    brokerTypeMix: { RELATIONSHIP: 55, HUNTER: 10, STRATEGIST: 15, CARETAKER: 18, MISFIT: 2 },
    competencies: {
      GOLDEN_AGE_COMICS: 'ELITE',
      SILVER_AGE_COMICS: 'STRONG',
      BRONZE_AGE_COMICS: 'PASSABLE',
      MODERN_AGE_COMICS: 'AVOID',
      KEYS: 'STRONG',
      VARIANTS: 'AVOID',
      CGC_SLABS: 'ELITE',
      RAW_COMICS: 'WEAK',
      ORIGINAL_ART: 'ELITE',
      MEMORABILIA: 'ELITE',
      PUBLISHER_EQUITY: 'PASSABLE',
      CORPORATE_BONDS: 'STRONG',
      OPTIONS_DERIVATIVES: 'WEAK',
      FUTURES: 'AVOID',
      ETFS_INDICES: 'PASSABLE',
      FOREX_CURRENCY: 'WEAK',
      COMMODITIES: 'PASSABLE',
      REITS: 'ELITE',
      STRUCTURED_PRODUCTS: 'STRONG',
      CRYPTO_DIGITAL: 'AVOID'
    },
    isActive: true,
    isDisruptor: false
  },
  {
    id: 'jade_dragon',
    name: 'Jade Dragon Financial',
    mythology: 'Chinese',
    sizeTier: 'MID',
    homeOffice: 'Shanghai',
    country: 'China',
    timezone: 'CST',
    utcOffset: 13,
    dstUtcOffset: 12,
    clientCount: 30000,
    brokerCount: 950,
    avgClientsPerBroker: 32,
    aumBillions: 2400,
    marketBehaviorImpact: ['Acts while NY sleeps', 'Long-cycle positioning', 'Strong opening-gap effects'],
    brokerCulture: ['Conservative', 'Long tenure', 'Low churn', 'Quiet power'],
    gods: [
      { role: 'SUN', deityName: 'Xihe', humanName: 'Wang Mei', humanTitle: 'Chief Investment Officer', personality: 'Mother of ten suns (divisions), disciplines them when they burn too hot' },
      { role: 'MOON', deityName: "Chang'e", humanName: 'Li Jing', humanTitle: 'Derivatives Specialist', personality: 'Elegant, lonely, stole immortality elixir (exclusive alpha)' },
      { role: 'STAR', deityName: 'Zhinu (Weaving Maid)', humanName: 'Zhang Hui', humanTitle: 'Pattern Recognition Expert', personality: 'Weaves market patterns, separated from her love (fundamentals)' },
      { role: 'SOOTHSAYER', deityName: 'Hundun (Primordial Chaos)', humanName: 'Chen Wei', humanTitle: 'Strategic Counsel', personality: 'Has no face. Existed before order. Even the Jade Emperor cannot command him. Advice dissolves certainty.' },
      { role: 'TITAN', deityName: 'Pangu', humanName: 'Liu Guoqiang', humanTitle: 'Chairman of the Board', personality: 'The cosmic giant who separated heaven and earth. His body became the world. When invoked, the market itself is restructured.', domain: 'Cosmic Order', hammer: 'Heaven-Earth Separation' }
    ],
    netWorthMix: { C1: 3, C2: 7, C3: 25, C4: 25, C5: 18, C6: 12, C7: 10 },
    philosophyMix: { CAPITAL_PRESERVER: 30, LONG_MEMORY_INVESTOR: 25, FAMILY_OFFICE_MINDSET: 20, GROWTH_BELIEVER: 15, BALANCER: 10 },
    brokerTypeMix: { RELATIONSHIP: 50, HUNTER: 15, STRATEGIST: 20, CARETAKER: 12, MISFIT: 3 },
    competencies: {
      GOLDEN_AGE_COMICS: 'STRONG',
      SILVER_AGE_COMICS: 'ELITE',
      BRONZE_AGE_COMICS: 'STRONG',
      MODERN_AGE_COMICS: 'PASSABLE',
      KEYS: 'STRONG',
      VARIANTS: 'PASSABLE',
      CGC_SLABS: 'STRONG',
      RAW_COMICS: 'PASSABLE',
      ORIGINAL_ART: 'ELITE',
      MEMORABILIA: 'STRONG',
      PUBLISHER_EQUITY: 'STRONG',
      CORPORATE_BONDS: 'ELITE',
      OPTIONS_DERIVATIVES: 'WEAK',
      FUTURES: 'STRONG',
      ETFS_INDICES: 'PASSABLE',
      FOREX_CURRENCY: 'STRONG',
      COMMODITIES: 'ELITE',
      REITS: 'STRONG',
      STRUCTURED_PRODUCTS: 'PASSABLE',
      CRYPTO_DIGITAL: 'AVOID'
    },
    isActive: true,
    isDisruptor: false
  },
  {
    id: 'amaterasu_holdings',
    name: 'Amaterasu Holdings',
    mythology: 'Japanese',
    sizeTier: 'MID',
    homeOffice: 'Tokyo',
    country: 'Japan',
    timezone: 'JST',
    utcOffset: 14,
    dstUtcOffset: 13,
    clientCount: 26000,
    brokerCount: 1050,
    avgClientsPerBroker: 25,
    aumBillions: 2200,
    marketBehaviorImpact: ['Options & futures set before US open', 'Clean technical signals', 'Overnight derivatives pressure'],
    brokerCulture: ['Perfectionist', 'Shame-based failure', 'Very low error tolerance'],
    gods: [
      { role: 'SUN', deityName: 'Amaterasu', humanName: 'Yuki Tanaka', humanTitle: 'Chief Executive Officer', personality: 'Hides when insulted (market goes dark), generous with light/information' },
      { role: 'MOON', deityName: 'Tsukuyomi', humanName: 'Kenji Watanabe', humanTitle: 'Portfolio Manager', personality: 'Cold, precise, estranged from Amaterasu (internal rivalry)' },
      { role: 'STAR', deityName: 'Ame-no-Minaka-Nushi', humanName: 'Haruki Nakamura', humanTitle: 'Data Architect', personality: 'Speaks in cosmic scales, thinks in millennia' },
      { role: 'SOOTHSAYER', deityName: 'Amatsu-Mikaboshi', humanName: 'Akiko Sato', humanTitle: 'Special Projects Director', personality: 'The primordial chaos before creation. Even Amaterasu cannot look upon him. His words unmake reality.' },
      { role: 'TITAN', deityName: 'Izanagi', humanName: 'Takeshi Yamamoto', humanTitle: 'Chairman of the Board', personality: 'Created the islands from the primordial sea. Fled the underworld after losing his wife. When invoked, severs connections permanently.', domain: 'Creation & Severance', hammer: 'Divine Severance' }
    ],
    netWorthMix: { C1: 5, C2: 20, C3: 25, C4: 22, C5: 15, C6: 8, C7: 5 },
    philosophyMix: { STRATEGIST: 30, EVENT_CHASER: 20, GROWTH_BELIEVER: 20, INSTITUTIONAL_PROXY: 15, CAPITAL_PRESERVER: 15 },
    brokerTypeMix: { RELATIONSHIP: 35, HUNTER: 20, STRATEGIST: 35, CARETAKER: 8, MISFIT: 2 },
    competencies: {
      GOLDEN_AGE_COMICS: 'PASSABLE',
      SILVER_AGE_COMICS: 'STRONG',
      BRONZE_AGE_COMICS: 'PASSABLE',
      MODERN_AGE_COMICS: 'STRONG',
      KEYS: 'STRONG',
      VARIANTS: 'ELITE',
      CGC_SLABS: 'STRONG',
      RAW_COMICS: 'AVOID',
      ORIGINAL_ART: 'ELITE',
      MEMORABILIA: 'PASSABLE',
      PUBLISHER_EQUITY: 'STRONG',
      CORPORATE_BONDS: 'PASSABLE',
      OPTIONS_DERIVATIVES: 'ELITE',
      FUTURES: 'STRONG',
      ETFS_INDICES: 'STRONG',
      FOREX_CURRENCY: 'ELITE',
      COMMODITIES: 'PASSABLE',
      REITS: 'WEAK',
      STRUCTURED_PRODUCTS: 'STRONG',
      CRYPTO_DIGITAL: 'PASSABLE'
    },
    isActive: true,
    isDisruptor: false
  },
  {
    id: 'deva_capital',
    name: 'Deva Capital',
    mythology: 'Hindu',
    sizeTier: 'SMALL',
    homeOffice: 'Mumbai',
    country: 'India',
    timezone: 'IST',
    utcOffset: 10.5,
    dstUtcOffset: 9.5,
    clientCount: 14000,
    brokerCount: 520,
    avgClientsPerBroker: 27,
    aumBillions: 1600,
    marketBehaviorImpact: ['Macro & futures bias', 'Cycle-driven volatility', 'Non-Western rhythm (not aligned to NY bells)'],
    brokerCulture: ['Philosophical', 'Patient', 'Low burnout', 'Resistant to panic'],
    gods: [
      { role: 'SUN', deityName: 'Surya', humanName: 'Rajesh Sharma', humanTitle: 'Chief Investment Officer', personality: 'Rides seven horses (7 trading strategies), burns away ignorance' },
      { role: 'MOON', deityName: 'Chandra', humanName: 'Priya Kapoor', humanTitle: 'Cycle Specialist', personality: 'Waxes and wanes in confidence, drinks soma (coffee addiction)' },
      { role: 'STAR', deityName: 'Dhruva', humanName: 'Vikram Gupta', humanTitle: 'Fixed-Point Analyst', personality: 'Immovable, reliable, others navigate by him' },
      { role: 'SOOTHSAYER', deityName: 'Kali', humanName: 'Anita Desai', humanTitle: 'Restructuring Counsel', personality: 'Time incarnate. Even Shiva trembles. Wears skulls of failed traders. When she dances, the age ends.' },
      { role: 'TITAN', deityName: 'Brahma', humanName: 'Sunil Malhotra', humanTitle: 'Chairman of the Board', personality: 'The Creator. Writes destiny on foreheads. When invoked, the cosmic cycle restarts. All karma resets.', domain: 'Creation & Destiny', hammer: 'Cosmic Cycle Reset' }
    ],
    netWorthMix: { C1: 2, C2: 8, C3: 20, C4: 20, C5: 20, C6: 15, C7: 15 },
    philosophyMix: { STRATEGIST: 35, LONG_MEMORY_INVESTOR: 25, GROWTH_BELIEVER: 20, IDEOLOGICAL_INVESTOR: 10, BALANCER: 10 },
    brokerTypeMix: { RELATIONSHIP: 45, HUNTER: 15, STRATEGIST: 30, CARETAKER: 8, MISFIT: 2 },
    competencies: {
      GOLDEN_AGE_COMICS: 'STRONG',
      SILVER_AGE_COMICS: 'STRONG',
      BRONZE_AGE_COMICS: 'PASSABLE',
      MODERN_AGE_COMICS: 'WEAK',
      KEYS: 'PASSABLE',
      VARIANTS: 'STRONG',
      CGC_SLABS: 'PASSABLE',
      RAW_COMICS: 'PASSABLE',
      ORIGINAL_ART: 'STRONG',
      MEMORABILIA: 'PASSABLE',
      PUBLISHER_EQUITY: 'PASSABLE',
      CORPORATE_BONDS: 'AVOID',
      OPTIONS_DERIVATIVES: 'STRONG',
      FUTURES: 'ELITE',
      ETFS_INDICES: 'ELITE',
      FOREX_CURRENCY: 'ELITE',
      COMMODITIES: 'PASSABLE',
      REITS: 'WEAK',
      STRUCTURED_PRODUCTS: 'PASSABLE',
      CRYPTO_DIGITAL: 'ELITE'
    },
    isActive: true,
    isDisruptor: false
  },
  {
    id: 'tuatha_securities',
    name: 'Tuatha Securities',
    mythology: 'Celtic',
    sizeTier: 'SMALL',
    homeOffice: 'Dublin',
    country: 'Ireland',
    timezone: 'GMT',
    utcOffset: 5,
    dstUtcOffset: 5,
    clientCount: 12000,
    brokerCount: 430,
    avgClientsPerBroker: 28,
    aumBillions: 1200,
    marketBehaviorImpact: ['Land & real-asset moves before NY', 'Low churn', 'Stable REIT influence'],
    brokerCulture: ['Intuitive', 'Anti-quant', 'Relationship heavy'],
    gods: [
      { role: 'SUN', deityName: 'Lugh', humanName: 'Seamus Murphy', humanTitle: 'Master Strategist', personality: 'Good at everything, insufferably skilled' },
      { role: 'MOON', deityName: 'Arianrhod', humanName: 'Siobhan Kelly', humanTitle: 'Silver Wheel Trader', personality: 'Curses and blessings, controls who enters the firm' },
      { role: 'STAR', deityName: 'Sirona', humanName: 'Fiona Brennan', humanTitle: 'Portfolio Recovery Specialist', personality: 'Stabilizes portfolios after crashes' },
      { role: 'SOOTHSAYER', deityName: 'Morrigan', humanName: 'Aoife Doherty', humanTitle: 'Strategic Intelligence Director', personality: 'Triple goddess of war, fate, and death. Even the Dagda fears her prophecies. Crows follow her words.' },
      { role: 'TITAN', deityName: 'Danu', humanName: 'Cormac Fitzgerald', humanTitle: 'Chairman of the Board', personality: 'Mother of the Tuatha Dé Danann. Primordial waters from which all flows. When invoked, the firm returns to its source.', domain: 'Waters & Origin', hammer: 'Return to Source' }
    ],
    netWorthMix: { C1: 5, C2: 20, C3: 25, C4: 22, C5: 18, C6: 10, C7: 0 },
    philosophyMix: { IDEOLOGICAL_INVESTOR: 35, LONG_MEMORY_INVESTOR: 25, CAPITAL_PRESERVER: 20, BALANCER: 10, GROWTH_BELIEVER: 10 },
    brokerTypeMix: { RELATIONSHIP: 55, HUNTER: 10, STRATEGIST: 15, CARETAKER: 15, MISFIT: 5 },
    competencies: {
      GOLDEN_AGE_COMICS: 'STRONG',
      SILVER_AGE_COMICS: 'PASSABLE',
      BRONZE_AGE_COMICS: 'ELITE',
      MODERN_AGE_COMICS: 'WEAK',
      KEYS: 'PASSABLE',
      VARIANTS: 'STRONG',
      CGC_SLABS: 'WEAK',
      RAW_COMICS: 'ELITE',
      ORIGINAL_ART: 'STRONG',
      MEMORABILIA: 'ELITE',
      PUBLISHER_EQUITY: 'WEAK',
      CORPORATE_BONDS: 'AVOID',
      OPTIONS_DERIVATIVES: 'PASSABLE',
      FUTURES: 'AVOID',
      ETFS_INDICES: 'PASSABLE',
      FOREX_CURRENCY: 'WEAK',
      COMMODITIES: 'STRONG',
      REITS: 'ELITE',
      STRUCTURED_PRODUCTS: 'AVOID',
      CRYPTO_DIGITAL: 'WEAK'
    },
    isActive: true,
    isDisruptor: false
  },
  {
    id: 'orisha_capital',
    name: 'Orisha Capital',
    mythology: 'Yoruba',
    sizeTier: 'SMALL',
    homeOffice: 'Lagos',
    country: 'Nigeria',
    timezone: 'WAT',
    utcOffset: 6,
    dstUtcOffset: 5,
    clientCount: 11000,
    brokerCount: 390,
    avgClientsPerBroker: 28,
    aumBillions: 1100,
    marketBehaviorImpact: ['FX & crypto crossover timing', 'Cross-market arbitrage pressure', 'Mid-cycle volatility injection'],
    brokerCulture: ['Adaptive', 'Street-smart', 'Opportunistic'],
    gods: [
      { role: 'SUN', deityName: 'Olorun', humanName: 'Adebayo Okonkwo', humanTitle: 'Chief Executive Officer', personality: 'Rarely intervenes, but when he speaks, everything changes' },
      { role: 'MOON', deityName: 'Yemoja', humanName: 'Chioma Adeyemi', humanTitle: 'Client Relations Director', personality: 'Ocean of liquidity, protects children (junior traders)' },
      { role: 'STAR', deityName: 'Orunmila', humanName: 'Emeka Nwachukwu', humanTitle: 'Divination Analyst', personality: 'Knows the future through Ifa (algorithms), whispers destiny' },
      { role: 'SOOTHSAYER', deityName: 'Eshu', humanName: 'Olumide Afolabi', humanTitle: 'Crossroads Consultant', personality: 'Opens and closes doors. Even Olorun consults him. Without his blessing, nothing can be communicated to the gods.' },
      { role: 'TITAN', deityName: 'Obatala', humanName: 'Babatunde Oluwole', humanTitle: 'Chairman of the Board', personality: 'Father of all Orisha. Created humanity from clay. When invoked, forms are dissolved and remade. Patient, implacable.', domain: 'Creation & Form', hammer: 'Clay Reformation' }
    ],
    netWorthMix: { C1: 5, C2: 18, C3: 22, C4: 22, C5: 18, C6: 10, C7: 5 },
    philosophyMix: { STRATEGIST: 30, IDEOLOGICAL_INVESTOR: 25, SPECULATOR: 20, GROWTH_BELIEVER: 15, EVENT_CHASER: 10 },
    brokerTypeMix: { RELATIONSHIP: 35, HUNTER: 30, STRATEGIST: 20, CARETAKER: 8, MISFIT: 7 },
    competencies: {
      GOLDEN_AGE_COMICS: 'STRONG',
      SILVER_AGE_COMICS: 'PASSABLE',
      BRONZE_AGE_COMICS: 'STRONG',
      MODERN_AGE_COMICS: 'PASSABLE',
      KEYS: 'STRONG',
      VARIANTS: 'ELITE',
      CGC_SLABS: 'AVOID',
      RAW_COMICS: 'STRONG',
      ORIGINAL_ART: 'ELITE',
      MEMORABILIA: 'STRONG',
      PUBLISHER_EQUITY: 'PASSABLE',
      CORPORATE_BONDS: 'PASSABLE',
      OPTIONS_DERIVATIVES: 'STRONG',
      FUTURES: 'PASSABLE',
      ETFS_INDICES: 'WEAK',
      FOREX_CURRENCY: 'ELITE',
      COMMODITIES: 'STRONG',
      REITS: 'PASSABLE',
      STRUCTURED_PRODUCTS: 'WEAK',
      CRYPTO_DIGITAL: 'ELITE'
    },
    isActive: true,
    isDisruptor: false
  },
  {
    id: 'quetzal_group',
    name: 'Quetzal Group',
    mythology: 'Aztec',
    sizeTier: 'BOUTIQUE',
    homeOffice: 'Mexico City',
    country: 'Mexico',
    timezone: 'CST',
    utcOffset: -1,
    dstUtcOffset: -1,
    clientCount: 6500,
    brokerCount: 180,
    avgClientsPerBroker: 36,
    aumBillions: 850,
    marketBehaviorImpact: ['High overlap with NY session', 'Structured-product stress', 'Intraday blow-ups'],
    brokerCulture: ['Brutal', 'Short-lived', 'Enormous upside', 'Frequent implosions'],
    gods: [
      { role: 'SUN', deityName: 'Tonatiuh', humanName: 'Carlos Hernández', humanTitle: 'Chief Executive Officer', personality: 'Requires sacrifice (fees), generous with returns but bloodthirsty' },
      { role: 'MOON', deityName: 'Coyolxauhqui', humanName: 'María García', humanTitle: 'Fragmented Analyst', personality: 'Dismembered by brother (internal politics), provides insights in pieces' },
      { role: 'STAR', deityName: 'Quetzalcoatl', humanName: 'Rafael Morales', humanTitle: 'Strategic Advisor', personality: 'Left and promised to return (sabbatical legend), brings wind of change' },
      { role: 'SOOTHSAYER', deityName: 'Tezcatlipoca', humanName: 'Diego Ramírez', humanTitle: 'Special Situations Director', personality: 'Rival of Quetzalcoatl. Lord of the night sky. Even Tonatiuh trembles at his obsidian gaze. Shows futures that should not be.' },
      { role: 'TITAN', deityName: 'Ometeotl', humanName: 'Fernando Delgado', humanTitle: 'Chairman of the Board', personality: 'Dual god of creation, both male and female. Created everything from nothing. When invoked, the fifth sun may end.', domain: 'Duality & Origin', hammer: 'Fifth Sun Ending' }
    ],
    netWorthMix: { C1: 10, C2: 25, C3: 30, C4: 18, C5: 10, C6: 7, C7: 0 },
    philosophyMix: { SPECULATOR: 45, EVENT_CHASER: 30, REVENGE_TRADER: 15, GROWTH_BELIEVER: 10 },
    brokerTypeMix: { RELATIONSHIP: 20, HUNTER: 45, STRATEGIST: 15, CARETAKER: 5, MISFIT: 15 },
    competencies: {
      GOLDEN_AGE_COMICS: 'PASSABLE',
      SILVER_AGE_COMICS: 'PASSABLE',
      BRONZE_AGE_COMICS: 'PASSABLE',
      MODERN_AGE_COMICS: 'STRONG',
      KEYS: 'ELITE',
      VARIANTS: 'STRONG',
      CGC_SLABS: 'PASSABLE',
      RAW_COMICS: 'STRONG',
      ORIGINAL_ART: 'STRONG',
      MEMORABILIA: 'WEAK',
      PUBLISHER_EQUITY: 'PASSABLE',
      CORPORATE_BONDS: 'WEAK',
      OPTIONS_DERIVATIVES: 'STRONG',
      FUTURES: 'ELITE',
      ETFS_INDICES: 'AVOID',
      FOREX_CURRENCY: 'PASSABLE',
      COMMODITIES: 'STRONG',
      REITS: 'PASSABLE',
      STRUCTURED_PRODUCTS: 'ELITE',
      CRYPTO_DIGITAL: 'STRONG'
    },
    isActive: true,
    isDisruptor: false
  },
  {
    id: 'maui_ventures',
    name: 'Maui Ventures',
    mythology: 'Polynesian',
    sizeTier: 'BOUTIQUE',
    homeOffice: 'Honolulu',
    country: 'USA (Hawaii)',
    timezone: 'HST',
    utcOffset: -5,
    dstUtcOffset: -6,
    clientCount: 5500,
    brokerCount: 160,
    avgClientsPerBroker: 34,
    aumBillions: 780,
    marketBehaviorImpact: ['Late-day momentum trades', 'Futures & options end-of-day pressure', 'After-hours spillover'],
    brokerCulture: ['Fast', 'Informal', 'High creativity', 'High volatility'],
    gods: [
      { role: 'SUN', deityName: 'Tama-nui-te-rā', humanName: 'Kainoa Kalani', humanTitle: 'Chief Executive Officer', personality: 'Was slowed down by Māui (chaos god beat him), now moves at measured pace' },
      { role: 'MOON', deityName: 'Hina', humanName: 'Leilani Kealoha', humanTitle: 'Ocean Rhythm Trader', personality: 'Beats tapa cloth (processes data), connected to tides' },
      { role: 'STAR', deityName: 'Matariki (Pleiades)', humanName: 'Malia Kahele', humanTitle: 'Cluster Analyst', personality: 'Appears seasonally, marks new year/new strategies' },
      { role: 'SOOTHSAYER', deityName: 'Whiro', humanName: 'Keoni Makoa', humanTitle: 'Risk Intelligence Director', personality: 'Personification of all evil and darkness. Even Māui cannot trick him. His whispers bring disease to positions.' },
      { role: 'TITAN', deityName: 'Tangaroa', humanName: 'Kawika Nāmaka', humanTitle: 'Chairman of the Board', personality: 'God of the sea from which all life came. When invoked, the firm returns to the primordial ocean. Tsunamis follow.', domain: 'Ocean & Origin', hammer: 'Primordial Tide' }
    ],
    netWorthMix: { C1: 8, C2: 22, C3: 28, C4: 20, C5: 12, C6: 10, C7: 0 },
    philosophyMix: { EVENT_CHASER: 40, GROWTH_BELIEVER: 30, SPECULATOR: 20, BALANCER: 10 },
    brokerTypeMix: { RELATIONSHIP: 30, HUNTER: 35, STRATEGIST: 20, CARETAKER: 5, MISFIT: 10 },
    competencies: {
      GOLDEN_AGE_COMICS: 'WEAK',
      SILVER_AGE_COMICS: 'PASSABLE',
      BRONZE_AGE_COMICS: 'PASSABLE',
      MODERN_AGE_COMICS: 'ELITE',
      KEYS: 'STRONG',
      VARIANTS: 'STRONG',
      CGC_SLABS: 'PASSABLE',
      RAW_COMICS: 'ELITE',
      ORIGINAL_ART: 'STRONG',
      MEMORABILIA: 'PASSABLE',
      PUBLISHER_EQUITY: 'PASSABLE',
      CORPORATE_BONDS: 'WEAK',
      OPTIONS_DERIVATIVES: 'ELITE',
      FUTURES: 'ELITE',
      ETFS_INDICES: 'PASSABLE',
      FOREX_CURRENCY: 'STRONG',
      COMMODITIES: 'STRONG',
      REITS: 'WEAK',
      STRUCTURED_PRODUCTS: 'AVOID',
      CRYPTO_DIGITAL: 'STRONG'
    },
    isActive: true,
    isDisruptor: false
  },
  {
    id: 'veles_syndicate',
    name: 'Veles Syndicate',
    mythology: 'Slavic',
    sizeTier: 'MID',
    homeOffice: 'Moscow',
    country: 'Russia',
    timezone: 'MSK',
    utcOffset: 8,
    dstUtcOffset: 7,
    clientCount: 0,
    brokerCount: 0,
    avgClientsPerBroker: 0,
    aumBillions: 0,
    marketBehaviorImpact: ['Late-game disruptor', 'Underworld market secrets', 'Cattle/wealth in conflict with thunder'],
    brokerCulture: ['Underground', 'Secretive', 'High-stakes'],
    gods: [
      { role: 'SUN', deityName: 'Dazhbog', humanName: 'Dmitri Petrov', humanTitle: 'Chief Investment Officer', personality: 'Generous, moves across the sky in a diamond chariot' },
      { role: 'MOON', deityName: 'Myesyats', humanName: 'Natalya Sokolova', humanTitle: 'Monthly Cycle Trader', personality: 'Gender-fluid (waxes/wanes), married to the sun (but separated)' },
      { role: 'STAR', deityName: 'Zorya', humanName: 'Irina Volkov', humanTitle: 'Dawn/Dusk Transitions', personality: 'Guards the doomsday hound, opens/closes markets' },
      { role: 'SOOTHSAYER', deityName: 'Chernobog', humanName: 'Alexei Kuznetsov', humanTitle: 'Special Situations Advisor', personality: 'God of darkness, cursed fate. Even Perun cannot defeat him. His counsel brings necessary destruction.' },
      { role: 'TITAN', deityName: 'Rod', humanName: 'Sergei Ivanov', humanTitle: 'Chairman of the Board', personality: 'Creator of the universe. All Slavic gods descend from him. When invoked, fate itself is rewritten.', domain: 'Fate & Creation', hammer: 'Fate Rewrite' }
    ],
    netWorthMix: {},
    philosophyMix: {},
    brokerTypeMix: { RELATIONSHIP: 40, HUNTER: 25, STRATEGIST: 20, CARETAKER: 10, MISFIT: 5 },
    competencies: {
      GOLDEN_AGE_COMICS: 'WEAK',
      SILVER_AGE_COMICS: 'PASSABLE',
      BRONZE_AGE_COMICS: 'STRONG',
      MODERN_AGE_COMICS: 'STRONG',
      KEYS: 'PASSABLE',
      VARIANTS: 'WEAK',
      CGC_SLABS: 'AVOID',
      RAW_COMICS: 'ELITE',
      ORIGINAL_ART: 'PASSABLE',
      MEMORABILIA: 'STRONG',
      PUBLISHER_EQUITY: 'WEAK',
      CORPORATE_BONDS: 'AVOID',
      OPTIONS_DERIVATIVES: 'STRONG',
      FUTURES: 'ELITE',
      ETFS_INDICES: 'WEAK',
      FOREX_CURRENCY: 'ELITE',
      COMMODITIES: 'ELITE',
      REITS: 'PASSABLE',
      STRUCTURED_PRODUCTS: 'WEAK',
      CRYPTO_DIGITAL: 'ELITE'
    },
    isActive: false,
    isDisruptor: true
  },
  {
    id: 'coyote_partners',
    name: 'Coyote Partners',
    mythology: 'Native American',
    sizeTier: 'SMALL',
    homeOffice: 'Santa Fe',
    country: 'USA',
    timezone: 'MST',
    utcOffset: -2,
    dstUtcOffset: -2,
    clientCount: 0,
    brokerCount: 0,
    avgClientsPerBroker: 0,
    aumBillions: 0,
    marketBehaviorImpact: ['Late-game disruptor', 'Cunning trickster trades', 'Riddle-wrapped advice'],
    brokerCulture: ['Unpredictable', 'Wisdom-seeking', 'Anti-establishment'],
    gods: [
      { role: 'SUN', deityName: 'Tawa (Hopi)', humanName: 'Thomas Redhawk', humanTitle: 'Chief Executive Officer', personality: 'Created world through thought, speaks in visions' },
      { role: 'MOON', deityName: 'Hanwi (Lakota)', humanName: 'Sarah Whitehorse', humanTitle: 'Night Operations Director', personality: 'Shamed into covering face, now works in shadows' },
      { role: 'STAR', deityName: 'Morning Star', humanName: 'Michael Clearwater', humanTitle: 'Strategic Guidance Director', personality: 'First light, leads the way, warrior spirit' },
      { role: 'SOOTHSAYER', deityName: 'Iktomi (Lakota Spider)', humanName: 'James Strongbow', humanTitle: 'Intelligence Analyst', personality: 'Spun the first language. Even Wakan Tanka uses his webs. Traps truth in stories that seem like lies.' },
      { role: 'TITAN', deityName: 'Wakan Tanka', humanName: 'Robert Graywolf', humanTitle: 'Chairman of the Board', personality: 'The Great Mystery. Everything comes from and returns to him. When invoked, all understanding dissolves.', domain: 'Mystery & Totality', hammer: 'Great Dissolution' }
    ],
    netWorthMix: {},
    philosophyMix: {},
    brokerTypeMix: { RELATIONSHIP: 30, HUNTER: 35, STRATEGIST: 15, CARETAKER: 5, MISFIT: 15 },
    competencies: {
      GOLDEN_AGE_COMICS: 'PASSABLE',
      SILVER_AGE_COMICS: 'STRONG',
      BRONZE_AGE_COMICS: 'PASSABLE',
      MODERN_AGE_COMICS: 'ELITE',
      KEYS: 'STRONG',
      VARIANTS: 'ELITE',
      CGC_SLABS: 'WEAK',
      RAW_COMICS: 'STRONG',
      ORIGINAL_ART: 'STRONG',
      MEMORABILIA: 'PASSABLE',
      PUBLISHER_EQUITY: 'WEAK',
      CORPORATE_BONDS: 'AVOID',
      OPTIONS_DERIVATIVES: 'ELITE',
      FUTURES: 'ELITE',
      ETFS_INDICES: 'PASSABLE',
      FOREX_CURRENCY: 'STRONG',
      COMMODITIES: 'PASSABLE',
      REITS: 'AVOID',
      STRUCTURED_PRODUCTS: 'ELITE',
      CRYPTO_DIGITAL: 'STRONG'
    },
    isActive: false,
    isDisruptor: true
  },
  {
    id: 'tiamat_holdings',
    name: 'Tiamat Holdings',
    mythology: 'Mesopotamian',
    sizeTier: 'LARGE',
    homeOffice: 'Baghdad',
    country: 'Iraq',
    timezone: 'AST',
    utcOffset: 8,
    dstUtcOffset: 7,
    clientCount: 0,
    brokerCount: 0,
    avgClientsPerBroker: 0,
    aumBillions: 0,
    marketBehaviorImpact: ['Late-game disruptor', 'Primordial chaos', 'Body became the market itself'],
    brokerCulture: ['Ancient', 'Primal', 'Destructive creation'],
    gods: [
      { role: 'SUN', deityName: 'Shamash', humanName: 'Samir Al-Rashid', humanTitle: 'Chief Compliance Officer', personality: 'Sees all, judges fairly, rises over mountains (hierarchies)' },
      { role: 'MOON', deityName: 'Sin/Nanna', humanName: 'Nabil Hakim', humanTitle: 'Wisdom Keeper', personality: 'Father of Shamash, ancient wisdom, calendar master' },
      { role: 'STAR', deityName: 'Ishtar (Venus)', humanName: 'Layla Mansour', humanTitle: 'Strategic Relations Director', personality: 'Passionate, descended to underworld (market crash), returned changed' },
      { role: 'SOOTHSAYER', deityName: 'Ereshkigal', humanName: 'Zainab Farouk', humanTitle: 'Deep Analysis Director', personality: 'Even Ishtar was stripped bare before her. Sister no one wants to visit. Her words reveal what lies beneath all positions.' },
      { role: 'TITAN', deityName: 'Tiamat', humanName: 'Hassan Al-Tigris', humanTitle: 'Chairman of the Board', personality: 'Primordial dragon of chaos. Her body became the world (the market itself). When invoked, she rises from the deep and unmakes everything.', domain: 'Primordial Chaos', hammer: 'Chaos Rising' }
    ],
    netWorthMix: {},
    philosophyMix: {},
    brokerTypeMix: { RELATIONSHIP: 45, HUNTER: 20, STRATEGIST: 25, CARETAKER: 8, MISFIT: 2 },
    competencies: {
      GOLDEN_AGE_COMICS: 'ELITE',
      SILVER_AGE_COMICS: 'ELITE',
      BRONZE_AGE_COMICS: 'STRONG',
      MODERN_AGE_COMICS: 'WEAK',
      KEYS: 'ELITE',
      VARIANTS: 'AVOID',
      CGC_SLABS: 'STRONG',
      RAW_COMICS: 'PASSABLE',
      ORIGINAL_ART: 'ELITE',
      MEMORABILIA: 'ELITE',
      PUBLISHER_EQUITY: 'STRONG',
      CORPORATE_BONDS: 'ELITE',
      OPTIONS_DERIVATIVES: 'PASSABLE',
      FUTURES: 'WEAK',
      ETFS_INDICES: 'STRONG',
      FOREX_CURRENCY: 'ELITE',
      COMMODITIES: 'STRONG',
      REITS: 'ELITE',
      STRUCTURED_PRODUCTS: 'STRONG',
      CRYPTO_DIGITAL: 'AVOID'
    },
    isActive: false,
    isDisruptor: true
  }
];

export const COMPETENCY_EFFECTS: Record<CompetencyRating, {
  feeModifier: number;
  spreadModifier: number;
  fillPriority: number;
  stressMultiplier: number;
  description: string;
}> = {
  ELITE: {
    feeModifier: -0.20,
    spreadModifier: -0.25,
    fillPriority: 1,
    stressMultiplier: 0.5,
    description: 'Best pricing, lowest spreads, highest fill priority, lowest desk stress'
  },
  STRONG: {
    feeModifier: -0.10,
    spreadModifier: -0.10,
    fillPriority: 2,
    stressMultiplier: 0.75,
    description: 'Favorable pricing, normal stress'
  },
  PASSABLE: {
    feeModifier: 0,
    spreadModifier: 0,
    fillPriority: 3,
    stressMultiplier: 1.0,
    description: 'Market-average, stress accumulates faster'
  },
  WEAK: {
    feeModifier: 0.10,
    spreadModifier: 0.15,
    fillPriority: 4,
    stressMultiplier: 1.5,
    description: 'Slippage, higher margin usage, faster desk overload'
  },
  AVOID: {
    feeModifier: 0.25,
    spreadModifier: 0.40,
    fillPriority: 5,
    stressMultiplier: 2.5,
    description: 'No routing unless forced (crisis only), extreme stress'
  }
};

export const BROKER_TYPE_DISTRIBUTION: Record<BrokerType, {
  globalPercent: number;
  displayName: string;
  description: string;
}> = {
  RELATIONSHIP: {
    globalPercent: 40,
    displayName: 'Relationship Broker',
    description: 'Builds long-term client relationships, steady book'
  },
  HUNTER: {
    globalPercent: 25,
    displayName: 'Hunter / Cold-Caller',
    description: 'Aggressive new business development'
  },
  STRATEGIST: {
    globalPercent: 20,
    displayName: 'Strategist',
    description: 'Data-driven, systematic approach'
  },
  CARETAKER: {
    globalPercent: 10,
    displayName: 'Caretaker',
    description: 'Maintains existing accounts, low churn'
  },
  MISFIT: {
    globalPercent: 5,
    displayName: 'Misfit / Burnout',
    description: 'Unpredictable, on the edge'
  }
};

export function getActiveFirms(): FirmDefinition[] {
  return CANONICAL_FIRMS.filter(f => f.isActive);
}

export function getDisruptorFirms(): FirmDefinition[] {
  return CANONICAL_FIRMS.filter(f => f.isDisruptor);
}

export function getFirmById(id: string): FirmDefinition | undefined {
  return CANONICAL_FIRMS.find(f => f.id === id);
}

export function getFirmCompetency(firmId: string, assetClass: AssetClass): CompetencyRating | undefined {
  const firm = getFirmById(firmId);
  return firm?.competencies[assetClass];
}

export function getEliteFirmsForAsset(assetClass: AssetClass): FirmDefinition[] {
  return getActiveFirms().filter(f => f.competencies[assetClass] === 'ELITE');
}

export function getAssetClassDisplayName(assetClass: AssetClass): string {
  const names: Record<AssetClass, string> = {
    GOLDEN_AGE_COMICS: 'Golden Age Comics',
    SILVER_AGE_COMICS: 'Silver Age Comics',
    BRONZE_AGE_COMICS: 'Bronze Age Comics',
    MODERN_AGE_COMICS: 'Modern Age Comics',
    KEYS: 'Keys (First Appearances)',
    VARIANTS: 'Variants',
    CGC_SLABS: 'CGC Slabs (Graded)',
    RAW_COMICS: 'Raw Comics',
    ORIGINAL_ART: 'Original Art',
    MEMORABILIA: 'Memorabilia',
    PUBLISHER_EQUITY: 'Publisher Equity',
    CORPORATE_BONDS: 'Corporate Bonds',
    OPTIONS_DERIVATIVES: 'Options/Derivatives',
    FUTURES: 'Futures',
    ETFS_INDICES: 'ETFs/Indices',
    FOREX_CURRENCY: 'Forex/Currency',
    COMMODITIES: 'Commodities',
    REITS: 'REITs',
    STRUCTURED_PRODUCTS: 'Structured Products',
    CRYPTO_DIGITAL: 'Crypto/Digital'
  };
  return names[assetClass];
}

export const TOTAL_NPC_CLIENTS = 500000;
export const TOTAL_ACTIVE_FIRMS = 11;
export const TOTAL_DISRUPTOR_FIRMS = 3;
