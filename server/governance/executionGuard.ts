/**
 * EXECUTION GUARD — The Single Point of Truth
 * 
 * No system component may execute effects without passing through this guard.
 * This is the ONLY function that can return permission to act.
 * 
 * LOCKED RULES:
 * - Oracle must have approved (APPROVE verdict)
 * - Shield must have allowed (ALLOW decision)
 * - Phase legality must be satisfied
 * - Event must not be expired
 * - Event must not already be executed
 */

import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export interface ExecutionPermit {
  eventId: string;
  permitted: boolean;
  reason: string;
  affectedExposures: string[];
  permitIssuedAt: Date;
  permitExpiresAt: Date;
}

const PHASE_6_OBSERVATION_MODE = true;
const PHASE_7_ENABLED = false;
const PERMIT_VALIDITY_MINUTES = 5;

export function isPhase7Enabled(): boolean {
  return !PHASE_6_OBSERVATION_MODE && PHASE_7_ENABLED;
}

export async function requestExecutionPermit(eventId: string): Promise<ExecutionPermit> {
  const now = new Date();
  const denyPermit = (reason: string): ExecutionPermit => ({
    eventId,
    permitted: false,
    reason,
    affectedExposures: [],
    permitIssuedAt: now,
    permitExpiresAt: now,
  });
  
  if (PHASE_6_OBSERVATION_MODE) {
    return denyPermit('Phase 6: Observation mode active. No execution permitted.');
  }
  
  const { data: event, error } = await supabase
    .from('governance_events')
    .select('*')
    .eq('id', eventId)
    .single();
  
  if (error || !event) {
    return denyPermit(`Event ${eventId} not found`);
  }
  
  if (event.is_executed) {
    return denyPermit('Event already executed');
  }
  
  if (event.expires_at && new Date(event.expires_at) < now) {
    return denyPermit('Event has expired');
  }
  
  if (event.oracle_verdict !== 'APPROVE') {
    return denyPermit(`Oracle verdict is ${event.oracle_verdict || 'pending'}, not APPROVE`);
  }
  
  if (event.shield_decision !== 'ALLOW') {
    return denyPermit(`Shield decision is ${event.shield_decision || 'pending'}, not ALLOW`);
  }
  
  const permitExpires = new Date(now.getTime() + PERMIT_VALIDITY_MINUTES * 60 * 1000);
  
  return {
    eventId,
    permitted: true,
    reason: 'All governance checks passed',
    affectedExposures: event.affected_exposures || [],
    permitIssuedAt: now,
    permitExpiresAt: permitExpires,
  };
}

export async function executeWithPermit(
  permit: ExecutionPermit,
  executor: () => Promise<void>
): Promise<{ success: boolean; reason: string }> {
  if (!permit.permitted) {
    return { success: false, reason: permit.reason };
  }
  
  const now = new Date();
  if (now > permit.permitExpiresAt) {
    return { success: false, reason: 'Permit has expired' };
  }
  
  const freshPermit = await requestExecutionPermit(permit.eventId);
  if (!freshPermit.permitted) {
    return { success: false, reason: `Pre-execution check failed: ${freshPermit.reason}` };
  }
  
  try {
    await executor();
    
    const { error } = await supabase
      .from('governance_events')
      .update({
        is_executed: true,
        executed_at: now.toISOString(),
      })
      .eq('id', permit.eventId)
      .eq('is_executed', false);
    
    if (error) {
      console.error('[GUARD] Failed to mark executed:', error.message);
      return { success: false, reason: 'Failed to mark event as executed' };
    }
    
    console.log(`[GUARD] Event ${permit.eventId} executed successfully`);
    return { success: true, reason: 'Executed' };
    
  } catch (err) {
    console.error('[GUARD] Execution failed:', err);
    return { success: false, reason: `Execution error: ${err instanceof Error ? err.message : String(err)}` };
  }
}

export async function canExecute(eventId: string): Promise<boolean> {
  const permit = await requestExecutionPermit(eventId);
  return permit.permitted;
}

console.log('[GUARD] Execution guard loaded');
console.log('[GUARD] No action without permission. No permission without governance.');
console.log(`[GUARD] Observation mode: ${PHASE_6_OBSERVATION_MODE ? 'ACTIVE' : 'INACTIVE'}`);
