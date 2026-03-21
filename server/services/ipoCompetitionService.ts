/**
 * PANEL PROFITS — IPO COMPETITION LAYER v1
 * Module: services/ipoCompetition
 * 
 * Core competition layer governing WHO gets to execute an IPO.
 * This is pure governance — no pricing, no equity minting, no WAV/AVE/TAW.
 * 
 * HARD GUARANTEES:
 * - Does NOT price assets
 * - Does NOT mint equity automatically
 * - Does NOT bypass IPO Charter governance
 * - Does NOT affect WAV / AVE / TAW
 * - DOES determine mandate ownership, syndication, and blame/reward
 */

import { record } from './observation/stenographer';
import {
  getRolePlane,
  isCLevelRole,
  RoleGovernanceError,
  Role,
} from './roleGovernanceService';

// ========================================
// TYPES & ENUMS
// ========================================

export type ReputationStake = 'light' | 'moderate' | 'heavy';
export type RelationshipEffort = 'light' | 'moderate' | 'heavy';
export type IPOLifecycleStage = 
  | 'scouting'
  | 'draft'
  | 'mandate_market'
  | 'awarded'
  | 'execution'
  | 'stabilization'
  | 'outcome'
  | 'autopsy';

export type MandateStatus = 
  | 'pending'
  | 'awarded'
  | 'challenged'
  | 'revoked'
  | 'expired';

export type DefectionTiming = 
  | 'pre_diligence'
  | 'during_diligence'
  | 'during_stabilization'
  | 'during_failure';

export type DecisionModel = 'unanimous' | 'majority' | 'leader';

export type Era = 'golden' | 'silver' | 'bronze' | 'modern' | 'indie';
export type AssetClass = 'hero' | 'team' | 'location' | 'technology' | 'weapon' | 'imprint';

export type HouseId = 
  | 'veidt'
  | 'blake'
  | 'dreiberg'
  | 'osterman'
  | 'jupiter'
  | 'kovacs';

// ========================================
// ERROR CODES (CANONICAL)
// ========================================

export const IPOCompetitionError = {
  CROSS_PLANE_VIOLATION: 'CROSS_PLANE_VIOLATION',
  INELIGIBLE_AGENCY: 'INELIGIBLE_AGENCY',
  INSUFFICIENT_CAPITAL: 'INSUFFICIENT_CAPITAL',
  COMPETENCY_MISMATCH: 'COMPETENCY_MISMATCH',
  BLACKLISTED_AGENCY: 'BLACKLISTED_AGENCY',
  BID_ALREADY_SUBMITTED: 'BID_ALREADY_SUBMITTED',
  MANDATE_NOT_FOUND: 'MANDATE_NOT_FOUND',
  EXCLUSIVITY_ACTIVE: 'EXCLUSIVITY_ACTIVE',
  COUNTER_BID_WINDOW_CLOSED: 'COUNTER_BID_WINDOW_CLOSED',
  INVALID_SYNDICATE_ALLOCATION: 'INVALID_SYNDICATE_ALLOCATION',
  LEAD_ALLOCATION_INSUFFICIENT: 'LEAD_ALLOCATION_INSUFFICIENT',
  DEFECTION_FORBIDDEN: 'DEFECTION_FORBIDDEN',
  CONSORTIUM_SIZE_EXCEEDED: 'CONSORTIUM_SIZE_EXCEEDED',
  CONSORTIUM_REQUIRED: 'CONSORTIUM_REQUIRED',
  SENIOR_PARTNER_CANNOT_BID: 'SENIOR_PARTNER_CANNOT_BID',
  CHARTER_NOT_APPROVED: 'CHARTER_NOT_APPROVED',
  NPC_BLACKLIST_CONFLICT: 'NPC_BLACKLIST_CONFLICT',
} as const;

export type IPOCompetitionErrorCode = typeof IPOCompetitionError[keyof typeof IPOCompetitionError];

// ========================================
// INTERFACES — CORE MODELS
// ========================================

export interface IPOScout {
  id: string;
  assetId: string;
  scoutingAgency: string;
  capitalAtRisk: number;
  relationshipEffort: RelationshipEffort;
  exclusiveWindowRequested: boolean;
  timestamp: Date;
}

