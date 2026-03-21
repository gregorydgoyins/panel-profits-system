/**
 * CANONICAL AGGREGATE ABSTRACTION
 * 
 * Core invariant: "Aggregates Are Not Assets"
 * An aggregate NEVER introduces new price physics.
 * It ONLY composes existing ones.
 */

export const AGGREGATE_INVARIANTS = {
  NO_OWN_DECAY: 'Aggregates may not define decay',
  NO_OWN_VOLATILITY: 'Aggregates may not compute volatility',
  NO_WALL_CLOCK: 'Aggregates may not reference wall-clock time',
  NO_OWN_REGIME: 'Aggregates inherit regime from constituents',
  CANONICAL_IMMUTABLE: 'Canonical values cannot depend on trading prices',
  TRADING_NO_MUTATION: 'Trading values cannot mutate canonical state',
};
