/**
 * LIQUIDITY DECAY ENGINE - REAL IMPLEMENTATION
 * 
 * Calculates liquidity decay based on:
 * - Time since market open/close
 * - Broker utilization ratio (active clients / capacity)
 * - Firm concentration (giant firms decay slower)
 * - Asset class sensitivity
 * - Desk stress inputs (from prior ticks)
 * 
 * CONSTRAINTS:
 * - Liquidity never recovers instantly
 * - No per-agent calculations
 * - Deterministic outputs
 * - Outputs state deltas, not actions
 */

import { AssetClass, ASSET_CLASSES, CANONICAL_FIRMS, FirmDefinition, FirmSizeTier } from '../../data/canonicalFirms.js';

export interface LiquidityDecayInput {
  firmStates: FirmLiquidityState[];
  simulatedTime: Date;
  globalStressLevel: number;
  tickNumber: number;
  priorLiquidityFactors?: Map<string, number>;
  deskStressLevels?: Map<string, number>;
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
  decayReason: 'OPEN_PEAK' | 'OPEN_RAMPING' | 'OPEN_WINDING' | 'RECENTLY_CLOSED' | 'EXTENDED_CLOSE' | 'STRESS_DECAY' | 'CRISIS_FREEZE';
  recoveryEstimateMs: number | null;
  brokerUtilization: number;
  capacityPressure: number;
}

export interface AssetLiquidityFactor {
  assetClass: AssetClass;
  baselineLiquidity: number;
  currentLiquidity: number;
  decayRate: number;
  recoveryRate: number;
}

export interface LiquidityDecayOutput {
  firmDecayFactors: FirmDecayFactor[];
  assetLiquidityFactors: AssetLiquidityFactor[];
  systemicLiquidityIndex: number;
  globalDecayFactor: number;
  mostLiquidFirmId: string | null;
  leastLiquidFirmId: string | null;
  averageDecay: number;
  liquidityDistribution: LiquidityDistribution;
  processingTimeMs: number;
}

export interface LiquidityDistribution {
  highLiquidity: number;
  mediumLiquidity: number;
  lowLiquidity: number;
  criticalLiquidity: number;
}

const FIRM_SIZE_DECAY_RATES: Record<FirmSizeTier, number> = {
  'GIANT': 0.00005,
  'LARGE': 0.00008,
  'MID': 0.00012,
  'SMALL': 0.00018,
  'BOUTIQUE': 0.00025
};

const FIRM_SIZE_RECOVERY_RATES: Record<FirmSizeTier, number> = {
  'GIANT': 0.00015,
  'LARGE': 0.00012,
  'MID': 0.00010,
  'SMALL': 0.00007,
  'BOUTIQUE': 0.00004
};

const ASSET_LIQUIDITY_SENSITIVITY: Record<AssetClass, number> = {
  'FOREX_CURRENCY': 0.2,
  'ETFS_INDICES': 0.3,
  'FUTURES': 0.4,
  'PUBLISHER_EQUITY': 0.5,
  'CORPORATE_BONDS': 0.5,
  'OPTIONS_DERIVATIVES': 0.6,
  'COMMODITIES': 0.5,
  'CRYPTO_DIGITAL': 0.8,
  'REITS': 0.6,
  'STRUCTURED_PRODUCTS': 0.7,
  'MODERN_AGE_COMICS': 0.9,
  'BRONZE_AGE_COMICS': 0.85,
  'SILVER_AGE_COMICS': 0.8,
  'GOLDEN_AGE_COMICS': 0.75,
  'RAW_COMICS': 0.9,
  'CGC_SLABS': 0.7,
  'VARIANTS': 0.95,
  'KEYS': 0.7,
  'ORIGINAL_ART': 0.6,
  'MEMORABILIA': 0.8
};

const CRISIS_FREEZE_THRESHOLD = 0.80;
const STRESS_DECAY_THRESHOLD = 0.50;
const MIN_LIQUIDITY_FLOOR = 0.05;
const MAX_RECOVERY_PER_TICK = 0.02;
const MARKET_RAMP_UP_MS = 30 * 60 * 1000;
const MARKET_WIND_DOWN_MS = 30 * 60 * 1000;
const DECAY_HALF_LIFE_MS = 4 * 60 * 60 * 1000;

