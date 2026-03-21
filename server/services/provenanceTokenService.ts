import { v4 as uuidv4 } from 'uuid';

export type ProvenanceType = 'AUTHORSHIP' | 'PARTICIPATION' | 'WITNESS' | 'RESPONSIBILITY' | 'LEGEND';
export type SubjectType = 'ASSET' | 'IPO' | 'AGENCY' | 'HOUSE' | 'EVENT' | 'CHARTER' | 'SYNDICATE' | 'CONSORTIUM';
export type HolderType = 'PLAYER' | 'AGENCY' | 'NPC_FIRM' | 'HOUSE';
export type TokenRole = 'AUTHOR' | 'PARTICIPANT' | 'WITNESS' | 'RESPONSIBLE' | 'LEGENDARY';

export interface ProvenanceToken {
  id: string;
  type: ProvenanceType;
  subjectType: SubjectType;
  subjectId: string;
  holderType: HolderType;
  holderId: string;
  role: TokenRole;
  context: string;
  sourceEventId: string;
  timestamp: string;
  permanent: true;
}

export interface TokenIssuanceRequest {
  type: ProvenanceType;
  subjectType: SubjectType;
  subjectId: string;
  holderType: HolderType;
  holderId: string;
  role: TokenRole;
  context: string;
  sourceEventId: string;
}

export interface TokenQuery {
  holderId?: string;
  holderType?: HolderType;
  type?: ProvenanceType;
  subjectId?: string;
  subjectType?: SubjectType;
  role?: TokenRole;
}

export interface LegendTierInput {
  participationTokens: number;
  responsibilityTokens: number;
  recoveryCount: number;
  eraMultiplier: number;
  houseAlignmentConsistency: number;
}

const tokenRegistry: Map<string, ProvenanceToken> = new Map();
const holderIndex: Map<string, Set<string>> = new Map();
const subjectIndex: Map<string, Set<string>> = new Map();

let observationCallback: ((event: string, data: any) => void) | null = null;

export function setObservationCallback(cb: (event: string, data: any) => void): void {
  observationCallback = cb;
}

export function resetAll(): void {
  tokenRegistry.clear();
  holderIndex.clear();
  subjectIndex.clear();
}

function emitObservation(event: string, data: any): void {
  if (observationCallback) {
    observationCallback(event, data);
  }
}

export function issueToken(request: TokenIssuanceRequest, issuer: 'SYSTEM'): { success: boolean; token?: ProvenanceToken; error?: string } {
  if (issuer !== 'SYSTEM') {
    return { success: false, error: 'Only SYSTEM can issue provenance tokens' };
  }

  if (!request.sourceEventId) {
    return { success: false, error: 'Provenance tokens must originate from a Stenographer event' };
  }

  if (!request.type || !request.subjectType || !request.holderType || !request.role) {
    return { success: false, error: 'Missing required token fields' };
  }

  const token: ProvenanceToken = {
    id: uuidv4(),
    type: request.type,
    subjectType: request.subjectType,
    subjectId: request.subjectId,
    holderType: request.holderType,
    holderId: request.holderId,
    role: request.role,
    context: request.context,
    sourceEventId: request.sourceEventId,
    timestamp: new Date().toISOString(),
    permanent: true
  };

  tokenRegistry.set(token.id, token);

  if (!holderIndex.has(token.holderId)) {
    holderIndex.set(token.holderId, new Set());
  }
  holderIndex.get(token.holderId)!.add(token.id);

  if (!subjectIndex.has(token.subjectId)) {
    subjectIndex.set(token.subjectId, new Set());
  }
  subjectIndex.get(token.subjectId)!.add(token.id);

  emitObservation('PROVENANCE_TOKEN_ISSUED', {
    tokenId: token.id,
    type: token.type,
    holderId: token.holderId,
    role: token.role,
    context: token.context
  });

  return { success: true, token };
}

export function issueTokenAsNonSystem(request: TokenIssuanceRequest, issuer: string): { success: boolean; error: string } {
  return { success: false, error: `Role '${issuer}' cannot issue provenance tokens. Only SYSTEM can mint tokens.` };
}

export function getToken(tokenId: string): ProvenanceToken | undefined {
  return tokenRegistry.get(tokenId);
}

