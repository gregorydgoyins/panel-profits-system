/**
 * EVIDENCE AGGREGATOR — Publisher Valuation Evidence System
 * 
 * Reads staged AI outputs and writes structured values to sections table.
 * Maps explicit "not available" to null. AI silence triggers retry.
 */

import { db } from './db';
import { 
  publisherValuationAiOutputs,
  publisherValuationSections,
  publisherValuationRuns,
} from '../../../shared/schema';
import { eq, and } from 'drizzle-orm';
import { VALUATION_SECTION_NAMES, type ValuationSectionName } from '../../../shared/pricing/publisherValuation/types';

export interface AggregatedSection {
  publisherId: string;
  runId: string;
  sectionName: ValuationSectionName;
  rawValue: number | null;
  currency: string | null;
  sourceCount: number;
  dataCompleteness: number;
  aiOutputCount: number;
  availableCount: number;
  notAvailableCount: number;
}

export class EvidenceAggregator {
  
  async aggregateRunOutputs(runId: string): Promise<AggregatedSection[]> {
    const run = await db.query.publisherValuationRuns.findFirst({
      where: eq(publisherValuationRuns.id, runId),
    });
    
    if (!run) {
      throw new Error(`Run not found: ${runId}`);
    }
    
    const outputs = await db.query.publisherValuationAiOutputs.findMany({
      where: eq(publisherValuationAiOutputs.runId, runId),
    });
    
    const aggregatedSections: AggregatedSection[] = [];
    
    for (const sectionName of VALUATION_SECTION_NAMES) {
      const sectionOutputs = outputs.filter(o => o.sectionName === sectionName);
      
      const availableOutputs = sectionOutputs.filter(o => !o.notAvailableFlag && o.extractedValue !== null);
      const notAvailableOutputs = sectionOutputs.filter(o => o.notAvailableFlag || o.extractedValue === null);
      
      let rawValue: number | null = null;
      let currency: string | null = null;
      let sourceCount = 0;
      
      if (availableOutputs.length > 0) {
        const values = availableOutputs.map(o => o.extractedValue!);
        rawValue = values.reduce((sum, v) => sum + v, 0) / values.length;
        
        const currencies = availableOutputs.map(o => o.currency).filter(Boolean);
        currency = currencies.length > 0 ? currencies[0] : null;
        
        const allCitations = availableOutputs.flatMap(o => 
          Array.isArray(o.sourceCitations) ? o.sourceCitations : []
        );
        sourceCount = new Set(allCitations).size;
      }
      
      const dataCompleteness = sectionOutputs.length > 0
        ? availableOutputs.length / sectionOutputs.length
        : 0;
      
      const aggregated: AggregatedSection = {
        publisherId: run.publisherId,
        runId,
        sectionName,
        rawValue,
        currency,
        sourceCount,
        dataCompleteness,
        aiOutputCount: sectionOutputs.length,
        availableCount: availableOutputs.length,
        notAvailableCount: notAvailableOutputs.length,
      };
      
      aggregatedSections.push(aggregated);
      
      const existing = await db.query.publisherValuationSections.findFirst({
        where: and(
          eq(publisherValuationSections.publisherId, run.publisherId),
          eq(publisherValuationSections.sectionName, sectionName),
        ),
      });
      
      if (existing) {
        await db.update(publisherValuationSections)
          .set({
            runId,
            rawValue,
            currency,
            sourceCount,
            dataCompleteness,
            updatedAt: new Date(),
          })
          .where(eq(publisherValuationSections.id, existing.id));
      } else {
        await db.insert(publisherValuationSections).values({
          publisherId: run.publisherId,
          runId,
          sectionName,
          rawValue,
          currency,
          sourceCount,
          dataCompleteness,
        });
      }
    }
    
    return aggregatedSections;
  }
}

export const evidenceAggregator = new EvidenceAggregator();
