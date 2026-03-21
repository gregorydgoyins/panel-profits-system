/**
 * NITE OWL UI — CANONICAL DATA CONTRACT
 * 
 * Version: 1.0
 * Status: FROZEN (until Phase C complete)
 * Scope: Read-only intelligence surface
 * Rule: Never mutate engine data. Filter, redact, translate only.
 * 
 * Visibility is epistemic, not mechanical.
 * Data is filtered, delayed, or linguistically transformed.
 * Engine outputs are never altered.
 * No "why" answers during live events.
 * Causality is deferred to autopsy pipeline.
 * Career tier controls clarity, not power.
 * Higher tiers see more ambiguity, not certainty.
 * Crisis opacity overrides career clarity.
 */

export type ConfidenceState = 'LIVE' | 'THIN' | 'INDICATIVE' | 'STALE' | 'CLOSED';
export type MomentumDescriptor = 'ACCELERATING' | 'DRIFTING' | 'STALLING' | 'DISLOCATED';
export type LiquidityState = 'ABUNDANT' | 'NORMAL' | 'THINNING' | 'DRYING';
export type DecayTrend = 'IMPROVING' | 'STABLE' | 'DETERIORATING';
export type VolatilityRegime = 'CALM' | 'ELEVATED' | 'UNSTABLE';
export type StressSummary = 'LOW' | 'MIXED' | 'ELEVATED';
export type FirmPosture = 'DEFENSIVE' | 'NEUTRAL' | 'AGGRESSIVE';
export type TimeSensitivity = 'LOW' | 'MEDIUM' | 'HIGH';
export type RegulatoryPosture = 'OBSERVING' | 'ACTIVE' | 'WITHDRAWING';
export type TitanEligibilityRisk = 'DORMANT' | 'POSSIBLE' | 'IMMINENT';
export type CrisisState = 'NORMAL' | 'STRESS' | 'CRISIS' | 'TITAN_EPOCH';
export type LanguageMode = 'INSTITUTIONAL' | 'HISTORICAL';
export type AutopsyEventType = 'LOSS' | 'DESK_FAILURE' | 'REGULATORY' | 'TITAN';
export type AutopsyClarityLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export interface MetaBlock {
  timestamp: string;
  careerTier: number;
  visibilityLevel: number;
  crisisState: CrisisState;
  languageMode: LanguageMode;
}

export interface MarketPulseBlock {
  statusLabel: string;
  confidenceState: ConfidenceState;
  momentumDescriptor: MomentumDescriptor;
  priceChangePct: number;
  volumeIndex: number;
}

export interface ExecutionQualityBlock {
  fillProbability: number;
  slippageRangeBps: [number, number];
  expectedDelayMs: number;
  executionNarrative: string;
}

export interface LiquidityWeatherBlock {
  state: LiquidityState;
  depthScore: number;
  decayTrend: DecayTrend;
  narrative: string;
}

export interface VolatilityEnvelopeBlock {
  regime: VolatilityRegime;
  intradayRangePct: [number, number];
  fearBias: number | null;
  narrative: string;
}

export interface DeskSignalsBlock {
  deskCountVisible: number;
  stressSummary: StressSummary;
  executionDegradationRisk: number;
  narrative: string;
}

export interface FirmPostureBlock {
  firmCount: number;
  posture: FirmPosture;
  capitalMobilityIndex: number;
  narrative: string;
}

export interface ArbitrageBlock {
  opportunityCount: number;
  avgRiskScore: number;
  timeSensitivity: TimeSensitivity;
  canExecute: boolean;
  narrative: string;
}

export interface RegulatoryBlock {
  posture: RegulatoryPosture;
  interventionProbability: number | null;
  credibilityIndex: number | null;
  narrative: string;
}

export interface TitanBlock {
  eligibilityRisk: TitanEligibilityRisk;
  mythicDescriptor: string;
  narrative: string;
}

export interface AutopsySummary {
  eventType: AutopsyEventType;
  unlockAt: string;
  clarityLevel: AutopsyClarityLevel;
}

export interface AutopsyQueueBlock {
  pendingCount: number;
  availableReports: AutopsySummary[];
}

export interface NiteOwlResponse {
  meta: MetaBlock;
  marketPulse: MarketPulseBlock;
  executionQuality: ExecutionQualityBlock;
  liquidityWeather: LiquidityWeatherBlock;
  volatilityEnvelope: VolatilityEnvelopeBlock;
  deskSignals: DeskSignalsBlock | null;
  firmPosture: FirmPostureBlock | null;
  arbitrageIntelligence: ArbitrageBlock | null;
  regulatoryAtmosphere: RegulatoryBlock | null;
  titanSignals: TitanBlock | null;
  autopsyQueue: AutopsyQueueBlock;
}

export const VISIBILITY_LEVEL_MAP: Record<number, { name: string; minTier: number; maxTier: number }> = {
  0: { name: 'OUTCOME_ONLY', minTier: 0, maxTier: 1 },
  1: { name: 'MARKET_STATE', minTier: 2, maxTier: 2 },
  2: { name: 'FLOW_HINTS', minTier: 3, maxTier: 3 },
  3: { name: 'DESK_LEVEL', minTier: 4, maxTier: 4 },
  4: { name: 'FIRM_LEVEL', minTier: 5, maxTier: 6 },
  5: { name: 'REGULATORY', minTier: 7, maxTier: 7 },
  6: { name: 'EPOCH_TRUTH', minTier: 8, maxTier: 9 }
};

export function getVisibilityLevelFromTier(careerTier: number): number {
  if (careerTier <= 1) return 0;
  if (careerTier === 2) return 1;
  if (careerTier === 3) return 2;
  if (careerTier === 4) return 3;
  if (careerTier <= 6) return 4;
  if (careerTier === 7) return 5;
  return 6;
}

export function applyOpacityDegradation(visibilityLevel: number, crisisState: CrisisState): number {
  let degradation = 0;
  if (crisisState === 'STRESS') degradation = 1;
  if (crisisState === 'CRISIS') degradation = 2;
  if (crisisState === 'TITAN_EPOCH') degradation = 3;
  
  return Math.max(0, visibilityLevel - degradation);
}
