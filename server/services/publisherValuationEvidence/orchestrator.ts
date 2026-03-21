/**
 * EXTRACTION ORCHESTRATOR — Publisher Valuation Evidence System
 * 
 * Manages queue-based extraction jobs across multiple AI adapters.
 * Stores all raw outputs in staging table before aggregation.
 */

import { db } from './db';
import { 
  curatedPublishers, 
  publisherValuationRuns, 
  publisherValuationAiOutputs 
} from '../../../shared/schema';
import { eq } from 'drizzle-orm';
import { VALUATION_SECTION_NAMES, type ValuationSectionName, type AIModelId } from '../../../shared/pricing/publisherValuation/types';
import type { AIAdapter, ExtractionOutput } from './aiAdapters/types';
import { createOpenRouterAdapters } from './aiAdapters/openrouter';

export interface ExtractionJobResult {
  runId: string;
  publisherId: string;
  publisherName: string;
  sectionResults: Map<ValuationSectionName, ExtractionOutput[]>;
  totalOutputs: number;
  successfulOutputs: number;
  failedOutputs: number;
}

export class ExtractionOrchestrator {
  private adapters: AIAdapter[];
  
  constructor(adapters?: AIAdapter[]) {
    this.adapters = adapters || createOpenRouterAdapters();
  }
  
  async getAvailableAdapters(): Promise<AIAdapter[]> {
    const available: AIAdapter[] = [];
    for (const adapter of this.adapters) {
      if (await adapter.isAvailable()) {
        available.push(adapter);
      }
    }
    return available;
  }
  
  async runExtractionForPublisher(publisherId: string, executedBy?: string): Promise<ExtractionJobResult> {
    const publisher = await db.query.curatedPublishers.findFirst({
      where: eq(curatedPublishers.id, publisherId),
    });
    
    if (!publisher) {
      throw new Error(`Publisher not found: ${publisherId}`);
    }
    
    const availableAdapters = await this.getAvailableAdapters();
    if (availableAdapters.length === 0) {
      throw new Error('No AI adapters available for extraction');
    }
    
    const [run] = await db.insert(publisherValuationRuns).values({
      publisherId,
      runContext: 'full_extraction',
      aiModelsUsed: availableAdapters.map(a => a.modelId),
      executedBy: executedBy || 'system',
      status: 'running',
    }).returning();
    
    const sectionResults = new Map<ValuationSectionName, ExtractionOutput[]>();
    let totalOutputs = 0;
    let successfulOutputs = 0;
    let failedOutputs = 0;
    
    for (const sectionName of VALUATION_SECTION_NAMES) {
      const sectionOutputs: ExtractionOutput[] = [];
      
      for (const adapter of availableAdapters) {
        try {
          const output = await adapter.extract({
            publisherId,
            publisherName: publisher.displayName,
            sectionName,
            runId: run.id,
          });
          
          sectionOutputs.push(output);
          totalOutputs++;
          
          if (output.success) {
            successfulOutputs++;
          } else {
            failedOutputs++;
          }
          
          await db.insert(publisherValuationAiOutputs).values({
            runId: run.id,
            modelId: output.modelId,
            publisherId,
            sectionName,
            rawPayload: output.rawPayload,
            extractedValue: output.extractedValue,
            currency: output.currency,
            confidence: output.confidence,
            notAvailableFlag: output.notAvailableFlag,
            rationale: output.rationale,
            sourceCitations: output.sourceCitations,
          });
          
        } catch (error) {
          failedOutputs++;
          totalOutputs++;
          console.error(`Extraction failed for ${publisher.displayName}/${sectionName}/${adapter.modelId}:`, error);
        }
      }
      
      sectionResults.set(sectionName, sectionOutputs);
    }
    
    await db.update(publisherValuationRuns)
      .set({
        status: 'completed',
        completedAt: new Date(),
      })
      .where(eq(publisherValuationRuns.id, run.id));
    
    return {
      runId: run.id,
      publisherId,
      publisherName: publisher.displayName,
      sectionResults,
      totalOutputs,
      successfulOutputs,
      failedOutputs,
    };
  }
  
  async runExtractionForAllPublishers(executedBy?: string): Promise<ExtractionJobResult[]> {
    const publishers = await db.query.curatedPublishers.findMany({
      where: eq(curatedPublishers.isActive, true),
    });
    
    const results: ExtractionJobResult[] = [];
    
    for (const publisher of publishers) {
      try {
        const result = await this.runExtractionForPublisher(publisher.id, executedBy);
        results.push(result);
      } catch (error) {
        console.error(`Failed to extract for publisher ${publisher.displayName}:`, error);
      }
    }
    
    return results;
  }
}

export const extractionOrchestrator = new ExtractionOrchestrator();
