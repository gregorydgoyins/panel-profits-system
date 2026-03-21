/**
 * AI ADAPTER INTERFACE — Publisher Valuation Evidence System
 * 
 * Each adapter implements the same interface for consistent extraction.
 * All outputs are preserved separately - no averaging or reconciliation.
 */

import type { AIModelId, ValuationSectionName } from '../../../../shared/pricing/publisherValuation/types';

export interface AIAdapterConfig {
  modelId: AIModelId;
  apiKey?: string;
  baseUrl?: string;
  maxRetries: number;
  retryDelayMs: number;
  timeoutMs: number;
  rateLimit: {
    requestsPerMinute: number;
    tokensPerMinute: number;
  };
}

export interface ExtractionInput {
  publisherId: string;
  publisherName: string;
  sectionName: ValuationSectionName;
  runId: string;
}

export interface ExtractionOutput {
  modelId: AIModelId;
  publisherId: string;
  sectionName: ValuationSectionName;
  runId: string;
  rawPayload: Record<string, unknown>;
  extractedValue: number | null;
  currency: string | null;
  confidence: number;
  notAvailableFlag: boolean;
  rationale: string | null;
  sourceCitations: string[];
  success: boolean;
  errorMessage?: string;
}

export interface AIAdapter {
  readonly modelId: AIModelId;
  readonly config: AIAdapterConfig;
  
  extract(input: ExtractionInput): Promise<ExtractionOutput>;
  
  isAvailable(): Promise<boolean>;
}

export const DEFAULT_ADAPTER_CONFIG: Partial<AIAdapterConfig> = {
  maxRetries: 2,
  retryDelayMs: 1000,
  timeoutMs: 30000,
  rateLimit: {
    requestsPerMinute: 20,
    tokensPerMinute: 100000,
  },
};
