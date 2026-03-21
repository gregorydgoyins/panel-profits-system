export type RelationshipType =
  | 'same_series'
  | 'same_publisher'
  | 'same_era'
  | 'same_creator'
  | 'same_character'
  | 'crossover'
  | 'first_appearance'
  | 'key_issue'
  | 'variant_sibling'
  | 'reprint'
  | 'spin_off'
  | 'sequel'
  | 'prequel'
  | 'adaptation'
  | 'collected_in';

export type AssetClass =
  | 'STOCK'
  | 'CHARACTER'
  | 'FRANCHISE'
  | 'CREATOR'
  | 'PUBLISHER_BOND'
  | 'COMIC_ETF'
  | 'OPTIONS';

export interface RelationshipWeightConfig {
  base_weight: number;
  significance_multiplier: number;
  proximity_decay_factor: number;
  recency_half_life_days: number;
  player_bias_range: [number, number];
  display_threshold: number;
  max_display_count: number;
  enhanced_display_threshold: number;
}

export interface RelationshipDisplayRule {
  show_cover: boolean;
  show_price: boolean;
  show_delta: boolean;
  show_volume: boolean;
  show_relationship_badge: boolean;
  compact_mode: boolean;
}

const DEFAULT_WEIGHT_CONFIG: RelationshipWeightConfig = {
  base_weight: 1.0,
  significance_multiplier: 1.0,
  proximity_decay_factor: 0.8,
  recency_half_life_days: 30,
  player_bias_range: [0.5, 1.5],
  display_threshold: 0.25,
  max_display_count: 6,
  enhanced_display_threshold: 0.75,
};

export const RELATIONSHIP_WEIGHTS: Record<RelationshipType, RelationshipWeightConfig> = {
  same_series: {
    base_weight: 1.0,
    significance_multiplier: 1.5,
    proximity_decay_factor: 0.95,
    recency_half_life_days: 60,
    player_bias_range: [0.8, 1.2],
    display_threshold: 0.3,
    max_display_count: 6,
    enhanced_display_threshold: 0.8,
  },
  same_publisher: {
    base_weight: 0.4,
    significance_multiplier: 0.8,
    proximity_decay_factor: 0.7,
    recency_half_life_days: 90,
    player_bias_range: [0.6, 1.4],
    display_threshold: 0.2,
    max_display_count: 4,
    enhanced_display_threshold: 0.6,
  },
  same_era: {
    base_weight: 0.3,
    significance_multiplier: 0.6,
    proximity_decay_factor: 0.6,
    recency_half_life_days: 120,
    player_bias_range: [0.5, 1.5],
    display_threshold: 0.15,
    max_display_count: 3,
    enhanced_display_threshold: 0.5,
  },
  same_creator: {
    base_weight: 0.8,
    significance_multiplier: 1.3,
    proximity_decay_factor: 0.85,
    recency_half_life_days: 45,
    player_bias_range: [0.7, 1.3],
    display_threshold: 0.25,
    max_display_count: 5,
    enhanced_display_threshold: 0.7,
  },
  same_character: {
    base_weight: 0.9,
    significance_multiplier: 1.4,
    proximity_decay_factor: 0.9,
    recency_half_life_days: 30,
    player_bias_range: [0.75, 1.25],
    display_threshold: 0.3,
    max_display_count: 6,
    enhanced_display_threshold: 0.75,
  },
  crossover: {
    base_weight: 0.7,
    significance_multiplier: 1.2,
    proximity_decay_factor: 0.75,
    recency_half_life_days: 14,
    player_bias_range: [0.6, 1.4],
    display_threshold: 0.2,
    max_display_count: 4,
    enhanced_display_threshold: 0.65,
  },
  first_appearance: {
    base_weight: 1.0,
    significance_multiplier: 2.0,
    proximity_decay_factor: 0.98,
    recency_half_life_days: 180,
    player_bias_range: [0.9, 1.1],
    display_threshold: 0.4,
    max_display_count: 6,
    enhanced_display_threshold: 0.9,
  },
  key_issue: {
    base_weight: 0.95,
    significance_multiplier: 1.8,
    proximity_decay_factor: 0.92,
    recency_half_life_days: 90,
    player_bias_range: [0.85, 1.15],
    display_threshold: 0.35,
    max_display_count: 6,
    enhanced_display_threshold: 0.85,
  },
  variant_sibling: {
    base_weight: 0.85,
    significance_multiplier: 1.0,
    proximity_decay_factor: 0.99,
    recency_half_life_days: 7,
    player_bias_range: [0.9, 1.1],
    display_threshold: 0.4,
    max_display_count: 4,
    enhanced_display_threshold: 0.7,
  },
  reprint: {
    base_weight: 0.5,
    significance_multiplier: 0.7,
    proximity_decay_factor: 0.8,
    recency_half_life_days: 60,
    player_bias_range: [0.5, 1.5],
    display_threshold: 0.15,
    max_display_count: 3,
    enhanced_display_threshold: 0.5,
  },
  spin_off: {
    base_weight: 0.6,
    significance_multiplier: 1.1,
    proximity_decay_factor: 0.82,
    recency_half_life_days: 45,
    player_bias_range: [0.65, 1.35],
    display_threshold: 0.2,
    max_display_count: 4,
    enhanced_display_threshold: 0.6,
  },
  sequel: {
    base_weight: 0.7,
    significance_multiplier: 1.2,
    proximity_decay_factor: 0.88,
    recency_half_life_days: 30,
    player_bias_range: [0.7, 1.3],
    display_threshold: 0.25,
    max_display_count: 4,
    enhanced_display_threshold: 0.65,
  },
  prequel: {
    base_weight: 0.65,
    significance_multiplier: 1.15,
    proximity_decay_factor: 0.85,
    recency_half_life_days: 30,
    player_bias_range: [0.7, 1.3],
    display_threshold: 0.25,
    max_display_count: 4,
    enhanced_display_threshold: 0.65,
  },
  adaptation: {
    base_weight: 0.55,
    significance_multiplier: 1.0,
    proximity_decay_factor: 0.78,
    recency_half_life_days: 60,
    player_bias_range: [0.6, 1.4],
    display_threshold: 0.2,
    max_display_count: 3,
    enhanced_display_threshold: 0.55,
  },
  collected_in: {
    base_weight: 0.4,
    significance_multiplier: 0.9,
    proximity_decay_factor: 0.75,
    recency_half_life_days: 90,
    player_bias_range: [0.5, 1.5],
    display_threshold: 0.15,
    max_display_count: 3,
    enhanced_display_threshold: 0.5,
  },
};

