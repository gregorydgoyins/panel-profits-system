/**
 * REGIME TRANSITION LOGGING — Tick-Based Memory
 * 
 * INVARIANT: All regime durations are measured in TICKS, not milliseconds.
 * Milliseconds are secondary, for UI flavor only.
 * 
 * A tick is the atomic unit of market state progression.
 */

export type RegimeState = 'NORMAL' | 'STRESS' | 'CRISIS' | 'TITAN_EPOCH';

export type TransitionCause = 
  | 'liquidity_decay'
  | 'crowding'
  | 'forced_liquidation'
  | 'time_decay'
  | 'volatility_spike'
  | 'cascade_trigger'
  | 'titan_invocation'
  | 'manual_intervention'
  | 'initialization';

export interface RegimeTransition {
  id: string;
  tick: number;
  timestamp: Date;
  fromState: RegimeState | null;
  toState: RegimeState;
  cause: TransitionCause;
  causeMeta: Record<string, unknown>;
  liquidityScore: number;
  stressAccumulator: number;
  ticksInPreviousState: number | null;
  durationInPreviousMsEstimate: number | null;
}

export interface RegimeSnapshot {
  currentState: RegimeState;
  enteredAtTick: number;
  enteredAtTime: Date;
  cause: TransitionCause;
  ticksInCurrentState: number;
  durationMsEstimate: number;
  transitionCount: number;
  currentTick: number;
}

const MAX_LOG_SIZE = 1000;

let globalTickCounter = 0;

export function setGlobalTick(tick: number): void {
  globalTickCounter = tick;
}

export function advanceGlobalTick(): number {
  globalTickCounter += 1;
  return globalTickCounter;
}

export function getGlobalTick(): number {
  return globalTickCounter;
}

class RegimeTransitionLogger {
  private log: RegimeTransition[] = [];
  private currentState: RegimeState = 'NORMAL';
  private stateEnteredAtTick: number = 0;
  private stateEnteredAtTime: Date = new Date();
  private lastCause: TransitionCause = 'initialization';
  private transitionCounter = 0;

  constructor() {
    this.log.push({
      id: this.generateId(),
      tick: 0,
      timestamp: new Date(),
      fromState: null,
      toState: 'NORMAL',
      cause: 'initialization',
      causeMeta: {},
      liquidityScore: 0.85,
      stressAccumulator: 0,
      ticksInPreviousState: null,
      durationInPreviousMsEstimate: null
    });
    this.transitionCounter = 1;
  }

  private generateId(): string {
    return `RT-${globalTickCounter}-${Math.random().toString(36).substr(2, 6)}`;
  }

  recordTransition(
    toState: RegimeState,
    cause: TransitionCause,
    liquidityScore: number,
    stressAccumulator: number,
    causeMeta: Record<string, unknown> = {}
  ): RegimeTransition | null {
    if (toState === this.currentState) {
      return null;
    }

    const currentTick = globalTickCounter;
    const now = new Date();
    const ticksInPreviousState = currentTick - this.stateEnteredAtTick;
    const durationInPreviousMsEstimate = now.getTime() - this.stateEnteredAtTime.getTime();

    const transition: RegimeTransition = {
      id: this.generateId(),
      tick: currentTick,
      timestamp: now,
      fromState: this.currentState,
      toState,
      cause,
      causeMeta,
      liquidityScore,
      stressAccumulator,
      ticksInPreviousState,
      durationInPreviousMsEstimate
    };

    this.log.push(transition);
    this.transitionCounter++;

    if (this.log.length > MAX_LOG_SIZE) {
      this.log = this.log.slice(-MAX_LOG_SIZE);
    }

    this.currentState = toState;
    this.stateEnteredAtTick = currentTick;
    this.stateEnteredAtTime = now;
    this.lastCause = cause;

    return transition;
  }

  getCurrentSnapshot(): RegimeSnapshot {
    const currentTick = globalTickCounter;
    return {
      currentState: this.currentState,
      enteredAtTick: this.stateEnteredAtTick,
      enteredAtTime: this.stateEnteredAtTime,
      cause: this.lastCause,
      ticksInCurrentState: currentTick - this.stateEnteredAtTick,
      durationMsEstimate: Date.now() - this.stateEnteredAtTime.getTime(),
      transitionCount: this.transitionCounter,
      currentTick
    };
  }

  getRecentTransitions(limit: number = 20): RegimeTransition[] {
    return this.log.slice(-limit).reverse();
  }

  getTransitionsSinceTick(sinceTick: number): RegimeTransition[] {
    return this.log.filter(t => t.tick >= sinceTick);
  }

