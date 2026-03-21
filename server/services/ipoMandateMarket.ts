/**
 * PANEL PROFITS — IPO MANDATE MARKET
 * Module: services/ipoMandateMarket
 * 
 * Bake-off mechanics, eligibility gates, weighted probabilistic selection,
 * exclusivity enforcement, and counter-bid handling.
 */

import { record } from './observation/stenographer';
import {
  IPOCompetitionError,
  IPOCompetitionResult,
  MandateBid,
  MandateAward,
  CompetencyEvidence,
  ReputationStake,
  Era,
  AssetClass,
  HouseId,
  SELECTION_WEIGHTS,
  COUNTER_BID_WINDOW_HOURS,
  EXCLUSIVITY_WINDOW_HOURS,
  bidRegistry,
  awardRegistry,
  incrementBidCounter,
  incrementAwardCounter,
  getOrCreateCompetency,
  checkEraCompetency,
  calculateHouseTrust,
  recordReputationImpact,
  recordHouseBias,
  hasAbandonmentFlag,
} from './ipoCompetitionService';

// ========================================
// BLACKLIST REGISTRY
// ========================================

const blacklistRegistry = new Map<string, Set<string>>();

export function addToBlacklist(houseId: HouseId, agencyId: string): void {
  if (!blacklistRegistry.has(houseId)) {
    blacklistRegistry.set(houseId, new Set());
  }
  blacklistRegistry.get(houseId)!.add(agencyId);
}

export function isBlacklisted(houseId: HouseId, agencyId: string): boolean {
  return blacklistRegistry.get(houseId)?.has(agencyId) ?? false;
}

export function clearBlacklist(): void {
  blacklistRegistry.clear();
}

// ========================================
// ELIGIBILITY CHECKS
// ========================================

export interface EligibilityCheck {
  eligible: boolean;
  reasons: string[];
}

export function checkEligibility(
  agencyId: string,
  requiredEra: Era,
  eraThreshold: number,
  minimumCapital: number,
  availableCapital: number,
  attachedHouses: HouseId[]
): EligibilityCheck {
  const reasons: string[] = [];
  
  if (!checkEraCompetency(agencyId, requiredEra, eraThreshold)) {
    reasons.push(`Era competency (${requiredEra}) below threshold ${eraThreshold}`);
  }
  
  if (availableCapital < minimumCapital) {
    reasons.push(`Insufficient capital: ${availableCapital} < ${minimumCapital}`);
  }
  
  for (const houseId of attachedHouses) {
    if (isBlacklisted(houseId, agencyId)) {
      reasons.push(`Blacklisted by House ${houseId}`);
    }
  }
  
  if (hasAbandonmentFlag(agencyId)) {
    reasons.push('Agency has abandonment flag(s)');
  }
  
  return {
    eligible: reasons.length === 0,
    reasons,
  };
}

// ========================================
// BID SUBMISSION
// ========================================

export function submitBid(
  agencyId: string,
  ipoCharterId: string,
  capitalCommitment: number,
  reputationStake: ReputationStake,
  proposedSyndicate: string[],
  npcPartners: string[],
  exclusivityRequest: boolean,
  competencyEvidence: CompetencyEvidence
): IPOCompetitionResult<MandateBid> {
  const existingBid = Array.from(bidRegistry.values()).find(
    b => b.ipoCharterId === ipoCharterId && b.agencyId === agencyId && b.status === 'pending'
  );
  
  if (existingBid) {
    return { success: false, error: IPOCompetitionError.BID_ALREADY_SUBMITTED };
  }
  
  const existingAward = Array.from(awardRegistry.values()).find(
    a => a.ipoCharterId === ipoCharterId && a.status === 'awarded'
  );
  
  if (existingAward && existingAward.exclusivityGranted) {
    const now = new Date();
    if (existingAward.exclusivityExpiry && now < existingAward.exclusivityExpiry) {
      return { success: false, error: IPOCompetitionError.EXCLUSIVITY_ACTIVE };
    }
  }
  
  const syndicateSet = new Set(proposedSyndicate);
  if (syndicateSet.size !== proposedSyndicate.length) {
    return { success: false, error: IPOCompetitionError.INVALID_SYNDICATE_ALLOCATION };
  }
  
  const bid: MandateBid = {
    id: `BID-${incrementBidCounter()}`,
    agencyId,
    ipoCharterId,
    capitalCommitment,
    reputationStake,
    proposedSyndicate,
    npcPartners,
    exclusivityRequest,
    competencyEvidence,
    timestamp: new Date(),
    status: 'pending',
  };
  
  bidRegistry.set(bid.id, bid);
  
  record('IPO' as any, 'IPO_MANDATE_BID_SUBMITTED' as any, JSON.stringify({
    bidId: bid.id,
    agencyId,
    ipoCharterId,
    capitalCommitment,
    reputationStake,
    exclusivityRequest,
  }));
  
  return { success: true, data: bid };
}

