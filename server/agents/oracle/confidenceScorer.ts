/**
 * ORACLE - Confidence, Decay, Monitoring
 * Panel Profits Intelligence Bureau
 * 
 * Oracle never invents prices. It observes Hammer output over time.
 * 
 * Responsibilities:
 * - Confidence scores
 * - Price decay when data goes stale
 * - Volatility sanity checks
 * - Alerting (not blocking)
 * 
 * Rule: Oracle may downgrade visibility, but never fabricate.
 * 
 * ============================================================================
 * VALIDITY HEADER — IMPACT SCALING INVARIANT (SYSTEM_CANON Section 11)
 * ============================================================================
 * 
 * This module implements CONFIDENCE SCORING in the IMPACT DOMAIN.
 * 
 * INVARIANT: "Confidence, dominance, and attenuation scale impact, not price."
 * 
 * Confidence scores measure ORACLE RELIABILITY, not asset quality.
 * They determine how much to TRUST a value, never what it is WORTH.
 * 
 * This module MAY:
 * - Read prices from oracle/exposure aggregates
 * - Compute staleness, coverage, stability, completeness
 * - Output confidence scores in range [0, 1]
 * - Generate alerts for low confidence
 * 
 * This module must NEVER:
 * - Modify canonical prices
 * - Modify trading prices
 * - Compute new prices from confidence factors
 * - Store confidence-adjusted prices as "prices"
 * 
 * Downstream consumers (margin, limits, stress) apply confidence as a
 * multiplicative factor on IMPACT, not on the price itself.
 * ============================================================================
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  computeConfidenceScore,
  getConfidenceRating,
  computeCoverageTier,
  type ConfidenceFactors,
  type ConfidenceRating,
  type ConfidenceAlert
} from '../../../shared/types/exposure';

interface OracleConfidenceResult {
  exposure_id: string;
  canonical_name: string;
  overall_score: number;
  rating: ConfidenceRating;
  factors: ConfidenceFactors;
  alerts: ConfidenceAlert[];
  last_valuation_date: string | null;
  days_stale: number;
}

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

let supabase: SupabaseClient | null = null;

if (supabaseUrl && supabaseKey) {
  supabase = createClient(supabaseUrl, supabaseKey);
}

function getClient(): SupabaseClient {
  if (!supabase) {
    throw new Error('[ORACLE] Supabase client not configured');
  }
  return supabase;
}

const STALENESS_DECAY_PER_DAY = 10;
const MAX_STALENESS_DAYS = 30;
const HIGH_DISPERSION_THRESHOLD = 150;
const LOW_LIQUIDITY_THRESHOLD = 30;

export async function computeExposureConfidence(exposureId: string): Promise<OracleConfidenceResult | null> {
  const client = getClient();
  
  const { data: exposure, error: expError } = await client
    .from('exposure_definitions')
    .select('*')
    .eq('id', exposureId)
    .single();
    
  if (expError || !exposure) {
    console.error(`[ORACLE] Exposure not found: ${exposureId}`);
    return null;
  }
  
  const { data: components } = await client
    .from('exposure_components')
    .select('id')
    .eq('exposure_id', exposureId);
    
  const componentCount = components?.length || 0;
  
  const { data: latestSnapshot } = await client
    .from('exposure_valuation_snapshots')
    .select('*')
    .eq('exposure_id', exposureId)
    .order('valuation_date', { ascending: false })
    .limit(1)
    .single();
    
  let daysStale = MAX_STALENESS_DAYS;
  let liquidityScore = 0;
  let volatility = 0;
  
  if (latestSnapshot) {
    const snapshotDate = new Date(latestSnapshot.valuation_date);
    const today = new Date();
    daysStale = Math.floor((today.getTime() - snapshotDate.getTime()) / (1000 * 60 * 60 * 24));
    liquidityScore = latestSnapshot.liquidity_score || 0;
    volatility = latestSnapshot.volatility || 0;
  }
  
  const tier = computeCoverageTier(componentCount);
  let componentCountScore: number;
  switch (tier) {
    case 'ROBUST': componentCountScore = 100; break;
    case 'STABLE': componentCountScore = 70; break;
    case 'EMERGING': componentCountScore = 40; break;
    case 'THIN': componentCountScore = 20; break;
    default: componentCountScore = 0;
  }
  
  const freshnessScore = Math.max(0, 100 - (daysStale * STALENESS_DECAY_PER_DAY));
  
  const priceDispersionScore = volatility > HIGH_DISPERSION_THRESHOLD
    ? Math.max(0, 100 - (volatility - HIGH_DISPERSION_THRESHOLD))
    : 100;
    
  const factors: ConfidenceFactors = {
    component_count_score: componentCountScore,
    price_dispersion_score: priceDispersionScore,
    freshness_score: freshnessScore,
    liquidity_score: liquidityScore
  };
  
  const overallScore = computeConfidenceScore(factors);
  const rating = getConfidenceRating(overallScore);
  
  const alerts: ConfidenceAlert[] = [];
  
  if (tier === 'THIN' || tier === 'INVALID') {
    alerts.push({
      type: 'coverage_regression',
      severity: tier === 'INVALID' ? 'critical' : 'warning',
      message: `Coverage tier is ${tier} (${componentCount} components)`,
      threshold_breached: 3,
      current_value: componentCount
    });
  }
  
  if (!latestSnapshot) {
    alerts.push({
      type: 'valuation_cliff',
      severity: 'critical',
      message: 'No valuation snapshot exists',
      threshold_breached: 1,
      current_value: 0
    });
  }
  
  if (daysStale > 7) {
    alerts.push({
      type: 'staleness',
      severity: daysStale > 14 ? 'critical' : 'warning',
      message: `Valuation is ${daysStale} days old`,
      threshold_breached: 7,
      current_value: daysStale
    });
  }
  
  if (volatility > HIGH_DISPERSION_THRESHOLD) {
    alerts.push({
      type: 'high_dispersion',
      severity: 'warning',
      message: `Price dispersion is ${volatility.toFixed(1)}%`,
      threshold_breached: HIGH_DISPERSION_THRESHOLD,
      current_value: volatility
    });
  }
  
  if (liquidityScore < LOW_LIQUIDITY_THRESHOLD && latestSnapshot) {
    alerts.push({
      type: 'liquidity_drain',
      severity: 'warning',
      message: `Liquidity score is ${liquidityScore}`,
      threshold_breached: LOW_LIQUIDITY_THRESHOLD,
      current_value: liquidityScore
    });
  }
  
  return {
    exposure_id: exposureId,
    canonical_name: exposure.canonical_name,
    overall_score: overallScore,
    rating,
    factors,
    alerts,
    last_valuation_date: latestSnapshot?.valuation_date || null,
    days_stale: daysStale
  };
}

export async function writeConfidenceSnapshot(result: OracleConfidenceResult): Promise<boolean> {
  const client = getClient();
  
  const today = new Date().toISOString().split('T')[0];
  
  const { error } = await client
    .from('oracle_confidence_snapshots')
    .upsert({
      exposure_id: result.exposure_id,
      snapshot_date: today,
      overall_score: result.overall_score,
      rating: result.rating,
      factors: result.factors,
      alerts: result.alerts
    }, {
      onConflict: 'exposure_id,snapshot_date'
    });
    
  if (error) {
    if (error.code === '42P01') {
      console.warn('[ORACLE] oracle_confidence_snapshots table does not exist yet');
      return true;
    }
    console.error(`[ORACLE] Failed to write confidence snapshot: ${error.message}`);
    return false;
  }
  
  return true;
}

// ATTESTATION GATES - Oracle emits attestations, PPiB consumes them
const ATTESTATION_GATES = {
  MIN_CANONICAL_LINKS: 3,
  MIN_CONFIDENCE: 0.85,
  MIN_VOLATILITY_DAYS: 30,
  MIN_COMPONENTS: 3
};

type AttestationVerdict = 'approve' | 'reject' | 'defer';

interface AttestationEvidence {
  canonical_links: number;
  confidence: number;
  volatility_days: number;
  component_count: number;
  ci_status: 'PASS' | 'FAIL' | 'UNKNOWN';
  alerts: ConfidenceAlert[];
  factors: ConfidenceFactors;
}

interface OracleAttestation {
  subject_type: 'exposure' | 'character' | 'instrument' | 'canonical_issue';
  subject_id: string;
  verdict: AttestationVerdict;
  confidence: number;
  rule_set: string;
  evidence: AttestationEvidence;
  issued_by: string;
}

export async function emitExposureAttestation(
  exposureId: string,
  confidenceResult: OracleConfidenceResult
): Promise<OracleAttestation | null> {
  const client = getClient();
  
  // Get exposure details (only query columns that exist in Supabase)
  const { data: exposure } = await client
    .from('exposure_definitions')
    .select('exposure_type')
    .eq('id', exposureId)
    .single();
    
  const isCharacterExposure = exposure?.exposure_type === 'CHARACTER';
  
  // Gather evidence - scoped to this exposure
  const { data: components } = await client
    .from('exposure_components')
    .select('id, issue_id')
    .eq('exposure_id', exposureId);
    
  const componentCount = components?.length || 0;
  const issueIds = components?.map(c => c.issue_id).filter(Boolean) || [];
  
  // Count volatility data points scoped to exposure's components
  let volatilityDataPoints = 0;
  if (issueIds.length > 0) {
    const { count } = await client
      .from('price_history')
      .select('*', { count: 'exact', head: true })
      .in('issue_id', issueIds)
      .gte('date', new Date(Date.now() - 90 * 86400000).toISOString().split('T')[0]);
    volatilityDataPoints = count || 0;
  }
  
  // Check for canonical links (ONLY for character exposures)
  let canonicalLinks = 0;
  if (isCharacterExposure) {
    const { count } = await client
      .from('canonical_issue_links')
      .select('*', { count: 'exact', head: true })
      .eq('exposure_id', exposureId)
      .gte('confidence', 85);
    canonicalLinks = count || 0;
  }
  
  const evidence: AttestationEvidence = {
    canonical_links: canonicalLinks,
    confidence: confidenceResult.overall_score / 100,
    volatility_days: volatilityDataPoints,
    component_count: componentCount,
    ci_status: 'UNKNOWN',
    alerts: confidenceResult.alerts,
    factors: confidenceResult.factors
  };
  
  // Determine verdict mechanically
  let verdict: AttestationVerdict;
  
  const hasCriticalAlerts = confidenceResult.alerts.some(a => a.severity === 'critical');
  const meetsConfidence = evidence.confidence >= ATTESTATION_GATES.MIN_CONFIDENCE;
  const meetsComponents = componentCount >= ATTESTATION_GATES.MIN_COMPONENTS;
  const meetsVolatility = volatilityDataPoints >= ATTESTATION_GATES.MIN_VOLATILITY_DAYS;
  
  // Character exposures MUST meet canonical links requirement
  const meetsCanonical = !isCharacterExposure || 
                         canonicalLinks >= ATTESTATION_GATES.MIN_CANONICAL_LINKS;
  
  if (meetsConfidence && meetsComponents && meetsVolatility && meetsCanonical && !hasCriticalAlerts) {
    verdict = 'approve';
  } else if (!meetsConfidence || hasCriticalAlerts || (isCharacterExposure && !meetsCanonical)) {
    verdict = 'reject';
  } else {
    verdict = 'defer';
  }
  
  const subjectType = isCharacterExposure ? 'character' : 'exposure';
  
  const attestation: OracleAttestation = {
    subject_type: subjectType,
    subject_id: exposureId,
    verdict,
    confidence: evidence.confidence,
    rule_set: 'ppib_v1_canon',
    evidence,
    issued_by: 'oracle'
  };
  
  // Write attestation - immutable record
  const { error } = await client
    .from('oracle_attestations')
    .insert({
      subject_type: attestation.subject_type,
      subject_id: attestation.subject_id,
      verdict: attestation.verdict,
      confidence: attestation.confidence,
      rule_set: attestation.rule_set,
      evidence: attestation.evidence,
      issued_by: attestation.issued_by
    });
    
  if (error) {
    if (error.code === '42P01') {
      console.warn('[ORACLE] oracle_attestations table does not exist yet');
      return attestation;
    }
    console.error(`[ORACLE] Failed to write attestation: ${error.message}`);
    return null;
  }
  
  return attestation;
}

export async function getLatestAttestation(
  subjectType: string,
  subjectId: string
): Promise<OracleAttestation | null> {
  const client = getClient();
  
  const { data, error } = await client
    .from('oracle_attestations')
    .select('*')
    .eq('subject_type', subjectType)
    .eq('subject_id', subjectId)
    .order('issued_at', { ascending: false })
    .limit(1)
    .single();
    
  if (error || !data) return null;
  
  return {
    subject_type: data.subject_type,
    subject_id: data.subject_id,
    verdict: data.verdict,
    confidence: data.confidence,
    rule_set: data.rule_set,
    evidence: data.evidence,
    issued_by: data.issued_by
  };
}

export async function runOracle(options: { capitalizedOnly?: boolean } = {}): Promise<{ processed: number; alerts: number; attestations: { approve: number; reject: number; defer: number } }> {
  console.log('[ORACLE] Starting confidence evaluation...');
  
  const client = getClient();
  
  // Query exposures based on mode
  let query = client
    .from('exposure_definitions')
    .select('id, canonical_name, exposure_state')
    .in('status', ['DECLARED', 'ACTIVE']);
  
  if (options.capitalizedOnly) {
    query = query.eq('exposure_state', 'CAPITALIZED');
    console.log('[ORACLE] Mode: CAPITALIZED exposures only');
  }
  
  const { data: exposures, error } = await query;
    
  if (error || !exposures) {
    console.error('[ORACLE] Failed to fetch exposures:', error);
    return { processed: 0, alerts: 0, attestations: { approve: 0, reject: 0, defer: 0 } };
  }
  
  console.log(`[ORACLE] Evaluating ${exposures.length} exposures`);
  
  let processed = 0;
  let totalAlerts = 0;
  const attestations = { approve: 0, reject: 0, defer: 0 };
  
  for (const exposure of exposures) {
    try {
      const result = await computeExposureConfidence(exposure.id);
      
      if (result) {
        await writeConfidenceSnapshot(result);
        
        // Strict preconditions for attestation (even when capitalizedOnly is set)
        const { data: components } = await client
          .from('exposure_components')
          .select('id, weight')
          .eq('exposure_id', exposure.id);
        
        const componentCount = components?.length || 0;
        const weightSum = components?.reduce((s, c) => s + (Number(c.weight) || 0), 0) || 0;
        const weightOk = weightSum >= 0.98 && weightSum <= 1.02;
        
        // Check if preconditions met before attestation
        const canAttest = componentCount >= 3 && weightOk;
        
        if (canAttest) {
          const attestation = await emitExposureAttestation(exposure.id, result);
          if (attestation) {
            attestations[attestation.verdict]++;
            console.log(`[ORACLE] ${result.canonical_name}: ${attestation.verdict.toUpperCase()} (confidence: ${(attestation.confidence * 100).toFixed(0)}%)`);
          }
        } else {
          console.log(`[ORACLE] ${result.canonical_name}: SKIPPED (preconditions not met: ${componentCount}/3 components, weight ${weightSum.toFixed(3)})`);
        }
        
        processed++;
        totalAlerts += result.alerts.length;
        
        if (result.alerts.length > 0) {
          for (const alert of result.alerts) {
            console.log(`  [${alert.severity.toUpperCase()}] ${alert.message}`);
          }
        }
      }
    } catch (err) {
      console.error(`[ORACLE] Error evaluating ${exposure.canonical_name}:`, err);
    }
  }
  
  console.log(`[ORACLE] Complete. Processed: ${processed}, Total alerts: ${totalAlerts}`);
  console.log(`[ORACLE] Attestations: ${attestations.approve} approved, ${attestations.reject} rejected, ${attestations.defer} deferred`);
  return { processed, alerts: totalAlerts, attestations };
}

export async function getExposureAlerts(): Promise<OracleConfidenceResult[]> {
  const client = getClient();
  
  const { data: exposures } = await client
    .from('exposure_definitions')
    .select('id')
    .eq('status', 'ACTIVE');
    
  if (!exposures) return [];
  
  const results: OracleConfidenceResult[] = [];
  
  for (const exp of exposures) {
    const result = await computeExposureConfidence(exp.id);
    if (result && result.alerts.length > 0) {
      results.push(result);
    }
  }
  
  return results.sort((a, b) => b.alerts.length - a.alerts.length);
}

if (require.main === module) {
  // Check CANON_LOCK first
  if (process.env.CANON_LOCK === 'true') {
    console.error('[ORACLE] CANON LOCK ACTIVE — writes disabled');
    process.exit(1);
  }
  
  runOracle()
    .then(result => {
      console.log('[ORACLE] Final result:', result);
      process.exit(0);
    })
    .catch(err => {
      console.error('[ORACLE] Fatal error:', err);
      process.exit(1);
    });
}
