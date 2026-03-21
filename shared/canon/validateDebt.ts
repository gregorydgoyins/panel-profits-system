import { assertInvariant } from './assertInvariants';
import { Asset, DebtAsset, DEBT_TYPES } from './types';

export function validateDebtType(debt: DebtAsset): void {
  assertInvariant(
    debt.asset_layer === 'L5_DEBT',
    'INVALID_DEBT_LAYER',
    `Debt instrument must be L5_DEBT. Got: ${debt.asset_layer}`
  );

  assertInvariant(
    DEBT_TYPES.includes(debt.debt_type),
    'INVALID_DEBT_TYPE',
    `Debt type must be one of: ${DEBT_TYPES.join(', ')}. Got: ${debt.debt_type}`
  );
}

export function validateDebtReference(referencedAsset: Asset): void {
  assertInvariant(
    referencedAsset.asset_layer !== 'L0_PRIMARY_EQUITY',
    'DEBT_CANNOT_REFERENCE_PRIMARY_EQUITY',
    `Debt instruments may NOT reference primary equity directly. Debt references cashflow stability from composites/funds, not individual comics. Referenced: ${referencedAsset.asset_id}`
  );

  assertInvariant(
    referencedAsset.asset_layer === 'L2_COMPOSITE' || referencedAsset.asset_layer === 'L3_FUND',
    'DEBT_INVALID_REFERENCE_LAYER',
    `Debt may only reference L2_COMPOSITE or L3_FUND. Got: ${referencedAsset.asset_layer} for ${referencedAsset.asset_id}`
  );
}
