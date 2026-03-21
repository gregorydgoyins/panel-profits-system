/**
 * EXPOSURE CLASSIFIER
 * Panel Profits Intelligence Bureau
 * 
 * Three canonical states (mutually exclusive):
 * - CAPITALIZED: tradable (≥3 components, weights close, canon OK)
 * - UNDER_CONSTRUCTION: visible, blocked (has components, not complete)
 * - ARCHIVAL: reference only (no components)
 * 
 * Rule: Nothing is deleted. Only CAPITALIZED is tradable.
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

type ExposureState = 'CAPITALIZED' | 'UNDER_CONSTRUCTION' | 'ARCHIVAL';

interface ClassificationResult {
  exposure_id: string;
  canonical_name: string;
  previous_state: string;
  new_state: ExposureState;
  reason: string;
  component_count: number;
  weight_sum: number;
  canonical_confidence: number;
}

const CLASSIFICATION_GATES = {
  MIN_COMPONENTS: 3,
  WEIGHT_SUM_MIN: 0.98,
  WEIGHT_SUM_MAX: 1.02,
  MIN_CANONICAL_CONFIDENCE: 0.85
};

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

let supabase: SupabaseClient | null = null;

if (supabaseUrl && supabaseKey) {
  supabase = createClient(supabaseUrl, supabaseKey);
}

function getClient(): SupabaseClient {
  if (!supabase) {
    throw new Error('[CLASSIFIER] Supabase client not configured');
  }
  return supabase;
}

export async function classifyExposure(exposureId: string): Promise<ClassificationResult | null> {
  const client = getClient();
  
  const { data: exposure, error: expError } = await client
    .from('exposure_definitions')
    .select('id, canonical_name, exposure_type, exposure_state')
    .eq('id', exposureId)
    .single();
    
  if (expError || !exposure) {
    console.error(`[CLASSIFIER] Exposure not found: ${exposureId} - ${expError?.message || 'unknown error'}`);
    return null;
  }
  
  const currentState = exposure.exposure_state || 'UNDER_CONSTRUCTION';
  
  const { data: components } = await client
    .from('exposure_components')
    .select('id, weight')
    .eq('exposure_id', exposureId);
    
  const componentCount = components?.length || 0;
  const weightSum = components?.reduce((sum, c) => sum + (Number(c.weight) || 0), 0) || 0;
  
  // Check canonical links count (decoupled from Oracle attestations)
  // This allows classification to run BEFORE Oracle
  let canonicalLinks = 0;
  // Character exposures are identified by exposure_type
  const isCharacterExposure = exposure.exposure_type === 'CHARACTER';
  
  if (isCharacterExposure) {
    const { count } = await client
      .from('canonical_issue_links')
      .select('*', { count: 'exact', head: true })
      .eq('exposure_id', exposureId)
      .gte('confidence', 85);
    canonicalLinks = count || 0;
  }
  
  // Classification logic (non-negotiable)
  let newState: ExposureState;
  let reason: string;
  
  const weightOk = weightSum >= CLASSIFICATION_GATES.WEIGHT_SUM_MIN && 
                   weightSum <= CLASSIFICATION_GATES.WEIGHT_SUM_MAX;
  const componentsOk = componentCount >= CLASSIFICATION_GATES.MIN_COMPONENTS;
  // For character exposures: need canonical links. For others: just components
  const canonOk = !isCharacterExposure || canonicalLinks >= 3;
  
  if (componentsOk && weightOk && canonOk) {
    newState = 'CAPITALIZED';
    reason = 'Fully capitalized: ≥3 components, weights closed, canon approved';
  } else if (componentCount > 0) {
    newState = 'UNDER_CONSTRUCTION';
    const issues: string[] = [];
    if (!componentsOk) issues.push(`${componentCount}/3 components`);
    if (!weightOk) issues.push(`weight sum ${weightSum.toFixed(3)}`);
    if (!canonOk) issues.push(`canonical links ${canonicalLinks}/3`);
    reason = `Under construction: ${issues.join(', ')}`;
  } else {
    newState = 'ARCHIVAL';
    reason = 'No components - archival only';
  }
  
  return {
    exposure_id: exposureId,
    canonical_name: exposure.canonical_name,
    previous_state: currentState,
    new_state: newState,
    reason,
    component_count: componentCount,
    weight_sum: weightSum,
    canonical_confidence: isCharacterExposure ? canonicalLinks / 3 : 1.0
  };
}

export async function updateExposureState(
  exposureId: string, 
  state: ExposureState
): Promise<boolean> {
  const client = getClient();
  
  const { error } = await client
    .from('exposure_definitions')
    .update({ exposure_state: state })
    .eq('id', exposureId);
    
  if (error) {
    console.error(`[CLASSIFIER] Failed to update state: ${error.message}`);
    return false;
  }
  
  return true;
}

export async function runClassification(): Promise<{
  total: number;
  capitalized: number;
  under_construction: number;
  archival: number;
  state_changes: number;
}> {
  console.log('[CLASSIFIER] Starting exposure classification...\n');
  
  const client = getClient();
  
  const { data: exposures, error } = await client
    .from('exposure_definitions')
    .select('id, canonical_name')
    .in('status', ['DECLARED', 'ACTIVE']);
    
  if (error || !exposures) {
    console.error('[CLASSIFIER] Failed to fetch exposures:', error);
    return { total: 0, capitalized: 0, under_construction: 0, archival: 0, state_changes: 0 };
  }
  
  console.log(`[CLASSIFIER] Classifying ${exposures.length} exposures\n`);
  
  const counts = { capitalized: 0, under_construction: 0, archival: 0 };
  let stateChanges = 0;
  
  for (const exposure of exposures) {
    const result = await classifyExposure(exposure.id);
    
    if (result) {
      counts[result.new_state.toLowerCase() as keyof typeof counts]++;
      
      const stateChanged = result.previous_state !== result.new_state;
      
      // Write state change to Supabase
      if (stateChanged) {
        stateChanges++;
        await updateExposureState(exposure.id, result.new_state);
      }
      
      const stateIndicator = result.new_state === 'CAPITALIZED' ? '✓' : 
                             result.new_state === 'UNDER_CONSTRUCTION' ? '⚠' : '○';
      console.log(`[CLASSIFIER] ${stateIndicator} ${result.canonical_name}: ${result.new_state}${stateChanged ? ' (updated)' : ''}`);
      console.log(`  ${result.component_count} components, weight ${result.weight_sum.toFixed(3)}, ${result.reason}`);
    }
  }
  
  console.log(`\n[CLASSIFIER] Classification complete:`);
  console.log(`  CAPITALIZED: ${counts.capitalized} (tradable)`);
  console.log(`  UNDER_CONSTRUCTION: ${counts.under_construction} (blocked)`);
  console.log(`  ARCHIVAL: ${counts.archival} (reference only)`);
  console.log(`  State changes: ${stateChanges}`);
  
  return {
    total: exposures.length,
    ...counts,
    state_changes: stateChanges
  };
}

if (require.main === module) {
  // Check CANON_LOCK first
  if (process.env.CANON_LOCK === 'true') {
    console.error('[CLASSIFIER] CANON LOCK ACTIVE — writes disabled');
    process.exit(1);
  }
  
  runClassification()
    .then(result => {
      console.log('\n[CLASSIFIER] Final result:', result);
      process.exit(0);
    })
    .catch(err => {
      console.error('[CLASSIFIER] Fatal error:', err);
      process.exit(1);
    });
}
