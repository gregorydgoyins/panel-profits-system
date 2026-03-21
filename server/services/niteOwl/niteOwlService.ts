/**
 * NITE OWL SERVICE
 * 
 * The career-gated epistemic lens that surfaces data from B1/B2/B3.
 * 
 * Core principles:
 * - Never mutate engine data
 * - Filter, redact, translate only
 * - Higher tiers see more ambiguity, not certainty
 * - Crisis opacity overrides career clarity
 * - No "why" answers during live events
 */

import {
  NiteOwlResponse,
  MetaBlock,
  MarketPulseBlock,
  ExecutionQualityBlock,
  LiquidityWeatherBlock,
  VolatilityEnvelopeBlock,
  DeskSignalsBlock,
  FirmPostureBlock,
  ArbitrageBlock,
  RegulatoryBlock,
  TitanBlock,
  AutopsyQueueBlock,
  CrisisState,
  getVisibilityLevelFromTier,
  applyOpacityDegradation
} from '../../../shared/types/niteOwl.js';

import {
  translateEngineEvent,
  getGenericDegradedMessage
} from '../visibility/institutionalLanguageService.js';

export interface EngineMarketState {
  confidenceState: 'LIVE' | 'THIN' | 'INDICATIVE' | 'STALE' | 'CLOSED';
  priceChangePct: number;
  volume24h: number;
  volumeAvg: number;
  depth: number;
  depthAvg: number;
  volatility: number;
  volatilityAvg: number;
  spreadBps: number;
  fillProbability: number;
  expectedDelayMs: number;
}

export interface EngineDeskState {
  activeDesks: number;
  stressedDesks: number;
  failingDesks: number;
  avgStressLevel: number;
}

export interface EngineFirmState {
  activeFirms: number;
  posture: 'DEFENSIVE' | 'NEUTRAL' | 'AGGRESSIVE';
  capitalMobility: number;
}

