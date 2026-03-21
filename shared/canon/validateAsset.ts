import { assertInvariant } from './assertInvariants';
import { Asset, ASSET_LAYERS } from './types';

export function validateAsset(asset: Asset): void {
  assertInvariant(
    !!asset.asset_id && asset.asset_id.length > 0,
    'ASSET_ID_REQUIRED',
    'Every asset must have a non-empty asset_id'
  );

  assertInvariant(
    !!asset.asset_layer && ASSET_LAYERS.includes(asset.asset_layer),
    'ASSET_LAYER_REQUIRED',
    `asset_layer must be one of: ${ASSET_LAYERS.join(', ')}. Got: ${asset.asset_layer}`
  );

  assertInvariant(
    !!asset.asset_type && asset.asset_type.length > 0,
    'ASSET_TYPE_REQUIRED',
    'Every asset must have a non-empty asset_type'
  );

  assertInvariant(
    asset.immutable === true,
    'ASSET_MUST_BE_IMMUTABLE',
    'All canon assets are immutable by definition. immutable must be true.'
  );
}
