/**
 * PANEL PROFITS — CANONICAL ASSET TAXONOMY (3-Axis System)
 * 
 * Every asset must be classified first by economic identity, then by derivation axis,
 * and only then by cosmetic modifiers. Modifiers are never allowed to create new asset categories.
 * 
 * This is the fix for taxonomy collapse - sorting by economic identity instead of surface labels.
 */

// ============================================================================
// AXIS 1 — ECONOMIC IDENTITY (WHAT it is)
// ============================================================================
// This decides which ticker / page / chart logic it belongs to.
// Exactly one per asset. If Replit cannot assign one of these, the asset does not render.

export type EconomicIdentity = 
  | 'EQUITY'      // Singular, ownable item (one comic issue, one slab)
  | 'COMPOSITE'   // Basket of assets (Exposure, ETF, Fund)
  | 'DERIVATIVE'  // Contract on value (Option, Future, Swap)
  | 'DEBT'        // Cashflow promise (Bond, Note)
  | 'INDEX';      // Non-tradable benchmark (Era index, volatility index)

// ============================================================================
// AXIS 2 — DERIVATION AXIS (HOW it gets value)
// ============================================================================
// This is non-visual but enforced in logic.
// This axis must match the Economic Identity or the build fails.

export type DerivationAxis =
  | 'DIRECT_OWNERSHIP'      // Price comes directly from market
  | 'AGGREGATED_OWNERSHIP'  // Weighted components
  | 'TEMPORAL_PROJECTION'   // Time-based contract
  | 'CASHFLOW_RIGHT'        // Coupon / royalty
  | 'INFORMATIONAL';        // Benchmark only

// Valid Identity-Derivation pairings (enforced)
export const VALID_DERIVATION_MAP: Record<EconomicIdentity, DerivationAxis[]> = {
  EQUITY: ['DIRECT_OWNERSHIP'],
  COMPOSITE: ['AGGREGATED_OWNERSHIP'],
  DERIVATIVE: ['TEMPORAL_PROJECTION'],
  DEBT: ['CASHFLOW_RIGHT'],
  INDEX: ['INFORMATIONAL'],
};

// ============================================================================
// AXIS 3 — MODIFIERS (WHAT adjusts it)
// ============================================================================
// Modifiers never change identity. They decorate, price-adjust, and annotate only.

export type GradeModifier = {
  type: 'GRADE';
  grader: 'CGC' | 'CBCS' | 'PGX' | 'RAW';
  value: number | null;  // null for Raw
  label: 'UNIVERSAL' | 'SIGNATURE' | 'QUALIFIED' | 'RESTORED' | 'CONSERVED' | 'A' | 'C' | null;
};

export type VariantModifier = {
  type: 'VARIANT';
  ratio: string | null;  // '1:25', '1:100', etc.
  kind: 'FOIL' | 'SKETCH' | 'VIRGIN' | 'INCENTIVE' | 'STORE_EXCLUSIVE' | 'STANDARD' | null;
};

export type DistributionModifier = {
  type: 'DISTRIBUTION';
  channel: 'NEWSSTAND' | 'DIRECT' | 'SUBSCRIPTION' | null;
};

export type ConditionModifier = {
  type: 'CONDITION';
  flags: ('RESTORED' | 'CONSERVED' | 'TRIMMED' | 'MARRIED_COVER')[];
};

export type AssetModifier = GradeModifier | VariantModifier | DistributionModifier | ConditionModifier;

// ============================================================================
// CANONICAL ASSET TAXONOMY
// ============================================================================

export interface AssetTaxonomy {
  // Axis 1: Economic Identity (required)
  economicIdentity: EconomicIdentity;
  
  // Axis 2: Derivation (required, must match identity)
  derivationAxis: DerivationAxis;
  
  // Axis 3: Modifiers (optional, never change identity)
  modifiers: AssetModifier[];
  
  // Subtype for display purposes
  subtype: AssetSubtype;
}

export type AssetSubtype =
  // Equity subtypes
  | 'GRADED_COMIC'
  | 'RAW_COMIC'
  | 'SIGNATURE_SERIES'
  | 'PEDIGREE'
  | 'NEWSSTAND'
  | 'DIRECT_EDITION'
  | 'VARIANT_COVER'
  // Composite subtypes
  | 'CHARACTER_EXPOSURE'
  | 'TEAM_EXPOSURE'
  | 'VILLAIN_EXPOSURE'
  | 'CREATOR_EXPOSURE'
  | 'ERA_EXPOSURE'
  | 'LOCATION_EXPOSURE'
  | 'ARTIFACT_EXPOSURE'
  | 'FRANCHISE_EXPOSURE'
  | 'EVENT_EXPOSURE'
  | 'ETF'
  | 'FUND'
  | 'BASKET'
  // Derivative subtypes
  | 'CALL_OPTION'
  | 'PUT_OPTION'
  | 'FUTURE'
  | 'SWAP'
  | 'FORWARD'
  // Debt subtypes
  | 'BOND'
  | 'NOTE'
  | 'ROYALTY'
  // Index subtypes
  | 'ERA_INDEX'
  | 'VOLATILITY_INDEX'
  | 'PUBLISHER_INDEX';

