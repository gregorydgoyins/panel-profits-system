import { 
  Agent, 
  ClientAgent, 
  BrokerAgent, 
  IndependentAgent,
  AgentPopulationStats,
  isClientAgent,
  isBrokerAgent,
  isIndependentAgent
} from './agentTypes';
import { WealthTier, WEALTH_TIER_ORDER } from './wealthTiers';
import { ClientPhilosophy, ALL_PHILOSOPHIES } from './clientPhilosophies';
import { BrokerArchetype, ALL_ARCHETYPES } from './brokerArchetypes';

class AgentRegistry {
  private agents: Map<string, Agent> = new Map();
  private clientsByFirm: Map<string, ClientAgent[]> = new Map();
  private brokersByFirm: Map<string, BrokerAgent[]> = new Map();
  private brokersByDesk: Map<string, BrokerAgent[]> = new Map();
  private clientsByWealthTier: Map<WealthTier, ClientAgent[]> = new Map();
  private clientsByPhilosophy: Map<ClientPhilosophy, ClientAgent[]> = new Map();
  private brokersByArchetype: Map<BrokerArchetype, BrokerAgent[]> = new Map();
  private independents: IndependentAgent[] = [];
  private initialized: boolean = false;
  private stats: AgentPopulationStats | null = null;

  initialize(agents: Agent[]): void {
    if (this.initialized) {
      throw new Error('AgentRegistry already initialized. Cannot re-initialize.');
    }

    for (const tier of WEALTH_TIER_ORDER) {
      this.clientsByWealthTier.set(tier, []);
    }
    for (const philosophy of ALL_PHILOSOPHIES) {
      this.clientsByPhilosophy.set(philosophy, []);
    }
    for (const archetype of ALL_ARCHETYPES) {
      this.brokersByArchetype.set(archetype, []);
    }

    for (const agent of agents) {
      this.agents.set(agent.agentId, agent);

      if (isClientAgent(agent)) {
        if (agent.assignedFirmId) {
          if (!this.clientsByFirm.has(agent.assignedFirmId)) {
            this.clientsByFirm.set(agent.assignedFirmId, []);
          }
          this.clientsByFirm.get(agent.assignedFirmId)!.push(agent);
        }
        this.clientsByWealthTier.get(agent.wealthTier)!.push(agent);
        this.clientsByPhilosophy.get(agent.philosophy)!.push(agent);
      } else if (isBrokerAgent(agent)) {
        if (!this.brokersByFirm.has(agent.firmId)) {
          this.brokersByFirm.set(agent.firmId, []);
        }
        this.brokersByFirm.get(agent.firmId)!.push(agent);

        if (!this.brokersByDesk.has(agent.deskId)) {
          this.brokersByDesk.set(agent.deskId, []);
        }
        this.brokersByDesk.get(agent.deskId)!.push(agent);

        this.brokersByArchetype.get(agent.brokerArchetype)!.push(agent);
      } else if (isIndependentAgent(agent)) {
        this.independents.push(agent);
      }
    }

    this.stats = this.computeStats();
    this.initialized = true;
  }

