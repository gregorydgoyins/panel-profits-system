export type HouseTier = 'I' | 'II' | 'III';

export interface TierModifiers {
  liquidityDepth: number;
  priceImpact: number;
  volatilityDamping: number;
  orderPersistence: number;
  reactionSpeed: number;
}

export interface FieldOffice {
  city: string;
  timezone: string;
  isPrimary: boolean;
}

export interface CanonicalHouse {
  id: string;
  code: string;
  name: string;
  culturalCore: string;
  tier: HouseTier;
  isUnlockable: boolean;
  unlockCondition: string | null;
  fieldOffices: FieldOffice[];
  primaryAssets: string[];
  secondaryAssets: string[];
  weakAssets: string[];
  npcClientCount: number;
}

export const TIER_MODIFIERS: Record<HouseTier, TierModifiers> = {
  'I': {
    liquidityDepth: 1.60,
    priceImpact: 0.70,
    volatilityDamping: 0.75,
    orderPersistence: 1.50,
    reactionSpeed: 0.85
  },
  'II': {
    liquidityDepth: 1.15,
    priceImpact: 1.00,
    volatilityDamping: 1.00,
    orderPersistence: 1.10,
    reactionSpeed: 1.00
  },
  'III': {
    liquidityDepth: 0.90,
    priceImpact: 1.35,
    volatilityDamping: 1.40,
    orderPersistence: 0.85,
    reactionSpeed: 1.30
  }
};

export const COMPETENCY_MULTIPLIERS = {
  primary: {
    liquidity: 1.25,
    priceImpact: 0.85,
    volatility: 0.85
  },
  secondary: {
    liquidity: 1.05,
    priceImpact: 0.95,
    volatility: 0.95
  },
  weak: {
    liquidity: 0.85,
    priceImpact: 1.15,
    volatility: 1.20
  }
};

