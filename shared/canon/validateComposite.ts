import { assertInvariant } from './assertInvariants';
import { CompositeAsset, COMPOSITE_TYPES } from './types';

export function validateComposite(composite: CompositeAsset): void {
  assertInvariant(
    composite.asset_layer === 'L2_COMPOSITE',
    'INVALID_COMPOSITE_LAYER',
    `Composite must be L2_COMPOSITE. Got: ${composite.asset_layer}`
  );

  assertInvariant(
    COMPOSITE_TYPES.includes(composite.composite_type),
    'INVALID_COMPOSITE_TYPE',
    `Composite type must be one of: ${COMPOSITE_TYPES.join(', ')}. Got: ${composite.composite_type}`
  );

  assertInvariant(
    composite.constituents.length > 0,
    'COMPOSITE_MUST_HAVE_CONSTITUENTS',
    'A composite exposure must have at least one constituent'
  );

  for (const constituent of composite.constituents) {
    assertInvariant(
      constituent.asset_layer === 'L0_PRIMARY_EQUITY' || constituent.asset_layer === 'L1_EQUITY_SUBTYPE',
      'COMPOSITE_CONSTITUENT_WRONG_LAYER',
      `Composite constituents must be L0 or L1. Got: ${constituent.asset_layer} for asset ${constituent.asset_id}`
    );

    assertInvariant(
      typeof constituent.weight === 'number' && constituent.weight > 0,
      'COMPOSITE_CONSTITUENT_WEIGHT_INVALID',
      `Constituent weight must be positive. Got: ${constituent.weight} for asset ${constituent.asset_id}`
    );
  }
}
