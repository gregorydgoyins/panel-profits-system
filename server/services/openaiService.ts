import OpenAI from 'openai';

/**
 * OpenAI Service - Embedding Generation
 * 
 * DIMENSION STRATEGY (LOCKED):
 * - 1536-dim: Standard for all NEW embeddings (write-primary)
 * - 1024-dim: Legacy, read-only (for querying existing vectors)
 * 
 * All new embeddings MUST use 1536 dimensions.
 * generateLegacyEmbedding() is provided ONLY for querying existing 1024-dim vectors.
 */
class OpenAIService {
  private client: OpenAI | null = null;

  async init() {
    if (!process.env.OPENAI_API_KEY) {
      console.warn('⚠️ OPENAI_API_KEY not found');
      return;
    }

    this.client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });
  }

  /**
   * Generate a 1536-dimensional embedding (PRIMARY - for all new vectors)
   */
  async generateEmbedding(text: string, model: string = "text-embedding-3-small"): Promise<number[] | null> {
    if (!this.client) {
      console.warn('⚠️ OpenAI not initialized');
      return null;
    }

    try {
      const response = await this.client.embeddings.create({
        model,
        input: text,
        dimensions: 1536 // Standard for all new embeddings
      });

      return response.data[0].embedding;
    } catch (error) {
      console.error('❌ OpenAI embedding error:', error);
      return null;
    }
  }

  /**
   * Generate a 1024-dimensional embedding (LEGACY - ONLY for querying existing vectors)
   * DO NOT use for new vector creation - use generateEmbedding() instead
   */
  async generateLegacyEmbedding(text: string, model: string = "text-embedding-3-small"): Promise<number[] | null> {
    if (!this.client) {
      console.warn('⚠️ OpenAI not initialized');
      return null;
    }

    try {
      const response = await this.client.embeddings.create({
        model,
        input: text,
        dimensions: 1024 // Legacy dimension - ONLY for querying existing 1024-dim vectors
      });

      return response.data[0].embedding;
    } catch (error) {
      console.error('❌ OpenAI legacy embedding error:', error);
      return null;
    }
  }
}

export const openaiService = new OpenAIService();
