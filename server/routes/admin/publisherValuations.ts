/**
 * PUBLISHER VALUATION EVIDENCE SYSTEM — Admin API Routes
 * 
 * READ-ONLY endpoints for viewing evidence artifacts.
 * Gated under INTELLIGENCE_BUREAU_ENABLED feature flag.
 * 
 * HARD CONSTRAINTS:
 * - Do NOT compute publisher tiers
 * - Do NOT apply multipliers or caps
 * - Do NOT cascade results into pricing
 * - All outputs are read-only evidence artifacts
 */

import { Router, Request, Response } from 'express';
import { db } from '../../services/publisherValuationEvidence/db';
import { 
  curatedPublishers,
  publisherValuationRuns,
  publisherValuationSections,
  publisherValuationNormalized,
  publisherValuationSnapshots,
  publisherValuationAiOutputs,
  publisherTierDecisions,
  publisherTierDecisionHistory,
} from '../../../shared/schema';
import { eq, desc, and, isNull } from 'drizzle-orm';
import { VALUATION_SECTION_NAMES } from '../../../shared/pricing/publisherValuation/types';
import { 
  extractionOrchestrator,
  evidenceAggregator,
  normalizationService,
  snapshotBuilder,
} from '../../services/publisherValuationEvidence';

const router = Router();

const checkFeatureFlag = (req: Request, res: Response, next: Function) => {
  const enabled = process.env.INTELLIGENCE_BUREAU_ENABLED === 'true';
  if (!enabled) {
    return res.status(403).json({ 
      error: 'Intelligence Bureau not enabled',
      message: 'This feature is currently disabled' 
    });
  }
  next();
};

router.get('/publishers', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const publishers = await db.query.curatedPublishers.findMany({
      orderBy: [desc(curatedPublishers.displayName)],
    });
    
    res.json({ 
      count: publishers.length,
      publishers 
    });
  } catch (error) {
    console.error('Error fetching publishers:', error);
    res.status(500).json({ error: 'Failed to fetch publishers' });
  }
});

router.get('/publishers/:publisherId', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const { publisherId } = req.params;
    
    const publisher = await db.query.curatedPublishers.findFirst({
      where: eq(curatedPublishers.id, publisherId),
    });
    
    if (!publisher) {
      return res.status(404).json({ error: 'Publisher not found' });
    }
    
    const artifact = await snapshotBuilder.buildEvidenceArtifact(publisherId);
    
    res.json({
      publisher,
      evidenceArtifact: artifact,
    });
  } catch (error) {
    console.error('Error fetching publisher evidence:', error);
    res.status(500).json({ error: 'Failed to fetch publisher evidence' });
  }
});

router.get('/publishers/:publisherId/runs', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const { publisherId } = req.params;
    
    const runs = await db.query.publisherValuationRuns.findMany({
      where: eq(publisherValuationRuns.publisherId, publisherId),
      orderBy: [desc(publisherValuationRuns.executedAt)],
    });
    
    res.json({ 
      count: runs.length,
      runs 
    });
  } catch (error) {
    console.error('Error fetching valuation runs:', error);
    res.status(500).json({ error: 'Failed to fetch valuation runs' });
  }
});

router.get('/runs/:runId/outputs', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const { runId } = req.params;
    
    const outputs = await db.query.publisherValuationAiOutputs.findMany({
      where: eq(publisherValuationAiOutputs.runId, runId),
    });
    
    res.json({
      count: outputs.length,
      outputs,
    });
  } catch (error) {
    console.error('Error fetching AI outputs:', error);
    res.status(500).json({ error: 'Failed to fetch AI outputs' });
  }
});

router.get('/publishers/:publisherId/sections', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const { publisherId } = req.params;
    
    const sections = await db.query.publisherValuationSections.findMany({
      where: eq(publisherValuationSections.publisherId, publisherId),
    });
    
    const normalized = await db.query.publisherValuationNormalized.findMany({
      where: eq(publisherValuationNormalized.publisherId, publisherId),
    });
    
    res.json({
      sections,
      normalized,
    });
  } catch (error) {
    console.error('Error fetching sections:', error);
    res.status(500).json({ error: 'Failed to fetch sections' });
  }
});

