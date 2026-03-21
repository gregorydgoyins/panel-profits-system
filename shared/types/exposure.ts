/**
 * EXPOSURE LAYER TYPE DEFINITIONS
 * Panel Profits Intelligence Bureau - Canon-Locked Exposure System
 * 
 * This layer defines the canonical structure for exposure-based assets
 * (characters, teams, locations, artifacts, etc.) that derive their
 * value from underlying components.
 */

// ============================================================================
// DERIVATION AXIS TAXONOMY (THE FOUR PILLARS)
// ============================================================================

/**
 * Every asset must declare exactly one derivation axis.
 * If it can't be classified under one of these, it doesn't exist yet.
 */
export type DerivationAxis =
  | 'DIRECT_OWNERSHIP'      // Raw comic, graded comic, original art
  | 'AGGREGATED_OWNERSHIP'  // Fund, ETF, Basket, Index, Team exposure
  | 'TEMPORAL_PROJECTION'   // Options, Futures, Forwards, Season assets
  | 'CASHFLOW_RIGHT';       // Bonds, Notes, Royalties, Licensing slices

// ============================================================================
// EXPOSURE DEFINITION TYPES
// ============================================================================

export type ExposureType =
  | 'hero'           // Heroic characters (Batman, Spider-Man)
  | 'villain'        // Antagonists (Joker, Lex Luthor, Green Goblin)
  | 'antihero'       // Morally grey (Punisher, Venom, Deadpool)
  | 'henchman'       // Minions, goons (Harley Quinn pre-antihero, Bob Agent of Hydra)
  | 'team'           // Hero teams (Avengers, Justice League)
  | 'villain_team'   // Villain teams (Sinister Six, Legion of Doom)
  | 'pet'            // Animal companions (Ace, Lockjaw, Redwing)
  | 'location'       // Cities, planets (Gotham, Metropolis, Wakanda)
  | 'stronghold'     // Headquarters, lairs (Batcave, Fortress of Solitude, Baxter Building)
  | 'artifact'       // Objects of power (Infinity Stones, Cosmic Cube)
  | 'gadget'         // Equipment (Utility Belt, Web Shooters, Iron Man Armor)
  | 'vehicle'        // Transport (Batmobile, Quinjet, Fantasticar)
  | 'weapon'         // Weapons (Mjolnir, Captain America Shield, Green Lantern Ring)
  | 'franchise'      // IP umbrella (Spider-Verse, Batman Family)
  | 'creator'        // Artists, writers (Kirby, Miller, Moore)
  | 'event'          // Crossover events (Crisis, Secret Wars)
  | 'arc';           // Story arcs (Dark Phoenix Saga, Death of Superman)

// Legacy alias for backward compatibility
export type CharacterExposureType = 'hero' | 'villain' | 'antihero' | 'henchman';

export type ExposureStatus =
  | 'DECLARED'  // Exists in canon, not priced yet
  | 'ACTIVE'    // Priced and allowed to surface in UI
  | 'RETIRED';  // Historical, frozen, no longer tradeable

// ============================================================================
// COVERAGE TIERS (Phase 1 - Canon Enforcement Directive)
// Computed from component count, NOT stored. Determines UI/derivative eligibility.
// ============================================================================

/**
 * Coverage tier is COMPUTED from component count.
 * It determines:
 * - Whether the exposure can be shown in UI
 * - Whether derivatives can be created against it
 * - What warning badges to display
 */
export type CoverageTier =
  | 'INVALID'    // 0 components - NEVER show, NEVER allow derivatives
  | 'THIN'       // 1-2 components - Show with warning, NO derivatives
  | 'EMERGING'   // 3-4 components - Show, NO derivatives
  | 'STABLE'     // 5-9 components - Show, Futures ONLY
  | 'ROBUST';    // 10+ components - Show, ALL derivatives allowed

/**
 * Coverage tier thresholds - these are hard-coded, NOT configurable.
 * Per Canon Enforcement Directive: implement in code, not config.
 */
export const COVERAGE_THRESHOLDS = {
  INVALID: { min: 0, max: 0 },
  THIN: { min: 1, max: 2 },
  EMERGING: { min: 3, max: 4 },
  STABLE: { min: 5, max: 9 },
  ROBUST: { min: 10, max: Infinity }
} as const;

/**
 * Derivative eligibility per coverage tier
 */
