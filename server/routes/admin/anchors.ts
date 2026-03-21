/**
 * ANCHOR VALUATION ENGINE (AVE) — Admin API Routes
 * 
 * Evidence-based relative strength of IP anchors (characters, franchises, etc)
 * This system DOES NOT price assets, assign tiers, or automate decisions
 * It produces forensic evidence artifacts for human comparison ONLY
 * 
 * HARD CONSTRAINTS:
 * - Do NOT price assets
 * - Do NOT assign tiers
 * - Do NOT automate decisions
 * - Do NOT expose publicly
 * - All outputs are read-only evidence artifacts
 */

import { Router, Request, Response } from 'express';
import { db } from '../../services/publisherValuationEvidence/db';
import { 
  anchorEntities,
  anchorValuationRuns,
  anchorValuationSections,
  anchorValuationNormalized,
  anchorSnapshots,
  anchorValuationAiOutputs,
  ANCHOR_COMPONENT_DEFINITIONS,
} from '../../../shared/schema';
import { eq, desc, and, sql } from 'drizzle-orm';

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

const ANCHOR_TYPES = ['character', 'franchise', 'object', 'location', 'team', 'series', 'artifact'] as const;
const COMPONENT_KEYS = [
  'publishing_power', 'media_power', 'licensing_power', 'gaming_power',
  'international_power', 'longevity', 'rights_clarity', 'scarcity_uniqueness'
] as const;

router.get('/', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const { type } = req.query;
    
    let whereClause = undefined;
    if (type && ANCHOR_TYPES.includes(type as typeof ANCHOR_TYPES[number])) {
      whereClause = eq(anchorEntities.anchorType, type as typeof ANCHOR_TYPES[number]);
    }
    
    const anchors = await db.query.anchorEntities.findMany({
      where: whereClause,
      orderBy: [desc(anchorEntities.createdAt)],
    });
    
    res.json({ 
      count: anchors.length,
      anchors,
      note: 'EVIDENCE ONLY - No pricing, no tiers, no automation',
    });
  } catch (error) {
    console.error('Error fetching anchors:', error);
    res.status(500).json({ error: 'Failed to fetch anchors' });
  }
});

router.get('/types', checkFeatureFlag, async (req: Request, res: Response) => {
  res.json({
    anchorTypes: ANCHOR_TYPES,
    componentKeys: COMPONENT_KEYS,
    componentDefinitions: ANCHOR_COMPONENT_DEFINITIONS,
    note: 'Canonical types and components - no expansion allowed',
  });
});

router.post('/', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const { anchorName, anchorType, primaryPublisherId, aliases, description } = req.body;
    
    if (!anchorName || !anchorType) {
      return res.status(400).json({ error: 'anchorName and anchorType are required' });
    }
    
    if (!ANCHOR_TYPES.includes(anchorType)) {
      return res.status(400).json({ 
        error: `Invalid anchorType. Must be one of: ${ANCHOR_TYPES.join(', ')}` 
      });
    }
    
    const [anchor] = await db.insert(anchorEntities).values({
      anchorName,
      anchorType,
      primaryPublisherId: primaryPublisherId || null,
      aliases: aliases || null,
      description: description || null,
    }).returning();
    
    res.status(201).json({
      success: true,
      anchor,
      note: 'Anchor registered - no valuation assigned yet',
    });
  } catch (error) {
    console.error('Error creating anchor:', error);
    res.status(500).json({ error: 'Failed to create anchor' });
  }
});

router.get('/:anchorId', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const { anchorId } = req.params;
    
    const anchor = await db.query.anchorEntities.findFirst({
      where: eq(anchorEntities.id, anchorId),
    });
    
    if (!anchor) {
      return res.status(404).json({ error: 'Anchor not found' });
    }
    
    res.json({
      anchor,
      note: 'EVIDENCE ONLY - No pricing, no tiers',
    });
  } catch (error) {
    console.error('Error fetching anchor:', error);
    res.status(500).json({ error: 'Failed to fetch anchor' });
  }
});

router.get('/:anchorId/evidence', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const { anchorId } = req.params;
    
    const anchor = await db.query.anchorEntities.findFirst({
      where: eq(anchorEntities.id, anchorId),
    });
    
    if (!anchor) {
      return res.status(404).json({ error: 'Anchor not found' });
    }
    
    const sections = await db.query.anchorValuationSections.findMany({
      where: eq(anchorValuationSections.anchorId, anchorId),
      orderBy: [desc(anchorValuationSections.updatedAt)],
    });
    
    const normalized = await db.query.anchorValuationNormalized.findMany({
      where: eq(anchorValuationNormalized.anchorId, anchorId),
    });
    
    const snapshots = await db.query.anchorSnapshots.findMany({
      where: eq(anchorSnapshots.anchorId, anchorId),
      orderBy: [desc(anchorSnapshots.createdAt)],
      limit: 5,
    });
    
    const sectionMap: Record<string, any> = {};
    for (const section of sections) {
      sectionMap[section.componentKey] = {
        aggregatedValue: section.aggregatedValue,
        meanConfidence: section.meanConfidence,
        aiDisagreementScore: section.aiDisagreementScore,
        completeness: section.completeness,
        sourceCount: section.sourceCount,
        updatedAt: section.updatedAt,
      };
    }
    
    const normalizedMap: Record<string, any> = {};
    for (const norm of normalized) {
      normalizedMap[norm.componentKey] = {
        normalizedScore: norm.normalizedScore,
        normalizationMethod: norm.normalizationMethod,
        rawValueUsed: norm.rawValueUsed,
      };
    }
    
    const overallCompleteness = Object.keys(sectionMap).length / COMPONENT_KEYS.length;
    const avgDisagreement = sections.length > 0
      ? sections.reduce((sum, s) => sum + (s.aiDisagreementScore || 0), 0) / sections.length
      : null;
    
    res.json({
      anchor,
      evidence: {
        sections: sectionMap,
        normalized: normalizedMap,
        componentDefinitions: ANCHOR_COMPONENT_DEFINITIONS,
        overallCompleteness,
        avgAiDisagreement: avgDisagreement,
        recentSnapshots: snapshots,
      },
      note: 'EVIDENCE ONLY - For human comparison. No pricing derivation allowed.',
    });
  } catch (error) {
    console.error('Error fetching anchor evidence:', error);
    res.status(500).json({ error: 'Failed to fetch anchor evidence' });
  }
});