router.get('/publishers/:publisherId/snapshots', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const { publisherId } = req.params;
    
    const snapshots = await db.query.publisherValuationSnapshots.findMany({
      where: eq(publisherValuationSnapshots.publisherId, publisherId),
      orderBy: [desc(publisherValuationSnapshots.snapshotDate)],
    });
    
    res.json({
      count: snapshots.length,
      snapshots,
    });
  } catch (error) {
    console.error('Error fetching snapshots:', error);
    res.status(500).json({ error: 'Failed to fetch snapshots' });
  }
});

router.post('/publishers/:publisherId/extract', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const { publisherId } = req.params;
    const executedBy = (req as any).user?.username || 'admin';
    
    const result = await extractionOrchestrator.runExtractionForPublisher(publisherId, executedBy);
    
    await evidenceAggregator.aggregateRunOutputs(result.runId);
    await normalizationService.normalizeRunOutputs(result.runId);
    await snapshotBuilder.buildSnapshot(result.runId);
    
    res.json({
      success: true,
      runId: result.runId,
      totalOutputs: result.totalOutputs,
      successfulOutputs: result.successfulOutputs,
      failedOutputs: result.failedOutputs,
    });
  } catch (error) {
    console.error('Error running extraction:', error);
    res.status(500).json({ error: 'Failed to run extraction' });
  }
});

router.get('/summary', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const publishers = await db.query.curatedPublishers.findMany({
      where: eq(curatedPublishers.isActive, true),
    });
    
    const summaries = await Promise.all(
      publishers.map(async (publisher) => {
        const latestSnapshot = await db.query.publisherValuationSnapshots.findFirst({
          where: eq(publisherValuationSnapshots.publisherId, publisher.id),
          orderBy: [desc(publisherValuationSnapshots.snapshotDate)],
        });
        
        return {
          publisherId: publisher.id,
          publisherName: publisher.displayName,
          primaryRegion: publisher.primaryRegion,
          ownershipType: publisher.ownershipType,
          hasEvidence: !!latestSnapshot,
          overallDataQuality: latestSnapshot?.overallDataQuality ?? null,
          totalSectionsPresent: latestSnapshot?.totalSectionsPresent ?? 0,
          totalSectionsMissing: latestSnapshot?.totalSectionsMissing ?? 7,
          lastSnapshotDate: latestSnapshot?.snapshotDate ?? null,
        };
      })
    );
    
    res.json({
      count: summaries.length,
      summaries,
    });
  } catch (error) {
    console.error('Error fetching summary:', error);
    res.status(500).json({ error: 'Failed to fetch summary' });
  }
});

// ============================================================================
// PHASE 2: GOVERNANCE TOOLING — Human Decision Support
// NO auto-tiering, NO multiplier application, NO pricing propagation
// ============================================================================

const TIER_CAPS: Record<string, number> = {
  major: 10,
  upper_indie: 6,
  mid: 4,
  micro: 3,
};

