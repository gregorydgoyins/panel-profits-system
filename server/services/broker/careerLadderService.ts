/**
 * CAREER LADDER SERVICE
 * 
 * 10-Tier Broker Career Progression System:
 * Paper Trader → Associate → Junior Broker → Broker → Analyst → Desk Lead → Senior Broker → Partner → C-Level → Principal
 * 
 * T0 (Paper Trader): Pre-career, builds paper resume of simulated trades. No pledge class.
 * T1 (Associate): Hired by firm, assigned to pledge class. Real stakes begin.
 * 
 * Each tier unlocks exactly one new risk dimension.
 * Promotion happens when the system believes the person understands the consequences of the tools they're asking for.
 */

import { v4 as uuidv4 } from 'uuid';

export type CareerTier = 
  | 'PAPER_TRADER'     // Tier 0 - Pre-career, builds paper resume
  | 'ASSOCIATE'        // Tier 1 - Hired by firm, gets pledge class
  | 'JUNIOR_BROKER'    // Tier 2
  | 'BROKER'           // Tier 3
  | 'ANALYST'          // Tier 4
  | 'DESK_LEAD'        // Tier 5
  | 'SENIOR_BROKER'    // Tier 6
  | 'PARTNER'          // Tier 7
  | 'C_LEVEL'          // Tier 8
  | 'PRINCIPAL';       // Tier 9

export interface CareerCapabilities {
  canViewMarkets: boolean;
  canExecuteTrades: boolean;
  canPaperTrade: boolean;
  canApplyToFirms: boolean;
  canManageClients: boolean;
  canUseBalanceSheet: boolean;
  canUseCommodityBuffers: boolean;
  canUseRepoFunding: boolean;
  canViewArbitrageSignals: boolean;
  canExecuteArbitrage: boolean;
  canCustomizeArbitrage: boolean;
  canUseBasicOptions: boolean;
  canUseAdvancedOptions: boolean;
  canUseCDS: boolean;
  canUseStructuredProducts: boolean;
  canManageTeam: boolean;
  canSetHousePolicy: boolean;
  canOverrideEmergency: boolean;
  maxLeverageMultiplier: number;
  maxCommodityBufferPercent: number;
  maxPositionSizePercent: number;
  marginDiscountPercent: number;
}

export interface PromotionCriteria {
  minDaysAtTier: number;
  minTradesCompleted: number;
  minCapitalDisciplineScore: number;
  minRiskJudgmentScore: number;
  minCrisisConduct: number;
  maxForcedUnwinds: number;
  maxMarginCalls: number;
  specialRequirements: string[];
}

export interface PledgeClass {
  id: string;
  cohortDate: Date;
  members: string[];
  firmId: string;
  status: 'ACTIVE' | 'GRADUATED' | 'DISSOLVED';
}

export interface PaperResume {
  totalPaperTrades: number;
  successfulTrades: number;
  failedTrades: number;
  assetClassPerformance: Record<string, { trades: number; winRate: number }>;
  createdAt: Date;
  lastTradeAt: Date;
}

export interface BrokerProfile {
  id: string;
  userId: string;
  displayName: string;
  tier: CareerTier;
  tierLevel: number;
  
  firmId?: string;
  pledgeClassId?: string;
  paperResume?: PaperResume;
  
  startDate: Date;
  promotedAt: Date;
  daysAtCurrentTier: number;
  
  totalTradesCompleted: number;
  successfulTradesPercent: number;
  
  forcedUnwinds: number;
  marginCalls: number;
  bailoutsReceived: number;
  
  capabilities: CareerCapabilities;
  
  scars: CareerScar[];
  achievements: string[];
  
  mentorId?: string;
  teamMembers: string[];
  
  createdAt: Date;
  updatedAt: Date;
}

export interface CareerScar {
  id: string;
  type: 'MARGIN_FAILURE' | 'CRISIS_MISCONDUCT' | 'ARBITRAGE_FAILURE' | 'OPTIONS_BLOWUP' | 'FORCED_UNWIND' | 'BAILOUT';
  severity: 'MINOR' | 'MODERATE' | 'SEVERE' | 'PERMANENT';
  description: string;
  impactOnReputation: number;
  decayRatePerDay: number;
  remainingImpact: number;
  appliedAt: Date;
  expiresAt?: Date;
}