export interface CompetencyEvidence {
  eraMatchScore: number;
  assetClassHistory: IPOOutcome[];
  houseRelationships: HouseId[];
}

export interface MandateBid {
  id: string;
  agencyId: string;
  ipoCharterId: string;
  capitalCommitment: number;
  reputationStake: ReputationStake;
  proposedSyndicate: string[];
  npcPartners: string[];
  exclusivityRequest: boolean;
  competencyEvidence: CompetencyEvidence;
  timestamp: Date;
  status: 'pending' | 'won' | 'lost' | 'withdrawn';
}

export interface MandateAward {
  id: string;
  ipoCharterId: string;
  winningAgencyId: string;
  winningBidId: string;
  exclusivityGranted: boolean;
  exclusivityExpiry: Date | null;
  counterBidWindowEnd: Date;
  status: MandateStatus;
  awardedAt: Date;
}

export interface SyndicateInvite {
  id: string;
  mandateId: string;
  leadAgency: string;
  invitedAgency: string;
  allocationPercent: number;
  rewardShare: number;
  blameShare: number;
  vetoRights: boolean;
  accepted: boolean;
  timestamp: Date;
}

export interface Syndicate {
  id: string;
  mandateId: string;
  leadAgency: string;
  members: SyndicateMember[];
  totalAllocation: number;
  formed: boolean;
  formedAt: Date | null;
}

export interface SyndicateMember {
  agencyId: string;
  allocationPercent: number;
  rewardShare: number;
  blameShare: number;
  vetoRights: boolean;
  isNpc: boolean;
  defected: boolean;
  defectedAt: Date | null;
  defectionTiming: DefectionTiming | null;
}

export interface Consortium {
  id: string;
  mandateId: string;
  members: string[];
  capitalSplit: number[];
  decisionModel: DecisionModel;
  failureAllocation: number[];
  formed: boolean;
  paralyzed: boolean;
}

export interface IPOOutcome {
  ipoCharterId: string;
  success: boolean;
  leadAgency: string;
  syndicate: string[];
  capitalLost: number;
  reputationDelta: number;
  timestamp: Date;
}

export interface ReputationImpact {
  agencyId: string;
  impactType: 'surge' | 'scar' | 'minor_hit' | 'abandonment';
  magnitude: number;
  context: string;
  era: Era | null;
  assetClass: AssetClass | null;
  permanent: boolean;
  timestamp: Date;
}

export interface AgencyCompetency {
  agencyId: string;
  eraScores: Record<Era, number>;
  assetClassScores: Record<AssetClass, number>;
  successfulIPOs: number;
  failedIPOs: number;
  parkedIPOs: number;
  forbiddenAttempts: number;
  abandonmentFlags: number;
  legendTier: string | null;
}

export interface HouseBiasDelta {
  houseId: HouseId;
  agencyId: string;
  deltaType: 'trust' | 'distrust' | 'neutral';
  magnitude: number;
  reason: string;
  timestamp: Date;
}

export interface IPOCompetitionResult<T> {
  success: boolean;
  data?: T;
  error?: IPOCompetitionErrorCode;
}

// ========================================
// SELECTION WEIGHTS (LOCKED)
// ========================================

export const SELECTION_WEIGHTS = {
  capitalCommitment: 0.20,
  eraAssetCompetence: 0.25,
  houseAlignment: 0.20,
  trackRecord: 0.20,
  npcPartnerQuality: 0.15,
} as const;

export const MINIMUM_LEAD_ALLOCATION = 0.40;
export const MAXIMUM_CONSORTIUM_SIZE = 5;
export const CONSORTIUM_FRICTION_THRESHOLD = 3;
export const COUNTER_BID_WINDOW_HOURS = 72;
export const EXCLUSIVITY_WINDOW_HOURS = 168;

// ========================================
// REGISTRIES (IN-MEMORY)
// ========================================

const scoutRegistry = new Map<string, IPOScout>();
const bidRegistry = new Map<string, MandateBid>();
const awardRegistry = new Map<string, MandateAward>();
const syndicateRegistry = new Map<string, Syndicate>();
const consortiumRegistry = new Map<string, Consortium>();
const competencyRegistry = new Map<string, AgencyCompetency>();
const reputationImpactLog: ReputationImpact[] = [];
const houseBiasLog: HouseBiasDelta[] = [];