export const DERIVATIVE_ELIGIBILITY: Record<CoverageTier, {
  futures: boolean;
  covered_calls: boolean;
  naked_options: boolean;
  variance_swaps: boolean;
  leveraged_etfs: boolean;
}> = {
  INVALID: { futures: false, covered_calls: false, naked_options: false, variance_swaps: false, leveraged_etfs: false },
  THIN: { futures: false, covered_calls: false, naked_options: false, variance_swaps: false, leveraged_etfs: false },
  EMERGING: { futures: false, covered_calls: false, naked_options: false, variance_swaps: false, leveraged_etfs: false },
  STABLE: { futures: true, covered_calls: false, naked_options: false, variance_swaps: false, leveraged_etfs: false },
  ROBUST: { futures: true, covered_calls: true, naked_options: false, variance_swaps: false, leveraged_etfs: false }
};

/**
 * Compute coverage tier from component count.
 * This is the ONLY way to determine tier - never store it.
 */
export function computeCoverageTier(componentCount: number): CoverageTier {
  if (componentCount === 0) return 'INVALID';
  if (componentCount <= 2) return 'THIN';
  if (componentCount <= 4) return 'EMERGING';
  if (componentCount <= 9) return 'STABLE';
  return 'ROBUST';
}

/**
 * Check if an exposure can be shown in UI
 */
export function canShowInUI(componentCount: number): boolean {
  return componentCount > 0;
}

/**
 * Check if an exposure can have derivatives created against it
 */
export function canHaveDerivatives(componentCount: number, derivativeType: 'futures' | 'covered_calls' | 'naked_options' | 'variance_swaps' | 'leveraged_etfs'): boolean {
  const tier = computeCoverageTier(componentCount);
  return DERIVATIVE_ELIGIBILITY[tier][derivativeType];
}

/**
 * Get UI badge info for coverage tier
 */
export function getCoverageBadge(tier: CoverageTier): { label: string; color: string; warning: boolean } {
  switch (tier) {
    case 'INVALID':
      return { label: 'INVALID', color: '#dc2626', warning: true };
    case 'THIN':
      return { label: 'THIN', color: '#f59e0b', warning: true };
    case 'EMERGING':
      return { label: 'EMERGING', color: '#eab308', warning: false };
    case 'STABLE':
      return { label: 'STABLE', color: '#22c55e', warning: false };
    case 'ROBUST':
      return { label: 'ROBUST', color: '#10b981', warning: false };
  }
}

// ============================================================================
// ORACLE CONFIDENCE SCORING (Phase 5 - Canon Enforcement Directive)
// ============================================================================

/**
 * Confidence factors for exposure valuation
 * Each factor contributes to the overall confidence score (0-100)
 */
export interface ConfidenceFactors {
  component_count_score: number;     // Based on tier: ROBUST=100, STABLE=70, EMERGING=40, THIN=20, INVALID=0
  price_dispersion_score: number;    // 100 = low dispersion, 0 = high dispersion (coefficient of variation)
  freshness_score: number;           // 100 = updated today, decays by 10/day
  liquidity_score: number;           // From valuation snapshot (0-100)
}

/**
 * Overall confidence rating based on weighted average of factors
 */
export type ConfidenceRating = 
  | 'ORACLE_LOCKED'   // 90-100: Highly reliable, authoritative pricing
  | 'HIGH_CONFIDENCE' // 70-89: Reliable, minor uncertainty
  | 'MODERATE'        // 50-69: Usable but monitor closely  
  | 'LOW_CONFIDENCE'  // 30-49: Use with caution, alerts active
  | 'UNRELIABLE';     // 0-29: Do not trade, suspended

export interface ExposureConfidence {
  exposure_id: string;
  overall_score: number;             // 0-100 weighted average
  rating: ConfidenceRating;
  factors: ConfidenceFactors;
  alerts: ConfidenceAlert[];
  last_updated: string;
}

export interface ConfidenceAlert {
  type: 'coverage_regression' | 'valuation_cliff' | 'staleness' | 'high_dispersion' | 'liquidity_drain';
  severity: 'warning' | 'critical';
  message: string;
  threshold_breached: number;
  current_value: number;
}

/**
 * Compute confidence score from factors
 */
export function computeConfidenceScore(factors: ConfidenceFactors): number {
  // Weights: component count = 40%, dispersion = 25%, freshness = 20%, liquidity = 15%
  return Math.round(
    factors.component_count_score * 0.40 +
    factors.price_dispersion_score * 0.25 +
    factors.freshness_score * 0.20 +
    factors.liquidity_score * 0.15
  );
}

/**
 * Get confidence rating from score
 */
export function getConfidenceRating(score: number): ConfidenceRating {
  if (score >= 90) return 'ORACLE_LOCKED';
  if (score >= 70) return 'HIGH_CONFIDENCE';
  if (score >= 50) return 'MODERATE';
  if (score >= 30) return 'LOW_CONFIDENCE';
  return 'UNRELIABLE';
}

/**
 * Confidence rating colors for UI
 */
