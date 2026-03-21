/**
 * DERIVATION AXIS VALIDATOR
 * Panel Profits Intelligence Bureau - Canon-Locked Exposure System
 * 
 * This is the kill switch. If an asset type doesn't validate, it cannot:
 * - Be instantiated
 * - Be queried
 * - Be rendered in UI
 * - Be streamed to tickers
 * 
 * No fallback. No silent exclusion. No UI-only asset types.
 */

import type {
  AssetTypeDeclaration,
  AssetValidationResult,
  DerivationAxis,
  ExposureType,
  ExposureDefinition,
  ExposureComponent
} from '../../shared/types/exposure';

// ============================================================================
// CANONICAL ASSET TYPE DECLARATIONS
// ============================================================================

/**
 * Registry of all valid asset types with their derivation rules.
 * If an asset type isn't here, it doesn't exist.
 */
export const ASSET_TYPE_DECLARATIONS: Record<string, AssetTypeDeclaration> = {
  // DIRECT OWNERSHIP (Physical things you hold)
  'raw_comic': {
    asset_type: 'raw_comic',
    derivation_axis: 'DIRECT_OWNERSHIP',
    base_price_source: 'price_history',
    valuation_method: 'last_trade',
    decay_model: 'none',
    eligibility_requirements: {
      required_tables: ['comic_issues'],
      required_fields: ['id', 'title', 'current_price']
    }
  },
  'graded_comic': {
    asset_type: 'graded_comic',
    derivation_axis: 'DIRECT_OWNERSHIP',
    base_price_source: 'price_history',
    valuation_method: 'last_trade',
    decay_model: 'none',
    eligibility_requirements: {
      required_tables: ['comic_issues', 'price_history'],
      required_fields: ['id', 'grade', 'current_price']
    }
  },
  'original_art': {
    asset_type: 'original_art',
    derivation_axis: 'DIRECT_OWNERSHIP',
    base_price_source: 'price_history',
    valuation_method: 'last_trade',
    decay_model: 'none',
    eligibility_requirements: {
      required_tables: ['original_art'],
      required_fields: ['id', 'title', 'current_price']
    }
  },
  'signature': {
    asset_type: 'signature',
    derivation_axis: 'DIRECT_OWNERSHIP',
    base_price_source: 'price_history',
    valuation_method: 'weighted_average',
    decay_model: 'none',
    eligibility_requirements: {
      required_tables: ['comic_issues'],
      required_fields: ['id', 'signer', 'current_price']
    }
  },

  // AGGREGATED OWNERSHIP (Weighted bundles)
  'etf': {
    asset_type: 'etf',
    derivation_axis: 'AGGREGATED_OWNERSHIP',
    base_price_source: 'oracle_index',
    valuation_method: 'composite_index',
    decay_model: 'none',
    eligibility_requirements: {
      required_tables: ['price_history'],
      required_fields: ['asset_type', 'price']
    }
  },
  'index': {
    asset_type: 'index',
    derivation_axis: 'AGGREGATED_OWNERSHIP',
    base_price_source: 'oracle_index',
    valuation_method: 'composite_index',
    decay_model: 'none',
    eligibility_requirements: {
      required_tables: ['price_history'],
      required_fields: ['asset_type', 'price']
    }
  },
  'fund': {
    asset_type: 'fund',
    derivation_axis: 'AGGREGATED_OWNERSHIP',
    base_price_source: 'oracle_index',
    valuation_method: 'weighted_average',
    decay_model: 'none',
    eligibility_requirements: {
      required_tables: ['price_history'],
      required_fields: ['asset_type', 'price']
    }
  },
  'basket': {
    asset_type: 'basket',
    derivation_axis: 'AGGREGATED_OWNERSHIP',
    base_price_source: 'oracle_index',
    valuation_method: 'weighted_average',
    decay_model: 'none',
    eligibility_requirements: {
      required_tables: ['price_history'],
      required_fields: ['asset_type', 'price']
    }
  },

  // EXPOSURE-BASED (Require exposure layer)
  'character': {
    asset_type: 'character',
    derivation_axis: 'AGGREGATED_OWNERSHIP',
    base_price_source: 'exposure_valuation',
    valuation_method: 'weighted_average',
    decay_model: 'popularity_decay',
    eligibility_requirements: {
      required_tables: ['exposure_definitions', 'exposure_components'],
      required_fields: ['id', 'canonical_name', 'status']
    },
    exposure_dependency: {
      requires_exposure_layer: true,
      exposure_type: 'character'
    }
  },
  'team': {
    asset_type: 'team',
    derivation_axis: 'AGGREGATED_OWNERSHIP',
    base_price_source: 'exposure_valuation',
    valuation_method: 'weighted_average',
    decay_model: 'popularity_decay',
    eligibility_requirements: {
      required_tables: ['exposure_definitions', 'exposure_components'],
      required_fields: ['id', 'canonical_name', 'status']
    },
    exposure_dependency: {
      requires_exposure_layer: true,
      exposure_type: 'team'
    }
  },
  'location': {
    asset_type: 'location',
    derivation_axis: 'AGGREGATED_OWNERSHIP',
    base_price_source: 'exposure_valuation',
    valuation_method: 'weighted_average',
    decay_model: 'event_decay',
    eligibility_requirements: {
      required_tables: ['exposure_definitions', 'exposure_components'],
      required_fields: ['id', 'canonical_name', 'status']
    },
    exposure_dependency: {
      requires_exposure_layer: true,
      exposure_type: 'location'
    }
  },
  'artifact': {
    asset_type: 'artifact',
    derivation_axis: 'AGGREGATED_OWNERSHIP',
    base_price_source: 'exposure_valuation',
    valuation_method: 'weighted_average',
    decay_model: 'event_decay',
    eligibility_requirements: {
      required_tables: ['exposure_definitions', 'exposure_components'],
      required_fields: ['id', 'canonical_name', 'status']
    },
    exposure_dependency: {
      requires_exposure_layer: true,
      exposure_type: 'artifact'
    }
  },

  // TEMPORAL PROJECTION (Future value/risk)
  'call_option': {
    asset_type: 'call_option',
    derivation_axis: 'TEMPORAL_PROJECTION',
    base_price_source: 'oracle_index',
    valuation_method: 'volatility_weighted',
    decay_model: 'time_decay',
    eligibility_requirements: {
      required_tables: ['price_history'],
      required_fields: ['asset_type', 'price', 'timestamp']
    }
  },
  'put_option': {
    asset_type: 'put_option',
    derivation_axis: 'TEMPORAL_PROJECTION',
    base_price_source: 'oracle_index',
    valuation_method: 'volatility_weighted',
    decay_model: 'time_decay',
    eligibility_requirements: {
      required_tables: ['price_history'],
      required_fields: ['asset_type', 'price', 'timestamp']
    }
  },
  'future': {
    asset_type: 'future',
    derivation_axis: 'TEMPORAL_PROJECTION',
    base_price_source: 'hammer_projection',
    valuation_method: 'discounted_cashflow',
    decay_model: 'time_decay',
    eligibility_requirements: {
      required_tables: ['price_history'],
      required_fields: ['asset_type', 'price', 'timestamp']
    }
  },
  'forward': {
    asset_type: 'forward',
    derivation_axis: 'TEMPORAL_PROJECTION',
    base_price_source: 'hammer_projection',
    valuation_method: 'discounted_cashflow',
    decay_model: 'time_decay',
    eligibility_requirements: {
      required_tables: ['price_history'],
      required_fields: ['asset_type', 'price', 'timestamp']
    }
  },
  'swap': {
    asset_type: 'swap',
    derivation_axis: 'TEMPORAL_PROJECTION',
    base_price_source: 'oracle_index',
    valuation_method: 'volatility_weighted',
    decay_model: 'time_decay',
    eligibility_requirements: {
      required_tables: ['price_history'],
      required_fields: ['asset_type', 'price', 'timestamp']
    }
  },

  // CASHFLOW RIGHTS (Revenue streams)
  'bond': {
    asset_type: 'bond',
    derivation_axis: 'CASHFLOW_RIGHT',
    base_price_source: 'royalty_cashflow',
    valuation_method: 'discounted_cashflow',
    decay_model: 'none',
    eligibility_requirements: {
      required_tables: ['price_history'],
      required_fields: ['asset_type', 'price']
    }
  },
  'note': {
    asset_type: 'note',
    derivation_axis: 'CASHFLOW_RIGHT',
    base_price_source: 'royalty_cashflow',
    valuation_method: 'discounted_cashflow',
    decay_model: 'none',
    eligibility_requirements: {
      required_tables: ['price_history'],
      required_fields: ['asset_type', 'price']
    }
  },
  'royalty': {
    asset_type: 'royalty',
    derivation_axis: 'CASHFLOW_RIGHT',
    base_price_source: 'royalty_cashflow',
    valuation_method: 'discounted_cashflow',
    decay_model: 'liquidity_decay',
    eligibility_requirements: {
      required_tables: ['price_history'],
      required_fields: ['asset_type', 'price']
    }
  }
};

