/**
 * PHASE 17 — CAREER MODE / LEGACY
 * 
 * This is not mechanical. It's experiential.
 * This is where the system starts telling stories about players.
 * 
 * Adds:
 * - Player reputation
 * - Track records
 * - Long-term consequences
 * - "Blown-up fund" states
 * - Survivor bias
 */

export const PHASE_17_ENABLED = true;

// ═══════════════════════════════════════════════════════════════════════════
// CAREER STATES
// ═══════════════════════════════════════════════════════════════════════════

export type CareerState = 
  | 'NASCENT'       // Just starting, no track record
  | 'EMERGING'      // Building reputation
  | 'ESTABLISHED'   // Proven track record
  | 'ELITE'         // Top tier
  | 'LEGENDARY'     // Historical significance
  | 'DECLINING'     // Past peak
  | 'BLOWN_UP'      // Catastrophic failure
  | 'RETIRED';      // Exited gracefully

export const CAREER_PARAMS = {
  NASCENT_TICKS: 0,
  EMERGING_THRESHOLD: 50,
  ESTABLISHED_THRESHOLD: 200,
  ELITE_THRESHOLD: 500,
  LEGENDARY_THRESHOLD: 1000,
  
  BLOWUP_DRAWDOWN_THRESHOLD: 50,
  BLOWUP_CONSECUTIVE_LOSSES: 5,
  
  REPUTATION_DECAY_INACTIVE: 1,
  REPUTATION_RECOVERY_RATE: 0.5,
  
  SURVIVOR_BIAS_THRESHOLD: 100
} as const;

// ═══════════════════════════════════════════════════════════════════════════
// TRACK RECORD
// ═══════════════════════════════════════════════════════════════════════════

export interface TradeRecord {
  id: string;
  exposureId: string;
  exposureName: string;
  entryPrice: number;
  exitPrice: number | null;
  entryTick: number;
  exitTick: number | null;
  pnl: number;
  pnlPercent: number;
  wasForced: boolean;
  scarIncurred: boolean;
}

export interface PerformanceMetrics {
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  averageWin: number;
  averageLoss: number;
  profitFactor: number;
  maxDrawdown: number;
  currentDrawdown: number;
  sharpeRatio: number;
  consecutiveLosses: number;
  longestWinStreak: number;
  longestLossStreak: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// PLAYER CAREER
// ═══════════════════════════════════════════════════════════════════════════

export interface PlayerCareer {
  playerId: string;
  displayName: string;
  
  state: CareerState;
  ticksActive: number;
  
  peakValue: number;
  currentValue: number;
  lifetimePnL: number;
  
  reputation: number;
  notoriety: number;
  
  trades: TradeRecord[];
  metrics: PerformanceMetrics;
  
  scarsReceived: number;
  liquidationsForced: number;
  
  achievements: Achievement[];
  warnings: Warning[];
  
  blowupHistory: BlowupEvent[];
  
