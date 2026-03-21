/**
 * SIMULATION ORCHESTRATOR SERVICE
 * 
 * The heartbeat of the Panel Profits market simulation.
 * Coordinates all engines per tick, manages global market state,
 * and routes events across the system.
 * 
 * SOLE AUTHORITY: The orchestrator owns time and event emission.
 * No engine may advance time or emit events directly.
 * 
 * TONAL COVENANT COMPLIANCE:
 * - All outputs respect visibility filtering
 * - Events are revealed, not denied
 * - The market is bigger than any single participant
 * 
 * ═══════════════════════════════════════════════════════════════════
 * STRICT ENGINE CALL ORDER (per tick - NEVER REORDER):
 * ═══════════════════════════════════════════════════════════════════
 * 
 * PHASE 1: TIME & STATE
 *   1.1 Advance global clock (orchestrator owns time)
 *   1.2 Update firm market hours status
 * 
 * PHASE 2: NEWS → VOLATILITY (first engine)
 *   2.1 Collect pending news events from queue
 *   2.2 Call NewsVolatilityEngine.process()
 *   2.3 Apply volatility injections to global state
 * 
 * PHASE 3: LIQUIDITY DECAY (second engine)
 *   3.1 Build firm liquidity states (open/closed, time since close)
 *   3.2 Call LiquidityDecayEngine.process()
 *   3.3 Update global liquidity score from decay factors
 * 
 * PHASE 4: ORDER BOOK (third engine)
 *   4.1 Prepare order book input (active firms, stress, time)
 *   4.2 Call OrderBookEngine.process()
 *   4.3 Record spreads and depths for arbitrage detection
 * 
 * PHASE 5: ARBITRAGE GRAPH (fourth engine)
 *   5.1 Feed spreads + liquidity factors to graph
 *   5.2 Call ArbitrageGraphEngine.process()
 *   5.3 Log opportunities (no agent behavior yet)
 * 
 * PHASE 6: STRESS & FAILURES
 *   6.1 Update desk/firm stress levels
 *   6.2 Check failure thresholds
 *   6.3 Queue failure events if triggered
 * 
 * PHASE 7: EVENT EMISSION
 *   7.1 Emit all pending events to handlers
 *   7.2 Notify tick handlers of completion
 * 
 * ═══════════════════════════════════════════════════════════════════
 */

import { CANONICAL_FIRMS, getFirmById, FirmDefinition, ASSET_CLASSES, AssetClass } from '../../data/canonicalFirms.js';
import { 
  getFirmMarketHours, 
  getGlobalMarketWindow,
  FirmMarketHours 
} from '../pricing/firmMarketHoursService.js';

import {
  newsVolatilityEngine,
  type NewsVolatilityInput,
  type NewsVolatilityOutput,
  type NewsEvent,
  type VolatilityState
} from '../engines/newsVolatilityEngine.js';

import {
  liquidityDecayEngine,
  type LiquidityDecayInput,
  type LiquidityDecayOutput,
  type FirmLiquidityState
} from '../engines/liquidityDecayEngine.js';

import {
  orderBookEngine,
  type OrderBookInput,
  type OrderBookOutput,
  type SpreadSnapshot
} from '../engines/orderBookEngine.js';

import {
  arbitrageGraphEngine,
  type ArbitrageGraphInput,
  type ArbitrageGraphOutput,
  type SpreadData,
  type FirmLiquidityFactor
} from '../engines/arbitrageGraphEngine.js';

import {
  initializeB2,
  deskRegistry,
  deskStressEngine,
  flowRoutingEngine,
  firmContagionEngine,
  b2FeatureFlags,
  b2EventEmitter,
  type DeskStressInput,
  type FlowRoutingInput,
  type FirmContagionInput
} from '../b2/index.js';

export type MarketStressLevel = 'NORMAL' | 'STRESS' | 'CRISIS' | 'TITAN_EPOCH';

export type OrchestratorState = 'STOPPED' | 'RUNNING' | 'PAUSED' | 'ERROR';