// ============================================================================
// VALIDATOR FUNCTIONS
// ============================================================================

/**
 * Validates an asset type declaration.
 * If this fails, the asset type does not exist.
 */
export function validateAssetTypeDeclaration(
  declaration: AssetTypeDeclaration
): AssetValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Required field checks
  if (!declaration.derivation_axis) {
    errors.push(`Asset type ${declaration.asset_type} missing derivation axis`);
  }

  if (!declaration.base_price_source) {
    errors.push(`Asset type ${declaration.asset_type} missing base price source`);
  }

  if (!declaration.valuation_method) {
    errors.push(`Asset type ${declaration.asset_type} missing valuation method`);
  }

  if (!declaration.eligibility_requirements?.required_tables?.length) {
    errors.push(`Asset type ${declaration.asset_type} missing eligibility rules`);
  }

  // Exposure dependency check
  if (
    declaration.exposure_dependency?.requires_exposure_layer &&
    !declaration.exposure_dependency.exposure_type
  ) {
    errors.push(
      `Asset type ${declaration.asset_type} requires exposure layer but no exposure type declared`
    );
  }

  // Determine status
  let status: 'IMPLEMENTED' | 'DECLARED_BUT_UNIMPLEMENTED' | 'INVALID';
  if (errors.length > 0) {
    status = 'INVALID';
  } else if (declaration.exposure_dependency?.requires_exposure_layer) {
    status = 'DECLARED_BUT_UNIMPLEMENTED';
  } else {
    status = 'IMPLEMENTED';
  }

  return {
    valid: errors.length === 0,
    asset_type: declaration.asset_type,
    status,
    errors,
    warnings
  };
}

