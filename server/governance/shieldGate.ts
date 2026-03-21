/**
 * SHIELD GATE — The Final Gate
 * 
 * Even an approved attestation does nothing unless Shield allows execution.
 * 
 * Shield checks:
 * - Canon invariants
 * - Exposure safety
 * - Cascading risk
 * - Phase legality
 * 
 * Shield may block even approved events.
 * Judgment without enforcement is theater.
 * Enforcement without judgment is tyranny.
 */

import { createClient } from '@supabase/supabase-js';
import { QualifiedEvent, ShieldDecision } from './eventGovernance.js';

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

interface ShieldValidation {
  eventId: string;
  decision: ShieldDecision;
  reasoning: string;
  checks: {
    canonInvariant: boolean;
    exposureSafe: boolean;
    cascadingRiskAcceptable: boolean;
    phaseLegal: boolean;
  };
  decidedAt: Date;
}

const PHASE_6_RULES = {
  noNewExposures: true,
  noNewNarratives: true,
  observationOnly: true,
};

const MAX_CASCADE_DEPTH = 3;
const MAX_AFFECTED_EXPOSURES = 10;

async function checkCanonInvariants(event: QualifiedEvent): Promise<{ passed: boolean; reason: string }> {
  for (const exposureId of event.affectedExposures) {
    const { data: exposure } = await supabase
      .from('exposure_definitions')
      .select('canonical_name, exposure_state')
      .eq('id', exposureId)
      .single();
    
    if (!exposure) {
      return { passed: false, reason: `Exposure ${exposureId} not found in canon` };
    }
    
    const { data: components } = await supabase
      .from('exposure_components')
      .select('id')
      .eq('exposure_id', exposureId);
    
    if (!components || components.length === 0) {
      return { 
        passed: false, 
        reason: `Exposure ${exposure.canonical_name} has no components - canon incomplete` 
      };
    }
  }
  
  return { passed: true, reason: 'Canon invariants verified' };
}

async function checkExposureSafety(event: QualifiedEvent): Promise<{ passed: boolean; reason: string }> {
  for (const exposureId of event.affectedExposures) {
    const { data: exposure } = await supabase
      .from('exposure_definitions')
      .select('canonical_name, exposure_state, exposure_type')
      .eq('id', exposureId)
      .single();
    
    if (!exposure) continue;
    
    if (exposure.exposure_state === 'ARCHIVAL') {
      return { 
        passed: false, 
        reason: `Cannot modify ARCHIVAL exposure: ${exposure.canonical_name}` 
      };
    }
    
    if (exposure.exposure_state === 'UNDER_CONSTRUCTION') {
      return { 
        passed: false, 
        reason: `Cannot modify UNDER_CONSTRUCTION exposure: ${exposure.canonical_name}` 
      };
    }
  }
  
  return { passed: true, reason: 'All exposures are safe to modify' };
}

async function checkCascadingRisk(event: QualifiedEvent): Promise<{ passed: boolean; reason: string }> {
  if (event.affectedExposures.length > MAX_AFFECTED_EXPOSURES) {
    return { 
      passed: false, 
      reason: `Too many affected exposures: ${event.affectedExposures.length} > ${MAX_AFFECTED_EXPOSURES}` 
    };
  }
  
  const cascadeTargets = new Set<string>();
  
  for (const exposureId of event.affectedExposures) {
    const { data: asComponent } = await supabase
      .from('exposure_components')
      .select('exposure_id')
      .eq('component_ref', exposureId);
    
    if (asComponent) {
      for (const comp of asComponent) {
        cascadeTargets.add(comp.exposure_id);
      }
    }
  }
  
  if (cascadeTargets.size > MAX_AFFECTED_EXPOSURES) {
    return { 
      passed: false, 
      reason: `Cascade would affect ${cascadeTargets.size} additional exposures - too risky` 
    };
  }
  
  return { passed: true, reason: `Cascade risk acceptable (${cascadeTargets.size} indirect targets)` };
}