export interface PromotionResult {
  success: boolean;
  fromTier: CareerTier;
  toTier: CareerTier;
  reason: string;
  newCapabilities: string[];
  timestamp: Date;
}

const TIER_LEVELS: Record<CareerTier, number> = {
  PAPER_TRADER: 0,
  ASSOCIATE: 1,
  JUNIOR_BROKER: 2,
  BROKER: 3,
  ANALYST: 4,
  DESK_LEAD: 5,
  SENIOR_BROKER: 6,
  PARTNER: 7,
  C_LEVEL: 8,
  PRINCIPAL: 9
};

const TIER_ORDER: CareerTier[] = [
  'PAPER_TRADER', 'ASSOCIATE', 'JUNIOR_BROKER', 'BROKER', 
  'ANALYST', 'DESK_LEAD', 'SENIOR_BROKER', 'PARTNER', 'C_LEVEL', 'PRINCIPAL'
];

const TIER_CAPABILITIES: Record<CareerTier, CareerCapabilities> = {
  PAPER_TRADER: {
    canViewMarkets: true,
    canExecuteTrades: false,
    canPaperTrade: true,
    canApplyToFirms: true,
    canManageClients: false,
    canUseBalanceSheet: false,
    canUseCommodityBuffers: false,
    canUseRepoFunding: false,
    canViewArbitrageSignals: false,
    canExecuteArbitrage: false,
    canCustomizeArbitrage: false,
    canUseBasicOptions: false,
    canUseAdvancedOptions: false,
    canUseCDS: false,
    canUseStructuredProducts: false,
    canManageTeam: false,
    canSetHousePolicy: false,
    canOverrideEmergency: false,
    maxLeverageMultiplier: 1.0,
    maxCommodityBufferPercent: 0,
    maxPositionSizePercent: 0,
    marginDiscountPercent: 0
  },
  ASSOCIATE: {
    canViewMarkets: true,
    canExecuteTrades: true,
    canPaperTrade: true,
    canApplyToFirms: false,
    canManageClients: false,
    canUseBalanceSheet: false,
    canUseCommodityBuffers: false,
    canUseRepoFunding: false,
    canViewArbitrageSignals: false,
    canExecuteArbitrage: false,
    canCustomizeArbitrage: false,
    canUseBasicOptions: false,
    canUseAdvancedOptions: false,
    canUseCDS: false,
    canUseStructuredProducts: false,
    canManageTeam: false,
    canSetHousePolicy: false,
    canOverrideEmergency: false,
    maxLeverageMultiplier: 1.0,
    maxCommodityBufferPercent: 0,
    maxPositionSizePercent: 5,
    marginDiscountPercent: 0
  },
  JUNIOR_BROKER: {
    canViewMarkets: true,
    canExecuteTrades: true,
    canPaperTrade: true,
    canApplyToFirms: false,
    canManageClients: true,
    canUseBalanceSheet: false,
    canUseCommodityBuffers: false,
    canUseRepoFunding: false,
    canViewArbitrageSignals: false,
    canExecuteArbitrage: false,
    canCustomizeArbitrage: false,
    canUseBasicOptions: false,
    canUseAdvancedOptions: false,
    canUseCDS: false,
    canUseStructuredProducts: false,
    canManageTeam: false,
    canSetHousePolicy: false,
    canOverrideEmergency: false,
    maxLeverageMultiplier: 1.0,
    maxCommodityBufferPercent: 0,
    maxPositionSizePercent: 10,
    marginDiscountPercent: 0
  },
  BROKER: {
    canViewMarkets: true,
    canExecuteTrades: true,
    canPaperTrade: true,
    canApplyToFirms: false,
    canManageClients: true,
    canUseBalanceSheet: true,
    canUseCommodityBuffers: true,
    canUseRepoFunding: false,
    canViewArbitrageSignals: false,
    canExecuteArbitrage: false,
    canCustomizeArbitrage: false,
    canUseBasicOptions: false,
    canUseAdvancedOptions: false,
    canUseCDS: false,
    canUseStructuredProducts: false,
    canManageTeam: false,
    canSetHousePolicy: false,
    canOverrideEmergency: false,
    maxLeverageMultiplier: 1.5,
    maxCommodityBufferPercent: 5,
    maxPositionSizePercent: 15,
    marginDiscountPercent: 0
  },
  ANALYST: {
    canViewMarkets: true,
    canExecuteTrades: true,
    canPaperTrade: true,
    canApplyToFirms: false,
    canManageClients: true,
    canUseBalanceSheet: true,
    canUseCommodityBuffers: true,
    canUseRepoFunding: true,
    canViewArbitrageSignals: false,
    canExecuteArbitrage: false,
    canCustomizeArbitrage: false,
    canUseBasicOptions: true,
    canUseAdvancedOptions: false,
    canUseCDS: false,
    canUseStructuredProducts: false,
    canManageTeam: false,
    canSetHousePolicy: false,
    canOverrideEmergency: false,
    maxLeverageMultiplier: 2.0,
    maxCommodityBufferPercent: 10,
    maxPositionSizePercent: 20,
    marginDiscountPercent: 5
  },
  DESK_LEAD: {
    canViewMarkets: true,
    canExecuteTrades: true,
    canPaperTrade: true,
    canApplyToFirms: false,
    canManageClients: true,
    canUseBalanceSheet: true,
    canUseCommodityBuffers: true,
    canUseRepoFunding: true,
    canViewArbitrageSignals: true,
    canExecuteArbitrage: false,
    canCustomizeArbitrage: false,
    canUseBasicOptions: true,
    canUseAdvancedOptions: true,
    canUseCDS: true,
    canUseStructuredProducts: false,
    canManageTeam: true,
    canSetHousePolicy: false,
    canOverrideEmergency: false,
    maxLeverageMultiplier: 2.5,
    maxCommodityBufferPercent: 15,
    maxPositionSizePercent: 25,
    marginDiscountPercent: 10
  },
  SENIOR_BROKER: {
    canViewMarkets: true,
    canExecuteTrades: true,
    canPaperTrade: true,
    canApplyToFirms: false,
    canManageClients: true,
    canUseBalanceSheet: true,
    canUseCommodityBuffers: true,
    canUseRepoFunding: true,
    canViewArbitrageSignals: true,
    canExecuteArbitrage: true,
    canCustomizeArbitrage: false,
    canUseBasicOptions: true,
    canUseAdvancedOptions: true,
    canUseCDS: true,
    canUseStructuredProducts: true,
    canManageTeam: true,
    canSetHousePolicy: false,
    canOverrideEmergency: false,
    maxLeverageMultiplier: 3.0,
    maxCommodityBufferPercent: 20,
    maxPositionSizePercent: 30,
    marginDiscountPercent: 15
  },
  PARTNER: {
    canViewMarkets: true,
    canExecuteTrades: true,
    canPaperTrade: true,
    canApplyToFirms: false,
    canManageClients: true,
    canUseBalanceSheet: true,
    canUseCommodityBuffers: true,
    canUseRepoFunding: true,
    canViewArbitrageSignals: true,
    canExecuteArbitrage: true,
    canCustomizeArbitrage: true,
    canUseBasicOptions: true,
    canUseAdvancedOptions: true,
    canUseCDS: true,
    canUseStructuredProducts: true,
    canManageTeam: true,
    canSetHousePolicy: true,
    canOverrideEmergency: false,
    maxLeverageMultiplier: 4.0,
    maxCommodityBufferPercent: 25,
    maxPositionSizePercent: 40,
    marginDiscountPercent: 20
  },
  C_LEVEL: {
    canViewMarkets: true,
    canExecuteTrades: true,
    canPaperTrade: true,
    canApplyToFirms: false,
    canManageClients: true,
    canUseBalanceSheet: true,
    canUseCommodityBuffers: true,
    canUseRepoFunding: true,
    canViewArbitrageSignals: true,
    canExecuteArbitrage: true,
    canCustomizeArbitrage: true,
    canUseBasicOptions: true,
    canUseAdvancedOptions: true,
    canUseCDS: true,
    canUseStructuredProducts: true,
    canManageTeam: true,
    canSetHousePolicy: true,
    canOverrideEmergency: true,
    maxLeverageMultiplier: 5.0,
    maxCommodityBufferPercent: 30,
    maxPositionSizePercent: 50,
    marginDiscountPercent: 25
  },
  PRINCIPAL: {
    canViewMarkets: true,
    canExecuteTrades: true,
    canPaperTrade: true,
    canApplyToFirms: false,
    canManageClients: true,
    canUseBalanceSheet: true,
    canUseCommodityBuffers: true,
    canUseRepoFunding: true,
    canViewArbitrageSignals: true,
    canExecuteArbitrage: true,
    canCustomizeArbitrage: true,
    canUseBasicOptions: true,
    canUseAdvancedOptions: true,
    canUseCDS: true,
    canUseStructuredProducts: true,
    canManageTeam: true,
    canSetHousePolicy: true,
    canOverrideEmergency: true,
    maxLeverageMultiplier: 6.0,
    maxCommodityBufferPercent: 35,
    maxPositionSizePercent: 60,
    marginDiscountPercent: 30
  }
};

