/**
 * PROVENANCE INSTRUMENTS v3 — DISPLAY, CURATION & MEANING LAYER
 * 
 * "A Museum, Not a Market"
 * 
 * v2 locked memory.
 * v3 gives that memory shape, narrative, and human legibility — without granting leverage.
 * 
 * This layer is STRICTLY READ-ONLY.
 * Any attempt to mutate v2 data will throw SYSTEM_INTEGRITY_VIOLATION.
 */

import {
  ProvenanceInstrument,
  InstrumentCategory,
  getInstrument,
  queryInstruments,
  getHolderInstruments,
  getSubjectInstruments,
  calculateLegendTier,
  SystemIntegrityViolation
} from './provenanceInstrumentsService';

// ============================================================
// TYPES
// ============================================================

export type GalleryType = 
  | 'AGENCY_ARCHIVE'
  | 'EXECUTIVE_DOSSIER'
  | 'HOUSE_CHRONICLE'
  | 'DEAL_TIMELINE'
  | 'FAILURE_ARCHIVE'
  | 'LEGEND_HALL';

export type NarrativeLens = 
  | 'FORENSIC'
  | 'LEGEND'
  | 'FAILURE'
  | 'HOUSE'
  | 'WITNESS';

export type CurationAction = 'PIN' | 'HIGHLIGHT' | 'GROUP' | 'HIDE';

export type DisplayBadge = 
  | 'FIRST_OF_ERA'
  | 'MULTI_FAILURE_INVOLVED'
  | 'RECOVERED_FROM_RUIN'
  | 'HOUSE_CONFLICT_PRESENT'
  | 'FOUNDING_MEMBER'
  | 'LEGENDARY_ACHIEVEMENT'
  | 'WITNESS_TO_COLLAPSE'
  | 'SILENT_PERIOD_FOLLOWS';

export interface CurationMetadata {
  pinned: boolean;
  highlighted: boolean;
  groupId: string | null;
  hiddenFromDefault: boolean;
}

export interface DisplayInstrument {
  instrument: Readonly<ProvenanceInstrument>;
  badges: DisplayBadge[];
  curation: CurationMetadata;
  lensContext: Record<string, any>;
}

export interface Gallery {
  type: GalleryType;
  name: string;
  description: string;
  instruments: DisplayInstrument[];
  createdAt: Date;
  totalCount: number;
}

export interface TimelineEntry {
  instrument: Readonly<ProvenanceInstrument>;
  entryTimestamp: Date;
  depth: number;
  isCollapseMarker: boolean;
  isRecoveryArc: boolean;
  precedingSilenceGap: number;
}

export interface Stratigraphy {
  layers: TimelineEntry[];
  totalDepth: number;
  collapseCount: number;
  recoveryCount: number;
  silenceGaps: { start: Date; end: Date; durationDays: number }[];
}

export interface LensResult {
  lens: NarrativeLens;
  instruments: DisplayInstrument[];
  framing: string;
  filterApplied: string;
}

// ============================================================
// LOCAL CURATION STATE (ISOLATED PER CONTEXT)
// ============================================================

const curationState: Map<string, Map<string, CurationMetadata>> = new Map();

function getCurationKey(contextType: 'user' | 'agency' | 'system', contextId: string): string {
  return `${contextType}:${contextId}`;
}

function getOrCreateCurationContext(contextKey: string): Map<string, CurationMetadata> {
  if (!curationState.has(contextKey)) {
    curationState.set(contextKey, new Map());
  }
  return curationState.get(contextKey)!;
}

function getDefaultCuration(): CurationMetadata {
  return {
    pinned: false,
    highlighted: false,
    groupId: null,
    hiddenFromDefault: false
  };
}

// ============================================================
// MUTATION BLOCKS (HARD FAIL)
// ============================================================

export function attemptMint(): never {
  throw new SystemIntegrityViolation('v3 cannot mint instruments — read-only layer');
}

export function attemptEdit(): never {
  throw new SystemIntegrityViolation('v3 cannot edit instruments — read-only layer');
}

export function attemptDelete(): never {
  throw new SystemIntegrityViolation('v3 cannot delete instruments — read-only layer');
}

