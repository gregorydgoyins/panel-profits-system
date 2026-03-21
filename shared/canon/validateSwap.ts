import { assertInvariant } from './assertInvariants';
import { Asset, SwapAsset, SWAP_TYPES } from './types';

export function validateSwapType(swap: SwapAsset): void {
  assertInvariant(
    swap.asset_layer === 'L7_SWAP',
    'INVALID_SWAP_LAYER',
    `Swap must be L7_SWAP. Got: ${swap.asset_layer}`
  );

  assertInvariant(
    SWAP_TYPES.includes(swap.swap_type),
    'INVALID_SWAP_TYPE',
    `Swap type must be one of: ${SWAP_TYPES.join(', ')}. Got: ${swap.swap_type}`
  );
}

export function validateSwapReference(referencedAsset: Asset): void {
  assertInvariant(
    referencedAsset.asset_layer !== 'L0_PRIMARY_EQUITY',
    'SWAP_CANNOT_REFERENCE_PRIMARY_EQUITY',
    `Swaps may NEVER reference primary equity. Swaps are risk exchanges that reference debt or derivatives only. Referenced: ${referencedAsset.asset_id}`
  );

  assertInvariant(
    referencedAsset.asset_layer === 'L5_DEBT' || referencedAsset.asset_layer === 'L6_DERIVATIVE',
    'SWAP_INVALID_REFERENCE_LAYER',
    `Swaps may only reference L5_DEBT or L6_DERIVATIVE. Got: ${referencedAsset.asset_layer} for ${referencedAsset.asset_id}`
  );
}
