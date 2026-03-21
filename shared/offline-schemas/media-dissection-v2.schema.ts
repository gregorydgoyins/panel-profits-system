export const MEDIA_DISSECTION_SCHEMA_VERSION = "2.1.0";

export const SCHEMA_CHANGELOG = {
  "2.1.0": {
    date: "2026-01-15",
    changes: [
      "Added confidence_calibration with decay tracking",
      "Added overlay_correlations for speaker-overlay linkage",
      "Added schema_version field to output",
    ],
  },
  "2.0.0": {
    date: "2026-01-15",
    changes: [
      "Added scene_changes detection",
      "Added lower_thirds extraction",
      "Added ticker_data parsing",
      "Added speaker_profiles aggregation",
      "Added speaker_confidence to segments",
      "Added is_scene_boundary to segments",
    ],
  },
  "1.0.0": {
    date: "2026-01-14",
    changes: [
      "Initial schema with segments, timestamps, basic speaker detection",
    ],
  },
} as const;

export const CONFIDENCE_THRESHOLDS = {
  LOW_CONFIDENCE_CUTOFF: 0.5,
  DECAY_CONCERN_RATE: 0.02,
  MIN_REGION_DURATION_SEC: 5,
} as const;

export const OVERLAY_CORRELATION_THRESHOLDS = {
  MIN_OVERLAP_MS: 500,
  HIGH_CORRELATION_OVERLAP_MS: 3000,
  CORRELATION_CONFIDENCE_BOOST: 0.15,
} as const;

export interface MediaDissectionV2Contract {
  schema_version: typeof MEDIA_DISSECTION_SCHEMA_VERSION;
  
  segments: {
    required: ["t_start", "t_end", "text", "confidence"];
    optional: ["speaker", "speaker_confidence", "overlay_text", "sentiment_raw", "is_scene_boundary"];
    constraints: {
      t_start: "number >= 0";
      t_end: "number > t_start";
      confidence: "number 0-1";
      speaker_confidence: "number 0-1 if present";
      sentiment_raw: "number -1 to 1 if present";
    };
  };
  
  scene_changes: {
    required: ["timestamp", "change_type", "confidence"];
    optional: ["before_context", "after_context"];
    constraints: {
      change_type: "hard_cut | fade | topic_shift | speaker_change";
      confidence: "number 0-1";
    };
  };
  
  lower_thirds: {
    required: ["timestamp", "text", "type", "confidence"];
    optional: ["duration_hint"];
    constraints: {
      type: "name_title | location | stat | quote | ticker | unknown";
      confidence: "number 0-1";
      duration_hint: "number > 0 if present";
    };
  };
  
  ticker_data: {
    required: ["timestamp", "raw_text", "confidence"];
    optional: ["symbol", "value", "change", "direction"];
    constraints: {
      direction: "up | down | flat if present";
      confidence: "number 0-1";
    };
  };
  
  speaker_profiles: {
    required: ["id", "name", "segment_count", "total_duration", "avg_confidence", "first_appearance", "last_appearance"];
    constraints: {
      segment_count: "integer >= 1";
      total_duration: "number > 0";
      avg_confidence: "number 0-1";
    };
  };
  
  confidence_calibration: {
    required: ["overall_avg", "overall_min", "decay_rate", "low_confidence_regions", "confidence_by_quarter"];
    constraints: {
      overall_avg: "number 0-1";
      overall_min: "number 0-1";
      decay_rate: "number, negative = improving, positive = decaying";
      confidence_by_quarter: "tuple of 4 numbers 0-1";
    };
  };
  
  overlay_correlations: {
    required: ["overlay_id", "overlay_type", "speaker_id", "overlap_ms", "correlation_confidence"];
    constraints: {
      speaker_id: "string | null";
      overlap_ms: "number >= 0";
      correlation_confidence: "number 0-1";
    };
  };
}

export function validateSchemaVersion(version: string): boolean {
  const [major, minor, patch] = version.split(".").map(Number);
  const [currentMajor, currentMinor] = MEDIA_DISSECTION_SCHEMA_VERSION.split(".").map(Number);
  
  if (major !== currentMajor) return false;
  if (minor > currentMinor) return false;
  
  return true;
}

export function getSchemaChanges(fromVersion: string, toVersion: string): string[] {
  const changes: string[] = [];
  const versions = Object.keys(SCHEMA_CHANGELOG).sort();
  
  let collecting = false;
  for (const v of versions) {
    if (v === fromVersion) collecting = true;
    if (collecting && v !== fromVersion) {
      changes.push(...SCHEMA_CHANGELOG[v as keyof typeof SCHEMA_CHANGELOG].changes);
    }
    if (v === toVersion) break;
  }
  
  return changes;
}
