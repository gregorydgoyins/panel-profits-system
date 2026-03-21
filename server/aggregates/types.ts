/**
 * CANONICAL AGGREGATE ABSTRACTION
 * 
 * Core invariant: "Aggregates Are Not Assets"
 * An aggregate NEVER introduces new price physics.
 * It ONLY composes existing ones.
 * 
 * Definition:
 * - NOT OBSERVED (no direct market observation)
 * - NOT MODELED (no DCF, no decay of its own)
 * - DECLARED COMPOSITION + DERIVED VALUE
 * 
 * Time, decay, regime, volatility all come from constituents.
 */

export type AggregateType = 'INDEX' | 'FUND' | 'ETF';
export type PriceDomain = 'CANONICAL' | 'TRADING';
export type WeightScheme = 'EQUAL' | 'MARKET_CAP' | 'PRICE' | 'CUSTOM';
export type RebalanceFrequency = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'ANNUAL' | 'NEVER';

export interface AggregateComponent {
  asset_id: string;
  symbol: string;
  weight: number;
  canonical_tsp: number | null;
  trading_price: number | null;
}

export interface RebalanceRules {
  frequency: RebalanceFrequency;
  threshold_drift_pct: number;
  last_rebalance_tick: number;
  next_rebalance_tick: number;
}

export interface FundFriction {
  management_fee_bps: number;
  expense_ratio_bps: number;
  rebalance_lag_ticks: number;
  tracking_error_bps: number;
}

export interface GovernanceRules {
  composition_locked: boolean;
  requires_approval_for_change: boolean;
  min_component_count: number;
  max_component_count: number;
}

export interface CanonicalAggregate {
  id: string;
  symbol: string;
  name: string;
  type: AggregateType;
  
  composition: AggregateComponent[];
  
  canonical_value_tsp: number | null;
  trading_value: number | null;
  
  weight_scheme: WeightScheme;
  rebalance_rules: RebalanceRules;
  governance: GovernanceRules;
  
  friction?: FundFriction;
  
  created_at_tick: number;
  last_derived_tick: number;
}

export interface DualDomainValue {
  canonical: number | null;
  trading: number | null;
  derived_at_tick: number;
  component_count: number;
  valid_component_count: number;
}

export interface AggregateDerivationResult {
  aggregate_id: string;
  values: DualDomainValue;
  components: AggregateComponent[];
  derivation_method: 'SUM_WEIGHTED' | 'MEAN_WEIGHTED';
  warnings: string[];
}

export const AGGREGATE_INVARIANTS = {
  NO_OWN_DECAY: 'Aggregates may not define decay',
  NO_OWN_VOLATILITY: 'Aggregates may not compute volatility',
  NO_WALL_CLOCK: 'Aggregates may not reference wall-clock time',
  NO_OWN_REGIME: 'Aggregates inherit regime from constituents',
  CANONICAL_IMMUTABLE: 'Canonical values cannot depend on trading prices',
  TRADING_NO_MUTATION: 'Trading values cannot mutate canonical state',
} as const;
