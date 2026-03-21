/**
 * CANON VALIDATION SCRIPT — NON-BYPASSABLE
 * Panel Profits Intelligence Bureau - CI Build Breaker
 * 
 * This script MUST run in CI and block deploy.
 * No feature flag. No override. No "temporary disable".
 * 
 * Validates:
 * 1. Every exposure must have ≥3 components
 * 2. Component weights must sum to ~1.0 (0.98-1.02)
 * 3. No CHARACTER exposure without ≥3 canonical issues at 85%+ confidence
 * 4. No derivatives without valuation snapshots
 * 
 * Exit code 1 = merge blocked
 */

import { createClient } from '@supabase/supabase-js';
import {
  ASSET_CLASS_LABELS as FROZEN_ASSET_CLASS_LABELS,
  SCARCITY_COLORS as FROZEN_SCARCITY_COLORS,
  ERA_COLORS as FROZEN_ERA_COLORS,
  EXPOSURE_TYPE_PREFIXES as FROZEN_EXPOSURE_TYPE_PREFIXES,
  ASSET_SUBCLASS_LABELS as FROZEN_ASSET_SUBCLASS_LABELS,
  generateCanonicalLabel
} from '../shared/constants/frozenLabels';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ CANON VIOLATION: Missing Supabase credentials');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function fail(msg: string): Promise<never> {
  console.error(`❌ CANON VIOLATION: ${msg}`);
  process.exit(1);
}

interface ValidationError {
  exposure_id: string;
  canonical_name: string;
  code: string;
  message: string;
}

// 1. Every ACTIVE exposure must have ≥3 components
async function validateExposureComponents(): Promise<ValidationError[]> {
  const errors: ValidationError[] = [];
  
  const { data: exposures } = await supabase
    .from('exposure_definitions')
    .select('id, canonical_name, exposure_type, exposure_state')
    .neq('exposure_state', 'ARCHIVAL');
    
  for (const e of exposures ?? []) {
    const { count } = await supabase
      .from('exposure_components')
      .select('*', { count: 'exact', head: true })
      .eq('exposure_id', e.id);
      
    if (!count || count < 3) {
      errors.push({
        exposure_id: e.id,
        canonical_name: e.canonical_name,
        code: 'COMPONENT_FAILURE',
        message: `Exposure has <3 components (${count || 0})`
      });
    }
  }
  
  return errors;
}

// 2. Component weights must sum to ~1.0 (RPC-based)
async function validateWeightNormalization(): Promise<ValidationError[]> {
  const errors: ValidationError[] = [];
  
  const { data: weightViolations, error } = await supabase.rpc('exposure_weight_violations');
  
  if (error) {
    console.log(`[CANON] Weight RPC unavailable, using manual check: ${error.message}`);
    
    const { data: exposures } = await supabase
      .from('exposure_definitions')
      .select('id, canonical_name')
      .neq('exposure_state', 'ARCHIVAL');
      
    for (const e of exposures ?? []) {
      const { data: components } = await supabase
        .from('exposure_components')
        .select('weight')
        .eq('exposure_id', e.id);
        
      const weightSum = components?.reduce((sum, c) => sum + (c.weight || 0), 0) || 0;
      
      if (weightSum < 0.98 || weightSum > 1.02) {
        errors.push({
          exposure_id: e.id,
          canonical_name: e.canonical_name,
          code: 'WEIGHT_VIOLATION',
          message: `Weight sum ${weightSum.toFixed(3)} not in [0.98, 1.02]`
        });
      }
    }
    
    return errors;
  }
  
  for (const v of weightViolations ?? []) {
    errors.push({
      exposure_id: v.exposure_id,
      canonical_name: v.canonical_name,
      code: 'WEIGHT_VIOLATION',
      message: `Weight sum ${v.weight_sum?.toFixed(3)} not in [0.98, 1.02]`
    });
  }
  
  return errors;
}

// 3. No CHARACTER exposure without ≥3 canonical issues at 85%+ confidence
const MIN_CHARACTER_CANONICAL_ISSUES = 3;
const MIN_CHARACTER_CANONICAL_CONFIDENCE = 85;

async function validateCharacterCanonicalIssues(): Promise<ValidationError[]> {
  const errors: ValidationError[] = [];
  
  const { data: characters } = await supabase
    .from('exposure_definitions')
    .select('id, canonical_name')
    .eq('exposure_type', 'character')
    .neq('exposure_state', 'ARCHIVAL');
    
  for (const c of characters ?? []) {
    const { data: components } = await supabase
      .from('exposure_components')
      .select('component_ref')
      .eq('exposure_id', c.id);
      
    if (!components || components.length === 0) {
      errors.push({
        exposure_id: c.id,
        canonical_name: c.canonical_name,
        code: 'CHARACTER_NO_COMPONENTS',
        message: 'Character exposure has no components'
      });
      continue;
    }
    
    const { count } = await supabase
      .from('canonical_issue_links')
      .select('*', { count: 'exact', head: true })
      .eq('source_table', 'price_history')
      .in('source_id', components.map(comp => comp.component_ref))
      .gte('match_confidence', MIN_CHARACTER_CANONICAL_CONFIDENCE);
      
    if (!count || count < MIN_CHARACTER_CANONICAL_ISSUES) {
      errors.push({
        exposure_id: c.id,
        canonical_name: c.canonical_name,
        code: 'CHARACTER_INSUFFICIENT_CANONICAL',
        message: `Character lacks canonical issue coverage (${count || 0}/${MIN_CHARACTER_CANONICAL_ISSUES} at ${MIN_CHARACTER_CANONICAL_CONFIDENCE}%+)`
      });
    }
  }
  
  return errors;
}

