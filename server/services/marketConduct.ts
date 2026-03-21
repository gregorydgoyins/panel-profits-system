/**
 * Market Conduct Service
 * 
 * PURPOSE: Keep the bond market boring even under stress
 * 
 * This layer enforces:
 * - Trading pauses during liquidity freezes
 * - Spread persistence (no snap-back games)
 * - Governance-level halts (not price halts)
 * - Auditability (why a bond is blocked)
 * 
 * LOCKED: No pricing logic here. This is pure governance.
 */

export type HaltReason = 
  | 'liquidity_freeze'
  | 'wav_shock'
  | 'governance_review'
  | 'issuer_suspended'
  | 'market_wide_halt'
  | 'manual_intervention';

export interface TradingHalt {
  haltId: string;
  assetId: string;
  reason: HaltReason;
  startTime: Date;
  endTime?: Date;
  initiatedBy: 'system' | 'admin' | 'governance';
  notes: string;
}

export interface SpreadState {
  assetId: string;
  currentSpread: number;
  previousSpread: number;
  lastChangeTime: Date;
  lockedUntil?: Date;
}

export interface MarketState {
  isMarketWideHalt: boolean;
  haltReason?: string;
  activeHalts: TradingHalt[];
  spreadStates: Map<string, SpreadState>;
  lastUpdate: Date;
}

export interface TradeAttempt {
  assetId: string;
  tradeType: 'buy' | 'sell';
  quantity: number;
  timestamp: Date;
  userId: string;
}

export interface TradeDecision {
  allowed: boolean;
  reason: string;
  haltId?: string;
  resumeTime?: Date;
  auditLog: AuditEntry;
}

export interface AuditEntry {
  timestamp: Date;
  assetId: string;
  action: string;
  decision: 'approved' | 'blocked';
  reason: string;
  details: Record<string, unknown>;
}

export const MARKET_CONDUCT_RULES = {
  LIQUIDITY_FREEZE_THRESHOLD: 2,
  SPREAD_LOCK_HOURS: 6,
  MIN_SPREAD_CHANGE_INTERVAL_HOURS: 1,
  MAX_SPREAD_CHANGE_PER_DAY: 0.02,
  GOVERNANCE_REVIEW_HOURS: 24,
  WAV_SHOCK_PAUSE_HOURS: 4,
} as const;

export function createMarketState(): MarketState {
  return {
    isMarketWideHalt: false,
    activeHalts: [],
    spreadStates: new Map(),
    lastUpdate: new Date()
  };
}

export function checkTradeAllowed(
  marketState: MarketState,
  attempt: TradeAttempt
): TradeDecision {
  const auditBase = {
    timestamp: attempt.timestamp,
    assetId: attempt.assetId,
    action: `${attempt.tradeType}_attempt`,
    details: { quantity: attempt.quantity, userId: attempt.userId }
  };
  
  if (marketState.isMarketWideHalt) {
    return {
      allowed: false,
      reason: `Market-wide halt in effect: ${marketState.haltReason}`,
      auditLog: {
        ...auditBase,
        decision: 'blocked',
        reason: 'market_wide_halt'
      }
    };
  }
  
  const assetHalt = marketState.activeHalts.find(
    h => h.assetId === attempt.assetId && !h.endTime
  );
  
  if (assetHalt) {
    return {
      allowed: false,
      reason: `Trading halted: ${formatHaltReason(assetHalt.reason)}`,
      haltId: assetHalt.haltId,
      resumeTime: estimateResumeTime(assetHalt),
      auditLog: {
        ...auditBase,
        decision: 'blocked',
        reason: assetHalt.reason,
        details: { ...auditBase.details, haltId: assetHalt.haltId }
      }
    };
  }
  
  return {
    allowed: true,
    reason: 'Trade permitted',
    auditLog: {
      ...auditBase,
      decision: 'approved',
      reason: 'no_restrictions'
    }
  };
}

export function initiateHalt(
  marketState: MarketState,
  assetId: string,
  reason: HaltReason,
  notes: string,
  initiatedBy: 'system' | 'admin' | 'governance' = 'system'
): { marketState: MarketState; halt: TradingHalt } {
  const halt: TradingHalt = {
    haltId: generateHaltId(),
    assetId,
    reason,
    startTime: new Date(),
    initiatedBy,
    notes
  };
  
  return {
    marketState: {
      ...marketState,
      activeHalts: [...marketState.activeHalts, halt],
      lastUpdate: new Date()
    },
    halt
  };
}

export function liftHalt(
  marketState: MarketState,
  haltId: string,
  liftReason: string
): MarketState {
  return {
    ...marketState,
    activeHalts: marketState.activeHalts.map(h =>
      h.haltId === haltId
        ? { ...h, endTime: new Date(), notes: `${h.notes} | Lifted: ${liftReason}` }
        : h
    ),
    lastUpdate: new Date()
  };
}

