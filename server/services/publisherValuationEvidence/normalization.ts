/**
 * NORMALIZATION SERVICE — Publisher Valuation Evidence System
 * 
 * Applies section-specific normalization (log, rank, minmax, zscore).
 * Calculates variance and AI disagreement scores.
 * 
 * HIGH DISAGREEMENT = SIGNAL:
 * - Opaque publisher (private ownership)
 * - Fragmented revenue streams
 * - This is a FEATURE, not a bug
 */

import { db } from './db';
import { 
  publisherValuationAiOutputs,
  publisherValuationSections,
  publisherValuationNormalized,
  publisherValuationRuns,
} from '../../../shared/schema';
import { eq, and, isNotNull } from 'drizzle-orm';
import { 
  VALUATION_SECTION_NAMES, 
  SECTION_NORMALIZATION_MAP,
  type ValuationSectionName,
  type NormalizationMethod,
} from '../../../shared/pricing/publisherValuation/types';

export interface NormalizedResult {
  publisherId: string;
  runId: string;
  sectionName: ValuationSectionName;
  normalizedScore: number | null;
  normalizationMethod: NormalizationMethod;
  varianceAcrossSources: number | null;
  aiDisagreementScore: number | null;
}

export class NormalizationService {
  
  private applyLogNormalization(value: number, allValues: number[]): number {
    if (value <= 0 || allValues.length === 0) return 0;
    
    const logValues = allValues.filter(v => v > 0).map(v => Math.log10(v));
    const minLog = Math.min(...logValues);
    const maxLog = Math.max(...logValues);
    
    if (maxLog === minLog) return 0.5;
    
    const logValue = Math.log10(value);
    return (logValue - minLog) / (maxLog - minLog);
  }
  
  private applyMinMaxNormalization(value: number, allValues: number[]): number {
    if (allValues.length === 0) return 0;
    
    const min = Math.min(...allValues);
    const max = Math.max(...allValues);
    
    if (max === min) return 0.5;
    
    return (value - min) / (max - min);
  }
  
  private applyRankNormalization(value: number, allValues: number[]): number {
    if (allValues.length === 0) return 0;
    
    const sorted = [...allValues].sort((a, b) => a - b);
    const rank = sorted.findIndex(v => v >= value);
    
    return rank / (sorted.length - 1 || 1);
  }
  
  private applyZScoreSigmoid(value: number, allValues: number[]): number {
    if (allValues.length === 0) return 0.5;
    
    const mean = allValues.reduce((sum, v) => sum + v, 0) / allValues.length;
    const variance = allValues.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / allValues.length;
    const stdDev = Math.sqrt(variance);
    
    if (stdDev === 0) return 0.5;
    
    const zScore = (value - mean) / stdDev;
    return 1 / (1 + Math.exp(-zScore));
  }
  
  private calculateVariance(values: number[]): number | null {
    if (values.length < 2) return null;
    
    const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
    if (mean === 0) return null;
    
    const max = Math.max(...values);
    const min = Math.min(...values);
    
    return (max - min) / mean;
  }
  
  private calculateAIDisagreementScore(values: number[]): number {
    if (values.length < 2) return 0;
    
    const variance = this.calculateVariance(values);
    if (variance === null) return 0;
    
    return 1 / (1 + Math.exp(-variance));
  }
  
  async normalizeRunOutputs(runId: string): Promise<NormalizedResult[]> {
    const run = await db.query.publisherValuationRuns.findFirst({
      where: eq(publisherValuationRuns.id, runId),
    });
    
    if (!run) {
      throw new Error(`Run not found: ${runId}`);
    }
    
    const allSections = await db.query.publisherValuationSections.findMany({
      where: isNotNull(publisherValuationSections.rawValue),
    });
    
    const outputs = await db.query.publisherValuationAiOutputs.findMany({
      where: eq(publisherValuationAiOutputs.runId, runId),
    });
    
    const results: NormalizedResult[] = [];
    
    for (const sectionName of VALUATION_SECTION_NAMES) {
      const normalizationMethod = SECTION_NORMALIZATION_MAP[sectionName];
      
      const sectionData = await db.query.publisherValuationSections.findFirst({
        where: and(
          eq(publisherValuationSections.publisherId, run.publisherId),
          eq(publisherValuationSections.sectionName, sectionName),
        ),
      });
      
      const allValuesForSection = allSections
        .filter(s => s.sectionName === sectionName && s.rawValue !== null)
        .map(s => s.rawValue!);
      
      const aiOutputsForSection = outputs
        .filter(o => o.sectionName === sectionName && o.extractedValue !== null && !o.notAvailableFlag)
        .map(o => o.extractedValue!);
      
      let normalizedScore: number | null = null;
      
      if (sectionData?.rawValue !== null && sectionData?.rawValue !== undefined) {
        const value = sectionData.rawValue;
        
        switch (normalizationMethod) {
          case 'log':
            normalizedScore = this.applyLogNormalization(value, allValuesForSection);
            break;
          case 'minmax':
            normalizedScore = this.applyMinMaxNormalization(value, allValuesForSection);
            break;
          case 'rank':
            normalizedScore = this.applyRankNormalization(value, allValuesForSection);
            break;
          case 'zscore_sigmoid':
            normalizedScore = this.applyZScoreSigmoid(value, allValuesForSection);
            break;
        }
      }
      
      const varianceAcrossSources = this.calculateVariance(aiOutputsForSection);
      const aiDisagreementScore = this.calculateAIDisagreementScore(aiOutputsForSection);
      
      const result: NormalizedResult = {
        publisherId: run.publisherId,
        runId,
        sectionName,
        normalizedScore,
        normalizationMethod,
        varianceAcrossSources,
        aiDisagreementScore,
      };
      
      results.push(result);
      
      const existing = await db.query.publisherValuationNormalized.findFirst({
        where: and(
          eq(publisherValuationNormalized.publisherId, run.publisherId),
          eq(publisherValuationNormalized.sectionName, sectionName),
        ),
      });
      
      if (existing) {
        await db.update(publisherValuationNormalized)
          .set({
            runId,
            normalizedScore,
            normalizationMethod,
            varianceAcrossSources,
            aiDisagreementScore,
            updatedAt: new Date(),
          })
          .where(eq(publisherValuationNormalized.id, existing.id));
      } else {
        await db.insert(publisherValuationNormalized).values({
          publisherId: run.publisherId,
          runId,
          sectionName,
          normalizedScore,
          normalizationMethod,
          varianceAcrossSources,
          aiDisagreementScore,
        });
      }
    }
    
    return results;
  }
}

export const normalizationService = new NormalizationService();
