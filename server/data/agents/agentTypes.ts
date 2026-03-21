import { WealthTier } from './wealthTiers';
import { ClientPhilosophy, AssetClass } from './clientPhilosophies';
import { BrokerArchetype, ExperienceLevel } from './brokerArchetypes';

export type AgentType = 'CLIENT' | 'BROKER' | 'INDEPENDENT';
export type VisibilityTier = 'OUTCOME_ONLY' | 'INTERNAL' | 'FULL';

export interface BaseAgent {
  agentId: string;
  agentType: AgentType;
  visibilityTier: VisibilityTier;
}

export interface ClientAgent extends BaseAgent {
  agentType: 'CLIENT';
  wealthTier: WealthTier;
  netWorthRange: [number, number];
  philosophy: ClientPhilosophy;
  riskTolerance: number;
  churnPropensity: number;
  preferredAssets: AssetClass[];
  assignedFirmId: string | null;
  assignedBrokerId: string | null;
  visibilityTier: 'OUTCOME_ONLY';
}

export interface BrokerAgent extends BaseAgent {
  agentType: 'BROKER';
  firmId: string;
  deskId: string;
  brokerArchetype: BrokerArchetype;
  experienceLevel: ExperienceLevel;
  clientCapacityMax: number;
  commissionSensitivity: number;
  stressTolerance: number;
  visibilityTier: 'INTERNAL';
}

export interface IndependentAgent extends BaseAgent {
  agentType: 'INDEPENDENT';
  capitalRange: [number, number];
  philosophy: ClientPhilosophy;
  volatilityAffinity: number;
  visibilityTier: 'OUTCOME_ONLY';
}

export type Agent = ClientAgent | BrokerAgent | IndependentAgent;

export function isClientAgent(agent: Agent): agent is ClientAgent {
  return agent.agentType === 'CLIENT';
}

export function isBrokerAgent(agent: Agent): agent is BrokerAgent {
  return agent.agentType === 'BROKER';
}

export function isIndependentAgent(agent: Agent): agent is IndependentAgent {
  return agent.agentType === 'INDEPENDENT';
}

export interface AgentPopulationStats {
  totalAgents: number;
  clientCount: number;
  brokerCount: number;
  independentCount: number;
  clientsByWealthTier: Record<WealthTier, number>;
  clientsByPhilosophy: Record<ClientPhilosophy, number>;
  brokersByArchetype: Record<BrokerArchetype, number>;
  brokersByFirm: Record<string, number>;
  agentsByFirm: Record<string, number>;
}
