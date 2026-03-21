/**
 * CONSTITUTIONAL FILE
 * Modification requires architect approval.
 * 
 * Oracle Schema Types - Single source of truth for all Oracle data structures.
 * These types mirror the Supabase oracle_* tables exactly.
 */

export type Tier =
  | "free" | "4.99" | "9.99" | "12" | "15" | "20";

export type OracleInterpretation = {
  id: string;
  canonical_ref_id: string;
  canonical_type: string;
  interpretation_class: string;
  summary: string;
  confidence_score: number;
  supporting_factors: unknown;
  tier_visibility: Tier[];
  oracle_version: string;
  created_at: string;
};

export type OracleNarrative = {
  id: string;
  interpretation_id: string;
  narrative_style: string;
  headline: string;
  body: string;
  narrative_tone: string;
  abstraction_level: number;
  tier_visibility: Tier[];
  oracle_version: string;
  created_at: string;
};

export type OracleSignal = {
  id: string;
  canonical_ref_id: string;
  canonical_type: string;
  signal_class: "anomaly" | "divergence" | "instability" | "trust_break";
  signal_strength: number;
  signal_state: "created" | "confirmed" | "decayed" | "invalidated";
  trigger_conditions: unknown;
  decay_rules: unknown;
  tier_visibility: Tier[];
  oracle_version: string;
  created_at: string;
  last_evaluated_at: string;
};
