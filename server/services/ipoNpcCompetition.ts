/**
 * PANEL PROFITS — IPO NPC COMPETITION
 * Module: services/ipoNpcCompetition
 * 
 * NPC rivalry with memory, grudges, blacklists, consortium formation,
 * and aggression scaling.
 */

import { record } from './observation/stenographer';
import {
  IPOCompetitionError,
  IPOCompetitionResult,
  MandateBid,
  CompetencyEvidence,
  Era,
  AssetClass,
  HouseId,
  ReputationStake,
  bidRegistry,
  incrementBidCounter,
  getOrCreateCompetency,
} from './ipoCompetitionService';
import { submitBid, scoreBid } from './ipoMandateMarket';

// ========================================
// NPC FIRM TYPES
// ========================================

export interface NpcFirm {
  id: string;
  name: string;
  specialization: Era[];
  assetPreferences: AssetClass[];
  houseAlliances: HouseId[];
  aggressiveness: number;
  capitalPool: number;
  memory: NpcMemoryEntry[];
  blacklist: string[];
}

export interface NpcMemoryEntry {
  agencyId: string;
  event: 'betrayal' | 'partnership' | 'competition' | 'defection';
  sentiment: 'positive' | 'negative' | 'neutral';
  magnitude: number;
  timestamp: Date;
  context: string;
}

export interface NpcBidDecision {
  willBid: boolean;
  reason: string;
  capitalCommitment: number;
  aggressivenessModifier: number;
}

// ========================================
// NPC FIRM REGISTRY
// ========================================

const npcFirmRegistry = new Map<string, NpcFirm>();

export function clearNpcRegistry(): void {
  npcFirmRegistry.clear();
}

export function createNpcFirm(
  id: string,
  name: string,
  specialization: Era[],
  assetPreferences: AssetClass[],
  houseAlliances: HouseId[],
  aggressiveness: number,
  capitalPool: number
): NpcFirm {
  const firm: NpcFirm = {
    id,
    name,
    specialization,
    assetPreferences,
    houseAlliances,
    aggressiveness,
    capitalPool,
    memory: [],
    blacklist: [],
  };
  
  npcFirmRegistry.set(id, firm);
  return firm;
}

export function getNpcFirm(id: string): NpcFirm | undefined {
  return npcFirmRegistry.get(id);
}

export function getAllNpcFirms(): NpcFirm[] {
  return Array.from(npcFirmRegistry.values());
}

// ========================================
// NPC MEMORY SYSTEM
// ========================================

export function recordNpcMemory(
  npcFirmId: string,
  agencyId: string,
  event: 'betrayal' | 'partnership' | 'competition' | 'defection',
  sentiment: 'positive' | 'negative' | 'neutral',
  magnitude: number,
  context: string
): void {
  const firm = npcFirmRegistry.get(npcFirmId);
  if (!firm) return;
  
  firm.memory.push({
    agencyId,
    event,
    sentiment,
    magnitude,
    timestamp: new Date(),
    context,
  });
  
  if (event === 'betrayal' || event === 'defection') {
    if (!firm.blacklist.includes(agencyId)) {
      firm.blacklist.push(agencyId);
    }
  }
  
  npcFirmRegistry.set(npcFirmId, firm);
  
  record('IPO' as any, 'IPO_NPC_MEMORY_RECORDED' as any, JSON.stringify({
    npcFirmId,
    agencyId,
    event,
    sentiment,
    magnitude,
  }));
}

export function getNpcSentimentToward(npcFirmId: string, agencyId: string): number {
  const firm = npcFirmRegistry.get(npcFirmId);
  if (!firm) return 0;
  
  let sentiment = 0;
  for (const entry of firm.memory.filter(m => m.agencyId === agencyId)) {
    const modifier = entry.sentiment === 'positive' ? 1 : entry.sentiment === 'negative' ? -1 : 0;
    sentiment += modifier * entry.magnitude;
  }
  
  return Math.max(-100, Math.min(100, sentiment));
}

export function isAgencyBlacklistedByNpc(npcFirmId: string, agencyId: string): boolean {
  const firm = npcFirmRegistry.get(npcFirmId);
  if (!firm) return false;
  return firm.blacklist.includes(agencyId);
}

// ========================================
// AGGRESSION SCALING
// ========================================

