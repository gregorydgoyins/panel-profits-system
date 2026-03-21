import { assertInvariant } from './assertInvariants';
import { EXECUTION_COST_STAGE } from './types';

export function validateExecutionCostStage(stage: string): void {
  assertInvariant(
    stage === EXECUTION_COST_STAGE,
    'EXECUTION_COST_ORDER_VIOLATION',
    `Execution costs must be applied at stage ${EXECUTION_COST_STAGE}. Got: ${stage}. Execution costs are never canon and never modify equity value.`
  );
}

export function validateExecutionCostNotCanon(tableName: string): void {
  const canonTables = [
    'canon_assets',
    'canon_primary_equities',
    'canon_equity_subtypes',
    'canon_composites',
    'canon_composite_constituents',
    'canon_funds',
    'canon_fund_holdings',
    'canon_indices',
    'canon_debt_instruments',
    'canon_debt_references',
    'canon_derivatives',
    'canon_derivative_references',
    'canon_swaps',
  ];

  assertInvariant(
    !canonTables.includes(tableName),
    'EXECUTION_COST_IN_CANON_TABLE',
    `Execution costs must NEVER be stored in canon tables. Attempted write to: ${tableName}`
  );
}
