/**
 * PANEL PROFITS — IPO SYNDICATE SERVICE
 * Module: services/ipoSyndicate
 * 
 * Syndicate formation, allocation math, defection penalties,
 * and abandonment flag management.
 */

import { record } from './observation/stenographer';
import {
  IPOCompetitionError,
  IPOCompetitionResult,
  Syndicate,
  SyndicateMember,
  SyndicateInvite,
  DefectionTiming,
  MINIMUM_LEAD_ALLOCATION,
  syndicateRegistry,
  incrementSyndicateCounter,
  recordReputationImpact,
  applyAbandonmentFlag,
  recordHouseBias,
  HouseId,
} from './ipoCompetitionService';

// ========================================
// INVITE REGISTRY
// ========================================

const inviteRegistry = new Map<string, SyndicateInvite>();
let inviteCounter = 0;

export function clearInviteRegistry(): void {
  inviteRegistry.clear();
  inviteCounter = 0;
}

// ========================================
// SYNDICATE CREATION
// ========================================

export function createSyndicate(
  mandateId: string,
  leadAgency: string
): IPOCompetitionResult<Syndicate> {
  const existing = Array.from(syndicateRegistry.values()).find(
    s => s.mandateId === mandateId
  );
  
  if (existing) {
    return { success: true, data: existing };
  }
  
  const syndicate: Syndicate = {
    id: `SYNDICATE-${incrementSyndicateCounter()}`,
    mandateId,
    leadAgency,
    members: [{
      agencyId: leadAgency,
      allocationPercent: 100,
      rewardShare: 100,
      blameShare: 100,
      vetoRights: true,
      isNpc: false,
      defected: false,
      defectedAt: null,
      defectionTiming: null,
    }],
    totalAllocation: 100,
    formed: false,
    formedAt: null,
  };
  
  syndicateRegistry.set(syndicate.id, syndicate);
  
  return { success: true, data: syndicate };
}

// ========================================
// INVITE MANAGEMENT
// ========================================

export function createInvite(
  mandateId: string,
  leadAgency: string,
  invitedAgency: string,
  allocationPercent: number,
  rewardShare: number,
  blameShare: number,
  vetoRights: boolean
): IPOCompetitionResult<SyndicateInvite> {
  const invite: SyndicateInvite = {
    id: `INVITE-${++inviteCounter}`,
    mandateId,
    leadAgency,
    invitedAgency,
    allocationPercent,
    rewardShare,
    blameShare,
    vetoRights,
    accepted: false,
    timestamp: new Date(),
  };
  
  inviteRegistry.set(invite.id, invite);
  
  return { success: true, data: invite };
}

export function acceptInvite(inviteId: string): IPOCompetitionResult<Syndicate> {
  const invite = inviteRegistry.get(inviteId);
  if (!invite) {
    return { success: false, error: IPOCompetitionError.MANDATE_NOT_FOUND };
  }
  
  invite.accepted = true;
  inviteRegistry.set(inviteId, invite);
  
  const syndicate = Array.from(syndicateRegistry.values()).find(
    s => s.mandateId === invite.mandateId
  );
  
  if (!syndicate) {
    return { success: false, error: IPOCompetitionError.MANDATE_NOT_FOUND };
  }
  
  const existingMember = syndicate.members.find(m => m.agencyId === invite.invitedAgency);
  if (existingMember) {
    return { success: true, data: syndicate };
  }
  
  const leadMember = syndicate.members.find(m => m.agencyId === syndicate.leadAgency);
  if (leadMember) {
    leadMember.allocationPercent -= invite.allocationPercent;
    leadMember.rewardShare -= invite.rewardShare;
    leadMember.blameShare -= invite.blameShare;
  }
  
  syndicate.members.push({
    agencyId: invite.invitedAgency,
    allocationPercent: invite.allocationPercent,
    rewardShare: invite.rewardShare,
    blameShare: invite.blameShare,
    vetoRights: invite.vetoRights,
    isNpc: false,
    defected: false,
    defectedAt: null,
    defectionTiming: null,
  });
  
  syndicateRegistry.set(syndicate.id, syndicate);
  
  return { success: true, data: syndicate };
}

