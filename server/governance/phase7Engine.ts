/**
 * PHASE 7 — PERMISSIONED MOTION
 * 
 * The first time the system is allowed to act in response to reality.
 * But only temporarily, locally, and with decay.
 * 
 * CORE PRINCIPLE:
 * Reality may move prices, but only temporarily.
 * Nothing sticks unless it is reaffirmed.
 * 
 * ALLOWED:
 * - Soft modifiers only (volatility compression/expansion, amplification dampening)
 * - Explicit decay with automatic reversion
 * - Single-cause traceability
 * 
 * FORBIDDEN:
 * - Capital structure changes
 * - Component additions/removals
 * - Permanent reweighting
 * - Minting or demoting exposures
 */

import { createClient } from '@supabase/supabase-js';
import { requestExecutionPermit } from './executionGuard.js';
import { 
  PHASE_8_ENABLED, 
  getExposureMemory, 
  calculateSensitivity, 
  recordMemoryEvent 
} from './phase8Engine.js';

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export const PHASE_7_ENABLED = false;

export type SoftModifierType = 
  | 'VOLATILITY_COMPRESSION'
  | 'VOLATILITY_EXPANSION'
  | 'AMPLIFICATION_DAMPENING'
  | 'CORRELATION_TIGHTENING'
  | 'CORRELATION_LOOSENING';

const LEGAL_MODIFIER_TYPES: SoftModifierType[] = [
  'VOLATILITY_COMPRESSION',
  'VOLATILITY_EXPANSION',
  'AMPLIFICATION_DAMPENING',
  'CORRELATION_TIGHTENING',
  'CORRELATION_LOOSENING',
];

const DEFAULT_DECAY_HOURS = 24;
const MAX_DECAY_HOURS = 72;
const MAX_MODIFIER_MAGNITUDE = 0.15;

export interface SoftModifier {
  id: string;
  eventId: string;
  exposureId: string;
  modifierType: SoftModifierType;
  magnitude: number;
  appliedAt: Date;
  decayStartsAt: Date;
  expiresAt: Date;
  decayFunction: 'LINEAR' | 'EXPONENTIAL';
  cause: string;
  isActive: boolean;
  wasReverted: boolean;
  revertedAt?: Date;
}

export interface Phase7ExecutionRequest {
  eventId: string;
  exposureId: string;
  modifierType: SoftModifierType;
  magnitude: number;
  decayHours?: number;
  cause: string;
}

function isLegalModifierType(type: string): type is SoftModifierType {
  return LEGAL_MODIFIER_TYPES.includes(type as SoftModifierType);
}

function clampMagnitude(magnitude: number): number {
  return Math.max(-MAX_MODIFIER_MAGNITUDE, Math.min(MAX_MODIFIER_MAGNITUDE, magnitude));
}