router.get('/publishers/:publisherId/evidence', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const { publisherId } = req.params;
    
    const publisher = await db.query.curatedPublishers.findFirst({
      where: eq(curatedPublishers.id, publisherId),
    });
    
    if (!publisher) {
      return res.status(404).json({ error: 'Publisher not found' });
    }
    
    const sections = await db.query.publisherValuationSections.findMany({
      where: eq(publisherValuationSections.publisherId, publisherId),
    });
    
    const normalized = await db.query.publisherValuationNormalized.findMany({
      where: eq(publisherValuationNormalized.publisherId, publisherId),
    });
    
    const latestSnapshot = await db.query.publisherValuationSnapshots.findFirst({
      where: eq(publisherValuationSnapshots.publisherId, publisherId),
      orderBy: [desc(publisherValuationSnapshots.snapshotDate)],
    });
    
    const latestRun = await db.query.publisherValuationRuns.findFirst({
      where: and(
        eq(publisherValuationRuns.publisherId, publisherId),
        eq(publisherValuationRuns.status, 'completed'),
      ),
      orderBy: [desc(publisherValuationRuns.completedAt)],
    });
    
    let aiOutputs: any[] = [];
    if (latestRun) {
      aiOutputs = await db.query.publisherValuationAiOutputs.findMany({
        where: eq(publisherValuationAiOutputs.runId, latestRun.id),
      });
    }
    
    const sectionEvidence = VALUATION_SECTION_NAMES.map(sectionName => {
      const section = sections.find(s => s.sectionName === sectionName);
      const norm = normalized.find(n => n.sectionName === sectionName);
      const sectionOutputs = aiOutputs.filter(o => o.sectionName === sectionName);
      
      return {
        sectionName,
        rawValue: section?.rawValue ?? null,
        currency: section?.currency ?? null,
        normalizedScore: norm?.normalizedScore ?? null,
        normalizationMethod: norm?.normalizationMethod ?? null,
        sourceCount: section?.sourceCount ?? 0,
        dataCompleteness: section?.dataCompleteness ?? 0,
        varianceAcrossSources: norm?.varianceAcrossSources ?? null,
        aiDisagreementScore: norm?.aiDisagreementScore ?? null,
        dataMissing: section?.rawValue === null || section?.rawValue === undefined,
        aiOutputs: sectionOutputs.map(o => ({
          modelId: o.modelId,
          extractedValue: o.extractedValue,
          confidence: o.confidence,
          notAvailableFlag: o.notAvailableFlag,
          sourceCitations: o.sourceCitations || [],
        })),
      };
    });
    
    const currentDecision = await db.query.publisherTierDecisions.findFirst({
      where: and(
        eq(publisherTierDecisions.publisherId, publisherId),
        isNull(publisherTierDecisions.supersededAt),
      ),
      orderBy: [desc(publisherTierDecisions.decidedAt)],
    });
    
    res.json({
      publisher: {
        id: publisher.id,
        displayName: publisher.displayName,
        slug: publisher.slug,
        primaryRegion: publisher.primaryRegion,
        ownershipType: publisher.ownershipType,
      },
      snapshot: latestSnapshot ? {
        snapshotDate: latestSnapshot.snapshotDate,
        totalSectionsPresent: latestSnapshot.totalSectionsPresent,
        totalSectionsMissing: latestSnapshot.totalSectionsMissing,
        overallDataQuality: latestSnapshot.overallDataQuality,
        notes: latestSnapshot.notes,
      } : null,
      sections: sectionEvidence,
      currentDecision: currentDecision ? {
        id: currentDecision.id,
        tier: currentDecision.tier,
        capMultiplier: currentDecision.capMultiplier,
        rationale: currentDecision.rationale,
        decidedBy: currentDecision.decidedBy,
        decidedAt: currentDecision.decidedAt,
        status: currentDecision.status,
        lockedAt: currentDecision.lockedAt,
        lockedBy: currentDecision.lockedBy,
      } : null,
    });
  } catch (error) {
    console.error('Error fetching publisher evidence:', error);
    res.status(500).json({ error: 'Failed to fetch publisher evidence' });
  }
});

router.get('/compare', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const { a, b } = req.query;
    
    if (!a || !b) {
      return res.status(400).json({ error: 'Both publisher IDs (a and b) are required' });
    }
    
    const [publisherA, publisherB] = await Promise.all([
      db.query.curatedPublishers.findFirst({ where: eq(curatedPublishers.id, String(a)) }),
      db.query.curatedPublishers.findFirst({ where: eq(curatedPublishers.id, String(b)) }),
    ]);
    
    if (!publisherA || !publisherB) {
      return res.status(404).json({ error: 'One or both publishers not found' });
    }
    
    const [sectionsA, sectionsB, normalizedA, normalizedB, snapshotA, snapshotB] = await Promise.all([
      db.query.publisherValuationSections.findMany({ where: eq(publisherValuationSections.publisherId, String(a)) }),
      db.query.publisherValuationSections.findMany({ where: eq(publisherValuationSections.publisherId, String(b)) }),
      db.query.publisherValuationNormalized.findMany({ where: eq(publisherValuationNormalized.publisherId, String(a)) }),
      db.query.publisherValuationNormalized.findMany({ where: eq(publisherValuationNormalized.publisherId, String(b)) }),
      db.query.publisherValuationSnapshots.findFirst({ 
        where: eq(publisherValuationSnapshots.publisherId, String(a)),
        orderBy: [desc(publisherValuationSnapshots.snapshotDate)],
      }),
      db.query.publisherValuationSnapshots.findFirst({ 
        where: eq(publisherValuationSnapshots.publisherId, String(b)),
        orderBy: [desc(publisherValuationSnapshots.snapshotDate)],
      }),
    ]);
    
    const buildSectionComparison = (sections: any[], normalized: any[]) => {
      return VALUATION_SECTION_NAMES.map(sectionName => {
        const section = sections.find(s => s.sectionName === sectionName);
        const norm = normalized.find(n => n.sectionName === sectionName);
        return {
          sectionName,
          rawValue: section?.rawValue ?? null,
          normalizedScore: norm?.normalizedScore ?? null,
          aiDisagreementScore: norm?.aiDisagreementScore ?? null,
          dataMissing: section?.rawValue === null || section?.rawValue === undefined,
        };
      });
    };
    
    res.json({
      publisherA: {
        id: publisherA.id,
        displayName: publisherA.displayName,
        primaryRegion: publisherA.primaryRegion,
        ownershipType: publisherA.ownershipType,
        overallDataQuality: snapshotA?.overallDataQuality ?? null,
        sections: buildSectionComparison(sectionsA, normalizedA),
      },
      publisherB: {
        id: publisherB.id,
        displayName: publisherB.displayName,
        primaryRegion: publisherB.primaryRegion,
        ownershipType: publisherB.ownershipType,
        overallDataQuality: snapshotB?.overallDataQuality ?? null,
        sections: buildSectionComparison(sectionsB, normalizedB),
      },
    });
  } catch (error) {
    console.error('Error comparing publishers:', error);
    res.status(500).json({ error: 'Failed to compare publishers' });
  }
});

