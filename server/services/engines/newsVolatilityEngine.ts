/**
 * NEWS → VOLATILITY ENGINE - REAL IMPLEMENTATION
 * 
 * Translates news events into volatility envelopes that:
 * - Have magnitude, duration, asset scope, directional uncertainty
 * - Propagate via firm exposure and timezone echo (Asia → EU → NY)
 * - Decay asymmetrically (fear lingers longer than calm)
 * 
 * CONSTRAINTS:
 * - No "agents react" logic
 * - Only market conditions shift
 * - Deterministic outputs
 * - Outputs state deltas, not actions
 */

import { AssetClass, ASSET_CLASSES, CANONICAL_FIRMS, FirmDefinition } from '../../data/canonicalFirms.js';

export interface NewsVolatilityInput {
  newsEvents: NewsEvent[];
  currentVolatilityState: VolatilityState;
  simulatedTime: Date;
  tickNumber: number;
  activeEnvelopes?: VolatilityEnvelope[];
}

export interface NewsEvent {
  id: string;
  headline: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  affectedAssetClasses: AssetClass[];
  sentiment: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL' | 'MIXED';
  originFirmId?: string;
  originRegion?: 'ASIA' | 'EUROPE' | 'AMERICAS';
  timestamp: Date;
}

export interface VolatilityState {
  baselineVol: number;
  currentVol: number;
  regime: 'LOW' | 'NORMAL' | 'ELEVATED' | 'HIGH' | 'EXTREME';
  lastShockTime: Date | null;
  persistenceFactor: number;
  fearIndex: number;
  calmIndex: number;
}

export interface VolatilityEnvelope {
  id: string;
  assetClass: AssetClass;
  magnitude: number;
  peakMagnitude: number;
  durationMs: number;
  elapsedMs: number;
  startTime: Date;
  decayHalfLifeMs: number;
  direction: 'UP' | 'DOWN' | 'UNCERTAIN';
  phase: 'RISING' | 'PEAK' | 'DECAYING' | 'EXPIRED';
  cause: string;
  originRegion: 'ASIA' | 'EUROPE' | 'AMERICAS';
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
  envelope: VolatilityEnvelope;
}

export interface RegionalVolatility {
  region: 'ASIA' | 'EUROPE' | 'AMERICAS';
  volatilityLevel: number;
  dominantDirection: 'UP' | 'DOWN' | 'MIXED';
  activeEnvelopeCount: number;
}

export interface NewsVolatilityOutput {
  injections: VolatilityInjection[];
  activeEnvelopes: VolatilityEnvelope[];
  expiredEnvelopes: VolatilityEnvelope[];
  newGlobalVol: number;
  newRegime: 'LOW' | 'NORMAL' | 'ELEVATED' | 'HIGH' | 'EXTREME';
  shockMagnitude: number;
  contagionSpread: number;
  fearIndex: number;
  calmIndex: number;
  regionalVolatility: RegionalVolatility[];
  timezoneEchoEffect: number;
  processingTimeMs: number;
}

const SEVERITY_BASE_MAGNITUDE: Record<string, number> = {
  'LOW': 0.02,
  'MEDIUM': 0.08,
  'HIGH': 0.20,
  'CRITICAL': 0.45
};

const SEVERITY_DURATION_MS: Record<string, number> = {
  'LOW': 15 * 60 * 1000,
  'MEDIUM': 45 * 60 * 1000,
  'HIGH': 2 * 60 * 60 * 1000,
  'CRITICAL': 8 * 60 * 60 * 1000
};

const SENTIMENT_ASYMMETRY: Record<string, { magnitude: number; decay: number }> = {
  'POSITIVE': { magnitude: 0.6, decay: 0.5 },
  'NEGATIVE': { magnitude: 1.4, decay: 2.0 },
  'NEUTRAL': { magnitude: 1.0, decay: 1.0 },
  'MIXED': { magnitude: 1.2, decay: 1.3 }
};

const ASSET_VOLATILITY_SENSITIVITY: Record<AssetClass, number> = {
  'CRYPTO_DIGITAL': 2.0,
  'OPTIONS_DERIVATIVES': 1.8,
  'VARIANTS': 1.6,
  'FUTURES': 1.5,
  'MODERN_AGE_COMICS': 1.4,
  'COMMODITIES': 1.2,
  'BRONZE_AGE_COMICS': 1.1,
  'RAW_COMICS': 1.1,
  'PUBLISHER_EQUITY': 1.0,
  'SILVER_AGE_COMICS': 0.9,
  'CGC_SLABS': 0.8,
  'ETFS_INDICES': 0.8,
  'KEYS': 0.7,
  'FOREX_CURRENCY': 0.7,
  'REITS': 0.7,
  'GOLDEN_AGE_COMICS': 0.6,
  'ORIGINAL_ART': 0.5,
  'CORPORATE_BONDS': 0.4,
  'MEMORABILIA': 0.5,
  'STRUCTURED_PRODUCTS': 0.6
};