export function queryTokens(query: TokenQuery): ProvenanceToken[] {
  let results: ProvenanceToken[] = [];

  if (query.holderId && holderIndex.has(query.holderId)) {
    const tokenIds = holderIndex.get(query.holderId)!;
    results = Array.from(tokenIds).map(id => tokenRegistry.get(id)!);
  } else if (query.subjectId && subjectIndex.has(query.subjectId)) {
    const tokenIds = subjectIndex.get(query.subjectId)!;
    results = Array.from(tokenIds).map(id => tokenRegistry.get(id)!);
  } else {
    results = Array.from(tokenRegistry.values());
  }

  if (query.type) {
    results = results.filter(t => t.type === query.type);
  }
  if (query.holderType) {
    results = results.filter(t => t.holderType === query.holderType);
  }
  if (query.subjectType) {
    results = results.filter(t => t.subjectType === query.subjectType);
  }
  if (query.role) {
    results = results.filter(t => t.role === query.role);
  }
  if (query.holderId && !holderIndex.has(query.holderId)) {
    results = results.filter(t => t.holderId === query.holderId);
  }
  if (query.subjectId && !subjectIndex.has(query.subjectId)) {
    results = results.filter(t => t.subjectId === query.subjectId);
  }

  return results;
}

export function getHolderTokens(holderId: string): ProvenanceToken[] {
  return queryTokens({ holderId });
}

export function getSubjectTokens(subjectId: string): ProvenanceToken[] {
  return queryTokens({ subjectId });
}

export function transferToken(tokenId: string, newHolderId: string): { success: boolean; error: string } {
  return { success: false, error: 'Provenance tokens are non-transferable' };
}

export function deleteToken(tokenId: string): { success: boolean; error: string } {
  return { success: false, error: 'Provenance tokens are permanent and cannot be deleted' };
}

export function modifyToken(tokenId: string, updates: Partial<ProvenanceToken>): { success: boolean; error: string } {
  return { success: false, error: 'Provenance tokens are immutable and cannot be modified' };
}

export function getTokenPrice(tokenId: string): { success: boolean; error: string } {
  return { success: false, error: 'Provenance tokens have no price' };
}

export function setTokenPrice(tokenId: string, price: number): { success: boolean; error: string } {
  return { success: false, error: 'Provenance tokens cannot be priced' };
}

export function tradeToken(tokenId: string, buyerId: string, price: number): { success: boolean; error: string } {
  return { success: false, error: 'Provenance tokens cannot be traded' };
}

export function fractionalizeToken(tokenId: string, shares: number): { success: boolean; error: string } {
  return { success: false, error: 'Provenance tokens cannot be fractionalized' };
}

export function wrapToken(tokenId: string, wrapperId: string): { success: boolean; error: string } {
  return { success: false, error: 'Provenance tokens cannot be wrapped' };
}

export function indexToken(tokenId: string, indexId: string): { success: boolean; error: string } {
  return { success: false, error: 'Provenance tokens cannot be indexed' };
}

export function useAsCollateral(tokenId: string, loanId: string): { success: boolean; error: string } {
  return { success: false, error: 'Provenance tokens cannot be used as collateral' };
}

export function generateYield(tokenId: string): { success: boolean; error: string } {
  return { success: false, error: 'Provenance tokens do not yield' };
}

export function voteWithToken(tokenId: string, proposalId: string): { success: boolean; error: string } {
  return { success: false, error: 'Provenance tokens have no governance power' };
}

export function validateStructuralIsolation(): {
  affectsPricing: boolean;
  affectsWAV: boolean;
  affectsAVE: boolean;
  affectsTAW: boolean;
  affectsGovernance: boolean;
  canBeTraded: boolean;
  canBeFractionalized: boolean;
  canBeWrapped: boolean;
  canBeIndexed: boolean;
  canBeCollateralized: boolean;
  canYield: boolean;
} {
  return {
    affectsPricing: false,
    affectsWAV: false,
    affectsAVE: false,
    affectsTAW: false,
    affectsGovernance: false,
    canBeTraded: false,
    canBeFractionalized: false,
    canBeWrapped: false,
    canBeIndexed: false,
    canBeCollateralized: false,
    canYield: false
  };
}

export function issueAuthorshipToken(
  subjectType: SubjectType,
  subjectId: string,
  holderId: string,
  holderType: HolderType,
  context: string,
  sourceEventId: string
): { success: boolean; token?: ProvenanceToken; error?: string } {
  return issueToken({
    type: 'AUTHORSHIP',
    subjectType,
    subjectId,
    holderType,
    holderId,
    role: 'AUTHOR',
    context,
    sourceEventId
  }, 'SYSTEM');
}

