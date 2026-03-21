import { 
  Agent, 
  ClientAgent, 
  BrokerAgent, 
  IndependentAgent 
} from './agentTypes';
import { WealthTier, WEALTH_TIERS, WEALTH_TIER_ORDER } from './wealthTiers';
import { 
  ClientPhilosophy, 
  CLIENT_PHILOSOPHIES, 
  ALL_PHILOSOPHIES,
  AssetClass 
} from './clientPhilosophies';
import { 
  BrokerArchetype, 
  BROKER_ARCHETYPES, 
  ExperienceLevel,
  ALL_ARCHETYPES,
  getCapacityForLevel
} from './brokerArchetypes';
import { 
  ACTIVE_FIRM_PROFILES, 
  FirmPopulationProfile,
  getPopulationSummary
} from './firmPopulationProfiles';
import { agentRegistry } from './agentRegistry';

const SEED = 42;

class DeterministicRandom {
  private seed: number;
  
  constructor(seed: number) {
    this.seed = seed;
  }
  
  next(): number {
    this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff;
    return this.seed / 0x7fffffff;
  }
  
  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }
  
  nextFloat(min: number, max: number): number {
    return this.next() * (max - min) + min;
  }
  
  pickWeighted<T>(items: T[], weights: number[]): T {
    const total = weights.reduce((a, b) => a + b, 0);
    let random = this.next() * total;
    for (let i = 0; i < items.length; i++) {
      random -= weights[i];
      if (random <= 0) return items[i];
    }
    return items[items.length - 1];
  }
  
  shuffle<T>(array: T[]): T[] {
    const result = [...array];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
}

function generateClientAgent(
  rng: DeterministicRandom,
  agentId: string,
  firmId: string,
  wealthTier: WealthTier,
  philosophy: ClientPhilosophy,
  brokerId: string | null
): ClientAgent {
  const tierDef = WEALTH_TIERS[wealthTier];
  const philDef = CLIENT_PHILOSOPHIES[philosophy];
  
  const netWorthMin = tierDef.minNetWorth;
  const netWorthMax = tierDef.maxNetWorth === Infinity 
    ? tierDef.minNetWorth * 10 
    : tierDef.maxNetWorth;
  
  return {
    agentId,
    agentType: 'CLIENT',
    wealthTier,
    netWorthRange: [netWorthMin, netWorthMax],
    philosophy,
    riskTolerance: rng.nextFloat(philDef.riskToleranceRange[0], philDef.riskToleranceRange[1]),
    churnPropensity: rng.nextFloat(philDef.churnPropensityRange[0], philDef.churnPropensityRange[1]),
    preferredAssets: philDef.preferredAssets,
    assignedFirmId: firmId,
    assignedBrokerId: brokerId,
    visibilityTier: 'OUTCOME_ONLY'
  };
}

function generateBrokerAgent(
  rng: DeterministicRandom,
  agentId: string,
  firmId: string,
  deskId: string,
  archetype: BrokerArchetype
): BrokerAgent {
  const archDef = BROKER_ARCHETYPES[archetype];
  
  const levels: ExperienceLevel[] = ['junior', 'mid', 'senior', 'elite'];
  const levelWeights = [0.30, 0.40, 0.25, 0.05];
  const level = rng.pickWeighted(levels, levelWeights);
  
  const capacityRange = getCapacityForLevel(archetype, level);
  
  return {
    agentId,
    agentType: 'BROKER',
    firmId,
    deskId,
    brokerArchetype: archetype,
    experienceLevel: level,
    clientCapacityMax: rng.nextInt(capacityRange[0], capacityRange[1]),
    commissionSensitivity: rng.nextFloat(
      archDef.commissionSensitivityRange[0], 
      archDef.commissionSensitivityRange[1]
    ),
    stressTolerance: rng.nextFloat(
      archDef.stressToleranceRange[0], 
      archDef.stressToleranceRange[1]
    ),
    visibilityTier: 'INTERNAL'
  };
}