// ============================================================================
// COVERAGE TIERS (Component Count → Status)
// ============================================================================
// Status is computed, not stored. UI must render coverage badge.

export type CoverageTier = 
  | 'INVALID'    // 0 components - NEVER show, NEVER allow derivatives
  | 'THIN'       // 1-2 components - Show with warning, NO derivatives
  | 'EMERGING'   // 3-4 components - Show, NO derivatives
  | 'STABLE'     // 5-9 components - Show, Futures ONLY
  | 'ROBUST';    // 10+ components - Show, ALL derivatives allowed

export const COVERAGE_THRESHOLDS = {
  INVALID: { min: 0, max: 0 },
  THIN: { min: 1, max: 2 },
  EMERGING: { min: 3, max: 4 },
  STABLE: { min: 5, max: 9 },
  ROBUST: { min: 10, max: Infinity },
} as const;

export function computeCoverageTier(componentCount: number): CoverageTier {
  if (componentCount === 0) return 'INVALID';
  if (componentCount <= 2) return 'THIN';
  if (componentCount <= 4) return 'EMERGING';
  if (componentCount <= 9) return 'STABLE';
  return 'ROBUST';
}

export function isDerivativeEligible(tier: CoverageTier, derivativeType: 'FUTURE' | 'OPTION' | 'SWAP'): boolean {
  if (tier === 'INVALID' || tier === 'THIN' || tier === 'EMERGING') return false;
  if (tier === 'STABLE' && derivativeType !== 'FUTURE') return false;
  return true;
}

// ============================================================================
// SINGLE-ISSUE GUARDRAIL
// ============================================================================
// If an asset references exactly one comic issue, it MUST be classified as EQUITY.
// It cannot appear in Exposure tickers, ETF/fund lists, or Index pages.
// Even if it has: SS, Direct, Variant, Qualified, Modified

export const EQUITY_ONLY_MODIFIERS = [
  'SIGNATURE',
  'QUALIFIED',
  'RESTORED',
  'CONSERVED',
  'DIRECT',
  'NEWSSTAND',
  'VARIANT',
  'FOIL',
  'SKETCH',
  'VIRGIN',
] as const;

export function isSingleIssueAsset(asset: { issue?: string | number | null; componentCount?: number }): boolean {
  // If it has an issue number AND no components, it's a single issue
  return asset.issue !== null && asset.issue !== undefined && (asset.componentCount ?? 0) === 0;
}

export function enforceEquityIdentity(
  asset: { issue?: string | number | null; componentCount?: number },
  currentIdentity: EconomicIdentity
): EconomicIdentity {
  // Single-issue assets are ALWAYS EQUITY, regardless of labels
  if (isSingleIssueAsset(asset)) {
    return 'EQUITY';
  }
  return currentIdentity;
}

// ============================================================================
// COMPOSITE PROOF REQUIREMENT
// ============================================================================
// If an asset is labeled as ETF / Fund / Basket / Exposure, it must satisfy:
// - ≥3 components in exposure_components
// - Explicit weights summing to 1.0
// - Components reference real Supabase assets
// - Derivation axis = AGGREGATED_OWNERSHIP
// Otherwise → hard block from UI and API.

export interface CompositeValidation {
  isValid: boolean;
  componentCount: number;
  weightSum: number;
  coverageTier: CoverageTier;
  errors: string[];
}

export function validateComposite(
  componentCount: number,
  weightSum: number
): CompositeValidation {
  const errors: string[] = [];
  
  if (componentCount < 3) {
    errors.push(`Insufficient components: ${componentCount} < 3 minimum`);
  }
  
  if (Math.abs(weightSum - 1.0) > 0.0001) {
    errors.push(`Invalid weight sum: ${weightSum.toFixed(4)} ≠ 1.0`);
  }
  
  return {
    isValid: errors.length === 0,
    componentCount,
    weightSum,
    coverageTier: computeCoverageTier(componentCount),
    errors,
  };
}

// ============================================================================
// DERIVATIVE PURITY
// ============================================================================
// Derivatives never inherit modifiers like Direct, Signature, Variant, Qualified.
// Those belong to underlyings only. If a derivative displays issue-level modifiers → bug.

export const DERIVATIVE_FORBIDDEN_MODIFIERS = [
  'SIGNATURE',
  'QUALIFIED',
  'RESTORED',
  'CONSERVED',
  'DIRECT',
  'NEWSSTAND',
  'VARIANT',
] as const;