export const CONFIDENCE_COLORS: Record<ConfidenceRating, string> = {
  'ORACLE_LOCKED': '#10b981',   // Green - locked and authoritative
  'HIGH_CONFIDENCE': '#22c55e', // Light green
  'MODERATE': '#eab308',        // Yellow  
  'LOW_CONFIDENCE': '#f59e0b',  // Orange
  'UNRELIABLE': '#dc2626'       // Red
};

export type ExposureUniverse =
  | 'Marvel'
  | 'DC'
  | 'Independent'
  | 'Other';

export interface ExposureDefinition {
  id: string;
  exposure_type: ExposureType;
  canonical_name: string;
  universe: ExposureUniverse;
  description: string;
  canonical_source: string;
  status: ExposureStatus;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// EXPOSURE COMPONENT TYPES
// ============================================================================

export type ComponentType =
  | 'comic_issue'
  | 'creator'
  | 'team_member'
  | 'story_arc'
  | 'media_adaptation'
  | 'licensing_stream';

export interface ExposureComponent {
  id: string;
  exposure_id: string;
  component_type: ComponentType;
  component_ref: string;  // UUID reference to the underlying asset
  weight: number;         // 0-1, contribution to exposure value
  rationale: string;      // Why this component matters
  created_at: string;
}

// ============================================================================
// EXPOSURE VALUATION
// ============================================================================

/**
 * EXPOSURE SEMANTICS INVARIANT:
 * 
 * Exposures are claims, not assets. They never price themselves.
 * 
 * CLAIM-SPACE: What the exposure defines (components, weights, references)
 * USD-SPACE: What the valuation oracle derives (aggregate_value_usd)
 * 
 * Valuation snapshots store:
 * 1. Component price inputs (received from external oracle)
 * 2. Derived aggregate value (computed from inputs × weights)
 * 3. Price source reference (oracle snapshot tick)
 * 
 * The exposure itself NEVER computes or stores prices.
 * All USD values are derived from externally resolved component prices.
 */

/**
 * Individual component price input from oracle
 */
export interface ComponentPriceInput {
  component_id: string;
  component_ref: string;
  weight: number;
  oracle_price_usd: number;
  weighted_value_usd: number;
  price_source: 'price_history' | 'oracle_snapshot' | 'hammer_resolved';
  price_date: string;
}

/**
 * Valuation snapshot for an exposure.
 * 
 * INVARIANT: aggregate_value_usd is DERIVED from component_price_inputs.
 * The exposure layer receives prices; it never computes them.
 */
export interface ExposureValuationSnapshot {
  id: string;
  exposure_id: string;
  valuation_date: string;
  
  /**
   * DERIVED value: sum of (component_weight × oracle_price)
   * This is NOT an intrinsic exposure property.
   */
  aggregate_value_usd: number;
  
  /**
   * Component-level price inputs from oracle.
   * Stored for audit trail and replay.
   */
  component_price_inputs: ComponentPriceInput[];
  
  /**
   * Reference to the oracle tick that provided prices.
   * Required for deterministic replay.
   */
  price_source_tick: number;
  
  volatility: number | null;
  liquidity_score: number | null;
  component_count: number;
  price_dispersion: number | null;
  
  created_at: string;
}

/**
 * @deprecated Use aggregate_value_usd instead of total_value
 * Legacy alias for backward compatibility during migration.
 */
export interface LegacyExposureValuationSnapshot {
  id: string;
  exposure_id: string;
  valuation_date: string;
  total_value: number;
  volatility: number | null;
  liquidity_score: number | null;
  created_at: string;
}

// ============================================================================
// ASSET TYPE DECLARATION CONTRACT
// ============================================================================

/**
 * Every asset type must ship with a declaration object.
 * This is the contract that prevents placeholder assets.
 */
export interface AssetTypeDeclaration {
  asset_type: string;
  derivation_axis: DerivationAxis;

  base_price_source:
    | 'price_history'
    | 'oracle_index'
    | 'hammer_projection'
    | 'royalty_cashflow'
    | 'exposure_valuation';

  valuation_method:
    | 'last_trade'
    | 'weighted_average'
    | 'discounted_cashflow'
    | 'volatility_weighted'
    | 'composite_index';

  decay_model:
    | 'none'
    | 'time_decay'
    | 'liquidity_decay'
    | 'event_decay'
    | 'popularity_decay';

  eligibility_requirements: {
    required_tables: string[];
    required_fields: string[];
    minimum_records?: number;
  };

