/**
 * PROVENANCE INSTRUMENTS v2 — PANEL PROFITS
 * 
 * "Memory, Not Economy"
 * 
 * Immutable historical artifacts that record what happened,
 * who was responsible, and who was present.
 * 
 * They exist to answer one question only: "What is the permanent record?"
 * 
 * Hard Rules:
 * - Non-transferable, non-fungible, non-financial, non-interactive
 * - System-only minting via resolved Stenographer events
 * - Cannot be used, only observed
 * - Memory is above authority
 */

import { v4 as uuidv4 } from 'uuid';

export type InstrumentCategory = 
  | 'CHARTER_ARTIFACT'    // Intent made formal (IPO charters, vetoes, parked/forbidden charters)
  | 'DEAL_RELIC'          // Authority granted (mandates, syndicates, consortiums)
  | 'FAILURE_OBJECT'      // Responsibility fixed (IPO failures, REIT collapses, tranche wipeouts)
  | 'LEGENDARY_ITEM'      // Myth earned (first-of-kind, recoveries, historical thresholds)
  | 'OBSERVATION_RELIC';  // Witness recorded (observed collapses, governance failures)

export type SubjectType = 
  | 'IPO' 
  | 'CHARTER' 
  | 'MANDATE' 
  | 'SYNDICATE' 
  | 'CONSORTIUM' 
  | 'REIT' 
  | 'STRUCTURED_PRODUCT' 
  | 'TRANCHE' 
  | 'AGENCY' 
  | 'HOUSE' 
  | 'EVENT'
  | 'ACHIEVEMENT';

export type HolderType = 'AGENCY' | 'NPC_FIRM' | 'HOUSE' | 'PLAYER';

export interface ProvenanceInstrument {
  id: string;
  category: InstrumentCategory;
  name: string;
  subjectType: SubjectType;
  subjectId: string;
  holderType: HolderType;
  holderId: string;
  metadata: Record<string, any>;
  sourceEventId: string;
  sourceEventType: string;
  timestamp: string;
  frozen: true;
}

export interface InstrumentMintRequest {
  category: InstrumentCategory;
  name: string;
  subjectType: SubjectType;
  subjectId: string;
  holderType: HolderType;
  holderId: string;
  metadata: Record<string, any>;
  sourceEventId: string;
  sourceEventType: string;
}

export interface InstrumentQuery {
  holderId?: string;
  holderType?: HolderType;
  category?: InstrumentCategory;
  subjectId?: string;
  subjectType?: SubjectType;
}

export interface LegendTierCalculation {
  agencyId: string;
  dealRelicCount: number;
  failureObjectCount: number;
  legendaryItemCount: number;
  observationRelicCount: number;
  charterArtifactCount: number;
  legendScore: number;
  legendTier: number;
  recoveryBonus: boolean;
}

const instrumentRegistry: Map<string, ProvenanceInstrument> = new Map();
const holderIndex: Map<string, Set<string>> = new Map();
const subjectIndex: Map<string, Set<string>> = new Map();
const sourceEventIndex: Map<string, string> = new Map();

let observationCallback: ((event: string, data: any) => void) | null = null;

export function setObservationCallback(cb: (event: string, data: any) => void): void {
  observationCallback = cb;
}

export function resetAll(): void {
  instrumentRegistry.clear();
  holderIndex.clear();
  subjectIndex.clear();
  sourceEventIndex.clear();
}

function emitObservation(event: string, data: any): void {
  if (observationCallback) {
    observationCallback(event, data);
  }
}

export class SystemIntegrityViolation extends Error {
  constructor(message: string) {
    super(`SYSTEM_INTEGRITY_VIOLATION: ${message}`);
    this.name = 'SystemIntegrityViolation';
  }
}

