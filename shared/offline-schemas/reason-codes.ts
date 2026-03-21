export const REASON_CODES = {
  MISSING_REQUIRED_FIELD: "missing_required_field",
  INVALID_TYPE: "invalid_type",
  OUT_OF_RANGE: "out_of_range",
  MALFORMED_DATE: "malformed_date",
  MALFORMED_URL: "malformed_url",
  EMPTY_STRING: "empty_string",
  UNKNOWN_SOURCE: "unknown_source",
  DUPLICATE_ENTRY: "duplicate_entry",
  STALE_DATA: "stale_data",
  CONFIDENCE_TOO_LOW: "confidence_too_low",
  SCHEMA_MISMATCH: "schema_mismatch",
  ENCODING_ERROR: "encoding_error",
  PARSE_FAILURE: "parse_failure",
  RATE_LIMITED: "rate_limited",
  SOURCE_UNAVAILABLE: "source_unavailable",
} as const;

export type ReasonCode = typeof REASON_CODES[keyof typeof REASON_CODES];

export interface ValidationResult {
  valid: boolean;
  reason?: ReasonCode;
  field?: string;
  details?: string;
}

export interface IngestPayload {
  source: string;
  source_url?: string;
  source_type: "rss" | "video" | "auction" | "interview" | "news" | "social";
  captured_at: string;
  raw_content: unknown;
  metadata?: Record<string, unknown>;
}

export interface MediaSegment {
  t_start: number;
  t_end: number;
  text: string;
  confidence: number;
  speaker?: string;
  speaker_confidence?: number;
  overlay_text?: string;
  sentiment_raw?: number;
  is_scene_boundary?: boolean;
}

export interface SceneChange {
  timestamp: number;
  change_type: "hard_cut" | "fade" | "topic_shift" | "speaker_change";
  confidence: number;
  before_context?: string;
  after_context?: string;
}

export interface LowerThird {
  timestamp: number;
  text: string;
  type: "name_title" | "location" | "stat" | "quote" | "ticker" | "unknown";
  confidence: number;
  duration_hint?: number;
}

export interface TickerData {
  timestamp: number;
  symbol?: string;
  value?: string;
  change?: string;
  direction?: "up" | "down" | "flat";
  raw_text: string;
  confidence: number;
}

export interface SpeakerProfile {
  id: string;
  name: string;
  segment_count: number;
  total_duration: number;
  avg_confidence: number;
  first_appearance: number;
  last_appearance: number;
}

export interface ConfidenceRegion {
  t_start: number;
  t_end: number;
  avg_confidence: number;
  min_confidence: number;
  segment_count: number;
  is_low_confidence: boolean;
}

export interface ConfidenceCalibration {
  overall_avg: number;
  overall_min: number;
  decay_rate: number;
  low_confidence_regions: ConfidenceRegion[];
  confidence_by_quarter: [number, number, number, number];
}

export interface OverlayCorrelation {
  overlay_id: string;
  overlay_type: LowerThird["type"];
  speaker_id: string | null;
  overlap_ms: number;
  correlation_confidence: number;
}

export interface MediaDissectionOutput {
  source: "video" | "audio";
  file_hash: string;
  duration_seconds: number;
  segments: MediaSegment[];
  scene_changes: SceneChange[];
  lower_thirds: LowerThird[];
  ticker_data: TickerData[];
  speaker_profiles: SpeakerProfile[];
  confidence_calibration: ConfidenceCalibration;
  overlay_correlations: OverlayCorrelation[];
  extracted_at: string;
  schema_version: string;
}

export interface ScrapeOutput {
  source: string;
  source_url: string;
  scraped_at: string;
  content_type: string;
  raw_html?: string;
  parsed_items: unknown[];
  error?: string;
}
