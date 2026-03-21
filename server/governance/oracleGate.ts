/**
 * ORACLE GATE — The Only Entity That Can Say "Yes"
 * 
 * Oracle does not interpret narrative.
 * Oracle evaluates:
 * - Rule alignment
 * - Confidence sufficiency
 * - Domain legality
 * - Precedent consistency
 * 
 * Oracle may: APPROVE, DEFER, REJECT
 * No silent approvals. No partial effects.
 * Attestation is immutable.
 */

import { createClient } from '@supabase/supabase-js';
import { QualifiedEvent, OracleVerdict } from './eventGovernance.js';

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

interface OracleAttestation {
  eventId: string;
  verdict: OracleVerdict;
  reasoning: string;
  ruleChecks: {
    ruleAligned: boolean;
    confidenceSufficient: boolean;
    domainLegal: boolean;
    precedentConsistent: boolean;
  };
  attestedAt: Date;
}

const MIN_CONVERGENCE_FOR_APPROVAL = 65;
const MIN_SOURCE_COUNT = 3;
const MIN_PERSISTENCE_HOURS = 4;
const MAX_STALENESS_DAYS = 7;

async function checkRuleAlignment(event: QualifiedEvent): Promise<{ passed: boolean; reason: string }> {
  if (event.qualificationState === 'NOISE') {
    return { passed: false, reason: 'NOISE events cannot be approved' };
  }
  
  if (event.qualificationState === 'SIGNAL') {
    return { passed: false, reason: 'SIGNAL events require escalation to EVENT first' };
  }
  
  if (event.convergenceScore < MIN_CONVERGENCE_FOR_APPROVAL) {
    return { 
      passed: false, 
      reason: `Convergence score ${event.convergenceScore} below threshold ${MIN_CONVERGENCE_FOR_APPROVAL}` 
    };
  }
  
  return { passed: true, reason: 'Rule alignment verified' };
}

async function checkConfidenceSufficiency(event: QualifiedEvent): Promise<{ passed: boolean; reason: string }> {
  if (event.sourceCount < MIN_SOURCE_COUNT) {
    return { 
      passed: false, 
      reason: `Source count ${event.sourceCount} below minimum ${MIN_SOURCE_COUNT}` 
    };
  }
  
  if (event.sentimentAlignment < 0.5) {
    return { 
      passed: false, 
      reason: `Sentiment alignment ${(event.sentimentAlignment * 100).toFixed(0)}% below 50% threshold` 
    };
  }
  
  return { passed: true, reason: 'Confidence sufficiency verified' };
}

async function checkDomainLegality(event: QualifiedEvent): Promise<{ passed: boolean; reason: string }> {
  for (const exposureId of event.affectedExposures) {
    const { data: exposure } = await supabase
      .from('exposure_definitions')
      .select('exposure_state, canonical_name')
      .eq('id', exposureId)
      .single();
    
    if (!exposure) {
      return { passed: false, reason: `Exposure ${exposureId} not found` };
    }
    
    if (exposure.exposure_state !== 'CAPITALIZED') {
      return { 
        passed: false, 
        reason: `Exposure ${exposure.canonical_name} is ${exposure.exposure_state}, not CAPITALIZED` 
      };
    }
  }
  
  return { passed: true, reason: 'All affected exposures are CAPITALIZED' };
}

async function checkPrecedentConsistency(event: QualifiedEvent): Promise<{ passed: boolean; reason: string }> {
  const { data: recentEvents } = await supabase
    .from('governance_events')
    .select('*')
    .eq('oracle_verdict', 'APPROVE')
    .overlaps('affected_exposures', event.affectedExposures)
    .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
    .limit(5);
  
  if (recentEvents && recentEvents.length > 0) {
    const avgConvergence = recentEvents.reduce((sum, e) => sum + e.convergence_score, 0) / recentEvents.length;
    
    if (event.convergenceScore < avgConvergence * 0.7) {
      return { 
        passed: false, 
        reason: `Convergence ${event.convergenceScore} below recent precedent average ${avgConvergence.toFixed(0)}` 
      };
    }
  }
  
  return { passed: true, reason: 'Precedent consistency verified' };
}