  getStateHistory(tickWindow: number = 1000): Array<{
    state: RegimeState;
    ticksInState: number;
    percentOfPeriod: number;
  }> {
    const currentTick = globalTickCounter;
    const cutoffTick = Math.max(0, currentTick - tickWindow);
    
    const stateDurations: Record<RegimeState, number> = {
      NORMAL: 0,
      STRESS: 0,
      CRISIS: 0,
      TITAN_EPOCH: 0
    };
    
    const allTransitions = this.log.filter(t => t.cause !== 'initialization');
    
    if (allTransitions.length === 0) {
      stateDurations[this.currentState] = tickWindow;
      return Object.entries(stateDurations).map(([state, ticksInState]) => ({
        state: state as RegimeState,
        ticksInState,
        percentOfPeriod: (ticksInState / tickWindow) * 100
      }));
    }

    const lastBeforeCutoff = allTransitions
      .filter(t => t.tick < cutoffTick)
      .slice(-1)[0];
    
    const stateAtCutoff: RegimeState = lastBeforeCutoff ? lastBeforeCutoff.toState : 'NORMAL';
    
    const relevantTransitions = allTransitions.filter(t => t.tick >= cutoffTick);

    if (relevantTransitions.length === 0) {
      stateDurations[this.currentState] = tickWindow;
    } else {
      let prevTick = cutoffTick;
      let prevState: RegimeState = stateAtCutoff;

      for (const t of relevantTransitions) {
        const tickDuration = t.tick - prevTick;
        if (tickDuration > 0) {
          stateDurations[prevState] += tickDuration;
        }
        prevTick = t.tick;
        prevState = t.toState;
      }

      stateDurations[prevState] += currentTick - prevTick;
    }

    return Object.entries(stateDurations).map(([state, ticksInState]) => ({
      state: state as RegimeState,
      ticksInState,
      percentOfPeriod: (ticksInState / tickWindow) * 100
    }));
  }

  getCauseCounts(tickWindow: number = 1000): Record<TransitionCause, number> {
    const currentTick = globalTickCounter;
    const cutoffTick = Math.max(0, currentTick - tickWindow);
    const relevantTransitions = this.getTransitionsSinceTick(cutoffTick);
    
    const counts: Record<TransitionCause, number> = {
      liquidity_decay: 0,
      crowding: 0,
      forced_liquidation: 0,
      time_decay: 0,
      volatility_spike: 0,
      cascade_trigger: 0,
      titan_invocation: 0,
      manual_intervention: 0,
      initialization: 0
    };

    for (const t of relevantTransitions) {
      counts[t.cause]++;
    }

    return counts;
  }

  getPathSignature(tickWindow: number = 1000): string {
    const currentTick = globalTickCounter;
    const cutoffTick = Math.max(0, currentTick - tickWindow);
    const recent = this.getTransitionsSinceTick(cutoffTick);
    
    if (recent.length === 0) {
      return this.currentState;
    }

    const realTransitions = recent.filter(t => t.cause !== 'initialization');
    
    if (realTransitions.length === 0) {
      return this.currentState;
    }

    const states = realTransitions.map(t => t.toState);
    const firstState = realTransitions[0].fromState || this.currentState;
    
    if (firstState === states[0]) {
      return states.join('→');
    }
    
    return [firstState, ...states].join('→');
  }

  forStructuredProducts(): {
    currentState: RegimeState;
    ticksInCurrentState: number;
    durationInCurrentMsEstimate: number;
    pathSignature: string;
    volatilityArrival: TransitionCause | null;
    stateHistory: Array<{ state: RegimeState; ticksInState: number; percentOfPeriod: number }>;
    currentTick: number;
  } {
    const snapshot = this.getCurrentSnapshot();
    const history = this.getStateHistory(1000);
    
    const recentStressEntry = this.log
      .slice()
      .reverse()
      .find(t => t.toState === 'STRESS' || t.toState === 'CRISIS');

    return {
      currentState: snapshot.currentState,
      ticksInCurrentState: snapshot.ticksInCurrentState,
      durationInCurrentMsEstimate: snapshot.durationMsEstimate,
      pathSignature: this.getPathSignature(1000),
      volatilityArrival: recentStressEntry?.cause || null,
      stateHistory: history.map(h => ({
        state: h.state,
        ticksInState: h.ticksInState,
        percentOfPeriod: h.percentOfPeriod
      })),
      currentTick: snapshot.currentTick
    };
  }
}

export const regimeTransitionLogger = new RegimeTransitionLogger();

export function detectRegimeFromMetrics(
  liquidityScore: number,
  stressAccumulator: number,
  crowdingLevel: number = 0,
  forcedLiquidationActive: boolean = false
): { state: RegimeState; cause: TransitionCause } {
  if (forcedLiquidationActive && stressAccumulator >= 0.7) {
    return { state: 'TITAN_EPOCH', cause: 'forced_liquidation' };
  }

  if (stressAccumulator >= 0.9) {
    return { state: 'TITAN_EPOCH', cause: 'titan_invocation' };
  }

  if (stressAccumulator >= 0.7 || liquidityScore < 0.2) {
    if (crowdingLevel > 10) {
      return { state: 'CRISIS', cause: 'crowding' };
    }
    if (forcedLiquidationActive) {
      return { state: 'CRISIS', cause: 'forced_liquidation' };
    }
    return { state: 'CRISIS', cause: 'liquidity_decay' };
  }

  if (stressAccumulator >= 0.4 || liquidityScore < 0.4) {
    if (crowdingLevel > 5) {
      return { state: 'STRESS', cause: 'crowding' };
    }
    return { state: 'STRESS', cause: 'liquidity_decay' };
  }

  if (stressAccumulator < 0.2 && liquidityScore >= 0.6) {
    const current = regimeTransitionLogger.getCurrentSnapshot();
    if (current.currentState !== 'NORMAL') {
      return { state: 'NORMAL', cause: 'time_decay' };
    }
  }

  return { state: 'NORMAL', cause: 'time_decay' };
}
