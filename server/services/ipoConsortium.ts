/**
 * PANEL PROFITS — IPO CONSORTIUM SERVICE
 * Module: services/ipoConsortium
 * 
 * Mega-deal structures (2-5 members), decision models,
 * failure blame propagation, and paralysis handling.
 */

import { record } from './observation/stenographer';
import {
  IPOCompetitionError,
  IPOCompetitionResult,
  Consortium,
  DecisionModel,
  Era,
  AssetClass,
  MAXIMUM_CONSORTIUM_SIZE,
  CONSORTIUM_FRICTION_THRESHOLD,
  consortiumRegistry,
  incrementConsortiumCounter,
  recordReputationImpact,
  getOrCreateCompetency,
} from './ipoCompetitionService';

// ========================================
// CONSORTIUM CREATION
// ========================================

export function createConsortium(
  mandateId: string,
  members: string[],
  capitalSplit: number[],
  decisionModel: DecisionModel,
  failureAllocation: number[]
): IPOCompetitionResult<Consortium> {
  if (members.length < 2) {
    return { success: false, error: IPOCompetitionError.INVALID_SYNDICATE_ALLOCATION };
  }
  
  if (members.length > MAXIMUM_CONSORTIUM_SIZE) {
    return { success: false, error: IPOCompetitionError.CONSORTIUM_SIZE_EXCEEDED };
  }
  
  if (members.length !== capitalSplit.length || members.length !== failureAllocation.length) {
    return { success: false, error: IPOCompetitionError.INVALID_SYNDICATE_ALLOCATION };
  }
  
  const capitalTotal = capitalSplit.reduce((sum, v) => sum + v, 0);
  if (Math.abs(capitalTotal - 100) > 0.01) {
    return { success: false, error: IPOCompetitionError.INVALID_SYNDICATE_ALLOCATION };
  }
  
  const failureTotal = failureAllocation.reduce((sum, v) => sum + v, 0);
  if (Math.abs(failureTotal - 100) > 0.01) {
    return { success: false, error: IPOCompetitionError.INVALID_SYNDICATE_ALLOCATION };
  }
  
  const consortium: Consortium = {
    id: `CONSORTIUM-${incrementConsortiumCounter()}`,
    mandateId,
    members,
    capitalSplit,
    decisionModel,
    failureAllocation,
    formed: true,
    paralyzed: false,
  };
  
  consortiumRegistry.set(consortium.id, consortium);
  
  record('IPO' as any, 'IPO_CONSORTIUM_FORMED' as any, JSON.stringify({
    consortiumId: consortium.id,
    mandateId,
    memberCount: members.length,
    decisionModel,
  }));
  
  return { success: true, data: consortium };
}

// ========================================
// DECISION MECHANICS
// ========================================

export interface ConsortiumVote {
  agencyId: string;
  vote: 'approve' | 'reject' | 'abstain';
  timestamp: Date;
}

export interface DecisionOutcome {
  passed: boolean;
  reason: string;
  paralyzed: boolean;
}

export function resolveConsortiumDecision(
  consortiumId: string,
  votes: ConsortiumVote[]
): DecisionOutcome {
  const consortium = consortiumRegistry.get(consortiumId);
  if (!consortium) {
    return { passed: false, reason: 'Consortium not found', paralyzed: false };
  }
  
  const approvals = votes.filter(v => v.vote === 'approve').length;
  const rejections = votes.filter(v => v.vote === 'reject').length;
  const abstentions = votes.filter(v => v.vote === 'abstain').length;
  const totalVotes = votes.length;
  
  switch (consortium.decisionModel) {
    case 'unanimous':
      if (rejections > 0) {
        return { passed: false, reason: 'Unanimous vote failed', paralyzed: true };
      }
      if (approvals === totalVotes) {
        return { passed: true, reason: 'Unanimous approval', paralyzed: false };
      }
      return { passed: false, reason: 'Not all members voted approve', paralyzed: abstentions > 0 };
      
    case 'majority':
      if (approvals > totalVotes / 2) {
        return { passed: true, reason: 'Majority approval', paralyzed: false };
      }
      if (rejections > totalVotes / 2) {
        return { passed: false, reason: 'Majority rejection', paralyzed: false };
      }
      return { passed: false, reason: 'No majority reached', paralyzed: true };
      
    case 'leader':
      const leaderVote = votes.find(v => v.agencyId === consortium.members[0]);
      if (!leaderVote) {
        return { passed: false, reason: 'Leader did not vote', paralyzed: true };
      }
      return {
        passed: leaderVote.vote === 'approve',
        reason: `Leader ${leaderVote.vote === 'approve' ? 'approved' : 'rejected'}`,
        paralyzed: false,
      };
      
    default:
      return { passed: false, reason: 'Unknown decision model', paralyzed: true };
  }
}

export function markConsortiumParalyzed(consortiumId: string): IPOCompetitionResult<Consortium> {
  const consortium = consortiumRegistry.get(consortiumId);
  if (!consortium) {
    return { success: false, error: IPOCompetitionError.MANDATE_NOT_FOUND };
  }
  
  consortium.paralyzed = true;
  consortiumRegistry.set(consortiumId, consortium);
  
  for (const memberId of consortium.members) {
    recordReputationImpact({
      agencyId: memberId,
      impactType: 'minor_hit',
      magnitude: 2,
      context: 'Consortium paralysis',
      era: null,
      assetClass: null,
      permanent: false,
      timestamp: new Date(),
    });
  }
  
  record('IPO' as any, 'IPO_CONSORTIUM_PARALYZED' as any, JSON.stringify({
    consortiumId,
    mandateId: consortium.mandateId,
    members: consortium.members,
  }));
  
  return { success: true, data: consortium };
}