export const DISPLAY_RULES: Record<'enhanced' | 'standard' | 'compact', RelationshipDisplayRule> = {
  enhanced: {
    show_cover: true,
    show_price: true,
    show_delta: true,
    show_volume: true,
    show_relationship_badge: true,
    compact_mode: false,
  },
  standard: {
    show_cover: true,
    show_price: true,
    show_delta: true,
    show_volume: false,
    show_relationship_badge: true,
    compact_mode: false,
  },
  compact: {
    show_cover: false,
    show_price: true,
    show_delta: false,
    show_volume: false,
    show_relationship_badge: false,
    compact_mode: true,
  },
};

export const ASSET_CLASS_RELATIONSHIP_PRIORITY: Record<AssetClass, RelationshipType[]> = {
  STOCK: ['same_series', 'same_character', 'first_appearance', 'key_issue', 'variant_sibling', 'same_creator'],
  CHARACTER: ['first_appearance', 'same_character', 'crossover', 'same_series', 'spin_off'],
  FRANCHISE: ['same_series', 'spin_off', 'sequel', 'prequel', 'adaptation'],
  CREATOR: ['same_creator', 'same_series', 'first_appearance'],
  PUBLISHER_BOND: ['same_publisher', 'same_era', 'key_issue'],
  COMIC_ETF: ['same_publisher', 'same_era', 'same_character'],
  OPTIONS: ['variant_sibling', 'same_series', 'key_issue'],
};

export type ReactivationTrigger = 
  | 'PRICE_SPIKE'
  | 'TRADE_VOLUME'
  | 'NEWS_EVENT'
  | 'KEY_ISSUE_UPGRADE'
  | 'CGC_CENSUS_UPDATE'
  | 'MOVIE_ANNOUNCEMENT'
  | 'CREATOR_MILESTONE'
  | 'AUCTION_RESULT'
  | 'GRADE_REVEAL'
  | 'FIRST_APPEARANCE';

export interface DecayCurveConfig {
  base_half_life_days: number;
  decay_curve_type: 'exponential' | 'linear' | 'stepped';
  minimum_weight_floor: number;
  reactivation_boost_multiplier: number;
  reactivation_half_life_extension_days: number;
  step_thresholds?: { days: number; multiplier: number }[];
}

