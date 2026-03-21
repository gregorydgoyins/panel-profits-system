/**
 * BROKER CRISIS-TIME BEHAVIOR RULES (BCTBR)
 * 
 * This is the moral spine of the platform.
 * When the system is stressed, not everything legal is allowed.
 * 
 * Rules activate based on Global Stress Engine state:
 * - NORMAL: No restriction
 * - VOLATILITY_SHOCK: Soft limits
 * - LIQUIDITY_STRESS: Hard constraints
 * - SYSTEMIC_EVENT: Emergency regime
 * - SCARRED: Persistent penalties
 * 
 * The system rewards good crisis behavior:
 * - Providing liquidity → reputation boost
 * - Reducing positions early → margin relief
 * - Absorbing losses cleanly → future privileges
 */

import { v4 as uuidv4 } from 'uuid';
import type { CrisisState } from '../hybrids/globalStressEngineService.js';

export type BehaviorRestriction = 
  | 'NONE'
  | 'SOFT_LIMIT'
  | 'HARD_CONSTRAINT'
  | 'EMERGENCY_ONLY'
  | 'SUSPENDED';

export interface CrisisRestrictions {
  newLeverageCap: number;           // Multiplier of normal cap
  arbitrageSizeMultiplier: number;  // 0-1, scales down size
  optionsSellingAllowed: boolean;
  commodityBufferFrozen: boolean;
  requiresApproval: boolean;
  liquidityProvisionRewarded: boolean;
  panicTradesPenalized: boolean;
  instrumentsSuspended: string[];
}

export interface BrokerBehaviorRecord {
  brokerId: string;
  timestamp: Date;
  crisisState: CrisisState;
  action: string;
  classification: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE' | 'PROHIBITED';
  reputationImpact: number;
  description: string;
}

export interface CrisisBehaviorRules {
  state: CrisisState;
  restrictions: CrisisRestrictions;
  prohibitedActions: string[];
  rewardedActions: string[];
}

const behaviorRecords: BrokerBehaviorRecord[] = [];

const CRISIS_RULES: Record<CrisisState, CrisisRestrictions> = {
  NORMAL: {
    newLeverageCap: 1.0,
    arbitrageSizeMultiplier: 1.0,
    optionsSellingAllowed: true,
    commodityBufferFrozen: false,
    requiresApproval: false,
    liquidityProvisionRewarded: false,
    panicTradesPenalized: false,
    instrumentsSuspended: []
  },
  VOLATILITY_SHOCK: {
    newLeverageCap: 0.8,
    arbitrageSizeMultiplier: 0.75,
    optionsSellingAllowed: true,
    commodityBufferFrozen: false,
    requiresApproval: false,
    liquidityProvisionRewarded: true,
    panicTradesPenalized: true,
    instrumentsSuspended: []
  },
  LIQUIDITY_STRESS: {
    newLeverageCap: 0.5,
    arbitrageSizeMultiplier: 0.5,
    optionsSellingAllowed: false,
    commodityBufferFrozen: true,
    requiresApproval: true,
    liquidityProvisionRewarded: true,
    panicTradesPenalized: true,
    instrumentsSuspended: ['EXOTIC_OPTIONS', 'STRUCTURED_PRODUCTS']
  },
  SYSTEMIC_EVENT: {
    newLeverageCap: 0.25,
    arbitrageSizeMultiplier: 0.1,
    optionsSellingAllowed: false,
    commodityBufferFrozen: true,
    requiresApproval: true,
    liquidityProvisionRewarded: true,
    panicTradesPenalized: true,
    instrumentsSuspended: ['EXOTIC_OPTIONS', 'STRUCTURED_PRODUCTS', 'CDS', 'TRS', 'CONVERTIBLES']
  },
  RESOLUTION: {
    newLeverageCap: 0.6,
    arbitrageSizeMultiplier: 0.5,
    optionsSellingAllowed: false,
    commodityBufferFrozen: true,
    requiresApproval: true,
    liquidityProvisionRewarded: true,
    panicTradesPenalized: false,
    instrumentsSuspended: ['EXOTIC_OPTIONS']
  },
  SCARRED: {
    newLeverageCap: 0.7,
    arbitrageSizeMultiplier: 0.6,
    optionsSellingAllowed: true,
    commodityBufferFrozen: false,
    requiresApproval: false,
    liquidityProvisionRewarded: true,
    panicTradesPenalized: true,
    instrumentsSuspended: []
  }
};

const PROHIBITED_BEHAVIORS: Record<CrisisState, string[]> = {
  NORMAL: [],
  VOLATILITY_SHOCK: [
    'Extreme leverage increase',
    'Large naked option positions'
  ],
  LIQUIDITY_STRESS: [
    'Exploiting emergency pricing gaps',
    'Circular funding arbitrage',
    'New speculative positions',
    'Large derivative rollovers'
  ],
  SYSTEMIC_EVENT: [
    'All speculative activity',
    'Exploiting emergency pricing gaps',
    'Circular funding arbitrage',
    'Liquidity spoofing',
    'CDS-driven panic amplification',
    'Cross-market arbitrage',
    'New derivative positions'
  ],
  RESOLUTION: [
    'Exploiting distressed pricing',
    'Aggressive position building'
  ],
  SCARRED: [
    'Ignoring historical stress patterns'
  ]
};