// ========================================
// SYNDICATE VALIDATION
// ========================================

export function validateSyndicateAllocation(syndicate: Syndicate): IPOCompetitionResult<boolean> {
  const totalAllocation = syndicate.members.reduce((sum, m) => sum + m.allocationPercent, 0);
  
  if (Math.abs(totalAllocation - 100) > 0.01) {
    return { success: false, error: IPOCompetitionError.INVALID_SYNDICATE_ALLOCATION };
  }
  
  const leadMember = syndicate.members.find(m => m.agencyId === syndicate.leadAgency);
  if (!leadMember || leadMember.allocationPercent < MINIMUM_LEAD_ALLOCATION * 100) {
    return { success: false, error: IPOCompetitionError.LEAD_ALLOCATION_INSUFFICIENT };
  }
  
  return { success: true, data: true };
}

export function finalizeSyndicate(syndicateId: string): IPOCompetitionResult<Syndicate> {
  const syndicate = syndicateRegistry.get(syndicateId);
  if (!syndicate) {
    return { success: false, error: IPOCompetitionError.MANDATE_NOT_FOUND };
  }
  
  const validation = validateSyndicateAllocation(syndicate);
  if (!validation.success) {
    return { success: false, error: validation.error };
  }
  
  syndicate.formed = true;
  syndicate.formedAt = new Date();
  syndicate.totalAllocation = 100;
  
  syndicateRegistry.set(syndicateId, syndicate);
  
  record('IPO' as any, 'IPO_SYNDICATE_FORMED' as any, JSON.stringify({
    syndicateId: syndicate.id,
    mandateId: syndicate.mandateId,
    leadAgency: syndicate.leadAgency,
    memberCount: syndicate.members.length,
  }));
  
  return { success: true, data: syndicate };
}

// ========================================
// DEFECTION MECHANICS
// ========================================

export interface DefectionPenalty {
  capitalForfeit: boolean;
  reputationHit: 'minor' | 'moderate' | 'severe' | 'abandonment';
  npcDistrust: boolean;
}

export function getDefectionPenalty(timing: DefectionTiming): DefectionPenalty {
  switch (timing) {
    case 'pre_diligence':
      return { capitalForfeit: false, reputationHit: 'minor', npcDistrust: false };
    case 'during_diligence':
      return { capitalForfeit: true, reputationHit: 'moderate', npcDistrust: true };
    case 'during_stabilization':
      return { capitalForfeit: true, reputationHit: 'severe', npcDistrust: true };
    case 'during_failure':
      return { capitalForfeit: true, reputationHit: 'abandonment', npcDistrust: true };
    default:
      return { capitalForfeit: false, reputationHit: 'minor', npcDistrust: false };
  }
}

export function processSyndicateDefection(
  syndicateId: string,
  defectingAgencyId: string,
  timing: DefectionTiming
): IPOCompetitionResult<Syndicate> {
  const syndicate = syndicateRegistry.get(syndicateId);
  if (!syndicate) {
    return { success: false, error: IPOCompetitionError.MANDATE_NOT_FOUND };
  }
  
  if (defectingAgencyId === syndicate.leadAgency) {
    return { success: false, error: IPOCompetitionError.DEFECTION_FORBIDDEN };
  }
  
  const member = syndicate.members.find(m => m.agencyId === defectingAgencyId);
  if (!member) {
    return { success: false, error: IPOCompetitionError.MANDATE_NOT_FOUND };
  }
  
  member.defected = true;
  member.defectedAt = new Date();
  member.defectionTiming = timing;
  
  const penalty = getDefectionPenalty(timing);
  
  const magnitudeMap = { minor: 2, moderate: 5, severe: 10, abandonment: 20 };
  
  recordReputationImpact({
    agencyId: defectingAgencyId,
    impactType: penalty.reputationHit === 'abandonment' ? 'abandonment' : 'scar',
    magnitude: magnitudeMap[penalty.reputationHit],
    context: `Syndicate defection during ${timing}`,
    era: null,
    assetClass: null,
    permanent: true,
    timestamp: new Date(),
  });
  
  if (penalty.reputationHit === 'abandonment') {
    applyAbandonmentFlag(defectingAgencyId);
  }
  
  syndicateRegistry.set(syndicateId, syndicate);
  
  record('IPO' as any, 'IPO_SYNDICATE_DEFECTION' as any, JSON.stringify({
    syndicateId,
    defectingAgencyId,
    timing,
    penalty,
  }));
  
  return { success: true, data: syndicate };
}

