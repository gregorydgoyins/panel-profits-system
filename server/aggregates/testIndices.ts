/**
 * TEST INDICES (Phase 3)
 * 
 * These exist ONLY to prove:
 * - weighting works correctly
 * - dual-domain derivation works correctly
 * - domain separation works correctly
 * - UI correctness
 * 
 * No lore. No meaning. Pure mechanics.
 * If these don't work perfectly, CE50 will never.
 */

import {
  CanonicalAggregate,
  AggregateComponent,
  WeightScheme,
} from './types';
import { deriveAggregateValue, computeWeights } from './derivationEngine';

const BASE_TICK = 1000;

export function createTestEquity10(): CanonicalAggregate {
  const components = computeWeights(
    [
      { asset_id: 'test-eq-1', symbol: 'TEST-EQ-1', price: 100 },
      { asset_id: 'test-eq-2', symbol: 'TEST-EQ-2', price: 150 },
      { asset_id: 'test-eq-3', symbol: 'TEST-EQ-3', price: 200 },
      { asset_id: 'test-eq-4', symbol: 'TEST-EQ-4', price: 75 },
      { asset_id: 'test-eq-5', symbol: 'TEST-EQ-5', price: 125 },
      { asset_id: 'test-eq-6', symbol: 'TEST-EQ-6', price: 180 },
      { asset_id: 'test-eq-7', symbol: 'TEST-EQ-7', price: 90 },
      { asset_id: 'test-eq-8', symbol: 'TEST-EQ-8', price: 110 },
      { asset_id: 'test-eq-9', symbol: 'TEST-EQ-9', price: 160 },
      { asset_id: 'test-eq-10', symbol: 'TEST-EQ-10', price: 140 },
    ],
    'EQUAL'
  );

  components.forEach((c, i) => {
    c.canonical_tsp = 100 + (i * 10);
    c.trading_price = c.canonical_tsp * (0.98 + Math.random() * 0.04);
  });

  return {
    id: 'TEST-EQUITY-10',
    symbol: 'TE10',
    name: 'Test Equity Index (10 components)',
    type: 'INDEX',
    composition: components,
    canonical_value_tsp: null,
    trading_value: null,
    weight_scheme: 'EQUAL',
    rebalance_rules: {
      frequency: 'DAILY',
      threshold_drift_pct: 5,
      last_rebalance_tick: BASE_TICK,
      next_rebalance_tick: BASE_TICK + 1440,
    },
    governance: {
      composition_locked: false,
      requires_approval_for_change: false,
      min_component_count: 5,
      max_component_count: 20,
    },
    created_at_tick: BASE_TICK,
    last_derived_tick: BASE_TICK,
  };
}

export function createTestTeam5(): CanonicalAggregate {
  const components = computeWeights(
    [
      { asset_id: 'test-team-1', symbol: 'TEST-TEAM-1', market_cap: 1000000 },
      { asset_id: 'test-team-2', symbol: 'TEST-TEAM-2', market_cap: 2500000 },
      { asset_id: 'test-team-3', symbol: 'TEST-TEAM-3', market_cap: 500000 },
      { asset_id: 'test-team-4', symbol: 'TEST-TEAM-4', market_cap: 1500000 },
      { asset_id: 'test-team-5', symbol: 'TEST-TEAM-5', market_cap: 800000 },
    ],
    'MARKET_CAP'
  );

  components.forEach((c, i) => {
    c.canonical_tsp = 50 + (i * 25);
    c.trading_price = c.canonical_tsp * (0.97 + Math.random() * 0.06);
  });

  return {
    id: 'TEST-TEAM-5',
    symbol: 'TT5',
    name: 'Test Team Index (5 components, market-cap weighted)',
    type: 'INDEX',
    composition: components,
    canonical_value_tsp: null,
    trading_value: null,
    weight_scheme: 'MARKET_CAP',
    rebalance_rules: {
      frequency: 'WEEKLY',
      threshold_drift_pct: 10,
      last_rebalance_tick: BASE_TICK,
      next_rebalance_tick: BASE_TICK + 10080,
    },
    governance: {
      composition_locked: false,
      requires_approval_for_change: true,
      min_component_count: 3,
      max_component_count: 10,
    },
    created_at_tick: BASE_TICK,
    last_derived_tick: BASE_TICK,
  };
}