  exposure_dependency?: {
    requires_exposure_layer: boolean;
    exposure_type?: ExposureType;
  };
}

// ============================================================================
// VALIDATION RESULT
// ============================================================================

export interface AssetValidationResult {
  valid: boolean;
  asset_type: string;
  status: 'IMPLEMENTED' | 'DECLARED_BUT_UNIMPLEMENTED' | 'INVALID';
  errors: string[];
  warnings: string[];
}

// ============================================================================
// EXPOSURE WITH COMPONENTS (Joined View)
// ============================================================================

/**
 * Complete exposure view with components and latest valuation.
 * 
 * CLAIM-SPACE: components, total_weight, component_count
 * USD-SPACE: latest_valuation (derived from oracle)
 */
export interface ExposureWithComponents extends ExposureDefinition {
  components: ExposureComponent[];
  total_weight: number;
  component_count: number;
  
  /**
   * Latest valuation snapshot from oracle.
   * Contains aggregate_value_usd (derived) + component_price_inputs.
   */
  latest_valuation?: ExposureValuationSnapshot;
  
  /**
   * @deprecated Legacy field for migration compatibility.
   * Use latest_valuation.aggregate_value_usd instead.
   */
  legacy_valuation?: LegacyExposureValuationSnapshot;
}

// ============================================================================
// CONSTANTS
// ============================================================================

export const EXPOSURE_TYPES: ExposureType[] = [
  'hero',
  'villain',
  'antihero',
  'henchman',
  'team',
  'villain_team',
  'pet',
  'location',
  'stronghold',
  'artifact',
  'gadget',
  'vehicle',
  'weapon',
  'franchise',
  'creator',
  'event',
  'arc'
];

export const DERIVATION_AXES: DerivationAxis[] = [
  'DIRECT_OWNERSHIP',
  'AGGREGATED_OWNERSHIP',
  'TEMPORAL_PROJECTION',
  'CASHFLOW_RIGHT'
];

export const COMPONENT_TYPES: ComponentType[] = [
  'comic_issue',
  'creator',
  'team_member',
  'story_arc',
  'media_adaptation',
  'licensing_stream'
];

// ============================================================================
// IMPACT SCALING TYPES (Section 11 - Post-Exposure, Post-Price)
// ============================================================================

/**
 * IMPACT SCALING INVARIANT:
 * "Confidence, dominance, and attenuation scale impact, not price."
 * 
 * These types define how much a value MATTERS, never what it is WORTH.
 * All scalers operate AFTER pricing and AFTER exposure aggregation.
 */

/**
 * Regime states that affect execution, not valuation.
 * Maps to market liquidity conditions.
 */
export type RegimeState = 'DEEP' | 'NORMAL' | 'THIN' | 'STRESSED' | 'LOCKED';

/**
 * Impact-scaled value structure.
 * base_value_usd comes from exposure aggregate (oracle-sourced).
 * All other fields are post-hoc scaling factors.
 */
export interface ImpactScaledValue {
  base_value_usd: number;        // From exposure aggregate (oracle-sourced)
  confidence: number;            // Oracle reliability [0,1]
  dominance: number;             // Portfolio share [0,1]
  regime_attenuation: number;    // Current regime factor (0, ∞)
  effective_impact: number;      // base × confidence × dominance × attenuation
  computation_tick: number;      // When this was computed
}

/**
 * Confidence degradation sources.
 * Each source independently degrades the overall confidence score.
 */
export interface ConfidenceDegradation {
  stale_price_penalty: number;     // Penalty for time since last oracle update
  sparse_component_penalty: number; // Penalty for few data points
  high_volatility_penalty: number;  // Penalty for unstable price history
  data_gap_penalty: number;         // Penalty for missing price periods
}

/**
 * Regime attenuation factors.
 * Applied multiplicatively to base impact.
 */
export interface RegimeAttenuationFactors {
  execution_probability: number;   // Likelihood of fill [0,1]
  time_to_clear_multiplier: number; // Delay factor (1 = normal)
  spread_widening: number;          // Additional spread (bps)
  queue_priority: number;           // Order processing priority [0,1]
}

/**
 * Compute effective impact from components.
 * This is a pure function - no side effects, no price modification.
 */
export function computeEffectiveImpact(
  baseValueUsd: number,
  confidence: number,
  dominance: number,
  regimeAttenuation: number
): number {
  return baseValueUsd * confidence * dominance * regimeAttenuation;
}

/**
 * Regime state to attenuation factor mapping.
 * Higher attenuation = more dampening of impact.
 */
export const REGIME_ATTENUATION_MAP: Record<RegimeState, number> = {
  DEEP: 1.0,      // Full liquidity, no attenuation
  NORMAL: 1.0,    // Normal conditions
  THIN: 0.8,      // Reduced liquidity, 20% attenuation
  STRESSED: 0.5,  // Stressed market, 50% attenuation
  LOCKED: 0.0     // Market locked, zero impact (no trading)
};