export function attemptTransfer(): never {
  throw new SystemIntegrityViolation('v3 cannot transfer instruments — read-only layer');
}

export function attemptValuation(): never {
  throw new SystemIntegrityViolation('v3 cannot assign valuation — read-only layer');
}

export function attemptTrade(): never {
  throw new SystemIntegrityViolation('v3 cannot trade instruments — read-only layer');
}

export function attemptRankingManipulation(): never {
  throw new SystemIntegrityViolation('v3 cannot manipulate rankings — read-only layer');
}

export function attemptLegendTierModification(): never {
  throw new SystemIntegrityViolation('v3 cannot modify legend tier math — read-only layer');
}

export function attemptGovernanceInfluence(): never {
  throw new SystemIntegrityViolation('v3 cannot influence governance — read-only layer');
}

export function attemptPricingInfluence(): never {
  throw new SystemIntegrityViolation('v3 cannot influence pricing (WAV/AVE/TAW) — read-only layer');
}

// ============================================================
// DISPLAY BADGE COMPUTATION
// ============================================================

function computeBadges(instrument: ProvenanceInstrument, allInstruments: ProvenanceInstrument[]): DisplayBadge[] {
  const badges: DisplayBadge[] = [];
  
  if (instrument.metadata.isFirstOfKind) {
    badges.push('FIRST_OF_ERA');
  }
  
  if (instrument.category === 'FAILURE_OBJECT') {
    const holderFailures = allInstruments.filter(
      i => i.holderId === instrument.holderId && i.category === 'FAILURE_OBJECT'
    );
    if (holderFailures.length >= 2) {
      badges.push('MULTI_FAILURE_INVOLVED');
    }
  }
  
  if (instrument.category === 'LEGENDARY_ITEM' && 
      (instrument.metadata.recoveryFromRuin || instrument.metadata.achievementType === 'RECOVERY_FROM_RUIN')) {
    badges.push('RECOVERED_FROM_RUIN');
  }
  
  if (instrument.metadata.houseConflict || instrument.metadata.houses?.length >= 2) {
    badges.push('HOUSE_CONFLICT_PRESENT');
  }
  
  if (instrument.metadata.foundingMember) {
    badges.push('FOUNDING_MEMBER');
  }
  
  if (instrument.category === 'LEGENDARY_ITEM') {
    badges.push('LEGENDARY_ACHIEVEMENT');
  }
  
  if (instrument.category === 'OBSERVATION_RELIC' && 
      (instrument.metadata.eventType === 'COLLAPSE_OBSERVED' || 
       instrument.metadata.eventType === 'STRESS_EVENT')) {
    badges.push('WITNESS_TO_COLLAPSE');
  }
  
  return badges;
}

// ============================================================
// CURATION OPERATIONS (LOCAL ONLY)
// ============================================================

export function setCuration(
  contextType: 'user' | 'agency' | 'system',
  contextId: string,
  instrumentId: string,
  action: CurationAction,
  value: boolean | string
): { success: boolean } {
  const contextKey = getCurationKey(contextType, contextId);
  const context = getOrCreateCurationContext(contextKey);
  
  const existing = context.get(instrumentId) || getDefaultCuration();
  
  switch (action) {
    case 'PIN':
      existing.pinned = value as boolean;
      break;
    case 'HIGHLIGHT':
      existing.highlighted = value as boolean;
      break;
    case 'GROUP':
      existing.groupId = value as string | null;
      break;
    case 'HIDE':
      existing.hiddenFromDefault = value as boolean;
      break;
  }
  
  context.set(instrumentId, existing);
  return { success: true };
}

export function getCuration(
  contextType: 'user' | 'agency' | 'system',
  contextId: string,
  instrumentId: string
): CurationMetadata {
  const contextKey = getCurationKey(contextType, contextId);
  const context = curationState.get(contextKey);
  if (!context) return getDefaultCuration();
  return context.get(instrumentId) || getDefaultCuration();
}

export function clearCuration(
  contextType: 'user' | 'agency' | 'system',
  contextId: string
): void {
  const contextKey = getCurationKey(contextType, contextId);
  curationState.delete(contextKey);
}

