import {
  Asset,
  PrimaryEquity,
  CompositeAsset,
  DebtAsset,
  DerivativeAsset,
  SwapAsset,
  CanonAsset,
  ASSET_LAYERS,
  EQUITY_SUBTYPES,
  COMPOSITE_TYPES,
  INDEX_TYPES,
  DEBT_TYPES,
  DERIVATIVE_TYPES,
  SWAP_TYPES,
  ALLOWED_REFERENCES,
  LAYER_ORDER,
} from '../shared/canon/types';
import { assertInvariant } from '../shared/canon/assertInvariants';
import { validateAsset } from '../shared/canon/validateAsset';
import { validatePrimaryEquity } from '../shared/canon/validatePrimaryEquity';
import { validateReference, validateAllowedReference } from '../shared/canon/validateReference';
import { validateComposite } from '../shared/canon/validateComposite';
import { validateDebtType, validateDebtReference } from '../shared/canon/validateDebt';
import { validateDerivativeType, validateDerivativeReference } from '../shared/canon/validateDerivative';
import { validateSwapType, validateSwapReference } from '../shared/canon/validateSwap';
import { validateExecutionCostNotCanon } from '../shared/canon/validateExecutionCosts';

interface ValidationResult {
  passed: number;
  failed: number;
  errors: string[];
}

function validateLayerDirectionalityRule(assets: Asset[], references: Array<{ from_id: string; to_id: string }>): string[] {
  const errors: string[] = [];
  const assetMap = new Map(assets.map(a => [a.asset_id, a]));

  for (const ref of references) {
    const from = assetMap.get(ref.from_id);
    const to = assetMap.get(ref.to_id);
    if (!from || !to) continue;

    if (LAYER_ORDER[from.asset_layer] <= LAYER_ORDER[to.asset_layer]) {
      errors.push(
        `INVALID_REFERENCE_DIRECTION: ${from.asset_id} (${from.asset_layer}) -> ${to.asset_id} (${to.asset_layer})`
      );
    }
  }
  return errors;
}

function validateAnchorIntegrity(assets: Asset[]): string[] {
  const errors: string[] = [];
  for (const asset of assets) {
    if (asset.asset_layer === 'L0_PRIMARY_EQUITY') {
      const eq = asset as PrimaryEquity;
      if (eq.anchor_definition !== 'CGC_9_8_UNIVERSAL_FMV') {
        errors.push(`INVALID_ANCHOR: ${eq.asset_id} has anchor_definition=${eq.anchor_definition}`);
      }
      if (typeof eq.anchor_price !== 'number' || eq.anchor_price <= 0) {
        errors.push(`INVALID_ANCHOR_PRICE: ${eq.asset_id} has anchor_price=${eq.anchor_price}`);
      }
    }
  }
  return errors;
}

function validateNoValueCreationOutsideL0(assets: Asset[]): string[] {
  const errors: string[] = [];
  for (const asset of assets) {
    if (asset.asset_layer !== 'L0_PRIMARY_EQUITY') {
      const anyAsset = asset as any;
      if (anyAsset.anchor_price !== undefined && anyAsset.anchor_price !== null) {
        errors.push(`NON_PRIMARY_HAS_ANCHOR: ${asset.asset_id} (${asset.asset_layer}) has anchor_price=${anyAsset.anchor_price}`);
      }
    }
  }
  return errors;
}

function validateImmutability(assets: Asset[]): string[] {
  const errors: string[] = [];
  for (const asset of assets) {
    if (asset.immutable !== true) {
      errors.push(`NOT_IMMUTABLE: ${asset.asset_id} has immutable=${asset.immutable}`);
    }
  }
  return errors;
}

function validateDerivativePurity(assets: Asset[], references: Array<{ from_id: string; to_id: string }>): string[] {
  const errors: string[] = [];
  const assetMap = new Map(assets.map(a => [a.asset_id, a]));

  for (const ref of references) {
    const from = assetMap.get(ref.from_id);
    const to = assetMap.get(ref.to_id);
    if (!from || !to) continue;

    if (from.asset_layer === 'L6_DERIVATIVE' && to.asset_layer === 'L6_DERIVATIVE') {
      errors.push(`DERIVATIVE_REFS_DERIVATIVE: ${from.asset_id} -> ${to.asset_id}`);
    }
  }
  return errors;
}

function validateSwapPurity(assets: Asset[], references: Array<{ from_id: string; to_id: string }>): string[] {
  const errors: string[] = [];
  const assetMap = new Map(assets.map(a => [a.asset_id, a]));

  for (const ref of references) {
    const from = assetMap.get(ref.from_id);
    const to = assetMap.get(ref.to_id);
    if (!from || !to) continue;

    if (from.asset_layer === 'L7_SWAP' && to.asset_layer === 'L0_PRIMARY_EQUITY') {
      errors.push(`SWAP_REFS_PRIMARY_EQUITY: ${from.asset_id} -> ${to.asset_id}`);
    }
  }
  return errors;
}

function validateDebtPurity(assets: Asset[], references: Array<{ from_id: string; to_id: string }>): string[] {
  const errors: string[] = [];
  const assetMap = new Map(assets.map(a => [a.asset_id, a]));

  for (const ref of references) {
    const from = assetMap.get(ref.from_id);
    const to = assetMap.get(ref.to_id);
    if (!from || !to) continue;

    if (from.asset_layer === 'L5_DEBT' && to.asset_layer === 'L0_PRIMARY_EQUITY') {
      errors.push(`DEBT_REFS_PRIMARY_EQUITY: ${from.asset_id} -> ${to.asset_id}`);
    }
  }
  return errors;
}