  createdAt: Date;
  lastActiveAt: Date;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  earnedAt: Date;
  rarity: 'COMMON' | 'UNCOMMON' | 'RARE' | 'LEGENDARY';
}

export interface Warning {
  id: string;
  type: 'CONCENTRATION' | 'CORRELATION' | 'DRAWDOWN' | 'INACTIVITY';
  message: string;
  issuedAt: Date;
  resolved: boolean;
}

export interface BlowupEvent {
  id: string;
  tick: number;
  peakValue: number;
  bottomValue: number;
  drawdownPercent: number;
  cause: string;
  recoveryTicks: number | null;
  recovered: boolean;
}

// ═══════════════════════════════════════════════════════════════════════════
// CREATE CAREER
// ═══════════════════════════════════════════════════════════════════════════

export function createPlayerCareer(
  playerId: string,
  displayName: string,
  initialValue: number
): PlayerCareer {
  return {
    playerId,
    displayName,
    state: 'NASCENT',
    ticksActive: 0,
    peakValue: initialValue,
    currentValue: initialValue,
    lifetimePnL: 0,
    reputation: 50,
    notoriety: 0,
    trades: [],
    metrics: createEmptyMetrics(),
    scarsReceived: 0,
    liquidationsForced: 0,
    achievements: [],
    warnings: [],
    blowupHistory: [],
    createdAt: new Date(),
    lastActiveAt: new Date()
  };
}

function createEmptyMetrics(): PerformanceMetrics {
  return {
    totalTrades: 0,
    winningTrades: 0,
    losingTrades: 0,
    winRate: 0,
    averageWin: 0,
    averageLoss: 0,
    profitFactor: 0,
    maxDrawdown: 0,
    currentDrawdown: 0,
    sharpeRatio: 0,
    consecutiveLosses: 0,
    longestWinStreak: 0,
    longestLossStreak: 0
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// UPDATE CAREER STATE
// ═══════════════════════════════════════════════════════════════════════════

export function updateCareerState(career: PlayerCareer): PlayerCareer {
  if (career.state === 'BLOWN_UP' || career.state === 'RETIRED') {
    return career;
  }
  
  if (career.metrics.currentDrawdown >= CAREER_PARAMS.BLOWUP_DRAWDOWN_THRESHOLD ||
      career.metrics.consecutiveLosses >= CAREER_PARAMS.BLOWUP_CONSECUTIVE_LOSSES) {
    
    career.blowupHistory.push({
      id: `BLOWUP-${career.blowupHistory.length + 1}`,
      tick: career.ticksActive,
      peakValue: career.peakValue,
      bottomValue: career.currentValue,
      drawdownPercent: career.metrics.currentDrawdown,
      cause: career.metrics.consecutiveLosses >= CAREER_PARAMS.BLOWUP_CONSECUTIVE_LOSSES
        ? 'Consecutive losses'
        : 'Maximum drawdown exceeded',
      recoveryTicks: null,
      recovered: false
    });
    
    career.state = 'BLOWN_UP';
    career.notoriety += 20;
    return career;
  }
  
  const ticks = career.ticksActive;
  const pnl = career.lifetimePnL;
  
  if (ticks >= CAREER_PARAMS.LEGENDARY_THRESHOLD && pnl > 0 && career.metrics.winRate > 0.6) {
    career.state = 'LEGENDARY';
  } else if (ticks >= CAREER_PARAMS.ELITE_THRESHOLD && pnl > 0 && career.metrics.winRate > 0.55) {
    career.state = 'ELITE';
  } else if (ticks >= CAREER_PARAMS.ESTABLISHED_THRESHOLD && pnl > 0) {
    career.state = 'ESTABLISHED';
  } else if (ticks >= CAREER_PARAMS.EMERGING_THRESHOLD) {
    career.state = 'EMERGING';
  }
  
  if (career.state === 'ELITE' || career.state === 'LEGENDARY') {
    if (career.metrics.currentDrawdown > 20 || career.metrics.winRate < 0.45) {
      career.state = 'DECLINING';
    }
  }
  
  return career;
}

// ═══════════════════════════════════════════════════════════════════════════
// RECORD TRADE
// ═══════════════════════════════════════════════════════════════════════════

export function recordTrade(
  career: PlayerCareer,
  trade: TradeRecord
): PlayerCareer {
  career.trades.push(trade);
  career.lifetimePnL += trade.pnl;
  career.ticksActive++;
  career.lastActiveAt = new Date();
  
  if (trade.pnl > 0) {
    career.metrics.winningTrades++;
    career.metrics.consecutiveLosses = 0;
  } else {
    career.metrics.losingTrades++;
    career.metrics.consecutiveLosses++;
  }
  
  career.metrics.totalTrades = career.trades.length;
  career.metrics.winRate = career.metrics.winningTrades / career.metrics.totalTrades;
  
  const wins = career.trades.filter(t => t.pnl > 0);
  const losses = career.trades.filter(t => t.pnl < 0);
  
  career.metrics.averageWin = wins.length > 0
    ? wins.reduce((sum, t) => sum + t.pnl, 0) / wins.length
    : 0;
  
  career.metrics.averageLoss = losses.length > 0
    ? Math.abs(losses.reduce((sum, t) => sum + t.pnl, 0) / losses.length)
    : 0;
  
  career.metrics.profitFactor = career.metrics.averageLoss > 0
    ? (career.metrics.averageWin * career.metrics.winningTrades) /
      (career.metrics.averageLoss * career.metrics.losingTrades)
    : 0;
  
  career.currentValue += trade.pnl;
  if (career.currentValue > career.peakValue) {
    career.peakValue = career.currentValue;
    career.metrics.currentDrawdown = 0;
  } else {
    career.metrics.currentDrawdown = 
      ((career.peakValue - career.currentValue) / career.peakValue) * 100;
    career.metrics.maxDrawdown = Math.max(
      career.metrics.maxDrawdown,
      career.metrics.currentDrawdown
    );
  }
  
  if (trade.wasForced) {
    career.liquidationsForced++;
    career.notoriety += 5;
  }
  
  if (trade.scarIncurred) {
    career.scarsReceived++;
    career.notoriety += 10;
  }
  
  return updateCareerState(career);
}

// ═══════════════════════════════════════════════════════════════════════════
// SURVIVOR BIAS
// ═══════════════════════════════════════════════════════════════════════════

export interface SurvivorBiasAnalysis {
  totalPlayersStarted: number;
  playersBlownUp: number;
  playersRetired: number;
  playersActive: number;
  survivorshipRate: number;
  averageSurvivorReturn: number;
  averageNonSurvivorReturn: number;
  biasAmount: number;
}

export function analyzeSurvivorBias(careers: PlayerCareer[]): SurvivorBiasAnalysis {
  const blownUp = careers.filter(c => c.state === 'BLOWN_UP');
  const retired = careers.filter(c => c.state === 'RETIRED');
  const active = careers.filter(c => 
    c.state !== 'BLOWN_UP' && c.state !== 'RETIRED'
  );
  
  const survivorshipRate = active.length / careers.length;
  
  const avgSurvivorReturn = active.length > 0
    ? active.reduce((sum, c) => sum + c.lifetimePnL, 0) / active.length
    : 0;
  
  const nonSurvivors = [...blownUp, ...retired];
  const avgNonSurvivorReturn = nonSurvivors.length > 0
    ? nonSurvivors.reduce((sum, c) => sum + c.lifetimePnL, 0) / nonSurvivors.length
    : 0;
  
  const biasAmount = avgSurvivorReturn - avgNonSurvivorReturn;
  
  return {
    totalPlayersStarted: careers.length,
    playersBlownUp: blownUp.length,
    playersRetired: retired.length,
    playersActive: active.length,
    survivorshipRate,
    averageSurvivorReturn: avgSurvivorReturn,
    averageNonSurvivorReturn: avgNonSurvivorReturn,
    biasAmount
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// LEADERBOARD
// ═══════════════════════════════════════════════════════════════════════════

export interface LeaderboardEntry {
  rank: number;
  playerId: string;
  displayName: string;
  state: CareerState;
  lifetimePnL: number;
  winRate: number;
  reputation: number;
  ticksActive: number;
}

export function generateLeaderboard(
  careers: PlayerCareer[],
  includeBlownUp: boolean = false
): LeaderboardEntry[] {
  let eligible = careers;
  
  if (!includeBlownUp) {
    eligible = careers.filter(c => c.state !== 'BLOWN_UP');
  }
  
  const sorted = [...eligible].sort((a, b) => b.lifetimePnL - a.lifetimePnL);
  
  return sorted.map((career, index) => ({
    rank: index + 1,
    playerId: career.playerId,
    displayName: career.displayName,
    state: career.state,
    lifetimePnL: career.lifetimePnL,
    winRate: career.metrics.winRate,
    reputation: career.reputation,
    ticksActive: career.ticksActive
  }));
}