export interface AssetClassDecayConfig {
  decay_curve: DecayCurveConfig;
  priority_triggers: ReactivationTrigger[];
  trigger_sensitivities: Partial<Record<ReactivationTrigger, number>>;
  volatility_dampening: number;
}

export const ASSET_CLASS_DECAY_CURVES: Record<AssetClass, AssetClassDecayConfig> = {
  STOCK: {
    decay_curve: {
      base_half_life_days: 30,
      decay_curve_type: 'exponential',
      minimum_weight_floor: 0.05,
      reactivation_boost_multiplier: 2.5,
      reactivation_half_life_extension_days: 14,
    },
    priority_triggers: ['PRICE_SPIKE', 'TRADE_VOLUME', 'NEWS_EVENT', 'AUCTION_RESULT'],
    trigger_sensitivities: {
      PRICE_SPIKE: 1.5,
      TRADE_VOLUME: 1.2,
      NEWS_EVENT: 1.8,
      AUCTION_RESULT: 2.0,
    },
    volatility_dampening: 0.85,
  },
  CHARACTER: {
    decay_curve: {
      base_half_life_days: 90,
      decay_curve_type: 'stepped',
      minimum_weight_floor: 0.15,
      reactivation_boost_multiplier: 3.0,
      reactivation_half_life_extension_days: 30,
      step_thresholds: [
        { days: 30, multiplier: 1.0 },
        { days: 60, multiplier: 0.7 },
        { days: 90, multiplier: 0.4 },
        { days: 180, multiplier: 0.2 },
      ],
    },
    priority_triggers: ['MOVIE_ANNOUNCEMENT', 'FIRST_APPEARANCE', 'KEY_ISSUE_UPGRADE', 'NEWS_EVENT'],
    trigger_sensitivities: {
      MOVIE_ANNOUNCEMENT: 3.5,
      FIRST_APPEARANCE: 2.5,
      NEWS_EVENT: 2.0,
      KEY_ISSUE_UPGRADE: 1.8,
    },
    volatility_dampening: 0.7,
  },
  FRANCHISE: {
    decay_curve: {
      base_half_life_days: 120,
      decay_curve_type: 'stepped',
      minimum_weight_floor: 0.2,
      reactivation_boost_multiplier: 2.8,
      reactivation_half_life_extension_days: 45,
      step_thresholds: [
        { days: 60, multiplier: 1.0 },
        { days: 120, multiplier: 0.6 },
        { days: 240, multiplier: 0.3 },
      ],
    },
    priority_triggers: ['MOVIE_ANNOUNCEMENT', 'NEWS_EVENT', 'CREATOR_MILESTONE'],
    trigger_sensitivities: {
      MOVIE_ANNOUNCEMENT: 4.0,
      NEWS_EVENT: 2.2,
      CREATOR_MILESTONE: 1.5,
    },
    volatility_dampening: 0.6,
  },
  CREATOR: {
    decay_curve: {
      base_half_life_days: 60,
      decay_curve_type: 'exponential',
      minimum_weight_floor: 0.1,
      reactivation_boost_multiplier: 2.2,
      reactivation_half_life_extension_days: 21,
    },
    priority_triggers: ['CREATOR_MILESTONE', 'NEWS_EVENT', 'AUCTION_RESULT'],
    trigger_sensitivities: {
      CREATOR_MILESTONE: 3.0,
      NEWS_EVENT: 1.8,
      AUCTION_RESULT: 1.5,
    },
    volatility_dampening: 0.75,
  },
  PUBLISHER_BOND: {
    decay_curve: {
      base_half_life_days: 180,
      decay_curve_type: 'linear',
      minimum_weight_floor: 0.25,
      reactivation_boost_multiplier: 1.8,
      reactivation_half_life_extension_days: 60,
    },
    priority_triggers: ['NEWS_EVENT', 'CGC_CENSUS_UPDATE'],
    trigger_sensitivities: {
      NEWS_EVENT: 1.5,
      CGC_CENSUS_UPDATE: 1.3,
    },
    volatility_dampening: 0.5,
  },
  COMIC_ETF: {
    decay_curve: {
      base_half_life_days: 45,
      decay_curve_type: 'exponential',
      minimum_weight_floor: 0.08,
      reactivation_boost_multiplier: 2.0,
      reactivation_half_life_extension_days: 14,
    },
    priority_triggers: ['TRADE_VOLUME', 'PRICE_SPIKE', 'NEWS_EVENT'],
    trigger_sensitivities: {
      TRADE_VOLUME: 1.6,
      PRICE_SPIKE: 1.4,
      NEWS_EVENT: 1.2,
    },
    volatility_dampening: 0.9,
  },
  OPTIONS: {
    decay_curve: {
      base_half_life_days: 7,
      decay_curve_type: 'exponential',
      minimum_weight_floor: 0.02,
      reactivation_boost_multiplier: 4.0,
      reactivation_half_life_extension_days: 3,
    },
    priority_triggers: ['PRICE_SPIKE', 'TRADE_VOLUME', 'GRADE_REVEAL'],
    trigger_sensitivities: {
      PRICE_SPIKE: 2.5,
      TRADE_VOLUME: 2.0,
      GRADE_REVEAL: 3.0,
    },
    volatility_dampening: 1.0,
  },
};

