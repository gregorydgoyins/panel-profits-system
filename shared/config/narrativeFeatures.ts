export type NarrativeMood = 
  | 'EUPHORIA'
  | 'OPTIMISM'
  | 'NEUTRAL'
  | 'ANXIETY'
  | 'FEAR'
  | 'PANIC'
  | 'DESPAIR';

export type MoodTransitionDirection = 'IMPROVING' | 'STABLE' | 'DETERIORATING';

export interface NarrativeMoodState {
  current_mood: NarrativeMood;
  previous_mood: NarrativeMood;
  transition_direction: MoodTransitionDirection;
  intensity: number;
  momentum: number;
  last_updated: number;
}

export const MOOD_THRESHOLDS: Record<NarrativeMood, { min: number; max: number }> = {
  EUPHORIA: { min: 0.85, max: 1.0 },
  OPTIMISM: { min: 0.65, max: 0.85 },
  NEUTRAL: { min: 0.45, max: 0.65 },
  ANXIETY: { min: 0.30, max: 0.45 },
  FEAR: { min: 0.15, max: 0.30 },
  PANIC: { min: 0.05, max: 0.15 },
  DESPAIR: { min: 0.0, max: 0.05 },
};

export const MOOD_COLORS: Record<NarrativeMood, { primary: string; glow: string }> = {
  EUPHORIA: { primary: '#22c55e', glow: 'rgba(34, 197, 94, 0.3)' },
  OPTIMISM: { primary: '#84cc16', glow: 'rgba(132, 204, 22, 0.25)' },
  NEUTRAL: { primary: '#a3a3a3', glow: 'rgba(163, 163, 163, 0.15)' },
  ANXIETY: { primary: '#eab308', glow: 'rgba(234, 179, 8, 0.2)' },
  FEAR: { primary: '#f97316', glow: 'rgba(249, 115, 22, 0.25)' },
  PANIC: { primary: '#ef4444', glow: 'rgba(239, 68, 68, 0.3)' },
  DESPAIR: { primary: '#7f1d1d', glow: 'rgba(127, 29, 29, 0.4)' },
};

export function calculateMood(sentimentScore: number): NarrativeMood {
  const clamped = Math.max(0, Math.min(1, sentimentScore));
  
  if (clamped >= MOOD_THRESHOLDS.EUPHORIA.min) return 'EUPHORIA';
  if (clamped >= MOOD_THRESHOLDS.OPTIMISM.min) return 'OPTIMISM';
  if (clamped >= MOOD_THRESHOLDS.NEUTRAL.min) return 'NEUTRAL';
  if (clamped >= MOOD_THRESHOLDS.ANXIETY.min) return 'ANXIETY';
  if (clamped >= MOOD_THRESHOLDS.FEAR.min) return 'FEAR';
  if (clamped >= MOOD_THRESHOLDS.PANIC.min) return 'PANIC';
  return 'DESPAIR';
}

export type GhostType = 
  | 'LEGENDARY_HOLDER'
  | 'PATIENT_ACCUMULATOR'
  | 'PANIC_SELLER'
  | 'WHALE_SHADOW'
  | 'INSTITUTIONAL_TRACE';

export interface CollectorGhost {
  ghost_id: string;
  ghost_type: GhostType;
  display_name: string;
  last_activity_timestamp: number;
  days_since_activity: number;
  estimated_holdings_value: number;
  activity_signature: string;
  influence_score: number;
  visible_to_tier: number;
}