export interface GlobalMarketState {
  simulatedTime: Date;
  nyTime: Date;
  stressLevel: MarketStressLevel;
  activeFirmIds: string[];
  totalActiveFirms: number;
  globalLiquidityScore: number;
  pendingEvents: OrchestratorEvent[];
  tickCount: number;
  epochNumber: number;
  lastEpochScar: string | null;
}

export interface OrchestratorEvent {
  id: string;
  type: 'NEWS_INJECTION' | 'DESK_STRESS' | 'DESK_FAILURE' | 'HOUSE_FAILURE' | 
        'REGULATORY_INTERVENTION' | 'TITAN_INVOCATION' | 'EPOCH_START' | 'EPOCH_END' |
        'MARKET_OPEN' | 'MARKET_CLOSE' | 'LIQUIDITY_SHIFT';
  firmId?: string;
  deskId?: string;
  assetClass?: AssetClass;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  timestamp: Date;
  data: Record<string, any>;
  propagatedTo: string[];
  visibilityMinTier: number;
}

export interface TickResult {
  tickNumber: number;
  simulatedTime: Date;
  duration: number;
  eventsGenerated: number;
  firmsProcessed: number;
  stressLevel: MarketStressLevel;
  errors: string[];
}

export interface OrchestratorConfig {
  tickIntervalMs: number;
  simulatedMinutesPerTick: number;
  enableAutoTick: boolean;
  maxEventsPerTick: number;
  stressEscalationThreshold: number;
  crisisEscalationThreshold: number;
  titanInvocationThreshold: number;
}

const DEFAULT_CONFIG: OrchestratorConfig = {
  tickIntervalMs: 1000,
  simulatedMinutesPerTick: 1,
  enableAutoTick: false,
  maxEventsPerTick: 100,
  stressEscalationThreshold: 0.4,
  crisisEscalationThreshold: 0.7,
  titanInvocationThreshold: 0.9
};

type TickHandler = (result: TickResult) => void;
type EventHandler = (event: OrchestratorEvent) => void;

class SimulationOrchestratorService {
  private config: OrchestratorConfig;
  private state: OrchestratorState = 'STOPPED';
  private globalState: GlobalMarketState;
  private tickInterval: NodeJS.Timeout | null = null;
  private tickHandlers: TickHandler[] = [];
  private eventHandlers: EventHandler[] = [];
  private eventQueue: OrchestratorEvent[] = [];
  private firmStressLevels: Map<string, number> = new Map();
  private deskStressLevels: Map<string, number> = new Map();
  private globalStressAccumulator: number = 0;
  
  private volatilityState: VolatilityState = {
    baselineVol: 0.15,
    currentVol: 0.15,
    regime: 'NORMAL',
    lastShockTime: null,
    persistenceFactor: 0.95,
    fearIndex: 0,
    calmIndex: 0.5
  };
  
  private firmMarketCloseTime: Map<string, Date> = new Map();
  private firmMarketOpenTime: Map<string, Date> = new Map();
  private lastSpreads: SpreadSnapshot[] = [];
  private lastLiquidityFactors: FirmLiquidityFactor[] = [];
  private lastArbitrageOutput: ArbitrageGraphOutput | null = null;
  private enginesInitialized: boolean = false;
  
  constructor(config: Partial<OrchestratorConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.globalState = this.createInitialState();
    this.initializeFirmStress();
    this.initializeEngines();
  }
  
  private initializeEngines(): void {
    if (this.enginesInitialized) return;
    
    console.log('🔧 Orchestrator: Initializing engines...');
    newsVolatilityEngine.initialize();
    liquidityDecayEngine.initialize();
    orderBookEngine.initialize();
    arbitrageGraphEngine.initialize();
    
    initializeB2();
    
    this.enginesInitialized = true;
    console.log('✅ Orchestrator: All engines initialized (including B2)');
  }
  
  private createInitialState(): GlobalMarketState {
    const now = new Date();
    return {
      simulatedTime: now,
      nyTime: this.toNYTime(now),
      stressLevel: 'NORMAL',
      activeFirmIds: [],
      totalActiveFirms: 0,
      globalLiquidityScore: 1.0,
      pendingEvents: [],
      tickCount: 0,
      epochNumber: 0,
      lastEpochScar: null
    };
  }
  
