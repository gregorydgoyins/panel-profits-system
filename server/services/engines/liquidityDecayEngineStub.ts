/**
 * LIQUIDITY DECAY ENGINE STUB
 * 
 * Stub interface for the Liquidity Decay Engine.
 * The orchestrator calls this engine to calculate how liquidity
 * deteriorates based on time since market close and stress levels.
 * 
 * INPUT: Firm market states, time since close, global stress
 * OUTPUT: Decay factor per firm (0.0 = no liquidity, 1.0 = full liquidity)
 * 
 * STUB BEHAVIOR: Returns full liquidity for open firms, decayed for closed
 * REAL IMPLEMENTATION: Will model realistic decay curves per firm/asset
 */

export interface LiquidityDecayInput {
  firmStates: FirmLiquidityState[];
  simulatedTime: Date;
  globalStressLevel: number;
  tickNumber: number;
}

export interface FirmLiquidityState {
  firmId: string;
  isOpen: boolean;
  timeSinceCloseMs: number | null;
  timeSinceOpenMs: number | null;
  localStressLevel: number;
}

export interface FirmDecayFactor {
  firmId: string;
  decayFactor: number;
  adjustedLiquidity: number;
  decayReason: 'OPEN' | 'RECENTLY_CLOSED' | 'EXTENDED_CLOSE' | 'STRESS_DECAY' | 'CRISIS_FREEZE';
  recoveryEstimateMs: number | null;
}

export interface LiquidityDecayOutput {
  firmDecayFactors: FirmDecayFactor[];
  globalDecayFactor: number;
  mostLiquidFirmId: string | null;
  leastLiquidFirmId: string | null;
  averageDecay: number;
  processingTimeMs: number;
}

const DECAY_HALF_LIFE_MS = 4 * 60 * 60 * 1000;
const STRESS_DECAY_MULTIPLIER = 1.5;
const CRISIS_FREEZE_THRESHOLD = 0.8;

class LiquidityDecayEngineStub {
  private isInitialized: boolean = false;
  
  public initialize(): void {
    console.log('💧 LiquidityDecayEngineStub: Initialized (stub mode)');
    this.isInitialized = true;
  }
  
  public process(input: LiquidityDecayInput): LiquidityDecayOutput {
    const startTime = Date.now();
    
    const firmDecayFactors: FirmDecayFactor[] = input.firmStates.map(state => {
      if (state.isOpen) {
        const stressAdjustment = 1 - (state.localStressLevel * 0.3);
        return {
          firmId: state.firmId,
          decayFactor: 1.0,
          adjustedLiquidity: Math.max(0.1, stressAdjustment),
          decayReason: 'OPEN' as const,
          recoveryEstimateMs: null
        };
      }
      
      if (input.globalStressLevel >= CRISIS_FREEZE_THRESHOLD) {
        return {
          firmId: state.firmId,
          decayFactor: 0.1,
          adjustedLiquidity: 0.1,
          decayReason: 'CRISIS_FREEZE' as const,
          recoveryEstimateMs: null
        };
      }
      
      const timeClosed = state.timeSinceCloseMs || 0;
      const decayFactor = Math.exp(-timeClosed / DECAY_HALF_LIFE_MS);
      const stressMultiplier = 1 + (state.localStressLevel * STRESS_DECAY_MULTIPLIER);
      const adjustedDecay = Math.max(0.1, decayFactor / stressMultiplier);
      
      let decayReason: 'RECENTLY_CLOSED' | 'EXTENDED_CLOSE' | 'STRESS_DECAY';
      if (state.localStressLevel > 0.5) {
        decayReason = 'STRESS_DECAY';
      } else if (timeClosed < 2 * 60 * 60 * 1000) {
        decayReason = 'RECENTLY_CLOSED';
      } else {
        decayReason = 'EXTENDED_CLOSE';
      }
      
      const recoveryEstimateMs = timeClosed > 0 
        ? Math.max(0, (8 * 60 * 60 * 1000) - timeClosed)
        : null;
      
      return {
        firmId: state.firmId,
        decayFactor,
        adjustedLiquidity: adjustedDecay,
        decayReason,
        recoveryEstimateMs
      };
    });
    
    const totalDecay = firmDecayFactors.reduce((sum, f) => sum + f.adjustedLiquidity, 0);
    const averageDecay = firmDecayFactors.length > 0 
      ? totalDecay / firmDecayFactors.length 
      : 0;
    
    const sorted = [...firmDecayFactors].sort((a, b) => b.adjustedLiquidity - a.adjustedLiquidity);
    
    return {
      firmDecayFactors,
      globalDecayFactor: averageDecay,
      mostLiquidFirmId: sorted[0]?.firmId || null,
      leastLiquidFirmId: sorted[sorted.length - 1]?.firmId || null,
      averageDecay,
      processingTimeMs: Date.now() - startTime
    };
  }
  
  public isReady(): boolean {
    return this.isInitialized;
  }
  
  public getStatus(): string {
    return this.isInitialized ? 'STUB_READY' : 'NOT_INITIALIZED';
  }
}

export const liquidityDecayEngine = new LiquidityDecayEngineStub();
export { LiquidityDecayEngineStub };