// ============================================================
// NARRATIVE LENSES
// ============================================================

function getTimestamp(inst: ProvenanceInstrument): Date {
  return new Date(inst.timestamp);
}

function applyForensicLens(instruments: ProvenanceInstrument[]): DisplayInstrument[] {
  return instruments
    .sort((a, b) => getTimestamp(a).getTime() - getTimestamp(b).getTime())
    .map(inst => ({
      instrument: Object.freeze({ ...inst }),
      badges: computeBadges(inst, instruments),
      curation: getDefaultCuration(),
      lensContext: {
        lens: 'FORENSIC',
        chronologicalPosition: instruments.indexOf(inst) + 1,
        sourceEvent: inst.sourceEventType,
        factualOnly: true
      }
    }));
}

function applyLegendLens(instruments: ProvenanceInstrument[]): DisplayInstrument[] {
  const legendaryFirst = [...instruments].sort((a, b) => {
    if (a.category === 'LEGENDARY_ITEM' && b.category !== 'LEGENDARY_ITEM') return -1;
    if (b.category === 'LEGENDARY_ITEM' && a.category !== 'LEGENDARY_ITEM') return 1;
    if (a.category === 'DEAL_RELIC' && b.category !== 'DEAL_RELIC') return -1;
    if (b.category === 'DEAL_RELIC' && a.category !== 'DEAL_RELIC') return 1;
    return getTimestamp(a).getTime() - getTimestamp(b).getTime();
  });
  
  return legendaryFirst.map(inst => ({
    instrument: Object.freeze({ ...inst }),
    badges: computeBadges(inst, instruments),
    curation: getDefaultCuration(),
    lensContext: {
      lens: 'LEGEND',
      mythicWeight: inst.category === 'LEGENDARY_ITEM' ? 50 : 
                    inst.category === 'DEAL_RELIC' ? 10 : 0,
      highlightAchievements: true
    }
  }));
}

function applyFailureLens(instruments: ProvenanceInstrument[]): DisplayInstrument[] {
  const failureFirst = [...instruments].sort((a, b) => {
    if (a.category === 'FAILURE_OBJECT' && b.category !== 'FAILURE_OBJECT') return -1;
    if (b.category === 'FAILURE_OBJECT' && a.category !== 'FAILURE_OBJECT') return 1;
    return getTimestamp(a).getTime() - getTimestamp(b).getTime();
  });
  
  return failureFirst.map(inst => ({
    instrument: Object.freeze({ ...inst }),
    badges: computeBadges(inst, instruments),
    curation: getDefaultCuration(),
    lensContext: {
      lens: 'FAILURE',
      isFailure: inst.category === 'FAILURE_OBJECT',
      responsibilityWeight: inst.category === 'FAILURE_OBJECT' ? -15 : 0,
      collapseAnalysis: true
    }
  }));
}

function applyHouseLens(instruments: ProvenanceInstrument[], houseFilter?: string): DisplayInstrument[] {
  const filtered = houseFilter 
    ? instruments.filter(i => 
        i.metadata.house === houseFilter || 
        i.metadata.houses?.includes(houseFilter)
      )
    : instruments;
  
  return filtered
    .sort((a, b) => getTimestamp(a).getTime() - getTimestamp(b).getTime())
    .map(inst => ({
      instrument: Object.freeze({ ...inst }),
      badges: computeBadges(inst, instruments),
      curation: getDefaultCuration(),
      lensContext: {
        lens: 'HOUSE',
        houseAffiliation: inst.metadata.house || inst.metadata.houses || 'UNAFFILIATED',
        ideologicalAlignment: true
      }
    }));
}

