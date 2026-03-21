/**
 * CANONICAL AGGREGATE SYSTEM
 * 
 * Core invariant: "Aggregates Are Not Assets"
 * An aggregate NEVER introduces new price physics.
 * It ONLY composes existing ones.
 */

export { AGGREGATE_INVARIANTS } from './types.mjs';
export { 
  deriveAggregateValue, 
  computeWeights, 
  validateAggregateInvariants, 
  shouldRebalance 
} from './derivationEngine.mjs';
export { 
  getAllTestAggregates, 
  runTestSuite, 
  createTestEquity10, 
  createTestTeam5, 
  createTestMixed7, 
  createTestFund 
} from './testIndices.mjs';
export { 
  checkAggregatePurity, 
  checkDomainSeparation, 
  runFullGuardrailCheck, 
  assertGuardrailsPass,
  checkLiveIndexStability
} from './ciGuardrails.mjs';
export {
  getCurrentTick,
  advanceTick,
  setTick,
  setTickAuthority
} from './tickProvider.mjs';
export {
  createIdxTestCore,
  getLiveIndices,
  LIVE_INDEX_INVARIANTS
} from './liveIndices.mjs';
export {
  recordIndexView,
  recordCorrelatedAction,
  recordIndirectReference,
  getTelemetrySummary,
  clearTelemetry
} from './telemetry.mjs';
