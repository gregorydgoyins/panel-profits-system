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

import { CanonicalAggregate, AGGREGATE_INVARIANTS } from './types';

export interface GuardrailResult {
  passed: boolean;
  guardrail: 'AGGREGATE_PURITY' | 'DOMAIN_SEPARATION';
  violations: string[];
}

export interface FullGuardrailReport {
  all_passed: boolean;
  purity: GuardrailResult;
  domain_separation: GuardrailResult;
  checked_at: number;
}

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
] as const;

const FORBIDDEN_AGGREGATE_METHODS = [
  'computeVolatility',
  'calculateDecay',
  'applyDecay',
  'getTimestamp',
  'setRegime',
] as const;

export function checkAggregatePurity(aggregate: CanonicalAggregate): GuardrailResult {
  const violations: string[] = [];
  const aggregateObj = aggregate as Record<string, any>;

  for (const prop of FORBIDDEN_AGGREGATE_PROPERTIES) {
    if (aggregateObj[prop] !== undefined) {
      violations.push(`${AGGREGATE_INVARIANTS.NO_OWN_DECAY}: Found property '${prop}'`);
    }
  }

  for (const method of FORBIDDEN_AGGREGATE_METHODS) {
    if (typeof aggregateObj[method] === 'function') {
      violations.push(`${AGGREGATE_INVARIANTS.NO_OWN_VOLATILITY}: Found method '${method}'`);
    }
  }

  if (aggregate.composition.some((c: any) => c.volatility !== undefined)) {
    violations.push(`${AGGREGATE_INVARIANTS.NO_OWN_VOLATILITY}: Component has volatility property`);
  }

  return {
    passed: violations.length === 0,
    guardrail: 'AGGREGATE_PURITY',
    violations,
  };
}

export function checkDomainSeparation(aggregate: CanonicalAggregate): GuardrailResult {
  const violations: string[] = [];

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
    const comp = component as any;
    if (comp.canonical_depends_on_trading === true) {
      violations.push(
        `${AGGREGATE_INVARIANTS.CANONICAL_IMMUTABLE}: Component ${comp.symbol} canonical depends on trading`
      );
    }
    if (comp.trading_mutates_canonical === true) {
      violations.push(
        `${AGGREGATE_INVARIANTS.TRADING_NO_MUTATION}: Component ${comp.symbol} trading mutates canonical`
      );
    }
  }

  return {
    passed: violations.length === 0,
    guardrail: 'DOMAIN_SEPARATION',
    violations,
  };
}

export function runFullGuardrailCheck(aggregates: CanonicalAggregate[]): FullGuardrailReport {
  const purityViolations: string[] = [];
  const domainViolations: string[] = [];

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
    checked_at: Date.now(),
  };
}

export function assertGuardrailsPass(aggregates: CanonicalAggregate[]): void {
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
