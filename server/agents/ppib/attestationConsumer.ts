/**
 * PPiB ATTESTATION CONSUMER
 * Panel Profits Intelligence Bureau
 * 
 * PPiB never listens to Oracle directly.
 * It queries attestations during gate checks.
 * 
 * Rule: Approval is pull-based, not pushed.
 * Rule: No "approved_by_oracle = true" flags anywhere.
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

interface OracleAttestation {
  id: string;
  subject_type: string;
  subject_id: string;
  verdict: 'approve' | 'reject' | 'defer';
  confidence: number;
  rule_set: string;
  evidence: Record<string, any>;
  issued_by: string;
  issued_at: string;
}

interface GateCheckResult {
  passed: boolean;
  reason: string;
  attestation: OracleAttestation | null;
}

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

let supabase: SupabaseClient | null = null;

if (supabaseUrl && supabaseKey) {
  supabase = createClient(supabaseUrl, supabaseKey);
}

function getClient(): SupabaseClient {
  if (!supabase) {
    throw new Error('[PPiB] Supabase client not configured');
  }
  return supabase;
}

const PPIB_GATES = {
  MIN_CONFIDENCE: 0.70,
  REQUIRED_RULE_SET: 'ppib_v1_canon',
  MAX_ATTESTATION_AGE_DAYS: 7
};

export async function checkExposureApproval(exposureId: string): Promise<GateCheckResult> {
  const client = getClient();
  
  const { data, error } = await client
    .from('oracle_attestations')
    .select('*')
    .eq('subject_type', 'exposure')
    .eq('subject_id', exposureId)
    .eq('verdict', 'approve')
    .order('issued_at', { ascending: false })
    .limit(1)
    .single();
    
  if (error || !data) {
    return {
      passed: false,
      reason: 'No approval attestation exists',
      attestation: null
    };
  }
  
  const attestation = data as OracleAttestation;
  
  if (attestation.confidence < PPIB_GATES.MIN_CONFIDENCE) {
    return {
      passed: false,
      reason: `Confidence ${(attestation.confidence * 100).toFixed(0)}% < ${PPIB_GATES.MIN_CONFIDENCE * 100}% floor`,
      attestation
    };
  }
  
  if (attestation.rule_set !== PPIB_GATES.REQUIRED_RULE_SET) {
    return {
      passed: false,
      reason: `Rule set mismatch: ${attestation.rule_set} !== ${PPIB_GATES.REQUIRED_RULE_SET}`,
      attestation
    };
  }
  
  const issuedAt = new Date(attestation.issued_at);
  const ageInDays = (Date.now() - issuedAt.getTime()) / (86400 * 1000);
  
  if (ageInDays > PPIB_GATES.MAX_ATTESTATION_AGE_DAYS) {
    return {
      passed: false,
      reason: `Attestation stale: ${ageInDays.toFixed(1)} days old (max: ${PPIB_GATES.MAX_ATTESTATION_AGE_DAYS})`,
      attestation
    };
  }
  
  return {
    passed: true,
    reason: 'Attestation valid',
    attestation
  };
}

export async function checkCharacterExposureApproval(characterId: string): Promise<GateCheckResult> {
  const client = getClient();
  
  const { data, error } = await client
    .from('oracle_attestations')
    .select('*')
    .eq('subject_type', 'character')
    .eq('subject_id', characterId)
    .eq('verdict', 'approve')
    .order('issued_at', { ascending: false })
    .limit(1)
    .single();
    
  if (error || !data) {
    return {
      passed: false,
      reason: 'No character approval attestation exists',
      attestation: null
    };
  }
  
  const attestation = data as OracleAttestation;
  
  const CHAR_MIN_CONFIDENCE = 0.85;
  
  if (attestation.confidence < CHAR_MIN_CONFIDENCE) {
    return {
      passed: false,
      reason: `Character confidence ${(attestation.confidence * 100).toFixed(0)}% < ${CHAR_MIN_CONFIDENCE * 100}% floor`,
      attestation
    };
  }
  
  return {
    passed: true,
    reason: 'Character attestation valid',
    attestation
  };
}

export async function getApprovedExposures(): Promise<string[]> {
  const client = getClient();
  
  const cutoffDate = new Date(Date.now() - PPIB_GATES.MAX_ATTESTATION_AGE_DAYS * 86400 * 1000);
  
  const { data, error } = await client
    .from('oracle_attestations')
    .select('subject_id')
    .eq('subject_type', 'exposure')
    .eq('verdict', 'approve')
    .eq('rule_set', PPIB_GATES.REQUIRED_RULE_SET)
    .gte('confidence', PPIB_GATES.MIN_CONFIDENCE)
    .gte('issued_at', cutoffDate.toISOString());
    
  if (error || !data) return [];
  
  const uniqueIds = [...new Set(data.map(d => d.subject_id))];
  return uniqueIds;
}

export async function requireAttestation(
  subjectType: 'exposure' | 'character',
  subjectId: string,
  minConfidence: number = PPIB_GATES.MIN_CONFIDENCE
): Promise<void> {
  let result: GateCheckResult;
  
  if (subjectType === 'character') {
    result = await checkCharacterExposureApproval(subjectId);
  } else {
    result = await checkExposureApproval(subjectId);
  }
  
  if (!result.passed) {
    throw new Error(`[PPiB] Gate check failed for ${subjectType}/${subjectId}: ${result.reason}`);
  }
  
  if (result.attestation && result.attestation.confidence < minConfidence) {
    throw new Error(`[PPiB] Confidence floor not met: ${(result.attestation.confidence * 100).toFixed(0)}% < ${minConfidence * 100}%`);
  }
}

export async function getAttestationSummary(): Promise<{
  total: number;
  approved: number;
  rejected: number;
  deferred: number;
  stale: number;
}> {
  const client = getClient();
  
  const cutoffDate = new Date(Date.now() - PPIB_GATES.MAX_ATTESTATION_AGE_DAYS * 86400 * 1000);
  
  const { data: all } = await client
    .from('oracle_attestations')
    .select('verdict, issued_at')
    .eq('subject_type', 'exposure');
    
  if (!all) return { total: 0, approved: 0, rejected: 0, deferred: 0, stale: 0 };
  
  const grouped = {
    total: all.length,
    approved: all.filter(a => a.verdict === 'approve').length,
    rejected: all.filter(a => a.verdict === 'reject').length,
    deferred: all.filter(a => a.verdict === 'defer').length,
    stale: all.filter(a => new Date(a.issued_at) < cutoffDate).length
  };
  
  return grouped;
}

if (require.main === module) {
  (async () => {
    console.log('[PPiB] Checking attestation status...\n');
    
    try {
      const summary = await getAttestationSummary();
      console.log('[PPiB] Attestation Summary:');
      console.log(`  Total: ${summary.total}`);
      console.log(`  Approved: ${summary.approved}`);
      console.log(`  Rejected: ${summary.rejected}`);
      console.log(`  Deferred: ${summary.deferred}`);
      console.log(`  Stale: ${summary.stale}`);
      
      const approved = await getApprovedExposures();
      console.log(`\n[PPiB] Currently approved exposures: ${approved.length}`);
      
      process.exit(0);
    } catch (err) {
      console.error('[PPiB] Error:', err);
      process.exit(1);
    }
  })();
}
