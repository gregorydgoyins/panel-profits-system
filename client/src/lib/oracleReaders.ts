/**
 * CONSTITUTIONAL FILE
 * Modification requires architect approval.
 * 
 * Oracle Readers - Runtime validation and type guards for Oracle data.
 * Enforces exact schema match. Rejects any data that doesn't conform.
 */

import { OracleInterpretation, OracleNarrative, OracleSignal, Tier } from "./oracleTypes";

const VALID_TIERS: Tier[] = ["free", "4.99", "9.99", "12", "15", "20"];
const VALID_SIGNAL_CLASSES = ["anomaly", "divergence", "instability", "trust_break"] as const;
const VALID_SIGNAL_STATES = ["created", "confirmed", "decayed", "invalidated"] as const;

function isTierArray(arr: unknown): arr is Tier[] {
  if (!Array.isArray(arr)) return false;
  return arr.every(t => typeof t === 'string' && VALID_TIERS.includes(t as Tier));
}

function hasExactKeys<T extends object>(obj: object, requiredKeys: (keyof T)[]): boolean {
  const objKeys = Object.keys(obj);
  if (objKeys.length !== requiredKeys.length) return false;
  return requiredKeys.every(key => key in obj);
}

const INTERPRETATION_KEYS: (keyof OracleInterpretation)[] = [
  'id', 'canonical_ref_id', 'canonical_type', 'interpretation_class',
  'summary', 'confidence_score', 'supporting_factors', 'tier_visibility',
  'oracle_version', 'created_at'
];

const NARRATIVE_KEYS: (keyof OracleNarrative)[] = [
  'id', 'interpretation_id', 'narrative_style', 'headline', 'body',
  'narrative_tone', 'abstraction_level', 'tier_visibility', 'oracle_version', 'created_at'
];

const SIGNAL_KEYS: (keyof OracleSignal)[] = [
  'id', 'canonical_ref_id', 'canonical_type', 'signal_class', 'signal_strength',
  'signal_state', 'trigger_conditions', 'decay_rules', 'tier_visibility',
  'oracle_version', 'created_at', 'last_evaluated_at'
];

export function validateInterpretation(data: unknown): data is OracleInterpretation {
  if (!data || typeof data !== 'object') return false;
  const row = data as Record<string, unknown>;
  
  if (!hasExactKeys<OracleInterpretation>(row as object, INTERPRETATION_KEYS)) return false;
  
  return (
    typeof row.id === 'string' &&
    typeof row.canonical_ref_id === 'string' &&
    typeof row.canonical_type === 'string' &&
    typeof row.interpretation_class === 'string' &&
    typeof row.summary === 'string' &&
    typeof row.confidence_score === 'number' &&
    row.confidence_score >= 0 && row.confidence_score <= 1 &&
    row.supporting_factors !== undefined &&
    isTierArray(row.tier_visibility) &&
    typeof row.oracle_version === 'string' &&
    typeof row.created_at === 'string'
  );
}

export function validateNarrative(data: unknown): data is OracleNarrative {
  if (!data || typeof data !== 'object') return false;
  const row = data as Record<string, unknown>;
  
  if (!hasExactKeys<OracleNarrative>(row as object, NARRATIVE_KEYS)) return false;
  
  return (
    typeof row.id === 'string' &&
    typeof row.interpretation_id === 'string' &&
    typeof row.narrative_style === 'string' &&
    typeof row.headline === 'string' &&
    typeof row.body === 'string' &&
    typeof row.narrative_tone === 'string' &&
    typeof row.abstraction_level === 'number' &&
    row.abstraction_level >= 1 && row.abstraction_level <= 5 &&
    isTierArray(row.tier_visibility) &&
    typeof row.oracle_version === 'string' &&
    typeof row.created_at === 'string'
  );
}

export function validateSignal(data: unknown): data is OracleSignal {
  if (!data || typeof data !== 'object') return false;
  const row = data as Record<string, unknown>;
  
  if (!hasExactKeys<OracleSignal>(row as object, SIGNAL_KEYS)) return false;
  
  return (
    typeof row.id === 'string' &&
    typeof row.canonical_ref_id === 'string' &&
    typeof row.canonical_type === 'string' &&
    typeof row.signal_class === 'string' && 
    (VALID_SIGNAL_CLASSES as readonly string[]).includes(row.signal_class) &&
    typeof row.signal_strength === 'number' &&
    row.signal_strength >= 1 && row.signal_strength <= 100 &&
    typeof row.signal_state === 'string' &&
    (VALID_SIGNAL_STATES as readonly string[]).includes(row.signal_state) &&
    row.trigger_conditions !== undefined &&
    row.decay_rules !== undefined &&
    isTierArray(row.tier_visibility) &&
    typeof row.oracle_version === 'string' &&
    typeof row.created_at === 'string' &&
    typeof row.last_evaluated_at === 'string'
  );
}

export function readInterpretation(data: unknown): OracleInterpretation | null {
  if (validateInterpretation(data)) return data;
  if (data !== null && data !== undefined) {
    console.error("ORACLE SHAPE VIOLATION [interpretation]", data);
  }
  return null;
}

export function readNarrative(data: unknown): OracleNarrative | null {
  if (validateNarrative(data)) return data;
  if (data !== null && data !== undefined) {
    console.error("ORACLE SHAPE VIOLATION [narrative]", data);
  }
  return null;
}

export function readSignal(data: unknown): OracleSignal | null {
  if (validateSignal(data)) return data;
  if (data !== null && data !== undefined) {
    console.error("ORACLE SHAPE VIOLATION [signal]", data);
  }
  return null;
}

export function readInterpretations(data: unknown[]): OracleInterpretation[] {
  return data.map(readInterpretation).filter((r): r is OracleInterpretation => r !== null);
}

export function readNarratives(data: unknown[]): OracleNarrative[] {
  return data.map(readNarrative).filter((r): r is OracleNarrative => r !== null);
}

export function readSignals(data: unknown[]): OracleSignal[] {
  return data.map(readSignal).filter((r): r is OracleSignal => r !== null);
}
