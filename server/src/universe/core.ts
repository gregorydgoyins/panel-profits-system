export type UniverseState = {
  seed: number;
  createdAt: number;
  updatedAt: number;
  tick: number;
  stability: number;     // baseline 0–100
  sentiment: number;     // global mood -100 to +100
};

let state: UniverseState | null = null;

// ------------------------------
// 1) Initialize universe
// ------------------------------
export function initUniverse() {
  if (!state) {
    const seed = Math.floor(Math.random() * 1_000_000);

    state = {
      seed,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      tick: 0,
      stability: 75,
      sentiment: 0
    };
  }
  return state;
}

// ------------------------------
// 2) Advance universe heartbeat
// ------------------------------
export function heartbeat() {
  if (!state) initUniverse();

  const drift = (Math.random() - 0.5) * 2;       // -1 to 1
  const mood = (Math.random() - 0.5) * 4;        // -2 to 2

  state!.tick++;
  state!.updatedAt = Date.now();
  state!.stability = Math.max(0, Math.min(100, state!.stability + drift));
  state!.sentiment = Math.max(-100, Math.min(100, state!.sentiment + mood));

  return state;
}

// ------------------------------
// 3) Expose current universe state
// ------------------------------
export function getUniverseState() {
  if (!state) initUniverse();
  return state;
}
