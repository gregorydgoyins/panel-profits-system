/**
 * PHASE B2 INDEX - DESK & FIRM FAILURE MECHANICS
 * 
 * Central export for all Phase B2 components.
 * 
 * Markets do not fail — institutions do.
 * 
 * This phase introduces:
 * - Desk-level bottlenecks
 * - Firm-level contagion
 * - Flow displacement
 * - Structural concentration
 */

export {
  Desk,
  DeskState,
  DeskStateTransition,
  DeskStressSnapshot,
  FlowDisplacementLog,
  FirmContagionState,
  FirmState,
  FirmStateTransition,
  DESK_STATES,
  FIRM_STATES,
  DESK_STATE_THRESHOLDS,
  FIRM_STATE_THRESHOLDS,
  DESK_STATE_ORDER,
  FIRM_STATE_ORDER,
  canTransitionDeskState,
  canTransitionFirmState,
  getDeskStateForStress,
  getFirmStateForHSI,
  deskAcceptsFlow,
  deskAcceptsNewFlow,
  getDeskFlowCapMultiplier
} from './deskModel.js';

export { deskRegistry } from './deskRegistry.js';

export {
  deskStressEngine,
  DeskStressInput,
  DeskStressOutput
} from './deskStressEngine.js';

export {
  flowRoutingEngine,
  FlowRoutingInput,
  FlowRoutingOutput
} from './flowRoutingEngine.js';

export {
  firmContagionEngine,
  FirmContagionInput,
  FirmContagionOutput,
  FirmHSIResult
} from './firmContagionEngine.js';

export {
  b2FeatureFlags,
  B2FeatureFlags
} from './b2FeatureFlags.js';

export {
  b2EventEmitter,
  B2Event,
  B2EventType,
  B2EventHandler
} from './b2EventEmitter.js';

export function initializeB2(): void {
  console.log('📊 Initializing Phase B2: Desk & Firm Failure Mechanics...');
  
  const { b2FeatureFlags } = require('./b2FeatureFlags.js');
  const { deskRegistry } = require('./deskRegistry.js');
  const { deskStressEngine } = require('./deskStressEngine.js');
  const { flowRoutingEngine } = require('./flowRoutingEngine.js');
  const { firmContagionEngine } = require('./firmContagionEngine.js');
  const { b2EventEmitter } = require('./b2EventEmitter.js');
  
  b2FeatureFlags.initialize();
  deskRegistry.initialize();
  deskStressEngine.initialize();
  flowRoutingEngine.initialize();
  firmContagionEngine.initialize();
  b2EventEmitter.initialize();
  
  const stats = deskRegistry.getStats();
  console.log(`✅ Phase B2 initialized: ${stats.totalDesks} desks across ${stats.totalFirms} firms`);
  console.log(`   ⚙️  Feature flags: ${b2FeatureFlags.isLive() ? 'LIVE' : 'SIMULATED'}`);
}

export function getB2Status(): {
  flags: any;
  deskStats: any;
  engineStatuses: Record<string, string>;
} {
  const { b2FeatureFlags } = require('./b2FeatureFlags.js');
  const { deskRegistry } = require('./deskRegistry.js');
  const { deskStressEngine } = require('./deskStressEngine.js');
  const { flowRoutingEngine } = require('./flowRoutingEngine.js');
  const { firmContagionEngine } = require('./firmContagionEngine.js');
  const { b2EventEmitter } = require('./b2EventEmitter.js');
  
  return {
    flags: b2FeatureFlags.getFlags(),
    deskStats: deskRegistry.getStats(),
    engineStatuses: {
      deskStress: deskStressEngine.getStatus(),
      flowRouting: flowRoutingEngine.getStatus(),
      firmContagion: firmContagionEngine.getStatus(),
      eventEmitter: b2EventEmitter.getStatus()
    }
  };
}