export const CANONICAL_HOUSES: CanonicalHouse[] = [
  {
    id: 'H1',
    code: 'ZGZM',
    name: 'ZGZM Financial',
    culturalCore: 'Roman',
    tier: 'I',
    isUnlockable: false,
    unlockCondition: null,
    fieldOffices: [
      { city: 'Rome', timezone: 'Europe/Rome', isPrimary: true },
      { city: 'London', timezone: 'Europe/London', isPrimary: false },
      { city: 'Zurich', timezone: 'Europe/Zurich', isPrimary: false }
    ],
    primaryAssets: ['A3', 'A7', 'A8', 'A19'],
    secondaryAssets: ['A1', 'A12'],
    weakAssets: ['A15', 'A16', 'A10'],
    npcClientCount: 18500
  },
  {
    id: 'H2',
    code: 'HELS',
    name: 'Helios Strand',
    culturalCore: 'Greek',
    tier: 'II',
    isUnlockable: false,
    unlockCondition: null,
    fieldOffices: [
      { city: 'Athens', timezone: 'Europe/Athens', isPrimary: true },
      { city: 'Cyprus', timezone: 'Asia/Nicosia', isPrimary: false }
    ],
    primaryAssets: ['A12', 'A13', 'A18'],
    secondaryAssets: ['A9', 'A14', 'A19'],
    weakAssets: ['A3', 'A5'],
    npcClientCount: 12200
  },
  {
    id: 'H3',
    code: 'YGGD',
    name: 'Yggdrasil Capital',
    culturalCore: 'Norse',
    tier: 'I',
    isUnlockable: false,
    unlockCondition: null,
    fieldOffices: [
      { city: 'Stockholm', timezone: 'Europe/Stockholm', isPrimary: true },
      { city: 'Oslo', timezone: 'Europe/Oslo', isPrimary: false },
      { city: 'Copenhagen', timezone: 'Europe/Copenhagen', isPrimary: false }
    ],
    primaryAssets: ['A3', 'A5', 'A7'],
    secondaryAssets: ['A1', 'A8'],
    weakAssets: ['A13', 'A16'],
    npcClientCount: 16800
  },
  {
    id: 'H4',
    code: 'SURY',
    name: 'Surya Dominion',
    culturalCore: 'Indian',
    tier: 'II',
    isUnlockable: false,
    unlockCondition: null,
    fieldOffices: [
      { city: 'Mumbai', timezone: 'Asia/Kolkata', isPrimary: true },
      { city: 'Singapore', timezone: 'Asia/Singapore', isPrimary: false }
    ],
    primaryAssets: ['A2', 'A7', 'A12'],
    secondaryAssets: ['A1', 'A10', 'A14'],
    weakAssets: ['A4', 'A16'],
    npcClientCount: 14500
  },
  {
    id: 'H5',
    code: 'TIAN',
    name: 'Tianlong Holdings',
    culturalCore: 'Chinese',
    tier: 'II',
    isUnlockable: false,
    unlockCondition: null,
    fieldOffices: [
      { city: 'Shanghai', timezone: 'Asia/Shanghai', isPrimary: true },
      { city: 'Hong Kong', timezone: 'Asia/Hong_Kong', isPrimary: false },
      { city: 'Shenzhen', timezone: 'Asia/Shanghai', isPrimary: false }
    ],
    primaryAssets: ['A5', 'A6', 'A1'],
    secondaryAssets: ['A7', 'A8'],
    weakAssets: ['A18', 'A16'],
    npcClientCount: 15200
  },
  {
    id: 'H6',
    code: 'AMAT',
    name: 'Amaterasu Group',
    culturalCore: 'Japanese',
    tier: 'II',
    isUnlockable: false,
    unlockCondition: null,
    fieldOffices: [
      { city: 'Tokyo', timezone: 'Asia/Tokyo', isPrimary: true },
      { city: 'Osaka', timezone: 'Asia/Tokyo', isPrimary: false }
    ],
    primaryAssets: ['A1', 'A8', 'A19'],
    secondaryAssets: ['A3', 'A7'],
    weakAssets: ['A4', 'A15'],
    npcClientCount: 13800
  },
  {
    id: 'H7',
    code: 'KUKL',
    name: 'Kukulkan Exchange',
    culturalCore: 'Mesoamerican',
    tier: 'II',
    isUnlockable: false,
    unlockCondition: null,
    fieldOffices: [
      { city: 'Mexico City', timezone: 'America/Mexico_City', isPrimary: true },
      { city: 'Bogota', timezone: 'America/Bogota', isPrimary: false }
    ],
    primaryAssets: ['A4', 'A15', 'A20'],
    secondaryAssets: ['A5', 'A6'],
    weakAssets: ['A3', 'A12'],
    npcClientCount: 11500
  },
  {
    id: 'H8',
    code: 'ANAN',
    name: 'Anansi Syndicate',
    culturalCore: 'West African',
    tier: 'II',
    isUnlockable: false,
    unlockCondition: null,
    fieldOffices: [
      { city: 'Lagos', timezone: 'Africa/Lagos', isPrimary: true },
      { city: 'Accra', timezone: 'Africa/Accra', isPrimary: false }
    ],
    primaryAssets: ['A6', 'A4', 'A18'],
    secondaryAssets: ['A15', 'A1'],
    weakAssets: ['A3', 'A7'],
    npcClientCount: 10800
  },
  {
    id: 'H9',
    code: 'IFRT',
    name: 'Ifrit Consortium',
    culturalCore: 'Middle Eastern',
    tier: 'I',
    isUnlockable: false,
    unlockCondition: null,
    fieldOffices: [
      { city: 'Dubai', timezone: 'Asia/Dubai', isPrimary: true },
      { city: 'Riyadh', timezone: 'Asia/Riyadh', isPrimary: false },
      { city: 'Abu Dhabi', timezone: 'Asia/Dubai', isPrimary: false }
    ],
    primaryAssets: ['A5', 'A7', 'A8'],
    secondaryAssets: ['A3', 'A2'],
    weakAssets: ['A10', 'A16'],
    npcClientCount: 17200
  },
  {
    id: 'H10',
    code: 'ATLS',
    name: 'Atlas Meridian',
    culturalCore: 'Indigenous North American',
    tier: 'II',
    isUnlockable: false,
    unlockCondition: null,
    fieldOffices: [
      { city: 'Vancouver', timezone: 'America/Vancouver', isPrimary: true },
      { city: 'Denver', timezone: 'America/Denver', isPrimary: false }
    ],
    primaryAssets: ['A17', 'A18', 'A12'],
    secondaryAssets: ['A9', 'A11'],
    weakAssets: ['A4', 'A15'],
    npcClientCount: 9500
  },
  {
    id: 'H11',
    code: 'PROM',
    name: 'Prometheus',
    culturalCore: 'Disruptor',
    tier: 'III',
    isUnlockable: true,
    unlockCondition: 'Mid-Game: Complete 50 trades with profit',
    fieldOffices: [
      { city: 'Berlin', timezone: 'Europe/Berlin', isPrimary: true },
      { city: 'Tel Aviv', timezone: 'Asia/Tel_Aviv', isPrimary: false }
    ],
    primaryAssets: ['A15', 'A4', 'A20'],
    secondaryAssets: ['A2', 'A18'],
    weakAssets: ['A3', 'A7'],
    npcClientCount: 8200
  },
  {
    id: 'H12',
    code: 'NYX',
    name: 'Nyx',
    culturalCore: 'Disruptor',
    tier: 'III',
    isUnlockable: true,
    unlockCondition: 'Late-Game: Portfolio value exceeds $10M',
    fieldOffices: [
      { city: 'Reykjavik', timezone: 'Atlantic/Reykjavik', isPrimary: true }
    ],
    primaryAssets: ['A6', 'A4', 'A19'],
    secondaryAssets: ['A15', 'A8'],
    weakAssets: ['A12', 'A14'],
    npcClientCount: 6500
  },
  {
    id: 'H13',
    code: 'TERM',
    name: 'Terminus',
    culturalCore: 'Disruptor',
    tier: 'III',
    isUnlockable: true,
    unlockCondition: 'End-Game: Survive a market crash event',
    fieldOffices: [
      { city: 'Geneva', timezone: 'Europe/Zurich', isPrimary: true }
    ],
    primaryAssets: ['A7', 'A3', 'A19'],
    secondaryAssets: ['A8', 'A5'],
    weakAssets: ['A9', 'A10'],
    npcClientCount: 5800
  }
];

