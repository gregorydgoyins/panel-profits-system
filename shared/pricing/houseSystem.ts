/**
 * HOUSE SYSTEM (CANONICAL - LOCKED)
 * 
 * 13 Houses total (10 active at start, 3 unlock later)
 * NPCs act ONLY through Houses
 * 
 * Trade Impact Formula:
 * Effective Impact = Trade Size × Liquidity Modifier × Competency Multiplier
 */

export type AssetCompetencyCategory = 
  | 'comics'       // Individual issues
  | 'characters'   // Character funds
  | 'franchise'    // Teams & franchises
  | 'publisher'    // Publisher/ETFs
  | 'derivatives'  // Options, futures, narrative
  | 'bonds';       // Stability instruments

export type CompetencyLevel = 'PRIMARY' | 'SECONDARY' | 'WEAK';

export const COMPETENCY_MULTIPLIERS: Record<CompetencyLevel, number> = {
  PRIMARY: 1.00,
  SECONDARY: 0.60,
  WEAK: 0.25
};

export type HouseTier = 'minor' | 'regional' | 'global' | 'institutional' | 'endgame';

export const LIQUIDITY_MODIFIERS: Record<HouseTier, number> = {
  minor: 0.60,
  regional: 0.90,
  global: 1.15,
  institutional: 1.35,
  endgame: 1.75
};

export type HouseType = 
  | 'indian_core'
  | 'japanese_core'
  | 'euro_core'
  | 'us_core'
  | 'disruptor'
  | 'endgame'
  | 'regional';

export interface HouseCompetencyProfile {
  comics: CompetencyLevel;
  characters: CompetencyLevel;
  franchise: CompetencyLevel;
  publisher: CompetencyLevel;
  derivatives: CompetencyLevel;
  bonds: CompetencyLevel;
}

export const HOUSE_TYPE_COMPETENCIES: Record<HouseType, HouseCompetencyProfile> = {
  indian_core: {
    comics: 'PRIMARY',
    characters: 'SECONDARY',
    franchise: 'WEAK',
    publisher: 'SECONDARY',
    derivatives: 'SECONDARY',
    bonds: 'PRIMARY'
  },
  japanese_core: {
    comics: 'SECONDARY',
    characters: 'PRIMARY',
    franchise: 'PRIMARY',
    publisher: 'SECONDARY',
    derivatives: 'WEAK',
    bonds: 'SECONDARY'
  },
  euro_core: {
    comics: 'SECONDARY',
    characters: 'SECONDARY',
    franchise: 'PRIMARY',
    publisher: 'PRIMARY',
    derivatives: 'WEAK',
    bonds: 'PRIMARY'
  },
  us_core: {
    comics: 'PRIMARY',
    characters: 'PRIMARY',
    franchise: 'PRIMARY',
    publisher: 'PRIMARY',
    derivatives: 'SECONDARY',
    bonds: 'WEAK'
  },
  disruptor: {
    comics: 'WEAK',
    characters: 'SECONDARY',
    franchise: 'WEAK',
    publisher: 'WEAK',
    derivatives: 'PRIMARY',
    bonds: 'WEAK'
  },
  endgame: {
    comics: 'PRIMARY',
    characters: 'PRIMARY',
    franchise: 'PRIMARY',
    publisher: 'PRIMARY',
    derivatives: 'PRIMARY',
    bonds: 'PRIMARY'
  },
  regional: {
    comics: 'SECONDARY',
    characters: 'SECONDARY',
    franchise: 'SECONDARY',
    publisher: 'SECONDARY',
    derivatives: 'WEAK',
    bonds: 'SECONDARY'
  }
};

export interface House {
  id: string;
  name: string;
  displayName: string;
  type: HouseType;
  tier: HouseTier;
  liquidityModifier: number;
  competencies: HouseCompetencyProfile;
  region: string;
  timezone: string;
  isUnlocked: boolean;
  unlockCondition?: string;
}