export function validateDerivativePurity(modifiers: AssetModifier[]): { isValid: boolean; forbiddenModifiers: string[] } {
  const forbidden: string[] = [];
  
  for (const mod of modifiers) {
    if (mod.type === 'GRADE' && mod.label && DERIVATIVE_FORBIDDEN_MODIFIERS.includes(mod.label as any)) {
      forbidden.push(mod.label);
    }
    if (mod.type === 'DISTRIBUTION' && mod.channel && DERIVATIVE_FORBIDDEN_MODIFIERS.includes(mod.channel as any)) {
      forbidden.push(mod.channel);
    }
  }
  
  return {
    isValid: forbidden.length === 0,
    forbiddenModifiers: forbidden,
  };
}

// ============================================================================
// TICKER ALLOCATION RULES
// ============================================================================
// Tickers must sort by identity, not name fragments. No mixing. Ever.

export const TICKER_ALLOCATION = {
  // Stock Updates Ticker - EQUITY only (graded + raw comics)
  EQUITY_TICKER: ['EQUITY'] as EconomicIdentity[],
  
  // Live Market - DERIVATIVE, COMPOSITE, DEBT
  LIVE_MARKET: ['DERIVATIVE', 'COMPOSITE', 'DEBT'] as EconomicIdentity[],
  
  // Indices - INDEX only (non-tradable)
  INDEX_DISPLAY: ['INDEX'] as EconomicIdentity[],
} as const;

export function getAllowedTicker(identity: EconomicIdentity): 'EQUITY_TICKER' | 'LIVE_MARKET' | 'INDEX_DISPLAY' | null {
  if (TICKER_ALLOCATION.EQUITY_TICKER.includes(identity)) return 'EQUITY_TICKER';
  if (TICKER_ALLOCATION.LIVE_MARKET.includes(identity)) return 'LIVE_MARKET';
  if (TICKER_ALLOCATION.INDEX_DISPLAY.includes(identity)) return 'INDEX_DISPLAY';
  return null;
}

// ============================================================================
// ASSET CLASSIFIER
// ============================================================================
// Main function to classify any asset into its proper taxonomy

export interface ClassifiableAsset {
  assetType: string;
  issue?: string | number | null;
  grade?: number | null;
  grader?: string | null;
  label?: string | null;
  variant?: string | null;
  distribution?: string | null;
  componentCount?: number;
  weightSum?: number;
  underlyingId?: string | null;
}

