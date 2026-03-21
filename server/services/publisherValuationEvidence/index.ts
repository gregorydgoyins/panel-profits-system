/**
 * PUBLISHER VALUATION EVIDENCE SYSTEM — Main Export
 * 
 * Evidence Collection ONLY - No tiers, no multipliers, no pricing propagation.
 * All outputs are READ-ONLY evidence artifacts.
 */

export { db } from './db';
export { extractionOrchestrator, ExtractionOrchestrator } from './orchestrator';
export { evidenceAggregator, EvidenceAggregator } from './aggregator';
export { normalizationService, NormalizationService } from './normalization';
export { snapshotBuilder, SnapshotBuilder } from './snapshotBuilder';
export { createOpenRouterAdapters } from './aiAdapters/openrouter';

export type { ExtractionJobResult } from './orchestrator';
export type { AggregatedSection } from './aggregator';
export type { NormalizedResult } from './normalization';
export type { SnapshotResult } from './snapshotBuilder';
