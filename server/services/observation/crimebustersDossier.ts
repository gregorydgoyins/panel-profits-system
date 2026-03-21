/**
 * PANEL PROFITS — CRIMEBUSTERS DOSSIER
 * Module: observation/dossier
 * 
 * Canonical investigation interface for ETFs and indexes.
 * Primary surface for reading the system.
 * 
 * REQUIRED SECTIONS (FIXED):
 * 1. Subject Profile — Identity, mandate, allocation structure
 * 2. Known Associates — Index holdings / constituents
 * 3. Movement History — Rebalances, drift corrections
 * 4. Risk Assessment — Stress test summaries (pass/fail, drawdown only)
 * 5. Surveillance Notes — Stenographer excerpts, journal links
 * 
 * RULES:
 * - Every number must trace back to a logged event
 * - No charts without provenance
 * - No summaries that imply judgment or performance ranking
 */

import * as Stenographer from './stenographer';
import { calculateClockState, type ClockFace } from './bloodstainClock';
import {
  ETF_CATALOG,
  type ETFDefinition,
  EXPENSE_RATIOS,
  DRIFT_THRESHOLDS,
  TRACKING_ERROR_LIMITS,
  REBALANCE_CADENCE,
} from '../etfService';
import {
  type ABI100Index,
  type WeightedConstituent,
  type IndexStatistics,
  getIndexStatistics,
} from '../bondIndexService';

export interface SubjectProfile {
  id: string;
  name: string;
  type: string;
  mandate: string;
  allocationStructure: {
    bondIndex: number;
    equityIndex: number;
  };
  expenseRatio: number;
  driftThreshold: number;
  trackingErrorLimit: number;
  rebalanceCadence: string;
  inceptionDate?: Date;
  readonly: true;
}

export interface KnownAssociate {
  id: string;
  name: string;
  weight: number;
  type: 'index' | 'constituent';
  era?: string;
  provenanceGrade?: string;
  readonly: true;
}

export interface MovementRecord {
  timestamp: Date;
  event: string;
  details: string;
  stenographerRef: string;
  readonly: true;
}

export interface RiskAssessment {
  stressTestsPassed: number;
  stressTestsFailed: number;
  lastStressTest: Date | null;
  scenarios: Array<{
    name: string;
    passed: boolean;
    drawdown?: number;
  }>;
  maxDrawdownObserved: number;
  readonly: true;
}

export interface SurveillanceNotes {
  recentEntries: Stenographer.StenographerEntry[];
  clockState: ClockFace;
  daysSinceLastActivity: number;
  systemShrugs: number;
  readonly: true;
}

export interface CrimebustersDossier {
  dossierType: 'ETF' | 'INDEX';
  subjectId: string;
  generatedAt: Date;
  classification: 'OPEN_FILE' | 'UNDER_OBSERVATION' | 'ROUTINE';
  subjectProfile: SubjectProfile;
  knownAssociates: KnownAssociate[];
  movementHistory: MovementRecord[];
  riskAssessment: RiskAssessment;
  surveillanceNotes: SurveillanceNotes;
  readonly: true;
}

function buildSubjectProfileETF(etfId: string): SubjectProfile | null {
  const etf = ETF_CATALOG[etfId];
  if (!etf) return null;
  
  return {
    id: etf.id,
    name: etf.name,
    type: etf.type,
    mandate: etf.description,
    allocationStructure: { ...etf.allocations },
    expenseRatio: etf.expenseRatio,
    driftThreshold: DRIFT_THRESHOLDS[etf.type] * 100,
    trackingErrorLimit: (TRACKING_ERROR_LIMITS[etf.type] ?? 0.01) * 100,
    rebalanceCadence: REBALANCE_CADENCE[etf.type],
    readonly: true,
  };
}