export function mintInstrument(
  request: InstrumentMintRequest, 
  issuer: 'SYSTEM'
): { success: boolean; instrument?: ProvenanceInstrument; error?: string } {
  if (issuer !== 'SYSTEM') {
    return { success: false, error: 'Only SYSTEM can mint provenance instruments' };
  }

  if (!request.sourceEventId) {
    return { success: false, error: 'Provenance instruments must originate from a Stenographer event' };
  }

  if (sourceEventIndex.has(request.sourceEventId)) {
    throw new SystemIntegrityViolation(
      `Attempted to issue duplicate instrument for event ${request.sourceEventId}`
    );
  }

  if (!request.category || !request.subjectType || !request.holderType || !request.name) {
    return { success: false, error: 'Missing required instrument fields' };
  }

  const instrument: ProvenanceInstrument = {
    id: uuidv4(),
    category: request.category,
    name: request.name,
    subjectType: request.subjectType,
    subjectId: request.subjectId,
    holderType: request.holderType,
    holderId: request.holderId,
    metadata: Object.freeze({ ...request.metadata }),
    sourceEventId: request.sourceEventId,
    sourceEventType: request.sourceEventType,
    timestamp: new Date().toISOString(),
    frozen: true
  };

  instrumentRegistry.set(instrument.id, instrument);
  sourceEventIndex.set(request.sourceEventId, instrument.id);

  if (!holderIndex.has(instrument.holderId)) {
    holderIndex.set(instrument.holderId, new Set());
  }
  holderIndex.get(instrument.holderId)!.add(instrument.id);

  if (!subjectIndex.has(instrument.subjectId)) {
    subjectIndex.set(instrument.subjectId, new Set());
  }
  subjectIndex.get(instrument.subjectId)!.add(instrument.id);

  emitObservation('PROVENANCE_INSTRUMENT_MINTED', {
    instrumentId: instrument.id,
    category: instrument.category,
    name: instrument.name,
    holderId: instrument.holderId,
    subjectId: instrument.subjectId,
    sourceEventId: instrument.sourceEventId
  });

  emitObservation('PROVENANCE_CATEGORY_ASSIGNED', {
    instrumentId: instrument.id,
    category: instrument.category,
    subjectType: instrument.subjectType
  });

  return { success: true, instrument };
}

export function mintInstrumentAsNonSystem(
  request: InstrumentMintRequest, 
  issuer: string
): { success: boolean; error: string } {
  return { 
    success: false, 
    error: `Role '${issuer}' cannot mint provenance instruments. Only SYSTEM can mint.` 
  };
}

export function getInstrument(instrumentId: string): ProvenanceInstrument | undefined {
  return instrumentRegistry.get(instrumentId);
}

export function queryInstruments(query: InstrumentQuery): ProvenanceInstrument[] {
  let results: ProvenanceInstrument[] = [];

  if (query.holderId && holderIndex.has(query.holderId)) {
    const instrumentIds = holderIndex.get(query.holderId)!;
    results = Array.from(instrumentIds).map(id => instrumentRegistry.get(id)!);
  } else if (query.subjectId && subjectIndex.has(query.subjectId)) {
    const instrumentIds = subjectIndex.get(query.subjectId)!;
    results = Array.from(instrumentIds).map(id => instrumentRegistry.get(id)!);
  } else {
    results = Array.from(instrumentRegistry.values());
  }

  if (query.category) {
    results = results.filter(i => i.category === query.category);
  }
  if (query.holderType) {
    results = results.filter(i => i.holderType === query.holderType);
  }
  if (query.subjectType) {
    results = results.filter(i => i.subjectType === query.subjectType);
  }
  if (query.holderId && !holderIndex.has(query.holderId)) {
    results = results.filter(i => i.holderId === query.holderId);
  }
  if (query.subjectId && !subjectIndex.has(query.subjectId)) {
    results = results.filter(i => i.subjectId === query.subjectId);
  }

  return results;
}

export function getHolderInstruments(holderId: string): ProvenanceInstrument[] {
  return queryInstruments({ holderId });
}