const PROMOTION_CRITERIA: Record<CareerTier, PromotionCriteria> = {
  PAPER_TRADER: {
    minDaysAtTier: 0,
    minTradesCompleted: 25,
    minCapitalDisciplineScore: 50,
    minRiskJudgmentScore: 0,
    minCrisisConduct: 0,
    maxForcedUnwinds: 0,
    maxMarginCalls: 0,
    specialRequirements: ['Paper resume reviewed by firm', 'Firm acceptance required']
  },
  ASSOCIATE: {
    minDaysAtTier: 7,
    minTradesCompleted: 50,
    minCapitalDisciplineScore: 60,
    minRiskJudgmentScore: 0,
    minCrisisConduct: 0,
    maxForcedUnwinds: 0,
    maxMarginCalls: 0,
    specialRequirements: ['Zero execution errors', 'Order lifecycle comprehension', 'Settlement basics']
  },
  JUNIOR_BROKER: {
    minDaysAtTier: 14,
    minTradesCompleted: 150,
    minCapitalDisciplineScore: 65,
    minRiskJudgmentScore: 50,
    minCrisisConduct: 0,
    maxForcedUnwinds: 0,
    maxMarginCalls: 1,
    specialRequirements: ['Clean inventory record', 'No forced corrections', 'Commission profitability']
  },
  BROKER: {
    minDaysAtTier: 30,
    minTradesCompleted: 300,
    minCapitalDisciplineScore: 70,
    minRiskJudgmentScore: 60,
    minCrisisConduct: 50,
    maxForcedUnwinds: 0,
    maxMarginCalls: 2,
    specialRequirements: ['Survived volatility shock', 'Correct buffer usage', 'No panic liquidation']
  },
  ANALYST: {
    minDaysAtTier: 45,
    minTradesCompleted: 500,
    minCapitalDisciplineScore: 75,
    minRiskJudgmentScore: 70,
    minCrisisConduct: 60,
    maxForcedUnwinds: 1,
    maxMarginCalls: 3,
    specialRequirements: ['Funding arbitrage competence', 'Basic options understanding', 'Risk-adjusted returns']
  },
  DESK_LEAD: {
    minDaysAtTier: 60,
    minTradesCompleted: 750,
    minCapitalDisciplineScore: 80,
    minRiskJudgmentScore: 75,
    minCrisisConduct: 70,
    maxForcedUnwinds: 1,
    maxMarginCalls: 4,
    specialRequirements: ['CDS competence', 'Advanced options structures', 'Team collaboration']
  },
  SENIOR_BROKER: {
    minDaysAtTier: 90,
    minTradesCompleted: 1000,
    minCapitalDisciplineScore: 85,
    minRiskJudgmentScore: 80,
    minCrisisConduct: 75,
    maxForcedUnwinds: 2,
    maxMarginCalls: 5,
    specialRequirements: ['Leadership demonstrated', 'Structured products mastery', 'Policy contribution']
  },
  PARTNER: {
    minDaysAtTier: 120,
    minTradesCompleted: 1500,
    minCapitalDisciplineScore: 90,
    minRiskJudgmentScore: 85,
    minCrisisConduct: 80,
    maxForcedUnwinds: 2,
    maxMarginCalls: 6,
    specialRequirements: ['House policy creation', 'Crisis leadership', 'Mentoring record']
  },
  C_LEVEL: {
    minDaysAtTier: 180,
    minTradesCompleted: 2000,
    minCapitalDisciplineScore: 92,
    minRiskJudgmentScore: 88,
    minCrisisConduct: 85,
    maxForcedUnwinds: 2,
    maxMarginCalls: 6,
    specialRequirements: ['Firm-wide impact', 'Strategic vision', 'Regulatory relationships']
  },
  PRINCIPAL: {
    minDaysAtTier: 0,
    minTradesCompleted: 0,
    minCapitalDisciplineScore: 0,
    minRiskJudgmentScore: 0,
    minCrisisConduct: 0,
    maxForcedUnwinds: 0,
    maxMarginCalls: 0,
    specialRequirements: ['Maximum tier reached']
  }
};

