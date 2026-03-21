/**
 * PHASE 8 — MEMORY WITHOUT NARRATIVE
 * 
 * Philosophy:
 * Repeated events leave statistical bias, not story.
 * No lore. No "arc." No permanent state.
 * Assets react faster/slower based on history without mythology.
 * 
 * Memory affects:
 * - Sensitivity multiplier (how strongly an asset reacts)
 * - Reaction speed (how quickly effects manifest)
 * - Decay rate (how fast effects fade)
 * 
 * Memory does NOT affect:
 * - Base value
 * - Capital structure
 * - Component weights
 * - Permanent state
 */

import { createClient } from '@supabase/supabase-js';
import type { SoftModifierType } from './phase7Engine.js';

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export const PHASE_8_ENABLED = false;

console.log('[PHASE8] Memory engine loaded');
console.log(`[PHASE8] Status: ${PHASE_8_ENABLED ? 'ENABLED' : 'DISABLED'}`);
console.log('[PHASE8] Repeated events leave statistical bias, not story.');

export interface ExposureMemory {
  id: string;
  exposureId: string;
  modifierType: SoftModifierType;
  eventCount: number;
  lastEventAt: Date | null;
  firstEventAt: Date | null;
  sensitivityMultiplier: number;
  cumulativeMagnitude: number;
  averageMagnitude: number;
  memoryDecayRate: number;
  lastDecayAt: Date | null;
}

export interface SensitivityResult {
  multiplier: number;
  reason: string;
  eventCount: number;
  daysSinceLastEvent: number | null;
}

const SENSITIVITY_CAPS = {
  MIN_MULTIPLIER: 0.5,
  MAX_MULTIPLIER: 2.0,
  
  SENSITIZATION_RATE: 0.1,
  
  HABITUATION_RATE: 0.05,
  
  HABITUATION_THRESHOLD: 5,
  
  RECENCY_DECAY_DAYS: 30,
};

export async function getExposureMemory(
  exposureId: string,
  modifierType: SoftModifierType
): Promise<ExposureMemory | null> {
  const { data, error } = await supabase
    .from('exposure_memory')
    .select('*')
    .eq('exposure_id', exposureId)
    .eq('modifier_type', modifierType)
    .single();
  
  if (error || !data) {
    return null;
  }
  
  return {
    id: data.id,
    exposureId: data.exposure_id,
    modifierType: data.modifier_type as SoftModifierType,
    eventCount: data.event_count,
    lastEventAt: data.last_event_at ? new Date(data.last_event_at) : null,
    firstEventAt: data.first_event_at ? new Date(data.first_event_at) : null,
    sensitivityMultiplier: data.sensitivity_multiplier,
    cumulativeMagnitude: data.cumulative_magnitude,
    averageMagnitude: data.average_magnitude,
    memoryDecayRate: data.memory_decay_rate,
    lastDecayAt: data.last_decay_at ? new Date(data.last_decay_at) : null,
  };
}

export function calculateSensitivity(memory: ExposureMemory | null): SensitivityResult {
  if (!memory) {
    return {
      multiplier: 1.0,
      reason: 'No memory - baseline sensitivity',
      eventCount: 0,
      daysSinceLastEvent: null,
    };
  }
  
  const now = new Date();
  const daysSinceLastEvent = memory.lastEventAt 
    ? (now.getTime() - memory.lastEventAt.getTime()) / (1000 * 60 * 60 * 24)
    : null;
  
  let multiplier = 1.0;
  let reason = '';
  
  if (memory.eventCount >= SENSITIVITY_CAPS.HABITUATION_THRESHOLD) {
    const habituationFactor = Math.min(
      (memory.eventCount - SENSITIVITY_CAPS.HABITUATION_THRESHOLD) * SENSITIVITY_CAPS.HABITUATION_RATE,
      0.5
    );
    multiplier -= habituationFactor;
    reason = `Habituated: ${memory.eventCount} events → ${(habituationFactor * 100).toFixed(0)}% dampening`;
  } else if (memory.eventCount > 0 && memory.eventCount < SENSITIVITY_CAPS.HABITUATION_THRESHOLD) {
    const sensitizationFactor = memory.eventCount * SENSITIVITY_CAPS.SENSITIZATION_RATE;
    multiplier += sensitizationFactor;
    reason = `Sensitized: ${memory.eventCount} events → ${(sensitizationFactor * 100).toFixed(0)}% amplification`;
  }
  
  if (daysSinceLastEvent !== null && daysSinceLastEvent > 0) {
    const recencyDecay = Math.min(daysSinceLastEvent / SENSITIVITY_CAPS.RECENCY_DECAY_DAYS, 1.0);
    const decayTowardsBaseline = (multiplier - 1.0) * recencyDecay;
    multiplier -= decayTowardsBaseline;
    
    if (recencyDecay > 0.1) {
      reason += ` (${(recencyDecay * 100).toFixed(0)}% recency decay)`;
    }
  }
  
  multiplier = Math.max(SENSITIVITY_CAPS.MIN_MULTIPLIER, Math.min(SENSITIVITY_CAPS.MAX_MULTIPLIER, multiplier));
  
  return {
    multiplier,
    reason: reason || 'Baseline sensitivity',
    eventCount: memory.eventCount,
    daysSinceLastEvent,
  };
}