function buildSubjectProfileIndex(index: ABI100Index): SubjectProfile {
  return {
    id: index.indexId,
    name: index.name,
    type: 'BOND_INDEX',
    mandate: 'Anchor Bond Index tracking yield-generating comic book bonds',
    allocationStructure: { bondIndex: 1.0, equityIndex: 0.0 },
    expenseRatio: 0, // Indexes have no expense ratio
    driftThreshold: 0, // Indexes don't drift
    trackingErrorLimit: 0, // Indexes are the benchmark
    rebalanceCadence: 'quarterly',
    inceptionDate: index.generatedAt,
    readonly: true,
  };
}

function buildKnownAssociatesETF(etfId: string): KnownAssociate[] {
  const etf = ETF_CATALOG[etfId];
  if (!etf) return [];
  
  const associates: KnownAssociate[] = [];
  
  if (etf.allocations.bondIndex > 0) {
    associates.push({
      id: 'ABI-100',
      name: 'Anchor Bond Index 100',
      weight: etf.allocations.bondIndex,
      type: 'index',
      readonly: true,
    });
  }
  
  if (etf.allocations.equityIndex > 0) {
    const indexName = etf.indexType === 'independent' 
      ? 'Independent Equity Index'
      : 'Mainstream Equity Index';
    
    associates.push({
      id: etf.indexType === 'independent' ? 'IND-EQ' : 'MAIN-EQ',
      name: indexName,
      weight: etf.allocations.equityIndex,
      type: 'index',
      readonly: true,
    });
  }
  
  return associates;
}

function buildKnownAssociatesIndex(index: ABI100Index): KnownAssociate[] {
  return index.constituents.slice(0, 20).map(c => ({
    id: c.bondId,
    name: `Bond ${c.bondId}`,
    weight: c.normalizedWeight,
    type: 'constituent' as const,
    era: c.era,
    provenanceGrade: c.provenanceGrade,
    readonly: true,
  }));
}

function buildMovementHistory(
  system: Stenographer.SystemSource,
  limit: number = 50
): MovementRecord[] {
  const entries = Stenographer.getEntriesForSystem(system, limit);
  
  const movementEvents = [
    'REBALANCE_EXECUTED',
    'REBALANCE_SKIPPED',
    'RECONSTITUTION_COMPLETE',
    'WEIGHT_CAP_ENFORCED',
    'DRIFT_THRESHOLD_EXCEEDED',
    'CONSTITUENT_ADDED',
    'CONSTITUENT_REMOVED',
  ];
  
  return entries
    .filter(e => movementEvents.includes(e.event))
    .map(e => ({
      timestamp: e.timestamp,
      event: e.event,
      details: e.details,
      stenographerRef: e.id,
      readonly: true,
    }));
}

function buildRiskAssessment(system: Stenographer.SystemSource): RiskAssessment {
  const entries = Stenographer.getEntriesForSystem(system, 1000);
  
  const stressTestEntries = entries.filter(e => 
    e.event === 'STRESS_TEST_PASSED' || e.event === 'STRESS_TEST_FAILED'
  );
  
  const passed = stressTestEntries.filter(e => e.event === 'STRESS_TEST_PASSED').length;
  const failed = stressTestEntries.filter(e => e.event === 'STRESS_TEST_FAILED').length;
  
  const lastStressTest = stressTestEntries.length > 0 
    ? stressTestEntries[stressTestEntries.length - 1].timestamp 
    : null;
  
  const scenarios = stressTestEntries.slice(-10).map(e => {
    const scenarioMatch = e.details.match(/Scenario ([^.]+)/);
    const drawdownMatch = e.details.match(/Drawdown ([\d.]+)%/);
    
    return {
      name: scenarioMatch ? scenarioMatch[1] : 'Unknown',
      passed: e.event === 'STRESS_TEST_PASSED',
      drawdown: drawdownMatch ? parseFloat(drawdownMatch[1]) / 100 : undefined,
    };
  });
  
  const maxDrawdown = scenarios
    .filter(s => s.drawdown !== undefined)
    .reduce((max, s) => Math.max(max, s.drawdown!), 0);
  
  return {
    stressTestsPassed: passed,
    stressTestsFailed: failed,
    lastStressTest,
    scenarios,
    maxDrawdownObserved: maxDrawdown,
    readonly: true,
  };
}