/**
 * Validates an exposure definition for UI rendering eligibility.
 * Returns false if exposure cannot be shown.
 */
export function validateExposureForUI(
  exposure: ExposureDefinition,
  components: ExposureComponent[]
): { allowed: boolean; reason: string } {
  // Status check
  if (exposure.status !== 'ACTIVE') {
    return {
      allowed: false,
      reason: `Exposure status is ${exposure.status}, must be ACTIVE`
    };
  }

  // Component check
  if (!components || components.length === 0) {
    return {
      allowed: false,
      reason: 'No exposure components defined'
    };
  }

  // Weight validation
  const totalWeight = components.reduce((sum, c) => sum + Number(c.weight), 0);
  if (totalWeight <= 0) {
    return {
      allowed: false,
      reason: 'Total component weight must be > 0'
    };
  }

  return { allowed: true, reason: 'Validation passed' };
}

/**
 * Checks if an asset type is allowed to render in UI.
 */
export function isAssetTypeImplemented(assetType: string): boolean {
  const declaration = ASSET_TYPE_DECLARATIONS[assetType];
  if (!declaration) return false;

  const result = validateAssetTypeDeclaration(declaration);
  return result.status === 'IMPLEMENTED';
}

/**
 * Checks if an asset type requires the exposure layer.
 */
export function requiresExposureLayer(assetType: string): boolean {
  const declaration = ASSET_TYPE_DECLARATIONS[assetType];
  return declaration?.exposure_dependency?.requires_exposure_layer ?? false;
}

/**
 * Gets the derivation axis for an asset type.
 */
export function getDerivationAxis(assetType: string): DerivationAxis | null {
  return ASSET_TYPE_DECLARATIONS[assetType]?.derivation_axis ?? null;
}

/**
 * Gets all asset types for a given derivation axis.
 */
export function getAssetTypesByAxis(axis: DerivationAxis): string[] {
  return Object.entries(ASSET_TYPE_DECLARATIONS)
    .filter(([_, decl]) => decl.derivation_axis === axis)
    .map(([type]) => type);
}

/**
 * Validates all registered asset type declarations.
 * Returns a map of validation results.
 */
export function validateAllAssetTypes(): Map<string, AssetValidationResult> {
  const results = new Map<string, AssetValidationResult>();

  for (const [type, declaration] of Object.entries(ASSET_TYPE_DECLARATIONS)) {
    results.set(type, validateAssetTypeDeclaration(declaration));
  }

  return results;
}

// ============================================================================
// ILLEGAL NAME PATTERNS (Zero-Placeholder Enforcement)
// ============================================================================

const ILLEGAL_NAME_PATTERNS = [
  /^.+ Character$/i,        // "Birds of Prey Character"
  /^.+ Creator$/i,          // "Ace Comics Creator"
  /^.+ Exposure$/i,         // "Gadget Exposure"
  /^Unknown .+$/i,          // "Unknown Hero"
  /^Generic .+$/i,          // "Generic Villain"
  /^Placeholder/i,          // "Placeholder Asset"
  /^\[.+\]$/,               // "[Missing Name]"
  /^TBD/i,                  // "TBD Character"
  /^TODO/i                  // "TODO: Add name"
];

/**
 * Validates that an exposure name is not a placeholder.
 */
export function validateExposureName(name: string): { valid: boolean; reason?: string } {
  if (!name || name.trim().length === 0) {
    return { valid: false, reason: 'Name cannot be empty' };
  }

  for (const pattern of ILLEGAL_NAME_PATTERNS) {
    if (pattern.test(name)) {
      return { valid: false, reason: `Name matches illegal pattern: ${pattern.source}` };
    }
  }

  return { valid: true };
}