async function checkPhaseLegality(event: QualifiedEvent): Promise<{ passed: boolean; reason: string }> {
  if (PHASE_6_RULES.observationOnly) {
    return { 
      passed: false, 
      reason: 'Phase 6: Observation mode active - no event execution allowed' 
    };
  }
  
  return { passed: true, reason: 'Phase rules allow execution' };
}

export async function evaluateShield(event: QualifiedEvent): Promise<ShieldValidation> {
  const canonCheck = await checkCanonInvariants(event);
  const safetyCheck = await checkExposureSafety(event);
  const cascadeCheck = await checkCascadingRisk(event);
  const phaseCheck = await checkPhaseLegality(event);
  
  const checks = {
    canonInvariant: canonCheck.passed,
    exposureSafe: safetyCheck.passed,
    cascadingRiskAcceptable: cascadeCheck.passed,
    phaseLegal: phaseCheck.passed,
  };
  
  const allPassed = Object.values(checks).every(v => v);
  
  let decision: ShieldDecision;
  let reasoning: string;
  
  if (allPassed) {
    decision = 'ALLOW';
    reasoning = 'All Shield checks passed';
  } else {
    decision = 'BLOCK';
    const failures: string[] = [];
    if (!canonCheck.passed) failures.push(canonCheck.reason);
    if (!safetyCheck.passed) failures.push(safetyCheck.reason);
    if (!cascadeCheck.passed) failures.push(cascadeCheck.reason);
    if (!phaseCheck.passed) failures.push(phaseCheck.reason);
    reasoning = `Blocked: ${failures.join('; ')}`;
  }
  
  return {
    eventId: event.id,
    decision,
    reasoning,
    checks,
    decidedAt: new Date(),
  };
}

export async function enforceShield(event: QualifiedEvent): Promise<ShieldValidation> {
  if (event.oracleVerdict !== 'APPROVE') {
    return {
      eventId: event.id,
      decision: 'BLOCK',
      reasoning: `Oracle verdict is ${event.oracleVerdict || 'pending'}, not APPROVE`,
      checks: {
        canonInvariant: false,
        exposureSafe: false,
        cascadingRiskAcceptable: false,
        phaseLegal: false,
      },
      decidedAt: new Date(),
    };
  }
  
  const validation = await evaluateShield(event);
  
  const { error } = await supabase
    .from('governance_events')
    .update({
      shield_decision: validation.decision,
      shield_decision_at: validation.decidedAt.toISOString(),
      shield_reasoning: validation.reasoning,
    })
    .eq('id', event.id);
  
  if (error) {
    console.error('[SHIELD] Failed to update event:', error.message);
  }
  
  console.log(`[SHIELD] ${event.id}: ${validation.decision}`);
  console.log(`[SHIELD] Reasoning: ${validation.reasoning}`);
  
  return validation;
}

export async function processShieldQueue(): Promise<number> {
  const { data: approvedEvents, error } = await supabase
    .from('governance_events')
    .select('*')
    .eq('oracle_verdict', 'APPROVE')
    .is('shield_decision', null)
    .eq('is_executed', false)
    .order('created_at', { ascending: true })
    .limit(10);
  
  if (error || !approvedEvents) {
    console.error('[SHIELD] Failed to fetch approved events');
    return 0;
  }
  
  let processed = 0;
  for (const row of approvedEvents) {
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
      oracleVerdict: row.oracle_verdict,
      oracleVerdictAt: row.oracle_verdict_at ? new Date(row.oracle_verdict_at) : null,
      oracleReasoning: row.oracle_reasoning,
      shieldDecision: null,
      shieldDecisionAt: null,
      shieldReasoning: null,
      isExecuted: row.is_executed,
      executedAt: row.executed_at ? new Date(row.executed_at) : null,
    };
    
    await enforceShield(event);
    processed++;
  }
  
  return processed;
}

console.log('[SHIELD] Shield gate loaded');
console.log('[SHIELD] Shield may block even approved events. This is intentional.');
