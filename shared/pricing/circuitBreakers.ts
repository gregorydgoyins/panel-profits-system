/**
 * CIRCUIT BREAKER MODULE (CANONICAL - LOCKED)
 * 
 * Circuit breakers exist to:
 * - Stop runaway feedback loops
 * - Protect anchors
 * - Preserve explainability
 * 
 * They are STRUCTURAL, not narrative.
 * 
 * Halts:
 * - Stop variants from cascading into franchises
 * - Prevent NPC stampedes
 * - Keep option chains sane
 */

export type HaltLevel = 'issue' | 'asset' | 'franchise' | 'publisher' | 'market';

export interface CircuitBreakerConfig {
  priceMoveTrigger: number;
  volumeSpikeTrigger: number;
  haltDurationMinutes: number;
  description: string;
}

export const CIRCUIT_BREAKER_THRESHOLDS: Record<HaltLevel, CircuitBreakerConfig> = {
  issue: {
    priceMoveTrigger: 0.08,
    volumeSpikeTrigger: 3.0,
    haltDurationMinutes: 5,
    description: 'Single issue halt - 8% IR-WAV move',
  },
  asset: {
    priceMoveTrigger: 0.06,
    volumeSpikeTrigger: 2.5,
    haltDurationMinutes: 10,
    description: 'Character/Franchise halt - 6% move without anchor confirmation',
  },
  franchise: {
    priceMoveTrigger: 0.05,
    volumeSpikeTrigger: 2.0,
    haltDurationMinutes: 15,
    description: 'Franchise-wide halt',
  },
  publisher: {
    priceMoveTrigger: 0.04,
    volumeSpikeTrigger: 2.0,
    haltDurationMinutes: 20,
    description: 'Publisher-wide halt',
  },
  market: {
    priceMoveTrigger: 0.03,
    volumeSpikeTrigger: 2.5,
    haltDurationMinutes: 30,
    description: 'Full market halt',
  },
};

export type HaltReason = 
  | 'price_move_exceeded'
  | 'volume_spike'
  | 'cap_utilization_jump'
  | 'anchor_decoupling'
  | 'manual_intervention';

export interface MarketHalt {
  id: string;
  level: HaltLevel;
  reason: HaltReason;
  affectedAssets: string[];
  triggerValue: number;
  thresholdValue: number;
  startTime: Date;
  endTime: Date;
  isActive: boolean;
}

export interface HaltEffects {
  tradingPaused: boolean;
  ordersPaused: boolean;
  pricingFrozen: boolean;
  optionDecayPaused: boolean;
}

export const HALT_EFFECTS: HaltEffects = {
  tradingPaused: true,
  ordersPaused: true,
  pricingFrozen: true,
  optionDecayPaused: true,
};

export function createHalt(
  level: HaltLevel,
  reason: HaltReason,
  affectedAssets: string[],
  triggerValue: number,
  startTime: Date = new Date()
): MarketHalt {
  const config = CIRCUIT_BREAKER_THRESHOLDS[level];
  const endTime = new Date(startTime.getTime() + config.haltDurationMinutes * 60 * 1000);
  
  return {
    id: `halt_${Date.now()}_${level}`,
    level,
    reason,
    affectedAssets,
    triggerValue,
    thresholdValue: config.priceMoveTrigger,
    startTime,
    endTime,
    isActive: true,
  };
}

export function isHaltActive(halt: MarketHalt, currentTime: Date = new Date()): boolean {
  return halt.isActive && currentTime >= halt.startTime && currentTime <= halt.endTime;
}

export function isAssetHalted(
  assetId: string,
  activeHalts: MarketHalt[],
  currentTime: Date = new Date()
): boolean {
  return activeHalts.some(halt => 
    isHaltActive(halt, currentTime) && 
    (halt.level === 'market' || halt.affectedAssets.includes(assetId))
  );
}

export interface PriceMoveWindow {
  assetId: string;
  windowStart: Date;
  windowEnd: Date;
  startPrice: number;
  currentPrice: number;
  percentChange: number;
  tradeCount: number;
  volumeTotal: number;
}

export function checkPriceMoveTrigger(
  window: PriceMoveWindow,
  level: HaltLevel
): boolean {
  const config = CIRCUIT_BREAKER_THRESHOLDS[level];
  return Math.abs(window.percentChange) >= config.priceMoveTrigger;
}

export function checkVolumeTrigger(
  currentVolume: number,
  averageVolume: number,
  level: HaltLevel
): boolean {
  const config = CIRCUIT_BREAKER_THRESHOLDS[level];
  return (currentVolume / averageVolume) >= config.volumeSpikeTrigger;
}

export interface CapUtilizationChange {
  assetId: string;
  previousUtilization: number;
  currentUtilization: number;
  change: number;
}

export const CAP_UTILIZATION_JUMP_THRESHOLD = 0.10;

export function checkCapUtilizationTrigger(change: CapUtilizationChange): boolean {
  return change.change > CAP_UTILIZATION_JUMP_THRESHOLD;
}

export interface AnchorDecouplingCheck {
  derivedAssetId: string;
  anchorAssetId: string;
  expectedCorrelation: number;
  actualCorrelation: number;
  isDecoupled: boolean;
}

export const ANCHOR_DECOUPLING_THRESHOLD = 0.15;

export function checkAnchorDecoupling(
  derivedMove: number,
  anchorMove: number
): boolean {
  const moveDelta = Math.abs(derivedMove - anchorMove);
  return moveDelta > ANCHOR_DECOUPLING_THRESHOLD;
}

export type ResumeCondition = 'time_expired' | 'anchor_confirmed' | 'volatility_decay' | 'manual_override';

export function canResumeTrading(
  halt: MarketHalt,
  condition: ResumeCondition,
  currentTime: Date = new Date()
): boolean {
  if (condition === 'time_expired') {
    return currentTime >= halt.endTime;
  }
  
  if (condition === 'manual_override') {
    return true;
  }
  
  return false;
}

export interface CircuitBreakerState {
  activeHalts: MarketHalt[];
  recentTriggers: Array<{
    level: HaltLevel;
    reason: HaltReason;
    timestamp: Date;
    wasTriggered: boolean;
  }>;
  marketStatus: 'open' | 'partial_halt' | 'full_halt';
}

export function getMarketStatus(activeHalts: MarketHalt[], currentTime: Date = new Date()): 'open' | 'partial_halt' | 'full_halt' {
  const liveHalts = activeHalts.filter(h => isHaltActive(h, currentTime));
  
  if (liveHalts.some(h => h.level === 'market')) return 'full_halt';
  if (liveHalts.length > 0) return 'partial_halt';
  return 'open';
}