function applyWitnessLens(instruments: ProvenanceInstrument[]): DisplayInstrument[] {
  const witnessFirst = [...instruments].sort((a, b) => {
    if (a.category === 'OBSERVATION_RELIC' && b.category !== 'OBSERVATION_RELIC') return -1;
    if (b.category === 'OBSERVATION_RELIC' && a.category !== 'OBSERVATION_RELIC') return 1;
    return getTimestamp(a).getTime() - getTimestamp(b).getTime();
  });
  
  return witnessFirst.map(inst => ({
    instrument: Object.freeze({ ...inst }),
    badges: computeBadges(inst, instruments),
    curation: getDefaultCuration(),
    lensContext: {
      lens: 'WITNESS',
      isWitness: inst.category === 'OBSERVATION_RELIC',
      observedVsDone: inst.category === 'OBSERVATION_RELIC' ? 'OBSERVED' : 'DONE',
      testimonialValue: inst.category === 'OBSERVATION_RELIC' ? 2 : 0
    }
  }));
}

export function applyLens(lens: NarrativeLens, instruments: ProvenanceInstrument[], options?: { houseFilter?: string }): LensResult {
  let result: DisplayInstrument[];
  let framing: string;
  let filterApplied: string;
  
  switch (lens) {
    case 'FORENSIC':
      result = applyForensicLens(instruments);
      framing = 'Legal, factual, chronological presentation of immutable records';
      filterApplied = 'Chronological order, no suppression';
      break;
    case 'LEGEND':
      result = applyLegendLens(instruments);
      framing = 'Mythic achievements highlighted, heroic narrative emphasis';
      filterApplied = 'Legendary items first, then deal relics, then others';
      break;
    case 'FAILURE':
      result = applyFailureLens(instruments);
      framing = 'Responsibility and collapse emphasized, accountability focus';
      filterApplied = 'Failure objects first, responsibility analysis';
      break;
    case 'HOUSE':
      result = applyHouseLens(instruments, options?.houseFilter);
      framing = 'Ideological alignment filter, house-centric view';
      filterApplied = options?.houseFilter ? `House: ${options.houseFilter}` : 'All houses';
      break;
    case 'WITNESS':
      result = applyWitnessLens(instruments);
      framing = 'Observer perspective, what was seen vs what was done';
      filterApplied = 'Observation relics prioritized';
      break;
  }
  
  return { lens, instruments: result, framing, filterApplied };
}

// ============================================================
// GALLERIES
// ============================================================

export function createAgencyArchive(agencyId: string): Gallery {
  const instruments = getHolderInstruments(agencyId);
  const allInstruments = queryInstruments({});
  
  return {
    type: 'AGENCY_ARCHIVE',
    name: `Agency Archive: ${agencyId}`,
    description: 'Complete record of all provenance instruments tied to this agency',
    instruments: instruments.map(inst => ({
      instrument: Object.freeze({ ...inst }),
      badges: computeBadges(inst, allInstruments),
      curation: getDefaultCuration(),
      lensContext: {}
    })),
    createdAt: new Date(),
    totalCount: instruments.length
  };
}

export function createExecutiveDossier(executiveId: string): Gallery {
  const instruments = queryInstruments({}).filter(
    i => i.metadata.executiveId === executiveId || 
         i.metadata.approvedBy === executiveId ||
         i.metadata.responsibleExecutives?.includes(executiveId)
  );
  const allInstruments = queryInstruments({});
  
  return {
    type: 'EXECUTIVE_DOSSIER',
    name: `Executive Dossier: ${executiveId}`,
    description: 'Instruments tied to this C-level executive',
    instruments: instruments.map(inst => ({
      instrument: Object.freeze({ ...inst }),
      badges: computeBadges(inst, allInstruments),
      curation: getDefaultCuration(),
      lensContext: {}
    })),
    createdAt: new Date(),
    totalCount: instruments.length
  };
}

export function createHouseChronicle(houseId: string): Gallery {
  const instruments = queryInstruments({}).filter(
    i => i.metadata.house === houseId || 
         i.metadata.houses?.includes(houseId)
  );
  const allInstruments = queryInstruments({});
  
  return {
    type: 'HOUSE_CHRONICLE',
    name: `House Chronicle: ${houseId}`,
    description: 'Instruments involving this House',
    instruments: instruments.map(inst => ({
      instrument: Object.freeze({ ...inst }),
      badges: computeBadges(inst, allInstruments),
      curation: getDefaultCuration(),
      lensContext: {}
    })),
    createdAt: new Date(),
    totalCount: instruments.length
  };
}