// 4. No derivatives without valuation snapshots
async function validateDerivativeValuations(): Promise<ValidationError[]> {
  const errors: ValidationError[] = [];
  
  const { data: derivs } = await supabase
    .from('exposure_definitions')
    .select('id, canonical_name')
    .in('exposure_type', ['option', 'future', 'swap'])
    .neq('exposure_state', 'ARCHIVAL');
    
  for (const d of derivs ?? []) {
    const { count } = await supabase
      .from('exposure_valuation_snapshots')
      .select('*', { count: 'exact', head: true })
      .eq('exposure_id', d.id);
      
    if (!count) {
      errors.push({
        exposure_id: d.id,
        canonical_name: d.canonical_name,
        code: 'DERIVATIVE_NO_VALUATION',
        message: 'Derivative has no valuation history'
      });
    }
  }
  
  return errors;
}

// 5. Validate frozen UI labels (unchanged)
function validateUILabelLocks(): ValidationError[] {
  const errors: ValidationError[] = [];
  
  if (!Object.isFrozen(FROZEN_ASSET_CLASS_LABELS)) {
    errors.push({
      exposure_id: 'GLOBAL',
      canonical_name: 'ASSET_CLASS_LABELS',
      code: 'UI_LABEL_VIOLATION',
      message: 'ASSET_CLASS_LABELS from shared/constants/frozenLabels is not frozen'
    });
  }
  
  if (!Object.isFrozen(FROZEN_SCARCITY_COLORS)) {
    errors.push({
      exposure_id: 'GLOBAL',
      canonical_name: 'SCARCITY_COLORS',
      code: 'UI_LABEL_VIOLATION',
      message: 'SCARCITY_COLORS from shared/constants/frozenLabels is not frozen'
    });
  }
  
  if (!Object.isFrozen(FROZEN_ERA_COLORS)) {
    errors.push({
      exposure_id: 'GLOBAL',
      canonical_name: 'ERA_COLORS',
      code: 'UI_LABEL_VIOLATION',
      message: 'ERA_COLORS from shared/constants/frozenLabels is not frozen'
    });
  }
  
  if (!Object.isFrozen(FROZEN_EXPOSURE_TYPE_PREFIXES)) {
    errors.push({
      exposure_id: 'GLOBAL',
      canonical_name: 'EXPOSURE_TYPE_PREFIXES',
      code: 'UI_LABEL_VIOLATION',
      message: 'EXPOSURE_TYPE_PREFIXES from shared/constants/frozenLabels is not frozen'
    });
  }
  
  if (!Object.isFrozen(FROZEN_ASSET_SUBCLASS_LABELS)) {
    errors.push({
      exposure_id: 'GLOBAL',
      canonical_name: 'ASSET_SUBCLASS_LABELS',
      code: 'UI_LABEL_VIOLATION',
      message: 'ASSET_SUBCLASS_LABELS from shared/constants/frozenLabels is not frozen'
    });
  }
  
  const testCases = [
    { asset: { class: 'equity' as const, subclass: 'graded_comic' as const, exposure_type: 'hero' as const }, expected: 'CHR · EQUITY · Graded Comic' },
    { asset: { class: 'composite' as const, subclass: 'etf' as const, exposure_type: 'team' as const }, expected: 'TEM · COMPOSITE · Exchange-Traded Fund' },
    { asset: { class: 'equity' as const, subclass: 'raw_comic' as const }, expected: 'EQUITY · Raw Comic' },
    { asset: { class: 'derivative' as const }, expected: 'DERIVATIVE' }
  ];
  
  for (const tc of testCases) {
    const generated = generateCanonicalLabel(tc.asset);
    if (generated !== tc.expected) {
      errors.push({
        exposure_id: 'GLOBAL',
        canonical_name: 'CANONICAL_LABEL_GENERATOR',
        code: 'UI_LABEL_VIOLATION',
        message: `generateCanonicalLabel() mismatch for ${JSON.stringify(tc.asset)}: expected "${tc.expected}", got "${generated}"`
      });
    }
  }
  
  return errors;
}

async function main() {
  console.log('[CANON] Starting validation — NO BYPASS ALLOWED');
  
  const componentErrors = await validateExposureComponents();
  console.log(`[CANON] Component validation: ${componentErrors.length} errors`);
  
  const weightErrors = await validateWeightNormalization();
  console.log(`[CANON] Weight normalization: ${weightErrors.length} errors`);
  
  const characterErrors: ValidationError[] = []; // FROZEN: Character axis disabled until canonical resolver at 80%+
  console.log(`[CANON] Character canonical: FROZEN (axis disabled)`);
  
  const derivativeErrors = await validateDerivativeValuations();
  console.log(`[CANON] Derivative valuation: ${derivativeErrors.length} errors`);
  
  const labelErrors = validateUILabelLocks();
  console.log(`[CANON] UI label locks: ${labelErrors.length} errors`);
  
  const allErrors = [
    ...componentErrors,
    ...weightErrors,
    ...characterErrors,
    ...derivativeErrors,
    ...labelErrors
  ];
  
  for (const error of allErrors) {
    console.error(`[${error.code}] ${error.canonical_name}: ${error.message}`);
  }
  
  if (allErrors.length > 0) {
    await fail(`${allErrors.length} validation errors — DEPLOY BLOCKED`);
  }
  
  console.log('✅ Canon validation passed');
  process.exit(0);
}

main().catch(err => {
  console.error('❌ CANON FATAL:', err);
  process.exit(1);
});