class LiquidityDecayEngine {
  private isInitialized: boolean = false;
  private firmCache: Map<string, FirmDefinition> = new Map();
  private persistentLiquidity: Map<string, number> = new Map();
  
  public initialize(): void {
    for (const firm of CANONICAL_FIRMS) {
      this.firmCache.set(firm.id, firm);
      this.persistentLiquidity.set(firm.id, 1.0);
    }
    console.log('💧 LiquidityDecayEngine: Initialized with real market mechanics');
    this.isInitialized = true;
  }
  
  public process(input: LiquidityDecayInput): LiquidityDecayOutput {
    const startTime = Date.now();
    
    const firmDecayFactors: FirmDecayFactor[] = [];
    
    for (const state of input.firmStates) {
      const firm = this.firmCache.get(state.firmId);
      if (!firm) continue;
      
      const priorLiquidity = input.priorLiquidityFactors?.get(state.firmId) 
        ?? this.persistentLiquidity.get(state.firmId) 
        ?? 1.0;
      
      const deskStress = input.deskStressLevels?.get(state.firmId) ?? 0;
      
      const decayResult = this.calculateFirmDecay(
        firm,
        state,
        input.globalStressLevel,
        priorLiquidity,
        deskStress
      );
      
      this.persistentLiquidity.set(state.firmId, decayResult.adjustedLiquidity);
      firmDecayFactors.push(decayResult);
    }
    
    const assetLiquidityFactors = this.calculateAssetLiquidity(
      firmDecayFactors,
      input.globalStressLevel
    );
    
    const systemicLiquidity = this.calculateSystemicLiquidity(
      firmDecayFactors,
      assetLiquidityFactors
    );
    
    const avgDecay = firmDecayFactors.length > 0
      ? firmDecayFactors.reduce((sum, f) => sum + f.adjustedLiquidity, 0) / firmDecayFactors.length
      : 0;
    
    const sorted = [...firmDecayFactors].sort((a, b) => b.adjustedLiquidity - a.adjustedLiquidity);
    
    const distribution = this.calculateDistribution(firmDecayFactors);
    
    return {
      firmDecayFactors,
      assetLiquidityFactors,
      systemicLiquidityIndex: Math.round(systemicLiquidity * 1000) / 1000,
      globalDecayFactor: Math.round(avgDecay * 1000) / 1000,
      mostLiquidFirmId: sorted[0]?.firmId || null,
      leastLiquidFirmId: sorted[sorted.length - 1]?.firmId || null,
      averageDecay: Math.round(avgDecay * 1000) / 1000,
      liquidityDistribution: distribution,
      processingTimeMs: Date.now() - startTime
    };
  }
  
  private calculateFirmDecay(
    firm: FirmDefinition,
    state: FirmLiquidityState,
    globalStress: number,
    priorLiquidity: number,
    deskStress: number
  ): FirmDecayFactor {
    const brokerUtilization = this.calculateBrokerUtilization(firm);
    const capacityPressure = Math.max(0, brokerUtilization - 0.7) / 0.3;
    
    if (globalStress >= CRISIS_FREEZE_THRESHOLD) {
      const crisisLiquidity = Math.max(
        MIN_LIQUIDITY_FLOOR,
        priorLiquidity * 0.5
      );
      return {
        firmId: firm.id,
        decayFactor: 0.5,
        adjustedLiquidity: Math.round(crisisLiquidity * 1000) / 1000,
        decayReason: 'CRISIS_FREEZE',
        recoveryEstimateMs: null,
        brokerUtilization,
        capacityPressure
      };
    }
    
    if (state.isOpen) {
      return this.calculateOpenMarketLiquidity(
        firm,
        state,
        globalStress,
        priorLiquidity,
        deskStress,
        brokerUtilization,
        capacityPressure
      );
    } else {
      return this.calculateClosedMarketLiquidity(
        firm,
        state,
        globalStress,
        priorLiquidity,
        deskStress,
        brokerUtilization,
        capacityPressure
      );
    }
  }
  