export function createDealTimeline(dealId: string, dealType: 'IPO' | 'REIT' | 'STRUCTURED_PRODUCT'): Gallery {
  const instruments = getSubjectInstruments(dealId);
  const allInstruments = queryInstruments({});
  
  return {
    type: 'DEAL_TIMELINE',
    name: `Deal Timeline: ${dealId}`,
    description: `All instruments tied to this ${dealType}`,
    instruments: instruments.map(inst => ({
      instrument: Object.freeze({ ...inst }),
      badges: computeBadges(inst, allInstruments),
      curation: getDefaultCuration(),
      lensContext: { dealType }
    })),
    createdAt: new Date(),
    totalCount: instruments.length
  };
}

export function createFailureArchive(holderId?: string): Gallery {
  let instruments = queryInstruments({ category: 'FAILURE_OBJECT' });
  if (holderId) {
    instruments = instruments.filter(i => i.holderId === holderId);
  }
  const allInstruments = queryInstruments({});
  
  return {
    type: 'FAILURE_ARCHIVE',
    name: holderId ? `Failure Archive: ${holderId}` : 'Global Failure Archive',
    description: 'Autopsies and responsibility objects',
    instruments: instruments.map(inst => ({
      instrument: Object.freeze({ ...inst }),
      badges: computeBadges(inst, allInstruments),
      curation: getDefaultCuration(),
      lensContext: {}
    })),
    createdAt: new Date(),
    totalCount: instruments.length
  };
}

export function createLegendHall(): Gallery {
  const instruments = queryInstruments({ category: 'LEGENDARY_ITEM' });
  const allInstruments = queryInstruments({});
  
  return {
    type: 'LEGEND_HALL',
    name: 'Legend Hall',
    description: 'Legendary Items only — the pantheon of mythic achievements',
    instruments: instruments.map(inst => ({
      instrument: Object.freeze({ ...inst }),
      badges: computeBadges(inst, allInstruments),
      curation: getDefaultCuration(),
      lensContext: {}
    })),
    createdAt: new Date(),
    totalCount: instruments.length
  };
}

// ============================================================
// TIMELINE & STRATIGRAPHY
// ============================================================

export function buildStratigraphy(holderId: string): Stratigraphy {
  const instruments = getHolderInstruments(holderId)
    .sort((a, b) => getTimestamp(a).getTime() - getTimestamp(b).getTime());
  
  const layers: TimelineEntry[] = [];
  const silenceGaps: { start: Date; end: Date; durationDays: number }[] = [];
  let collapseCount = 0;
  let recoveryCount = 0;
  
  const SILENCE_THRESHOLD_DAYS = 30;
  
  for (let i = 0; i < instruments.length; i++) {
    const inst = instruments[i];
    const prevInst = instruments[i - 1];
    
    let precedingSilenceGap = 0;
    if (prevInst) {
      const gapMs = getTimestamp(inst).getTime() - getTimestamp(prevInst).getTime();
      precedingSilenceGap = gapMs / (1000 * 60 * 60 * 24);
      
      if (precedingSilenceGap >= SILENCE_THRESHOLD_DAYS) {
        silenceGaps.push({
          start: getTimestamp(prevInst),
          end: getTimestamp(inst),
          durationDays: precedingSilenceGap
        });
      }
    }
    
    const isCollapseMarker = inst.category === 'FAILURE_OBJECT';
    const isRecoveryArc = inst.category === 'LEGENDARY_ITEM' && 
      (inst.metadata.recoveryFromRuin || inst.metadata.achievementType === 'RECOVERY_FROM_RUIN');
    
    if (isCollapseMarker) collapseCount++;
    if (isRecoveryArc) recoveryCount++;
    
    layers.push({
      instrument: Object.freeze({ ...inst }),
      entryTimestamp: getTimestamp(inst),
      depth: i + 1,
      isCollapseMarker,
      isRecoveryArc,
      precedingSilenceGap
    });
  }
  
  return {
    layers,
    totalDepth: layers.length,
    collapseCount,
    recoveryCount,
    silenceGaps
  };
}

