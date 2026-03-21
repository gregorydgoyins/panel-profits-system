/**
 * PHASE 16 — INFORMATION ASYMMETRY
 * 
 * This is where different players see different truths.
 * 
 * What it adds:
 * - Delayed information (not everyone sees news at once)
 * - Partial signals (incomplete data)
 * - Confidence-weighted misinformation
 * - Reputation effects for accuracy
 * 
 * After Phase 16, two players can hold the same exposure
 * and experience different realities.
 */

export const PHASE_16_ENABLED = true;

// ═══════════════════════════════════════════════════════════════════════════
// INFORMATION TIERS
// ═══════════════════════════════════════════════════════════════════════════

export type InformationTier = 
  | 'INSIDER'      // First to know, highest accuracy
  | 'PROFESSIONAL' // Early access, high accuracy
  | 'RETAIL'       // Delayed, moderate accuracy
  | 'NOISE';       // Random, low accuracy

export const INFO_PARAMS = {
  INSIDER_DELAY_TICKS: 0,
  PROFESSIONAL_DELAY_TICKS: 1,
  RETAIL_DELAY_TICKS: 3,
  NOISE_DELAY_TICKS: 5,
  
  INSIDER_ACCURACY: 0.95,
  PROFESSIONAL_ACCURACY: 0.80,
  RETAIL_ACCURACY: 0.60,
  NOISE_ACCURACY: 0.30,
  
  SIGNAL_DECAY_PER_TICK: 0.1,
  MISINFORMATION_THRESHOLD: 0.4,
  
  REPUTATION_GAIN_CORRECT: 2,
  REPUTATION_LOSS_WRONG: 5,
  REPUTATION_DECAY_PER_TICK: 0.1
} as const;

// ═══════════════════════════════════════════════════════════════════════════
// SIGNAL TYPES
// ═══════════════════════════════════════════════════════════════════════════

export type SignalType = 
  | 'PRICE_MOVEMENT'
  | 'VOLATILITY_CHANGE'
  | 'LIQUIDITY_SHIFT'
  | 'CORRELATION_UPDATE'
  | 'SCAR_EVENT'
  | 'BRIDGE_ACTIVITY'
  | 'CROWDING_ALERT';

