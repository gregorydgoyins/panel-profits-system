/**
 * TICK PROVIDER FOR AGGREGATES
 * 
 * Provides access to the canonical tick system.
 * Aggregates must NEVER use Date.now() for canonical logic.
 * All time-based calculations use logical ticks only.
 * 
 * This module bridges the TypeScript tickAuthority to the ESM aggregate system.
 */

let currentTick = 1000;
let advanceTickCallback = null;

export function setTickAuthority(callbacks) {
  if (callbacks.advanceTick) {
    advanceTickCallback = callbacks.advanceTick;
  }
  if (callbacks.getCurrentTick) {
    currentTick = callbacks.getCurrentTick();
  }
}

export function getCurrentTick() {
  return currentTick;
}

export function advanceTick() {
  if (advanceTickCallback) {
    currentTick = advanceTickCallback();
  } else {
    currentTick += 1;
  }
  return currentTick;
}

export function setTick(tick) {
  currentTick = tick;
}
