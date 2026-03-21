/**
 * FROZEN UI LABELS
 * Panel Profits Intelligence Bureau - Impossible to Misclassify
 * 
 * These labels are Object.freeze() locked.
 * No dynamic labels. Ever.
 * Violation = build fails.
 */

export const ASSET_CLASS_LABELS = Object.freeze({
  equity: 'EQUITY',
  composite: 'COMPOSITE',
  derivative: 'DERIVATIVE',
  debt: 'DEBT',
  index: 'INDEX'
} as const);

export const ASSET_SUBCLASS_LABELS = Object.freeze({
  graded_comic: 'Graded Comic',
  raw_comic: 'Raw Comic',
  original_art: 'Original Art',
  etf: 'Exchange-Traded Fund',
  fund: 'Managed Fund',
  basket: 'Asset Basket',
  exposure: 'Exposure Asset',
  option: 'Option Contract',
  future: 'Futures Contract',
  swap: 'Variance Swap',
  bond: 'Bond',
  note: 'Note',
  era_index: 'Era Index',
  volatility_index: 'Volatility Index'
} as const);

export const SCARCITY_COLORS = Object.freeze({
  mythic: '#5A2A8A',
  legendary: '#D18A2A',
  epic: '#9A2A4F',
  rare: '#2A5A8A',
  uncommon: '#4A7A5A',
  common: '#5A6A7A'
} as const);

export const ERA_COLORS = Object.freeze({
  golden: '#C9A227',
  silver: '#8A9A9C',
  bronze: '#8B6914',
  copper: '#9A6233',
  modern: '#5A7A6A',
  postmodern: '#6A5A7A',
  independent: '#7A4A6A'
} as const);

export const DERIVATION_AXIS_MAP = Object.freeze({
  DIRECT_OWNERSHIP: 'Direct Ownership',
  AGGREGATED_OWNERSHIP: 'Aggregated Ownership',
  TEMPORAL_PROJECTION: 'Temporal Projection',
  CASHFLOW_RIGHT: 'Cashflow Right'
} as const);

export const EXPOSURE_TYPE_PREFIXES = Object.freeze({
  hero: 'CHR',
  villain: 'CHR',
  antihero: 'CHR',
  henchman: 'CHR',
  team: 'TEM',
  villain_team: 'TEM',
  pet: 'CHR',
  location: 'LOC',
  stronghold: 'LOC',
  artifact: 'ART',
  gadget: 'ART',
  vehicle: 'ART',
  weapon: 'ART',
  franchise: 'FRN',
  creator: 'CRE',
  event: 'EVT',
  arc: 'ARC'
} as const);

export const ETF_TYPE_LABELS = Object.freeze({
  hero_core: 'Hero Core ETF',
  villain_core: 'Villain Core ETF',
  era_index: 'Era Index ETF',
  publisher: 'Publisher ETF',
  creator: 'Creator ETF',
  team: 'Team ETF'
} as const);

export const DERIVATIVE_STATUS_LABELS = Object.freeze({
  ENABLED: 'All Derivatives Enabled',
  PUTS_ONLY: 'Puts Only (High Volatility)',
  DISABLED: 'Derivatives Disabled'
} as const);

export const COVERAGE_TIER_LABELS = Object.freeze({
  INVALID: 'Invalid Coverage',
  THIN: 'Thin Coverage',
  EMERGING: 'Emerging Coverage',
  STABLE: 'Stable Coverage',
  ROBUST: 'Robust Coverage'
} as const);

export const CONFIDENCE_RATING_LABELS = Object.freeze({
  ORACLE_LOCKED: 'Oracle Locked',
  HIGH_CONFIDENCE: 'High Confidence',
  MODERATE: 'Moderate Confidence',
  LOW_CONFIDENCE: 'Low Confidence',
  UNRELIABLE: 'Unreliable'
} as const);

export function generateCanonicalLabel(asset: {
  class: keyof typeof ASSET_CLASS_LABELS;
  subclass?: keyof typeof ASSET_SUBCLASS_LABELS;
  scarcity?: keyof typeof SCARCITY_COLORS;
  era?: keyof typeof ERA_COLORS;
  exposure_type?: keyof typeof EXPOSURE_TYPE_PREFIXES;
}): string {
  const parts: string[] = [];
  
  if (asset.exposure_type && EXPOSURE_TYPE_PREFIXES[asset.exposure_type]) {
    parts.push(EXPOSURE_TYPE_PREFIXES[asset.exposure_type]);
  }
  
  parts.push(ASSET_CLASS_LABELS[asset.class]);
  
  if (asset.subclass && ASSET_SUBCLASS_LABELS[asset.subclass]) {
    parts.push(ASSET_SUBCLASS_LABELS[asset.subclass]);
  }
  
  return parts.join(' · ');
}

export function validateLabel(label: string, expected: string): boolean {
  return label === expected;
}

export type AssetClass = keyof typeof ASSET_CLASS_LABELS;
export type AssetSubclass = keyof typeof ASSET_SUBCLASS_LABELS;
export type ScarcityLevel = keyof typeof SCARCITY_COLORS;
export type EraType = keyof typeof ERA_COLORS;
export type ExposureTypePrefix = keyof typeof EXPOSURE_TYPE_PREFIXES;