export function calculateNpcAggression(
  npcFirmId: string,
  assetEra: Era,
  assetClass: AssetClass,
  competingAgencies: string[]
): number {
  const firm = npcFirmRegistry.get(npcFirmId);
  if (!firm) return 0;
  
  let aggression = firm.aggressiveness;
  
  if (firm.specialization.includes(assetEra)) {
    aggression += 20;
  }
  
  if (firm.assetPreferences.includes(assetClass)) {
    aggression += 15;
  }
  
  for (const agencyId of competingAgencies) {
    const sentiment = getNpcSentimentToward(npcFirmId, agencyId);
    if (sentiment < -50) {
      aggression += 10;
    }
  }
  
  const conservativeEras: Era[] = ['golden', 'silver'];
  if (conservativeEras.includes(assetEra)) {
    aggression += 15;
  }
  
  return Math.min(100, Math.max(0, aggression));
}

// ========================================
// NPC BID DECISIONS
// ========================================

export function decideNpcBid(
  npcFirmId: string,
  ipoCharterId: string,
  assetEra: Era,
  assetClass: AssetClass,
  attachedHouses: HouseId[],
  competingAgencies: string[],
  minimumCapital: number
): NpcBidDecision {
  const firm = npcFirmRegistry.get(npcFirmId);
  if (!firm) {
    return { willBid: false, reason: 'NPC firm not found', capitalCommitment: 0, aggressivenessModifier: 0 };
  }
  
  const aggression = calculateNpcAggression(npcFirmId, assetEra, assetClass, competingAgencies);
  
  if (aggression < 30) {
    return { willBid: false, reason: 'Low aggression', capitalCommitment: 0, aggressivenessModifier: aggression };
  }
  
  if (!firm.specialization.includes(assetEra) && aggression < 60) {
    return { willBid: false, reason: 'Era mismatch without high aggression', capitalCommitment: 0, aggressivenessModifier: aggression };
  }
  
  const houseOverlap = firm.houseAlliances.filter(h => attachedHouses.includes(h)).length;
  if (houseOverlap === 0 && aggression < 50) {
    return { willBid: false, reason: 'No house alignment', capitalCommitment: 0, aggressivenessModifier: aggression };
  }
  
  const capitalMultiplier = 1 + (aggression / 100);
  const capitalCommitment = Math.min(firm.capitalPool * 0.5, minimumCapital * capitalMultiplier);
  
  if (capitalCommitment < minimumCapital) {
    return { willBid: false, reason: 'Insufficient capital', capitalCommitment: 0, aggressivenessModifier: aggression };
  }
  
  return {
    willBid: true,
    reason: 'Favorable conditions',
    capitalCommitment,
    aggressivenessModifier: aggression,
  };
}

// ========================================
// NPC BID SUBMISSION
// ========================================

export function submitNpcBid(
  npcFirmId: string,
  ipoCharterId: string,
  capitalCommitment: number,
  assetEra: Era,
  assetClass: AssetClass,
  attachedHouses: HouseId[]
): IPOCompetitionResult<MandateBid> {
  const firm = npcFirmRegistry.get(npcFirmId);
  if (!firm) {
    return { success: false, error: IPOCompetitionError.INELIGIBLE_AGENCY };
  }
  
  const eraMatchScore = firm.specialization.includes(assetEra) ? 80 : 40;
  const houseOverlap = firm.houseAlliances.filter(h => attachedHouses.includes(h));
  
  const competencyEvidence: CompetencyEvidence = {
    eraMatchScore,
    assetClassHistory: [],
    houseRelationships: houseOverlap,
  };
  
  const reputationStake: ReputationStake = capitalCommitment > 100000 ? 'heavy' : 
    capitalCommitment > 50000 ? 'moderate' : 'light';
  
  const bid: MandateBid = {
    id: `BID-NPC-${incrementBidCounter()}`,
    agencyId: npcFirmId,
    ipoCharterId,
    capitalCommitment,
    reputationStake,
    proposedSyndicate: [],
    npcPartners: [],
    exclusivityRequest: false,
    competencyEvidence,
    timestamp: new Date(),
    status: 'pending',
  };
  
  bidRegistry.set(bid.id, bid);
  
  record('IPO' as any, 'IPO_NPC_COMPETITION' as any, JSON.stringify({
    bidId: bid.id,
    npcFirmId,
    ipoCharterId,
    capitalCommitment,
  }));
  
  return { success: true, data: bid };
}

// ========================================
// NPC CONSORTIUM FORMATION
// ========================================

