export type MetadataLayer = 'spine' | 'variant' | 'equity';

export type InheritanceDirection = 'inherit' | 'override' | 'isolated';

export type FieldMutability = 'immutable' | 'variant_override' | 'equity_mutable';

export interface FieldInheritanceRule {
  field_name: string;
  source_layer: MetadataLayer;
  mutability: FieldMutability;
  inheritance: InheritanceDirection;
  propagation: 'up' | 'down' | 'none';
  validation_rule?: string;
}

export interface SpineMetadata {
  publisher: string;
  series: string;
  issue_number: string;
  cover_year: number;
  era: string;
  creators: string[];
  characters: string[];
  story_arc?: string;
  crossover_event?: string;
  first_appearance?: string;
}

export interface VariantMetadata {
  variant_type: string;
  cover_artist?: string;
  cover_url?: string;
  is_newsstand: boolean;
  is_direct_edition: boolean;
  print_run?: number;
  distribution_type: 'regular' | 'incentive' | 'exclusive' | 'convention' | 'sketch';
  rarity_modifier: number;
}

export interface EquityMetadata {
  grading_company: 'CGC' | 'CBCS' | 'PGX' | 'RAW';
  grade_label: 'Universal' | 'Modified' | 'Qualified' | 'Signature';
  grade_value: number;
  certification_number?: string;
  signature_details?: {
    signers: string[];
    witnessed: boolean;
    series_signature: boolean;
  };
  current_price: number;
  last_trade_price?: number;
  liquidity_state: 'OPEN' | 'THIN' | 'STRESSED' | 'LOCKED';
}

export const SPINE_FIELD_RULES: Record<keyof SpineMetadata, FieldInheritanceRule> = {
  publisher: {
    field_name: 'publisher',
    source_layer: 'spine',
    mutability: 'immutable',
    inheritance: 'inherit',
    propagation: 'down',
  },
  series: {
    field_name: 'series',
    source_layer: 'spine',
    mutability: 'immutable',
    inheritance: 'inherit',
    propagation: 'down',
  },
  issue_number: {
    field_name: 'issue_number',
    source_layer: 'spine',
    mutability: 'immutable',
    inheritance: 'inherit',
    propagation: 'down',
  },
  cover_year: {
    field_name: 'cover_year',
    source_layer: 'spine',
    mutability: 'immutable',
    inheritance: 'inherit',
    propagation: 'down',
  },
  era: {
    field_name: 'era',
    source_layer: 'spine',
    mutability: 'immutable',
    inheritance: 'inherit',
    propagation: 'down',
  },
  creators: {
    field_name: 'creators',
    source_layer: 'spine',
    mutability: 'immutable',
    inheritance: 'inherit',
    propagation: 'down',
  },
  characters: {
    field_name: 'characters',
    source_layer: 'spine',
    mutability: 'immutable',
    inheritance: 'inherit',
    propagation: 'down',
  },
  story_arc: {
    field_name: 'story_arc',
    source_layer: 'spine',
    mutability: 'immutable',
    inheritance: 'inherit',
    propagation: 'down',
  },
  crossover_event: {
    field_name: 'crossover_event',
    source_layer: 'spine',
    mutability: 'immutable',
    inheritance: 'inherit',
    propagation: 'down',
  },
  first_appearance: {
    field_name: 'first_appearance',
    source_layer: 'spine',
    mutability: 'immutable',
    inheritance: 'inherit',
    propagation: 'down',
  },
};