const REWARDED_BEHAVIORS: Record<CrisisState, { action: string; reputationBoost: number }[]> = {
  NORMAL: [],
  VOLATILITY_SHOCK: [
    { action: 'Providing bid-side liquidity', reputationBoost: 5 },
    { action: 'Reducing speculative positions', reputationBoost: 3 },
    { action: 'Absorbing client panic orders', reputationBoost: 4 }
  ],
  LIQUIDITY_STRESS: [
    { action: 'Providing liquidity in thin markets', reputationBoost: 10 },
    { action: 'Reducing positions early', reputationBoost: 5 },
    { action: 'Absorbing losses cleanly', reputationBoost: 8 },
    { action: 'Facilitating orderly unwinds', reputationBoost: 7 }
  ],
  SYSTEMIC_EVENT: [
    { action: 'Emergency liquidity provision', reputationBoost: 15 },
    { action: 'Orderly position reduction', reputationBoost: 10 },
    { action: 'Clean loss absorption', reputationBoost: 12 },
    { action: 'Supporting market function', reputationBoost: 15 }
  ],
  RESOLUTION: [
    { action: 'Supporting recovery liquidity', reputationBoost: 8 },
    { action: 'Gradual position rebuilding', reputationBoost: 4 }
  ],
  SCARRED: [
    { action: 'Respecting stress memory', reputationBoost: 3 },
    { action: 'Conservative risk management', reputationBoost: 5 }
  ]
};

export function getRestrictions(crisisState: CrisisState): CrisisRestrictions {
  return { ...CRISIS_RULES[crisisState] };
}

export function getProhibitedActions(crisisState: CrisisState): string[] {
  return [...PROHIBITED_BEHAVIORS[crisisState]];
}

export function getRewardedActions(crisisState: CrisisState): { action: string; reputationBoost: number }[] {
  return [...REWARDED_BEHAVIORS[crisisState]];
}

export function getCrisisRules(crisisState: CrisisState): CrisisBehaviorRules {
  return {
    state: crisisState,
    restrictions: getRestrictions(crisisState),
    prohibitedActions: getProhibitedActions(crisisState),
    rewardedActions: getRewardedActions(crisisState).map(r => r.action)
  };
}

export function isActionAllowed(
  action: string,
  crisisState: CrisisState,
  instrumentType?: string
): { allowed: boolean; reason?: string } {
  const restrictions = CRISIS_RULES[crisisState];
  const prohibited = PROHIBITED_BEHAVIORS[crisisState];
  
  for (const prohibitedAction of prohibited) {
    if (action.toLowerCase().includes(prohibitedAction.toLowerCase())) {
      return {
        allowed: false,
        reason: `Prohibited during ${crisisState}: ${prohibitedAction}`
      };
    }
  }
  
  if (instrumentType && restrictions.instrumentsSuspended.includes(instrumentType)) {
    return {
      allowed: false,
      reason: `Instrument type ${instrumentType} suspended during ${crisisState}`
    };
  }
  
  if (action.toLowerCase().includes('option') && action.toLowerCase().includes('sell')) {
    if (!restrictions.optionsSellingAllowed) {
      return {
        allowed: false,
        reason: `Options selling not allowed during ${crisisState}`
      };
    }
  }
  
  if (action.toLowerCase().includes('leverage') || action.toLowerCase().includes('margin')) {
    if (restrictions.newLeverageCap < 0.5) {
      return {
        allowed: true,
        reason: `Leverage capped at ${restrictions.newLeverageCap * 100}% of normal`
      };
    }
  }
  
  return { allowed: true };
}

export function recordBehavior(
  brokerId: string,
  crisisState: CrisisState,
  action: string,
  classification: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE' | 'PROHIBITED',
  description: string
): BrokerBehaviorRecord {
  let reputationImpact = 0;
  
  if (classification === 'POSITIVE') {
    const rewards = REWARDED_BEHAVIORS[crisisState];
    const matchingReward = rewards.find(r => 
      action.toLowerCase().includes(r.action.toLowerCase().split(' ')[0])
    );
    reputationImpact = matchingReward?.reputationBoost || 5;
  } else if (classification === 'NEGATIVE') {
    reputationImpact = -10;
  } else if (classification === 'PROHIBITED') {
    const severityByCrisis: Record<CrisisState, number> = {
      NORMAL: -5,
      VOLATILITY_SHOCK: -15,
      LIQUIDITY_STRESS: -25,
      SYSTEMIC_EVENT: -40,
      RESOLUTION: -20,
      SCARRED: -15
    };
    reputationImpact = severityByCrisis[crisisState];
  }
  
  const record: BrokerBehaviorRecord = {
    brokerId,
    timestamp: new Date(),
    crisisState,
    action,
    classification,
    reputationImpact,
    description
  };
  
  behaviorRecords.push(record);
  return record;
}