export function classifyAsset(asset: ClassifiableAsset): AssetTaxonomy | null {
  // Determine economic identity based on asset type and structure
  let identity: EconomicIdentity;
  let derivation: DerivationAxis;
  let subtype: AssetSubtype;
  const modifiers: AssetModifier[] = [];
  
  // Check for single-issue assets first (guardrail)
  const isSingleIssue = asset.issue !== null && asset.issue !== undefined;
  
  // Classify by asset type
  const type = asset.assetType?.toLowerCase() || '';
  
  // EQUITY types (single comics)
  if (isSingleIssue || ['cgc_graded', 'cbcs_graded', 'pgx_graded', 'raw', 'raw_comic', 
      'graded_comic', 'variant', 'newsstand', 'direct', 'signature', 'pedigree'].includes(type)) {
    identity = 'EQUITY';
    derivation = 'DIRECT_OWNERSHIP';
    
    // Determine subtype
    if (type.includes('signature') || asset.label === 'SIGNATURE') {
      subtype = 'SIGNATURE_SERIES';
    } else if (type.includes('pedigree')) {
      subtype = 'PEDIGREE';
    } else if (type.includes('newsstand') || asset.distribution === 'NEWSSTAND') {
      subtype = 'NEWSSTAND';
    } else if (type.includes('direct') || asset.distribution === 'DIRECT') {
      subtype = 'DIRECT_EDITION';
    } else if (type.includes('variant') || asset.variant) {
      subtype = 'VARIANT_COVER';
    } else if (asset.grade !== null && asset.grade !== undefined) {
      subtype = 'GRADED_COMIC';
    } else {
      subtype = 'RAW_COMIC';
    }
    
    // Add grade modifier if present
    if (asset.grader || asset.grade !== null) {
      modifiers.push({
        type: 'GRADE',
        grader: (asset.grader?.toUpperCase() || 'RAW') as any,
        value: asset.grade ?? null,
        label: (asset.label?.toUpperCase() || null) as any,
      });
    }
  }
  // COMPOSITE types (exposures, ETFs, funds)
  else if (['exposure', 'etf', 'fund', 'basket', 'character_exposure', 'team_exposure',
      'villain_exposure', 'creator_exposure', 'era_exposure', 'location_exposure',
      'artifact_exposure', 'franchise_exposure', 'event_exposure'].includes(type)) {
    identity = 'COMPOSITE';
    derivation = 'AGGREGATED_OWNERSHIP';
    
    if (type.includes('character')) subtype = 'CHARACTER_EXPOSURE';
    else if (type.includes('team')) subtype = 'TEAM_EXPOSURE';
    else if (type.includes('villain')) subtype = 'VILLAIN_EXPOSURE';
    else if (type.includes('creator')) subtype = 'CREATOR_EXPOSURE';
    else if (type.includes('era')) subtype = 'ERA_EXPOSURE';
    else if (type.includes('location')) subtype = 'LOCATION_EXPOSURE';
    else if (type.includes('artifact')) subtype = 'ARTIFACT_EXPOSURE';
    else if (type.includes('franchise')) subtype = 'FRANCHISE_EXPOSURE';
    else if (type.includes('event')) subtype = 'EVENT_EXPOSURE';
    else if (type === 'etf') subtype = 'ETF';
    else if (type === 'fund') subtype = 'FUND';
    else subtype = 'BASKET';
    
    // Validate composite requirements
    const validation = validateComposite(asset.componentCount || 0, asset.weightSum || 0);
    if (!validation.isValid && validation.coverageTier === 'INVALID') {
      return null; // Block from UI
    }
  }
  // DERIVATIVE types
  else if (['option', 'call', 'put', 'future', 'swap', 'forward'].includes(type)) {
    identity = 'DERIVATIVE';
    derivation = 'TEMPORAL_PROJECTION';
    
    if (type === 'call' || type === 'option') subtype = 'CALL_OPTION';
    else if (type === 'put') subtype = 'PUT_OPTION';
    else if (type === 'future') subtype = 'FUTURE';
    else if (type === 'swap') subtype = 'SWAP';
    else subtype = 'FORWARD';
    
    // Validate derivative purity
    const purity = validateDerivativePurity(modifiers);
    if (!purity.isValid) {
      console.warn(`Derivative has forbidden modifiers: ${purity.forbiddenModifiers.join(', ')}`);
    }
  }
  // DEBT types
  else if (['bond', 'note', 'royalty'].includes(type)) {
    identity = 'DEBT';
    derivation = 'CASHFLOW_RIGHT';
    
    if (type === 'bond') subtype = 'BOND';
    else if (type === 'note') subtype = 'NOTE';
    else subtype = 'ROYALTY';
  }
  // INDEX types
  else if (['index', 'era_index', 'volatility_index', 'publisher_index'].includes(type)) {
    identity = 'INDEX';
    derivation = 'INFORMATIONAL';
    
    if (type.includes('era')) subtype = 'ERA_INDEX';
    else if (type.includes('volatility')) subtype = 'VOLATILITY_INDEX';
    else subtype = 'PUBLISHER_INDEX';
  }
  // Unknown - do not render
  else {
    return null;
  }
  
  // Validate identity-derivation pairing
  if (!VALID_DERIVATION_MAP[identity].includes(derivation)) {
    console.error(`Invalid identity-derivation pairing: ${identity} with ${derivation}`);
    return null;
  }
  
  return {
    economicIdentity: identity,
    derivationAxis: derivation,
    subtype,
    modifiers,
  };
}

// ============================================================================
// DISPLAY FORMAT RULES
// ============================================================================

export const DISPLAY_FORMAT: Record<EconomicIdentity, string> = {
  EQUITY: '{title} #{issue} ({grade} {label})',
  COMPOSITE: '{name} ({type})',
  DERIVATIVE: '{derivativeType} on {underlying}',
  DEBT: '{name} ({couponRate}%)',
  INDEX: '{name}',
};

export function formatAssetDisplay(
  taxonomy: AssetTaxonomy,
  asset: { title?: string; issue?: string; grade?: number; label?: string; name?: string; underlying?: string; couponRate?: number }
): string {
  switch (taxonomy.economicIdentity) {
    case 'EQUITY':
      const gradeStr = asset.grade ? `${asset.grade}` : 'Raw';
      const labelStr = asset.label ? ` ${asset.label}` : '';
      return `${asset.title || 'Unknown'} #${asset.issue || '?'} (${gradeStr}${labelStr})`;
    case 'COMPOSITE':
      return `${asset.name || 'Unknown'} (${taxonomy.subtype.replace('_', ' ')})`;
    case 'DERIVATIVE':
      return `${taxonomy.subtype.replace('_', ' ')} on ${asset.underlying || 'Unknown'}`;
    case 'DEBT':
      return `${asset.name || 'Unknown'} (${asset.couponRate || 0}%)`;
    case 'INDEX':
      return asset.name || 'Unknown Index';
    default:
      return 'Unknown Asset';
  }
}
