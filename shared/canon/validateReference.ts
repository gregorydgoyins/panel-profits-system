import { assertInvariant } from './assertInvariants';
import { Asset, AssetLayer, LAYER_ORDER, ALLOWED_REFERENCES } from './types';

export function validateLayerDirectionality(fromLayer: AssetLayer, toLayer: AssetLayer): void {
  assertInvariant(
    LAYER_ORDER[fromLayer] > LAYER_ORDER[toLayer],
    'INVALID_REFERENCE_DIRECTION',
    `Layer ${fromLayer} (order ${LAYER_ORDER[fromLayer]}) cannot reference ${toLayer} (order ${LAYER_ORDER[toLayer]}). Value flows downward only.`
  );
}

export function validateAllowedReference(fromLayer: AssetLayer, toLayer: AssetLayer): void {
  validateLayerDirectionality(fromLayer, toLayer);

  const allowed = ALLOWED_REFERENCES[fromLayer];
  assertInvariant(
    allowed.includes(toLayer),
    'DISALLOWED_REFERENCE_TARGET',
    `Layer ${fromLayer} may only reference: [${allowed.join(', ')}]. Got: ${toLayer}`
  );
}

export function validateReference(from: Asset, to: Asset): void {
  validateAllowedReference(from.asset_layer, to.asset_layer);
}

export function validateNoSelfReference(assetId: string, referencedIds: string[]): void {
  assertInvariant(
    !referencedIds.includes(assetId),
    'SELF_REFERENCE_FORBIDDEN',
    `Asset ${assetId} cannot reference itself`
  );
}