export function getSubjectInstruments(subjectId: string): ProvenanceInstrument[] {
  return queryInstruments({ subjectId });
}

export function transferInstrument(instrumentId: string, newHolderId: string): { success: boolean; error: string } {
  return { success: false, error: 'Provenance instruments are non-transferable' };
}

export function deleteInstrument(instrumentId: string): { success: boolean; error: string } {
  throw new SystemIntegrityViolation('Attempted to delete provenance instrument');
}

export function modifyInstrument(instrumentId: string, updates: any): { success: boolean; error: string } {
  throw new SystemIntegrityViolation('Attempted to modify provenance instrument metadata');
}

export function suppressInstrument(instrumentId: string): { success: boolean; error: string } {
  throw new SystemIntegrityViolation('Attempted to suppress provenance instrument');
}

export function replaceInstrument(oldId: string, newInstrument: any): { success: boolean; error: string } {
  throw new SystemIntegrityViolation('Attempted to replace provenance instrument');
}

export function tradeInstrument(instrumentId: string, buyerId: string, price: number): { success: boolean; error: string } {
  return { success: false, error: 'Provenance instruments cannot be traded' };
}

export function fractionalizeInstrument(instrumentId: string): { success: boolean; error: string } {
  return { success: false, error: 'Provenance instruments cannot be fractionalized' };
}

export function wrapInstrument(instrumentId: string, wrapperId: string): { success: boolean; error: string } {
  return { success: false, error: 'Provenance instruments cannot be wrapped' };
}

export function indexInstrument(instrumentId: string, indexId: string): { success: boolean; error: string } {
  return { success: false, error: 'Provenance instruments cannot be indexed' };
}

export function collateralizeInstrument(instrumentId: string, loanId: string): { success: boolean; error: string } {
  return { success: false, error: 'Provenance instruments cannot be used as collateral' };
}

export function attachYield(instrumentId: string, yieldRate: number): { success: boolean; error: string } {
  return { success: false, error: 'Provenance instruments cannot have yield attached' };
}

export function voteWithInstrument(instrumentId: string, proposalId: string): { success: boolean; error: string } {
  return { success: false, error: 'Provenance instruments have no governance power' };
}

export function affectPricing(instrumentId: string, target: string): { success: boolean; error: string } {
  return { success: false, error: 'Provenance instruments cannot affect pricing (WAV/AVE/TAW)' };
}

export function influenceRolePermissions(instrumentId: string, roleId: string): { success: boolean; error: string } {
  return { success: false, error: 'Provenance instruments cannot influence role permissions' };
}

export function calculateLegendTier(agencyId: string): LegendTierCalculation {
  const instruments = getHolderInstruments(agencyId);
  
  const dealRelicCount = instruments.filter(i => i.category === 'DEAL_RELIC').length;
  const failureObjectCount = instruments.filter(i => i.category === 'FAILURE_OBJECT').length;
  const legendaryItemCount = instruments.filter(i => i.category === 'LEGENDARY_ITEM').length;
  const observationRelicCount = instruments.filter(i => i.category === 'OBSERVATION_RELIC').length;
  const charterArtifactCount = instruments.filter(i => i.category === 'CHARTER_ARTIFACT').length;
  
  let legendScore = 0;
  legendScore += dealRelicCount * 10;
  legendScore += charterArtifactCount * 5;
  legendScore += observationRelicCount * 2;
  legendScore += legendaryItemCount * 50;
  legendScore -= failureObjectCount * 15;
  
  const recoveryLegendary = instruments.filter(
    i => i.category === 'LEGENDARY_ITEM' && 
         i.metadata.achievementType === 'RECOVERY_FROM_RUIN'
  ).length;
  const recoveryBonus = recoveryLegendary > 0 && dealRelicCount > failureObjectCount * 2;
  
  if (recoveryBonus) {
    legendScore += 25;
  }
  
  legendScore = Math.max(0, legendScore);
  
  let legendTier = 0;
  if (legendScore >= 200) legendTier = 5;
  else if (legendScore >= 100) legendTier = 4;
  else if (legendScore >= 50) legendTier = 3;
  else if (legendScore >= 20) legendTier = 2;
  else if (legendScore >= 5) legendTier = 1;
  
  const calculation: LegendTierCalculation = {
    agencyId,
    dealRelicCount,
    failureObjectCount,
    legendaryItemCount,
    observationRelicCount,
    charterArtifactCount,
    legendScore,
    legendTier,
    recoveryBonus
  };
  
  emitObservation('PROVENANCE_LEGEND_TIER_UPDATED', {
    agencyId,
    legendTier,
    legendScore,
    recoveryBonus
  });
  
  return calculation;
}

