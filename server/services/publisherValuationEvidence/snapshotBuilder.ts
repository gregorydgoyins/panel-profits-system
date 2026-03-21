/**
 * SNAPSHOT BUILDER — Publisher Valuation Evidence System
 * 
 * Builds completeness tracking and data quality notes.
 * Outputs are READ-ONLY evidence artifacts.
 */

import { db } from './db';
import { 
  publisherValuationSections,
  publisherValuationNormalized,
  publisherValuationSnapshots,
  publisherValuationRuns,
  publisherValuationAiOutputs,
  curatedPublishers,
} from '../../../shared/schema';
import { eq, and } from 'drizzle-orm';
import { VALUATION_SECTION_NAMES, type ValuationSectionName } from '../../../shared/pricing/publisherValuation/types';
import type { PublisherEvidenceArtifact } from '../../../shared/pricing/publisherValuation/types';

export interface SnapshotResult {
  publisherId: string;
  runId: string;
  snapshotDate: Date;
  totalSectionsPresent: number;
  totalSectionsMissing: number;
  overallDataQuality: number;
  notes: string;
}

export class SnapshotBuilder {
  
  async buildSnapshot(runId: string): Promise<SnapshotResult> {
    const run = await db.query.publisherValuationRuns.findFirst({
      where: eq(publisherValuationRuns.id, runId),
    });
    
    if (!run) {
      throw new Error(`Run not found: ${runId}`);
    }
    
    const sections = await db.query.publisherValuationSections.findMany({
      where: eq(publisherValuationSections.publisherId, run.publisherId),
    });
    
    const normalized = await db.query.publisherValuationNormalized.findMany({
      where: eq(publisherValuationNormalized.publisherId, run.publisherId),
    });
    
    let totalSectionsPresent = 0;
    let totalSectionsMissing = 0;
    let totalCompleteness = 0;
    const notesParts: string[] = [];
    
    for (const sectionName of VALUATION_SECTION_NAMES) {
      const section = sections.find(s => s.sectionName === sectionName);
      const norm = normalized.find(n => n.sectionName === sectionName);
      
      if (section?.rawValue !== null && section?.rawValue !== undefined) {
        totalSectionsPresent++;
        totalCompleteness += section.dataCompleteness || 0;
      } else {
        totalSectionsMissing++;
        notesParts.push(`${sectionName}: not_available`);
      }
      
      if (norm?.aiDisagreementScore !== null && norm?.aiDisagreementScore !== undefined && norm.aiDisagreementScore > 0.7) {
        notesParts.push(`${sectionName}: high_disagreement (${(norm.aiDisagreementScore * 100).toFixed(0)}%)`);
      }
      
      if (norm?.varianceAcrossSources !== null && norm?.varianceAcrossSources !== undefined && norm.varianceAcrossSources > 1.0) {
        notesParts.push(`${sectionName}: high_variance (${norm.varianceAcrossSources.toFixed(2)})`);
      }
    }
    
    const overallDataQuality = VALUATION_SECTION_NAMES.length > 0
      ? totalCompleteness / VALUATION_SECTION_NAMES.length
      : 0;
    
    const notes = notesParts.length > 0 ? notesParts.join('; ') : 'All sections available';
    const snapshotDate = new Date();
    
    await db.insert(publisherValuationSnapshots).values({
      publisherId: run.publisherId,
      runId,
      snapshotDate,
      totalSectionsPresent,
      totalSectionsMissing,
      overallDataQuality,
      notes,
    });
    
    return {
      publisherId: run.publisherId,
      runId,
      snapshotDate,
      totalSectionsPresent,
      totalSectionsMissing,
      overallDataQuality,
      notes,
    };
  }
  
  async buildEvidenceArtifact(publisherId: string): Promise<PublisherEvidenceArtifact | null> {
    const publisher = await db.query.curatedPublishers.findFirst({
      where: eq(curatedPublishers.id, publisherId),
    });
    
    if (!publisher) {
      return null;
    }
    
    const latestRun = await db.query.publisherValuationRuns.findFirst({
      where: and(
        eq(publisherValuationRuns.publisherId, publisherId),
        eq(publisherValuationRuns.status, 'completed'),
      ),
      orderBy: (runs, { desc }) => [desc(runs.completedAt)],
    });
    
    if (!latestRun) {
      return null;
    }
    
    const sections = await db.query.publisherValuationSections.findMany({
      where: eq(publisherValuationSections.publisherId, publisherId),
    });
    
    const normalized = await db.query.publisherValuationNormalized.findMany({
      where: eq(publisherValuationNormalized.publisherId, publisherId),
    });
    
    const aiOutputs = await db.query.publisherValuationAiOutputs.findMany({
      where: eq(publisherValuationAiOutputs.runId, latestRun.id),
    });
    
    const latestSnapshot = await db.query.publisherValuationSnapshots.findFirst({
      where: eq(publisherValuationSnapshots.publisherId, publisherId),
      orderBy: (snapshots, { desc }) => [desc(snapshots.snapshotDate)],
    });
    
    const sectionData = VALUATION_SECTION_NAMES.map(sectionName => {
      const section = sections.find(s => s.sectionName === sectionName);
      const norm = normalized.find(n => n.sectionName === sectionName);
      const sectionAiOutputs = aiOutputs.filter(o => o.sectionName === sectionName);
      
      return {
        sectionName,
        rawValue: section?.rawValue ?? null,
        currency: section?.currency ?? null,
        normalizedScore: norm?.normalizedScore ?? null,
        normalizationMethod: (norm?.normalizationMethod as any) || 'log',
        sourceCount: section?.sourceCount ?? 0,
        dataCompleteness: section?.dataCompleteness ?? 0,
        varianceAcrossSources: norm?.varianceAcrossSources ?? null,
        aiDisagreementScore: norm?.aiDisagreementScore ?? null,
        aiOutputs: sectionAiOutputs.map(o => ({
          modelId: o.modelId as any,
          extractedValue: o.extractedValue,
          confidence: o.confidence ?? 0,
          notAvailableFlag: o.notAvailableFlag ?? false,
          sourceCitations: Array.isArray(o.sourceCitations) ? o.sourceCitations as string[] : [],
        })),
      };
    });
    
    return {
      publisherId,
      publisherName: publisher.displayName,
      snapshotDate: latestSnapshot?.snapshotDate ?? new Date(),
      sections: sectionData,
      overallDataQuality: latestSnapshot?.overallDataQuality ?? 0,
      totalSectionsPresent: latestSnapshot?.totalSectionsPresent ?? 0,
      totalSectionsMissing: latestSnapshot?.totalSectionsMissing ?? VALUATION_SECTION_NAMES.length,
      notes: latestSnapshot?.notes ?? null,
    };
  }
}

export const snapshotBuilder = new SnapshotBuilder();