const brokerProfiles = new Map<string, BrokerProfile>();
const pledgeClasses = new Map<string, PledgeClass>();
const promotionHistory: PromotionResult[] = [];

export function createPaperTraderProfile(userId: string, displayName: string): BrokerProfile {
  const now = new Date();
  const profile: BrokerProfile = {
    id: `TRADER-${uuidv4().slice(0, 8).toUpperCase()}`,
    userId,
    displayName,
    tier: 'PAPER_TRADER',
    tierLevel: 0,
    startDate: now,
    promotedAt: now,
    daysAtCurrentTier: 0,
    totalTradesCompleted: 0,
    successfulTradesPercent: 0,
    forcedUnwinds: 0,
    marginCalls: 0,
    bailoutsReceived: 0,
    capabilities: { ...TIER_CAPABILITIES.PAPER_TRADER },
    paperResume: {
      totalPaperTrades: 0,
      successfulTrades: 0,
      failedTrades: 0,
      assetClassPerformance: {},
      createdAt: now,
      lastTradeAt: now
    },
    scars: [],
    achievements: [],
    teamMembers: [],
    createdAt: now,
    updatedAt: now
  };
  
  brokerProfiles.set(profile.id, profile);
  return profile;
}

export function createBrokerProfile(userId: string, displayName: string): BrokerProfile {
  return createPaperTraderProfile(userId, displayName);
}