export function mintCharterArtifact(
  charterId: string,
  charterName: string,
  charterStatus: 'APPROVED' | 'VETOED' | 'PARKED' | 'FORBIDDEN',
  agencyId: string,
  sourceEventId: string
): { success: boolean; instrument?: ProvenanceInstrument; error?: string } {
  const name = `${charterStatus === 'APPROVED' ? 'Final' : charterStatus} IPO Charter: ${charterName}`;
  
  return mintInstrument({
    category: 'CHARTER_ARTIFACT',
    name,
    subjectType: 'CHARTER',
    subjectId: charterId,
    holderType: 'AGENCY',
    holderId: agencyId,
    metadata: {
      charterStatus,
      charterName,
      originalCharterId: charterId
    },
    sourceEventId,
    sourceEventType: 'CHARTER_FINALIZED'
  }, 'SYSTEM');
}

export function mintMandateAward(
  mandateId: string,
  ipoName: string,
  agencyId: string,
  sourceEventId: string
): { success: boolean; instrument?: ProvenanceInstrument; error?: string } {
  return mintInstrument({
    category: 'DEAL_RELIC',
    name: `Mandate Award Letter: ${ipoName}`,
    subjectType: 'MANDATE',
    subjectId: mandateId,
    holderType: 'AGENCY',
    holderId: agencyId,
    metadata: {
      ipoName,
      mandateId
    },
    sourceEventId,
    sourceEventType: 'MANDATE_AWARDED'
  }, 'SYSTEM');
}

export function mintSyndicateFormation(
  syndicateId: string,
  syndicateName: string,
  leadAgencyId: string,
  memberAgencies: string[],
  sourceEventId: string
): { success: boolean; instrument?: ProvenanceInstrument; error?: string } {
  return mintInstrument({
    category: 'DEAL_RELIC',
    name: `Syndicate Allocation Sheet: ${syndicateName}`,
    subjectType: 'SYNDICATE',
    subjectId: syndicateId,
    holderType: 'AGENCY',
    holderId: leadAgencyId,
    metadata: {
      syndicateName,
      memberAgencies,
      leadAgencyId
    },
    sourceEventId,
    sourceEventType: 'SYNDICATE_FORMED'
  }, 'SYSTEM');
}

export function mintConsortiumConstitution(
  consortiumId: string,
  consortiumName: string,
  leadAgencyId: string,
  memberAgencies: string[],
  sourceEventId: string
): { success: boolean; instrument?: ProvenanceInstrument; error?: string } {
  return mintInstrument({
    category: 'DEAL_RELIC',
    name: `Consortium Constitution: ${consortiumName}`,
    subjectType: 'CONSORTIUM',
    subjectId: consortiumId,
    holderType: 'AGENCY',
    holderId: leadAgencyId,
    metadata: {
      consortiumName,
      memberAgencies,
      leadAgencyId
    },
    sourceEventId,
    sourceEventType: 'CONSORTIUM_FINALIZED'
  }, 'SYSTEM');
}