function generateIndependentAgent(
  rng: DeterministicRandom,
  agentId: string
): IndependentAgent {
  const philosophy = rng.pickWeighted(
    ALL_PHILOSOPHIES,
    [10, 20, 25, 10, 10, 5, 15, 5]
  );
  const philDef = CLIENT_PHILOSOPHIES[philosophy];
  
  const capitalMin = rng.nextInt(10_000, 500_000);
  const capitalMax = capitalMin * rng.nextFloat(1.5, 5);
  
  return {
    agentId,
    agentType: 'INDEPENDENT',
    capitalRange: [capitalMin, capitalMax],
    philosophy,
    volatilityAffinity: rng.nextFloat(0.2, 0.8),
    visibilityTier: 'OUTCOME_ONLY'
  };
}

function generateFirmAgents(
  rng: DeterministicRandom,
  profile: FirmPopulationProfile,
  agentIdOffset: number
): Agent[] {
  const agents: Agent[] = [];
  let currentId = agentIdOffset;
  
  const brokers: BrokerAgent[] = [];
  const archetypeWeights = ALL_ARCHETYPES.map(a => profile.brokerArchetypeMix[a] || 0);
  
  for (let i = 0; i < profile.brokerCount; i++) {
    const deskNum = (i % 3) + 1;
    const deskId = `${profile.firmId}-DESK-${deskNum}`;
    const archetype = rng.pickWeighted(ALL_ARCHETYPES, archetypeWeights);
    
    const broker = generateBrokerAgent(
      rng,
      `BRK-${profile.firmId}-${currentId++}`,
      profile.firmId,
      deskId,
      archetype
    );
    brokers.push(broker);
    agents.push(broker);
  }
  
  const tierWeights = WEALTH_TIER_ORDER.map(t => profile.clientWealthDistribution[t] || 0);
  const philWeights = ALL_PHILOSOPHIES.map(p => profile.philosophyMix[p] || 0);
  
  for (let i = 0; i < profile.clientCount; i++) {
    const tier = rng.pickWeighted(WEALTH_TIER_ORDER, tierWeights);
    const philosophy = rng.pickWeighted(ALL_PHILOSOPHIES, philWeights);
    
    const broker = brokers.length > 0 
      ? brokers[i % brokers.length] 
      : null;
    
    const client = generateClientAgent(
      rng,
      `CLT-${profile.firmId}-${currentId++}`,
      profile.firmId,
      tier,
      philosophy,
      broker?.agentId || null
    );
    agents.push(client);
  }
  
  for (let i = 0; i < profile.independentCount; i++) {
    const independent = generateIndependentAgent(
      rng,
      `IND-${profile.firmId}-${currentId++}`
    );
    agents.push(independent);
  }
  
  return agents;
}

export function initializeAgentPopulation(): void {
  if (agentRegistry.isInitialized()) {
    console.log('⚠️ Agent population already initialized, skipping...');
    return;
  }
  
  console.log('🌐 Initializing agent population...');
  const startTime = Date.now();
  
  const rng = new DeterministicRandom(SEED);
  const allAgents: Agent[] = [];
  let agentIdOffset = 1;
  
  const summary = getPopulationSummary();
  console.log(`📊 Target population: ${summary.totalAgents.toLocaleString()} agents across ${summary.firmCount} firms`);
  
  for (const profile of ACTIVE_FIRM_PROFILES) {
    const firmAgents = generateFirmAgents(rng, profile, agentIdOffset);
    allAgents.push(...firmAgents);
    agentIdOffset += firmAgents.length;
    console.log(`  ✓ ${profile.firmName}: ${firmAgents.length.toLocaleString()} agents`);
  }
  
  agentRegistry.initialize(allAgents);
  
  const stats = agentRegistry.getStats();
  const elapsed = Date.now() - startTime;
  
  console.log(`✅ Agent population initialized in ${elapsed}ms`);
  console.log(`   Total: ${stats.totalAgents.toLocaleString()}`);
  console.log(`   Clients: ${stats.clientCount.toLocaleString()}`);
  console.log(`   Brokers: ${stats.brokerCount.toLocaleString()}`);
  console.log(`   Independents: ${stats.independentCount.toLocaleString()}`);
}

export function getInitializationStatus(): {
  initialized: boolean;
  stats: ReturnType<typeof agentRegistry.getStats> | null;
} {
  if (!agentRegistry.isInitialized()) {
    return { initialized: false, stats: null };
  }
  return { initialized: true, stats: agentRegistry.getStats() };
}