export function triggerLiquidityFreeze(
  marketState: MarketState,
  assetId: string,
  trades30d: number
): MarketState {
  if (trades30d < MARKET_CONDUCT_RULES.LIQUIDITY_FREEZE_THRESHOLD) {
    const { marketState: newState } = initiateHalt(
      marketState,
      assetId,
      'liquidity_freeze',
      `Only ${trades30d} trades in 30 days`
    );
    return newState;
  }
  return marketState;
}

export function updateSpread(
  marketState: MarketState,
  assetId: string,
  newSpread: number,
  timestamp: Date
): { marketState: MarketState; accepted: boolean; reason: string } {
  const existing = marketState.spreadStates.get(assetId);
  
  if (existing?.lockedUntil && timestamp < existing.lockedUntil) {
    return {
      marketState,
      accepted: false,
      reason: `Spread locked until ${existing.lockedUntil.toISOString()}`
    };
  }
  
  if (existing) {
    const hoursSinceChange = (timestamp.getTime() - existing.lastChangeTime.getTime()) / (1000 * 60 * 60);
    if (hoursSinceChange < MARKET_CONDUCT_RULES.MIN_SPREAD_CHANGE_INTERVAL_HOURS) {
      return {
        marketState,
        accepted: false,
        reason: `Minimum ${MARKET_CONDUCT_RULES.MIN_SPREAD_CHANGE_INTERVAL_HOURS} hour interval between spread changes`
      };
    }
    
    const spreadChange = Math.abs(newSpread - existing.currentSpread);
    if (spreadChange > MARKET_CONDUCT_RULES.MAX_SPREAD_CHANGE_PER_DAY) {
      return {
        marketState,
        accepted: false,
        reason: `Spread change ${(spreadChange * 100).toFixed(2)}% exceeds daily max ${(MARKET_CONDUCT_RULES.MAX_SPREAD_CHANGE_PER_DAY * 100)}%`
      };
    }
  }
  
  const newSpreadState: SpreadState = {
    assetId,
    currentSpread: newSpread,
    previousSpread: existing?.currentSpread ?? newSpread,
    lastChangeTime: timestamp,
    lockedUntil: undefined
  };
  
  const newSpreadStates = new Map(marketState.spreadStates);
  newSpreadStates.set(assetId, newSpreadState);
  
  return {
    marketState: {
      ...marketState,
      spreadStates: newSpreadStates,
      lastUpdate: timestamp
    },
    accepted: true,
    reason: 'Spread updated'
  };
}

export function lockSpread(
  marketState: MarketState,
  assetId: string,
  lockHours: number = MARKET_CONDUCT_RULES.SPREAD_LOCK_HOURS
): MarketState {
  const existing = marketState.spreadStates.get(assetId);
  if (!existing) return marketState;
  
  const lockedUntil = new Date();
  lockedUntil.setHours(lockedUntil.getHours() + lockHours);
  
  const newSpreadStates = new Map(marketState.spreadStates);
  newSpreadStates.set(assetId, { ...existing, lockedUntil });
  
  return {
    ...marketState,
    spreadStates: newSpreadStates,
    lastUpdate: new Date()
  };
}

export function initiateMarketWideHalt(
  marketState: MarketState,
  reason: string
): MarketState {
  return {
    ...marketState,
    isMarketWideHalt: true,
    haltReason: reason,
    lastUpdate: new Date()
  };
}

export function liftMarketWideHalt(marketState: MarketState): MarketState {
  return {
    ...marketState,
    isMarketWideHalt: false,
    haltReason: undefined,
    lastUpdate: new Date()
  };
}

export function getHaltHistory(
  marketState: MarketState,
  assetId?: string
): TradingHalt[] {
  if (assetId) {
    return marketState.activeHalts.filter(h => h.assetId === assetId);
  }
  return marketState.activeHalts;
}

export function getAuditTrail(
  decisions: TradeDecision[]
): AuditEntry[] {
  return decisions.map(d => d.auditLog);
}

function formatHaltReason(reason: HaltReason): string {
  const messages: Record<HaltReason, string> = {
    liquidity_freeze: 'Insufficient trading activity',
    wav_shock: 'Significant value change detected',
    governance_review: 'Under governance review',
    issuer_suspended: 'Issuer temporarily suspended',
    market_wide_halt: 'Market-wide trading pause',
    manual_intervention: 'Manual trading restriction'
  };
  return messages[reason];
}

function estimateResumeTime(halt: TradingHalt): Date {
  const hours: Record<HaltReason, number> = {
    liquidity_freeze: 24,
    wav_shock: MARKET_CONDUCT_RULES.WAV_SHOCK_PAUSE_HOURS,
    governance_review: MARKET_CONDUCT_RULES.GOVERNANCE_REVIEW_HOURS,
    issuer_suspended: 720,
    market_wide_halt: 1,
    manual_intervention: 48
  };
  
  const resume = new Date(halt.startTime);
  resume.setHours(resume.getHours() + hours[halt.reason]);
  return resume;
}

function generateHaltId(): string {
  return `HALT-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}
