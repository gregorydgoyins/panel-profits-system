/**
 * PUBLISHER VALUATION EVIDENCE SYSTEM — TYPE DEFINITIONS (LOCKED)
 * 
 * This is an EVIDENCE COLLECTION system, NOT a valuation engine.
 * 
 * HARD CONSTRAINTS:
 * - Do NOT compute publisher tiers
 * - Do NOT apply multipliers or caps
 * - Do NOT cascade results into pricing (FRN, ETF, CRT, or any asset class)
 * - Do NOT infer missing financials
 * - Disagreement and nulls are VALID outputs
 * 
 * HIGH DISAGREEMENT = SIGNAL:
 * - Opaque publisher
 * - Private ownership
 * - Fragmented revenue streams
 * - This is a FEATURE, not a bug
 * 
 * All outputs are read-only evidence artifacts.
 */

export const VALUATION_SECTION_NAMES = [
  'publishing_revenue',
  'film_tv',
  'licensing',
  'gaming',
  'international',
  'catalog_depth',
  'balance_sheet',
] as const;

export type ValuationSectionName = typeof VALUATION_SECTION_NAMES[number];

export const VALUATION_SOURCE_TYPES = [
  'financial',
  'trade',
  'regulatory',
  'media',
] as const;

export type ValuationSourceType = typeof VALUATION_SOURCE_TYPES[number];

export const NORMALIZATION_METHODS = [
  'log',
  'rank',
  'minmax',
  'zscore_sigmoid',
] as const;

export type NormalizationMethod = typeof NORMALIZATION_METHODS[number];

export const SECTION_NORMALIZATION_MAP: Record<ValuationSectionName, NormalizationMethod> = {
  publishing_revenue: 'log',
  film_tv: 'log',
  licensing: 'log',
  international: 'log',
  gaming: 'minmax',
  catalog_depth: 'rank',
  balance_sheet: 'zscore_sigmoid',
};

export const AI_MODEL_IDS = [
  'gpt-4o',
  'claude-3-sonnet',
  'claude-3-haiku',
  'gemini-pro',
  'retrieval',
] as const;

export type AIModelId = typeof AI_MODEL_IDS[number];

export interface AIExtractionRequest {
  publisherId: string;
  publisherName: string;
  sectionName: ValuationSectionName;
  modelId: AIModelId;
}

export interface AIExtractionResponse {
  runId: string;
  modelId: AIModelId;
  publisherId: string;
  sectionName: ValuationSectionName;
  rawPayload: Record<string, unknown>;
  extractedValue: number | null;
  currency: string | null;
  confidence: number;
  notAvailableFlag: boolean;
  rationale: string | null;
  sourceCitations: string[];
  createdAt: Date;
}

export interface ValuationSource {
  publisherId: string;
  sourceName: string;
  sourceType: ValuationSourceType;
  confidenceScore: number;
  lastUpdated: Date;
}

export interface ValuationSection {
  publisherId: string;
  sectionName: ValuationSectionName;
  rawValue: number | null;
  currency: string | null;
  sourceCount: number;
  dataCompleteness: number;
}

export interface NormalizedSection {
  publisherId: string;
  sectionName: ValuationSectionName;
  normalizedScore: number | null;
  normalizationMethod: NormalizationMethod;
  varianceAcrossSources: number | null;
  aiDisagreementScore: number | null;
}

export interface ValuationSnapshot {
  publisherId: string;
  snapshotDate: Date;
  totalSectionsPresent: number;
  totalSectionsMissing: number;
  overallDataQuality: number;
  notes: string | null;
}

export interface PublisherEvidenceArtifact {
  publisherId: string;
  publisherName: string;
  snapshotDate: Date;
  sections: {
    sectionName: ValuationSectionName;
    rawValue: number | null;
    currency: string | null;
    normalizedScore: number | null;
    normalizationMethod: NormalizationMethod;
    sourceCount: number;
    dataCompleteness: number;
    varianceAcrossSources: number | null;
    aiDisagreementScore: number | null;
    aiOutputs: {
      modelId: AIModelId;
      extractedValue: number | null;
      confidence: number;
      notAvailableFlag: boolean;
      sourceCitations: string[];
    }[];
  }[];
  overallDataQuality: number;
  totalSectionsPresent: number;
  totalSectionsMissing: number;
  notes: string | null;
}

export const EXTRACTION_PROMPT_TEMPLATE = `
You are extracting financial evidence for a comic book publisher.

Publisher: {{publisherName}}
Section: {{sectionName}}

Instructions:
1. Search for publicly available data about this publisher's {{sectionName}}.
2. Report ONLY what you can verify from reliable sources.
3. Do NOT infer private financials.
4. Do NOT estimate or guess values.
5. If data cannot be sourced reliably, set not_available to true.

Required JSON response format:
{
  "extracted_value": <number or null>,
  "currency": <"USD" | "EUR" | "GBP" | "JPY" | null>,
  "confidence": <0.0 to 1.0>,
  "not_available": <true or false>,
  "rationale": "<brief explanation of how you determined this value>",
  "source_citations": ["<url or source name>", ...]
}

Section definitions:
- publishing_revenue: Annual revenue from print/digital comic sales
- film_tv: Revenue from film and television adaptations/licensing
- licensing: Revenue from merchandise, toys, apparel licensing
- gaming: Revenue from video games, mobile games, interactive media
- international: Revenue from non-domestic markets
- catalog_depth: Number of distinct IP properties owned (not a dollar value)
- balance_sheet: Net assets or equity value (if publicly disclosed)

If this is a private company with no disclosed financials, respond with not_available: true.
`.trim();

export function buildExtractionPrompt(publisherName: string, sectionName: ValuationSectionName): string {
  return EXTRACTION_PROMPT_TEMPLATE
    .replace(/\{\{publisherName\}\}/g, publisherName)
    .replace(/\{\{sectionName\}\}/g, sectionName);
}