let scoutCounter = 0;
let bidCounter = 0;
let awardCounter = 0;
let syndicateCounter = 0;
let consortiumCounter = 0;

// ========================================
// TEST UTILITIES
// ========================================

export function clearIPOCompetitionRegistries(): void {
  scoutRegistry.clear();
  bidRegistry.clear();
  awardRegistry.clear();
  syndicateRegistry.clear();
  consortiumRegistry.clear();
  competencyRegistry.clear();
  reputationImpactLog.length = 0;
  houseBiasLog.length = 0;
  scoutCounter = 0;
  bidCounter = 0;
  awardCounter = 0;
  syndicateCounter = 0;
  consortiumCounter = 0;
}

// ========================================
// ROLE ENFORCEMENT
// ========================================

export function validateRoleForBidding(role: Role): IPOCompetitionResult<boolean> {
  const plane = getRolePlane(role);
  
  if (role === 'senior_partner') {
    return { success: false, error: IPOCompetitionError.SENIOR_PARTNER_CANNOT_BID };
  }
  
  if (isCLevelRole(role)) {
    return { success: false, error: IPOCompetitionError.CROSS_PLANE_VIOLATION };
  }
  
  if (role !== 'agency_owner') {
    return { success: false, error: IPOCompetitionError.INELIGIBLE_AGENCY };
  }
  
  return { success: true, data: true };
}

// ========================================
// SCOUTING
// ========================================

export function createScout(
  assetId: string,
  agencyId: string,
  capitalAtRisk: number,
  relationshipEffort: RelationshipEffort,
  exclusiveWindowRequested: boolean
): IPOCompetitionResult<IPOScout> {
  const existingScout = Array.from(scoutRegistry.values()).find(
    s => s.assetId === assetId && s.scoutingAgency === agencyId
  );
  
  if (existingScout) {
    return { success: true, data: existingScout };
  }
  
  const scout: IPOScout = {
    id: `SCOUT-${++scoutCounter}`,
    assetId,
    scoutingAgency: agencyId,
    capitalAtRisk,
    relationshipEffort,
    exclusiveWindowRequested,
    timestamp: new Date(),
  };
  
  scoutRegistry.set(scout.id, scout);
  
  record('IPO' as any, 'IPO_SCOUTING_INITIATED' as any, JSON.stringify({
    scoutId: scout.id,
    assetId,
    agencyId,
    capitalAtRisk,
  }));
  
  return { success: true, data: scout };
}

export function getScoutsForAsset(assetId: string): IPOScout[] {
  return Array.from(scoutRegistry.values()).filter(s => s.assetId === assetId);
}

export function getScoutsByAgency(agencyId: string): IPOScout[] {
  return Array.from(scoutRegistry.values()).filter(s => s.scoutingAgency === agencyId);
}

// ========================================
// AGENCY COMPETENCY
// ========================================

export function getOrCreateCompetency(agencyId: string): AgencyCompetency {
  let competency = competencyRegistry.get(agencyId);
  if (!competency) {
    competency = {
      agencyId,
      eraScores: { golden: 0, silver: 0, bronze: 0, modern: 50, indie: 50 },
      assetClassScores: { hero: 50, team: 50, location: 50, technology: 50, weapon: 50, imprint: 50 },
      successfulIPOs: 0,
      failedIPOs: 0,
      parkedIPOs: 0,
      forbiddenAttempts: 0,
      abandonmentFlags: 0,
      legendTier: null,
    };
    competencyRegistry.set(agencyId, competency);
  }
  return competency;
}

export function checkEraCompetency(agencyId: string, requiredEra: Era, threshold: number): boolean {
  const competency = getOrCreateCompetency(agencyId);
  return competency.eraScores[requiredEra] >= threshold;
}

export function updateCompetencyOnSuccess(agencyId: string, era: Era, assetClass: AssetClass): void {
  const competency = getOrCreateCompetency(agencyId);
  competency.eraScores[era] = Math.min(100, competency.eraScores[era] + 10);
  competency.assetClassScores[assetClass] = Math.min(100, competency.assetClassScores[assetClass] + 10);
  competency.successfulIPOs++;
  competencyRegistry.set(agencyId, competency);
}