export function recordPaperTrade(
  brokerId: string, 
  successful: boolean, 
  assetClass: string
): void {
  const profile = brokerProfiles.get(brokerId);
  if (!profile || !profile.paperResume) return;
  
  profile.paperResume.totalPaperTrades += 1;
  if (successful) {
    profile.paperResume.successfulTrades += 1;
  } else {
    profile.paperResume.failedTrades += 1;
  }
  profile.paperResume.lastTradeAt = new Date();
  
  if (!profile.paperResume.assetClassPerformance[assetClass]) {
    profile.paperResume.assetClassPerformance[assetClass] = { trades: 0, winRate: 0 };
  }
  const perf = profile.paperResume.assetClassPerformance[assetClass];
  const oldSuccessful = Math.round(perf.trades * perf.winRate);
  perf.trades += 1;
  perf.winRate = (oldSuccessful + (successful ? 1 : 0)) / perf.trades;
  
  profile.updatedAt = new Date();
}

export function createPledgeClass(firmId: string): PledgeClass {
  const now = new Date();
  const pledgeClass: PledgeClass = {
    id: `PLEDGE-${uuidv4().slice(0, 8).toUpperCase()}`,
    cohortDate: now,
    members: [],
    firmId,
    status: 'ACTIVE'
  };
  
  pledgeClasses.set(pledgeClass.id, pledgeClass);
  return pledgeClass;
}

export function assignToPledgeClass(brokerId: string, pledgeClassId: string): boolean {
  const profile = brokerProfiles.get(brokerId);
  const pledgeClass = pledgeClasses.get(pledgeClassId);
  
  if (!profile || !pledgeClass) return false;
  if (profile.tier !== 'ASSOCIATE') return false;
  
  profile.pledgeClassId = pledgeClassId;
  pledgeClass.members.push(brokerId);
  profile.updatedAt = new Date();
  
  return true;
}

export function getBrokerProfile(brokerId: string): BrokerProfile | null {
  return brokerProfiles.get(brokerId) || null;
}

export function getAllBrokerProfiles(): BrokerProfile[] {
  return Array.from(brokerProfiles.values());
}

export function getTierLevel(tier: CareerTier): number {
  return TIER_LEVELS[tier];
}

export function getNextTier(currentTier: CareerTier): CareerTier | null {
  const currentIndex = TIER_ORDER.indexOf(currentTier);
  if (currentIndex >= TIER_ORDER.length - 1) return null;
  return TIER_ORDER[currentIndex + 1];
}