  private toNYTime(date: Date): Date {
    const nyOffset = this.isDST(date) ? -4 : -5;
    const utc = date.getTime() + (date.getTimezoneOffset() * 60000);
    return new Date(utc + (nyOffset * 3600000));
  }
  
  private isDST(date: Date): boolean {
    const jan = new Date(date.getFullYear(), 0, 1);
    const jul = new Date(date.getFullYear(), 6, 1);
    const stdOffset = Math.max(jan.getTimezoneOffset(), jul.getTimezoneOffset());
    return date.getTimezoneOffset() < stdOffset;
  }
  
  private initializeFirmStress(): void {
    for (const firm of CANONICAL_FIRMS) {
      this.firmStressLevels.set(firm.id, 0);
      for (let deskNum = 1; deskNum <= 3; deskNum++) {
        const deskId = `${firm.id}-DESK-${deskNum}`;
        this.deskStressLevels.set(deskId, 0);
      }
    }
  }
  
  public getState(): OrchestratorState {
    return this.state;
  }
  
  public getGlobalState(): GlobalMarketState {
    return { ...this.globalState };
  }
  
  public getConfig(): OrchestratorConfig {
    return { ...this.config };
  }
  
  public getLastArbitrageOutput(): ArbitrageGraphOutput | null {
    return this.lastArbitrageOutput;
  }
  
  public getVolatilityState(): VolatilityState {
    return { ...this.volatilityState };
  }
  
  public getLastSpreads(): SpreadSnapshot[] {
    return [...this.lastSpreads];
  }
  
  public getLastLiquidityFactors(): FirmLiquidityFactor[] {
    return [...this.lastLiquidityFactors];
  }
  
  public updateConfig(updates: Partial<OrchestratorConfig>): void {
    this.config = { ...this.config, ...updates };
    if (this.state === 'RUNNING' && this.tickInterval) {
      this.stop();
      this.start();
    }
  }
  
  public onTick(handler: TickHandler): () => void {
    this.tickHandlers.push(handler);
    return () => {
      this.tickHandlers = this.tickHandlers.filter(h => h !== handler);
    };
  }
  
  public onEvent(handler: EventHandler): () => void {
    this.eventHandlers.push(handler);
    return () => {
      this.eventHandlers = this.eventHandlers.filter(h => h !== handler);
    };
  }
  
  public start(): void {
    if (this.state === 'RUNNING') return;
    
    console.log('🎯 Simulation Orchestrator: Starting heartbeat...');
    this.state = 'RUNNING';
    
    if (this.config.enableAutoTick) {
      this.tickInterval = setInterval(() => {
        this.tick().catch(err => {
          console.error('🔥 Orchestrator tick error:', err);
          this.state = 'ERROR';
        });
      }, this.config.tickIntervalMs);
    }
  }
  
  public stop(): void {
    if (this.state === 'STOPPED') return;
    
    console.log('🛑 Simulation Orchestrator: Stopping heartbeat...');
    this.state = 'STOPPED';
    
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
  }
  
  public pause(): void {
    if (this.state !== 'RUNNING') return;
    
    console.log('⏸️ Simulation Orchestrator: Paused');
    this.state = 'PAUSED';
    
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
  }
  
  public resume(): void {
    if (this.state !== 'PAUSED') return;
    this.start();
  }
  
