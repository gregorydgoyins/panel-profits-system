import { assertInvariant } from './assertInvariants';
import { Asset, DerivativeAsset, DERIVATIVE_TYPES, ALLOWED_REFERENCES } from './types';

export function validateDerivativeType(derivative: DerivativeAsset): void {
  assertInvariant(
    derivative.asset_layer === 'L6_DERIVATIVE',
    'INVALID_DERIVATIVE_LAYER',
    `Derivative must be L6_DERIVATIVE. Got: ${derivative.asset_layer}`
  );

  assertInvariant(
    DERIVATIVE_TYPES.includes(derivative.derivative_type),
    'INVALID_DERIVATIVE_TYPE',
    `Derivative type must be one of: ${DERIVATIVE_TYPES.join(', ')}. Got: ${derivative.derivative_type}`
  );
}

export function validateDerivativeReference(referencedAsset: Asset): void {
  const allowed = ALLOWED_REFERENCES['L6_DERIVATIVE'];

  assertInvariant(
    allowed.includes(referencedAsset.asset_layer),
    'DERIVATIVE_INVALID_REFERENCE_LAYER',
    `Derivatives may only reference: [${allowed.join(', ')}]. Got: ${referencedAsset.asset_layer} for asset ${referencedAsset.asset_id}`
  );
}
