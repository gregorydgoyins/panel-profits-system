/**
 * PHASE 9 — SCARS
 * 
 * Philosophy:
 * Scars are rare, expensive, governance-approved permanence.
 * They compress future volatility envelopes.
 * They never heal. They never decay.
 * 
 * Unlike memory (Phase 8), scars are:
 * - Permanent (no decay)
 * - Expensive (high governance bar)
 * - Rare (only from SHOCK_REQUEST events)
 * - Visible (always displayed on asset)
 * 
 * Scars do NOT affect:
 * - Base value
 * - Capital structure
 * - Component weights
 * 
 * Scars DO affect:
 * - Volatility envelope (permanent compression)
 * - Future reaction magnitude (dampened forever)
 */

import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export const PHASE_9_ENABLED = false;

console.log('[PHASE9] Scar engine loaded');
console.log(`[PHASE9] Status: ${PHASE_9_ENABLED ? 'ENABLED' : 'DISABLED'}`);
console.log('[PHASE9] Irreversibility is real. Scars compress future envelopes.');

export type ScarType = 
  | 'VOLATILITY_CEILING'
  | 'SENSITIVITY_CAP'
  | 'CORRELATION_LOCK';

export interface ExposureScar {
  id: string;
  exposureId: string;
  scarType: ScarType;
  envelopeCompression: number;
  eventId: string;
  cause: string;
  oracleApproval: boolean;
  shieldApproval: boolean;
  appliedAt: Date;
  appliedBy: string | null;
}

export interface ScarRequest {
  eventId: string;
  exposureId: string;
  scarType: ScarType;
  envelopeCompression: number;
  cause: string;
}

const SCAR_LIMITS = {
  MAX_ENVELOPE_COMPRESSION: 0.5,
  MIN_ENVELOPE_COMPRESSION: 0.05,
  MAX_SCARS_PER_EXPOSURE: 3,
  REQUIRED_EVENT_STATE: 'SHOCK_REQUEST',
};

export function isLegalScarType(type: string): type is ScarType {
  return ['VOLATILITY_CEILING', 'SENSITIVITY_CAP', 'CORRELATION_LOCK'].includes(type);
}

function clampCompression(compression: number): number {
  return Math.max(
    SCAR_LIMITS.MIN_ENVELOPE_COMPRESSION,
    Math.min(SCAR_LIMITS.MAX_ENVELOPE_COMPRESSION, compression)
  );
}

export async function getScarsForExposure(exposureId: string): Promise<ExposureScar[]> {
  const { data, error } = await supabase
    .from('exposure_scars')
    .select('*')
    .eq('exposure_id', exposureId);
  
  if (error || !data) {
    return [];
  }
  
  return data.map(d => ({
    id: d.id,
    exposureId: d.exposure_id,
    scarType: d.scar_type as ScarType,
    envelopeCompression: d.envelope_compression,
    eventId: d.event_id,
    cause: d.cause,
    oracleApproval: d.oracle_approval,
    shieldApproval: d.shield_approval,
    appliedAt: new Date(d.applied_at),
    appliedBy: d.applied_by,
  }));
}

export async function getTotalEnvelopeCompression(exposureId: string): Promise<number> {
  const scars = await getScarsForExposure(exposureId);
  
  if (scars.length === 0) {
    return 0;
  }
  
  let totalCompression = 0;
  for (const scar of scars) {
    totalCompression += scar.envelopeCompression;
  }
  
  return Math.min(totalCompression, SCAR_LIMITS.MAX_ENVELOPE_COMPRESSION);
}