export function formNpcConsortium(
  leadNpcId: string,
  partnerNpcIds: string[],
  ipoCharterId: string,
  totalCapital: number
): IPOCompetitionResult<MandateBid> {
  const leadFirm = npcFirmRegistry.get(leadNpcId);
  if (!leadFirm) {
    return { success: false, error: IPOCompetitionError.INELIGIBLE_AGENCY };
  }
  
  for (const partnerId of partnerNpcIds) {
    const partner = npcFirmRegistry.get(partnerId);
    if (!partner) {
      return { success: false, error: IPOCompetitionError.INELIGIBLE_AGENCY };
    }
  }
  
  const bid: MandateBid = {
    id: `BID-NPC-CONSORTIUM-${incrementBidCounter()}`,
    agencyId: leadNpcId,
    ipoCharterId,
    capitalCommitment: totalCapital,
    reputationStake: 'heavy',
    proposedSyndicate: [],
    npcPartners: partnerNpcIds,
    exclusivityRequest: true,
    competencyEvidence: {
      eraMatchScore: 75,
      assetClassHistory: [],
      houseRelationships: leadFirm.houseAlliances,
    },
    timestamp: new Date(),
    status: 'pending',
  };
  
  bidRegistry.set(bid.id, bid);
  
  record('IPO' as any, 'IPO_NPC_CONSORTIUM_FORMED' as any, JSON.stringify({
    bidId: bid.id,
    leadNpcId,
    partners: partnerNpcIds,
    ipoCharterId,
    totalCapital,
  }));
  
  return { success: true, data: bid };
}

// ========================================
// NPC PARTNERSHIP DECISIONS
// ========================================

export function willNpcPartner(
  npcFirmId: string,
  requestingAgencyId: string
): { willing: boolean; reason: string } {
  const firm = npcFirmRegistry.get(npcFirmId);
  if (!firm) {
    return { willing: false, reason: 'NPC firm not found' };
  }
  
  if (isAgencyBlacklistedByNpc(npcFirmId, requestingAgencyId)) {
    return { willing: false, reason: 'Agency is blacklisted' };
  }
  
  const sentiment = getNpcSentimentToward(npcFirmId, requestingAgencyId);
  if (sentiment < -30) {
    return { willing: false, reason: 'Negative sentiment history' };
  }
  
  return { willing: true, reason: 'Acceptable partner' };
}

// ========================================
// NPC POACHING
// ========================================

export function attemptNpcPoach(
  npcFirmId: string,
  targetAgencyId: string,
  currentMandateId: string,
  betterTerms: { capitalOffer: number; rewardShare: number }
): { success: boolean; reason: string } {
  const firm = npcFirmRegistry.get(npcFirmId);
  if (!firm) {
    return { success: false, reason: 'NPC firm not found' };
  }
  
  const random = Math.random();
  const poachProbability = 0.3 + (betterTerms.capitalOffer / 500000) * 0.3;
  
  if (random < poachProbability) {
    recordNpcMemory(
      npcFirmId,
      targetAgencyId,
      'competition',
      'positive',
      10,
      'Successful poach attempt'
    );
    
    record('IPO' as any, 'IPO_NPC_POACH_SUCCESS' as any, JSON.stringify({
      npcFirmId,
      targetAgencyId,
      mandateId: currentMandateId,
    }));
    
    return { success: true, reason: 'Poach successful' };
  }
  
  return { success: false, reason: 'Target declined' };
}

// ========================================
// INITIALIZE DEFAULT NPC FIRMS
// ========================================

export function initializeDefaultNpcFirms(): void {
  createNpcFirm(
    'NPC-LEGACY-CAPITAL',
    'Legacy Capital Partners',
    ['golden', 'silver'],
    ['hero', 'team'],
    ['veidt', 'dreiberg'],
    60,
    5000000
  );
  
  createNpcFirm(
    'NPC-MODERN-VENTURES',
    'Modern Ventures LLC',
    ['modern', 'indie'],
    ['technology', 'weapon'],
    ['osterman', 'blake'],
    75,
    3000000
  );
  
  createNpcFirm(
    'NPC-TITAN-HOLDINGS',
    'Titan Holdings Corp',
    ['golden', 'silver', 'bronze'],
    ['hero', 'team', 'location'],
    ['veidt', 'jupiter'],
    80,
    10000000
  );
  
  createNpcFirm(
    'NPC-INDIE-SYNDICATE',
    'Indie Syndicate Partners',
    ['indie', 'modern'],
    ['imprint', 'hero'],
    ['kovacs', 'blake'],
    50,
    1500000
  );
}