export function getBrokerBehaviorHistory(
  brokerId: string,
  crisisOnly: boolean = false
): BrokerBehaviorRecord[] {
  return behaviorRecords.filter(r => {
    if (r.brokerId !== brokerId) return false;
    if (crisisOnly && r.crisisState === 'NORMAL') return false;
    return true;
  });
}

export function calculateCrisisConductScore(brokerId: string): number {
  const history = getBrokerBehaviorHistory(brokerId, true);
  if (history.length === 0) return 50;
  
  let score = 60;
  
  for (const record of history) {
    score += record.reputationImpact * 0.5;
    
    if (record.classification === 'PROHIBITED') {
      if (record.crisisState === 'SYSTEMIC_EVENT') {
        score -= 20;
      }
    }
    
    if (record.classification === 'POSITIVE') {
      if (record.crisisState === 'SYSTEMIC_EVENT') {
        score += 10;
      }
    }
  }
  
  return Math.max(0, Math.min(100, score));
}

export function getPointOfNoReturnRules(crisisState: CrisisState): {
  forcedUnwindTriggered: boolean;
  actionsDisabled: string[];
  reputationConsequences: string;
} {
  if (crisisState === 'SYSTEMIC_EVENT') {
    return {
      forcedUnwindTriggered: true,
      actionsDisabled: ['ALL_TRADING', 'WITHDRAWALS', 'NEW_POSITIONS'],
      reputationConsequences: 'Permanent scar applied; career ceiling reduced'
    };
  }
  
  if (crisisState === 'LIQUIDITY_STRESS') {
    return {
      forcedUnwindTriggered: false,
      actionsDisabled: ['NEW_LEVERAGE', 'SPECULATIVE_POSITIONS'],
      reputationConsequences: 'Severe scar applied; trust score reduced'
    };
  }
  
  return {
    forcedUnwindTriggered: false,
    actionsDisabled: [],
    reputationConsequences: 'Standard consequences apply'
  };
}

export function calculateMarginAdjustment(
  brokerId: string,
  crisisState: CrisisState,
  baseMargin: number
): number {
  const restrictions = CRISIS_RULES[crisisState];
  let multiplier = 1.0;
  
  const stateMultipliers: Record<CrisisState, number> = {
    NORMAL: 1.0,
    VOLATILITY_SHOCK: 1.25,
    LIQUIDITY_STRESS: 1.5,
    SYSTEMIC_EVENT: 2.0,
    RESOLUTION: 1.3,
    SCARRED: 1.15
  };
  multiplier *= stateMultipliers[crisisState];
  
  const history = getBrokerBehaviorHistory(brokerId, true);
  const recentPositive = history.filter(r => 
    r.classification === 'POSITIVE' && 
    r.timestamp > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  ).length;
  
  const recentNegative = history.filter(r =>
    (r.classification === 'NEGATIVE' || r.classification === 'PROHIBITED') &&
    r.timestamp > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  ).length;
  
  multiplier -= recentPositive * 0.05;
  multiplier += recentNegative * 0.1;
  
  multiplier = Math.max(0.8, Math.min(2.5, multiplier));
  
  return baseMargin * multiplier;
}

export function getLiquidityProvisionBonus(crisisState: CrisisState): number {
  const bonuses: Record<CrisisState, number> = {
    NORMAL: 0,
    VOLATILITY_SHOCK: 5,
    LIQUIDITY_STRESS: 15,
    SYSTEMIC_EVENT: 25,
    RESOLUTION: 10,
    SCARRED: 5
  };
  return bonuses[crisisState];
}

export function getStatistics(): {
  totalRecords: number;
  byClassification: Record<BrokerBehaviorRecord['classification'], number>;
  byCrisisState: Record<CrisisState, number>;
  averageImpact: number;
} {
  const byClassification: Record<BrokerBehaviorRecord['classification'], number> = {
    POSITIVE: 0,
    NEUTRAL: 0,
    NEGATIVE: 0,
    PROHIBITED: 0
  };
  
  const byCrisisState: Record<CrisisState, number> = {
    NORMAL: 0,
    VOLATILITY_SHOCK: 0,
    LIQUIDITY_STRESS: 0,
    SYSTEMIC_EVENT: 0,
    RESOLUTION: 0,
    SCARRED: 0
  };
  
  let totalImpact = 0;
  
  for (const record of behaviorRecords) {
    byClassification[record.classification]++;
    byCrisisState[record.crisisState]++;
    totalImpact += record.reputationImpact;
  }
  
  return {
    totalRecords: behaviorRecords.length,
    byClassification,
    byCrisisState,
    averageImpact: behaviorRecords.length > 0 ? totalImpact / behaviorRecords.length : 0
  };
}

export function resetEngine(): void {
  behaviorRecords.length = 0;
}