export async function requestScarApplication(
  request: ScarRequest
): Promise<{ permitted: boolean; reason: string; scarId?: string }> {
  
  if (!PHASE_9_ENABLED) {
    return { permitted: false, reason: 'Phase 9 not enabled' };
  }
  
  if (!isLegalScarType(request.scarType)) {
    return { permitted: false, reason: `Illegal scar type: ${request.scarType}` };
  }
  
  const { data: event } = await supabase
    .from('governance_events')
    .select('*')
    .eq('id', request.eventId)
    .single();
  
  if (!event) {
    return { permitted: false, reason: `Event ${request.eventId} not found` };
  }
  
  if (event.qualification_state !== SCAR_LIMITS.REQUIRED_EVENT_STATE) {
    return { 
      permitted: false, 
      reason: `Event is ${event.qualification_state}, not ${SCAR_LIMITS.REQUIRED_EVENT_STATE}. Scars require shock-level events.` 
    };
  }
  
  if (event.oracle_verdict !== 'APPROVE') {
    return { permitted: false, reason: `Oracle verdict: ${event.oracle_verdict}. APPROVE required.` };
  }
  
  if (event.shield_decision !== 'ALLOW') {
    return { permitted: false, reason: `Shield decision: ${event.shield_decision}. ALLOW required.` };
  }
  
  if (!event.affected_exposures?.includes(request.exposureId)) {
    return { 
      permitted: false, 
      reason: `Exposure ${request.exposureId} not in event's affected exposures` 
    };
  }
  
  const { data: exposure } = await supabase
    .from('exposure_prices')
    .select('id, exposure_name, exposure_state')
    .eq('id', request.exposureId)
    .single();
  
  if (!exposure) {
    return { permitted: false, reason: `Exposure ${request.exposureId} not found` };
  }
  
  if (exposure.exposure_state !== 'CAPITALIZED') {
    return { 
      permitted: false, 
      reason: `Exposure ${exposure.exposure_name} is ${exposure.exposure_state}, not CAPITALIZED` 
    };
  }
  
  const existingScars = await getScarsForExposure(request.exposureId);
  
  if (existingScars.length >= SCAR_LIMITS.MAX_SCARS_PER_EXPOSURE) {
    return { 
      permitted: false, 
      reason: `Exposure already has ${existingScars.length} scars. Maximum is ${SCAR_LIMITS.MAX_SCARS_PER_EXPOSURE}.` 
    };
  }
  
  const sameTypeScars = existingScars.filter(s => s.scarType === request.scarType);
  if (sameTypeScars.length > 0) {
    return { 
      permitted: false, 
      reason: `Exposure already has a ${request.scarType} scar. Each scar type can only be applied once.` 
    };
  }
  
  const now = new Date();
  const clampedCompression = clampCompression(request.envelopeCompression);
  const scarId = `scar_${request.exposureId}_${Date.now()}`;
  
  const { error } = await supabase
    .from('exposure_scars')
    .insert({
      id: scarId,
      exposure_id: request.exposureId,
      scar_type: request.scarType,
      envelope_compression: clampedCompression,
      event_id: request.eventId,
      cause: request.cause,
      oracle_approval: true,
      shield_approval: true,
      applied_at: now.toISOString(),
    });
  
  if (error) {
    console.error('[PHASE9] Failed to apply scar:', error.message);
    return { permitted: false, reason: `Database error: ${error.message}` };
  }
  
  console.log(`[PHASE9] SCAR APPLIED to ${exposure.exposure_name}: ${request.scarType} (-${(clampedCompression * 100).toFixed(0)}% envelope)`);
  console.log(`[PHASE9] Cause: ${request.cause}`);
  console.log(`[PHASE9] This scar is PERMANENT. It will never heal.`);
  
  return { permitted: true, reason: 'Scar applied permanently', scarId };
}

export function formatScarReport(scars: ExposureScar[]): string {
  if (scars.length === 0) {
    return 'No scars. Asset has no permanent marks.';
  }
  
  const lines: string[] = ['Permanent scars:'];
  
  for (const scar of scars) {
    const date = scar.appliedAt.toISOString().split('T')[0];
    lines.push(`  ${scar.scarType}: -${(scar.envelopeCompression * 100).toFixed(0)}% envelope (${date})`);
    lines.push(`    Cause: ${scar.cause.substring(0, 60)}...`);
  }
  
  return lines.join('\n');
}

export function calculateScarredVolatility(
  baseVolatility: number,
  totalCompression: number
): number {
  return baseVolatility * (1 - totalCompression);
}