  private calculateOpenMarketLiquidity(
    firm: FirmDefinition,
    state: FirmLiquidityState,
    globalStress: number,
    priorLiquidity: number,
    deskStress: number,
    brokerUtilization: number,
    capacityPressure: number
  ): FirmDecayFactor {
    const timeSinceOpen = state.timeSinceOpenMs ?? 0;
    const recoveryRate = FIRM_SIZE_RECOVERY_RATES[firm.sizeTier];
    
    let targetLiquidity = 1.0;
    let reason: 'OPEN_PEAK' | 'OPEN_RAMPING' | 'OPEN_WINDING' | 'STRESS_DECAY';
    
    if (timeSinceOpen < MARKET_RAMP_UP_MS) {
      const rampProgress = timeSinceOpen / MARKET_RAMP_UP_MS;
      const rampCurve = 1 - Math.pow(1 - rampProgress, 2);
      targetLiquidity = 0.5 + (0.5 * rampCurve);
      reason = 'OPEN_RAMPING';
    } else {
      const marketHours = 8 * 60 * 60 * 1000;
      const timeIntoSession = timeSinceOpen - MARKET_RAMP_UP_MS;
      const sessionProgress = Math.min(1, timeIntoSession / marketHours);
      
      if (sessionProgress > 0.85) {
        const windDownProgress = (sessionProgress - 0.85) / 0.15;
        targetLiquidity = 1.0 - (windDownProgress * 0.3);
        reason = 'OPEN_WINDING';
      } else {
        targetLiquidity = 1.0;
        reason = 'OPEN_PEAK';
      }
    }
    
    const stressPenalty = globalStress * 0.4;
    const deskStressPenalty = deskStress * 0.2;
    const capacityPenalty = capacityPressure * 0.3;
    
    targetLiquidity *= (1 - stressPenalty - deskStressPenalty - capacityPenalty);
    
    if (state.localStressLevel > STRESS_DECAY_THRESHOLD) {
      reason = 'STRESS_DECAY';
      targetLiquidity *= (1 - (state.localStressLevel - STRESS_DECAY_THRESHOLD));
    }
    
    const recoveryDelta = Math.min(MAX_RECOVERY_PER_TICK, recoveryRate * 1000);
    let newLiquidity: number;
    
    if (priorLiquidity < targetLiquidity) {
      newLiquidity = Math.min(targetLiquidity, priorLiquidity + recoveryDelta);
    } else {
      newLiquidity = Math.max(targetLiquidity, priorLiquidity - recoveryDelta * 2);
    }
    
    newLiquidity = Math.max(MIN_LIQUIDITY_FLOOR, newLiquidity);
    
    return {
      firmId: firm.id,
      decayFactor: Math.round((newLiquidity / targetLiquidity) * 1000) / 1000,
      adjustedLiquidity: Math.round(newLiquidity * 1000) / 1000,
      decayReason: reason,
      recoveryEstimateMs: null,
      brokerUtilization,
      capacityPressure
    };
  }
  
  private calculateClosedMarketLiquidity(
    firm: FirmDefinition,
    state: FirmLiquidityState,
    globalStress: number,
    priorLiquidity: number,
    deskStress: number,
    brokerUtilization: number,
    capacityPressure: number
  ): FirmDecayFactor {
    const timeClosed = state.timeSinceCloseMs ?? 0;
    const decayRate = FIRM_SIZE_DECAY_RATES[firm.sizeTier];
    
    const baseDecay = Math.exp(-timeClosed * decayRate);
    
    const stressMultiplier = 1 + (globalStress * 1.5) + (deskStress * 0.5);
    const adjustedDecay = baseDecay / stressMultiplier;
    
    let newLiquidity = priorLiquidity * (1 - (1 - adjustedDecay) * 0.1);
    newLiquidity = Math.max(MIN_LIQUIDITY_FLOOR, newLiquidity);
    
    let reason: 'RECENTLY_CLOSED' | 'EXTENDED_CLOSE' | 'STRESS_DECAY';
    if (state.localStressLevel > STRESS_DECAY_THRESHOLD) {
      reason = 'STRESS_DECAY';
    } else if (timeClosed < 2 * 60 * 60 * 1000) {
      reason = 'RECENTLY_CLOSED';
    } else {
      reason = 'EXTENDED_CLOSE';
    }
    
    const hoursToNextOpen = 16;
    const remainingClosedTime = Math.max(0, hoursToNextOpen * 60 * 60 * 1000 - timeClosed);
    
    return {
      firmId: firm.id,
      decayFactor: Math.round(adjustedDecay * 1000) / 1000,
      adjustedLiquidity: Math.round(newLiquidity * 1000) / 1000,
      decayReason: reason,
      recoveryEstimateMs: remainingClosedTime + MARKET_RAMP_UP_MS,
      brokerUtilization,
      capacityPressure
    };
  }
  