export function updateCompetencyOnFailure(agencyId: string, era: Era, assetClass: AssetClass): void {
  const competency = getOrCreateCompetency(agencyId);
  competency.eraScores[era] = Math.max(0, competency.eraScores[era] - 5);
  competency.assetClassScores[assetClass] = Math.max(0, competency.assetClassScores[assetClass] - 5);
  competency.failedIPOs++;
  competencyRegistry.set(agencyId, competency);
}

export function applyAbandonmentFlag(agencyId: string): void {
  const competency = getOrCreateCompetency(agencyId);
  competency.abandonmentFlags++;
  competencyRegistry.set(agencyId, competency);
  
  recordReputationImpact({
    agencyId,
    impactType: 'abandonment',
    magnitude: 1,
    context: 'Syndicate abandonment during failure',
    era: null,
    assetClass: null,
    permanent: true,
    timestamp: new Date(),
  });
}

// ========================================
// REPUTATION TRACKING
// ========================================

export function recordReputationImpact(impact: ReputationImpact): void {
  reputationImpactLog.push(impact);
  
  record('IPO' as any, 'IPO_REPUTATION_IMPACT' as any, JSON.stringify({
    agencyId: impact.agencyId,
    impactType: impact.impactType,
    magnitude: impact.magnitude,
    context: impact.context,
  }));
}

export function getReputationHistory(agencyId: string): ReputationImpact[] {
  return reputationImpactLog.filter(r => r.agencyId === agencyId);
}

export function hasAbandonmentFlag(agencyId: string): boolean {
  const competency = getOrCreateCompetency(agencyId);
  return competency.abandonmentFlags > 0;
}

// ========================================
// HOUSE BIAS
// ========================================

export function recordHouseBias(delta: HouseBiasDelta): void {
  houseBiasLog.push(delta);
  
  record('IPO' as any, 'IPO_HOUSE_BIAS_DELTA' as any, JSON.stringify({
    houseId: delta.houseId,
    agencyId: delta.agencyId,
    deltaType: delta.deltaType,
    magnitude: delta.magnitude,
    reason: delta.reason,
  }));
}

export function getHouseBiasForAgency(agencyId: string): HouseBiasDelta[] {
  return houseBiasLog.filter(h => h.agencyId === agencyId);
}

export function calculateHouseTrust(agencyId: string, houseId: HouseId): number {
  const deltas = houseBiasLog.filter(h => h.agencyId === agencyId && h.houseId === houseId);
  let trust = 50;
  for (const delta of deltas) {
    if (delta.deltaType === 'trust') {
      trust = Math.min(100, trust + delta.magnitude);
    } else if (delta.deltaType === 'distrust') {
      trust = Math.max(0, trust - delta.magnitude);
    }
  }
  return trust;
}

// ========================================
// QUERY FUNCTIONS
// ========================================

export function getAllScouts(): IPOScout[] {
  return Array.from(scoutRegistry.values());
}

export function getAllBids(): MandateBid[] {
  return Array.from(bidRegistry.values());
}

export function getBidsForCharter(charterId: string): MandateBid[] {
  return Array.from(bidRegistry.values()).filter(b => b.ipoCharterId === charterId);
}

export function getAllAwards(): MandateAward[] {
  return Array.from(awardRegistry.values());
}

export function getAwardForCharter(charterId: string): MandateAward | undefined {
  return Array.from(awardRegistry.values()).find(a => a.ipoCharterId === charterId);
}

export function getAllSyndicates(): Syndicate[] {
  return Array.from(syndicateRegistry.values());
}

export function getAllConsortia(): Consortium[] {
  return Array.from(consortiumRegistry.values());
}

export function getAgencyCompetency(agencyId: string): AgencyCompetency | undefined {
  return competencyRegistry.get(agencyId);
}

// ========================================
// EXPORTS FOR SUB-MODULES
// ========================================

export {
  scoutRegistry,
  bidRegistry,
  awardRegistry,
  syndicateRegistry,
  consortiumRegistry,
  competencyRegistry,
  reputationImpactLog,
  houseBiasLog,
};

export function incrementBidCounter(): number {
  return ++bidCounter;
}

export function incrementAwardCounter(): number {
  return ++awardCounter;
}

export function incrementSyndicateCounter(): number {
  return ++syndicateCounter;
}

export function incrementConsortiumCounter(): number {
  return ++consortiumCounter;
}