export function getTierCapabilities(tier: CareerTier): CareerCapabilities {
  return { ...TIER_CAPABILITIES[tier] };
}

export function getPromotionCriteria(tier: CareerTier): PromotionCriteria {
  return { ...PROMOTION_CRITERIA[tier] };
}

export function checkPromotionEligibility(
  brokerId: string,
  capitalDisciplineScore: number,
  riskJudgmentScore: number,
  crisisConductScore: number
): { eligible: boolean; reasons: string[] } {
  const profile = brokerProfiles.get(brokerId);
  if (!profile) {
    return { eligible: false, reasons: ['Broker profile not found'] };
  }
  
  const nextTier = getNextTier(profile.tier);
  if (!nextTier) {
    return { eligible: false, reasons: ['Already at maximum tier (Principal)'] };
  }
  
  if (profile.tier === 'PAPER_TRADER') {
    if (!profile.firmId) {
      return { eligible: false, reasons: ['Must be accepted by a firm to become Associate'] };
    }
  }
  
  const criteria = PROMOTION_CRITERIA[profile.tier];
  const reasons: string[] = [];
  
  if (profile.daysAtCurrentTier < criteria.minDaysAtTier) {
    reasons.push(`Need ${criteria.minDaysAtTier - profile.daysAtCurrentTier} more days at current tier`);
  }
  
  const tradesCount = profile.tier === 'PAPER_TRADER' 
    ? profile.paperResume?.totalPaperTrades || 0 
    : profile.totalTradesCompleted;
    
  if (tradesCount < criteria.minTradesCompleted) {
    reasons.push(`Need ${criteria.minTradesCompleted - tradesCount} more trades`);
  }
  
  if (capitalDisciplineScore < criteria.minCapitalDisciplineScore) {
    reasons.push(`Capital Discipline score ${capitalDisciplineScore} below required ${criteria.minCapitalDisciplineScore}`);
  }
  
  if (riskJudgmentScore < criteria.minRiskJudgmentScore) {
    reasons.push(`Risk Judgment score ${riskJudgmentScore} below required ${criteria.minRiskJudgmentScore}`);
  }
  
  if (crisisConductScore < criteria.minCrisisConduct) {
    reasons.push(`Crisis Conduct score ${crisisConductScore} below required ${criteria.minCrisisConduct}`);
  }
  
  if (profile.forcedUnwinds > criteria.maxForcedUnwinds) {
    reasons.push(`Too many forced unwinds: ${profile.forcedUnwinds} (max ${criteria.maxForcedUnwinds})`);
  }
  
  if (profile.marginCalls > criteria.maxMarginCalls) {
    reasons.push(`Too many margin calls: ${profile.marginCalls} (max ${criteria.maxMarginCalls})`);
  }
  
  const activeSeverScars = profile.scars.filter(s => 
    s.severity === 'SEVERE' || s.severity === 'PERMANENT'
  );
  if (activeSeverScars.length > 0) {
    reasons.push(`Severe reputation scars blocking promotion: ${activeSeverScars.length}`);
  }
  
  return {
    eligible: reasons.length === 0,
    reasons
  };
}