export interface RelationshipScore {
  relationship_type: RelationshipType;
  target_asset_id: string;
  raw_score: number;
  weighted_score: number;
  components: {
    base: number;
    significance: number;
    proximity: number;
    recency: number;
    player_bias: number;
  };
  display_tier: 'enhanced' | 'standard' | 'compact' | 'hidden';
}

export function calculateRelationshipWeight(
  relationshipType: RelationshipType,
  significance: number,
  proximityDistance: number,
  daysSinceInteraction: number,
  playerBiasMultiplier: number = 1.0
): { score: number; components: RelationshipScore['components'] } {
  const config = RELATIONSHIP_WEIGHTS[relationshipType] || DEFAULT_WEIGHT_CONFIG;
  
  const baseComponent = config.base_weight;
  const significanceComponent = significance * config.significance_multiplier;
  const proximityComponent = Math.pow(config.proximity_decay_factor, proximityDistance);
  const recencyComponent = Math.pow(0.5, daysSinceInteraction / config.recency_half_life_days);
  
  const [minBias, maxBias] = config.player_bias_range;
  const clampedBias = Math.max(minBias, Math.min(maxBias, playerBiasMultiplier));
  
  const weightedScore = baseComponent * significanceComponent * proximityComponent * recencyComponent * clampedBias;
  
  return {
    score: weightedScore,
    components: {
      base: baseComponent,
      significance: significanceComponent,
      proximity: proximityComponent,
      recency: recencyComponent,
      player_bias: clampedBias,
    },
  };
}

export function getDisplayTier(
  score: number,
  relationshipType: RelationshipType
): 'enhanced' | 'standard' | 'compact' | 'hidden' {
  const config = RELATIONSHIP_WEIGHTS[relationshipType] || DEFAULT_WEIGHT_CONFIG;
  
  if (score >= config.enhanced_display_threshold) return 'enhanced';
  if (score >= config.display_threshold) return 'standard';
  if (score >= config.display_threshold * 0.5) return 'compact';
  return 'hidden';
}

export function getDisplayRule(tier: 'enhanced' | 'standard' | 'compact'): RelationshipDisplayRule {
  return DISPLAY_RULES[tier];
}

export function sortRelationshipsByWeight(
  relationships: RelationshipScore[],
  maxCount?: number
): RelationshipScore[] {
  const sorted = [...relationships]
    .filter(r => r.display_tier !== 'hidden')
    .sort((a, b) => b.weighted_score - a.weighted_score);
  
  if (maxCount !== undefined) {
    return sorted.slice(0, maxCount);
  }
  return sorted;
}

export function getMaxDisplayCount(relationshipType: RelationshipType): number {
  const config = RELATIONSHIP_WEIGHTS[relationshipType] || DEFAULT_WEIGHT_CONFIG;
  return config.max_display_count;
}

export interface ReactivationEvent {
  trigger: ReactivationTrigger;
  timestamp: Date;
  magnitude: number;
  asset_id: string;
}