router.get('/publishers/:publisherId/simulate', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const { publisherId } = req.params;
    const { tier } = req.query;
    
    const validTiers = ['major', 'upper_indie', 'mid', 'micro'];
    if (!tier || !validTiers.includes(String(tier))) {
      return res.status(400).json({ 
        error: 'Valid tier required',
        validTiers,
      });
    }
    
    const publisher = await db.query.curatedPublishers.findFirst({
      where: eq(curatedPublishers.id, publisherId),
    });
    
    if (!publisher) {
      return res.status(404).json({ error: 'Publisher not found' });
    }
    
    const tierName = String(tier);
    const capMultiplier = TIER_CAPS[tierName];
    
    const currentDecision = await db.query.publisherTierDecisions.findFirst({
      where: and(
        eq(publisherTierDecisions.publisherId, publisherId),
        isNull(publisherTierDecisions.supersededAt),
      ),
      orderBy: [desc(publisherTierDecisions.decidedAt)],
    });
    
    res.json({
      simulation: {
        publisherId,
        publisherName: publisher.displayName,
        proposedTier: tierName,
        proposedCapMultiplier: capMultiplier,
        currentTier: currentDecision?.tier ?? null,
        currentCapMultiplier: currentDecision?.capMultiplier ?? null,
        wouldChange: currentDecision?.tier !== tierName,
      },
      tierOptions: Object.entries(TIER_CAPS).map(([t, cap]) => ({
        tier: t,
        capMultiplier: cap,
        isCurrent: currentDecision?.tier === t,
        isProposed: t === tierName,
      })),
      note: 'SIMULATION ONLY - No changes applied. This shows what would happen if this tier were assigned.',
    });
  } catch (error) {
    console.error('Error simulating tier:', error);
    res.status(500).json({ error: 'Failed to simulate tier' });
  }
});

router.get('/tier-decisions', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const { includeSuperseded } = req.query;
    
    let decisions;
    if (includeSuperseded === 'true') {
      decisions = await db.query.publisherTierDecisions.findMany({
        orderBy: [desc(publisherTierDecisions.decidedAt)],
      });
    } else {
      decisions = await db.query.publisherTierDecisions.findMany({
        where: isNull(publisherTierDecisions.supersededAt),
        orderBy: [desc(publisherTierDecisions.decidedAt)],
      });
    }
    
    const enriched = await Promise.all(
      decisions.map(async (decision) => {
        const publisher = await db.query.curatedPublishers.findFirst({
          where: eq(curatedPublishers.id, decision.publisherId),
        });
        return {
          ...decision,
          publisherName: publisher?.displayName ?? 'Unknown',
        };
      })
    );
    
    res.json({
      count: enriched.length,
      decisions: enriched,
    });
  } catch (error) {
    console.error('Error fetching tier decisions:', error);
    res.status(500).json({ error: 'Failed to fetch tier decisions' });
  }
});