// ========================================
// SELECTION ENGINE (WEIGHTED PROBABILISTIC)
// ========================================

export interface ScoredBid {
  bid: MandateBid;
  score: number;
  probability: number;
}

export function scoreBid(
  bid: MandateBid,
  requiredEra: Era,
  attachedHouses: HouseId[],
  maxCapital: number
): number {
  let score = 0;
  
  const capitalScore = maxCapital > 0 ? (bid.capitalCommitment / maxCapital) * 100 : 0;
  score += capitalScore * SELECTION_WEIGHTS.capitalCommitment;
  
  const competenceScore = bid.competencyEvidence.eraMatchScore;
  score += competenceScore * SELECTION_WEIGHTS.eraAssetCompetence;
  
  let houseAlignmentScore = 0;
  for (const houseId of attachedHouses) {
    if (bid.competencyEvidence.houseRelationships.includes(houseId)) {
      houseAlignmentScore += 100 / attachedHouses.length;
    }
  }
  score += houseAlignmentScore * SELECTION_WEIGHTS.houseAlignment;
  
  const competency = getOrCreateCompetency(bid.agencyId);
  const totalIPOs = competency.successfulIPOs + competency.failedIPOs;
  const trackRecordScore = totalIPOs > 0 
    ? (competency.successfulIPOs / totalIPOs) * 100 
    : 50;
  score += trackRecordScore * SELECTION_WEIGHTS.trackRecord;
  
  const npcQualityScore = Math.min(100, bid.npcPartners.length * 25);
  score += npcQualityScore * SELECTION_WEIGHTS.npcPartnerQuality;
  
  return score;
}

export function selectWinner(
  bids: MandateBid[],
  requiredEra: Era,
  attachedHouses: HouseId[],
  seed?: number
): ScoredBid | null {
  if (bids.length === 0) return null;
  
  const maxCapital = Math.max(...bids.map(b => b.capitalCommitment));
  
  const scoredBids: ScoredBid[] = bids.map(bid => ({
    bid,
    score: scoreBid(bid, requiredEra, attachedHouses, maxCapital),
    probability: 0,
  }));
  
  const totalScore = scoredBids.reduce((sum, sb) => sum + sb.score, 0);
  
  if (totalScore === 0) {
    scoredBids.forEach(sb => sb.probability = 1 / scoredBids.length);
  } else {
    scoredBids.forEach(sb => sb.probability = sb.score / totalScore);
  }
  
  const random = seed !== undefined 
    ? seededRandom(seed) 
    : Math.random();
  
  let cumulative = 0;
  for (const scoredBid of scoredBids) {
    cumulative += scoredBid.probability;
    if (random <= cumulative) {
      return scoredBid;
    }
  }
  
  return scoredBids[scoredBids.length - 1];
}