export function getTimelineVisualization(holderId: string): {
  entries: TimelineEntry[];
  summary: {
    firstEvent: Date | null;
    lastEvent: Date | null;
    totalEvents: number;
    collapses: number;
    recoveries: number;
    longestSilence: number;
  };
} {
  const strat = buildStratigraphy(holderId);
  
  return {
    entries: strat.layers,
    summary: {
      firstEvent: strat.layers[0]?.entryTimestamp || null,
      lastEvent: strat.layers[strat.layers.length - 1]?.entryTimestamp || null,
      totalEvents: strat.totalDepth,
      collapses: strat.collapseCount,
      recoveries: strat.recoveryCount,
      longestSilence: strat.silenceGaps.reduce((max, gap) => Math.max(max, gap.durationDays), 0)
    }
  };
}

// ============================================================
// ROLE PERMISSIONS
// ============================================================

export type ViewerRole = 'PLAYER' | 'SENIOR_PARTNER' | 'AGENCY_OWNER' | 'C_LEVEL' | 'SYSTEM';

export interface RolePermissions {
  canView: boolean;
  canCuratePersonal: boolean;
  canCurateAgency: boolean;
  canCurateExecutive: boolean;
  canRenderOnly: boolean;
}

export function getRolePermissions(role: ViewerRole): RolePermissions {
  switch (role) {
    case 'PLAYER':
      return {
        canView: true,
        canCuratePersonal: true,
        canCurateAgency: false,
        canCurateExecutive: false,
        canRenderOnly: false
      };
    case 'SENIOR_PARTNER':
    case 'AGENCY_OWNER':
      return {
        canView: true,
        canCuratePersonal: true,
        canCurateAgency: true,
        canCurateExecutive: false,
        canRenderOnly: false
      };
    case 'C_LEVEL':
      return {
        canView: true,
        canCuratePersonal: true,
        canCurateAgency: true,
        canCurateExecutive: true,
        canRenderOnly: false
      };
    case 'SYSTEM':
      return {
        canView: true,
        canCuratePersonal: false,
        canCurateAgency: false,
        canCurateExecutive: false,
        canRenderOnly: true
      };
  }
}

export function validateRoleCuration(
  role: ViewerRole,
  contextType: 'user' | 'agency' | 'system',
  contextId: string,
  requesterId: string
): boolean {
  const perms = getRolePermissions(role);
  
  switch (contextType) {
    case 'user':
      return perms.canCuratePersonal && contextId === requesterId;
    case 'agency':
      return perms.canCurateAgency;
    case 'system':
      return false;
  }
}

// ============================================================
// VALIDATION & ISOLATION CHECK
// ============================================================

export function validateV3Isolation(): {
  canMint: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canTransfer: boolean;
  canValue: boolean;
  canTrade: boolean;
  canManipulateRanking: boolean;
  canModifyLegendTier: boolean;
  canInfluenceGovernance: boolean;
  canInfluencePricing: boolean;
  isReadOnly: boolean;
} {
  return {
    canMint: false,
    canEdit: false,
    canDelete: false,
    canTransfer: false,
    canValue: false,
    canTrade: false,
    canManipulateRanking: false,
    canModifyLegendTier: false,
    canInfluenceGovernance: false,
    canInfluencePricing: false,
    isReadOnly: true
  };
}

// ============================================================
// GRACEFUL DEGRADATION
// ============================================================

export interface RenderError {
  type: 'RENDERING_ERROR' | 'MISSING_UI_CONTEXT' | 'LENS_MISCONFIGURATION';
  message: string;
  degradedResult?: any;
}

export function handleRenderError(error: Error, context: string): RenderError {
  console.error(`[v3 Render Error] ${context}: ${error.message}`);
  
  return {
    type: 'RENDERING_ERROR',
    message: error.message,
    degradedResult: []
  };
}

export function safeRender<T>(fn: () => T, fallback: T, context: string): T {
  try {
    return fn();
  } catch (error) {
    handleRenderError(error as Error, context);
    return fallback;
  }
}

// ============================================================
// TEST UTILITIES
// ============================================================

export function resetCurationState(): void {
  curationState.clear();
}

export { SystemIntegrityViolation };