export const CANONICAL_HOUSES: House[] = [
  {
    id: 'house_bombay',
    name: 'Bombay Preservation Trust',
    displayName: 'Bombay Trust',
    type: 'indian_core',
    tier: 'regional',
    liquidityModifier: 0.90,
    competencies: HOUSE_TYPE_COMPETENCIES.indian_core,
    region: 'South Asia',
    timezone: 'Asia/Kolkata',
    isUnlocked: true
  },
  {
    id: 'house_tokyo',
    name: 'Tokyo Animation Holdings',
    displayName: 'Tokyo Animation',
    type: 'japanese_core',
    tier: 'global',
    liquidityModifier: 1.15,
    competencies: HOUSE_TYPE_COMPETENCIES.japanese_core,
    region: 'East Asia',
    timezone: 'Asia/Tokyo',
    isUnlocked: true
  },
  {
    id: 'house_london',
    name: 'Thames Valley Consortium',
    displayName: 'Thames Valley',
    type: 'euro_core',
    tier: 'global',
    liquidityModifier: 1.15,
    competencies: HOUSE_TYPE_COMPETENCIES.euro_core,
    region: 'Western Europe',
    timezone: 'Europe/London',
    isUnlocked: true
  },
  {
    id: 'house_nyc',
    name: 'Manhattan Bullion Exchange',
    displayName: 'Manhattan Bullion',
    type: 'us_core',
    tier: 'institutional',
    liquidityModifier: 1.35,
    competencies: HOUSE_TYPE_COMPETENCIES.us_core,
    region: 'North America',
    timezone: 'America/New_York',
    isUnlocked: true
  },
  {
    id: 'house_chicago',
    name: 'Great Lakes Trading Co.',
    displayName: 'Great Lakes',
    type: 'us_core',
    tier: 'regional',
    liquidityModifier: 0.90,
    competencies: HOUSE_TYPE_COMPETENCIES.us_core,
    region: 'North America',
    timezone: 'America/Chicago',
    isUnlocked: true
  },
  {
    id: 'house_la',
    name: 'Pacific Rim Ventures',
    displayName: 'Pacific Rim',
    type: 'us_core',
    tier: 'regional',
    liquidityModifier: 0.90,
    competencies: HOUSE_TYPE_COMPETENCIES.us_core,
    region: 'North America',
    timezone: 'America/Los_Angeles',
    isUnlocked: true
  },
  {
    id: 'house_paris',
    name: 'Maison Bande Dessinée',
    displayName: 'Maison BD',
    type: 'euro_core',
    tier: 'regional',
    liquidityModifier: 0.90,
    competencies: HOUSE_TYPE_COMPETENCIES.euro_core,
    region: 'Western Europe',
    timezone: 'Europe/Paris',
    isUnlocked: true
  },
  {
    id: 'house_berlin',
    name: 'Berliner Graphik Werke',
    displayName: 'Berliner Graphik',
    type: 'euro_core',
    tier: 'minor',
    liquidityModifier: 0.60,
    competencies: HOUSE_TYPE_COMPETENCIES.euro_core,
    region: 'Central Europe',
    timezone: 'Europe/Berlin',
    isUnlocked: true
  },
  {
    id: 'house_sydney',
    name: 'Southern Cross Collective',
    displayName: 'Southern Cross',
    type: 'regional',
    tier: 'minor',
    liquidityModifier: 0.60,
    competencies: HOUSE_TYPE_COMPETENCIES.regional,
    region: 'Oceania',
    timezone: 'Australia/Sydney',
    isUnlocked: true
  },
  {
    id: 'house_toronto',
    name: 'Dominion Sequential Arts',
    displayName: 'Dominion Arts',
    type: 'regional',
    tier: 'minor',
    liquidityModifier: 0.60,
    competencies: HOUSE_TYPE_COMPETENCIES.regional,
    region: 'North America',
    timezone: 'America/Toronto',
    isUnlocked: true
  },
  {
    id: 'house_disruptor_alpha',
    name: 'Chaos Protocol Alpha',
    displayName: 'Chaos Alpha',
    type: 'disruptor',
    tier: 'minor',
    liquidityModifier: 0.60,
    competencies: HOUSE_TYPE_COMPETENCIES.disruptor,
    region: 'Global',
    timezone: 'UTC',
    isUnlocked: false,
    unlockCondition: 'Complete 50 derivative trades'
  },
  {
    id: 'house_disruptor_omega',
    name: 'Omega Volatility Group',
    displayName: 'Omega Vol',
    type: 'disruptor',
    tier: 'regional',
    liquidityModifier: 0.90,
    competencies: HOUSE_TYPE_COMPETENCIES.disruptor,
    region: 'Global',
    timezone: 'UTC',
    isUnlocked: false,
    unlockCondition: 'Trigger 3 circuit breakers'
  },
  {
    id: 'house_endgame',
    name: 'The Veidt Foundation',
    displayName: 'Veidt Foundation',
    type: 'endgame',
    tier: 'endgame',
    liquidityModifier: 1.75,
    competencies: HOUSE_TYPE_COMPETENCIES.endgame,
    region: 'Global',
    timezone: 'UTC',
    isUnlocked: false,
    unlockCondition: 'Reach $10M portfolio value'
  }
];

