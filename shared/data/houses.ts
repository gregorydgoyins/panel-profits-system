// PANEL PROFITS — NPC HOUSE SYSTEM (CANONICAL, LOCKED)
// Total NPC Clients: ~150,000+
// Total Houses: 13 (10 active at start, 3 unlock later)

import type { House, HouseId, HouseControlRoles, AssetType } from '../types/UnifiedAsset';

export const TOTAL_NPC_CLIENTS = 152847;
export const TOTAL_NPC_BROKERS = 847;
export const TOTAL_NPC_SENIOR_BROKERS = 89;

// All 13 Houses with their characteristics
export const HOUSES: House[] = [
  // === ACTIVE AT START (10 Houses) ===
  {
    id: 'house_aurora',
    name: 'Aurora',
    display_name: 'Aurora Capital Partners',
    regional_core: 'Eastern Europe',
    timezone: 'Europe/Moscow',
    capital_philosophy: 'Value accumulation through undervalued assets',
    risk_posture: 'moderate',
    time_horizon: 'long',
    reaction_speed: 'slow',
    preferred_asset_classes: ['comic', 'bonds', 'treasury', 'reit'],
    is_unlocked: true,
    unlock_phase: 'start',
    npc_client_count: 12450,
    npc_broker_count: 72,
    npc_senior_broker_count: 8,
    field_offices: ['Moscow', 'Warsaw', 'Prague', 'Budapest']
  },
  {
    id: 'house_meridian',
    name: 'Meridian',
    display_name: 'Meridian Securities Ltd',
    regional_core: 'Western Europe',
    timezone: 'Europe/London',
    capital_philosophy: 'Balanced growth with dividend focus',
    risk_posture: 'conservative',
    time_horizon: 'long',
    reaction_speed: 'medium',
    preferred_asset_classes: ['equities', 'etf', 'mutual_fund', 'corporate_debt'],
    is_unlocked: true,
    unlock_phase: 'start',
    npc_client_count: 18920,
    npc_broker_count: 104,
    npc_senior_broker_count: 12,
    field_offices: ['London', 'Paris', 'Frankfurt', 'Amsterdam', 'Zurich']
  },
  {
    id: 'house_zenith',
    name: 'Zenith',
    display_name: 'Zenith Trading Group',
    regional_core: 'North America',
    timezone: 'America/New_York',
    capital_philosophy: 'Aggressive growth and momentum plays',
    risk_posture: 'aggressive',
    time_horizon: 'short',
    reaction_speed: 'fast',
    preferred_asset_classes: ['equities', 'options', 'cryptocurrency', 'futures'],
    is_unlocked: true,
    unlock_phase: 'start',
    npc_client_count: 24780,
    npc_broker_count: 142,
    npc_senior_broker_count: 15,
    field_offices: ['New York', 'Chicago', 'Los Angeles', 'Toronto', 'Miami']
  },
  {
    id: 'house_solstice',
    name: 'Solstice',
    display_name: 'Solstice Investments SA',
    regional_core: 'South America',
    timezone: 'America/Sao_Paulo',
    capital_philosophy: 'Emerging market opportunities',
    risk_posture: 'aggressive',
    time_horizon: 'medium',
    reaction_speed: 'medium',
    preferred_asset_classes: ['commodities', 'currencies', 'equities', 'municipal_debt'],
    is_unlocked: true,
    unlock_phase: 'start',
    npc_client_count: 11230,
    npc_broker_count: 58,
    npc_senior_broker_count: 6,
    field_offices: ['São Paulo', 'Buenos Aires', 'Santiago', 'Bogotá']
  },
  {
    id: 'house_sakura',
    name: 'Sakura',
    display_name: 'Sakura Asset Management',
    regional_core: 'Japan',
    timezone: 'Asia/Tokyo',
    capital_philosophy: 'Quality over quantity, long-term holds',
    risk_posture: 'conservative',
    time_horizon: 'long',
    reaction_speed: 'slow',
    preferred_asset_classes: ['comic', 'nft', 'equities', 'treasury'],
    is_unlocked: true,
    unlock_phase: 'start',
    npc_client_count: 16540,
    npc_broker_count: 89,
    npc_senior_broker_count: 10,
    field_offices: ['Tokyo', 'Osaka', 'Kyoto', 'Yokohama']
  },
  {
    id: 'house_lotus',
    name: 'Lotus',
    display_name: 'Lotus Capital India',
    regional_core: 'India',
    timezone: 'Asia/Kolkata',
    capital_philosophy: 'High-growth tech and innovation',
    risk_posture: 'moderate',
    time_horizon: 'medium',
    reaction_speed: 'fast',
    preferred_asset_classes: ['equities', 'cryptocurrency', 'private_equity', 'structured_products'],
    is_unlocked: true,
    unlock_phase: 'start',
    npc_client_count: 14870,
    npc_broker_count: 81,
    npc_senior_broker_count: 9,
    field_offices: ['Mumbai', 'Delhi', 'Bangalore', 'Chennai']
  },
  {
    id: 'house_dragon',
    name: 'Dragon',
    display_name: 'Dragon Holdings Ltd',
    regional_core: 'China',
    timezone: 'Asia/Shanghai',
    capital_philosophy: 'Scale and market dominance',
    risk_posture: 'aggressive',
    time_horizon: 'medium',
    reaction_speed: 'fast',
    preferred_asset_classes: ['equities', 'commodities', 'reit', 'futures'],
    is_unlocked: true,
    unlock_phase: 'start',
    npc_client_count: 21340,
    npc_broker_count: 118,
    npc_senior_broker_count: 13,
    field_offices: ['Shanghai', 'Beijing', 'Shenzhen', 'Hong Kong', 'Guangzhou']
  },
  {
    id: 'house_falcon',
    name: 'Falcon',
    display_name: 'Falcon Wealth Management',
    regional_core: 'Middle East',
    timezone: 'Asia/Dubai',
    capital_philosophy: 'Wealth preservation and luxury assets',
    risk_posture: 'moderate',
    time_horizon: 'long',
    reaction_speed: 'slow',
    preferred_asset_classes: ['comic', 'gadget', 'treasury', 'reit', 'private_equity'],
    is_unlocked: true,
    unlock_phase: 'start',
    npc_client_count: 9870,
    npc_broker_count: 54,
    npc_senior_broker_count: 6,
    field_offices: ['Dubai', 'Abu Dhabi', 'Riyadh', 'Doha']
  },
  {
    id: 'house_oasis',
    name: 'Oasis',
    display_name: 'Oasis Pan-African Fund',
    regional_core: 'Africa',
    timezone: 'Africa/Johannesburg',
    capital_philosophy: 'Frontier market alpha',
    risk_posture: 'aggressive',
    time_horizon: 'medium',
    reaction_speed: 'medium',
    preferred_asset_classes: ['commodities', 'currencies', 'equities', 'bonds'],
    is_unlocked: true,
    unlock_phase: 'start',
    npc_client_count: 8420,
    npc_broker_count: 45,
    npc_senior_broker_count: 4,
    field_offices: ['Johannesburg', 'Lagos', 'Nairobi', 'Cairo']
  },
  {
    id: 'house_southern',
    name: 'Southern',
    display_name: 'Southern Cross Capital',
    regional_core: 'Oceania',
    timezone: 'Australia/Sydney',
    capital_philosophy: 'Stable income and resource plays',
    risk_posture: 'moderate',
    time_horizon: 'medium',
    reaction_speed: 'medium',
    preferred_asset_classes: ['commodities', 'reit', 'index_fund', 'municipal_debt'],
    is_unlocked: true,
    unlock_phase: 'start',
    npc_client_count: 10560,
    npc_broker_count: 58,
    npc_senior_broker_count: 6,
    field_offices: ['Sydney', 'Melbourne', 'Auckland', 'Perth']
  },

  // === UNLOCKABLE HOUSES (3 Houses) ===
  {
    id: 'house_void',
    name: 'Void',
    display_name: 'Void Strategies LLC',
    regional_core: 'Global (Stateless)',
    timezone: 'UTC',
    capital_philosophy: 'Dark pool liquidity and arbitrage',
    risk_posture: 'aggressive',
    time_horizon: 'short',
    reaction_speed: 'fast',
    preferred_asset_classes: ['derivatives', 'options', 'futures', 'cryptocurrency'],
    is_unlocked: false,
    unlock_phase: 'mid',
    npc_client_count: 0, // Unlocks to ~8000
    npc_broker_count: 0,
    npc_senior_broker_count: 0,
    field_offices: [] // Digital only
  },
  {
    id: 'house_nexus',
    name: 'Nexus',
    display_name: 'Nexus Quantum Fund',
    regional_core: 'Global (Algorithmic)',
    timezone: 'UTC',
    capital_philosophy: 'Quantitative momentum and mean reversion',
    risk_posture: 'moderate',
    time_horizon: 'short',
    reaction_speed: 'fast',
    preferred_asset_classes: ['equities', 'etf', 'options', 'futures'],
    is_unlocked: false,
    unlock_phase: 'late',
    npc_client_count: 0, // Unlocks to ~6000
    npc_broker_count: 0,
    npc_senior_broker_count: 0,
    field_offices: [] // Algorithmic only
  },
  {
    id: 'house_omega',
    name: 'Omega',
    display_name: 'Omega Endgame Partners',
    regional_core: 'Global (Disruption)',
    timezone: 'UTC',
    capital_philosophy: 'Black swan events and system disruption',
    risk_posture: 'aggressive',
    time_horizon: 'long',
    reaction_speed: 'slow',
    preferred_asset_classes: ['hedge_fund', 'private_equity', 'derivatives', 'structured_products'],
    is_unlocked: false,
    unlock_phase: 'end',
    npc_client_count: 0, // Unlocks to ~3000
    npc_broker_count: 0,
    npc_senior_broker_count: 0,
    field_offices: [] // Shadow operations
  }
];