export const HOUSES_BY_TIER: Record<HouseTier, CanonicalHouse[]> = {
  'I': CANONICAL_HOUSES.filter(h => h.tier === 'I'),
  'II': CANONICAL_HOUSES.filter(h => h.tier === 'II'),
  'III': CANONICAL_HOUSES.filter(h => h.tier === 'III')
};

export const ACTIVE_HOUSES = CANONICAL_HOUSES.filter(h => !h.isUnlockable);
export const UNLOCKABLE_HOUSES = CANONICAL_HOUSES.filter(h => h.isUnlockable);

export function getHouseById(id: string): CanonicalHouse | undefined {
  return CANONICAL_HOUSES.find(h => h.id === id);
}

export function getHouseByCode(code: string): CanonicalHouse | undefined {
  return CANONICAL_HOUSES.find(h => h.code === code);
}

export function getTierModifiers(tier: HouseTier): TierModifiers {
  return TIER_MODIFIERS[tier];
}

export function getAssetCompetency(house: CanonicalHouse, assetClass: string): 'primary' | 'secondary' | 'weak' | 'none' {
  if (house.primaryAssets.includes(assetClass)) return 'primary';
  if (house.secondaryAssets.includes(assetClass)) return 'secondary';
  if (house.weakAssets.includes(assetClass)) return 'weak';
  return 'none';
}