export const GHOST_TYPE_CONFIG: Record<GhostType, {
  description: string;
  min_tier_visibility: number;
  influence_weight: number;
  fade_rate_per_day: number;
  color: string;
}> = {
  LEGENDARY_HOLDER: {
    description: 'A collector who held premium assets for 10+ years',
    min_tier_visibility: 6,
    influence_weight: 2.5,
    fade_rate_per_day: 0.001,
    color: '#ffd700',
  },
  PATIENT_ACCUMULATOR: {
    description: 'Steady buyer during market downturns',
    min_tier_visibility: 4,
    influence_weight: 1.8,
    fade_rate_per_day: 0.005,
    color: '#22c55e',
  },
  PANIC_SELLER: {
    description: 'Large holder who liquidated during stress',
    min_tier_visibility: 3,
    influence_weight: 1.2,
    fade_rate_per_day: 0.02,
    color: '#ef4444',
  },
  WHALE_SHADOW: {
    description: 'Massive position detected in order flow',
    min_tier_visibility: 5,
    influence_weight: 2.0,
    fade_rate_per_day: 0.008,
    color: '#3b82f6',
  },
  INSTITUTIONAL_TRACE: {
    description: 'Patterns suggesting institutional activity',
    min_tier_visibility: 7,
    influence_weight: 2.8,
    fade_rate_per_day: 0.003,
    color: '#8b5cf6',
  },
};

export function calculateGhostVisibility(
  ghost: CollectorGhost,
  playerTier: number
): { visible: boolean; opacity: number } {
  const config = GHOST_TYPE_CONFIG[ghost.ghost_type];
  if (playerTier < config.min_tier_visibility) {
    return { visible: false, opacity: 0 };
  }
  
  const fadeAmount = ghost.days_since_activity * config.fade_rate_per_day;
  const opacity = Math.max(0.1, 1 - fadeAmount);
  
  return { visible: true, opacity };
}

export type RarityConfidenceLevel = 
  | 'VERIFIED'
  | 'HIGH'
  | 'MODERATE'
  | 'LOW'
  | 'SPECULATIVE'
  | 'UNKNOWN';

export interface RarityConfidence {
  level: RarityConfidenceLevel;
  score: number;
  data_sources: string[];
  last_verified: number;
  census_sample_size: number;
  price_data_points: number;
  confidence_factors: {
    census_completeness: number;
    price_history_depth: number;
    recent_activity: number;
    cross_source_agreement: number;
  };
}

export const RARITY_CONFIDENCE_THRESHOLDS: Record<RarityConfidenceLevel, { min: number; max: number }> = {
  VERIFIED: { min: 0.9, max: 1.0 },
  HIGH: { min: 0.75, max: 0.9 },
  MODERATE: { min: 0.5, max: 0.75 },
  LOW: { min: 0.25, max: 0.5 },
  SPECULATIVE: { min: 0.1, max: 0.25 },
  UNKNOWN: { min: 0.0, max: 0.1 },
};

export const RARITY_CONFIDENCE_COLORS: Record<RarityConfidenceLevel, { bg: string; text: string; border: string }> = {
  VERIFIED: { bg: 'rgba(34, 197, 94, 0.15)', text: '#4ade80', border: '#22c55e' },
  HIGH: { bg: 'rgba(132, 204, 22, 0.15)', text: '#a3e635', border: '#84cc16' },
  MODERATE: { bg: 'rgba(234, 179, 8, 0.15)', text: '#facc15', border: '#eab308' },
  LOW: { bg: 'rgba(249, 115, 22, 0.15)', text: '#fb923c', border: '#f97316' },
  SPECULATIVE: { bg: 'rgba(239, 68, 68, 0.15)', text: '#f87171', border: '#ef4444' },
  UNKNOWN: { bg: 'rgba(163, 163, 163, 0.1)', text: '#a3a3a3', border: '#525252' },
};

export function calculateRarityConfidence(
  census_sample_size: number,
  price_data_points: number,
  days_since_activity: number,
  source_count: number
): RarityConfidence {
  const census_completeness = Math.min(1, census_sample_size / 100);
  const price_history_depth = Math.min(1, price_data_points / 50);
  const recent_activity = Math.max(0, 1 - (days_since_activity / 365));
  const cross_source_agreement = Math.min(1, source_count / 3);
  
  const score = (
    census_completeness * 0.35 +
    price_history_depth * 0.25 +
    recent_activity * 0.20 +
    cross_source_agreement * 0.20
  );
  
  let level: RarityConfidenceLevel = 'UNKNOWN';
  for (const [lvl, { min, max }] of Object.entries(RARITY_CONFIDENCE_THRESHOLDS)) {
    if (score >= min && score < max) {
      level = lvl as RarityConfidenceLevel;
      break;
    }
  }
  
  return {
    level,
    score,
    data_sources: [],
    last_verified: Date.now(),
    census_sample_size,
    price_data_points,
    confidence_factors: {
      census_completeness,
      price_history_depth,
      recent_activity,
      cross_source_agreement,
    },
  };
}