  public async tick(): Promise<TickResult> {
    const startTime = Date.now();
    const errors: string[] = [];
    let eventsGenerated = 0;
    
    try {
      this.globalState.tickCount++;
      
      // ═══════════════════════════════════════════════════════════════
      // PHASE 1: TIME & STATE (orchestrator owns time)
      // ═══════════════════════════════════════════════════════════════
      this.advanceSimulatedTime();
      const activeFirms = this.updateActiveFirms();
      this.globalState.activeFirmIds = activeFirms.map(f => f.id);
      this.globalState.totalActiveFirms = activeFirms.length;
      
      // ═══════════════════════════════════════════════════════════════
      // PHASE 2: NEWS → VOLATILITY (first engine)
      // ═══════════════════════════════════════════════════════════════
      const newsOutput = this.runNewsVolatilityEngine();
      if (newsOutput.injections.length > 0) {
        this.volatilityState.currentVol = newsOutput.newGlobalVol;
        this.volatilityState.regime = newsOutput.newRegime;
        this.volatilityState.lastShockTime = this.globalState.simulatedTime;
      }
      
      // ═══════════════════════════════════════════════════════════════
      // PHASE 3: LIQUIDITY DECAY (second engine)
      // ═══════════════════════════════════════════════════════════════
      const liquidityOutput = this.runLiquidityDecayEngine(activeFirms);
      this.globalState.globalLiquidityScore = liquidityOutput.globalDecayFactor;
      this.lastLiquidityFactors = liquidityOutput.firmDecayFactors.map(f => ({
        firmId: f.firmId,
        liquidity: f.adjustedLiquidity,
        executionRisk: 1 - f.adjustedLiquidity
      }));
      
      // ═══════════════════════════════════════════════════════════════
      // PHASE 4: ORDER BOOK (third engine)
      // ═══════════════════════════════════════════════════════════════
      const orderBookOutput = this.runOrderBookEngine(activeFirms);
      this.lastSpreads = orderBookOutput.spreads;
      
      // ═══════════════════════════════════════════════════════════════
      // PHASE 5: ARBITRAGE GRAPH (fourth engine)
      // ═══════════════════════════════════════════════════════════════
      const arbitrageOutput = this.runArbitrageGraphEngine();
      this.lastArbitrageOutput = arbitrageOutput;
      
      // ═══════════════════════════════════════════════════════════════
      // PHASE 6: STRESS & FAILURES (B2 INTEGRATION)
      // ═══════════════════════════════════════════════════════════════
      eventsGenerated = await this.processEventQueue();
      this.updateStressLevels();
      
      // 6.1: Compute Desk Stress
      const deskStressOutput = this.runDeskStressEngine(liquidityOutput);
      
      // 6.2: Update Desk States (handled internally by deskStressEngine)
      
      // 6.3: Reroute Flow
      const flowRoutingOutput = this.runFlowRoutingEngine();
      
      // 6.4: Compute Firm HSI
      const firmContagionOutput = this.runFirmContagionEngine(
        deskStressOutput.snapshots, 
        liquidityOutput.globalDecayFactor
      );
      
      // 6.5: Emit B2 events
      this.emitB2Events(deskStressOutput, flowRoutingOutput, firmContagionOutput);
      
      // Legacy desk failure check (will be replaced by B2 when enabled)
      if (!b2FeatureFlags.isLive()) {
        this.checkDeskFailures();
      }
      
      // ═══════════════════════════════════════════════════════════════
      // PHASE 7: EVENT EMISSION
      // ═══════════════════════════════════════════════════════════════
      this.emitPendingEvents();
      
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      errors.push(errMsg);
      console.error('🔥 Tick processing error:', errMsg);
    }
    
    const result: TickResult = {
      tickNumber: this.globalState.tickCount,
      simulatedTime: this.globalState.simulatedTime,
      duration: Date.now() - startTime,
      eventsGenerated,
      firmsProcessed: this.globalState.totalActiveFirms,
      stressLevel: this.globalState.stressLevel,
      errors
    };
    
    for (const handler of this.tickHandlers) {
      try {
        handler(result);
      } catch (err) {
        console.error('🔥 Tick handler error:', err);
      }
    }
    
    return result;
  }
  
  // ═══════════════════════════════════════════════════════════════════
  // ENGINE INTERFACE METHODS (strict order enforcement)
  // ═══════════════════════════════════════════════════════════════════
  
