/**
 * CI GUARDRAILS (Phase 6)
 * 
 * Two brutal, simple checks that fail builds forever if violated.
 * 
 * Guardrail 1 — Aggregate Purity:
 *   Fail if any aggregate computes volatility, references wall-clock, or defines decay.
 * 
 * Guardrail 2 — Domain Separation:
 *   Fail if canonical values depend on trading prices.
 *   Fail if trading values mutate canonical state.
 */

import { AGGREGATE_INVARIANTS } from './types.mjs';
import { getCurrentTick } from './tickProvider.mjs';
import { LIVE_INDEX_INVARIANTS } from './liveIndices.mjs';

const FORBIDDEN_AGGREGATE_PROPERTIES = [
  'decay',
  'decay_rate',
  'decay_family',
  'volatility',
  'vol',
  'sigma',
  'wall_clock',
  'timestamp',
  'created_at',
  'updated_at',
  'regime',
  'market_regime',
];

const FORBIDDEN_AGGREGATE_METHODS = [
  'computeVolatility',
  'calculateDecay',
  'applyDecay',
  'getTimestamp',
  'setRegime',
];

export function checkAggregatePurity(aggregate) {
  const violations = [];

  for (const prop of FORBIDDEN_AGGREGATE_PROPERTIES) {
    if (aggregate[prop] !== undefined) {
      violations.push(`${AGGREGATE_INVARIANTS.NO_OWN_DECAY}: Found property '${prop}'`);
    }
  }

  for (const method of FORBIDDEN_AGGREGATE_METHODS) {
    if (typeof aggregate[method] === 'function') {
      violations.push(`${AGGREGATE_INVARIANTS.NO_OWN_VOLATILITY}: Found method '${method}'`);
    }
  }

  if (aggregate.composition && aggregate.composition.some(c => c.volatility !== undefined)) {
    violations.push(`${AGGREGATE_INVARIANTS.NO_OWN_VOLATILITY}: Component has volatility property`);
  }

  return {
    passed: violations.length === 0,
    guardrail: 'AGGREGATE_PURITY',
    violations,
  };
}

export function checkDomainSeparation(aggregate) {
  const violations = [];

  if (aggregate.canonical_value_tsp !== null && aggregate.trading_value !== null) {
    if (aggregate.canonical_value_tsp === aggregate.trading_value) {
      const isFund = aggregate.type === 'FUND' && aggregate.friction;
      if (!isFund) {
        violations.push(
          `${AGGREGATE_INVARIANTS.CANONICAL_IMMUTABLE}: canonical_value_tsp equals trading_value exactly (suspicious)`
        );
      }
    }
  }

  for (const component of aggregate.composition) {
    if (component.canonical_depends_on_trading === true) {
      violations.push(
        `${AGGREGATE_INVARIANTS.CANONICAL_IMMUTABLE}: Component ${component.symbol} canonical depends on trading`
      );
    }
    if (component.trading_mutates_canonical === true) {
      violations.push(
        `${AGGREGATE_INVARIANTS.TRADING_NO_MUTATION}: Component ${component.symbol} trading mutates canonical`
      );
    }
  }

  return {
    passed: violations.length === 0,
    guardrail: 'DOMAIN_SEPARATION',
    violations,
  };
}

export function runFullGuardrailCheck(aggregates) {
  const purityViolations = [];
  const domainViolations = [];

  for (const aggregate of aggregates) {
    const purity = checkAggregatePurity(aggregate);
    const domain = checkDomainSeparation(aggregate);

    purityViolations.push(...purity.violations.map(v => `[${aggregate.id}] ${v}`));
    domainViolations.push(...domain.violations.map(v => `[${aggregate.id}] ${v}`));
  }

  return {
    all_passed: purityViolations.length === 0 && domainViolations.length === 0,
    purity: {
      passed: purityViolations.length === 0,
      guardrail: 'AGGREGATE_PURITY',
      violations: purityViolations,
    },
    domain_separation: {
      passed: domainViolations.length === 0,
      guardrail: 'DOMAIN_SEPARATION',
      violations: domainViolations,
    },
    checked_at_tick: getCurrentTick(),
  };
}

export function assertGuardrailsPass(aggregates) {
  const report = runFullGuardrailCheck(aggregates);

  if (!report.all_passed) {
    const allViolations = [
      ...report.purity.violations,
      ...report.domain_separation.violations,
    ];

    throw new Error(
      `AGGREGATE GUARDRAIL VIOLATION\n` +
      `==================================\n` +
      allViolations.map(v => `  • ${v}`).join('\n') +
      `\n==================================\n` +
      `Build FAILED. Fix violations before proceeding.`
    );
  }
}

export function checkLiveIndexStability(aggregate) {
  const violations = [];

  if (aggregate.intent === 'OBSERVATIONAL') {
    if (!aggregate.governance?.composition_locked) {
      violations.push(`${LIVE_INDEX_INVARIANTS.STABILITY_OVER_CORRECTNESS}: composition_locked must be true`);
    }

    if (aggregate.rebalance_rules?.frequency !== 'GOVERNANCE_ONLY') {
      violations.push(`${LIVE_INDEX_INVARIANTS.NEVER_REBALANCE_TO_FIX}: rebalance frequency must be GOVERNANCE_ONLY`);
    }

    if (!aggregate.metadata?.provisional) {
      violations.push(`${LIVE_INDEX_INVARIANTS.NEVER_REINTERPRET}: metadata.provisional must be true`);
    }
  }

  return {
    passed: violations.length === 0,
    guardrail: 'LIVE_INDEX_STABILITY',
    violations,
  };
}