function buildSurveillanceNotes(
  system: Stenographer.SystemSource,
  driftPercent: number,
  lastRebalance: Date
): SurveillanceNotes {
  const recentEntries = Stenographer.getEntriesForSystem(system, 10);
  const clockState = calculateClockState(system, driftPercent, lastRebalance);
  
  const lastActivity = recentEntries.length > 0 
    ? recentEntries[recentEntries.length - 1].timestamp 
    : lastRebalance;
  
  const daysSinceLastActivity = Math.floor(
    (Date.now() - lastActivity.getTime()) / (1000 * 60 * 60 * 24)
  );
  
  const shrugEntries = Stenographer.getEntriesForSystem(system, 1000)
    .filter(e => e.event === 'SYSTEM_SHRUG');
  
  return {
    recentEntries,
    clockState,
    daysSinceLastActivity,
    systemShrugs: shrugEntries.length,
    readonly: true,
  };
}

function getClassification(
  driftRatio: number,
  daysSinceActivity: number
): CrimebustersDossier['classification'] {
  if (driftRatio > 0.7 || daysSinceActivity > 14) {
    return 'UNDER_OBSERVATION';
  }
  if (driftRatio > 0.4 || daysSinceActivity > 7) {
    return 'OPEN_FILE';
  }
  return 'ROUTINE';
}

export function generateETFDossier(
  etfId: string,
  driftPercent: number,
  lastRebalance: Date
): CrimebustersDossier | null {
  const subjectProfile = buildSubjectProfileETF(etfId);
  if (!subjectProfile) return null;
  
  const system = etfId as Stenographer.SystemSource;
  
  const knownAssociates = buildKnownAssociatesETF(etfId);
  const movementHistory = buildMovementHistory(system);
  const riskAssessment = buildRiskAssessment(system);
  const surveillanceNotes = buildSurveillanceNotes(system, driftPercent, lastRebalance);
  
  return {
    dossierType: 'ETF',
    subjectId: etfId,
    generatedAt: new Date(),
    classification: getClassification(
      surveillanceNotes.clockState.driftRatio,
      surveillanceNotes.daysSinceLastActivity
    ),
    subjectProfile,
    knownAssociates,
    movementHistory,
    riskAssessment,
    surveillanceNotes,
    readonly: true,
  };
}

export function generateIndexDossier(
  index: ABI100Index,
  lastReconstitution: Date
): CrimebustersDossier {
  const system = 'ABI-100' as Stenographer.SystemSource;
  
  const subjectProfile = buildSubjectProfileIndex(index);
  const knownAssociates = buildKnownAssociatesIndex(index);
  const movementHistory = buildMovementHistory(system);
  const riskAssessment = buildRiskAssessment(system);
  const surveillanceNotes = buildSurveillanceNotes(system, 0, lastReconstitution);
  
  return {
    dossierType: 'INDEX',
    subjectId: index.indexId,
    generatedAt: new Date(),
    classification: getClassification(
      0, // Indexes don't drift
      surveillanceNotes.daysSinceLastActivity
    ),
    subjectProfile,
    knownAssociates,
    movementHistory,
    riskAssessment,
    surveillanceNotes,
    readonly: true,
  };
}

export function formatDossierHeader(dossier: CrimebustersDossier): string[] {
  return [
    `═══════════════════════════════════════════════════════`,
    `CRIMEBUSTERS DOSSIER — ${dossier.subjectId}`,
    `Classification: ${dossier.classification}`,
    `Generated: ${dossier.generatedAt.toISOString()}`,
    `═══════════════════════════════════════════════════════`,
  ];
}