export function createTestMixed7(): CanonicalAggregate {
  const components = computeWeights(
    [
      { asset_id: 'test-mix-1', symbol: 'TEST-MIX-1', price: 500 },
      { asset_id: 'test-mix-2', symbol: 'TEST-MIX-2', price: 250 },
      { asset_id: 'test-mix-3', symbol: 'TEST-MIX-3', price: 750 },
      { asset_id: 'test-mix-4', symbol: 'TEST-MIX-4', price: 100 },
      { asset_id: 'test-mix-5', symbol: 'TEST-MIX-5', price: 400 },
      { asset_id: 'test-mix-6', symbol: 'TEST-MIX-6', price: 300 },
      { asset_id: 'test-mix-7', symbol: 'TEST-MIX-7', price: 200 },
    ],
    'PRICE'
  );

  components.forEach((c, i) => {
    c.canonical_tsp = 200 + (i * 50);
    c.trading_price = c.canonical_tsp * (0.95 + Math.random() * 0.10);
  });

  return {
    id: 'TEST-MIXED-7',
    symbol: 'TM7',
    name: 'Test Mixed Index (7 components, price-weighted)',
    type: 'INDEX',
    composition: components,
    canonical_value_tsp: null,
    trading_value: null,
    weight_scheme: 'PRICE',
    rebalance_rules: {
      frequency: 'MONTHLY',
      threshold_drift_pct: 15,
      last_rebalance_tick: BASE_TICK,
      next_rebalance_tick: BASE_TICK + 43200,
    },
    governance: {
      composition_locked: true,
      requires_approval_for_change: true,
      min_component_count: 5,
      max_component_count: 15,
    },
    created_at_tick: BASE_TICK,
    last_derived_tick: BASE_TICK,
  };
}

export function createTestFund(baseIndex: CanonicalAggregate): CanonicalAggregate {
  return {
    ...baseIndex,
    id: `FUND-${baseIndex.id}`,
    symbol: `F${baseIndex.symbol}`,
    name: `${baseIndex.name} Fund`,
    type: 'FUND',
    friction: {
      management_fee_bps: 75,
      expense_ratio_bps: 25,
      rebalance_lag_ticks: 60,
      tracking_error_bps: 15,
    },
  };
}

export function getAllTestAggregates(): CanonicalAggregate[] {
  const equity10 = createTestEquity10();
  const team5 = createTestTeam5();
  const mixed7 = createTestMixed7();
  
  return [
    equity10,
    team5,
    mixed7,
    createTestFund(equity10),
    createTestFund(team5),
    createTestFund(mixed7),
  ];
}

export function runTestSuite(currentTick: number): {
  passed: boolean;
  results: Array<{
    aggregate_id: string;
    canonical: number | null;
    trading: number | null;
    domain_separation_ok: boolean;
    derivation_ok: boolean;
    warnings: string[];
  }>;
} {
  const aggregates = getAllTestAggregates();
  const results: Array<{
    aggregate_id: string;
    canonical: number | null;
    trading: number | null;
    domain_separation_ok: boolean;
    derivation_ok: boolean;
    warnings: string[];
  }> = [];

  let allPassed = true;

  for (const aggregate of aggregates) {
    const derivation = deriveAggregateValue(aggregate, currentTick);
    
    const domainSeparationOk = 
      derivation.values.canonical !== derivation.values.trading ||
      (derivation.values.canonical === null && derivation.values.trading === null);
    
    const derivationOk = 
      derivation.values.valid_component_count > 0 &&
      derivation.values.canonical !== null;

    if (!domainSeparationOk || !derivationOk) {
      allPassed = false;
    }

    results.push({
      aggregate_id: aggregate.id,
      canonical: derivation.values.canonical,
      trading: derivation.values.trading,
      domain_separation_ok: domainSeparationOk,
      derivation_ok: derivationOk,
      warnings: derivation.warnings,
    });
  }

  return { passed: allPassed, results };
}
