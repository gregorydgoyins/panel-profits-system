import type { ProbeEvent } from './playerTellProfile';

export interface ProbeWindow {
  player_id: string;
  events: ProbeEvent[];
  intensity_score: number;
  last_penalty_ts: number;
}

export interface ProbePenalty {
  player_id: string;
  asset_id: string;
  depth_reduction: number;
  spread_widening: number;
  duration_ms: number;
  applied_at: number;
}

const PROBE_WINDOW_MS = 10000;
const MAX_SAFE_PROBES = 3;
const INTENSITY_DECAY = 0.9;

const probeWindows = new Map<string, ProbeWindow>();
const activePenalties = new Map<string, ProbePenalty[]>();

export function recordProbe(event: ProbeEvent): void {
  const key = `${event.player_id}:${event.asset_id}`;
  let window = probeWindows.get(key);

  if (!window) {
    window = {
      player_id: event.player_id,
      events: [],
      intensity_score: 0,
      last_penalty_ts: 0,
    };
    probeWindows.set(key, window);
  }

  const now = Date.now();
  window.events = window.events.filter(e => now - e.timestamp < PROBE_WINDOW_MS);
  window.events.push(event);

  window.intensity_score = calculateIntensity(window.events);

  if (isUnsafeProbing(window)) {
    applyPenalty(event.player_id, event.asset_id, window.intensity_score);
    window.last_penalty_ts = now;
  }
}

function calculateIntensity(events: ProbeEvent[]): number {
  if (events.length === 0) return 0;

  let intensity = 0;
  for (let i = 0; i < events.length; i++) {
    const event = events[i];
    const age = Date.now() - event.timestamp;
    const decay = Math.pow(INTENSITY_DECAY, age / 1000);

    let weight = 1.0;
    if (event.action === 'CANCEL') weight = 1.5;
    if (event.is_aggressive) weight *= 1.3;
    weight *= Math.log10(event.size + 10) / 2;

    intensity += weight * decay;
  }

  return intensity;
}

function isUnsafeProbing(window: ProbeWindow): boolean {
  const recentCancels = window.events.filter(
    e => e.action === 'CANCEL' && Date.now() - e.timestamp < 5000
  );
  if (recentCancels.length >= 2) return true;

  if (window.intensity_score > MAX_SAFE_PROBES * 2) return true;

  const sizes = window.events.map(e => e.size);
  if (sizes.length >= 3) {
    const isEscalating = sizes.every((s, i) => i === 0 || s > sizes[i - 1]);
    if (isEscalating) return true;
  }

  return false;
}

function applyPenalty(player_id: string, asset_id: string, intensity: number): void {
  const penalty: ProbePenalty = {
    player_id,
    asset_id,
    depth_reduction: Math.min(1.0, intensity * 0.15),
    spread_widening: Math.min(0.5, intensity * 0.05),
    duration_ms: Math.min(60000, intensity * 5000),
    applied_at: Date.now(),
  };

  const key = player_id;
  const existing = activePenalties.get(key) ?? [];
  existing.push(penalty);
  activePenalties.set(key, existing);
}

export function getActivePenalties(player_id: string, asset_id: string): ProbePenalty | null {
  const penalties = activePenalties.get(player_id) ?? [];
  const now = Date.now();

  const active = penalties.filter(p => 
    p.asset_id === asset_id && 
    now - p.applied_at < p.duration_ms
  );

  if (active.length === 0) return null;

  return active.reduce((worst, p) => ({
    player_id,
    asset_id,
    depth_reduction: Math.max(worst.depth_reduction, p.depth_reduction),
    spread_widening: Math.max(worst.spread_widening, p.spread_widening),
    duration_ms: Math.max(worst.duration_ms, p.duration_ms),
    applied_at: Math.max(worst.applied_at, p.applied_at),
  }));
}

export function cleanupExpiredPenalties(): void {
  const now = Date.now();
  for (const [key, penalties] of activePenalties.entries()) {
    const active = penalties.filter(p => now - p.applied_at < p.duration_ms);
    if (active.length === 0) {
      activePenalties.delete(key);
    } else {
      activePenalties.set(key, active);
    }
  }
}
