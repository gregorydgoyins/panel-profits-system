/**
 * ORCHESTRATION SERVICES INDEX
 * 
 * System-wide processing infrastructure for Panel Profits.
 * These services coordinate the market simulation, track player competency,
 * and propagate events across global timezones.
 * 
 * TONAL COVENANT: All services in this module respect the principle that
 * the system must feel humbling, never punitive. The market is bigger than
 * any single participant. Skill improves survival, not dominance.
 */

export {
  simulationOrchestrator,
  SimulationOrchestratorService,
  type MarketStressLevel,
  type OrchestratorState,
  type GlobalMarketState,
  type OrchestratorEvent,
  type TickResult,
  type OrchestratorConfig
} from './simulationOrchestratorService.js';

export {
  competencyDebtLedger,
  CompetencyDebtLedgerService,
  type DebtLevel,
  type SectorDebt,
  type DebtLedger,
  type AutopsyClarity,
  type ResearchActivity,
  DEBT_LEVEL_THRESHOLDS,
  AUTOPSY_MESSAGES,
  RESEARCH_REDUCTION
} from './competencyDebtLedgerService.js';

export {
  epochEchoSystem,
  EpochEchoSystemService,
  type EchoOriginRegion,
  type EchoStatus,
  type NewsEcho,
  type EchoPropagationNode,
  type EchoMapView,
  type EchoNodeView,
  TIER_VISIBILITY,
  REGION_LABELS
} from './epochEchoSystemService.js';

export {
  metarealistIntegration,
  MetarealistIntegrationService,
  type PlayerContext,
  type FilteredEvent,
  type IntegratedAutopsy,
  type SystemSnapshot
} from './metarealistIntegrationService.js';