export function runCanonValidation(
  assets: Asset[],
  references: Array<{ from_id: string; to_id: string }> = []
): ValidationResult {
  const allErrors: string[] = [];
  let passed = 0;

  for (const asset of assets) {
    try {
      validateAsset(asset);
      passed++;
    } catch (e: any) {
      allErrors.push(e.message);
    }
  }

  allErrors.push(...validateLayerDirectionalityRule(assets, references));
  allErrors.push(...validateAnchorIntegrity(assets));
  allErrors.push(...validateNoValueCreationOutsideL0(assets));
  allErrors.push(...validateImmutability(assets));
  allErrors.push(...validateDerivativePurity(assets, references));
  allErrors.push(...validateSwapPurity(assets, references));
  allErrors.push(...validateDebtPurity(assets, references));

  if (allErrors.length === 0) {
    passed++;
  }

  return {
    passed,
    failed: allErrors.length,
    errors: allErrors,
  };
}

export function runCanonValidationStrict(
  assets: Asset[],
  references: Array<{ from_id: string; to_id: string }> = []
): void {
  const result = runCanonValidation(assets, references);

  if (result.failed > 0) {
    console.error('\n=== CANON VALIDATION FAILED ===');
    console.error(`${result.failed} violation(s) detected:\n`);
    for (const err of result.errors) {
      console.error(`  ✗ ${err}`);
    }
    console.error('\n=== BUILD HALTED ===\n');
    process.exit(1);
  }

  console.log(`✓ Canon validation passed: ${result.passed} checks, 0 violations`);
}

export function validateOntologyCompleteness(): void {
  assertInvariant(ASSET_LAYERS.length === 8, 'LAYER_COUNT', 'Must have exactly 8 asset layers (L0-L7)');
  assertInvariant(EQUITY_SUBTYPES.length === 18, 'SUBTYPE_COUNT', 'Must have exactly 18 equity subtypes');
  assertInvariant(COMPOSITE_TYPES.length === 12, 'COMPOSITE_COUNT', 'Must have exactly 12 composite types');
  assertInvariant(INDEX_TYPES.length === 7, 'INDEX_COUNT', 'Must have exactly 7 index types');
  assertInvariant(DEBT_TYPES.length === 6, 'DEBT_COUNT', 'Must have exactly 6 debt types');
  assertInvariant(DERIVATIVE_TYPES.length === 7, 'DERIVATIVE_COUNT', 'Must have exactly 7 derivative types');
  assertInvariant(SWAP_TYPES.length === 4, 'SWAP_COUNT', 'Must have exactly 4 swap types');

  for (const layer of ASSET_LAYERS) {
    assertInvariant(
      ALLOWED_REFERENCES[layer] !== undefined,
      'MISSING_REFERENCE_MAP',
      `ALLOWED_REFERENCES missing for layer ${layer}`
    );
  }

  console.log('✓ Ontology completeness validated');
}

function makeFixture(id: string, layer: string): Asset {
  return { asset_id: id, asset_layer: layer as any, created_at: new Date().toISOString() };
}

function validateReferenceFixtures(): void {
  const l0 = makeFixture('l0-1', 'L0_PRIMARY_EQUITY');
  const l1 = makeFixture('l1-1', 'L1_EQUITY_SUBTYPE');
  const l2 = makeFixture('l2-1', 'L2_COMPOSITE');
  const l3 = makeFixture('l3-1', 'L3_FUND');
  const l4 = makeFixture('l4-1', 'L4_INDEX');
  const l5 = makeFixture('l5-1', 'L5_DEBT');
  const l6 = makeFixture('l6-1', 'L6_DERIVATIVE');
  const l7 = makeFixture('l7-1', 'L7_SWAP');

  const mustFail = (fn: () => void, label: string) => {
    try {
      fn();
      throw new Error(`FIXTURE_SHOULD_HAVE_FAILED: ${label}`);
    } catch (e: any) {
      if (e.message.startsWith('FIXTURE_SHOULD_HAVE_FAILED')) throw e;
    }
  };

  validateDerivativeReference(l0);
  validateDerivativeReference(l2);
  validateDerivativeReference(l3);
  mustFail(() => validateDerivativeReference(l6), 'derivative->derivative');
  mustFail(() => validateDerivativeReference(l7), 'derivative->swap');

  validateSwapReference(l5);
  validateSwapReference(l6);
  mustFail(() => validateSwapReference(l0), 'swap->primary_equity');
  mustFail(() => validateSwapReference(l2), 'swap->composite');
  mustFail(() => validateSwapReference(l3), 'swap->fund');
  mustFail(() => validateSwapReference(l7), 'swap->swap');

  validateDebtReference(l2);
  validateDebtReference(l3);
  mustFail(() => validateDebtReference(l0), 'debt->primary_equity');

  validateReference(l2, l0);
  validateReference(l3, l0);
  validateReference(l3, l2);
  mustFail(() => validateReference(l0, l2), 'L0->L2 upward');
  mustFail(() => validateReference(l2, l6), 'L2->L6 upward');

  const canonTables = [
    'canon_assets', 'canon_primary_equities', 'canon_composites',
    'canon_derivatives', 'canon_swaps'
  ];
  for (const t of canonTables) {
    mustFail(() => validateExecutionCostNotCanon(t), `exec cost in ${t}`);
  }
  validateExecutionCostNotCanon('canon_execution_costs');
  validateExecutionCostNotCanon('orders');

  console.log('✓ Reference fixture tests passed (upward/lateral leaks blocked)');
}

const isMainModule = import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('validateOntology.ts');
if (isMainModule) {
  try {
    validateOntologyCompleteness();
    validateReferenceFixtures();
    console.log('✓ All static ontology checks passed');
  } catch (e: any) {
    console.error(`✗ Ontology validation failed: ${e.message}`);
    process.exit(1);
  }
}