export interface EngineArbitrageState {
  opportunityCount: number;
  avgRiskScore: number;
  timeSensitivity: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface EngineRegulatoryState {
  posture: 'OBSERVING' | 'ACTIVE' | 'WITHDRAWING';
  interventionProbability: number;
  credibilityIndex: number;
}

export interface EngineTitanState {
  eligibilityRisk: 'DORMANT' | 'POSSIBLE' | 'IMMINENT';
  activeEpoch: boolean;
}

export interface EngineAutopsyState {
  pendingCount: number;
  reports: Array<{
    eventType: 'LOSS' | 'DESK_FAILURE' | 'REGULATORY' | 'TITAN';
    unlockAt: Date;
    clarityLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  }>;
}

export interface NiteOwlEngineData {
  market: EngineMarketState;
  desk?: EngineDeskState;
  firm?: EngineFirmState;
  arbitrage?: EngineArbitrageState;
  regulatory?: EngineRegulatoryState;
  titan?: EngineTitanState;
  autopsy: EngineAutopsyState;
  crisisState: CrisisState;
}

function buildMetaBlock(careerTier: number, crisisState: CrisisState): MetaBlock {
  const baseVisibility = getVisibilityLevelFromTier(careerTier);
  const effectiveVisibility = applyOpacityDegradation(baseVisibility, crisisState);
  
  return {
    timestamp: new Date().toISOString(),
    careerTier,
    visibilityLevel: effectiveVisibility,
    crisisState,
    languageMode: 'INSTITUTIONAL'
  };
}

function buildMarketPulseBlock(market: EngineMarketState, _effectiveLevel: number): MarketPulseBlock {
  let statusLabel: string;
  let momentumDescriptor: 'ACCELERATING' | 'DRIFTING' | 'STALLING' | 'DISLOCATED';
  
  if (market.confidenceState === 'LIVE') {
    statusLabel = 'Market conditions remain orderly.';
    momentumDescriptor = market.priceChangePct > 1 ? 'ACCELERATING' :
                         market.priceChangePct < -1 ? 'STALLING' : 'DRIFTING';
  } else if (market.confidenceState === 'THIN') {
    statusLabel = 'Liquidity conditions tightened.';
    momentumDescriptor = 'STALLING';
  } else if (market.confidenceState === 'INDICATIVE') {
    statusLabel = 'Price discovery is impaired.';
    momentumDescriptor = 'DISLOCATED';
  } else if (market.confidenceState === 'STALE') {
    statusLabel = 'Market activity has paused.';
    momentumDescriptor = 'STALLING';
  } else {
    statusLabel = 'Market is closed.';
    momentumDescriptor = 'DRIFTING';
  }
  
  const volumeIndex = Math.min(100, Math.max(0, (market.volume24h / Math.max(1, market.volumeAvg)) * 50));
  
  return {
    statusLabel,
    confidenceState: market.confidenceState,
    momentumDescriptor,
    priceChangePct: market.priceChangePct,
    volumeIndex: Math.round(volumeIndex)
  };
}

function buildExecutionQualityBlock(market: EngineMarketState, effectiveLevel: number): ExecutionQualityBlock {
  const baseSlippage = market.spreadBps / 2;
  const slippageVariance = market.volatility > 0.5 ? baseSlippage * 0.5 : baseSlippage * 0.2;
  
  let narrative: string;
  if (market.fillProbability > 0.95) {
    narrative = 'Execution quality favorable.';
  } else if (market.fillProbability > 0.8) {
    narrative = 'Execution parameters adjusted.';
  } else if (market.fillProbability > 0.6) {
    narrative = 'Execution quality degraded.';
  } else {
    narrative = 'Order completion subject to delay.';
  }
  
  if (effectiveLevel < 2) {
    narrative = getGenericDegradedMessage();
  }
  
  return {
    fillProbability: Math.round(market.fillProbability * 100),
    slippageRangeBps: [
      Math.round(baseSlippage - slippageVariance),
      Math.round(baseSlippage + slippageVariance)
    ],
    expectedDelayMs: market.expectedDelayMs,
    executionNarrative: narrative
  };
}

function buildLiquidityWeatherBlock(market: EngineMarketState, effectiveLevel: number): LiquidityWeatherBlock {
  const depthRatio = market.depth / Math.max(1, market.depthAvg);
  
  let state: 'ABUNDANT' | 'NORMAL' | 'THINNING' | 'DRYING';
  if (depthRatio > 1.2) state = 'ABUNDANT';
  else if (depthRatio > 0.8) state = 'NORMAL';
  else if (depthRatio > 0.4) state = 'THINNING';
  else state = 'DRYING';
  
  let decayTrend: 'IMPROVING' | 'STABLE' | 'DETERIORATING';
  if (depthRatio > 1.1) decayTrend = 'IMPROVING';
  else if (depthRatio > 0.9) decayTrend = 'STABLE';
  else decayTrend = 'DETERIORATING';
  
  let narrative: string;
  if (state === 'ABUNDANT') narrative = 'Market liquidity normalized.';
  else if (state === 'NORMAL') narrative = 'Liquidity conditions stable.';
  else if (state === 'THINNING') narrative = 'Available liquidity constrained.';
  else narrative = 'Market depth reduced.';
  
  if (effectiveLevel < 2) {
    narrative = getGenericDegradedMessage();
  }
  
  return {
    state,
    depthScore: Math.min(100, Math.round(depthRatio * 50)),
    decayTrend,
    narrative
  };
}

function buildVolatilityEnvelopeBlock(
  market: EngineMarketState, 
  careerTier: number,
  effectiveLevel: number
): VolatilityEnvelopeBlock {
  const volRatio = market.volatility / Math.max(0.01, market.volatilityAvg);
  
  let regime: 'CALM' | 'ELEVATED' | 'UNSTABLE';
  if (volRatio < 0.8) regime = 'CALM';
  else if (volRatio < 1.5) regime = 'ELEVATED';
  else regime = 'UNSTABLE';
  
  const baseRange = market.volatility * 100;
  const intradayRange: [number, number] = [
    Math.round((baseRange * 0.6) * 100) / 100,
    Math.round((baseRange * 1.4) * 100) / 100
  ];
  
  const fearBias = careerTier >= 6 ? Math.min(1, Math.max(0, volRatio - 0.5)) : null;
  
  let narrative: string;
  if (regime === 'CALM') narrative = 'Volatility within normal parameters.';
  else if (regime === 'ELEVATED') narrative = 'Market conditions uncertain.';
  else narrative = 'Price confidence diminished.';
  
  if (effectiveLevel < 2) {
    narrative = getGenericDegradedMessage();
  }
  
  return {
    regime,
    intradayRangePct: intradayRange,
    fearBias,
    narrative
  };
}

function buildDeskSignalsBlock(
  desk: EngineDeskState | undefined,
  effectiveLevel: number
): DeskSignalsBlock | null {
  if (effectiveLevel < 3 || !desk) return null;
  
  let stressSummary: 'LOW' | 'MIXED' | 'ELEVATED';
  if (desk.avgStressLevel < 0.3) stressSummary = 'LOW';
  else if (desk.avgStressLevel < 0.6) stressSummary = 'MIXED';
  else stressSummary = 'ELEVATED';
  
  const degradationRisk = Math.round((desk.stressedDesks + desk.failingDesks * 2) / Math.max(1, desk.activeDesks) * 100);
  
  let narrative: string;
  if (stressSummary === 'LOW') narrative = 'Desk operations stable.';
  else if (stressSummary === 'MIXED') narrative = 'Execution capacity adjusting.';
  else narrative = 'Institutional repositioning detected.';
  
  return {
    deskCountVisible: effectiveLevel >= 4 ? desk.activeDesks : Math.ceil(desk.activeDesks / 5) * 5,
    stressSummary,
    executionDegradationRisk: degradationRisk,
    narrative
  };
}

function buildFirmPostureBlock(
  firm: EngineFirmState | undefined,
  effectiveLevel: number
): FirmPostureBlock | null {
  if (effectiveLevel < 4 || !firm) return null;
  
  let narrative: string;
  if (firm.posture === 'AGGRESSIVE') narrative = 'Institutional risk appetite expanding.';
  else if (firm.posture === 'NEUTRAL') narrative = 'Capital positioning stable.';
  else narrative = 'Institutional risk appetite contracting.';
  
  return {
    firmCount: firm.activeFirms,
    posture: firm.posture,
    capitalMobilityIndex: Math.round(firm.capitalMobility * 100),
    narrative
  };
}

function buildArbitrageBlock(
  arbitrage: EngineArbitrageState | undefined,
  careerTier: number,
  effectiveLevel: number
): ArbitrageBlock | null {
  if (effectiveLevel < 4 || !arbitrage) return null;
  
  let narrative: string;
  if (arbitrage.opportunityCount === 0) narrative = 'No actionable inefficiencies detected.';
  else if (arbitrage.timeSensitivity === 'HIGH') narrative = 'Time-sensitive opportunities present.';
  else narrative = 'Market inefficiencies detected.';
  
  return {
    opportunityCount: arbitrage.opportunityCount,
    avgRiskScore: Math.round(arbitrage.avgRiskScore),
    timeSensitivity: arbitrage.timeSensitivity,
    canExecute: careerTier >= 6,
    narrative
  };
}

function buildRegulatoryBlock(
  regulatory: EngineRegulatoryState | undefined,
  careerTier: number,
  effectiveLevel: number
): RegulatoryBlock | null {
  if (effectiveLevel < 5 || !regulatory) return null;
  
  let narrative: string;
  if (regulatory.posture === 'WITHDRAWING') narrative = 'Regulatory oversight reduced.';
  else if (regulatory.posture === 'ACTIVE') narrative = 'Regulatory conditions active.';
  else narrative = 'Regulatory posture neutral.';
  
  return {
    posture: regulatory.posture,
    interventionProbability: careerTier >= 7 ? Math.round(regulatory.interventionProbability * 100) : null,
    credibilityIndex: careerTier >= 7 ? Math.round(regulatory.credibilityIndex * 100) : null,
    narrative
  };
}

function buildTitanBlock(
  titan: EngineTitanState | undefined,
  effectiveLevel: number
): TitanBlock | null {
  if (effectiveLevel < 6 || !titan) return null;
  
  let mythicDescriptor: string;
  let narrative: string;
  
  if (titan.eligibilityRisk === 'DORMANT') {
    mythicDescriptor = 'The old ones sleep.';
    narrative = 'Structural forces dormant.';
  } else if (titan.eligibilityRisk === 'POSSIBLE') {
    mythicDescriptor = 'Shadows lengthen.';
    narrative = 'Constitutional thresholds approaching.';
  } else {
    mythicDescriptor = 'The mountain trembles.';
    narrative = 'Structural intervention imminent.';
  }
  
  return {
    eligibilityRisk: titan.eligibilityRisk,
    mythicDescriptor,
    narrative
  };
}

function buildAutopsyQueueBlock(autopsy: EngineAutopsyState): AutopsyQueueBlock {
  return {
    pendingCount: autopsy.pendingCount,
    availableReports: autopsy.reports.map(r => ({
      eventType: r.eventType,
      unlockAt: r.unlockAt.toISOString(),
      clarityLevel: r.clarityLevel
    }))
  };
}

export function assembleNiteOwlResponse(
  careerTier: number,
  engineData: NiteOwlEngineData
): NiteOwlResponse {
  const baseVisibility = getVisibilityLevelFromTier(careerTier);
  const effectiveLevel = applyOpacityDegradation(baseVisibility, engineData.crisisState);
  
  return {
    meta: buildMetaBlock(careerTier, engineData.crisisState),
    marketPulse: buildMarketPulseBlock(engineData.market, effectiveLevel),
    executionQuality: buildExecutionQualityBlock(engineData.market, effectiveLevel),
    liquidityWeather: buildLiquidityWeatherBlock(engineData.market, effectiveLevel),
    volatilityEnvelope: buildVolatilityEnvelopeBlock(engineData.market, careerTier, effectiveLevel),
    deskSignals: buildDeskSignalsBlock(engineData.desk, effectiveLevel),
    firmPosture: buildFirmPostureBlock(engineData.firm, effectiveLevel),
    arbitrageIntelligence: buildArbitrageBlock(engineData.arbitrage, careerTier, effectiveLevel),
    regulatoryAtmosphere: buildRegulatoryBlock(engineData.regulatory, careerTier, effectiveLevel),
    titanSignals: buildTitanBlock(engineData.titan, effectiveLevel),
    autopsyQueue: buildAutopsyQueueBlock(engineData.autopsy)
  };
}

export function getMockEngineData(crisisState: CrisisState = 'NORMAL'): NiteOwlEngineData {
  return {
    market: {
      confidenceState: crisisState === 'TITAN_EPOCH' ? 'STALE' : 
                       crisisState === 'CRISIS' ? 'INDICATIVE' :
                       crisisState === 'STRESS' ? 'THIN' : 'LIVE',
      priceChangePct: crisisState === 'NORMAL' ? 0.5 : -2.3,
      volume24h: 1500000,
      volumeAvg: 1200000,
      depth: crisisState === 'NORMAL' ? 50000 : 15000,
      depthAvg: 40000,
      volatility: crisisState === 'NORMAL' ? 0.02 : 0.08,
      volatilityAvg: 0.025,
      spreadBps: crisisState === 'NORMAL' ? 5 : 25,
      fillProbability: crisisState === 'NORMAL' ? 0.95 : 0.65,
      expectedDelayMs: crisisState === 'NORMAL' ? 50 : 500
    },
    desk: {
      activeDesks: 36,
      stressedDesks: crisisState === 'NORMAL' ? 2 : 12,
      failingDesks: crisisState === 'CRISIS' || crisisState === 'TITAN_EPOCH' ? 3 : 0,
      avgStressLevel: crisisState === 'NORMAL' ? 0.15 : 0.55
    },
    firm: {
      activeFirms: 11,
      posture: crisisState === 'NORMAL' ? 'NEUTRAL' : 'DEFENSIVE',
      capitalMobility: crisisState === 'NORMAL' ? 0.7 : 0.3
    },
    arbitrage: {
      opportunityCount: crisisState === 'NORMAL' ? 3 : 8,
      avgRiskScore: crisisState === 'NORMAL' ? 25 : 65,
      timeSensitivity: crisisState === 'NORMAL' ? 'LOW' : 'HIGH'
    },
    regulatory: {
      posture: crisisState === 'TITAN_EPOCH' ? 'ACTIVE' :
               crisisState === 'CRISIS' ? 'ACTIVE' : 'OBSERVING',
      interventionProbability: crisisState === 'NORMAL' ? 0.05 : 0.45,
      credibilityIndex: 0.85
    },
    titan: {
      eligibilityRisk: crisisState === 'TITAN_EPOCH' ? 'IMMINENT' :
                       crisisState === 'CRISIS' ? 'POSSIBLE' : 'DORMANT',
      activeEpoch: crisisState === 'TITAN_EPOCH'
    },
    autopsy: {
      pendingCount: crisisState === 'NORMAL' ? 0 : 2,
      reports: crisisState === 'NORMAL' ? [] : [
        {
          eventType: 'LOSS',
          unlockAt: new Date(Date.now() + 3600000),
          clarityLevel: 'MEDIUM'
        }
      ]
    },
    crisisState
  };
}
