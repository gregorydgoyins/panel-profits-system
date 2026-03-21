export const ASSET_LAYERS = [
  'L0_PRIMARY_EQUITY',
  'L1_EQUITY_SUBTYPE',
  'L2_COMPOSITE',
  'L3_FUND',
  'L4_INDEX',
  'L5_DEBT',
  'L6_DERIVATIVE',
  'L7_SWAP',
] as const;

export type AssetLayer = typeof ASSET_LAYERS[number];

export const LAYER_ORDER: Record<AssetLayer, number> = {
  L0_PRIMARY_EQUITY: 0,
  L1_EQUITY_SUBTYPE: 1,
  L2_COMPOSITE: 2,
  L3_FUND: 3,
  L4_INDEX: 4,
  L5_DEBT: 5,
  L6_DERIVATIVE: 6,
  L7_SWAP: 7,
};

export const EQUITY_SUBTYPES = [
  'KEY_ISSUE_MAJOR',
  'KEY_ISSUE_MINOR',
  'VARIANT',
  'FOREIGN_EDITION',
  'ERROR_PRINT',
  'LIMITED_EDITION',
  'ORIGINAL_ART',
  'COVER_ART',
  'PEDIGREE',
  'CONVENTION_EXCLUSIVE',
  'PROOF',
  'ASHCAN',
  'TREASURY',
  'MAGAZINE',
  'DIGEST',
  'ANIMATION_CEL',
  'PRINTING_PLATE',
  'COMMISSION',
] as const;

export type EquitySubtype = typeof EQUITY_SUBTYPES[number];

export const COMPOSITE_TYPES = [
  'CHARACTER',
  'VILLAIN',
  'TEAM',
  'LOCATION',
  'STRONGHOLD',
  'ARTIFACT',
  'FRANCHISE',
  'UNIVERSE',
  'STORY_ARC',
  'EVENT',
  'PEDIGREE',
  'ROGUES_GALLERY',
] as const;

export type CompositeType = typeof COMPOSITE_TYPES[number];

export const INDEX_TYPES = [
  'CENSUS_POPULATION',
  'SPECULATION_HEAT',
  'MOVIE_IMPACT',
  'AUCTION_TRENDS',
  'GRADING_VOLUME',
  'CONVENTION_SALES',
  'VOLATILITY',
] as const;

export type IndexType = typeof INDEX_TYPES[number];

export const DEBT_TYPES = [
  'PUBLISHER_BOND',
  'MUNICIPAL_BOND',
  'JUNK_BOND',
  'ROYALTY_NOTE',
  'ADAPTATION_NOTE',
  'LICENSING_NOTE',
] as const;

export type DebtType = typeof DEBT_TYPES[number];

export const DERIVATIVE_TYPES = [
  'CALL',
  'PUT',
  'FUTURE',
  'FORWARD',
  'MOVIE_FUTURE',
  'KEY_ISSUE_FUTURE',
  'CENSUS_OPTION',
] as const;

export type DerivativeType = typeof DERIVATIVE_TYPES[number];

export const SWAP_TYPES = [
  'CREDIT_DEFAULT_SWAP',
  'GRADE_UPGRADE_SWAP',
  'VOLATILITY_SWAP',
  'STRUCTURED_NOTE',
] as const;

export type SwapType = typeof SWAP_TYPES[number];

export interface Asset {
  asset_id: string;
  asset_layer: AssetLayer;
  asset_type: string;
  immutable: boolean;
  created_at: Date;
}

export interface PrimaryEquity extends Asset {
  asset_layer: 'L0_PRIMARY_EQUITY';
  issue_id: string;
  anchor_price: number;
  anchor_definition: 'CGC_9_8_UNIVERSAL_FMV';
}

export interface EquitySubtypeAsset extends Asset {
  asset_layer: 'L1_EQUITY_SUBTYPE';
  parent_equity_id: string;
  subtype: EquitySubtype;
}

export interface CompositeAsset extends Asset {
  asset_layer: 'L2_COMPOSITE';
  composite_type: CompositeType;
  constituents: CompositeConstituent[];
}

export interface CompositeConstituent {
  asset_id: string;
  asset_layer: 'L0_PRIMARY_EQUITY' | 'L1_EQUITY_SUBTYPE';
  weight: number;
}

export interface FundAsset extends Asset {
  asset_layer: 'L3_FUND';
  fund_name: string;
  holdings: FundHolding[];
}

export interface FundHolding {
  asset_id: string;
  weight: number;
}

export interface IndexAsset extends Asset {
  asset_layer: 'L4_INDEX';
  index_type: IndexType;
}

export interface DebtAsset extends Asset {
  asset_layer: 'L5_DEBT';
  debt_type: DebtType;
  referenced_asset_ids: string[];
}

export interface DerivativeAsset extends Asset {
  asset_layer: 'L6_DERIVATIVE';
  derivative_type: DerivativeType;
  referenced_asset_ids: string[];
}

export interface SwapAsset extends Asset {
  asset_layer: 'L7_SWAP';
  swap_type: SwapType;
  referenced_asset_ids: string[];
}

export type CanonAsset =
  | PrimaryEquity
  | EquitySubtypeAsset
  | CompositeAsset
  | FundAsset
  | IndexAsset
  | DebtAsset
  | DerivativeAsset
  | SwapAsset;

export const ALLOWED_REFERENCES: Record<AssetLayer, AssetLayer[]> = {
  L0_PRIMARY_EQUITY: [],
  L1_EQUITY_SUBTYPE: ['L0_PRIMARY_EQUITY'],
  L2_COMPOSITE: ['L0_PRIMARY_EQUITY', 'L1_EQUITY_SUBTYPE'],
  L3_FUND: ['L0_PRIMARY_EQUITY', 'L1_EQUITY_SUBTYPE', 'L2_COMPOSITE'],
  L4_INDEX: ['L0_PRIMARY_EQUITY', 'L1_EQUITY_SUBTYPE', 'L2_COMPOSITE', 'L3_FUND'],
  L5_DEBT: ['L2_COMPOSITE', 'L3_FUND'],
  L6_DERIVATIVE: ['L0_PRIMARY_EQUITY', 'L2_COMPOSITE', 'L3_FUND'],
  L7_SWAP: ['L5_DEBT', 'L6_DERIVATIVE'],
};

export const EXECUTION_COST_STAGE = 'POST_EQUITY_PRE_WAV' as const;