export const VARIANT_FIELD_RULES: Record<keyof VariantMetadata, FieldInheritanceRule> = {
  variant_type: {
    field_name: 'variant_type',
    source_layer: 'variant',
    mutability: 'variant_override',
    inheritance: 'override',
    propagation: 'down',
  },
  cover_artist: {
    field_name: 'cover_artist',
    source_layer: 'variant',
    mutability: 'variant_override',
    inheritance: 'override',
    propagation: 'down',
  },
  cover_url: {
    field_name: 'cover_url',
    source_layer: 'variant',
    mutability: 'variant_override',
    inheritance: 'override',
    propagation: 'down',
  },
  is_newsstand: {
    field_name: 'is_newsstand',
    source_layer: 'variant',
    mutability: 'variant_override',
    inheritance: 'override',
    propagation: 'down',
  },
  is_direct_edition: {
    field_name: 'is_direct_edition',
    source_layer: 'variant',
    mutability: 'variant_override',
    inheritance: 'override',
    propagation: 'down',
  },
  print_run: {
    field_name: 'print_run',
    source_layer: 'variant',
    mutability: 'variant_override',
    inheritance: 'override',
    propagation: 'down',
  },
  distribution_type: {
    field_name: 'distribution_type',
    source_layer: 'variant',
    mutability: 'variant_override',
    inheritance: 'override',
    propagation: 'down',
  },
  rarity_modifier: {
    field_name: 'rarity_modifier',
    source_layer: 'variant',
    mutability: 'variant_override',
    inheritance: 'override',
    propagation: 'down',
  },
};

export const EQUITY_FIELD_RULES: Record<keyof EquityMetadata, FieldInheritanceRule> = {
  grading_company: {
    field_name: 'grading_company',
    source_layer: 'equity',
    mutability: 'equity_mutable',
    inheritance: 'isolated',
    propagation: 'none',
  },
  grade_label: {
    field_name: 'grade_label',
    source_layer: 'equity',
    mutability: 'equity_mutable',
    inheritance: 'isolated',
    propagation: 'none',
  },
  grade_value: {
    field_name: 'grade_value',
    source_layer: 'equity',
    mutability: 'equity_mutable',
    inheritance: 'isolated',
    propagation: 'none',
  },
  certification_number: {
    field_name: 'certification_number',
    source_layer: 'equity',
    mutability: 'equity_mutable',
    inheritance: 'isolated',
    propagation: 'none',
  },
  signature_details: {
    field_name: 'signature_details',
    source_layer: 'equity',
    mutability: 'equity_mutable',
    inheritance: 'isolated',
    propagation: 'none',
  },
  current_price: {
    field_name: 'current_price',
    source_layer: 'equity',
    mutability: 'equity_mutable',
    inheritance: 'isolated',
    propagation: 'none',
  },
  last_trade_price: {
    field_name: 'last_trade_price',
    source_layer: 'equity',
    mutability: 'equity_mutable',
    inheritance: 'isolated',
    propagation: 'none',
  },
  liquidity_state: {
    field_name: 'liquidity_state',
    source_layer: 'equity',
    mutability: 'equity_mutable',
    inheritance: 'isolated',
    propagation: 'none',
  },
};

export interface InheritanceViolation {
  field_name: string;
  source_layer: MetadataLayer;
  target_layer: MetadataLayer;
  violation_type: 'immutable_override' | 'upward_propagation' | 'cross_layer_mutation';
  message: string;
}

export function validateFieldUpdate(
  field_name: string,
  current_layer: MetadataLayer,
  update_source_layer: MetadataLayer
): InheritanceViolation | null {
  const allRules = {
    ...SPINE_FIELD_RULES,
    ...VARIANT_FIELD_RULES,
    ...EQUITY_FIELD_RULES,
  };
  
  const rule = allRules[field_name as keyof typeof allRules];
  if (!rule) return null;
  
  if (rule.mutability === 'immutable' && update_source_layer !== rule.source_layer) {
    return {
      field_name,
      source_layer: update_source_layer,
      target_layer: current_layer,
      violation_type: 'immutable_override',
      message: `Cannot modify immutable spine field '${field_name}' from ${update_source_layer} layer`,
    };
  }
  
  if (rule.propagation === 'none' && update_source_layer !== current_layer) {
    if (
      (current_layer === 'spine' && update_source_layer === 'variant') ||
      (current_layer === 'spine' && update_source_layer === 'equity') ||
      (current_layer === 'variant' && update_source_layer === 'equity')
    ) {
      return {
        field_name,
        source_layer: update_source_layer,
        target_layer: current_layer,
        violation_type: 'upward_propagation',
        message: `Equity state field '${field_name}' cannot propagate upward to ${current_layer} layer`,
      };
    }
  }
  
  return null;
}

