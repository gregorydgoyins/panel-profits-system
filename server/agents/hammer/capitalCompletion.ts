/**
 * CAPITAL COMPLETION
 * Panel Profits Intelligence Bureau
 * 
 * Closes weight gaps without lying.
 * 
 * Three legal ways to close weight:
 * A) Add real canonical components (preferred)
 * B) Assign remainder to UNMODELED_CANON_BUCKET (explicit uncertainty)
 * C) Demote to ARCHIVAL (valid outcome)
 * 
 * Rule: Do NOT normalize existing weights. That is fabricating value.
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

interface CompletionResult {
  exposure_id: string;
  canonical_name: string;
  original_weight_sum: number;
  missing_weight: number;
  action_taken: 'BUCKET_ASSIGNED' | 'ALREADY_COMPLETE' | 'DEMOTED_ARCHIVAL' | 'NEEDS_MANUAL';
  new_weight_sum: number;
  bucket_weight: number;
}

const COMPLETION_RULES = {
  WEIGHT_TOLERANCE_MIN: 0.98,
  WEIGHT_TOLERANCE_MAX: 1.02,
  MAX_BUCKET_CEILING: 0.20,
  BUCKET_NAME: 'UNMODELED_CANON_BUCKET'
};

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

let supabase: SupabaseClient | null = null;

if (supabaseUrl && supabaseKey) {
  supabase = createClient(supabaseUrl, supabaseKey);
}

function getClient(): SupabaseClient {
  if (!supabase) {
    throw new Error('[CAPITAL] Supabase client not configured');
  }
  return supabase;
}

export async function getOrCreateBucketComponent(exposureId: string): Promise<string | null> {
  const client = getClient();
  
  // Find existing bucket by component_type = 'RESIDUAL'
  const { data: existing } = await client
    .from('exposure_components')
    .select('id')
    .eq('exposure_id', exposureId)
    .eq('component_type', 'RESIDUAL')
    .single();
    
  if (existing) {
    return existing.id;
  }
  
  // Create new bucket component using correct Supabase column names
  const { data: newBucket, error } = await client
    .from('exposure_components')
    .insert({
      exposure_id: exposureId,
      component_title: COMPLETION_RULES.BUCKET_NAME,
      component_type: 'RESIDUAL',
      weight: 0,
      rationale: 'Explicit uncertainty bucket for unmodeled canonical value'
    })
    .select('id')
    .single();
    
  if (error) {
    console.error(`[CAPITAL] Failed to create bucket: ${error.message}`);
    return null;
  }
  
  return newBucket?.id || null;
}

export async function completeCapital(exposureId: string): Promise<CompletionResult | null> {
  const client = getClient();
  
  const { data: exposure, error: expError } = await client
    .from('exposure_definitions')
    .select('id, canonical_name')
    .eq('id', exposureId)
    .single();
    
  if (expError || !exposure) {
    console.error(`[CAPITAL] Exposure not found: ${exposureId} - ${expError?.message || 'unknown'}`);
    return null;
  }
  
  const { data: components } = await client
    .from('exposure_components')
    .select('id, component_title, component_type, weight')
    .eq('exposure_id', exposureId);
    
  const componentCount = components?.length || 0;
  // Bucket components are identified by component_type = 'RESIDUAL'
  const nonBucketComponents = components?.filter(c => c.component_type !== 'RESIDUAL') || [];
  const existingBucket = components?.find(c => c.component_type === 'RESIDUAL');
  
  const currentWeightSum = components?.reduce((sum, c) => sum + (Number(c.weight) || 0), 0) || 0;
  const missingWeight = 1.0 - currentWeightSum;
  
  // Already complete?
  if (currentWeightSum >= COMPLETION_RULES.WEIGHT_TOLERANCE_MIN && 
      currentWeightSum <= COMPLETION_RULES.WEIGHT_TOLERANCE_MAX) {
    return {
      exposure_id: exposureId,
      canonical_name: exposure.canonical_name,
      original_weight_sum: currentWeightSum,
      missing_weight: 0,
      action_taken: 'ALREADY_COMPLETE',
      new_weight_sum: currentWeightSum,
      bucket_weight: existingBucket ? Number(existingBucket.weight) : 0
    };
  }
  
  // No components at all? Mark as demoted (no DB state column to update)
  if (componentCount === 0) {
    return {
      exposure_id: exposureId,
      canonical_name: exposure.canonical_name,
      original_weight_sum: 0,
      missing_weight: 1.0,
      action_taken: 'DEMOTED_ARCHIVAL',
      new_weight_sum: 0,
      bucket_weight: 0
    };
  }
  
  // Missing weight exceeds bucket ceiling? Needs manual intervention
  if (missingWeight > COMPLETION_RULES.MAX_BUCKET_CEILING) {
    console.log(`[CAPITAL] ${exposure.canonical_name}: Missing weight ${(missingWeight * 100).toFixed(1)}% exceeds ${COMPLETION_RULES.MAX_BUCKET_CEILING * 100}% ceiling`);
    console.log(`  Action: Add canonical components or demote to ARCHIVAL`);
    
    return {
      exposure_id: exposureId,
      canonical_name: exposure.canonical_name,
      original_weight_sum: currentWeightSum,
      missing_weight: missingWeight,
      action_taken: 'NEEDS_MANUAL',
      new_weight_sum: currentWeightSum,
      bucket_weight: 0
    };
  }
  
  // Check if we have enough components (bucket counts as 1)
  const totalComponentsWithBucket = nonBucketComponents.length + 1;
  if (totalComponentsWithBucket < 3) {
    console.log(`[CAPITAL] ${exposure.canonical_name}: Even with bucket, only ${totalComponentsWithBucket}/3 components`);
    console.log(`  Action: Add more canonical components before capital completion`);
    
    return {
      exposure_id: exposureId,
      canonical_name: exposure.canonical_name,
      original_weight_sum: currentWeightSum,
      missing_weight: missingWeight,
      action_taken: 'NEEDS_MANUAL',
      new_weight_sum: currentWeightSum,
      bucket_weight: 0
    };
  }
  
  // Assign remainder to UNMODELED_CANON_BUCKET
  let bucketId: string | null;
  
  if (existingBucket) {
    bucketId = existingBucket.id;
  } else {
    bucketId = await getOrCreateBucketComponent(exposureId);
  }
  
  if (!bucketId) {
    return null;
  }
  
  const newBucketWeight = missingWeight;
  
  const { error: updateError } = await client
    .from('exposure_components')
    .update({ weight: newBucketWeight })
    .eq('id', bucketId);
    
  if (updateError) {
    console.error(`[CAPITAL] Failed to update bucket weight: ${updateError.message}`);
    return null;
  }
  
  const newWeightSum = currentWeightSum + newBucketWeight;
  
  return {
    exposure_id: exposureId,
    canonical_name: exposure.canonical_name,
    original_weight_sum: currentWeightSum,
    missing_weight: missingWeight,
    action_taken: 'BUCKET_ASSIGNED',
    new_weight_sum: newWeightSum,
    bucket_weight: newBucketWeight
  };
}

export async function runCapitalCompletion(): Promise<{
  total: number;
  complete: number;
  bucket_assigned: number;
  needs_manual: number;
  demoted: number;
}> {
  console.log('[CAPITAL] Starting capital completion...\n');
  
  const client = getClient();
  
  // Query UNDER_CONSTRUCTION exposures only (these need weight closure)
  const { data: exposures, error } = await client
    .from('exposure_definitions')
    .select('id, canonical_name')
    .eq('exposure_state', 'UNDER_CONSTRUCTION');
    
  if (error || !exposures) {
    console.error('[CAPITAL] Failed to fetch exposures:', error?.message);
    return { total: 0, complete: 0, bucket_assigned: 0, needs_manual: 0, demoted: 0 };
  }
  
  console.log(`[CAPITAL] Processing ${exposures.length} UNDER_CONSTRUCTION exposures\n`);
  
  const counts = { complete: 0, bucket_assigned: 0, needs_manual: 0, demoted: 0 };
  
  for (const exposure of exposures) {
    const result = await completeCapital(exposure.id);
    
    if (result) {
      switch (result.action_taken) {
        case 'ALREADY_COMPLETE':
          counts.complete++;
          console.log(`[CAPITAL] ${result.canonical_name}: Already complete (${result.original_weight_sum.toFixed(3)})`);
          break;
        case 'BUCKET_ASSIGNED':
          counts.bucket_assigned++;
          console.log(`[CAPITAL] ${result.canonical_name}: Bucket assigned`);
          console.log(`  Original: ${result.original_weight_sum.toFixed(3)} → New: ${result.new_weight_sum.toFixed(3)}`);
          console.log(`  Bucket weight: ${(result.bucket_weight * 100).toFixed(1)}%`);
          break;
        case 'NEEDS_MANUAL':
          counts.needs_manual++;
          console.log(`[CAPITAL] ${result.canonical_name}: NEEDS MANUAL COMPLETION`);
          console.log(`  Missing: ${(result.missing_weight * 100).toFixed(1)}% (exceeds 20% ceiling)`);
          break;
        case 'DEMOTED_ARCHIVAL':
          counts.demoted++;
          console.log(`[CAPITAL] ${result.canonical_name}: Demoted to ARCHIVAL (no components)`);
          break;
      }
    }
  }
  
  console.log(`\n[CAPITAL] Completion summary:`);
  console.log(`  Already complete: ${counts.complete}`);
  console.log(`  Bucket assigned: ${counts.bucket_assigned}`);
  console.log(`  Needs manual: ${counts.needs_manual}`);
  console.log(`  Demoted to archival: ${counts.demoted}`);
  
  return {
    total: exposures.length,
    ...counts
  };
}

if (require.main === module) {
  // Check CANON_LOCK first
  if (process.env.CANON_LOCK === 'true') {
    console.error('[CAPITAL] CANON LOCK ACTIVE — writes disabled');
    process.exit(1);
  }
  
  runCapitalCompletion()
    .then(result => {
      console.log('\n[CAPITAL] Final result:', result);
      process.exit(0);
    })
    .catch(err => {
      console.error('[CAPITAL] Fatal error:', err);
      process.exit(1);
    });
}