router.post('/tier-decisions', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const { publisherId, tier, capMultiplier, rationale, evidenceSnapshotId } = req.body;
    const decidedBy = (req as any).user?.username || req.body.decidedBy || 'admin';
    
    if (!publisherId || !tier || capMultiplier === undefined || !rationale) {
      return res.status(400).json({ 
        error: 'Required fields: publisherId, tier, capMultiplier, rationale',
      });
    }
    
    const validTiers = ['major', 'upper_indie', 'mid', 'micro'];
    if (!validTiers.includes(tier)) {
      return res.status(400).json({ 
        error: 'Invalid tier',
        validTiers,
      });
    }
    
    const publisher = await db.query.curatedPublishers.findFirst({
      where: eq(curatedPublishers.id, publisherId),
    });
    
    if (!publisher) {
      return res.status(404).json({ error: 'Publisher not found' });
    }
    
    const existingDecision = await db.query.publisherTierDecisions.findFirst({
      where: and(
        eq(publisherTierDecisions.publisherId, publisherId),
        isNull(publisherTierDecisions.supersededAt),
      ),
      orderBy: [desc(publisherTierDecisions.decidedAt)],
    });
    
    const [newDecision] = await db.insert(publisherTierDecisions).values({
      publisherId,
      tier,
      capMultiplier: Number(capMultiplier),
      rationale,
      evidenceSnapshotId: evidenceSnapshotId || null,
      decidedBy,
      decidedAt: new Date(),
    }).returning();
    
    if (existingDecision) {
      await db.update(publisherTierDecisions)
        .set({
          supersededAt: new Date(),
          supersededBy: newDecision.id,
        })
        .where(eq(publisherTierDecisions.id, existingDecision.id));
    }
    
    res.json({
      success: true,
      decision: {
        id: newDecision.id,
        publisherId: newDecision.publisherId,
        publisherName: publisher.displayName,
        tier: newDecision.tier,
        capMultiplier: newDecision.capMultiplier,
        rationale: newDecision.rationale,
        decidedBy: newDecision.decidedBy,
        decidedAt: newDecision.decidedAt,
        status: 'draft',
        supersededPreviousDecision: !!existingDecision,
      },
      note: 'Decision recorded as DRAFT. NO pricing propagation has occurred. This is governance only.',
    });
  } catch (error) {
    console.error('Error recording tier decision:', error);
    res.status(500).json({ error: 'Failed to record tier decision' });
  }
});

router.put('/tier-decisions/:decisionId', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const { decisionId } = req.params;
    const { tier, capMultiplier, rationale, changeRationale } = req.body;
    const changedBy = (req as any).user?.username || req.body.changedBy || 'admin';
    
    const decision = await db.query.publisherTierDecisions.findFirst({
      where: eq(publisherTierDecisions.id, decisionId),
    });
    
    if (!decision) {
      return res.status(404).json({ error: 'Decision not found' });
    }
    
    if (decision.status === 'locked') {
      return res.status(403).json({ 
        error: 'IMMUTABLE: Locked decisions cannot be modified',
        lockedAt: decision.lockedAt,
        lockedBy: decision.lockedBy,
      });
    }
    
    if (!changeRationale) {
      return res.status(400).json({ 
        error: 'changeRationale is required when modifying a decision',
      });
    }
    
    const validTiers = ['major', 'upper_indie', 'mid', 'micro'];
    if (tier && !validTiers.includes(tier)) {
      return res.status(400).json({ error: 'Invalid tier', validTiers });
    }
    
    const previousValues = {
      tier: decision.tier,
      capMultiplier: decision.capMultiplier,
      rationale: decision.rationale,
    };
    
    const newValues = {
      tier: tier || decision.tier,
      capMultiplier: capMultiplier !== undefined ? Number(capMultiplier) : decision.capMultiplier,
      rationale: rationale || decision.rationale,
    };
    
    await db.insert(publisherTierDecisionHistory).values({
      decisionId,
      previousValues,
      newValues,
      changeRationale,
      changedBy,
    });
    
    const [updated] = await db.update(publisherTierDecisions)
      .set({
        tier: newValues.tier,
        capMultiplier: newValues.capMultiplier,
        rationale: newValues.rationale,
      })
      .where(eq(publisherTierDecisions.id, decisionId))
      .returning();
    
    res.json({
      success: true,
      decision: updated,
      historyRecorded: true,
      note: 'Draft decision updated. Change history recorded. NO pricing propagation.',
    });
  } catch (error) {
    console.error('Error updating tier decision:', error);
    res.status(500).json({ error: 'Failed to update tier decision' });
  }
});