export type SilenceLevel = 
  | 'ACTIVE'
  | 'QUIET'
  | 'DORMANT'
  | 'SILENT'
  | 'DEAD';

export interface SilenceIndicator {
  level: SilenceLevel;
  days_since_last_trade: number;
  days_since_last_quote: number;
  estimated_holders: number;
  bid_presence: boolean;
  ask_presence: boolean;
  revival_probability: number;
}

export const SILENCE_THRESHOLDS: Record<SilenceLevel, { days_no_trade: number; days_no_quote: number }> = {
  ACTIVE: { days_no_trade: 0, days_no_quote: 0 },
  QUIET: { days_no_trade: 7, days_no_quote: 3 },
  DORMANT: { days_no_trade: 30, days_no_quote: 14 },
  SILENT: { days_no_trade: 90, days_no_quote: 45 },
  DEAD: { days_no_trade: 365, days_no_quote: 180 },
};

export const SILENCE_DISPLAY: Record<SilenceLevel, {
  label: string;
  description: string;
  color: string;
  animation?: string;
}> = {
  ACTIVE: {
    label: 'Active',
    description: 'Regular trading activity',
    color: '#22c55e',
  },
  QUIET: {
    label: 'Quiet',
    description: 'Reduced activity, occasional trades',
    color: '#84cc16',
  },
  DORMANT: {
    label: 'Dormant',
    description: 'Minimal activity, waiting for catalyst',
    color: '#eab308',
    animation: 'slowFade',
  },
  SILENT: {
    label: 'Silent',
    description: 'No recent activity, liquidity scarce',
    color: '#f97316',
    animation: 'slowPulse',
  },
  DEAD: {
    label: 'Dead Market',
    description: 'No trades or quotes for extended period',
    color: '#525252',
    animation: 'flatline',
  },
};

export function calculateSilenceLevel(
  days_since_last_trade: number,
  days_since_last_quote: number
): SilenceLevel {
  for (const [level, { days_no_trade, days_no_quote }] of Object.entries(SILENCE_THRESHOLDS).reverse()) {
    if (days_since_last_trade >= days_no_trade && days_since_last_quote >= days_no_quote) {
      return level as SilenceLevel;
    }
  }
  return 'ACTIVE';
}

export function calculateRevivalProbability(
  silence: SilenceIndicator,
  has_key_issue: boolean,
  has_movie_tie_in: boolean
): number {
  let base = 0.5;
  
  switch (silence.level) {
    case 'ACTIVE': base = 1.0; break;
    case 'QUIET': base = 0.8; break;
    case 'DORMANT': base = 0.5; break;
    case 'SILENT': base = 0.2; break;
    case 'DEAD': base = 0.05; break;
  }
  
  if (has_key_issue) base += 0.15;
  if (has_movie_tie_in) base += 0.25;
  if (silence.estimated_holders > 10) base += 0.1;
  if (silence.bid_presence || silence.ask_presence) base += 0.1;
  
  return Math.min(1.0, base);
}

export default {
  MOOD_THRESHOLDS,
  MOOD_COLORS,
  calculateMood,
  GHOST_TYPE_CONFIG,
  calculateGhostVisibility,
  RARITY_CONFIDENCE_THRESHOLDS,
  RARITY_CONFIDENCE_COLORS,
  calculateRarityConfidence,
  SILENCE_THRESHOLDS,
  SILENCE_DISPLAY,
  calculateSilenceLevel,
  calculateRevivalProbability,
};