// ========================================
// COORDINATION FRICTION
// ========================================

export function calculateCoordinationFriction(memberCount: number): number {
  if (memberCount <= CONSORTIUM_FRICTION_THRESHOLD) {
    return 0;
  }
  
  const excessMembers = memberCount - CONSORTIUM_FRICTION_THRESHOLD;
  return excessMembers * 0.1;
}

export function applyCoordinationPenalty(
  consortiumId: string,
  baseSuccessProbability: number
): number {
  const consortium = consortiumRegistry.get(consortiumId);
  if (!consortium) return baseSuccessProbability;
  
  const friction = calculateCoordinationFriction(consortium.members.length);
  return Math.max(0.1, baseSuccessProbability * (1 - friction));
}

// ========================================
// FAILURE BLAME PROPAGATION
// ========================================

export function propagateConsortiumFailure(
  consortiumId: string,
  totalBlameMagnitude: number,
  failedEra: Era | null,
  failedAssetClass: AssetClass | null
): void {
  const consortium = consortiumRegistry.get(consortiumId);
  if (!consortium) return;
  
  for (let i = 0; i < consortium.members.length; i++) {
    const memberId = consortium.members[i];
    const blameShare = consortium.failureAllocation[i];
    const memberBlame = (blameShare / 100) * totalBlameMagnitude;
    
    recordReputationImpact({
      agencyId: memberId,
      impactType: 'scar',
      magnitude: memberBlame,
      context: 'Consortium IPO failure',
      era: failedEra,
      assetClass: failedAssetClass,
      permanent: true,
      timestamp: new Date(),
    });
    
    if (failedEra) {
      const competency = getOrCreateCompetency(memberId);
      competency.eraScores[failedEra] = Math.max(0, competency.eraScores[failedEra] - memberBlame);
    }
  }
  
  record('IPO' as any, 'IPO_CONSORTIUM_FAILURE_BLAMED' as any, JSON.stringify({
    consortiumId,
    totalBlame: totalBlameMagnitude,
    members: consortium.members,
    allocation: consortium.failureAllocation,
  }));
}

// ========================================
// SUCCESS REWARD PROPAGATION
// ========================================

export function propagateConsortiumSuccess(
  consortiumId: string,
  totalRewardMagnitude: number,
  successEra: Era | null,
  successAssetClass: AssetClass | null
): void {
  const consortium = consortiumRegistry.get(consortiumId);
  if (!consortium) return;
  
  for (let i = 0; i < consortium.members.length; i++) {
    const memberId = consortium.members[i];
    const rewardShare = consortium.capitalSplit[i];
    const memberReward = (rewardShare / 100) * totalRewardMagnitude;
    
    recordReputationImpact({
      agencyId: memberId,
      impactType: 'surge',
      magnitude: memberReward,
      context: 'Consortium IPO success',
      era: successEra,
      assetClass: successAssetClass,
      permanent: true,
      timestamp: new Date(),
    });
    
    if (successEra) {
      const competency = getOrCreateCompetency(memberId);
      competency.eraScores[successEra] = Math.min(100, competency.eraScores[successEra] + memberReward);
    }
  }
  
  record('IPO' as any, 'IPO_CONSORTIUM_SUCCESS_REWARDED' as any, JSON.stringify({
    consortiumId,
    totalReward: totalRewardMagnitude,
    members: consortium.members,
    allocation: consortium.capitalSplit,
  }));
}

// ========================================
// MEGA-DEAL REQUIREMENTS
// ========================================

export interface MegaDealRequirement {
  requiredConsortium: boolean;
  minimumMembers: number;
  reason: string;
}

export function checkMegaDealRequirement(
  assetEra: Era,
  assetClass: AssetClass
): MegaDealRequirement {
  const goldenAgeTitan = assetEra === 'golden' && (assetClass === 'hero' || assetClass === 'team');
  const publisherLevel = assetClass === 'imprint';
  
  if (goldenAgeTitan) {
    return {
      requiredConsortium: true,
      minimumMembers: 3,
      reason: 'Golden Age titans require consortium',
    };
  }
  
  if (publisherLevel) {
    return {
      requiredConsortium: true,
      minimumMembers: 2,
      reason: 'Publisher-level IPOs require consortium',
    };
  }
  
  return {
    requiredConsortium: false,
    minimumMembers: 1,
    reason: 'No consortium requirement',
  };
}

// ========================================
// QUERY FUNCTIONS
// ========================================

export function getConsortiumForMandate(mandateId: string): Consortium | undefined {
  return Array.from(consortiumRegistry.values()).find(c => c.mandateId === mandateId);
}

export function getConsortiumsForAgency(agencyId: string): Consortium[] {
  return Array.from(consortiumRegistry.values()).filter(c => c.members.includes(agencyId));
}

export function isConsortiumParalyzed(consortiumId: string): boolean {
  const consortium = consortiumRegistry.get(consortiumId);
  return consortium?.paralyzed ?? false;
}

export function getConsortiumMemberCount(consortiumId: string): number {
  const consortium = consortiumRegistry.get(consortiumId);
  return consortium?.members.length ?? 0;
}