// ========================================
// NPC SYNDICATE MEMBERS
// ========================================

export function addNpcMember(
  syndicateId: string,
  npcFirmId: string,
  allocationPercent: number,
  rewardShare: number,
  blameShare: number
): IPOCompetitionResult<Syndicate> {
  const syndicate = syndicateRegistry.get(syndicateId);
  if (!syndicate) {
    return { success: false, error: IPOCompetitionError.MANDATE_NOT_FOUND };
  }
  
  if (syndicate.formed) {
    return { success: false, error: IPOCompetitionError.INVALID_SYNDICATE_ALLOCATION };
  }
  
  const leadMember = syndicate.members.find(m => m.agencyId === syndicate.leadAgency);
  if (leadMember) {
    leadMember.allocationPercent -= allocationPercent;
    leadMember.rewardShare -= rewardShare;
    leadMember.blameShare -= blameShare;
  }
  
  syndicate.members.push({
    agencyId: npcFirmId,
    allocationPercent,
    rewardShare,
    blameShare,
    vetoRights: false,
    isNpc: true,
    defected: false,
    defectedAt: null,
    defectionTiming: null,
  });
  
  syndicateRegistry.set(syndicateId, syndicate);
  
  return { success: true, data: syndicate };
}

// ========================================
// BLAME PROPAGATION
// ========================================

export function propagateBlame(
  syndicateId: string,
  totalBlameMagnitude: number
): void {
  const syndicate = syndicateRegistry.get(syndicateId);
  if (!syndicate) return;
  
  for (const member of syndicate.members) {
    if (member.defected) continue;
    
    const memberBlame = (member.blameShare / 100) * totalBlameMagnitude;
    
    recordReputationImpact({
      agencyId: member.agencyId,
      impactType: 'scar',
      magnitude: memberBlame,
      context: 'IPO failure blame share',
      era: null,
      assetClass: null,
      permanent: true,
      timestamp: new Date(),
    });
  }
}

export function propagateReward(
  syndicateId: string,
  totalRewardMagnitude: number
): void {
  const syndicate = syndicateRegistry.get(syndicateId);
  if (!syndicate) return;
  
  for (const member of syndicate.members) {
    if (member.defected) continue;
    
    const memberReward = (member.rewardShare / 100) * totalRewardMagnitude;
    
    recordReputationImpact({
      agencyId: member.agencyId,
      impactType: 'surge',
      magnitude: memberReward,
      context: 'IPO success reward share',
      era: null,
      assetClass: null,
      permanent: true,
      timestamp: new Date(),
    });
  }
}

// ========================================
// QUERY FUNCTIONS
// ========================================

export function getSyndicateForMandate(mandateId: string): Syndicate | undefined {
  return Array.from(syndicateRegistry.values()).find(s => s.mandateId === mandateId);
}

export function getActiveMemberCount(syndicateId: string): number {
  const syndicate = syndicateRegistry.get(syndicateId);
  if (!syndicate) return 0;
  return syndicate.members.filter(m => !m.defected).length;
}

export function hasDefections(syndicateId: string): boolean {
  const syndicate = syndicateRegistry.get(syndicateId);
  if (!syndicate) return false;
  return syndicate.members.some(m => m.defected);
}

export function getInvitesForAgency(agencyId: string): SyndicateInvite[] {
  return Array.from(inviteRegistry.values()).filter(
    i => i.invitedAgency === agencyId
  );
}
