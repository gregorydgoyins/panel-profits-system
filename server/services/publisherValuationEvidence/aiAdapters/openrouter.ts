/**
 * OPENROUTER AI ADAPTER — Multi-Model Extraction
 * 
 * Uses OpenRouter to access multiple AI models (GPT-4o, Claude, etc.)
 * Rate-limited with retry logic. Preserves all raw outputs.
 */

import { buildExtractionPrompt, type AIModelId, type ValuationSectionName } from '../../../../shared/pricing/publisherValuation/types';
import type { AIAdapter, AIAdapterConfig, ExtractionInput, ExtractionOutput } from './types';
import { DEFAULT_ADAPTER_CONFIG } from './types';

const OPENROUTER_MODEL_MAP: Record<string, string> = {
  'gpt-4o': 'openai/gpt-4o',
  'claude-3-sonnet': 'anthropic/claude-3-sonnet',
  'claude-3-haiku': 'anthropic/claude-3-haiku',
  'gemini-pro': 'google/gemini-pro',
};

export class OpenRouterAdapter implements AIAdapter {
  readonly modelId: AIModelId;
  readonly config: AIAdapterConfig;
  
  private lastRequestTime = 0;
  private requestCount = 0;
  
  constructor(modelId: AIModelId, apiKey?: string) {
    this.modelId = modelId;
    this.config = {
      ...DEFAULT_ADAPTER_CONFIG,
      modelId,
      apiKey: apiKey || process.env.OPENROUTER_API_KEY,
      baseUrl: 'https://openrouter.ai/api/v1',
      maxRetries: 2,
      retryDelayMs: 1000,
      timeoutMs: 30000,
      rateLimit: {
        requestsPerMinute: 20,
        tokensPerMinute: 100000,
      },
    };
  }
  
  async isAvailable(): Promise<boolean> {
    return !!this.config.apiKey;
  }
  
  private async enforceRateLimit(): Promise<void> {
    const now = Date.now();
    const elapsed = now - this.lastRequestTime;
    const minInterval = 60000 / this.config.rateLimit.requestsPerMinute;
    
    if (elapsed < minInterval) {
      await new Promise(resolve => setTimeout(resolve, minInterval - elapsed));
    }
    
    this.lastRequestTime = Date.now();
    this.requestCount++;
  }
  
  async extract(input: ExtractionInput): Promise<ExtractionOutput> {
    const { publisherId, publisherName, sectionName, runId } = input;
    
    const baseOutput: ExtractionOutput = {
      modelId: this.modelId,
      publisherId,
      sectionName,
      runId,
      rawPayload: {},
      extractedValue: null,
      currency: null,
      confidence: 0,
      notAvailableFlag: true,
      rationale: null,
      sourceCitations: [],
      success: false,
    };
    
    if (!await this.isAvailable()) {
      return {
        ...baseOutput,
        errorMessage: 'OpenRouter API key not configured',
      };
    }
    
    const prompt = buildExtractionPrompt(publisherName, sectionName);
    const modelPath = OPENROUTER_MODEL_MAP[this.modelId] || 'openai/gpt-4o';
    
    let lastError: Error | null = null;
    
    for (let attempt = 0; attempt <= this.config.maxRetries; attempt++) {
      try {
        await this.enforceRateLimit();
        
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.config.timeoutMs);
        
        const response = await fetch(`${this.config.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.config.apiKey}`,
            'HTTP-Referer': 'https://panelprofits.com',
            'X-Title': 'Panel Profits Publisher Valuation',
          },
          body: JSON.stringify({
            model: modelPath,
            messages: [
              {
                role: 'system',
                content: 'You are a financial research analyst specializing in media and entertainment companies. Provide factual, verifiable data only. Do NOT infer or estimate private financial information.',
              },
              {
                role: 'user',
                content: prompt,
              },
            ],
            temperature: 0.1,
            max_tokens: 1000,
            response_format: { type: 'json_object' },
          }),
          signal: controller.signal,
        });
        
        clearTimeout(timeoutId);
        
        if (!response.ok) {
          throw new Error(`OpenRouter API error: ${response.status} ${response.statusText}`);
        }
        
        const data = await response.json();
        const content = data.choices?.[0]?.message?.content;
        
        if (!content) {
          throw new Error('Empty response from OpenRouter');
        }
        
        const parsed = JSON.parse(content);
        
        return {
          modelId: this.modelId,
          publisherId,
          sectionName,
          runId,
          rawPayload: parsed,
          extractedValue: parsed.extracted_value ?? null,
          currency: parsed.currency ?? null,
          confidence: parsed.confidence ?? 0,
          notAvailableFlag: parsed.not_available === true,
          rationale: parsed.rationale ?? null,
          sourceCitations: Array.isArray(parsed.source_citations) ? parsed.source_citations : [],
          success: true,
        };
        
      } catch (error) {
        lastError = error as Error;
        
        if (attempt < this.config.maxRetries) {
          await new Promise(resolve => setTimeout(resolve, this.config.retryDelayMs * (attempt + 1)));
        }
      }
    }
    
    return {
      ...baseOutput,
      errorMessage: lastError?.message || 'Unknown error',
    };
  }
}

export function createOpenRouterAdapters(apiKey?: string): AIAdapter[] {
  const modelIds: AIModelId[] = ['gpt-4o', 'claude-3-sonnet', 'claude-3-haiku'];
  return modelIds.map(modelId => new OpenRouterAdapter(modelId, apiKey));
}