router.post('/tier-decisions/:decisionId/lock', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const { decisionId } = req.params;
    const { confirmLock } = req.body;
    const lockedBy = (req as any).user?.username || req.body.lockedBy || 'admin';
    
    if (confirmLock !== true) {
      return res.status(400).json({ 
        error: 'Locking is irreversible. Set confirmLock: true to proceed.',
        warning: 'Once locked, this decision cannot be edited or deleted.',
      });
    }
    
    const decision = await db.query.publisherTierDecisions.findFirst({
      where: eq(publisherTierDecisions.id, decisionId),
    });
    
    if (!decision) {
      return res.status(404).json({ error: 'Decision not found' });
    }
    
    if (decision.status === 'locked') {
      return res.status(400).json({ 
        error: 'Decision is already locked',
        lockedAt: decision.lockedAt,
        lockedBy: decision.lockedBy,
      });
    }
    
    if (!decision.evidenceSnapshotId) {
      const latestSnapshot = await db.query.publisherValuationSnapshots.findFirst({
        where: eq(publisherValuationSnapshots.publisherId, decision.publisherId),
        orderBy: [desc(publisherValuationSnapshots.snapshotDate)],
      });
      
      if (latestSnapshot) {
        await db.update(publisherTierDecisions)
          .set({ evidenceSnapshotId: latestSnapshot.id })
          .where(eq(publisherTierDecisions.id, decisionId));
      }
    }
    
    const [locked] = await db.update(publisherTierDecisions)
      .set({
        status: 'locked',
        lockedAt: new Date(),
        lockedBy,
      })
      .where(eq(publisherTierDecisions.id, decisionId))
      .returning();
    
    await db.insert(publisherTierDecisionHistory).values({
      decisionId,
      previousValues: { status: 'draft' },
      newValues: { status: 'locked', lockedAt: locked.lockedAt, lockedBy },
      changeRationale: 'Decision locked - now immutable',
      changedBy: lockedBy,
    });
    
    res.json({
      success: true,
      decision: locked,
      warning: 'This decision is now LOCKED and IMMUTABLE. It cannot be modified.',
      evidenceSnapshotPinned: !!locked.evidenceSnapshotId,
    });
  } catch (error) {
    console.error('Error locking tier decision:', error);
    res.status(500).json({ error: 'Failed to lock tier decision' });
  }
});

router.get('/tier-decisions/:decisionId/history', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const { decisionId } = req.params;
    
    const decision = await db.query.publisherTierDecisions.findFirst({
      where: eq(publisherTierDecisions.id, decisionId),
    });
    
    if (!decision) {
      return res.status(404).json({ error: 'Decision not found' });
    }
    
    const history = await db.query.publisherTierDecisionHistory.findMany({
      where: eq(publisherTierDecisionHistory.decisionId, decisionId),
      orderBy: [desc(publisherTierDecisionHistory.changedAt)],
    });
    
    res.json({
      decision: {
        id: decision.id,
        publisherId: decision.publisherId,
        tier: decision.tier,
        capMultiplier: decision.capMultiplier,
        status: decision.status,
        lockedAt: decision.lockedAt,
        lockedBy: decision.lockedBy,
      },
      historyCount: history.length,
      history,
    });
  } catch (error) {
    console.error('Error fetching decision history:', error);
    res.status(500).json({ error: 'Failed to fetch decision history' });
  }
});

router.delete('/tier-decisions/:decisionId', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const { decisionId } = req.params;
    
    const decision = await db.query.publisherTierDecisions.findFirst({
      where: eq(publisherTierDecisions.id, decisionId),
    });
    
    if (!decision) {
      return res.status(404).json({ error: 'Decision not found' });
    }
    
    if (decision.status === 'locked') {
      return res.status(403).json({ 
        error: 'IMMUTABLE: Locked decisions cannot be deleted',
        lockedAt: decision.lockedAt,
        lockedBy: decision.lockedBy,
      });
    }
    
    return res.status(403).json({ 
      error: 'Deletion is not permitted. Use supersession to replace decisions.',
      hint: 'Create a new decision for this publisher to supersede the current one.',
    });
  } catch (error) {
    console.error('Error in delete tier decision:', error);
    res.status(500).json({ error: 'Failed to process request' });
  }
});

export default router;
