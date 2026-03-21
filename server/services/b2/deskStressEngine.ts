/**
 * DESK STRESS ENGINE (Phase B2)
 * 
 * Computes desk stress from engine outputs each tick.
 * Stress determines desk state transitions.
 * 
 * INPUTS (from B1 engines):
 * - Liquidity Decay factor
 * - Order Book spread + slippage
 * - Arbitrage graph edge density
 * - News → Volatility magnitude
 * - Firm competency penalty
 * - Broker utilization ratio
 * 
 * OUTPUT: DeskStressSnapshot per desk
 * 
 * DETERMINISTIC: Same inputs = same outputs
 */

import { AssetClass, CompetencyRating, getFirmById } from '../../data/canonicalFirms.js';
import { deskRegistry } from './deskRegistry.js';
import { 
  Desk, 
  DeskStressSnapshot, 
  getDeskStateForStress, 
  canTransitionDeskState 
} from './deskModel.js';

const COMPETENCY_STRESS_MODIFIER: Record<CompetencyRating, number> = {
  'ELITE': 0.7,
  'STRONG': 0.85,
  'PASSABLE': 1.0,
  'WEAK': 1.25,
  'AVOID': 1.5
};

const STRESS_WEIGHTS = {
  liquidity: 0.25,
  execution: 0.20,
  volatility: 0.20,
  funding: 0.15,
  flow: 0.20
};

export interface DeskStressInput {
  tick: number;
  firmLiquidityFactors: Map<string, number>;
  spreadsById: Map<string, number>;
  slippageById: Map<string, number>;
  volatilityLevel: number;
  arbitrageEdgeDensity: number;
  globalStress: number;
}

export interface DeskStressOutput {
  snapshots: DeskStressSnapshot[];
  stateTransitions: Array<{
    deskId: string;
    fromState: string;
    toState: string;
    stressScore: number;
  }>;
  averageStress: number;
  maxStress: number;
  desksInCritical: number;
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

class DeskStressEngine {
  private initialized: boolean = false;

  initialize(): void {
    if (this.initialized) return;
    this.initialized = true;
    console.log('✅ Desk Stress Engine initialized');
  }

  getStatus(): string {
    return this.initialized ? 'READY' : 'UNINITIALIZED';
  }

  process(input: DeskStressInput): DeskStressOutput {
    const startTime = Date.now();
    // RNG kept for potential future use but not consumed - pure B1-derived outputs
    
    const snapshots: DeskStressSnapshot[] = [];
    const stateTransitions: Array<{
      deskId: string;
      fromState: string;
      toState: string;
      stressScore: number;
    }> = [];
    
    let totalStress = 0;
    let maxStress = 0;
    let desksInCritical = 0;
    
    const allDesks = deskRegistry.getAllDesks();
    
    for (const desk of allDesks) {
      if (desk.state === 'FAILED') {
        const snapshot: DeskStressSnapshot = {
          deskId: desk.id,
          firmId: desk.firmId,
          liquidityStress: 1.0,
          executionStress: 1.0,
          volatilityStress: 1.0,
          fundingStress: 1.0,
          flowStress: 1.0,
          totalStressScore: 1.0,
          tick: input.tick
        };
        snapshots.push(snapshot);
        totalStress += 1.0;
        maxStress = 1.0;
        desksInCritical++;
        continue;
      }
      
      const snapshot = this.computeDeskStress(desk, input);
      snapshots.push(snapshot);
      
      totalStress += snapshot.totalStressScore;
      maxStress = Math.max(maxStress, snapshot.totalStressScore);
      
      if (snapshot.totalStressScore >= 0.75) {
        desksInCritical++;
      }
      
      const targetState = getDeskStateForStress(snapshot.totalStressScore);
      if (canTransitionDeskState(desk.state, targetState)) {
        const success = deskRegistry.updateDeskState(
          desk.id,
          targetState,
          input.tick,
          snapshot.totalStressScore,
          `Stress threshold exceeded: ${snapshot.totalStressScore.toFixed(3)}`
        );
        
        if (success) {
          stateTransitions.push({
            deskId: desk.id,
            fromState: desk.state,
            toState: targetState,
            stressScore: snapshot.totalStressScore
          });
        }
      }
    }
    
    return {
      snapshots,
      stateTransitions,
      averageStress: allDesks.length > 0 ? totalStress / allDesks.length : 0,
      maxStress,
      desksInCritical,
      processingTimeMs: Date.now() - startTime
    };
  }

  private computeDeskStress(
    desk: Desk, 
    input: DeskStressInput
  ): DeskStressSnapshot {
    const firm = getFirmById(desk.firmId);
    const assetClass = desk.assetFocus[0];
    const competencyRating = firm?.competencies[assetClass] || 'PASSABLE';
    const competencyMod = COMPETENCY_STRESS_MODIFIER[competencyRating];
    
    const firmLiquidity = input.firmLiquidityFactors.get(desk.firmId) || 0.5;
    const liquidityStress = Math.min(1.0, (1 - firmLiquidity) * competencyMod);
    
    const spread = input.spreadsById.get(desk.id) || 50;
    const slippage = input.slippageById.get(desk.id) || 0.01;
    const normalizedSpread = Math.min(1.0, spread / 200);
    const normalizedSlippage = Math.min(1.0, slippage / 0.05);
    const executionStress = Math.min(1.0, (normalizedSpread * 0.6 + normalizedSlippage * 0.4) * competencyMod);
    
    const volatilityStress = Math.min(1.0, input.volatilityLevel * 1.5 * competencyMod);
    
    const fundingCostNormalized = Math.min(1.0, desk.fundingCost / 0.10);
    const globalStressContrib = input.globalStress * 0.3;
    const fundingStress = Math.min(1.0, (fundingCostNormalized + globalStressContrib) * competencyMod);
    
    const flowRatio = desk.maxFlowCapacity > 0 ? desk.currentFlow / desk.maxFlowCapacity : 0;
    const flowStress = Math.min(1.0, flowRatio * competencyMod);
    
    // PURE DETERMINISM: No noise multiplier - stress is purely B1-derived
    const totalStressScore = Math.min(1.0, 
      liquidityStress * STRESS_WEIGHTS.liquidity +
      executionStress * STRESS_WEIGHTS.execution +
      volatilityStress * STRESS_WEIGHTS.volatility +
      fundingStress * STRESS_WEIGHTS.funding +
      flowStress * STRESS_WEIGHTS.flow
    );
    
    return {
      deskId: desk.id,
      firmId: desk.firmId,
      liquidityStress,
      executionStress,
      volatilityStress,
      fundingStress,
      flowStress,
      totalStressScore,
      tick: input.tick
    };
  }
}

export const deskStressEngine = new DeskStressEngine();