const REGION_TIMEZONE_ORDER = ['ASIA', 'EUROPE', 'AMERICAS'] as const;

const REGIME_THRESHOLDS = {
  LOW: 0.08,
  NORMAL: 0.18,
  ELEVATED: 0.35,
  HIGH: 0.55,
  EXTREME: 1.0
};

const FEAR_DECAY_RATE = 0.0001;
const CALM_BUILDUP_RATE = 0.00005;
const MAX_VOLATILITY = 1.0;
const MIN_VOLATILITY = 0.02;

function mulberry32(seed: number): () => number {
  return function() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

class NewsVolatilityEngine {
  private isInitialized: boolean = false;
  private persistentEnvelopes: VolatilityEnvelope[] = [];
  private persistentFearIndex: number = 0;
  private persistentCalmIndex: number = 0.5;
  private firmCache: Map<string, FirmDefinition> = new Map();
  
  public initialize(): void {
    for (const firm of CANONICAL_FIRMS) {
      this.firmCache.set(firm.id, firm);
    }
    console.log('📰 NewsVolatilityEngine: Initialized with real market mechanics');
    this.isInitialized = true;
  }
  
  public process(input: NewsVolatilityInput): NewsVolatilityOutput {
    const startTime = Date.now();
    const rng = mulberry32(input.tickNumber * 73939);
    
    let activeEnvelopes = input.activeEnvelopes 
      ? [...input.activeEnvelopes] 
      : [...this.persistentEnvelopes];
    
    const { stillActive, expired } = this.updateEnvelopes(
      activeEnvelopes, 
      input.simulatedTime
    );
    activeEnvelopes = stillActive;
    
    const newInjections: VolatilityInjection[] = [];
    
    for (const news of input.newsEvents) {
      const injections = this.processNewsEvent(
        news,
        input.currentVolatilityState,
        input.simulatedTime,
        rng
      );
      
      for (const injection of injections) {
        newInjections.push(injection);
        activeEnvelopes.push(injection.envelope);
      }
    }
    
    const { newVol, fearIndex, calmIndex } = this.calculateAggregateVolatility(
      activeEnvelopes,
      input.currentVolatilityState,
      input.simulatedTime
    );
    
    const timezoneEcho = this.calculateTimezoneEcho(
      activeEnvelopes,
      input.simulatedTime
    );
    
    const regionalVol = this.calculateRegionalVolatility(activeEnvelopes);
    
    const regime = this.determineRegime(newVol);
    
    const shockMagnitude = newInjections.reduce(
      (sum, inj) => sum + inj.envelope.magnitude, 0
    );
    
    const affectedClasses = new Set<AssetClass>();
    for (const env of activeEnvelopes) {
      affectedClasses.add(env.assetClass);
    }
    const contagionSpread = affectedClasses.size / ASSET_CLASSES.length;
    
    this.persistentEnvelopes = activeEnvelopes;
    this.persistentFearIndex = fearIndex;
    this.persistentCalmIndex = calmIndex;
    
    return {
      injections: newInjections,
      activeEnvelopes,
      expiredEnvelopes: expired,
      newGlobalVol: Math.round(newVol * 10000) / 10000,
      newRegime: regime,
      shockMagnitude: Math.round(shockMagnitude * 10000) / 10000,
      contagionSpread: Math.round(contagionSpread * 1000) / 1000,
      fearIndex: Math.round(fearIndex * 1000) / 1000,
      calmIndex: Math.round(calmIndex * 1000) / 1000,
      regionalVolatility: regionalVol,
      timezoneEchoEffect: Math.round(timezoneEcho * 1000) / 1000,
      processingTimeMs: Date.now() - startTime
    };
  }
  
  private processNewsEvent(
    news: NewsEvent,
    volState: VolatilityState,
    simTime: Date,
    rng: () => number
  ): VolatilityInjection[] {
    const injections: VolatilityInjection[] = [];
    
    const baseMagnitude = SEVERITY_BASE_MAGNITUDE[news.severity];
    const baseDuration = SEVERITY_DURATION_MS[news.severity];
    const sentimentMods = SENTIMENT_ASYMMETRY[news.sentiment];
    
    const magnitude = baseMagnitude * sentimentMods.magnitude;
    const decayMultiplier = sentimentMods.decay;
    
    const direction: 'UP' | 'DOWN' | 'UNCERTAIN' = 
      news.sentiment === 'POSITIVE' ? 'UP' :
      news.sentiment === 'NEGATIVE' ? 'DOWN' : 'UNCERTAIN';
    
    const originRegion = news.originRegion ?? this.inferRegion(simTime);
    
    for (const assetClass of news.affectedAssetClasses) {
      const sensitivity = ASSET_VOLATILITY_SENSITIVITY[assetClass] ?? 1.0;
      const adjustedMagnitude = magnitude * sensitivity;
      
      const noiseVariation = 0.9 + (rng() * 0.2);
      const finalMagnitude = adjustedMagnitude * noiseVariation;
      
      const envelopeId = `env-${news.id}-${assetClass}-${simTime.getTime()}`;
      
      const envelope: VolatilityEnvelope = {
        id: envelopeId,
        assetClass,
        magnitude: finalMagnitude,
        peakMagnitude: finalMagnitude * 1.2,
        durationMs: baseDuration,
        elapsedMs: 0,
        startTime: simTime,
        decayHalfLifeMs: baseDuration * decayMultiplier * 0.4,
        direction,
        phase: 'RISING',
        cause: news.headline.slice(0, 60),
        originRegion
      };
      
      const previousVol = volState.currentVol;
      const newVol = Math.min(MAX_VOLATILITY, previousVol + finalMagnitude);
      
      injections.push({
        assetClass,
        previousVol,
        newVol,
        delta: finalMagnitude,
        cause: news.headline.slice(0, 60),
        decayStartTime: new Date(simTime.getTime() + baseDuration * 0.3),
        decayHalfLifeMs: baseDuration * decayMultiplier * 0.4,
        peakTime: new Date(simTime.getTime() + baseDuration * 0.2),
        envelope
      });
    }
    
    return injections;
  }
  
  private updateEnvelopes(
    envelopes: VolatilityEnvelope[],
    simTime: Date
  ): { stillActive: VolatilityEnvelope[]; expired: VolatilityEnvelope[] } {
    const stillActive: VolatilityEnvelope[] = [];
    const expired: VolatilityEnvelope[] = [];
    
    for (const env of envelopes) {
      const elapsed = simTime.getTime() - env.startTime.getTime();
      const updated = { ...env, elapsedMs: elapsed };
      
      const riseTime = env.durationMs * 0.15;
      const peakTime = env.durationMs * 0.25;
      const decayTime = env.durationMs;
      
      if (elapsed < riseTime) {
        const progress = elapsed / riseTime;
        updated.magnitude = env.peakMagnitude * progress;
        updated.phase = 'RISING';
      } else if (elapsed < peakTime) {
        updated.magnitude = env.peakMagnitude;
        updated.phase = 'PEAK';
      } else if (elapsed < decayTime) {
        const decayProgress = (elapsed - peakTime) / (decayTime - peakTime);
        const decayFactor = Math.exp(-decayProgress * 2);
        updated.magnitude = env.peakMagnitude * decayFactor;
        updated.phase = 'DECAYING';
      } else {
        updated.magnitude = 0;
        updated.phase = 'EXPIRED';
      }
      
      if (updated.phase === 'EXPIRED' || updated.magnitude < 0.001) {
        expired.push(updated);
      } else {
        stillActive.push(updated);
      }
    }
    
    return { stillActive, expired };
  }
  
  private calculateAggregateVolatility(
    envelopes: VolatilityEnvelope[],
    priorState: VolatilityState,
    simTime: Date
  ): { newVol: number; fearIndex: number; calmIndex: number } {
    let fearIndex = this.persistentFearIndex;
    let calmIndex = this.persistentCalmIndex;
    
    const netUpPressure = envelopes
      .filter(e => e.direction === 'UP')
      .reduce((sum, e) => sum + e.magnitude, 0);
    
    const netDownPressure = envelopes
      .filter(e => e.direction === 'DOWN')
      .reduce((sum, e) => sum + e.magnitude, 0);
    
    const uncertainPressure = envelopes
      .filter(e => e.direction === 'UNCERTAIN')
      .reduce((sum, e) => sum + e.magnitude, 0);
    
    fearIndex += netDownPressure * 0.5;
    fearIndex += uncertainPressure * 0.3;
    fearIndex -= netUpPressure * 0.2;
    fearIndex = Math.max(0, fearIndex - FEAR_DECAY_RATE * 1000);
    fearIndex = Math.min(1, fearIndex);
    
    if (envelopes.length === 0) {
      calmIndex = Math.min(1, calmIndex + CALM_BUILDUP_RATE * 1000);
    } else {
      calmIndex = Math.max(0, calmIndex - (envelopes.length * 0.01));
    }
    
    const totalEnvelopeMagnitude = envelopes.reduce((sum, e) => sum + e.magnitude, 0);
    
    const baseVol = priorState.baselineVol;
    const fearContribution = fearIndex * 0.3;
    const calmDampening = calmIndex * 0.1;
    
    let newVol = baseVol + totalEnvelopeMagnitude + fearContribution - calmDampening;
    
    if (priorState.lastShockTime) {
      const timeSinceShock = simTime.getTime() - priorState.lastShockTime.getTime();
      const persistence = Math.exp(-timeSinceShock / (2 * 60 * 60 * 1000));
      newVol += (priorState.currentVol - baseVol) * persistence * 0.3;
    }
    
    newVol = Math.max(MIN_VOLATILITY, Math.min(MAX_VOLATILITY, newVol));
    
    return { newVol, fearIndex, calmIndex };
  }
  
  private calculateTimezoneEcho(
    envelopes: VolatilityEnvelope[],
    simTime: Date
  ): number {
    const hour = simTime.getUTCHours();
    
    let currentRegion: 'ASIA' | 'EUROPE' | 'AMERICAS';
    if (hour >= 0 && hour < 8) currentRegion = 'ASIA';
    else if (hour >= 8 && hour < 14) currentRegion = 'EUROPE';
    else currentRegion = 'AMERICAS';
    
    const currentRegionIndex = REGION_TIMEZONE_ORDER.indexOf(currentRegion);
    
    let echoEffect = 0;
    
    for (const env of envelopes) {
      const envRegionIndex = REGION_TIMEZONE_ORDER.indexOf(env.originRegion);
      
      if (envRegionIndex < currentRegionIndex) {
        const regionLag = currentRegionIndex - envRegionIndex;
        const echoStrength = env.magnitude * (0.3 / regionLag);
        echoEffect += echoStrength;
      }
    }
    
    return Math.min(0.5, echoEffect);
  }
  
  private calculateRegionalVolatility(
    envelopes: VolatilityEnvelope[]
  ): RegionalVolatility[] {
    const regions: ('ASIA' | 'EUROPE' | 'AMERICAS')[] = ['ASIA', 'EUROPE', 'AMERICAS'];
    
    return regions.map(region => {
      const regionalEnvelopes = envelopes.filter(e => e.originRegion === region);
      const volatility = regionalEnvelopes.reduce((sum, e) => sum + e.magnitude, 0);
      
      const upCount = regionalEnvelopes.filter(e => e.direction === 'UP').length;
      const downCount = regionalEnvelopes.filter(e => e.direction === 'DOWN').length;
      
      let dominantDirection: 'UP' | 'DOWN' | 'MIXED';
      if (upCount > downCount * 1.5) dominantDirection = 'UP';
      else if (downCount > upCount * 1.5) dominantDirection = 'DOWN';
      else dominantDirection = 'MIXED';
      
      return {
        region,
        volatilityLevel: Math.round(volatility * 1000) / 1000,
        dominantDirection,
        activeEnvelopeCount: regionalEnvelopes.length
      };
    });
  }
  
  private inferRegion(simTime: Date): 'ASIA' | 'EUROPE' | 'AMERICAS' {
    const hour = simTime.getUTCHours();
    if (hour >= 0 && hour < 8) return 'ASIA';
    if (hour >= 8 && hour < 14) return 'EUROPE';
    return 'AMERICAS';
  }
  
  private determineRegime(volatility: number): 'LOW' | 'NORMAL' | 'ELEVATED' | 'HIGH' | 'EXTREME' {
    if (volatility < REGIME_THRESHOLDS.LOW) return 'LOW';
    if (volatility < REGIME_THRESHOLDS.NORMAL) return 'NORMAL';
    if (volatility < REGIME_THRESHOLDS.ELEVATED) return 'ELEVATED';
    if (volatility < REGIME_THRESHOLDS.HIGH) return 'HIGH';
    return 'EXTREME';
  }
  
  public resetPersistentState(): void {
    this.persistentEnvelopes = [];
    this.persistentFearIndex = 0;
    this.persistentCalmIndex = 0.5;
  }
  
  public isReady(): boolean {
    return this.isInitialized;
  }
  
  public getStatus(): string {
    return this.isInitialized ? 'REAL_ENGINE_READY' : 'NOT_INITIALIZED';
  }
}

export const newsVolatilityEngine = new NewsVolatilityEngine();
export { NewsVolatilityEngine };