export function issueParticipationToken(
  subjectType: SubjectType,
  subjectId: string,
  holderId: string,
  holderType: HolderType,
  context: string,
  sourceEventId: string
): { success: boolean; token?: ProvenanceToken; error?: string } {
  return issueToken({
    type: 'PARTICIPATION',
    subjectType,
    subjectId,
    holderType,
    holderId,
    role: 'PARTICIPANT',
    context,
    sourceEventId
  }, 'SYSTEM');
}

export function issueWitnessToken(
  subjectType: SubjectType,
  subjectId: string,
  holderId: string,
  holderType: HolderType,
  context: string,
  sourceEventId: string
): { success: boolean; token?: ProvenanceToken; error?: string } {
  return issueToken({
    type: 'WITNESS',
    subjectType,
    subjectId,
    holderType,
    holderId,
    role: 'WITNESS',
    context,
    sourceEventId
  }, 'SYSTEM');
}

export function issueResponsibilityToken(
  subjectType: SubjectType,
  subjectId: string,
  holderId: string,
  holderType: HolderType,
  context: string,
  sourceEventId: string
): { success: boolean; token?: ProvenanceToken; error?: string } {
  return issueToken({
    type: 'RESPONSIBILITY',
    subjectType,
    subjectId,
    holderType,
    holderId,
    role: 'RESPONSIBLE',
    context,
    sourceEventId
  }, 'SYSTEM');
}

export function issueLegendToken(
  subjectType: SubjectType,
  subjectId: string,
  holderId: string,
  holderType: HolderType,
  context: string,
  sourceEventId: string
): { success: boolean; token?: ProvenanceToken; error?: string } {
  return issueToken({
    type: 'LEGEND',
    subjectType,
    subjectId,
    holderType,
    holderId,
    role: 'LEGENDARY',
    context,
    sourceEventId
  }, 'SYSTEM');
}

export function issueIPOMandateTokens(
  ipoId: string,
  leadAgencyId: string,
  syndicateAgencyIds: string[],
  sourceEventId: string
): { success: boolean; tokens: ProvenanceToken[] } {
  const tokens: ProvenanceToken[] = [];

  const leadResult = issueParticipationToken(
    'IPO',
    ipoId,
    leadAgencyId,
    'AGENCY',
    'Lead underwriter on IPO mandate',
    sourceEventId
  );
  if (leadResult.success && leadResult.token) {
    tokens.push(leadResult.token);
  }

  for (const syndicateId of syndicateAgencyIds) {
    const syndicateResult = issueParticipationToken(
      'IPO',
      ipoId,
      syndicateId,
      'AGENCY',
      'Syndicate member on IPO mandate',
      sourceEventId
    );
    if (syndicateResult.success && syndicateResult.token) {
      tokens.push(syndicateResult.token);
    }
  }

  return { success: true, tokens };
}

export function issueIPOFailureTokens(
  ipoId: string,
  autopsyId: string,
  leadAgencyId: string,
  syndicateAgencyIds: string[],
  witnessAgencyIds: string[],
  sourceEventId: string
): { success: boolean; tokens: ProvenanceToken[] } {
  const tokens: ProvenanceToken[] = [];

  const leadResult = issueResponsibilityToken(
    'IPO',
    ipoId,
    leadAgencyId,
    'AGENCY',
    `Named in IPO failure autopsy ${autopsyId}`,
    sourceEventId
  );
  if (leadResult.success && leadResult.token) {
    tokens.push(leadResult.token);
  }

  for (const syndicateId of syndicateAgencyIds) {
    const syndicateResult = issueResponsibilityToken(
      'IPO',
      ipoId,
      syndicateId,
      'AGENCY',
      `Syndicate member in failed IPO, autopsy ${autopsyId}`,
      sourceEventId
    );
    if (syndicateResult.success && syndicateResult.token) {
      tokens.push(syndicateResult.token);
    }
  }

  for (const witnessId of witnessAgencyIds) {
    const witnessResult = issueWitnessToken(
      'IPO',
      ipoId,
      witnessId,
      'AGENCY',
      `Witnessed IPO failure, autopsy ${autopsyId}`,
      sourceEventId
    );
    if (witnessResult.success && witnessResult.token) {
      tokens.push(witnessResult.token);
    }
  }

  return { success: true, tokens };
}

