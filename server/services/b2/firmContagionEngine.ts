/**
 * FIRM CONTAGION ENGINE (Phase B2)
 * 
 * Computes House Stress Index (HSI) each tick.
 * HSI = weighted average of desk states + liquidity exposure + funding stress
 * 
 * Firm States:
 * NORMAL → STRESSED → CRITICAL → HOUSE_FAILURE
 * 
 * Effects:
 * - STRESSED: Firm-wide spread widening, liquidity decay acceleration
 * - CRITICAL: Funding cost spikes, arbitrage edges begin collapsing
 * - HOUSE_FAILURE: All desks → SUSPENDED, firm removed from arb graph
 * 
 * DETERMINISTIC: Same inputs = same outputs
 */

import { getFirmById, CANONICAL_FIRMS } from '../../data/canonicalFirms.js';
import { deskRegistry } from './deskRegistry.js';
import { 
  FirmState, 
  getFirmStateForHSI, 
  canTransitionFirmState,
  DESK_STATE_ORDER,
  DeskState,
  DeskStressSnapshot
} from './deskModel.js';

const DESK_STATE_WEIGHT: Record<DeskState, number> = {
  'ACTIVE': 0.0,
  'OVERLOADED': 0.3,
  'RISK_LIMITED': 0.6,
  'SUSPENDED': 0.85,
  'FAILED': 1.0
};

const HSI_WEIGHTS = {
  deskStates: 0.50,
  liquidityExposure: 0.25,
  fundingStress: 0.25
};

export interface FirmContagionInput {
  tick: number;
  deskStressSnapshots: DeskStressSnapshot[];
  globalLiquidity: number;
  globalStress: number;
}

export interface FirmHSIResult {
  firmId: string;
  hsi: number;
  newState: FirmState;
  previousState: FirmState;
  stateChanged: boolean;
  deskStateBreakdown: Record<DeskState, number>;
  liquidityExposure: number;
  fundingStress: number;
}

export interface FirmContagionOutput {
  firmResults: FirmHSIResult[];
  stateTransitions: Array<{
    firmId: string;
    fromState: FirmState;
    toState: FirmState;
    hsi: number;
  }>;
  averageHSI: number;
  maxHSI: number;
  firmsInCritical: number;
  housesDown: number;
  processingTimeMs: number;
}