export async function recordMemoryEvent(
  exposureId: string,
  modifierType: SoftModifierType,
  magnitude: number
): Promise<{ success: boolean; newSensitivity: number; reason: string }> {
  if (!PHASE_8_ENABLED) {
    return { 
      success: false, 
      newSensitivity: 1.0, 
      reason: 'Phase 8 not enabled - memory recording blocked' 
    };
  }
  
  const now = new Date();
  const memoryId = `mem_${exposureId}_${modifierType}_${Date.now()}`;
  
  const existingMemory = await getExposureMemory(exposureId, modifierType);
  
  if (!existingMemory) {
    const newSensitivity = 1.0 + SENSITIVITY_CAPS.SENSITIZATION_RATE;
    
    const { error } = await supabase
      .from('exposure_memory')
      .upsert({
        id: memoryId,
        exposure_id: exposureId,
        modifier_type: modifierType,
        event_count: 1,
        first_event_at: now.toISOString(),
        last_event_at: now.toISOString(),
        sensitivity_multiplier: newSensitivity,
        cumulative_magnitude: magnitude,
        average_magnitude: magnitude,
        memory_decay_rate: 0.1,
        last_decay_at: now.toISOString(),
      }, { onConflict: 'exposure_id,modifier_type' });
    
    if (error) {
      console.error('[PHASE8] Failed to create memory:', error.message);
      return { success: false, newSensitivity: 1.0, reason: error.message };
    }
    
    console.log(`[PHASE8] New memory created for ${exposureId}/${modifierType}: sensitivity ${newSensitivity.toFixed(2)}`);
    
    return { 
      success: true, 
      newSensitivity, 
      reason: 'First event recorded - sensitization begins' 
    };
  }
  
  const newEventCount = existingMemory.eventCount + 1;
  const newCumulativeMagnitude = existingMemory.cumulativeMagnitude + magnitude;
  const newAverageMagnitude = newCumulativeMagnitude / newEventCount;
  
  let newSensitivity: number;
  let sensitivityReason: string;
  
  if (newEventCount >= SENSITIVITY_CAPS.HABITUATION_THRESHOLD) {
    const habituationFactor = Math.min(
      (newEventCount - SENSITIVITY_CAPS.HABITUATION_THRESHOLD) * SENSITIVITY_CAPS.HABITUATION_RATE,
      0.5
    );
    newSensitivity = 1.0 - habituationFactor;
    sensitivityReason = `Habituation: event ${newEventCount} → ${(newSensitivity * 100).toFixed(0)}% sensitivity`;
  } else {
    const sensitizationFactor = newEventCount * SENSITIVITY_CAPS.SENSITIZATION_RATE;
    newSensitivity = 1.0 + sensitizationFactor;
    sensitivityReason = `Sensitization: event ${newEventCount} → ${(newSensitivity * 100).toFixed(0)}% sensitivity`;
  }
  
  newSensitivity = Math.max(SENSITIVITY_CAPS.MIN_MULTIPLIER, Math.min(SENSITIVITY_CAPS.MAX_MULTIPLIER, newSensitivity));
  
  const { error } = await supabase
    .from('exposure_memory')
    .update({
      event_count: newEventCount,
      last_event_at: now.toISOString(),
      sensitivity_multiplier: newSensitivity,
      cumulative_magnitude: newCumulativeMagnitude,
      average_magnitude: newAverageMagnitude,
      updated_at: now.toISOString(),
    })
    .eq('id', existingMemory.id);
  
  if (error) {
    console.error('[PHASE8] Failed to update memory:', error.message);
    return { success: false, newSensitivity: existingMemory.sensitivityMultiplier, reason: error.message };
  }
  
  console.log(`[PHASE8] Memory updated for ${exposureId}/${modifierType}: ${sensitivityReason}`);
  
  return { success: true, newSensitivity, reason: sensitivityReason };
}

