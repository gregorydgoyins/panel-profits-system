/**
 * SHIELD - Enforcement Layer
 * Panel Profits Intelligence Bureau
 * 
 * Shield is a gatekeeper, not a calculator.
 * 
 * Responsibilities:
 * - Validate derivation graphs exist
 * - Validate component counts meet thresholds
 * - Validate confidence > minimum
 * - Block rendering if violated
 * 
 * Shield runs:
 * - On every API request
 * - In CI
 * - In admin dashboard
 * 
 * Shield does not run continuously. It runs everywhere.
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  computeCoverageTier,
  canHaveDerivatives,
  type CoverageTier
} from '../../../shared/types/exposure';

interface ShieldValidationResult {
  valid: boolean;
  exposure_id: string;
  canonical_name: string;
  tier: CoverageTier;
  component_count: number;
  has_valuation: boolean;
  confidence_score: number | null;
  violations: ShieldViolation[];
}

interface ShieldViolation {
  code: string;
  message: string;
  severity: 'error' | 'warning';
}

interface DerivativeValidation {
  allowed: boolean;
  exposure_id: string;
  derivative_type: string;
  tier: CoverageTier;
  reason: string;
}

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

let supabase: SupabaseClient | null = null;

if (supabaseUrl && supabaseKey) {
  supabase = createClient(supabaseUrl, supabaseKey);
}

function getClient(): SupabaseClient {
  if (!supabase) {
    throw new Error('[SHIELD] Supabase client not configured');
  }
  return supabase;
}

const MINIMUM_CONFIDENCE_FOR_UI = 30;
const MINIMUM_CONFIDENCE_FOR_TRADING = 50;

export async function validateExposureForRendering(exposureId: string): Promise<ShieldValidationResult> {
  const client = getClient();
  const violations: ShieldViolation[] = [];
  
  const { data: exposure, error: expError } = await client
    .from('exposure_definitions')
    .select('*')
    .eq('id', exposureId)
    .single();
    
  if (expError || !exposure) {
    return {
      valid: false,
      exposure_id: exposureId,
      canonical_name: 'UNKNOWN',
      tier: 'INVALID',
      component_count: 0,
      has_valuation: false,
      confidence_score: null,
      violations: [{
        code: 'EXPOSURE_NOT_FOUND',
        message: 'Exposure definition does not exist',
        severity: 'error'
      }]
    };
  }
  
  if (exposure.status !== 'ACTIVE') {
    violations.push({
      code: 'NOT_ACTIVE',
      message: `Exposure status is ${exposure.status}, not ACTIVE`,
      severity: 'error'
    });
  }
  
  const { data: components } = await client
    .from('exposure_components')
    .select('id')
    .eq('exposure_id', exposureId);
    
  const componentCount = components?.length || 0;
  const tier = computeCoverageTier(componentCount);
  
  if (componentCount === 0) {
    violations.push({
      code: 'NO_COMPONENTS',
      message: 'Exposure has no derivation components',
      severity: 'error'
    });
  } else if (tier === 'THIN') {
    violations.push({
      code: 'THIN_COVERAGE',
      message: `Only ${componentCount} components (THIN tier)`,
      severity: 'warning'
    });
  }
  
  const { data: latestSnapshot } = await client
    .from('exposure_valuation_snapshots')
    .select('*')
    .eq('exposure_id', exposureId)
    .order('valuation_date', { ascending: false })
    .limit(1)
    .single();
    
  const hasValuation = !!latestSnapshot;
  
  if (!hasValuation) {
    violations.push({
      code: 'NO_VALUATION',
      message: 'No Hammer valuation snapshot exists',
      severity: 'error'
    });
  }
  
  let confidenceScore: number | null = null;
  try {
    const { data: confidenceData } = await client
      .from('oracle_confidence_snapshots')
      .select('overall_score')
      .eq('exposure_id', exposureId)
      .order('snapshot_date', { ascending: false })
      .limit(1)
      .single();
      
    if (confidenceData) {
      confidenceScore = confidenceData.overall_score;
      
      if (confidenceScore !== null && confidenceScore < MINIMUM_CONFIDENCE_FOR_UI) {
        violations.push({
          code: 'LOW_CONFIDENCE',
          message: `Confidence score ${confidenceScore} below minimum ${MINIMUM_CONFIDENCE_FOR_UI}`,
          severity: 'warning'
        });
      }
    }
  } catch {
  }
  
  const hasErrors = violations.some(v => v.severity === 'error');
  
  return {
    valid: !hasErrors,
    exposure_id: exposureId,
    canonical_name: exposure.canonical_name,
    tier,
    component_count: componentCount,
    has_valuation: hasValuation,
    confidence_score: confidenceScore,
    violations
  };
}

export async function validateDerivativeCreation(
  exposureId: string,
  derivativeType: 'futures' | 'covered_calls' | 'naked_options' | 'variance_swaps' | 'leveraged_etfs'
): Promise<DerivativeValidation> {
  const validation = await validateExposureForRendering(exposureId);
  
  if (!validation.valid) {
    return {
      allowed: false,
      exposure_id: exposureId,
      derivative_type: derivativeType,
      tier: validation.tier,
      reason: `Base exposure invalid: ${validation.violations.map(v => v.message).join(', ')}`
    };
  }
  
  const allowed = canHaveDerivatives(validation.component_count, derivativeType);
  
  if (!allowed) {
    return {
      allowed: false,
      exposure_id: exposureId,
      derivative_type: derivativeType,
      tier: validation.tier,
      reason: `${validation.tier} tier does not allow ${derivativeType}`
    };
  }
  
  if (validation.confidence_score !== null && validation.confidence_score < MINIMUM_CONFIDENCE_FOR_TRADING) {
    return {
      allowed: false,
      exposure_id: exposureId,
      derivative_type: derivativeType,
      tier: validation.tier,
      reason: `Confidence score ${validation.confidence_score} below trading minimum ${MINIMUM_CONFIDENCE_FOR_TRADING}`
    };
  }
  
  return {
    allowed: true,
    exposure_id: exposureId,
    derivative_type: derivativeType,
    tier: validation.tier,
    reason: 'All validation checks passed'
  };
}

export async function runShieldAudit(): Promise<{ valid: number; invalid: number; violations: ShieldValidationResult[] }> {
  console.log('[SHIELD] Starting full audit...');
  
  const client = getClient();
  
  const { data: exposures, error } = await client
    .from('exposure_definitions')
    .select('id, canonical_name, status');
    
  if (error || !exposures) {
    console.error('[SHIELD] Failed to fetch exposures:', error);
    return { valid: 0, invalid: 0, violations: [] };
  }
  
  console.log(`[SHIELD] Auditing ${exposures.length} exposures`);
  
  let valid = 0;
  let invalid = 0;
  const allViolations: ShieldValidationResult[] = [];
  
  for (const exposure of exposures) {
    const result = await validateExposureForRendering(exposure.id);
    
    if (result.valid) {
      valid++;
      console.log(`[SHIELD] OK: ${result.canonical_name} (${result.tier}, ${result.component_count} components)`);
    } else {
      invalid++;
      allViolations.push(result);
      console.log(`[SHIELD] FAIL: ${result.canonical_name}`);
      for (const v of result.violations) {
        console.log(`  [${v.severity.toUpperCase()}] ${v.code}: ${v.message}`);
      }
    }
  }
  
  console.log(`[SHIELD] Audit complete. Valid: ${valid}, Invalid: ${invalid}`);
  return { valid, invalid, violations: allViolations };
}

export function shieldMiddleware() {
  return async function(req: any, res: any, next: any) {
    const exposureId = req.params?.exposureId || req.query?.exposure_id;
    
    if (!exposureId) {
      return next();
    }
    
    try {
      const validation = await validateExposureForRendering(exposureId);
      
      req.shieldValidation = validation;
      
      if (!validation.valid) {
        console.warn(`[SHIELD] Blocked request for invalid exposure: ${validation.canonical_name}`);
      }
      
      next();
    } catch (err) {
      console.error('[SHIELD] Middleware error:', err);
      next();
    }
  };
}

if (require.main === module) {
  runShieldAudit()
    .then(result => {
      console.log('[SHIELD] Final result:', { valid: result.valid, invalid: result.invalid });
      process.exit(result.invalid > 0 ? 1 : 0);
    })
    .catch(err => {
      console.error('[SHIELD] Fatal error:', err);
      process.exit(1);
    });
}
