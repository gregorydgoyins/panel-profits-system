/**
 * NEWS → VOLATILITY ENGINE STUB
 * 
 * Stub interface for the News-to-Volatility Engine.
 * The orchestrator calls this engine to translate news events
 * into volatility injections across affected asset classes.
 * 
 * INPUT: News events from queue, current volatility state
 * OUTPUT: Volatility adjustments per asset class, decay schedules
 * 
 * STUB BEHAVIOR: Returns proportional volatility based on news severity
 * REAL IMPLEMENTATION: Will model asymmetric response, contagion, persistence
 */

import { AssetClass } from '../../data/canonicalFirms.js';

export interface NewsVolatilityInput {
  newsEvents: NewsEvent[];
  currentVolatilityState: VolatilityState;
  simulatedTime: Date;
  tickNumber: number;
}

export interface NewsEvent {
  id: string;
  headline: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  affectedAssetClasses: AssetClass[];
  sentiment: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL' | 'MIXED';
  originFirmId?: string;
  timestamp: Date;
}

export interface VolatilityState {
  baselineVol: number;
  currentVol: number;
  regime: 'LOW' | 'NORMAL' | 'ELEVATED' | 'HIGH' | 'EXTREME';
  lastShockTime: Date | null;
  persistenceFactor: number;
}

export interface VolatilityInjection {
  assetClass: AssetClass;
  previousVol: number;
  newVol: number;
  delta: number;
  cause: string;
  decayStartTime: Date;
  decayHalfLifeMs: number;
  peakTime: Date | null;
}

export interface NewsVolatilityOutput {
  injections: VolatilityInjection[];
  newGlobalVol: number;
  newRegime: 'LOW' | 'NORMAL' | 'ELEVATED' | 'HIGH' | 'EXTREME';
  shockMagnitude: number;
  contagionSpread: number;
  processingTimeMs: number;
}

const SEVERITY_MULTIPLIERS: Record<string, number> = {
  'LOW': 0.05,
  'MEDIUM': 0.15,
  'HIGH': 0.35,
  'CRITICAL': 0.60
};

const SENTIMENT_ASYMMETRY: Record<string, number> = {
  'POSITIVE': 0.7,
  'NEGATIVE': 1.3,
  'NEUTRAL': 1.0,
  'MIXED': 1.1
};

const DECAY_HALF_LIFE_MS = 30 * 60 * 1000;

class NewsVolatilityEngineStub {
  private isInitialized: boolean = false;
  
  public initialize(): void {
    console.log('📰 NewsVolatilityEngineStub: Initialized (stub mode)');
    this.isInitialized = true;
  }
  
  public process(input: NewsVolatilityInput): NewsVolatilityOutput {
    const startTime = Date.now();
    
    if (input.newsEvents.length === 0) {
      return {
        injections: [],
        newGlobalVol: input.currentVolatilityState.currentVol,
        newRegime: input.currentVolatilityState.regime,
        shockMagnitude: 0,
        contagionSpread: 0,
        processingTimeMs: Date.now() - startTime
      };
    }
    
    const injections: VolatilityInjection[] = [];
    let totalShock = 0;
    const affectedClasses = new Set<AssetClass>();
    
    for (const news of input.newsEvents) {
      const severityMult = SEVERITY_MULTIPLIERS[news.severity] || 0.1;
      const sentimentMult = SENTIMENT_ASYMMETRY[news.sentiment] || 1.0;
      const baseShock = severityMult * sentimentMult;
      
      for (const assetClass of news.affectedAssetClasses) {
        affectedClasses.add(assetClass);
        
        const previousVol = input.currentVolatilityState.currentVol;
        const delta = previousVol * baseShock;
        const newVol = Math.min(previousVol + delta, 1.0);
        
        injections.push({
          assetClass,
          previousVol,
          newVol,
          delta,
          cause: news.headline.slice(0, 50),
          decayStartTime: input.simulatedTime,
          decayHalfLifeMs: DECAY_HALF_LIFE_MS,
          peakTime: new Date(input.simulatedTime.getTime() + 5 * 60 * 1000)
        });
        
        totalShock += baseShock;
      }
    }
    
    const newGlobalVol = Math.min(
      input.currentVolatilityState.currentVol + (totalShock * 0.5),
      1.0
    );
    
    let newRegime: 'LOW' | 'NORMAL' | 'ELEVATED' | 'HIGH' | 'EXTREME';
    if (newGlobalVol < 0.1) newRegime = 'LOW';
    else if (newGlobalVol < 0.25) newRegime = 'NORMAL';
    else if (newGlobalVol < 0.45) newRegime = 'ELEVATED';
    else if (newGlobalVol < 0.7) newRegime = 'HIGH';
    else newRegime = 'EXTREME';
    
    return {
      injections,
      newGlobalVol,
      newRegime,
      shockMagnitude: totalShock,
      contagionSpread: affectedClasses.size / 11,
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

export const newsVolatilityEngine = new NewsVolatilityEngineStub();
export { NewsVolatilityEngineStub };
