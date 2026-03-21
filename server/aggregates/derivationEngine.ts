/**
 * DUAL-DOMAIN DERIVATION ENGINE
 * 
 * Phase 4: Locked derivation math for aggregates.
 * 
 * Invariants:
 * - canonical_index_tsp is IMMUNE to liquidity, slippage, panic
 * - trading_index_price is SENSITIVE to execution reality
 * - Both are ALWAYS returned together
 * - UI chooses explicitly which to display
 * 
 * No shortcuts. No overrides.
 */

import {
  CanonicalAggregate,
  AggregateComponent,
  DualDomainValue,
  AggregateDerivationResult,
  FundFriction,
  AGGREGATE_INVARIANTS,
} from './types';

export function deriveAggregateValue(
  aggregate: CanonicalAggregate,
  currentTick: number
): AggregateDerivationResult {
  const warnings: string[] = [];
  const components = aggregate.composition;

  if (components.length === 0) {
    return {
      aggregate_id: aggregate.id,
      values: {
        canonical: null,
        trading: null,
        derived_at_tick: currentTick,
        component_count: 0,
        valid_component_count: 0,
      },
      components: [],
      derivation_method: 'SUM_WEIGHTED',
      warnings: ['No components in aggregate'],
    };
  }

  let canonicalSum = 0;
  let tradingSum = 0;
  let validCanonicalCount = 0;
  let validTradingCount = 0;
  let totalWeight = 0;

  for (const component of components) {
    totalWeight += component.weight;

    if (component.canonical_tsp !== null) {
      canonicalSum += component.canonical_tsp * component.weight;
      validCanonicalCount++;
    } else {
      warnings.push(`Component ${component.symbol} missing canonical_tsp`);
    }

    if (component.trading_price !== null) {
      tradingSum += component.trading_price * component.weight;
      validTradingCount++;
    } else {
      warnings.push(`Component ${component.symbol} missing trading_price`);
    }
  }

  const normalizedCanonical = totalWeight > 0 ? canonicalSum / totalWeight : null;
  const normalizedTrading = totalWeight > 0 ? tradingSum / totalWeight : null;

  let finalCanonical = validCanonicalCount > 0 ? normalizedCanonical : null;
  let finalTrading = validTradingCount > 0 ? normalizedTrading : null;

  if (aggregate.friction && finalTrading !== null) {
    finalTrading = applyFundFriction(finalTrading, aggregate.friction, currentTick);
  }

  return {
    aggregate_id: aggregate.id,
    values: {
      canonical: finalCanonical !== null ? Math.round(finalCanonical * 100) / 100 : null,
      trading: finalTrading !== null ? Math.round(finalTrading * 100) / 100 : null,
      derived_at_tick: currentTick,
      component_count: components.length,
      valid_component_count: Math.max(validCanonicalCount, validTradingCount),
    },
    components,
    derivation_method: 'SUM_WEIGHTED',
    warnings,
  };
}

function applyFundFriction(
  rawValue: number,
  friction: FundFriction,
  currentTick: number
): number {
  const managementFeeMultiplier = 1 - (friction.management_fee_bps / 10000);
  const expenseMultiplier = 1 - (friction.expense_ratio_bps / 10000);
  const trackingErrorMultiplier = 1 + ((Math.random() - 0.5) * 2 * friction.tracking_error_bps / 10000);
  
  return rawValue * managementFeeMultiplier * expenseMultiplier * trackingErrorMultiplier;
}

export function validateAggregateInvariants(aggregate: CanonicalAggregate): string[] {
  const violations: string[] = [];

  if ((aggregate as any).decay !== undefined) {
    violations.push(AGGREGATE_INVARIANTS.NO_OWN_DECAY);
  }

  if ((aggregate as any).volatility !== undefined) {
    violations.push(AGGREGATE_INVARIANTS.NO_OWN_VOLATILITY);
  }

  if ((aggregate as any).wall_clock !== undefined || (aggregate as any).timestamp !== undefined) {
    violations.push(AGGREGATE_INVARIANTS.NO_WALL_CLOCK);
  }

  if ((aggregate as any).regime !== undefined) {
    violations.push(AGGREGATE_INVARIANTS.NO_OWN_REGIME);
  }

  return violations;
}

export function computeWeights(
  components: Array<{ asset_id: string; symbol: string; market_cap?: number; price?: number }>,
  scheme: 'EQUAL' | 'MARKET_CAP' | 'PRICE' | 'CUSTOM'
): AggregateComponent[] {
  const n = components.length;

  switch (scheme) {
    case 'EQUAL':
      return components.map(c => ({
        asset_id: c.asset_id,
        symbol: c.symbol,
        weight: 1 / n,
        canonical_tsp: null,
        trading_price: null,
      }));

    case 'MARKET_CAP':
      const totalMarketCap = components.reduce((sum, c) => sum + (c.market_cap || 0), 0);
      return components.map(c => ({
        asset_id: c.asset_id,
        symbol: c.symbol,
        weight: totalMarketCap > 0 ? (c.market_cap || 0) / totalMarketCap : 1 / n,
        canonical_tsp: null,
        trading_price: null,
      }));

    case 'PRICE':
      const totalPrice = components.reduce((sum, c) => sum + (c.price || 0), 0);
      return components.map(c => ({
        asset_id: c.asset_id,
        symbol: c.symbol,
        weight: totalPrice > 0 ? (c.price || 0) / totalPrice : 1 / n,
        canonical_tsp: null,
        trading_price: null,
      }));

    case 'CUSTOM':
    default:
      return components.map(c => ({
        asset_id: c.asset_id,
        symbol: c.symbol,
        weight: 1 / n,
        canonical_tsp: null,
        trading_price: null,
      }));
  }
}

export function shouldRebalance(aggregate: CanonicalAggregate, currentTick: number): boolean {
  return currentTick >= aggregate.rebalance_rules.next_rebalance_tick;
}