export function formatSubjectProfile(profile: SubjectProfile): string[] {
  return [
    `SUBJECT PROFILE`,
    `───────────────────────────────────────────────────────`,
    `ID: ${profile.id}`,
    `Name: ${profile.name}`,
    `Type: ${profile.type}`,
    `Mandate: ${profile.mandate}`,
    `Bond Allocation: ${(profile.allocationStructure.bondIndex * 100).toFixed(0)}%`,
    `Equity Allocation: ${(profile.allocationStructure.equityIndex * 100).toFixed(0)}%`,
    `Expense Ratio: ${(profile.expenseRatio * 100).toFixed(2)}%`,
    `Drift Threshold: ${profile.driftThreshold.toFixed(1)}%`,
    `Rebalance Cadence: ${profile.rebalanceCadence}`,
  ];
}

export function formatKnownAssociates(associates: KnownAssociate[]): string[] {
  const lines = [
    `KNOWN ASSOCIATES`,
    `───────────────────────────────────────────────────────`,
  ];
  
  for (const a of associates) {
    const weightStr = (a.weight * 100).toFixed(2);
    const eraStr = a.era ? ` | Era: ${a.era}` : '';
    lines.push(`${a.id}: ${a.name} (${weightStr}%)${eraStr}`);
  }
  
  return lines;
}

export function formatMovementHistory(movements: MovementRecord[]): string[] {
  const lines = [
    `MOVEMENT HISTORY`,
    `───────────────────────────────────────────────────────`,
  ];
  
  if (movements.length === 0) {
    lines.push(`No significant movements recorded.`);
    return lines;
  }
  
  for (const m of movements.slice(-10)) {
    const dateStr = m.timestamp.toISOString().split('T')[0];
    lines.push(`${dateStr} — ${m.event} — ${m.details}`);
  }
  
  return lines;
}

export function formatRiskAssessment(risk: RiskAssessment): string[] {
  const lines = [
    `RISK ASSESSMENT`,
    `───────────────────────────────────────────────────────`,
    `Stress Tests Passed: ${risk.stressTestsPassed}`,
    `Stress Tests Failed: ${risk.stressTestsFailed}`,
    `Max Drawdown Observed: ${(risk.maxDrawdownObserved * 100).toFixed(1)}%`,
  ];
  
  if (risk.lastStressTest) {
    lines.push(`Last Stress Test: ${risk.lastStressTest.toISOString()}`);
  }
  
  return lines;
}

export function formatSurveillanceNotes(notes: SurveillanceNotes): string[] {
  const lines = [
    `SURVEILLANCE NOTES`,
    `───────────────────────────────────────────────────────`,
    `Clock Phase: ${notes.clockState.phase}`,
    `Drift Ratio: ${(notes.clockState.driftRatio * 100).toFixed(1)}%`,
    `Days Since Activity: ${notes.daysSinceLastActivity}`,
    `System Shrugs: ${notes.systemShrugs}`,
    ``,
    `RECENT STENOGRAPHER ENTRIES:`,
  ];
  
  for (const e of notes.recentEntries.slice(-5)) {
    lines.push(Stenographer.formatEntry(e));
  }
  
  return lines;
}

export function formatFullDossier(dossier: CrimebustersDossier): string {
  const sections = [
    ...formatDossierHeader(dossier),
    '',
    ...formatSubjectProfile(dossier.subjectProfile),
    '',
    ...formatKnownAssociates(dossier.knownAssociates),
    '',
    ...formatMovementHistory(dossier.movementHistory),
    '',
    ...formatRiskAssessment(dossier.riskAssessment),
    '',
    ...formatSurveillanceNotes(dossier.surveillanceNotes),
    '',
    `═══════════════════════════════════════════════════════`,
    `END OF DOSSIER`,
  ];
  
  return sections.join('\n');
}

export function getAllETFDossiers(
  etfStates: Array<{
    etfId: string;
    driftPercent: number;
    lastRebalance: Date;
  }>
): Record<string, CrimebustersDossier> {
  const dossiers: Record<string, CrimebustersDossier> = {};
  
  for (const state of etfStates) {
    const dossier = generateETFDossier(state.etfId, state.driftPercent, state.lastRebalance);
    if (dossier) {
      dossiers[state.etfId] = dossier;
    }
  }
  
  return dossiers;
}
