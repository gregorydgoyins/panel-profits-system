/**
 * DETERMINISTIC STRESS SCENARIO FRAMEWORK
 * 
 * INVARIANT: Same seed + Same ticks = Same outcome.
 * 
 * This framework provides:
 * - Tick-controlled scenario execution
 * - Seeded randomness for reproducibility
 * - Price snapshot capture for invariant assertions
 * - Regime transition control
 * 
 * RULES:
 * 1. All scenarios use setTickForTest() — never real time
 * 2. All randomness uses SeededRng — never Math.random()
 * 3. Prices are captured BEFORE and AFTER enforcement — to prove no mutation
 * 4. Regime transitions are explicit — to prove they change WHEN, not WHAT
 */

import { resetTicksForTest, setTickForTest, getCurrentTick, advanceTick } from '../../simulation/tickAuthority';
import { createSeededRng, SeededRng } from './deterministicRng';
import type { RegimeState } from '../../../shared/types/exposure';

export interface PriceSnapshot {
  exposureId: string;
  canonicalPrice: number;
  tradingPrice: number;
  capturedAtTick: number;
}

export interface PortfolioSnapshot {
  playerId: string;
  totalValue: number;
  positionPrices: Map<string, PriceSnapshot>;
  capturedAtTick: number;
}

export interface ScenarioState {
  tick: number;
  regime: RegimeState;
  portfolioSnapshots: Map<string, PortfolioSnapshot>;
  marginCalls: MarginCallRecord[];
  liquidations: LiquidationRecord[];
  stressTriggers: StressTriggerRecord[];
}

export interface MarginCallRecord {
  tick: number;
  playerId: string;
  exposureId: string;
  marginRequired: number;
  marginAvailable: number;
  severity: 'WARNING' | 'CALL' | 'LIQUIDATION';
}

export interface LiquidationRecord {
  tick: number;
  playerId: string;
  exposureId: string;
  priorityScore: number;
  severityIncrease: number;
  reason: string[];
}

export interface StressTriggerRecord {
  tick: number;
  exposureId: string;
  severity: 'NONE' | 'WATCH' | 'WARNING' | 'CRITICAL';
  reason: string[];
}

export interface ScenarioConfig {
  seed: number;
  startTick: number;
  maxTicks: number;
  initialRegime: RegimeState;
}

export class DeterministicScenario {
  private rng: SeededRng;
  private state: ScenarioState;
  private config: ScenarioConfig;
  private priceTraces: Map<string, number[]> = new Map();
  
  constructor(config: ScenarioConfig) {
    this.config = config;
    this.rng = createSeededRng(config.seed);
    
    resetTicksForTest();
    setTickForTest(config.startTick);
    
    this.state = {
      tick: config.startTick,
      regime: config.initialRegime,
      portfolioSnapshots: new Map(),
      marginCalls: [],
      liquidations: [],
      stressTriggers: []
    };
  }
  
  getRng(): SeededRng {
    return this.rng;
  }
  
  getCurrentState(): Readonly<ScenarioState> {
    return this.state;
  }
  
  getConfig(): Readonly<ScenarioConfig> {
    return this.config;
  }
  
  advanceTick(): number {
    if (this.state.tick >= this.config.maxTicks) {
      throw new Error(`Scenario exceeded maxTicks (${this.config.maxTicks})`);
    }
    this.state.tick = advanceTick();
    return this.state.tick;
  }
  
  setRegime(regime: RegimeState): void {
    this.state.regime = regime;
  }
  
  capturePriceSnapshot(exposureId: string, canonicalPrice: number, tradingPrice: number): PriceSnapshot {
    const snapshot: PriceSnapshot = {
      exposureId,
      canonicalPrice,
      tradingPrice,
      capturedAtTick: getCurrentTick()
    };
    
    let traces = this.priceTraces.get(exposureId);
    if (!traces) {
      traces = [];
      this.priceTraces.set(exposureId, traces);
    }
    traces.push(canonicalPrice);
    
    return snapshot;
  }
  
  capturePortfolioSnapshot(
    playerId: string, 
    totalValue: number, 
    positions: Array<{ exposureId: string; canonicalPrice: number; tradingPrice: number }>
  ): PortfolioSnapshot {
    const positionPrices = new Map<string, PriceSnapshot>();
    
    for (const pos of positions) {
      positionPrices.set(pos.exposureId, {
        exposureId: pos.exposureId,
        canonicalPrice: pos.canonicalPrice,
        tradingPrice: pos.tradingPrice,
        capturedAtTick: getCurrentTick()
      });
    }
    
    const snapshot: PortfolioSnapshot = {
      playerId,
      totalValue,
      positionPrices,
      capturedAtTick: getCurrentTick()
    };
    
    this.state.portfolioSnapshots.set(playerId, snapshot);
    return snapshot;
  }
  
  recordMarginCall(record: Omit<MarginCallRecord, 'tick'>): void {
    this.state.marginCalls.push({
      ...record,
      tick: getCurrentTick()
    });
  }
  
  recordLiquidation(record: Omit<LiquidationRecord, 'tick'>): void {
    this.state.liquidations.push({
      ...record,
      tick: getCurrentTick()
    });
  }
  
  recordStressTrigger(record: Omit<StressTriggerRecord, 'tick'>): void {
    this.state.stressTriggers.push({
      ...record,
      tick: getCurrentTick()
    });
  }
  
  getPriceTraces(): Map<string, number[]> {
    return new Map(this.priceTraces);
  }
  
  assertNoPriceChange(exposureId: string): void {
    const traces = this.priceTraces.get(exposureId);
    if (!traces || traces.length < 2) return;
    
    const first = traces[0];
    for (let i = 1; i < traces.length; i++) {
      if (traces[i] !== first) {
        throw new Error(
          `INVARIANT VIOLATION: Price changed for ${exposureId}. ` +
          `Was ${first}, became ${traces[i]} at trace index ${i}. ` +
          `Enforcement systems must never modify prices.`
        );
      }
    }
  }
  
  assertAllPricesUnchanged(): void {
    for (const exposureId of this.priceTraces.keys()) {
      this.assertNoPriceChange(exposureId);
    }
  }
}

export function createScenario(config: Partial<ScenarioConfig> & { seed: number }): DeterministicScenario {
  const fullConfig: ScenarioConfig = {
    seed: config.seed,
    startTick: config.startTick ?? 0,
    maxTicks: config.maxTicks ?? 1000,
    initialRegime: config.initialRegime ?? 'NORMAL'
  };
  
  return new DeterministicScenario(fullConfig);
}