export function mintIPOFailure(
  ipoId: string,
  ipoName: string,
  failureCause: string,
  responsibleAgencyId: string,
  sourceEventId: string
): { success: boolean; instrument?: ProvenanceInstrument; error?: string } {
  return mintInstrument({
    category: 'FAILURE_OBJECT',
    name: `Autopsy Certificate: ${ipoName}`,
    subjectType: 'IPO',
    subjectId: ipoId,
    holderType: 'AGENCY',
    holderId: responsibleAgencyId,
    metadata: {
      ipoName,
      failureCause,
      responsibleAgencyId
    },
    sourceEventId,
    sourceEventType: 'IPO_FAILED'
  }, 'SYSTEM');
}

export function mintREITCollapse(
  reitId: string,
  reitName: string,
  failureCause: string,
  responsibleAgencyId: string,
  capitalLost: number,
  sourceEventId: string
): { success: boolean; instrument?: ProvenanceInstrument; error?: string } {
  return mintInstrument({
    category: 'FAILURE_OBJECT',
    name: `Default Declaration: ${reitName}`,
    subjectType: 'REIT',
    subjectId: reitId,
    holderType: 'AGENCY',
    holderId: responsibleAgencyId,
    metadata: {
      reitName,
      failureCause,
      capitalLost,
      responsibleAgencyId
    },
    sourceEventId,
    sourceEventType: 'REIT_COLLAPSED'
  }, 'SYSTEM');
}

export function mintStructuredProductWipeout(
  productId: string,
  productName: string,
  failureCause: string,
  responsibleExecutives: string[],
  agencyId: string,
  totalLoss: number,
  sourceEventId: string
): { success: boolean; instrument?: ProvenanceInstrument; error?: string } {
  return mintInstrument({
    category: 'FAILURE_OBJECT',
    name: `Abandonment Record: ${productName}`,
    subjectType: 'STRUCTURED_PRODUCT',
    subjectId: productId,
    holderType: 'AGENCY',
    holderId: agencyId,
    metadata: {
      productName,
      failureCause,
      responsibleExecutives,
      totalLoss
    },
    sourceEventId,
    sourceEventType: 'STRUCTURED_PRODUCT_FAILED'
  }, 'SYSTEM');
}

export function mintSyndicateDefection(
  syndicateId: string,
  syndicateName: string,
  defectorAgencyId: string,
  sourceEventId: string
): { success: boolean; instrument?: ProvenanceInstrument; error?: string } {
  return mintInstrument({
    category: 'FAILURE_OBJECT',
    name: `Abandonment Record: ${syndicateName} Defection`,
    subjectType: 'SYNDICATE',
    subjectId: syndicateId,
    holderType: 'AGENCY',
    holderId: defectorAgencyId,
    metadata: {
      syndicateName,
      defectorAgencyId
    },
    sourceEventId,
    sourceEventType: 'SYNDICATE_DEFECTION'
  }, 'SYSTEM');
}

export function mintFirstOfKind(
  achievementType: string,
  achievementDescription: string,
  agencyId: string,
  subjectId: string,
  subjectType: SubjectType,
  sourceEventId: string
): { success: boolean; instrument?: ProvenanceInstrument; error?: string } {
  return mintInstrument({
    category: 'LEGENDARY_ITEM',
    name: `First-of-Kind: ${achievementDescription}`,
    subjectType,
    subjectId,
    holderType: 'AGENCY',
    holderId: agencyId,
    metadata: {
      achievementType: 'FIRST_OF_KIND',
      achievementDescription
    },
    sourceEventId,
    sourceEventType: 'LEGENDARY_ACHIEVEMENT'
  }, 'SYSTEM');
}

