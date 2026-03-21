import { CANONICAL_FIRMS, FirmDefinition } from '../canonicalFirms';
import { WealthTier, WEALTH_TIER_ORDER } from './wealthTiers';
import { ClientPhilosophy, ALL_PHILOSOPHIES } from './clientPhilosophies';
import { BrokerArchetype, ALL_ARCHETYPES } from './brokerArchetypes';

export interface FirmPopulationProfile {
  firmId: string;
  firmName: string;
  mythology: string;
  homeOffice: string;
  timezoneOffsetToNY: number;
  totalAgents: number;
  brokerCount: number;
  clientCount: number;
  independentCount: number;
  clientWealthDistribution: Record<WealthTier, number>;
  philosophyMix: Record<ClientPhilosophy, number>;
  brokerArchetypeMix: Record<BrokerArchetype, number>;
  isActive: boolean;
  isDisruptor: boolean;
}

function mapCanonicalPhilosophyToAgent(canonicalMix: Record<string, number>): Record<ClientPhilosophy, number> {
  const mapping: Record<string, ClientPhilosophy> = {
    'CAPITAL_PRESERVER': 'PRESERVER',
    'GROWTH_BELIEVER': 'OPPORTUNIST',
    'SPECULATOR': 'SPECULATOR',
    'LONG_MEMORY_INVESTOR': 'COLLECTOR',
    'INCOME_SEEKER': 'YIELD_SEEKER',
    'IDEOLOGICAL_INVESTOR': 'IDEOLOGUE',
    'EVENT_CHASER': 'MOMENTUM_CHASER',
    'REVENGE_TRADER': 'FLIGHT_CAPITAL',
    'INSTITUTIONAL_PROXY': 'PRESERVER',
    'BALANCER': 'YIELD_SEEKER',
    'STRATEGIST': 'OPPORTUNIST',
    'FAMILY_OFFICE_MINDSET': 'COLLECTOR'
  };
  
  const result: Record<ClientPhilosophy, number> = {
    PRESERVER: 0,
    OPPORTUNIST: 0,
    SPECULATOR: 0,
    COLLECTOR: 0,
    YIELD_SEEKER: 0,
    IDEOLOGUE: 0,
    MOMENTUM_CHASER: 0,
    FLIGHT_CAPITAL: 0
  };
  
  for (const [canonical, percent] of Object.entries(canonicalMix)) {
    const agentPhilosophy = mapping[canonical];
    if (agentPhilosophy) {
      result[agentPhilosophy] += percent;
    }
  }
  
  const total = Object.values(result).reduce((a, b) => a + b, 0);
  if (total > 0) {
    for (const key of ALL_PHILOSOPHIES) {
      result[key] = Math.round((result[key] / total) * 100);
    }
  }
  
  return result;
}

function mapCanonicalWealthToAgent(netWorthMix: Record<string, number>): Record<WealthTier, number> {
  const result: Record<WealthTier, number> = {
    C1: netWorthMix['C1'] || 0,
    C2: netWorthMix['C2'] || 0,
    C3: netWorthMix['C3'] || 0,
    C4: netWorthMix['C4'] || 0,
    C5: netWorthMix['C5'] || 0,
    C6: netWorthMix['C6'] || 0,
    C7: netWorthMix['C7'] || 0
  };
  
  const total = Object.values(result).reduce((a, b) => a + b, 0);
  if (total > 0 && total !== 100) {
    for (const tier of WEALTH_TIER_ORDER) {
      result[tier] = Math.round((result[tier] / total) * 100);
    }
  }
  
  return result;
}

function mapCanonicalBrokerType(brokerTypeMix: Record<string, number>): Record<BrokerArchetype, number> {
  const result: Record<BrokerArchetype, number> = {
    RELATIONSHIP: brokerTypeMix['RELATIONSHIP'] || 0,
    HUNTER: brokerTypeMix['HUNTER'] || 0,
    STRATEGIST: brokerTypeMix['STRATEGIST'] || 0,
    CARETAKER: brokerTypeMix['CARETAKER'] || 0,
    MISFIT: brokerTypeMix['MISFIT'] || 0
  };
  
  const total = Object.values(result).reduce((a, b) => a + b, 0);
  if (total > 0 && total !== 100) {
    for (const archetype of ALL_ARCHETYPES) {
      result[archetype] = Math.round((result[archetype] / total) * 100);
    }
  }
  
  return result;
}

function buildFirmProfile(firm: FirmDefinition): FirmPopulationProfile {
  const independentRatio = 0.05;
  const independentCount = Math.round(firm.clientCount * independentRatio);
  
  return {
    firmId: firm.id,
    firmName: firm.name,
    mythology: firm.mythology,
    homeOffice: firm.homeOffice,
    timezoneOffsetToNY: firm.utcOffset,
    totalAgents: firm.clientCount + firm.brokerCount + independentCount,
    brokerCount: firm.brokerCount,
    clientCount: firm.clientCount,
    independentCount,
    clientWealthDistribution: mapCanonicalWealthToAgent(firm.netWorthMix),
    philosophyMix: mapCanonicalPhilosophyToAgent(firm.philosophyMix),
    brokerArchetypeMix: mapCanonicalBrokerType(firm.brokerTypeMix),
    isActive: firm.isActive,
    isDisruptor: firm.isDisruptor
  };
}

export const FIRM_POPULATION_PROFILES: FirmPopulationProfile[] = 
  CANONICAL_FIRMS.map(buildFirmProfile);

export const ACTIVE_FIRM_PROFILES: FirmPopulationProfile[] = 
  FIRM_POPULATION_PROFILES.filter(p => p.isActive && !p.isDisruptor);

export function getFirmProfile(firmId: string): FirmPopulationProfile | undefined {
  return FIRM_POPULATION_PROFILES.find(p => p.firmId === firmId);
}

export function getActiveFirmProfiles(): FirmPopulationProfile[] {
  return ACTIVE_FIRM_PROFILES;
}

export function getTotalPopulationTarget(): number {
  return ACTIVE_FIRM_PROFILES.reduce((sum, p) => sum + p.totalAgents, 0);
}

export function getPopulationSummary(): {
  totalAgents: number;
  totalBrokers: number;
  totalClients: number;
  totalIndependents: number;
  firmCount: number;
} {
  const profiles = ACTIVE_FIRM_PROFILES;
  return {
    totalAgents: profiles.reduce((sum, p) => sum + p.totalAgents, 0),
    totalBrokers: profiles.reduce((sum, p) => sum + p.brokerCount, 0),
    totalClients: profiles.reduce((sum, p) => sum + p.clientCount, 0),
    totalIndependents: profiles.reduce((sum, p) => sum + p.independentCount, 0),
    firmCount: profiles.length
  };
}