router.get('/compare', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const { a, b } = req.query;
    
    if (!a || !b) {
      return res.status(400).json({ 
        error: 'Both anchor IDs required',
        usage: '/api/admin/anchors/compare?a=<anchorId>&b=<anchorId>' 
      });
    }
    
    const [anchorA, anchorB] = await Promise.all([
      db.query.anchorEntities.findFirst({ where: eq(anchorEntities.id, a as string) }),
      db.query.anchorEntities.findFirst({ where: eq(anchorEntities.id, b as string) }),
    ]);
    
    if (!anchorA || !anchorB) {
      return res.status(404).json({ 
        error: 'One or both anchors not found',
        anchorAFound: !!anchorA,
        anchorBFound: !!anchorB,
      });
    }
    
    const [sectionsA, sectionsB, normalizedA, normalizedB] = await Promise.all([
      db.query.anchorValuationSections.findMany({ where: eq(anchorValuationSections.anchorId, a as string) }),
      db.query.anchorValuationSections.findMany({ where: eq(anchorValuationSections.anchorId, b as string) }),
      db.query.anchorValuationNormalized.findMany({ where: eq(anchorValuationNormalized.anchorId, a as string) }),
      db.query.anchorValuationNormalized.findMany({ where: eq(anchorValuationNormalized.anchorId, b as string) }),
    ]);
    
    const toMap = (arr: any[], keyField: string) => {
      const map: Record<string, any> = {};
      for (const item of arr) {
        map[item[keyField]] = item;
      }
      return map;
    };
    
    const sectionsMapA = toMap(sectionsA, 'componentKey');
    const sectionsMapB = toMap(sectionsB, 'componentKey');
    const normalizedMapA = toMap(normalizedA, 'componentKey');
    const normalizedMapB = toMap(normalizedB, 'componentKey');
    
    const comparison: Record<string, any> = {};
    for (const key of COMPONENT_KEYS) {
      const sA = sectionsMapA[key];
      const sB = sectionsMapB[key];
      const nA = normalizedMapA[key];
      const nB = normalizedMapB[key];
      
      comparison[key] = {
        definition: ANCHOR_COMPONENT_DEFINITIONS[key],
        anchorA: {
          aggregatedValue: sA?.aggregatedValue ?? null,
          normalizedScore: nA?.normalizedScore ?? null,
          completeness: sA?.completeness ?? null,
          aiDisagreement: sA?.aiDisagreementScore ?? null,
        },
        anchorB: {
          aggregatedValue: sB?.aggregatedValue ?? null,
          normalizedScore: nB?.normalizedScore ?? null,
          completeness: sB?.completeness ?? null,
          aiDisagreement: sB?.aiDisagreementScore ?? null,
        },
        delta: (nA?.normalizedScore != null && nB?.normalizedScore != null)
          ? nA.normalizedScore - nB.normalizedScore
          : null,
      };
    }
    
    const completenessA = Object.keys(sectionsMapA).length / COMPONENT_KEYS.length;
    const completenessB = Object.keys(sectionsMapB).length / COMPONENT_KEYS.length;
    
    res.json({
      anchorA: { id: anchorA.id, name: anchorA.anchorName, type: anchorA.anchorType },
      anchorB: { id: anchorB.id, name: anchorB.anchorName, type: anchorB.anchorType },
      comparison,
      summary: {
        completenessA,
        completenessB,
        componentsWithData: Object.keys(sectionsMapA).filter(k => sectionsMapB[k]).length,
      },
      note: 'COMPARISON ONLY - Human interpretation required. No automated conclusions.',
    });
  } catch (error) {
    console.error('Error comparing anchors:', error);
    res.status(500).json({ error: 'Failed to compare anchors' });
  }
});

router.delete('/:anchorId', checkFeatureFlag, async (req: Request, res: Response) => {
  try {
    const { anchorId } = req.params;
    
    const anchor = await db.query.anchorEntities.findFirst({
      where: eq(anchorEntities.id, anchorId),
    });
    
    if (!anchor) {
      return res.status(404).json({ error: 'Anchor not found' });
    }
    
    await db.delete(anchorEntities).where(eq(anchorEntities.id, anchorId));
    
    res.json({
      success: true,
      message: `Anchor "${anchor.anchorName}" deleted`,
    });
  } catch (error) {
    console.error('Error deleting anchor:', error);
    res.status(500).json({ error: 'Failed to delete anchor' });
  }
});

export default router;