export async function requestPhase7Execution(
  request: Phase7ExecutionRequest
): Promise<{ permitted: boolean; reason: string; modifierId?: string }> {
  
  if (!PHASE_7_ENABLED) {
    return { permitted: false, reason: 'Phase 7 not enabled' };
  }
  
  if (!isLegalModifierType(request.modifierType)) {
    return { permitted: false, reason: `Illegal modifier type: ${request.modifierType}` };
  }
  
  const permit = await requestExecutionPermit(request.eventId);
  if (!permit.permitted) {
    return { permitted: false, reason: permit.reason };
  }
  
  if (!permit.affectedExposures.includes(request.exposureId)) {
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
  
  const { data: existingModifiers } = await supabase
    .from('soft_modifiers')
    .select('id')
    .eq('exposure_id', request.exposureId)
    .eq('modifier_type', request.modifierType)
    .eq('is_active', true);
  
  if (existingModifiers && existingModifiers.length > 0) {
    return { 
      permitted: false, 
      reason: `Active ${request.modifierType} modifier already exists for this exposure. No stacking.` 
    };
  }
  
  const now = new Date();
  const decayHours = Math.min(request.decayHours || DEFAULT_DECAY_HOURS, MAX_DECAY_HOURS);
  const expiresAt = new Date(now.getTime() + decayHours * 60 * 60 * 1000);
  
  let effectiveMagnitude = clampMagnitude(request.magnitude);
  let sensitivityApplied = 1.0;
  
  if (PHASE_8_ENABLED) {
    const memory = await getExposureMemory(request.exposureId, request.modifierType);
    const sensitivity = calculateSensitivity(memory);
    sensitivityApplied = sensitivity.multiplier;
    effectiveMagnitude = clampMagnitude(request.magnitude * sensitivityApplied);
    console.log(`[PHASE8] Memory effect: ${sensitivity.reason} (${(sensitivityApplied * 100).toFixed(0)}% sensitivity)`);
  }
  
  const modifierId = `mod_${request.exposureId}_${Date.now()}`;
  
  const { error } = await supabase
    .from('soft_modifiers')
    .insert({
      id: modifierId,
      event_id: request.eventId,
      exposure_id: request.exposureId,
      modifier_type: request.modifierType,
      magnitude: effectiveMagnitude,
      applied_at: now.toISOString(),
      decay_starts_at: now.toISOString(),
      expires_at: expiresAt.toISOString(),
      decay_function: 'LINEAR',
      cause: request.cause + (PHASE_8_ENABLED ? ` (sensitivity: ${(sensitivityApplied * 100).toFixed(0)}%)` : ''),
      is_active: true,
      was_reverted: false,
    });
  
  if (error) {
    console.error('[PHASE7] Failed to apply modifier:', error.message);
    return { permitted: false, reason: `Database error: ${error.message}` };
  }
  
  console.log(`[PHASE7] Applied ${request.modifierType} to ${exposure.exposure_name}: ${effectiveMagnitude > 0 ? '+' : ''}${(effectiveMagnitude * 100).toFixed(1)}% (decays in ${decayHours}h)`);
  
  if (PHASE_8_ENABLED) {
    await recordMemoryEvent(request.exposureId, request.modifierType, Math.abs(effectiveMagnitude));
  }
  
  return { permitted: true, reason: 'Modifier applied', modifierId };
}

export function calculateDecayedMagnitude(modifier: SoftModifier): number {
  const now = new Date();
  
  if (now >= modifier.expiresAt) {
    return 0;
  }
  
  if (now < modifier.decayStartsAt) {
    return modifier.magnitude;
  }
  
  const totalDecayTime = modifier.expiresAt.getTime() - modifier.decayStartsAt.getTime();
  const elapsedDecayTime = now.getTime() - modifier.decayStartsAt.getTime();
  const decayProgress = elapsedDecayTime / totalDecayTime;
  
  if (modifier.decayFunction === 'EXPONENTIAL') {
    return modifier.magnitude * Math.pow(1 - decayProgress, 2);
  }
  
  return modifier.magnitude * (1 - decayProgress);
}

export async function getActiveModifiersForExposure(exposureId: string): Promise<SoftModifier[]> {
  const { data, error } = await supabase
    .from('soft_modifiers')
    .select('*')
    .eq('exposure_id', exposureId)
    .eq('is_active', true)
    .gt('expires_at', new Date().toISOString());
  
  if (error || !data) {
    return [];
  }
  
  return data.map(row => ({
    id: row.id,
    eventId: row.event_id,
    exposureId: row.exposure_id,
    modifierType: row.modifier_type,
    magnitude: row.magnitude,
    appliedAt: new Date(row.applied_at),
    decayStartsAt: new Date(row.decay_starts_at),
    expiresAt: new Date(row.expires_at),
    decayFunction: row.decay_function,
    cause: row.cause,
    isActive: row.is_active,
    wasReverted: row.was_reverted,
    revertedAt: row.reverted_at ? new Date(row.reverted_at) : undefined,
  }));
}

export async function revertExpiredModifiers(): Promise<number> {
  const now = new Date();
  
  const { data: expired, error: selectError } = await supabase
    .from('soft_modifiers')
    .select('id, exposure_id, modifier_type')
    .eq('is_active', true)
    .lt('expires_at', now.toISOString());
  
  if (selectError || !expired || expired.length === 0) {
    return 0;
  }
  
  const { error: updateError } = await supabase
    .from('soft_modifiers')
    .update({
      is_active: false,
      was_reverted: true,
      reverted_at: now.toISOString(),
    })
    .eq('is_active', true)
    .lt('expires_at', now.toISOString());
  
  if (updateError) {
    console.error('[PHASE7] Failed to revert expired modifiers:', updateError.message);
    return 0;
  }
  
  for (const mod of expired) {
    console.log(`[PHASE7] Reverted expired ${mod.modifier_type} on exposure ${mod.exposure_id}`);
  }
  
  return expired.length;
}

export async function getNetVolatilityModifier(exposureId: string): Promise<number> {
  const modifiers = await getActiveModifiersForExposure(exposureId);
  
  const volatilityModifiers = modifiers.filter(m => 
    m.modifierType === 'VOLATILITY_COMPRESSION' || 
    m.modifierType === 'VOLATILITY_EXPANSION'
  );
  
  if (volatilityModifiers.length === 0) {
    return 0;
  }
  
  let netModifier = 0;
  for (const mod of volatilityModifiers) {
    const decayedMagnitude = calculateDecayedMagnitude(mod);
    if (mod.modifierType === 'VOLATILITY_COMPRESSION') {
      netModifier -= decayedMagnitude;
    } else {
      netModifier += decayedMagnitude;
    }
  }
  
  return netModifier;
}

console.log('[PHASE7] Permissioned motion engine loaded');
console.log(`[PHASE7] Status: ${PHASE_7_ENABLED ? 'ENABLED' : 'DISABLED'}`);
console.log('[PHASE7] Reality may move prices, but only temporarily.');