export interface RawSignal {
  id: string;
  type: SignalType;
  exposureId: string;
  trueValue: number;
  magnitude: 'LOW' | 'MEDIUM' | 'HIGH';
  timestamp: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// PERCEIVED SIGNAL (What player actually sees)
// ═══════════════════════════════════════════════════════════════════════════

export interface PerceivedSignal {
  originalSignalId: string;
  type: SignalType;
  exposureId: string;
  perceivedValue: number;
  confidence: number;
  delay: number;
  isMisinformation: boolean;
  accuracy: number;
}

export function perceiveSignal(
  signal: RawSignal,
  tier: InformationTier,
  currentTick: number
): PerceivedSignal | null {
  const delay = getDelayForTier(tier);
  const ticksSinceSignal = currentTick - signal.timestamp;
  
  if (ticksSinceSignal < delay) {
    return null;
  }
  
  const baseAccuracy = getAccuracyForTier(tier);
  const decayedAccuracy = Math.max(0.1, baseAccuracy - (ticksSinceSignal * INFO_PARAMS.SIGNAL_DECAY_PER_TICK));
  
  const isMisinformation = decayedAccuracy < INFO_PARAMS.MISINFORMATION_THRESHOLD;
  
  let perceivedValue = signal.trueValue;
  if (isMisinformation) {
    const errorMagnitude = (1 - decayedAccuracy) * signal.trueValue;
    perceivedValue = signal.trueValue + (Math.random() > 0.5 ? errorMagnitude : -errorMagnitude);
  } else {
    const noise = (1 - decayedAccuracy) * signal.trueValue * 0.2;
    perceivedValue = signal.trueValue + (Math.random() - 0.5) * noise * 2;
  }
  
  return {
    originalSignalId: signal.id,
    type: signal.type,
    exposureId: signal.exposureId,
    perceivedValue,
    confidence: decayedAccuracy,
    delay: ticksSinceSignal,
    isMisinformation,
    accuracy: decayedAccuracy
  };
}

function getDelayForTier(tier: InformationTier): number {
  switch (tier) {
    case 'INSIDER': return INFO_PARAMS.INSIDER_DELAY_TICKS;
    case 'PROFESSIONAL': return INFO_PARAMS.PROFESSIONAL_DELAY_TICKS;
    case 'RETAIL': return INFO_PARAMS.RETAIL_DELAY_TICKS;
    case 'NOISE': return INFO_PARAMS.NOISE_DELAY_TICKS;
  }
}

function getAccuracyForTier(tier: InformationTier): number {
  switch (tier) {
    case 'INSIDER': return INFO_PARAMS.INSIDER_ACCURACY;
    case 'PROFESSIONAL': return INFO_PARAMS.PROFESSIONAL_ACCURACY;
    case 'RETAIL': return INFO_PARAMS.RETAIL_ACCURACY;
    case 'NOISE': return INFO_PARAMS.NOISE_ACCURACY;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// PLAYER INFORMATION STATE
// ═══════════════════════════════════════════════════════════════════════════

export interface PlayerInfoState {
  playerId: string;
  tier: InformationTier;
  reputation: number;
  signalHistory: PerceivedSignal[];
  correctPredictions: number;
  wrongPredictions: number;
  informationEdge: number;
}

export function createPlayerInfoState(
  playerId: string,
  tier: InformationTier
): PlayerInfoState {
  return {
    playerId,
    tier,
    reputation: 50,
    signalHistory: [],
    correctPredictions: 0,
    wrongPredictions: 0,
    informationEdge: calculateEdge(tier, 50)
  };
}

function calculateEdge(tier: InformationTier, reputation: number): number {
  const tierBonus = {
    'INSIDER': 30,
    'PROFESSIONAL': 15,
    'RETAIL': 0,
    'NOISE': -15
  }[tier];
  
  return (reputation / 100) * 50 + tierBonus;
}

// ═══════════════════════════════════════════════════════════════════════════
// PREDICTION TRACKING
// ═══════════════════════════════════════════════════════════════════════════

export interface Prediction {
  id: string;
  playerId: string;
  exposureId: string;
  direction: 'UP' | 'DOWN' | 'FLAT';
  magnitude: number;
  confidence: number;
  madeAtTick: number;
  resolvesAtTick: number;
  resolved: boolean;
  wasCorrect: boolean | null;
}

export function resolvePrediction(
  prediction: Prediction,
  actualChange: number,
  playerState: PlayerInfoState
): PlayerInfoState {
  const correctDirection = 
    (prediction.direction === 'UP' && actualChange > 0) ||
    (prediction.direction === 'DOWN' && actualChange < 0) ||
    (prediction.direction === 'FLAT' && Math.abs(actualChange) < 1);
  
  const magnitudeAccuracy = 1 - Math.abs(prediction.magnitude - Math.abs(actualChange)) / Math.max(prediction.magnitude, Math.abs(actualChange), 1);
  
  const wasCorrect = correctDirection && magnitudeAccuracy > 0.5;
  
  let newReputation = playerState.reputation;
  if (wasCorrect) {
    newReputation += INFO_PARAMS.REPUTATION_GAIN_CORRECT * prediction.confidence;
    playerState.correctPredictions++;
  } else {
    newReputation -= INFO_PARAMS.REPUTATION_LOSS_WRONG * prediction.confidence;
    playerState.wrongPredictions++;
  }
  
  newReputation = Math.max(0, Math.min(100, newReputation));
  
  return {
    ...playerState,
    reputation: newReputation,
    informationEdge: calculateEdge(playerState.tier, newReputation)
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// INFORMATION DISPERSION
// ═══════════════════════════════════════════════════════════════════════════

export interface InformationDispersion {
  signalId: string;
  insidersSaw: number;
  professionalsSaw: number;
  retailSaw: number;
  noiseSaw: number;
  averageAccuracy: number;
  informationAdvantage: number;
}

export function calculateDispersion(
  signal: RawSignal,
  playerStates: PlayerInfoState[],
  currentTick: number
): InformationDispersion {
  let insidersSaw = 0;
  let professionalsSaw = 0;
  let retailSaw = 0;
  let noiseSaw = 0;
  let totalAccuracy = 0;
  let sawCount = 0;
  
  for (const player of playerStates) {
    const perceived = perceiveSignal(signal, player.tier, currentTick);
    if (perceived) {
      sawCount++;
      totalAccuracy += perceived.accuracy;
      
      switch (player.tier) {
        case 'INSIDER': insidersSaw++; break;
        case 'PROFESSIONAL': professionalsSaw++; break;
        case 'RETAIL': retailSaw++; break;
        case 'NOISE': noiseSaw++; break;
      }
    }
  }
  
  const averageAccuracy = sawCount > 0 ? totalAccuracy / sawCount : 0;
  const informationAdvantage = (insidersSaw + professionalsSaw) / Math.max(1, sawCount);
  
  return {
    signalId: signal.id,
    insidersSaw,
    professionalsSaw,
    retailSaw,
    noiseSaw,
    averageAccuracy,
    informationAdvantage
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// WHY PROFESSIONALS BEAT AMATEURS
// ═══════════════════════════════════════════════════════════════════════════

export interface EdgeAnalysis {
  professionalEdge: number;
  retailDisadvantage: number;
  timingAdvantage: number;
  accuracyGap: number;
  expectedOutperformance: number;
}

export function analyzeEdge(
  professional: PlayerInfoState,
  retail: PlayerInfoState
): EdgeAnalysis {
  const proDelay = getDelayForTier(professional.tier);
  const retailDelay = getDelayForTier(retail.tier);
  const timingAdvantage = retailDelay - proDelay;
  
  const proAccuracy = getAccuracyForTier(professional.tier) * (professional.reputation / 100);
  const retailAccuracy = getAccuracyForTier(retail.tier) * (retail.reputation / 100);
  const accuracyGap = proAccuracy - retailAccuracy;
  
  const expectedOutperformance = (timingAdvantage * 2) + (accuracyGap * 50) + 
    (professional.informationEdge - retail.informationEdge);
  
  return {
    professionalEdge: professional.informationEdge,
    retailDisadvantage: -retail.informationEdge,
    timingAdvantage,
    accuracyGap,
    expectedOutperformance
  };
}
