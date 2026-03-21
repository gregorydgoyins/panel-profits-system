export * from './agentTypes';
export * from './wealthTiers';
export * from './clientPhilosophies';
export * from './brokerArchetypes';
export * from './firmPopulationProfiles';
export { 
  agentRegistry,
  getAllAgents,
  getAgentsByFirm,
  getBrokersByDesk,
  getClientsByWealthTier,
  getPopulationStats
} from './agentRegistry';
export { 
  initializeAgentPopulation,
  getInitializationStatus
} from './agentPopulationInitializer';