function seededRandom(seed: number): number {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

// ========================================
// MANDATE AWARD
// ========================================

export function awardMandate(
  ipoCharterId: string,
  winningBidId: string,
  grantExclusivity: boolean
): IPOCompetitionResult<MandateAward> {
  const bid = bidRegistry.get(winningBidId);
  if (!bid) {
    return { success: false, error: IPOCompetitionError.MANDATE_NOT_FOUND };
  }
  
  const existingAward = Array.from(awardRegistry.values()).find(
    a => a.ipoCharterId === ipoCharterId && a.status === 'awarded'
  );
  
  if (existingAward) {
    existingAward.status = 'revoked';
    awardRegistry.set(existingAward.id, existingAward);
  }
  
  const now = new Date();
  const counterBidEnd = new Date(now.getTime() + COUNTER_BID_WINDOW_HOURS * 60 * 60 * 1000);
  const exclusivityEnd = grantExclusivity 
    ? new Date(now.getTime() + EXCLUSIVITY_WINDOW_HOURS * 60 * 60 * 1000)
    : null;
  
  const award: MandateAward = {
    id: `AWARD-${incrementAwardCounter()}`,
    ipoCharterId,
    winningAgencyId: bid.agencyId,
    winningBidId,
    exclusivityGranted: grantExclusivity,
    exclusivityExpiry: exclusivityEnd,
    counterBidWindowEnd: counterBidEnd,
    status: 'awarded',
    awardedAt: now,
  };
  
  awardRegistry.set(award.id, award);
  
  bid.status = 'won';
  bidRegistry.set(bid.id, bid);
  
  const losingBids = Array.from(bidRegistry.values()).filter(
    b => b.ipoCharterId === ipoCharterId && b.id !== winningBidId && b.status === 'pending'
  );
  for (const loser of losingBids) {
    loser.status = 'lost';
    bidRegistry.set(loser.id, loser);
  }
  
  record('IPO' as any, 'IPO_MANDATE_AWARDED' as any, JSON.stringify({
    awardId: award.id,
    ipoCharterId,
    winningAgencyId: bid.agencyId,
    exclusivityGranted: grantExclusivity,
  }));
  
  return { success: true, data: award };
}

// ========================================
// COUNTER-BID
// ========================================

export function submitCounterBid(
  agencyId: string,
  ipoCharterId: string,
  capitalCommitment: number,
  reputationStake: ReputationStake,
  proposedSyndicate: string[],
  npcPartners: string[],
  competencyEvidence: CompetencyEvidence
): IPOCompetitionResult<MandateBid> {
  const existingAward = Array.from(awardRegistry.values()).find(
    a => a.ipoCharterId === ipoCharterId && a.status === 'awarded'
  );
  
  if (!existingAward) {
    return submitBid(
      agencyId,
      ipoCharterId,
      capitalCommitment,
      reputationStake,
      proposedSyndicate,
      npcPartners,
      false,
      competencyEvidence
    );
  }
  
  const now = new Date();
  if (now > existingAward.counterBidWindowEnd) {
    return { success: false, error: IPOCompetitionError.COUNTER_BID_WINDOW_CLOSED };
  }
  
  if (existingAward.exclusivityGranted && existingAward.exclusivityExpiry && now < existingAward.exclusivityExpiry) {
    recordReputationImpact({
      agencyId,
      impactType: 'scar',
      magnitude: 5,
      context: 'Challenged exclusivity',
      era: null,
      assetClass: null,
      permanent: true,
      timestamp: now,
    });
    
    existingAward.status = 'challenged';
    awardRegistry.set(existingAward.id, existingAward);
    
    record('IPO' as any, 'IPO_MANDATE_CHALLENGED' as any, JSON.stringify({
      challengerId: agencyId,
      originalAwardId: existingAward.id,
      ipoCharterId,
    }));
  }
  
  return submitBid(
    agencyId,
    ipoCharterId,
    capitalCommitment,
    reputationStake,
    proposedSyndicate,
    npcPartners,
    false,
    competencyEvidence
  );
}

// ========================================
// MARKET INTERFERENCE
// ========================================

export interface InterferenceAction {
  type: 'timing_attack' | 'capital_starvation' | 'noise_generation' | 'house_lobbying';
  instigatorId: string;
  targetId: string;
  ipoCharterId: string;
  timestamp: Date;
}

const interferenceLog: InterferenceAction[] = [];

export function recordInterference(action: InterferenceAction): void {
  interferenceLog.push(action);
  
  record('IPO' as any, 'IPO_MARKET_INTERFERENCE' as any, JSON.stringify({
    type: action.type,
    instigatorId: action.instigatorId,
    targetId: action.targetId,
    ipoCharterId: action.ipoCharterId,
  }));
}

export function getInterferenceHistory(agencyId: string): InterferenceAction[] {
  return interferenceLog.filter(
    i => i.instigatorId === agencyId || i.targetId === agencyId
  );
}

export function clearInterferenceLog(): void {
  interferenceLog.length = 0;
}

// ========================================
// RUN SELECTION (FULL BAKE-OFF)
// ========================================

export function runMandateSelection(
  ipoCharterId: string,
  requiredEra: Era,
  attachedHouses: HouseId[],
  seed?: number
): IPOCompetitionResult<MandateAward> {
  const pendingBids = Array.from(bidRegistry.values()).filter(
    b => b.ipoCharterId === ipoCharterId && b.status === 'pending'
  );
  
  if (pendingBids.length === 0) {
    return { success: false, error: IPOCompetitionError.MANDATE_NOT_FOUND };
  }
  
  const winner = selectWinner(pendingBids, requiredEra, attachedHouses, seed);
  
  if (!winner) {
    return { success: false, error: IPOCompetitionError.MANDATE_NOT_FOUND };
  }
  
  const grantExclusivity = winner.bid.exclusivityRequest && winner.probability > 0.3;
  
  return awardMandate(ipoCharterId, winner.bid.id, grantExclusivity);
}

// ========================================
// QUERY HELPERS
// ========================================

export function getAwardStatus(ipoCharterId: string): MandateAward | undefined {
  return Array.from(awardRegistry.values()).find(
    a => a.ipoCharterId === ipoCharterId
  );
}

export function isCounterBidWindowOpen(ipoCharterId: string): boolean {
  const award = getAwardStatus(ipoCharterId);
  if (!award) return true;
  return new Date() < award.counterBidWindowEnd;
}

export function isExclusivityActive(ipoCharterId: string): boolean {
  const award = getAwardStatus(ipoCharterId);
  if (!award || !award.exclusivityGranted || !award.exclusivityExpiry) return false;
  return new Date() < award.exclusivityExpiry;
}