  private computeStats(): AgentPopulationStats {
    const clientsByTier: Record<WealthTier, number> = {} as Record<WealthTier, number>;
    for (const tier of WEALTH_TIER_ORDER) {
      clientsByTier[tier] = this.clientsByWealthTier.get(tier)?.length || 0;
    }

    const clientsByPhil: Record<ClientPhilosophy, number> = {} as Record<ClientPhilosophy, number>;
    for (const phil of ALL_PHILOSOPHIES) {
      clientsByPhil[phil] = this.clientsByPhilosophy.get(phil)?.length || 0;
    }

    const brokersByArch: Record<BrokerArchetype, number> = {} as Record<BrokerArchetype, number>;
    for (const arch of ALL_ARCHETYPES) {
      brokersByArch[arch] = this.brokersByArchetype.get(arch)?.length || 0;
    }

    const brokersByFirmRecord: Record<string, number> = {};
    for (const [firmId, brokers] of this.brokersByFirm.entries()) {
      brokersByFirmRecord[firmId] = brokers.length;
    }

    const agentsByFirmRecord: Record<string, number> = {};
    for (const [firmId, clients] of this.clientsByFirm.entries()) {
      agentsByFirmRecord[firmId] = clients.length + (this.brokersByFirm.get(firmId)?.length || 0);
    }
    for (const [firmId, brokers] of this.brokersByFirm.entries()) {
      if (!agentsByFirmRecord[firmId]) {
        agentsByFirmRecord[firmId] = brokers.length;
      }
    }

    let clientCount = 0;
    let brokerCount = 0;
    for (const agent of this.agents.values()) {
      if (isClientAgent(agent)) clientCount++;
      else if (isBrokerAgent(agent)) brokerCount++;
    }

    return {
      totalAgents: this.agents.size,
      clientCount,
      brokerCount,
      independentCount: this.independents.length,
      clientsByWealthTier: clientsByTier,
      clientsByPhilosophy: clientsByPhil,
      brokersByArchetype: brokersByArch,
      brokersByFirm: brokersByFirmRecord,
      agentsByFirm: agentsByFirmRecord
    };
  }

  isInitialized(): boolean {
    return this.initialized;
  }

  getAllAgents(): readonly Agent[] {
    this.ensureInitialized();
    return Array.from(this.agents.values());
  }

  getAgent(agentId: string): Agent | undefined {
    this.ensureInitialized();
    return this.agents.get(agentId);
  }

  getAgentsByFirm(firmId: string): readonly Agent[] {
    this.ensureInitialized();
    const clients = this.clientsByFirm.get(firmId) || [];
    const brokers = this.brokersByFirm.get(firmId) || [];
    return [...clients, ...brokers];
  }

  getClientsByFirm(firmId: string): readonly ClientAgent[] {
    this.ensureInitialized();
    return this.clientsByFirm.get(firmId) || [];
  }

  getBrokersByFirm(firmId: string): readonly BrokerAgent[] {
    this.ensureInitialized();
    return this.brokersByFirm.get(firmId) || [];
  }

  getBrokersByDesk(deskId: string): readonly BrokerAgent[] {
    this.ensureInitialized();
    return this.brokersByDesk.get(deskId) || [];
  }

  getClientsByWealthTier(tier: WealthTier): readonly ClientAgent[] {
    this.ensureInitialized();
    return this.clientsByWealthTier.get(tier) || [];
  }

  getClientsByPhilosophy(philosophy: ClientPhilosophy): readonly ClientAgent[] {
    this.ensureInitialized();
    return this.clientsByPhilosophy.get(philosophy) || [];
  }

  getBrokersByArchetype(archetype: BrokerArchetype): readonly BrokerAgent[] {
    this.ensureInitialized();
    return this.brokersByArchetype.get(archetype) || [];
  }

  getIndependents(): readonly IndependentAgent[] {
    this.ensureInitialized();
    return this.independents;
  }

  getStats(): AgentPopulationStats {
    this.ensureInitialized();
    return this.stats!;
  }

  private ensureInitialized(): void {
    if (!this.initialized) {
      throw new Error('AgentRegistry not initialized. Call initialize() first.');
    }
  }
}

export const agentRegistry = new AgentRegistry();

export function getAllAgents(): readonly Agent[] {
  return agentRegistry.getAllAgents();
}

export function getAgentsByFirm(firmId: string): readonly Agent[] {
  return agentRegistry.getAgentsByFirm(firmId);
}

export function getBrokersByDesk(deskId: string): readonly BrokerAgent[] {
  return agentRegistry.getBrokersByDesk(deskId);
}

export function getClientsByWealthTier(tier: WealthTier): readonly ClientAgent[] {
  return agentRegistry.getClientsByWealthTier(tier);
}

export function getPopulationStats(): AgentPopulationStats {
  return agentRegistry.getStats();
}