function mulberry32(seed: number): () => number {
  return function() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

class FirmContagionEngine {
  private initialized: boolean = false;

  initialize(): void {
    if (this.initialized) return;
    this.initialized = true;
    console.log('✅ Firm Contagion Engine initialized');
  }

  getStatus(): string {
    return this.initialized ? 'READY' : 'UNINITIALIZED';
  }

  process(input: FirmContagionInput): FirmContagionOutput {
    const startTime = Date.now();
    // RNG kept for potential future use but not consumed - pure B1-derived outputs
    
    const firmResults: FirmHSIResult[] = [];
    const stateTransitions: Array<{
      firmId: string;
      fromState: FirmState;
      toState: FirmState;
      hsi: number;
    }> = [];
    
    let totalHSI = 0;
    let maxHSI = 0;
    let firmsInCritical = 0;
    let housesDown = 0;
    
    const deskStressByFirm = new Map<string, DeskStressSnapshot[]>();
    for (const snapshot of input.deskStressSnapshots) {
      const existing = deskStressByFirm.get(snapshot.firmId) || [];
      existing.push(snapshot);
      deskStressByFirm.set(snapshot.firmId, existing);
    }
    
    const activeFirms = CANONICAL_FIRMS.filter(f => !f.id.startsWith('disruptor_'));
    
    for (const firm of activeFirms) {
      const firmContagion = deskRegistry.getFirmContagion(firm.id);
      if (!firmContagion) continue;
      
      const previousState = firmContagion.state;
      
      if (previousState === 'HOUSE_FAILURE') {
        firmResults.push({
          firmId: firm.id,
          hsi: 1.0,
          newState: 'HOUSE_FAILURE',
          previousState: 'HOUSE_FAILURE',
          stateChanged: false,
          deskStateBreakdown: { ACTIVE: 0, OVERLOADED: 0, RISK_LIMITED: 0, SUSPENDED: 0, FAILED: 0 },
          liquidityExposure: 1.0,
          fundingStress: 1.0
        });
        totalHSI += 1.0;
        maxHSI = 1.0;
        housesDown++;
        continue;
      }
      
      const result = this.computeFirmHSI(firm.id, firmContagion, deskStressByFirm, input);
      
      firmResults.push(result);
      totalHSI += result.hsi;
      maxHSI = Math.max(maxHSI, result.hsi);
      
      deskRegistry.updateFirmHSI(firm.id, result.hsi);
      
      if (result.hsi >= 0.65) {
        firmsInCritical++;
      }
      
      if (result.newState === 'HOUSE_FAILURE') {
        housesDown++;
      }
      
      if (result.stateChanged) {
        const success = deskRegistry.updateFirmState(
          firm.id,
          result.newState,
          input.tick,
          result.hsi,
          `HSI threshold exceeded: ${result.hsi.toFixed(3)}`
        );
        
        if (success) {
          stateTransitions.push({
            firmId: firm.id,
            fromState: previousState,
            toState: result.newState,
            hsi: result.hsi
          });
        }
      }
    }
    
    return {
      firmResults,
      stateTransitions,
      averageHSI: activeFirms.length > 0 ? totalHSI / activeFirms.length : 0,
      maxHSI,
      firmsInCritical,
      housesDown,
      processingTimeMs: Date.now() - startTime
    };
  }

  private computeFirmHSI(
    firmId: string,
    firmContagion: ReturnType<typeof deskRegistry.getFirmContagion>,
    deskStressByFirm: Map<string, DeskStressSnapshot[]>,
    input: FirmContagionInput
  ): FirmHSIResult {
    if (!firmContagion) {
      return {
        firmId,
        hsi: 0,
        newState: 'NORMAL',
        previousState: 'NORMAL',
        stateChanged: false,
        deskStateBreakdown: { ACTIVE: 0, OVERLOADED: 0, RISK_LIMITED: 0, SUSPENDED: 0, FAILED: 0 },
        liquidityExposure: 0,
        fundingStress: 0
      };
    }
    
    const deskStateBreakdown: Record<DeskState, number> = {
      ACTIVE: 0,
      OVERLOADED: 0,
      RISK_LIMITED: 0,
      SUSPENDED: 0,
      FAILED: 0
    };
    
    const firmDesks = deskRegistry.getDesksByFirm(firmId);
    for (const desk of firmDesks) {
      deskStateBreakdown[desk.state]++;
    }
    
    let deskStateScore = 0;
    let totalDesks = 0;
    for (const [state, count] of Object.entries(deskStateBreakdown) as [DeskState, number][]) {
      deskStateScore += DESK_STATE_WEIGHT[state] * count;
      totalDesks += count;
    }
    deskStateScore = totalDesks > 0 ? deskStateScore / totalDesks : 0;
    
    const deskSnapshots = deskStressByFirm.get(firmId) || [];
    let avgLiquidityStress = 0;
    if (deskSnapshots.length > 0) {
      avgLiquidityStress = deskSnapshots.reduce((sum, s) => sum + s.liquidityStress, 0) / deskSnapshots.length;
    }
    const liquidityExposure = Math.min(1.0, avgLiquidityStress + (1 - input.globalLiquidity) * 0.3);
    
    let avgFundingStress = 0;
    if (deskSnapshots.length > 0) {
      avgFundingStress = deskSnapshots.reduce((sum, s) => sum + s.fundingStress, 0) / deskSnapshots.length;
    }
    const fundingStress = Math.min(1.0, avgFundingStress + input.globalStress * 0.2);
    
    // PURE DETERMINISM: No noise - HSI purely derived from desk states and B1 inputs
    const hsi = Math.min(1.0, 
      deskStateScore * HSI_WEIGHTS.deskStates +
      liquidityExposure * HSI_WEIGHTS.liquidityExposure +
      fundingStress * HSI_WEIGHTS.fundingStress
    );
    
    const previousState = firmContagion.state;
    const newState = getFirmStateForHSI(hsi);
    const stateChanged = canTransitionFirmState(previousState, newState);
    
    return {
      firmId,
      hsi,
      newState: stateChanged ? newState : previousState,
      previousState,
      stateChanged,
      deskStateBreakdown,
      liquidityExposure,
      fundingStress
    };
  }
}

export const firmContagionEngine = new FirmContagionEngine();
