/**
 * TICK AUTHORITY — Single Source of Truth for Logical Time
 * 
 * INVARIANT: A tick is the atomic unit of market state progression.
 * All regime transitions, durations, decay, and path memory are measured in ticks, not time.
 * 
 * NOT milliseconds. NOT frames. NOT wall-clock time.
 * A tick is LOGICAL TIME.
 * 
 * RULES:
 * - Only the orchestrator may call advanceTick()
 * - All components read ticks via getCurrentTick()
 * - No component may store its own tick counter
 * - No component may use Date.now() for canonical logic
 * 
 * DERIVED TIME (optional, secondary):
 * If wall-clock flavor is needed, use getEstimatedWallTimeMs()
 * This is ALWAYS labeled as an estimate, never authoritative.
 */

const TICK_DURATION_ESTIMATE_MS = 1000;

let currentTick = 0;
let tickStartedAt: number = Date.now();

export function advanceTick(): number {
  currentTick += 1;
  return currentTick;
}

export function getCurrentTick(): number {
  return currentTick;
}

export function getTicksSince(pastTick: number): number {
  return currentTick - pastTick;
}

export function getEstimatedWallTimeMs(): number {
  return currentTick * TICK_DURATION_ESTIMATE_MS;
}

export function getTickDurationEstimateMs(): number {
  return TICK_DURATION_ESTIMATE_MS;
}

export function resetTicksForTest(): void {
  currentTick = 0;
  tickStartedAt = Date.now();
}

export function setTickForTest(tick: number): void {
  currentTick = tick;
}

export interface TickSnapshot {
  currentTick: number;
  estimatedWallTimeMs: number;
  tickDurationEstimateMs: number;
}

export function getTickSnapshot(): TickSnapshot {
  return {
    currentTick,
    estimatedWallTimeMs: getEstimatedWallTimeMs(),
    tickDurationEstimateMs: TICK_DURATION_ESTIMATE_MS
  };
}