  private runNewsVolatilityEngine(): NewsVolatilityOutput {
    const newsEvents: NewsEvent[] = this.eventQueue
      .filter(e => e.type === 'NEWS_INJECTION')
      .map(e => ({
        id: e.id,
        headline: e.data?.headline || 'Market news',
        severity: e.severity,
        affectedAssetClasses: e.assetClass ? [e.assetClass] : [...ASSET_CLASSES],
        sentiment: this.inferSentiment(e.severity),
        originFirmId: e.firmId,
        timestamp: e.timestamp
      }));
    
    const input: NewsVolatilityInput = {
      newsEvents,
      currentVolatilityState: this.volatilityState,
      simulatedTime: this.globalState.simulatedTime,
      tickNumber: this.globalState.tickCount
    };
    
    return newsVolatilityEngine.process(input);
  }
  
  private inferSentiment(severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'): 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL' | 'MIXED' {
    switch (severity) {
      case 'LOW': return 'NEUTRAL';
      case 'MEDIUM': return 'MIXED';
      case 'HIGH': return 'NEGATIVE';
      case 'CRITICAL': return 'NEGATIVE';
    }
  }
  
  private runLiquidityDecayEngine(activeFirms: FirmDefinition[]): LiquidityDecayOutput {
    const firmStates: FirmLiquidityState[] = CANONICAL_FIRMS.map(firm => {
      const isOpen = activeFirms.some(f => f.id === firm.id);
      const closeTime = this.firmMarketCloseTime.get(firm.id);
      const openTime = this.firmMarketOpenTime.get(firm.id);
      
      return {
        firmId: firm.id,
        isOpen,
        timeSinceCloseMs: closeTime 
          ? this.globalState.simulatedTime.getTime() - closeTime.getTime() 
          : null,
        timeSinceOpenMs: openTime 
          ? this.globalState.simulatedTime.getTime() - openTime.getTime() 
          : null,
        localStressLevel: this.firmStressLevels.get(firm.id) || 0
      };
    });
    
    const input: LiquidityDecayInput = {
      firmStates,
      simulatedTime: this.globalState.simulatedTime,
      globalStressLevel: this.globalStressAccumulator,
      tickNumber: this.globalState.tickCount
    };
    
    return liquidityDecayEngine.process(input);
  }
  
  private runOrderBookEngine(activeFirms: FirmDefinition[]): OrderBookOutput {
    const input: OrderBookInput = {
      activeFirmIds: activeFirms.map(f => f.id),
      simulatedTime: this.globalState.simulatedTime,
      globalStressLevel: this.globalStressAccumulator,
      tickNumber: this.globalState.tickCount
    };
    
    return orderBookEngine.process(input);
  }
  
  private runArbitrageGraphEngine(): ArbitrageGraphOutput {
    const spreadData: SpreadData[] = this.lastSpreads.map(s => ({
      assetId: s.assetId,
      assetClass: s.assetClass,
      firmId: s.firmId,
      bid: s.bid,
      ask: s.ask,
      midpoint: (s.bid + s.ask) / 2,
      spreadBps: s.spreadBps,
      timestamp: s.timestamp
    }));
    
    const input: ArbitrageGraphInput = {
      spreads: spreadData,
      firmLiquidityFactors: this.lastLiquidityFactors,
      volatilityState: this.volatilityState.currentVol,
      simulatedTime: this.globalState.simulatedTime,
      tickNumber: this.globalState.tickCount
    };
    
    return arbitrageGraphEngine.process(input);
  }
  
  // ═══════════════════════════════════════════════════════════════════
  // B2 ENGINE INTERFACE METHODS (Phase B2: Desk & Firm Failure)
  // ═══════════════════════════════════════════════════════════════════
  
  private runDeskStressEngine(liquidityOutput: LiquidityDecayOutput): ReturnType<typeof deskStressEngine.process> {
    if (!b2FeatureFlags.isDeskStressEnabled()) {
      return {
        snapshots: [],
        stateTransitions: [],
        averageStress: 0,
        maxStress: 0,
        desksInCritical: 0,
        processingTimeMs: 0
      };
    }
    
    const firmLiquidityFactors = new Map<string, number>();
    for (const factor of liquidityOutput.firmDecayFactors) {
      firmLiquidityFactors.set(factor.firmId, factor.adjustedLiquidity);
    }
    
    const spreadsById = new Map<string, number>();
    const slippageById = new Map<string, number>();
    for (const spread of this.lastSpreads) {
      spreadsById.set(spread.firmId, spread.spreadBps);
      slippageById.set(spread.firmId, 0.01 + (1 - liquidityOutput.globalDecayFactor) * 0.02);
    }
    
    const input: DeskStressInput = {
      tick: this.globalState.tickCount,
      firmLiquidityFactors,
      spreadsById,
      slippageById,
      volatilityLevel: this.volatilityState.currentVol,
      arbitrageEdgeDensity: this.lastArbitrageOutput?.graphDensity || 0,
      globalStress: this.globalStressAccumulator
    };
    
    return deskStressEngine.process(input);
  }
  
  private runFlowRoutingEngine(): ReturnType<typeof flowRoutingEngine.process> {
    if (!b2FeatureFlags.isFlowReroutingEnabled()) {
      return {
        displacementLogs: [],
        totalDisplacedVolume: 0,
        totalReroutedVolume: 0,
        failedToRoute: 0,
        receivingDesks: [],
        processingTimeMs: 0
      };
    }
    
    const input: FlowRoutingInput = {
      tick: this.globalState.tickCount,
      displacedFlow: new Map(),
      firmAffinities: new Map()
    };
    
    return flowRoutingEngine.process(input);
  }
  
  private runFirmContagionEngine(
    deskSnapshots: ReturnType<typeof deskStressEngine.process>['snapshots'],
    globalLiquidity: number
  ): ReturnType<typeof firmContagionEngine.process> {
    if (!b2FeatureFlags.isFirmContagionEnabled()) {
      return {
        firmResults: [],
        stateTransitions: [],
        averageHSI: 0,
        maxHSI: 0,
        firmsInCritical: 0,
        housesDown: 0,
        processingTimeMs: 0
      };
    }
    
    const input: FirmContagionInput = {
      tick: this.globalState.tickCount,
      deskStressSnapshots: deskSnapshots,
      globalLiquidity,
      globalStress: this.globalStressAccumulator
    };
    
    return firmContagionEngine.process(input);
  }
  
  private emitB2Events(
    deskStressOutput: ReturnType<typeof deskStressEngine.process>,
    flowRoutingOutput: ReturnType<typeof flowRoutingEngine.process>,
    firmContagionOutput: ReturnType<typeof firmContagionEngine.process>
  ): void {
    if (!b2FeatureFlags.isEventEmissionEnabled()) return;
    
    for (const transition of deskStressOutput.stateTransitions) {
      const desk = deskRegistry.getDesk(transition.deskId);
      if (desk) {
        b2EventEmitter.emitDeskStateChange(
          transition.deskId,
          desk.firmId,
          transition.fromState as any,
          transition.toState as any,
          this.globalState.tickCount,
          transition.stressScore
        );
      }
    }
    
    for (const log of flowRoutingOutput.displacementLogs) {
      b2EventEmitter.emitFlowRerouted(log);
    }
    
    for (const transition of firmContagionOutput.stateTransitions) {
      b2EventEmitter.emitFirmStateChange(
        transition.firmId,
        transition.fromState,
        transition.toState,
        this.globalState.tickCount,
        transition.hsi
      );
    }
  }
  
  private advanceSimulatedTime(): void {
    const advance = this.config.simulatedMinutesPerTick * 60 * 1000;
    this.globalState.simulatedTime = new Date(this.globalState.simulatedTime.getTime() + advance);
    this.globalState.nyTime = this.toNYTime(this.globalState.simulatedTime);
  }
  
  private updateActiveFirms(): FirmDefinition[] {
    const activeFirms: FirmDefinition[] = [];
    
    for (const firm of CANONICAL_FIRMS) {
      try {
        const hours = getFirmMarketHours(firm.id);
        if (hours && hours.isOpen) {
          activeFirms.push(firm);
          
          if (!this.wasOpenLastTick(firm.id)) {
            this.firmMarketOpenTime.set(firm.id, this.globalState.simulatedTime);
            this.firmMarketCloseTime.delete(firm.id);
            
            this.emitEvent({
              id: `market-open-${firm.id}-${this.globalState.tickCount}`,
              type: 'MARKET_OPEN',
              firmId: firm.id,
              severity: 'LOW',
              timestamp: this.globalState.simulatedTime,
              data: { 
                firmName: firm.name,
                localTime: hours.localTime,
                session: hours.session
              },
              propagatedTo: [],
              visibilityMinTier: 0
            });
          }
        } else {
          if (this.wasOpenLastTick(firm.id)) {
            this.firmMarketCloseTime.set(firm.id, this.globalState.simulatedTime);
            this.firmMarketOpenTime.delete(firm.id);
            
            this.emitEvent({
              id: `market-close-${firm.id}-${this.globalState.tickCount}`,
              type: 'MARKET_CLOSE',
              firmId: firm.id,
              severity: 'LOW',
              timestamp: this.globalState.simulatedTime,
              data: { 
                firmName: firm.name,
                closedAt: this.globalState.simulatedTime
              },
              propagatedTo: [],
              visibilityMinTier: 0
            });
          }
        }
      } catch (err) {
        console.error(`Error checking firm hours for ${firm.id}:`, err);
      }
    }
    
    return activeFirms;
  }
  
  private wasOpenLastTick(firmId: string): boolean {
    return this.globalState.activeFirmIds.includes(firmId);
  }
  
  private updateGlobalLiquidity(activeFirms: FirmDefinition[]): void {
    if (activeFirms.length === 0) {
      this.globalState.globalLiquidityScore = 0.1;
      return;
    }
    
    const maxPossibleFirms = CANONICAL_FIRMS.length;
    const baseLiquidity = activeFirms.length / maxPossibleFirms;
    
    const stressReduction = this.globalStressAccumulator * 0.3;
    this.globalState.globalLiquidityScore = Math.max(0.1, baseLiquidity - stressReduction);
  }
  
  private async processEventQueue(): Promise<number> {
    const eventsToProcess = this.eventQueue.splice(0, this.config.maxEventsPerTick);
    
    for (const event of eventsToProcess) {
      this.globalState.pendingEvents.push(event);
      
      if (event.type === 'NEWS_INJECTION') {
        await this.processNewsEvent(event);
      } else if (event.type === 'DESK_STRESS') {
        this.processDeskStress(event);
      }
    }
    
    return eventsToProcess.length;
  }
  
  private async processNewsEvent(event: OrchestratorEvent): Promise<void> {
    const affectedFirms = this.determineAffectedFirms(event);
    event.propagatedTo = affectedFirms.map(f => f.id);
    
    for (const firm of affectedFirms) {
      const stressIncrease = this.calculateNewsStressImpact(event, firm);
      const currentStress = this.firmStressLevels.get(firm.id) || 0;
      this.firmStressLevels.set(firm.id, Math.min(1, currentStress + stressIncrease));
    }
  }
  
  private determineAffectedFirms(event: OrchestratorEvent): FirmDefinition[] {
    if (event.firmId) {
      const firm = getFirmById(event.firmId);
      return firm ? [firm] : [];
    }
    
    if (event.data?.scope === 'market') {
      return [...CANONICAL_FIRMS];
    }
    
    if (event.assetClass) {
      return CANONICAL_FIRMS.filter(firm => {
        const competency = firm.competencies?.[event.assetClass!];
        return competency && competency !== 'AVOID';
      });
    }
    
    return [...CANONICAL_FIRMS];
  }
  
  private calculateNewsStressImpact(event: OrchestratorEvent, firm: FirmDefinition): number {
    const baseSeverity = {
      'LOW': 0.02,
      'MEDIUM': 0.05,
      'HIGH': 0.12,
      'CRITICAL': 0.25
    };
    
    let impact = baseSeverity[event.severity] || 0.02;
    
    if (event.assetClass && firm.competencies) {
      const competency = firm.competencies[event.assetClass];
      const competencyMultipliers: Record<string, number> = {
        'ELITE': 0.5,
        'STRONG': 0.7,
        'PASSABLE': 1.0,
        'WEAK': 1.5,
        'AVOID': 2.5
      };
      impact *= competencyMultipliers[competency] || 1.0;
    }
    
    return impact;
  }
  
  private processDeskStress(event: OrchestratorEvent): void {
    if (!event.deskId) return;
    
    const currentStress = this.deskStressLevels.get(event.deskId) || 0;
    const newStress = Math.min(1, currentStress + (event.data?.stressIncrease || 0.1));
    this.deskStressLevels.set(event.deskId, newStress);
  }
  
  private updateStressLevels(): void {
    let totalStress = 0;
    let firmCount = 0;
    
    for (const [firmId, stress] of this.firmStressLevels) {
      if (this.globalState.activeFirmIds.includes(firmId)) {
        totalStress += stress;
        firmCount++;
      }
    }
    
    this.globalStressAccumulator = firmCount > 0 ? totalStress / firmCount : 0;
    
    if (this.globalStressAccumulator >= this.config.titanInvocationThreshold) {
      this.globalState.stressLevel = 'TITAN_EPOCH';
    } else if (this.globalStressAccumulator >= this.config.crisisEscalationThreshold) {
      this.globalState.stressLevel = 'CRISIS';
    } else if (this.globalStressAccumulator >= this.config.stressEscalationThreshold) {
      this.globalState.stressLevel = 'STRESS';
    } else {
      this.globalState.stressLevel = 'NORMAL';
    }
    
    for (const [firmId, stress] of this.firmStressLevels) {
      const decay = this.globalState.stressLevel === 'TITAN_EPOCH' ? 0.001 : 0.005;
      this.firmStressLevels.set(firmId, Math.max(0, stress - decay));
    }
  }
  
  private checkDeskFailures(): void {
    const DESK_FAILURE_THRESHOLD = 0.85;
    
    for (const [deskId, stress] of this.deskStressLevels) {
      if (stress >= DESK_FAILURE_THRESHOLD) {
        const firmId = deskId.split('-DESK-')[0];
        
        this.emitEvent({
          id: `desk-failure-${deskId}-${this.globalState.tickCount}`,
          type: 'DESK_FAILURE',
          firmId,
          deskId,
          severity: 'HIGH',
          timestamp: this.globalState.simulatedTime,
          data: {
            stressLevel: stress,
            message: 'Execution quality degraded'
          },
          propagatedTo: [firmId],
          visibilityMinTier: 5
        });
        
        this.deskStressLevels.set(deskId, 0.5);
      }
    }
  }
  
  private emitEvent(event: OrchestratorEvent): void {
    this.globalState.pendingEvents.push(event);
    
    for (const handler of this.eventHandlers) {
      try {
        handler(event);
      } catch (err) {
        console.error('🔥 Event handler error:', err);
      }
    }
  }
  
  private emitPendingEvents(): void {
    if (this.globalState.pendingEvents.length > 100) {
      this.globalState.pendingEvents = this.globalState.pendingEvents.slice(-100);
    }
  }
  
  public injectNews(newsData: {
    headline: string;
    scope: 'single' | 'basket' | 'market';
    assetClass?: AssetClass;
    severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    source: string;
  }): string {
    const eventId = `news-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    const event: OrchestratorEvent = {
      id: eventId,
      type: 'NEWS_INJECTION',
      assetClass: newsData.assetClass,
      severity: newsData.severity,
      timestamp: this.globalState.simulatedTime,
      data: {
        headline: newsData.headline,
        scope: newsData.scope,
        source: newsData.source
      },
      propagatedTo: [],
      visibilityMinTier: newsData.severity === 'CRITICAL' ? 3 : 0
    };
    
    this.eventQueue.push(event);
    return eventId;
  }
  
  public getFirmStress(firmId: string): number {
    return this.firmStressLevels.get(firmId) || 0;
  }
  
  public getDeskStress(deskId: string): number {
    return this.deskStressLevels.get(deskId) || 0;
  }
  
  public getGlobalStress(): number {
    return this.globalStressAccumulator;
  }
  
  public getRecentEvents(limit: number = 20): OrchestratorEvent[] {
    return this.globalState.pendingEvents.slice(-limit);
  }
}

export const simulationOrchestrator = new SimulationOrchestratorService();

export {
  SimulationOrchestratorService
};
