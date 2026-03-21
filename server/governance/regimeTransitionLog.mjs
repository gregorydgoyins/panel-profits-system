/**
 * REGIME TRANSITION LOGGING — Tick-Based Memory
 * 
 * INVARIANT: All regime durations are measured in TICKS, not milliseconds.
 * Milliseconds are secondary, for UI flavor only.
 * 
 * A tick is the atomic unit of market state progression.
 */

const MAX_LOG_SIZE = 1000;

let globalTickCounter = 0;

export function setGlobalTick(tick) {
  globalTickCounter = tick;
}

export function advanceGlobalTick() {
  globalTickCounter += 1;
  return globalTickCounter;
}

export function getGlobalTick() {
  return globalTickCounter;
}

class RegimeTransitionLogger {
  constructor() {
    this.log = [];
    this.currentState = 'NORMAL';
    this.stateEnteredAtTick = 0;
    this.stateEnteredAtTime = new Date();
    this.lastCause = 'initialization';
    this.transitionCounter = 0;
    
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

  generateId() {
    return `RT-${globalTickCounter}-${Math.random().toString(36).substr(2, 6)}`;
  }

  recordTransition(toState, cause, liquidityScore, stressAccumulator, causeMeta = {}) {
    if (toState === this.currentState) {
      return null;
    }

    const currentTick = globalTickCounter;
    const now = new Date();
    const ticksInPreviousState = currentTick - this.stateEnteredAtTick;
    const durationInPreviousMsEstimate = now.getTime() - this.stateEnteredAtTime.getTime();

    const transition = {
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

  getCurrentSnapshot() {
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

  getRecentTransitions(limit = 20) {
    return this.log.slice(-limit).reverse();
  }

  getTransitionsSinceTick(sinceTick) {
    return this.log.filter(t => t.tick >= sinceTick);
  }

  getStateHistory(tickWindow = 1000) {
    const currentTick = globalTickCounter;
    const cutoffTick = Math.max(0, currentTick - tickWindow);
    
    const stateDurations = {
      NORMAL: 0,
      STRESS: 0,
      CRISIS: 0,
      TITAN_EPOCH: 0
    };
    
    const allTransitions = this.log.filter(t => t.cause !== 'initialization');
    
    if (allTransitions.length === 0) {
      stateDurations[this.currentState] = tickWindow;
      return Object.entries(stateDurations).map(([state, ticksInState]) => ({
        state,
        ticksInState,
        percentOfPeriod: (ticksInState / tickWindow) * 100
      }));
    }

    const lastBeforeCutoff = allTransitions
      .filter(t => t.tick < cutoffTick)
      .slice(-1)[0];
    
    const stateAtCutoff = lastBeforeCutoff ? lastBeforeCutoff.toState : 'NORMAL';
    
    const relevantTransitions = allTransitions.filter(t => t.tick >= cutoffTick);

    if (relevantTransitions.length === 0) {
      stateDurations[this.currentState] = tickWindow;
    } else {
      let prevTick = cutoffTick;
      let prevState = stateAtCutoff;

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
      state,
      ticksInState,
      percentOfPeriod: (ticksInState / tickWindow) * 100
    }));
  }

  getCauseCounts(tickWindow = 1000) {
    const currentTick = globalTickCounter;
    const cutoffTick = Math.max(0, currentTick - tickWindow);
    const relevantTransitions = this.getTransitionsSinceTick(cutoffTick);
    
    const counts = {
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
      if (counts.hasOwnProperty(t.cause)) {
        counts[t.cause]++;
      }
    }

    return counts;
  }

  getPathSignature(tickWindow = 1000) {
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

  forStructuredProducts() {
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
  liquidityScore,
  stressAccumulator,
  crowdingLevel = 0,
  forcedLiquidationActive = false
) {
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