export async function decayAllMemories(): Promise<{ decayed: number; errors: number }> {
  if (!PHASE_8_ENABLED) {
    console.log('[PHASE8] Memory decay blocked - Phase 8 not enabled');
    return { decayed: 0, errors: 0 };
  }
  
  const { data: memories, error } = await supabase
    .from('exposure_memory')
    .select('*')
    .gt('event_count', 0);
  
  if (error || !memories) {
    console.error('[PHASE8] Failed to fetch memories for decay:', error?.message);
    return { decayed: 0, errors: 1 };
  }
  
  const now = new Date();
  let decayed = 0;
  let errors = 0;
  
  for (const memory of memories) {
    const lastDecay = memory.last_decay_at ? new Date(memory.last_decay_at) : new Date(memory.created_at);
    const daysSinceDecay = (now.getTime() - lastDecay.getTime()) / (1000 * 60 * 60 * 24);
    
    if (daysSinceDecay < 1) {
      continue;
    }
    
    const currentSensitivity = memory.sensitivity_multiplier;
    const decayFactor = memory.memory_decay_rate * daysSinceDecay;
    const decayTowardsBaseline = (currentSensitivity - 1.0) * Math.min(decayFactor, 1.0);
    const newSensitivity = currentSensitivity - decayTowardsBaseline;
    
    const clampedSensitivity = Math.max(
      SENSITIVITY_CAPS.MIN_MULTIPLIER, 
      Math.min(SENSITIVITY_CAPS.MAX_MULTIPLIER, newSensitivity)
    );
    
    const { error: updateError } = await supabase
      .from('exposure_memory')
      .update({
        sensitivity_multiplier: clampedSensitivity,
        last_decay_at: now.toISOString(),
        updated_at: now.toISOString(),
      })
      .eq('id', memory.id);
    
    if (updateError) {
      errors++;
    } else {
      decayed++;
    }
  }
  
  console.log(`[PHASE8] Memory decay complete: ${decayed} decayed, ${errors} errors`);
  return { decayed, errors };
}

export async function getAllMemoriesForExposure(exposureId: string): Promise<ExposureMemory[]> {
  const { data, error } = await supabase
    .from('exposure_memory')
    .select('*')
    .eq('exposure_id', exposureId);
  
  if (error || !data) {
    return [];
  }
  
  return data.map(d => ({
    id: d.id,
    exposureId: d.exposure_id,
    modifierType: d.modifier_type as SoftModifierType,
    eventCount: d.event_count,
    lastEventAt: d.last_event_at ? new Date(d.last_event_at) : null,
    firstEventAt: d.first_event_at ? new Date(d.first_event_at) : null,
    sensitivityMultiplier: d.sensitivity_multiplier,
    cumulativeMagnitude: d.cumulative_magnitude,
    averageMagnitude: d.average_magnitude,
    memoryDecayRate: d.memory_decay_rate,
    lastDecayAt: d.last_decay_at ? new Date(d.last_decay_at) : null,
  }));
}

export function formatMemoryReport(memories: ExposureMemory[]): string {
  if (memories.length === 0) {
    return 'No memory traces. Asset has no learned biases.';
  }
  
  const lines: string[] = ['Memory traces:'];
  
  for (const mem of memories) {
    const sensitivity = calculateSensitivity(mem);
    const arrow = mem.sensitivityMultiplier > 1.0 ? '↑' : mem.sensitivityMultiplier < 1.0 ? '↓' : '→';
    lines.push(`  ${mem.modifierType}: ${mem.eventCount} events ${arrow} ${(mem.sensitivityMultiplier * 100).toFixed(0)}% sensitivity`);
  }
  
  return lines.join('\n');
}