export function canFieldPropagate(
  field_name: string,
  from_layer: MetadataLayer,
  to_layer: MetadataLayer
): boolean {
  const allRules = {
    ...SPINE_FIELD_RULES,
    ...VARIANT_FIELD_RULES,
    ...EQUITY_FIELD_RULES,
  };
  
  const rule = allRules[field_name as keyof typeof allRules];
  if (!rule) return false;
  
  if (rule.propagation === 'none') return false;
  
  if (rule.propagation === 'down') {
    const layerOrder: MetadataLayer[] = ['spine', 'variant', 'equity'];
    const fromIndex = layerOrder.indexOf(from_layer);
    const toIndex = layerOrder.indexOf(to_layer);
    return toIndex > fromIndex;
  }
  
  if (rule.propagation === 'up') {
    const layerOrder: MetadataLayer[] = ['spine', 'variant', 'equity'];
    const fromIndex = layerOrder.indexOf(from_layer);
    const toIndex = layerOrder.indexOf(to_layer);
    return toIndex < fromIndex;
  }
  
  return false;
}

export function getEffectiveValue<T>(
  field_name: string,
  spine_value: T | undefined,
  variant_value: T | undefined,
  equity_value: T | undefined
): { value: T | undefined; source_layer: MetadataLayer } {
  const allRules = {
    ...SPINE_FIELD_RULES,
    ...VARIANT_FIELD_RULES,
    ...EQUITY_FIELD_RULES,
  };
  
  const rule = allRules[field_name as keyof typeof allRules];
  if (!rule) {
    return { value: equity_value ?? variant_value ?? spine_value, source_layer: 'equity' };
  }
  
  switch (rule.inheritance) {
    case 'inherit':
      return { value: spine_value, source_layer: 'spine' };
      
    case 'override':
      if (variant_value !== undefined) {
        return { value: variant_value, source_layer: 'variant' };
      }
      return { value: spine_value, source_layer: 'spine' };
      
    case 'isolated':
      return { value: equity_value, source_layer: 'equity' };
      
    default:
      return { value: spine_value, source_layer: 'spine' };
  }
}

export function getFieldMutability(field_name: string): FieldMutability | null {
  const allRules = {
    ...SPINE_FIELD_RULES,
    ...VARIANT_FIELD_RULES,
    ...EQUITY_FIELD_RULES,
  };
  
  const rule = allRules[field_name as keyof typeof allRules];
  return rule?.mutability ?? null;
}

export function getFieldSourceLayer(field_name: string): MetadataLayer | null {
  const allRules = {
    ...SPINE_FIELD_RULES,
    ...VARIANT_FIELD_RULES,
    ...EQUITY_FIELD_RULES,
  };
  
  const rule = allRules[field_name as keyof typeof allRules];
  return rule?.source_layer ?? null;
}

export function isSpineField(field_name: string): boolean {
  return field_name in SPINE_FIELD_RULES;
}

export function isVariantField(field_name: string): boolean {
  return field_name in VARIANT_FIELD_RULES;
}

export function isEquityField(field_name: string): boolean {
  return field_name in EQUITY_FIELD_RULES;
}

export default {
  SPINE_FIELD_RULES,
  VARIANT_FIELD_RULES,
  EQUITY_FIELD_RULES,
  validateFieldUpdate,
  canFieldPropagate,
  getEffectiveValue,
  getFieldMutability,
  getFieldSourceLayer,
  isSpineField,
  isVariantField,
  isEquityField,
};
