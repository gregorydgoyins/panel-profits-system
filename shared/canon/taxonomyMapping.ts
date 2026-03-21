import { AssetLayer, EquitySubtype, CompositeType } from './types';

type LegacyEconomicIdentity = 'EQUITY' | 'COMPOSITE' | 'DERIVATIVE' | 'DEBT' | 'INDEX';
type LegacyDerivationAxis = 'DIRECT_OWNERSHIP' | 'AGGREGATED_OWNERSHIP' | 'TEMPORAL_PROJECTION' | 'CASHFLOW_RIGHT' | 'INFORMATIONAL';

export interface LegacyTaxonomyMapping {
  legacyIdentity: LegacyEconomicIdentity;
  legacyDerivation: LegacyDerivationAxis;
  canonLayer: AssetLayer;
  canonSubtypes: string[];
  notes: string;
}

export const TAXONOMY_MAP: LegacyTaxonomyMapping[] = [
  {
    legacyIdentity: 'EQUITY',
    legacyDerivation: 'DIRECT_OWNERSHIP',
    canonLayer: 'L0_PRIMARY_EQUITY',
    canonSubtypes: ['COMIC_ISSUE'],
    notes: 'Direct 1:1 mapping. Primary equity = single comic issue with CGC 9.8 anchor.',
  },
  {
    legacyIdentity: 'COMPOSITE',
    legacyDerivation: 'AGGREGATED_OWNERSHIP',
    canonLayer: 'L2_COMPOSITE',
    canonSubtypes: [
      'CHARACTER', 'VILLAIN', 'TEAM', 'LOCATION', 'STRONGHOLD',
      'ARTIFACT', 'FRANCHISE', 'UNIVERSE', 'STORY_ARC', 'EVENT',
      'PEDIGREE', 'ROGUES_GALLERY',
    ],
    notes: 'Legacy COMPOSITE splits into 12 distinct composite types. Legacy exposures map here.',
  },
  {
    legacyIdentity: 'DERIVATIVE',
    legacyDerivation: 'TEMPORAL_PROJECTION',
    canonLayer: 'L6_DERIVATIVE',
    canonSubtypes: ['CALL', 'PUT', 'FUTURE', 'FORWARD', 'MOVIE_FUTURE', 'KEY_ISSUE_FUTURE', 'CENSUS_OPTION'],
    notes: 'Legacy DERIVATIVE maps to L6. Swaps now have their own layer (L7).',
  },
  {
    legacyIdentity: 'DEBT',
    legacyDerivation: 'CASHFLOW_RIGHT',
    canonLayer: 'L5_DEBT',
    canonSubtypes: ['PUBLISHER_BOND', 'MUNICIPAL_BOND', 'JUNK_BOND', 'ROYALTY_NOTE', 'ADAPTATION_NOTE', 'LICENSING_NOTE'],
    notes: 'Legacy DEBT maps to L5. Debt may ONLY reference L2/L3, never L0.',
  },
  {
    legacyIdentity: 'INDEX',
    legacyDerivation: 'INFORMATIONAL',
    canonLayer: 'L4_INDEX',
    canonSubtypes: [
      'CENSUS_POPULATION', 'SPECULATION_HEAT', 'MOVIE_IMPACT',
      'AUCTION_TRENDS', 'GRADING_VOLUME', 'CONVENTION_SALES', 'VOLATILITY',
    ],
    notes: 'Legacy INDEX maps to L4. Indices measure, never hold or trade directly.',
  },
];

export const LEGACY_EXPOSURE_TO_COMPOSITE: Record<string, CompositeType> = {
  'CHARACTER_HERO': 'CHARACTER',
  'CHARACTER_VILLAIN': 'VILLAIN',
  'TEAM': 'TEAM',
  'CITY': 'LOCATION',
  'LOCATION': 'LOCATION',
  'STRONGHOLD': 'STRONGHOLD',
  'ARTIFACT': 'ARTIFACT',
  'FRANCHISE': 'FRANCHISE',
  'UNIVERSE': 'UNIVERSE',
  'STORY_ARC': 'STORY_ARC',
  'CROSSOVER_EVENT': 'EVENT',
  'PEDIGREE_COLLECTION': 'PEDIGREE',
  'ROGUES_GALLERY': 'ROGUES_GALLERY',
};

export const NEW_LAYERS_NOT_IN_LEGACY = [
  {
    layer: 'L1_EQUITY_SUBTYPE' as AssetLayer,
    description: 'NEW: Previously key issues were just a boolean tag (is_key). Now 18 first-class subtypes.',
    types: [
      'KEY_ISSUE_MAJOR', 'KEY_ISSUE_MINOR', 'VARIANT', 'FOREIGN_EDITION',
      'ERROR_PRINT', 'LIMITED_EDITION', 'ORIGINAL_ART', 'COVER_ART',
      'PEDIGREE', 'CONVENTION_EXCLUSIVE', 'PROOF', 'ASHCAN',
      'TREASURY', 'MAGAZINE', 'DIGEST', 'ANIMATION_CEL',
      'PRINTING_PLATE', 'COMMISSION',
    ],
  },
  {
    layer: 'L3_FUND' as AssetLayer,
    description: 'NEW: Funds/Baskets were grouped under COMPOSITE in old system. Now separate layer.',
    types: ['FUND', 'ETF', 'BASKET'],
  },
  {
    layer: 'L7_SWAP' as AssetLayer,
    description: 'NEW: Swaps were grouped under DERIVATIVE in old system. Now separate layer.',
    types: ['CREDIT_DEFAULT_SWAP', 'GRADE_UPGRADE_SWAP', 'VOLATILITY_SWAP', 'STRUCTURED_NOTE'],
  },
];

export function mapLegacyIdentityToCanonLayer(identity: LegacyEconomicIdentity): AssetLayer {
  const mapping = TAXONOMY_MAP.find(m => m.legacyIdentity === identity);
  if (!mapping) {
    throw new Error(`Cannot map legacy identity '${identity}' to canon layer`);
  }
  return mapping.canonLayer;
}

export function mapLegacyExposureToCompositeType(legacyExposureType: string): CompositeType | null {
  return LEGACY_EXPOSURE_TO_COMPOSITE[legacyExposureType] ?? null;
}

export function isLegacyTypeDeprecated(legacyType: string): boolean {
  const deprecatedTypes = [
    'SWAP',
    'STRUCTURED_PRODUCT',
    'CDS',
  ];
  return deprecatedTypes.includes(legacyType);
}

export function getLegacyMigrationStatus(): {
  mapped: number;
  newLayers: number;
  deprecated: number;
  total: number;
} {
  const mapped = TAXONOMY_MAP.reduce((sum, m) => sum + m.canonSubtypes.length, 0);
  const newLayers = NEW_LAYERS_NOT_IN_LEGACY.reduce((sum, l) => sum + l.types.length, 0);
  return {
    mapped,
    newLayers,
    deprecated: 3,
    total: mapped + newLayers,
  };
}