export function getHouseById(id: string): House | undefined {
  return CANONICAL_HOUSES.find(h => h.id === id);
}

export function getUnlockedHouses(): House[] {
  return CANONICAL_HOUSES.filter(h => h.isUnlocked);
}

export function getHouseCompetency(house: House, assetCategory: AssetCompetencyCategory): CompetencyLevel {
  return house.competencies[assetCategory];
}

export function getCompetencyMultiplier(house: House, assetCategory: AssetCompetencyCategory): number {
  const level = getHouseCompetency(house, assetCategory);
  return COMPETENCY_MULTIPLIERS[level];
}

export interface TradeImpactInput {
  tradeSize: number;
  house: House;
  assetCategory: AssetCompetencyCategory;
}

export function calculateTradeImpact(input: TradeImpactInput): number {
  const { tradeSize, house, assetCategory } = input;
  const competencyMultiplier = getCompetencyMultiplier(house, assetCategory);
  return tradeSize * house.liquidityModifier * competencyMultiplier;
}

export interface HousePressure {
  houseId: string;
  houseName: string;
  netPosition: number;
  liquidityWeightedImpact: number;
  competency: CompetencyLevel;
  competencyMultiplier: number;
}

export function generateHousePressureForAsset(
  assetCategory: AssetCompetencyCategory,
  seed: number = Date.now()
): HousePressure[] {
  const houses = getUnlockedHouses();
  const pressures: HousePressure[] = [];
  
  for (const house of houses) {
    const competency = getHouseCompetency(house, assetCategory);
    const competencyMultiplier = COMPETENCY_MULTIPLIERS[competency];
    
    const random = Math.sin(seed + house.id.charCodeAt(0)) * 10000;
    const netPosition = (random - Math.floor(random) - 0.5) * 200000;
    
    const liquidityWeightedImpact = netPosition * house.liquidityModifier * competencyMultiplier;
    
    pressures.push({
      houseId: house.id,
      houseName: house.displayName,
      netPosition: Math.round(netPosition),
      liquidityWeightedImpact: Math.round(liquidityWeightedImpact),
      competency,
      competencyMultiplier
    });
  }
  
  return pressures.sort((a, b) => Math.abs(b.liquidityWeightedImpact) - Math.abs(a.liquidityWeightedImpact));
}

export function mapAssetTypeToCategory(assetType: string): AssetCompetencyCategory {
  const mapping: Record<string, AssetCompetencyCategory> = {
    'stock': 'comics',
    'comic': 'comics',
    'character': 'characters',
    'creator': 'characters',
    'franchise': 'franchise',
    'team': 'franchise',
    'etf': 'publisher',
    'publisher': 'publisher',
    'option': 'derivatives',
    'future': 'derivatives',
    'narrative': 'derivatives',
    'media': 'derivatives',
    'bond': 'bonds',
    'bond_fund': 'bonds'
  };
  
  return mapping[assetType.toLowerCase()] || 'comics';
}
