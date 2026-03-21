import { REASON_CODES, ValidationResult, IngestPayload, ReasonCode } from "../../shared/offline-schemas/reason-codes";

const VALID_SOURCE_TYPES = ["rss", "video", "auction", "interview", "news", "social"] as const;

function isValidUrl(str: string): boolean {
  try {
    new URL(str);
    return true;
  } catch {
    return false;
  }
}

function isValidIsoDate(str: string): boolean {
  const date = new Date(str);
  return !isNaN(date.getTime()) && str.includes("T");
}

export function validateIngestPayload(payload: unknown): ValidationResult {
  if (!payload || typeof payload !== "object") {
    return { valid: false, reason: REASON_CODES.SCHEMA_MISMATCH, details: "Payload must be an object" };
  }

  const p = payload as Record<string, unknown>;

  if (typeof p.source !== "string" || p.source.trim() === "") {
    return { valid: false, reason: REASON_CODES.MISSING_REQUIRED_FIELD, field: "source" };
  }

  if (typeof p.source_type !== "string") {
    return { valid: false, reason: REASON_CODES.MISSING_REQUIRED_FIELD, field: "source_type" };
  }

  if (!VALID_SOURCE_TYPES.includes(p.source_type as any)) {
    return { valid: false, reason: REASON_CODES.INVALID_TYPE, field: "source_type", details: `Must be one of: ${VALID_SOURCE_TYPES.join(", ")}` };
  }

  if (typeof p.captured_at !== "string") {
    return { valid: false, reason: REASON_CODES.MISSING_REQUIRED_FIELD, field: "captured_at" };
  }

  if (!isValidIsoDate(p.captured_at)) {
    return { valid: false, reason: REASON_CODES.MALFORMED_DATE, field: "captured_at" };
  }

  if (p.source_url !== undefined && typeof p.source_url === "string" && !isValidUrl(p.source_url)) {
    return { valid: false, reason: REASON_CODES.MALFORMED_URL, field: "source_url" };
  }

  if (p.raw_content === undefined) {
    return { valid: false, reason: REASON_CODES.MISSING_REQUIRED_FIELD, field: "raw_content" };
  }

  return { valid: true };
}

export function normalizePayload(payload: IngestPayload): IngestPayload {
  return {
    source: payload.source.trim().toLowerCase(),
    source_url: payload.source_url?.trim(),
    source_type: payload.source_type,
    captured_at: new Date(payload.captured_at).toISOString(),
    raw_content: payload.raw_content,
    metadata: payload.metadata ?? {},
  };
}

export function validateAndNormalize(payload: unknown): { ok: true; data: IngestPayload } | { ok: false; error: ValidationResult } {
  const result = validateIngestPayload(payload);
  if (!result.valid) {
    return { ok: false, error: result };
  }
  return { ok: true, data: normalizePayload(payload as IngestPayload) };
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const testPayloads = [
    { source: "test", source_type: "rss", captured_at: new Date().toISOString(), raw_content: {} },
    { source: "", source_type: "rss", captured_at: new Date().toISOString(), raw_content: {} },
    { source: "test", source_type: "invalid", captured_at: new Date().toISOString(), raw_content: {} },
    { source: "test", source_type: "rss", captured_at: "not-a-date", raw_content: {} },
    { source: "test", source_type: "rss", captured_at: new Date().toISOString(), source_url: "not-a-url", raw_content: {} },
  ];

  console.log("=== Ingest Validator Test Run ===\n");
  testPayloads.forEach((p, i) => {
    const result = validateAndNormalize(p);
    if (result.ok === true) {
      console.log(`Test ${i + 1}: PASS`);
    } else if (result.ok === false) {
      console.log(`Test ${i + 1}: FAIL - ${result.error.reason} (${result.error.field})`);
    }
  });
}
