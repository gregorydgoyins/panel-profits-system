export interface TellProfile {
  player_id: string;
  timing_score: number;
  size_aggression: number;
  probe_frequency: number;
  stress_response: number;
  narrative_bias: number;
  last_updated: number;
  trade_count: number;
}

export interface ProbeEvent {
  player_id: string;
  asset_id: string;
  timestamp: number;
  action: 'PROBE' | 'TRADE' | 'CANCEL' | 'WAIT';
  size: number;
  is_aggressive: boolean;
}

export const TELL_DECAY_RATE = 0.995;
export const TELL_WINDOW_MS = 3600000;

export const TELL_WEIGHTS = {
  timing: { fast: 1.2, delayed: 0.8, neutral: 1.0 },
  size: { escalating: 1.3, fixed: 0.9, deescalating: 0.7 },
  probe: { heavy: 1.4, moderate: 1.0, light: 0.8 },
  stress: { panic: 1.5, freeze: 1.2, calm: 0.9 },
  narrative: { chaser: 1.3, fundamentals: 0.8, balanced: 1.0 },
};

export function createDefaultProfile(player_id: string): TellProfile {
  return {
    player_id,
    timing_score: 1.0,
    size_aggression: 1.0,
    probe_frequency: 1.0,
    stress_response: 1.0,
    narrative_bias: 1.0,
    last_updated: Date.now(),
    trade_count: 0,
  };
}

export function updateProfile(
  profile: TellProfile,
  event: ProbeEvent
): TellProfile {
  const age = Date.now() - profile.last_updated;
  const decayFactor = Math.pow(TELL_DECAY_RATE, age / TELL_WINDOW_MS);

  const updated = { ...profile };
  updated.trade_count++;
  updated.last_updated = Date.now();

  updated.timing_score *= decayFactor;
  updated.size_aggression *= decayFactor;
  updated.probe_frequency *= decayFactor;
  updated.stress_response *= decayFactor;
  updated.narrative_bias *= decayFactor;

  if (event.action === 'PROBE') {
    updated.probe_frequency = Math.min(2.0, updated.probe_frequency * 1.1);
  }

  if (event.is_aggressive) {
    updated.size_aggression = Math.min(2.0, updated.size_aggression * 1.05);
    updated.timing_score = Math.min(2.0, updated.timing_score * 1.03);
  }

  return updated;
}

export function calculateSpreadPenalty(profile: TellProfile): number {
  const base = 1.0;
  const probePenalty = Math.max(0, (profile.probe_frequency - 1.0) * 0.1);
  const aggressionPenalty = Math.max(0, (profile.size_aggression - 1.0) * 0.05);
  return base + probePenalty + aggressionPenalty;
}

export function calculateSizeReduction(profile: TellProfile): number {
  if (profile.probe_frequency > 1.5) return 0.5;
  if (profile.probe_frequency > 1.2) return 0.75;
  return 1.0;
}
