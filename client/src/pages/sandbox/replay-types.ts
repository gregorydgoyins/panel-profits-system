export type OracleInterpretation = {
  id: string;
  canonical_ref_id: string;
  canonical_type: string;
  interpretation_class: string;
  summary: string;
  confidence_score: number;
  supporting_factors: unknown[];
  tier_visibility: string[];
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
  tier_visibility: string[];
  oracle_version: string;
  created_at: string;
};

export type OracleSignal = {
  id: string;
  canonical_ref_id: string;
  canonical_type: string;
  signal_class: string;
  signal_strength: number;
  signal_state: "created" | "confirmed" | "decayed" | "invalidated";
  trigger_conditions: Record<string, unknown>;
  decay_rules: Record<string, unknown>;
  tier_visibility: string[];
  oracle_version: string;
  created_at: string;
  last_evaluated_at: string;
};

export type TickerData = {
  symbol: string;
  price: number;
  change: number;
  volume?: number;
};

export type DepthLevel = {
  price: number;
  size: number;
};

export type DepthData = {
  bids: DepthLevel[];
  asks: DepthLevel[];
};

export type CoverData = {
  issue_id: string;
  image_path: string;
  confidence: number;
};

export type ReplayFrame = {
  timestep: number;
  timestamp: string;
  oracle_interpretations: OracleInterpretation[];
  oracle_narratives: OracleNarrative[];
  oracle_signals: OracleSignal[];
  tickers?: TickerData[];
  depth?: DepthData;
  covers?: CoverData[];
  annotations?: string[];
};

export type ReplayIndexEntry = {
  timestep: number;
  file: string;
  label?: string;
};

export type ReplayIndex = {
  frames: ReplayIndexEntry[];
};

export const TIERS = ["free", "4.99", "9.99", "12", "15", "20"] as const;
export type Tier = (typeof TIERS)[number];

export const TIER_LABELS: Record<Tier, string> = {
  free: "Observer (Free)",
  "4.99": "Scout ($4.99)",
  "9.99": "Analyst ($9.99)",
  "12": "Strategist ($12)",
  "15": "Insider ($15)",
  "20": "Architect ($20)",
};