export function promoteBroker(
  brokerId: string,
  capitalDisciplineScore: number,
  riskJudgmentScore: number,
  crisisConductScore: number
): PromotionResult {
  const profile = brokerProfiles.get(brokerId);
  if (!profile) {
    return {
      success: false,
      fromTier: 'PAPER_TRADER',
      toTier: 'PAPER_TRADER',
      reason: 'Broker profile not found',
      newCapabilities: [],
      timestamp: new Date()
    };
  }
  
  const eligibility = checkPromotionEligibility(brokerId, capitalDisciplineScore, riskJudgmentScore, crisisConductScore);
  if (!eligibility.eligible) {
    return {
      success: false,
      fromTier: profile.tier,
      toTier: profile.tier,
      reason: eligibility.reasons.join('; '),
      newCapabilities: [],
      timestamp: new Date()
    };
  }
  
  const fromTier = profile.tier;
  const toTier = getNextTier(fromTier)!;
  const oldCaps = TIER_CAPABILITIES[fromTier];
  const newCaps = TIER_CAPABILITIES[toTier];
  
  const newCapabilities: string[] = [];
  if (!oldCaps.canManageClients && newCaps.canManageClients) newCapabilities.push('Client Management');
  if (!oldCaps.canUseBalanceSheet && newCaps.canUseBalanceSheet) newCapabilities.push('Balance Sheet Access');
  if (!oldCaps.canUseCommodityBuffers && newCaps.canUseCommodityBuffers) newCapabilities.push('Commodity Buffers');
  if (!oldCaps.canUseRepoFunding && newCaps.canUseRepoFunding) newCapabilities.push('Repo Funding');
  if (!oldCaps.canViewArbitrageSignals && newCaps.canViewArbitrageSignals) newCapabilities.push('Arbitrage Signal Viewing');
  if (!oldCaps.canExecuteArbitrage && newCaps.canExecuteArbitrage) newCapabilities.push('Arbitrage Execution');
  if (!oldCaps.canCustomizeArbitrage && newCaps.canCustomizeArbitrage) newCapabilities.push('Custom Arbitrage');
  if (!oldCaps.canUseBasicOptions && newCaps.canUseBasicOptions) newCapabilities.push('Basic Options');
  if (!oldCaps.canUseAdvancedOptions && newCaps.canUseAdvancedOptions) newCapabilities.push('Advanced Options');
  if (!oldCaps.canUseCDS && newCaps.canUseCDS) newCapabilities.push('CDS Trading');
  if (!oldCaps.canUseStructuredProducts && newCaps.canUseStructuredProducts) newCapabilities.push('Structured Products');
  if (!oldCaps.canManageTeam && newCaps.canManageTeam) newCapabilities.push('Team Management');
  if (!oldCaps.canSetHousePolicy && newCaps.canSetHousePolicy) newCapabilities.push('House Policy');
  if (!oldCaps.canOverrideEmergency && newCaps.canOverrideEmergency) newCapabilities.push('Emergency Override');
  if (!oldCaps.canExecuteTrades && newCaps.canExecuteTrades) newCapabilities.push('Real Trade Execution');
  
  profile.tier = toTier;
  profile.tierLevel = TIER_LEVELS[toTier];
  profile.promotedAt = new Date();
  profile.daysAtCurrentTier = 0;
  profile.capabilities = { ...newCaps };
  profile.updatedAt = new Date();
  profile.achievements.push(`Promoted to ${toTier}`);
  
  const result: PromotionResult = {
    success: true,
    fromTier,
    toTier,
    reason: `Successfully promoted from ${fromTier} to ${toTier}`,
    newCapabilities,
    timestamp: new Date()
  };
  
  promotionHistory.push(result);
  return result;
}

export function recordTrade(brokerId: string, successful: boolean): void {
  const profile = brokerProfiles.get(brokerId);
  if (!profile) return;
  
  const oldTotal = profile.totalTradesCompleted;
  const oldSuccessful = Math.round(oldTotal * profile.successfulTradesPercent / 100);
  
  profile.totalTradesCompleted = oldTotal + 1;
  const newSuccessful = successful ? oldSuccessful + 1 : oldSuccessful;
  profile.successfulTradesPercent = (newSuccessful / profile.totalTradesCompleted) * 100;
  profile.updatedAt = new Date();
}

export function recordMarginCall(brokerId: string): void {
  const profile = brokerProfiles.get(brokerId);
  if (!profile) return;
  
  profile.marginCalls += 1;
  profile.updatedAt = new Date();
}

export function recordForcedUnwind(brokerId: string): void {
  const profile = brokerProfiles.get(brokerId);
  if (!profile) return;
  
  profile.forcedUnwinds += 1;
  profile.updatedAt = new Date();
  
  applyScar(brokerId, {
    type: 'FORCED_UNWIND',
    severity: 'MODERATE',
    description: 'Position force-liquidated due to margin breach',
    impactOnReputation: 15
  });
}

export function recordBailout(brokerId: string): void {
  const profile = brokerProfiles.get(brokerId);
  if (!profile) return;
  
  profile.bailoutsReceived += 1;
  profile.updatedAt = new Date();
  
  applyScar(brokerId, {
    type: 'BAILOUT',
    severity: 'SEVERE',
    description: 'Required external intervention to survive',
    impactOnReputation: 30
  });
}