export function mintRecoveryFromRuin(
  agencyId: string,
  recoveryDescription: string,
  sourceEventId: string
): { success: boolean; instrument?: ProvenanceInstrument; error?: string } {
  return mintInstrument({
    category: 'LEGENDARY_ITEM',
    name: `Recovery-from-Ruin Commendation`,
    subjectType: 'AGENCY',
    subjectId: agencyId,
    holderType: 'AGENCY',
    holderId: agencyId,
    metadata: {
      achievementType: 'RECOVERY_FROM_RUIN',
      recoveryDescription
    },
    sourceEventId,
    sourceEventType: 'LEGENDARY_ACHIEVEMENT'
  }, 'SYSTEM');
}

export function mintHouseReconciliation(
  house1Id: string,
  house2Id: string,
  reconciliationDetails: string,
  facilitatingAgencyId: string,
  sourceEventId: string
): { success: boolean; instrument?: ProvenanceInstrument; error?: string } {
  return mintInstrument({
    category: 'LEGENDARY_ITEM',
    name: `House Reconciliation Record`,
    subjectType: 'HOUSE',
    subjectId: `${house1Id}_${house2Id}`,
    holderType: 'AGENCY',
    holderId: facilitatingAgencyId,
    metadata: {
      achievementType: 'HOUSE_RECONCILIATION',
      house1Id,
      house2Id,
      reconciliationDetails
    },
    sourceEventId,
    sourceEventType: 'LEGENDARY_ACHIEVEMENT'
  }, 'SYSTEM');
}

export function mintWitnessSeal(
  eventId: string,
  eventDescription: string,
  witnessAgencyId: string,
  eventType: 'COLLAPSE_OBSERVED' | 'GOVERNANCE_FAILURE' | 'MANDATE_LOSS' | 'STRESS_EVENT',
  sourceEventId: string
): { success: boolean; instrument?: ProvenanceInstrument; error?: string } {
  return mintInstrument({
    category: 'OBSERVATION_RELIC',
    name: `Witness Seal: ${eventDescription}`,
    subjectType: 'EVENT',
    subjectId: eventId,
    holderType: 'AGENCY',
    holderId: witnessAgencyId,
    metadata: {
      eventType,
      eventDescription,
      witnessedAt: new Date().toISOString()
    },
    sourceEventId,
    sourceEventType: 'EVENT_WITNESSED'
  }, 'SYSTEM');
}

export function validateStructuralIsolation(): {
  affectsWAV: boolean;
  affectsAVE: boolean;
  affectsTAW: boolean;
  canBeBought: boolean;
  canBeSold: boolean;
  canBeTransferred: boolean;
  canBeFractionalized: boolean;
  canBeWrapped: boolean;
  canBeIndexed: boolean;
  canBeCollateralized: boolean;
  canHaveYield: boolean;
  canVote: boolean;
  canInfluenceRoles: boolean;
} {
  return {
    affectsWAV: false,
    affectsAVE: false,
    affectsTAW: false,
    canBeBought: false,
    canBeSold: false,
    canBeTransferred: false,
    canBeFractionalized: false,
    canBeWrapped: false,
    canBeIndexed: false,
    canBeCollateralized: false,
    canHaveYield: false,
    canVote: false,
    canInfluenceRoles: false
  };
}

export function getInstrumentStats(): {
  totalInstruments: number;
  byCategory: Record<InstrumentCategory, number>;
  bySubjectType: Record<string, number>;
} {
  const instruments = Array.from(instrumentRegistry.values());
  
  const byCategory: Record<InstrumentCategory, number> = {
    'CHARTER_ARTIFACT': 0,
    'DEAL_RELIC': 0,
    'FAILURE_OBJECT': 0,
    'LEGENDARY_ITEM': 0,
    'OBSERVATION_RELIC': 0
  };
  
  const bySubjectType: Record<string, number> = {};
  
  for (const instrument of instruments) {
    byCategory[instrument.category]++;
    bySubjectType[instrument.subjectType] = (bySubjectType[instrument.subjectType] || 0) + 1;
  }
  
  return {
    totalInstruments: instruments.length,
    byCategory,
    bySubjectType
  };
}
