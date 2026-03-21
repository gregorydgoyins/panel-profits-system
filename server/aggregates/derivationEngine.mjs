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
 * - NO wall-clock time (Date.now) - only tick-based time
 * - NO Math.random() - deterministic replay required
 */

import { AGGREGATE_INVARIANTS } from './types.mjs';

function deterministicHash(str, tick) {
  let hash = 0;
  const combined = `${str}:${tick}`;
  for (let i = 0; i < combined.length; i++) {
    const char = combined.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return ((hash % 10000) / 10000);
}

export function deriveAggregateValue(aggregate, currentTick) {
  const warnings = [];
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
    finalTrading = applyFundFriction(
      finalTrading, 
      aggregate.friction, 
      aggregate.id,
      currentTick,
      aggregate.rebalance_rules?.last_rebalance_tick || 0,
      aggregate.created_at_tick || 0
    );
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

function applyFundFriction(rawValue, friction, aggregateId, currentTick, lastRebalanceTick, createdAtTick = 0) {
  const ticksSinceCreation = currentTick - createdAtTick;
  const ticksPerYear = 525600;
  
  const annualizedFeeDecay = Math.pow(1 - (friction.management_fee_bps / 10000), ticksSinceCreation / ticksPerYear);
  const expenseDecay = Math.pow(1 - (friction.expense_ratio_bps / 10000), ticksSinceCreation / ticksPerYear);
  
  const trackingErrorSeed = deterministicHash(aggregateId, currentTick);
  const trackingErrorMultiplier = 1 + ((trackingErrorSeed - 0.5) * 2 * friction.tracking_error_bps / 10000);
  
  const ticksSinceRebalance = currentTick - lastRebalanceTick;
  const rebalanceLagPenalty = ticksSinceRebalance > friction.rebalance_lag_ticks 
    ? 1 - (0.0001 * Math.min(ticksSinceRebalance - friction.rebalance_lag_ticks, 1000))
    : 1;
  
  return rawValue * annualizedFeeDecay * expenseDecay * trackingErrorMultiplier * rebalanceLagPenalty;
}

export function validateAggregateInvariants(aggregate) {
  const violations = [];

  if (aggregate.decay !== undefined) {
    violations.push(AGGREGATE_INVARIANTS.NO_OWN_DECAY);
  }

  if (aggregate.volatility !== undefined) {
    violations.push(AGGREGATE_INVARIANTS.NO_OWN_VOLATILITY);
  }

  if (aggregate.wall_clock !== undefined || aggregate.timestamp !== undefined) {
    violations.push(AGGREGATE_INVARIANTS.NO_WALL_CLOCK);
  }

  if (aggregate.regime !== undefined) {
    violations.push(AGGREGATE_INVARIANTS.NO_OWN_REGIME);
  }

  return violations;
}

export function computeWeights(components, scheme) {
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

export function shouldRebalance(aggregate, currentTick) {
  return currentTick >= aggregate.rebalance_rules.next_rebalance_tick;
}