export function applyScar(
  brokerId: string,
  scarData: {
    type: CareerScar['type'];
    severity: CareerScar['severity'];
    description: string;
    impactOnReputation: number;
  }
): CareerScar | null {
  const profile = brokerProfiles.get(brokerId);
  if (!profile) return null;
  
  const decayRates: Record<CareerScar['severity'], number> = {
    MINOR: 0.5,
    MODERATE: 0.2,
    SEVERE: 0.05,
    PERMANENT: 0
  };
  
  const scar: CareerScar = {
    id: `SCAR-${uuidv4().slice(0, 8).toUpperCase()}`,
    type: scarData.type,
    severity: scarData.severity,
    description: scarData.description,
    impactOnReputation: scarData.impactOnReputation,
    decayRatePerDay: decayRates[scarData.severity],
    remainingImpact: scarData.impactOnReputation,
    appliedAt: new Date(),
    expiresAt: scarData.severity === 'PERMANENT' ? undefined : 
               new Date(Date.now() + (scarData.impactOnReputation / decayRates[scarData.severity]) * 24 * 60 * 60 * 1000)
  };
  
  profile.scars.push(scar);
  profile.updatedAt = new Date();
  
  return scar;
}

export function updateDaysAtTier(brokerId: string): void {
  const profile = brokerProfiles.get(brokerId);
  if (!profile) return;
  
  const daysSincePromotion = Math.floor(
    (Date.now() - profile.promotedAt.getTime()) / (24 * 60 * 60 * 1000)
  );
  profile.daysAtCurrentTier = daysSincePromotion;
  
  for (const scar of profile.scars) {
    if (scar.decayRatePerDay > 0 && scar.remainingImpact > 0) {
      const daysSinceScar = Math.floor(
        (Date.now() - scar.appliedAt.getTime()) / (24 * 60 * 60 * 1000)
      );
      scar.remainingImpact = Math.max(0, scar.impactOnReputation - (daysSinceScar * scar.decayRatePerDay));
    }
  }
  
  profile.updatedAt = new Date();
}

export function hasCapability(brokerId: string, capability: keyof CareerCapabilities): boolean {
  const profile = brokerProfiles.get(brokerId);
  if (!profile) return false;
  
  const value = profile.capabilities[capability];
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value > 0;
  return false;
}

export function getTotalScarImpact(brokerId: string): number {
  const profile = brokerProfiles.get(brokerId);
  if (!profile) return 0;
  
  return profile.scars.reduce((total, scar) => total + scar.remainingImpact, 0);
}

export function getPromotionHistory(): PromotionResult[] {
  return [...promotionHistory];
}

export function getStatistics(): {
  totalBrokers: number;
  byTier: Record<CareerTier, number>;
  totalPromotions: number;
  totalScars: number;
} {
  const byTier: Record<CareerTier, number> = {
    PAPER_TRADER: 0,
    ASSOCIATE: 0,
    JUNIOR_BROKER: 0,
    BROKER: 0,
    ANALYST: 0,
    DESK_LEAD: 0,
    SENIOR_BROKER: 0,
    PARTNER: 0,
    C_LEVEL: 0,
    PRINCIPAL: 0
  };
  
  let totalScars = 0;
  for (const profile of brokerProfiles.values()) {
    byTier[profile.tier]++;
    totalScars += profile.scars.length;
  }
  
  return {
    totalBrokers: brokerProfiles.size,
    byTier,
    totalPromotions: promotionHistory.length,
    totalScars
  };
}

export function getTierDisplayName(tier: CareerTier): string {
  const displayNames: Record<CareerTier, string> = {
    PAPER_TRADER: 'Paper Trader',
    ASSOCIATE: 'Associate',
    JUNIOR_BROKER: 'Junior Broker',
    BROKER: 'Broker',
    ANALYST: 'Analyst',
    DESK_LEAD: 'Desk Lead',
    SENIOR_BROKER: 'Senior Broker',
    PARTNER: 'Partner',
    C_LEVEL: 'C-Level Executive',
    PRINCIPAL: 'Principal'
  };
  return displayNames[tier];
}

export function getPaperResume(brokerId: string): PaperResume | null {
  const profile = brokerProfiles.get(brokerId);
  return profile?.paperResume || null;
}

export function getPledgeClass(pledgeClassId: string): PledgeClass | null {
  return pledgeClasses.get(pledgeClassId) || null;
}

export function getAllPledgeClasses(): PledgeClass[] {
  return Array.from(pledgeClasses.values());
}