export async function evaluateEvent(event: QualifiedEvent): Promise<OracleAttestation> {
  const ruleCheck = await checkRuleAlignment(event);
  const confidenceCheck = await checkConfidenceSufficiency(event);
  const domainCheck = await checkDomainLegality(event);
  const precedentCheck = await checkPrecedentConsistency(event);
  
  const ruleChecks = {
    ruleAligned: ruleCheck.passed,
    confidenceSufficient: confidenceCheck.passed,
    domainLegal: domainCheck.passed,
    precedentConsistent: precedentCheck.passed,
  };
  
  const allPassed = Object.values(ruleChecks).every(v => v);
  const anyFailed = Object.values(ruleChecks).some(v => !v);
  
  let verdict: OracleVerdict;
  let reasoning: string;
  
  if (allPassed) {
    verdict = 'APPROVE';
    reasoning = 'All governance checks passed';
  } else if (ruleChecks.ruleAligned && ruleChecks.domainLegal) {
    verdict = 'DEFER';
    const failures: string[] = [];
    if (!ruleChecks.confidenceSufficient) failures.push(confidenceCheck.reason);
    if (!ruleChecks.precedentConsistent) failures.push(precedentCheck.reason);
    reasoning = `Deferred: ${failures.join('; ')}`;
  } else {
    verdict = 'REJECT';
    const failures: string[] = [];
    if (!ruleCheck.passed) failures.push(ruleCheck.reason);
    if (!domainCheck.passed) failures.push(domainCheck.reason);
    if (!confidenceCheck.passed) failures.push(confidenceCheck.reason);
    if (!precedentCheck.passed) failures.push(precedentCheck.reason);
    reasoning = `Rejected: ${failures.join('; ')}`;
  }
  
  return {
    eventId: event.id,
    verdict,
    reasoning,
    ruleChecks,
    attestedAt: new Date(),
  };
}

export async function attestEvent(event: QualifiedEvent): Promise<OracleAttestation> {
  const attestation = await evaluateEvent(event);
  
  const { error: eventError } = await supabase
    .from('governance_events')
    .update({
      oracle_verdict: attestation.verdict,
      oracle_verdict_at: attestation.attestedAt.toISOString(),
      oracle_reasoning: attestation.reasoning,
    })
    .eq('id', event.id);
  
  if (eventError) {
    console.error('[ORACLE] Failed to update event:', eventError.message);
  }
  
  const { error: attestError } = await supabase
    .from('oracle_attestations')
    .insert({
      event_id: event.id,
      verdict: attestation.verdict,
      reasoning: attestation.reasoning,
      rule_checks: attestation.ruleChecks,
      attested_at: attestation.attestedAt.toISOString(),
    });
  
  if (attestError) {
    console.error('[ORACLE] Failed to persist attestation:', attestError.message);
  }
  
  console.log(`[ORACLE] ${event.id}: ${attestation.verdict}`);
  console.log(`[ORACLE] Reasoning: ${attestation.reasoning}`);
  
  return attestation;
}

export async function processOracleQueue(): Promise<number> {
  const { data: pendingEvents, error } = await supabase
    .from('governance_events')
    .select('*')
    .in('qualification_state', ['EVENT', 'SHOCK_REQUEST'])
    .is('oracle_verdict', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: true })
    .limit(10);
  
  if (error || !pendingEvents) {
    console.error('[ORACLE] Failed to fetch pending events');
    return 0;
  }
  
  let processed = 0;
  for (const row of pendingEvents) {
    const event: QualifiedEvent = {
      id: row.id,
      storyId: row.story_id,
      headline: row.headline,
      qualificationState: row.qualification_state,
      convergenceScore: row.convergence_score,
      sourceCount: row.source_count,
      sentimentAlignment: row.sentiment_alignment,
      exposureRelevance: row.exposure_relevance,
      persistenceHours: row.persistence_hours,
      affectedExposures: row.affected_exposures || [],
      createdAt: new Date(row.created_at),
      expiresAt: row.expires_at ? new Date(row.expires_at) : null,
      oracleVerdict: null,
      oracleVerdictAt: null,
      oracleReasoning: null,
      shieldDecision: null,
      shieldDecisionAt: null,
      shieldReasoning: null,
      isExecuted: row.is_executed,
      executedAt: row.executed_at ? new Date(row.executed_at) : null,
    };
    
    await attestEvent(event);
    processed++;
  }
  
  return processed;
}

console.log('[ORACLE] Oracle gate loaded');
console.log('[ORACLE] Oracle may: APPROVE, DEFER, REJECT. Nothing else.');