// House control roles (ADMIN/SYSTEM FACING ONLY - never surface in UI)
// These express through market behavior: order flow, volatility, price drift
export const HOUSE_CONTROL_ROLES: Record<HouseId, HouseControlRoles> = {
  house_aurora: { sun: 0.8, moon: 0.4, star: 0.2, soothsayer: 0.6 },
  house_meridian: { sun: 0.9, moon: 0.6, star: 0.1, soothsayer: 0.7 },
  house_zenith: { sun: 0.3, moon: 0.7, star: 0.6, soothsayer: 0.5 },
  house_solstice: { sun: 0.5, moon: 0.5, star: 0.5, soothsayer: 0.4 },
  house_sakura: { sun: 0.9, moon: 0.3, star: 0.1, soothsayer: 0.8 },
  house_lotus: { sun: 0.6, moon: 0.6, star: 0.4, soothsayer: 0.5 },
  house_dragon: { sun: 0.4, moon: 0.7, star: 0.7, soothsayer: 0.4 },
  house_falcon: { sun: 0.8, moon: 0.4, star: 0.3, soothsayer: 0.7 },
  house_oasis: { sun: 0.5, moon: 0.5, star: 0.6, soothsayer: 0.3 },
  house_southern: { sun: 0.7, moon: 0.5, star: 0.3, soothsayer: 0.5 },
  house_void: { sun: 0.2, moon: 0.9, star: 0.8, soothsayer: 0.6 },
  house_nexus: { sun: 0.3, moon: 0.8, star: 0.5, soothsayer: 0.9 },
  house_omega: { sun: 0.9, moon: 0.2, star: 0.9, soothsayer: 0.8 }
};

// Get house by ID
export function getHouse(id: HouseId): House | undefined {
  return HOUSES.find(h => h.id === id);
}

// Get active houses (unlocked)
export function getActiveHouses(): House[] {
  return HOUSES.filter(h => h.is_unlocked);
}

// Get houses by timezone (for market clocks)
export function getHousesByTimezone(timezone: string): House[] {
  return HOUSES.filter(h => h.timezone === timezone && h.is_unlocked);
}

// Get houses interested in an asset type
export function getHousesForAssetType(assetType: AssetType): House[] {
  return HOUSES.filter(h => h.is_unlocked && h.preferred_asset_classes.includes(assetType));
}

// Calculate NPC distribution across active houses
export function getNpcDistribution(): { house: House; clientShare: number }[] {
  const activeHouses = getActiveHouses();
  const totalClients = activeHouses.reduce((sum, h) => sum + h.npc_client_count, 0);
  
  return activeHouses.map(house => ({
    house,
    clientShare: house.npc_client_count / totalClients
  }));
}
