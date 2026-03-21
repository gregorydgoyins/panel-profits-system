/**
 * LIVE INDICES
 * 
 * IDX-TEST-CORE is a live aggregate index created to observe player 
 * interaction with indices under real market conditions. Its constituents 
 * and weights are intentionally arbitrary but stable. The index is governed 
 * identically to future canonical indices but carries no declared 
 * representational intent.
 * 
 * INVARIANT: IDX-TEST-CORE will never be retroactively reinterpreted 
 * or rebalanced to "fix" outcomes. If it becomes embarrassing later, 
 * that's data—not a bug.
 */

import { computeWeights } from './derivationEngine.mjs';

const CORE_CREATION_TICK = 1000;

const IDX_TEST_CORE_CONSTITUENTS = [
  { asset_id: 'core-eq-001', symbol: 'ASM-1962-15', price: 245.50, market_cap: 4200000, type: 'EQUITY' },
  { asset_id: 'core-eq-002', symbol: 'FF-1961-01', price: 892.00, market_cap: 12500000, type: 'EQUITY' },
  { asset_id: 'core-eq-003', symbol: 'XMN-1963-01', price: 1250.00, market_cap: 18000000, type: 'EQUITY' },
  { asset_id: 'core-eq-004', symbol: 'DET-1962-27', price: 78.25, market_cap: 950000, type: 'EQUITY' },
  { asset_id: 'core-eq-005', symbol: 'JIM-1961-01', price: 425.00, market_cap: 6800000, type: 'EQUITY' },
  { asset_id: 'core-eq-006', symbol: 'TOS-1964-57', price: 156.75, market_cap: 2100000, type: 'EQUITY' },
  { asset_id: 'core-eq-007', symbol: 'AVG-1963-04', price: 567.00, market_cap: 8900000, type: 'EQUITY' },
  { asset_id: 'core-team-001', symbol: 'TEAM-XMEN', price: 2450.00, market_cap: 45000000, type: 'COMPOSITE' },
  { asset_id: 'core-eq-008', symbol: 'SWP-1963-01', price: 312.50, market_cap: 4800000, type: 'EQUITY' },
  { asset_id: 'core-idx-001', symbol: 'IDX-VILLAIN', price: 890.00, market_cap: 15000000, type: 'INDEX' },
  { asset_id: 'core-eq-009', symbol: 'HLK-1962-01', price: 675.00, market_cap: 9500000, type: 'EQUITY' },
  { asset_id: 'core-eq-010', symbol: 'SGT-1963-01', price: 198.25, market_cap: 2800000, type: 'EQUITY' },
];

const FROZEN_WEIGHTS = [
  0.082,
  0.095,
  0.138,
  0.042,
  0.078,
  0.055,
  0.088,
  0.145,
  0.068,
  0.112,
  0.062,
  0.035,
];

export function createIdxTestCore() {
  const components = IDX_TEST_CORE_CONSTITUENTS.map((c, i) => {
    const tradingMultiplier = 0.97 + (i * 0.004);
    
    return {
      ...c,
      weight: FROZEN_WEIGHTS[i],
      canonical_tsp: c.price,
      trading_price: c.price * tradingMultiplier,
    };
  });

  return {
    id: 'IDX-TEST-CORE',
    symbol: 'CORE',
    name: 'Test Core Index',
    type: 'INDEX',
    display_unit: 'INDEX',
    composition: components,
    canonical_value_tsp: null,
    trading_value: null,
    weight_scheme: 'CUSTOM',
    intent: 'OBSERVATIONAL',
    rebalance_rules: {
      frequency: 'GOVERNANCE_ONLY',
      threshold_drift_pct: null,
      last_rebalance_tick: CORE_CREATION_TICK,
      next_rebalance_tick: null,
    },
    governance: {
      composition_locked: true,
      requires_approval_for_change: true,
      min_component_count: 10,
      max_component_count: 15,
      immutable_until_governance_vote: true,
    },
    metadata: {
      provisional: true,
      representational_intent: null,
      charter: 'IDX-TEST-CORE is a live aggregate index created to observe player interaction with indices under real market conditions. Its constituents and weights are intentionally arbitrary but stable. The index is governed identically to future canonical indices but carries no declared representational intent.',
    },
    created_at_tick: CORE_CREATION_TICK,
    last_derived_tick: CORE_CREATION_TICK,
    frozen_at_tick: CORE_CREATION_TICK,
  };
}

export function getLiveIndices() {
  return [createIdxTestCore()];
}

export const LIVE_INDEX_INVARIANTS = {
  NEVER_REINTERPRET: 'IDX-TEST-CORE will never be retroactively reinterpreted',
  NEVER_REBALANCE_TO_FIX: 'IDX-TEST-CORE will never be rebalanced to fix outcomes',
  STABILITY_OVER_CORRECTNESS: 'Stability is more important than correctness',
  EMBARRASSMENT_IS_DATA: 'If it becomes embarrassing later, that is data not a bug',
};