export function issueCharterAuthorshipToken(
  charterId: string,
  charterType: 'PRODUCT' | 'IPO',
  authorId: string,
  authorType: HolderType,
  sourceEventId: string
): { success: boolean; token?: ProvenanceToken; error?: string } {
  return issueAuthorshipToken(
    'CHARTER',
    charterId,
    authorId,
    authorType,
    `Authored ${charterType} charter`,
    sourceEventId
  );
}

export function issueSyndicateDefectionToken(
  syndicateId: string,
  defectorId: string,
  defectorType: HolderType,
  sourceEventId: string
): { success: boolean; token?: ProvenanceToken; error?: string } {
  return issueResponsibilityToken(
    'SYNDICATE',
    syndicateId,
    defectorId,
    defectorType,
    'Defected from syndicate agreement',
    sourceEventId
  );
}

export function issueConsortiumParticipationToken(
  consortiumId: string,
  participantId: string,
  participantType: HolderType,
  sourceEventId: string
): { success: boolean; token?: ProvenanceToken; error?: string } {
  return issueParticipationToken(
    'CONSORTIUM',
    consortiumId,
    participantId,
    participantType,
    'Consortium participant',
    sourceEventId
  );
}

export function calculateLegendTier(holderId: string): {
  tier: number;
  tierName: string;
  participationScore: number;
  responsibilityPenalty: number;
  recoveryBonus: number;
} {
  const tokens = getHolderTokens(holderId);
  
  const participationTokens = tokens.filter(t => t.type === 'PARTICIPATION').length;
  const responsibilityTokens = tokens.filter(t => t.type === 'RESPONSIBILITY').length;
  const legendTokens = tokens.filter(t => t.type === 'LEGEND').length;
  const witnessTokens = tokens.filter(t => t.type === 'WITNESS').length;
  
  const participationScore = participationTokens * 10 + legendTokens * 50 + witnessTokens * 2;
  const responsibilityPenalty = responsibilityTokens * 15;
  
  const hasRecovery = responsibilityTokens > 0 && participationTokens > responsibilityTokens * 2;
  const recoveryBonus = hasRecovery ? 20 : 0;
  
  const netScore = Math.max(0, participationScore - responsibilityPenalty + recoveryBonus);
  
  let tier = 0;
  let tierName = 'Unknown';
  
  if (netScore >= 200) {
    tier = 5;
    tierName = 'Legendary';
  } else if (netScore >= 100) {
    tier = 4;
    tierName = 'Veteran';
  } else if (netScore >= 50) {
    tier = 3;
    tierName = 'Established';
  } else if (netScore >= 20) {
    tier = 2;
    tierName = 'Rising';
  } else if (netScore >= 5) {
    tier = 1;
    tierName = 'Novice';
  } else {
    tier = 0;
    tierName = 'Unknown';
  }
  
  emitObservation('PROVENANCE_LEGEND_TIER_CALCULATED', {
    holderId,
    tier,
    tierName,
    participationScore,
    responsibilityPenalty,
    recoveryBonus
  });

  return {
    tier,
    tierName,
    participationScore,
    responsibilityPenalty,
    recoveryBonus
  };
}

export function getTokenStats(): {
  totalTokens: number;
  byType: Record<ProvenanceType, number>;
  byRole: Record<TokenRole, number>;
  uniqueHolders: number;
  uniqueSubjects: number;
} {
  const tokens = Array.from(tokenRegistry.values());
  
  const byType: Record<ProvenanceType, number> = {
    'AUTHORSHIP': 0,
    'PARTICIPATION': 0,
    'WITNESS': 0,
    'RESPONSIBILITY': 0,
    'LEGEND': 0
  };
  
  const byRole: Record<TokenRole, number> = {
    'AUTHOR': 0,
    'PARTICIPANT': 0,
    'WITNESS': 0,
    'RESPONSIBLE': 0,
    'LEGENDARY': 0
  };
  
  for (const token of tokens) {
    byType[token.type]++;
    byRole[token.role]++;
  }
  
  return {
    totalTokens: tokens.length,
    byType,
    byRole,
    uniqueHolders: holderIndex.size,
    uniqueSubjects: subjectIndex.size
  };
}
