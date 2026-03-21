import { assertInvariant } from './assertInvariants';
import { PrimaryEquity } from './types';

export function validatePrimaryEquity(eq: PrimaryEquity): void {
  assertInvariant(
    eq.asset_layer === 'L0_PRIMARY_EQUITY',
    'INVALID_PRIMARY_EQUITY_LAYER',
    `Primary equity must be L0_PRIMARY_EQUITY. Got: ${eq.asset_layer}`
  );

  assertInvariant(
    eq.anchor_definition === 'CGC_9_8_UNIVERSAL_FMV',
    'INVALID_ANCHOR_DEFINITION',
    `Anchor definition must be CGC_9_8_UNIVERSAL_FMV. Got: ${eq.anchor_definition}`
  );

  assertInvariant(
    typeof eq.anchor_price === 'number' && eq.anchor_price > 0,
    'ANCHOR_PRICE_MUST_BE_POSITIVE',
    `Anchor price must be a positive number. Got: ${eq.anchor_price}`
  );

  assertInvariant(
    !!eq.issue_id && eq.issue_id.length > 0,
    'ISSUE_ID_REQUIRED',
    'Primary equity must have a non-empty issue_id'
  );
}