  private calculateBrokerUtilization(firm: FirmDefinition): number {
    const maxCapacity = firm.brokerCount * 60;
    const currentLoad = firm.clientCount;
    return Math.min(1, currentLoad / maxCapacity);
  }
  
  private calculateAssetLiquidity(
    firmFactors: FirmDecayFactor[],
    globalStress: number
  ): AssetLiquidityFactor[] {
    const avgFirmLiquidity = firmFactors.length > 0
      ? firmFactors.reduce((sum, f) => sum + f.adjustedLiquidity, 0) / firmFactors.length
      : 1.0;
    
    return ASSET_CLASSES.map(assetClass => {
      const sensitivity = ASSET_LIQUIDITY_SENSITIVITY[assetClass];
      
      const stressImpact = globalStress * sensitivity;
      const firmImpact = (1 - avgFirmLiquidity) * sensitivity * 0.5;
      
      const currentLiquidity = Math.max(
        MIN_LIQUIDITY_FLOOR,
        1.0 - stressImpact - firmImpact
      );
      
      return {
        assetClass,
        baselineLiquidity: 1.0,
        currentLiquidity: Math.round(currentLiquidity * 1000) / 1000,
        decayRate: Math.round(sensitivity * 0.001 * 10000) / 10000,
        recoveryRate: Math.round((1 - sensitivity) * 0.0005 * 10000) / 10000
      };
    });
  }
  
  private calculateSystemicLiquidity(
    firmFactors: FirmDecayFactor[],
    assetFactors: AssetLiquidityFactor[]
  ): number {
    if (firmFactors.length === 0) return 1.0;
    
    const firmWeightedLiquidity = firmFactors.reduce((sum, f) => {
      const firm = this.firmCache.get(f.firmId);
      const weight = firm ? Math.log10(firm.aumBillions + 1) : 1;
      return sum + f.adjustedLiquidity * weight;
    }, 0);
    
    const totalWeight = firmFactors.reduce((sum, f) => {
      const firm = this.firmCache.get(f.firmId);
      return sum + (firm ? Math.log10(firm.aumBillions + 1) : 1);
    }, 0);
    
    const weightedFirmAvg = firmWeightedLiquidity / totalWeight;
    
    const assetAvg = assetFactors.reduce((sum, a) => sum + a.currentLiquidity, 0) / assetFactors.length;
    
    return (weightedFirmAvg * 0.6) + (assetAvg * 0.4);
  }
  
  private calculateDistribution(firmFactors: FirmDecayFactor[]): LiquidityDistribution {
    const dist = { highLiquidity: 0, mediumLiquidity: 0, lowLiquidity: 0, criticalLiquidity: 0 };
    
    for (const factor of firmFactors) {
      if (factor.adjustedLiquidity >= 0.7) dist.highLiquidity++;
      else if (factor.adjustedLiquidity >= 0.4) dist.mediumLiquidity++;
      else if (factor.adjustedLiquidity >= 0.15) dist.lowLiquidity++;
      else dist.criticalLiquidity++;
    }
    
    return dist;
  }
  
  public resetPersistentState(): void {
    for (const firmId of this.persistentLiquidity.keys()) {
      this.persistentLiquidity.set(firmId, 1.0);
    }
  }
  
  public isReady(): boolean {
    return this.isInitialized;
  }
  
  public getStatus(): string {
    return this.isInitialized ? 'REAL_ENGINE_READY' : 'NOT_INITIALIZED';
  }
}

export const liquidityDecayEngine = new LiquidityDecayEngine();
export { LiquidityDecayEngine };