export function calculateDecayMultiplier(
  assetClass: AssetClass,
  daysSinceInteraction: number,
  reactivationEvents: ReactivationEvent[] = []
): { multiplier: number; effectiveHalfLife: number; isReactivated: boolean } {
  const config = ASSET_CLASS_DECAY_CURVES[assetClass];
  const { decay_curve } = config;
  
  const recentTriggers = reactivationEvents.filter(e => {
    const daysSinceTrigger = (Date.now() - e.timestamp.getTime()) / (1000 * 60 * 60 * 24);
    return daysSinceTrigger <= decay_curve.reactivation_half_life_extension_days * 2;
  });
  
  const isReactivated = recentTriggers.length > 0;
  
  let effectiveHalfLife = decay_curve.base_half_life_days;
  let boostMultiplier = 1.0;
  
  if (isReactivated) {
    const totalBoost = recentTriggers.reduce((sum, event) => {
      const sensitivity = config.trigger_sensitivities[event.trigger] || 1.0;
      const daysSinceTrigger = (Date.now() - event.timestamp.getTime()) / (1000 * 60 * 60 * 24);
      const triggerDecay = Math.pow(0.5, daysSinceTrigger / decay_curve.reactivation_half_life_extension_days);
      return sum + (sensitivity * event.magnitude * triggerDecay);
    }, 0);
    
    boostMultiplier = Math.min(decay_curve.reactivation_boost_multiplier, 1 + totalBoost);
    effectiveHalfLife = decay_curve.base_half_life_days + decay_curve.reactivation_half_life_extension_days;
  }
  
  let rawMultiplier: number;
  
  switch (decay_curve.decay_curve_type) {
    case 'exponential':
      rawMultiplier = Math.pow(0.5, daysSinceInteraction / effectiveHalfLife);
      break;
      
    case 'linear':
      rawMultiplier = Math.max(0, 1 - (daysSinceInteraction / (effectiveHalfLife * 2)));
      break;
      
    case 'stepped':
      if (decay_curve.step_thresholds && decay_curve.step_thresholds.length > 0) {
        const applicableStep = decay_curve.step_thresholds
          .filter(s => daysSinceInteraction >= s.days)
          .sort((a, b) => b.days - a.days)[0];
        rawMultiplier = applicableStep ? applicableStep.multiplier : 1.0;
      } else {
        rawMultiplier = Math.pow(0.5, daysSinceInteraction / effectiveHalfLife);
      }
      break;
      
    default:
      rawMultiplier = Math.pow(0.5, daysSinceInteraction / effectiveHalfLife);
  }
  
  const finalMultiplier = Math.max(
    decay_curve.minimum_weight_floor,
    rawMultiplier * boostMultiplier * config.volatility_dampening
  );
  
  return {
    multiplier: Math.min(1.0, finalMultiplier),
    effectiveHalfLife,
    isReactivated,
  };
}

export function getAssetClassDecayConfig(assetClass: AssetClass): AssetClassDecayConfig {
  return ASSET_CLASS_DECAY_CURVES[assetClass];
}

export function calculateRelationshipWeightWithDecay(
  relationshipType: RelationshipType,
  assetClass: AssetClass,
  significance: number,
  proximityDistance: number,
  daysSinceInteraction: number,
  playerBiasMultiplier: number = 1.0,
  reactivationEvents: ReactivationEvent[] = []
): { score: number; components: RelationshipScore['components']; decayInfo: { multiplier: number; effectiveHalfLife: number; isReactivated: boolean } } {
  const decayInfo = calculateDecayMultiplier(assetClass, daysSinceInteraction, reactivationEvents);
  
  const { score, components } = calculateRelationshipWeight(
    relationshipType,
    significance,
    proximityDistance,
    daysSinceInteraction,
    playerBiasMultiplier
  );
  
  const adjustedRecency = components.recency * decayInfo.multiplier;
  const adjustedScore = (score / components.recency) * adjustedRecency;
  
  return {
    score: adjustedScore,
    components: {
      ...components,
      recency: adjustedRecency,
    },
    decayInfo,
  };
}

export function isPriorityTrigger(assetClass: AssetClass, trigger: ReactivationTrigger): boolean {
  const config = ASSET_CLASS_DECAY_CURVES[assetClass];
  return config.priority_triggers.includes(trigger);
}

export function getTriggerSensitivity(assetClass: AssetClass, trigger: ReactivationTrigger): number {
  const config = ASSET_CLASS_DECAY_CURVES[assetClass];
  return config.trigger_sensitivities[trigger] || 1.0;
}

export default {
  RELATIONSHIP_WEIGHTS,
  DISPLAY_RULES,
  ASSET_CLASS_RELATIONSHIP_PRIORITY,
  ASSET_CLASS_DECAY_CURVES,
  calculateRelationshipWeight,
  calculateRelationshipWeightWithDecay,
  calculateDecayMultiplier,
  getDisplayTier,
  getDisplayRule,
  sortRelationshipsByWeight,
  getMaxDisplayCount,
  getAssetClassDecayConfig,
  isPriorityTrigger,
  getTriggerSensitivity,
};
