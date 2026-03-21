/**
 * PANEL PROFITS — CRYPTO ASSET LAYER
 * 
 * Belief-driven instruments. Not pricing instruments.
 * 
 * CORE PRINCIPLE (HARD LOCK):
 * "Crypto is lens, not lever."
 * 
 * Crypto may:
 * - observe, reflect, annotate, dramatize, record belief
 * 
 * Crypto may NEVER:
 * - influence pricing (WAV/AVE/TAW)
 * - influence indexes, funds, rebalancing
 * - influence governance or issuance
 * 
 * TIER ENFORCEMENT:
 * Senior Partners ONLY via "Unbacked Asset Stewardship" ability
 */

import * as stenographer from './observation/stenographer';

// ========================================
// CRYPTO ASSET TYPES
// ========================================

export type CryptoAssetType = 
  | 'canon_coin'      // Narrative anchors, long half-life (180 days)
  | 'meme_coin'       // Attention bursts, short half-life (14 days)
  | 'utility_token'   // Access tokens, no decay
  | 'defi_experiment'; // Sandboxed coordination simulations

export type CryptoStatus =
  | 'active'
  | 'decaying'
  | 'collapsed'
  | 'abandoned';

export interface CryptoAsset {
  id: string;
  type: CryptoAssetType;
  name: string;
  symbol: string;
  stewardId: string;           // Senior Partner who created it
  firmId?: string;             // Agency affiliation (optional)
  createdAt: Date;
  lastActivityAt: Date;
  status: CryptoStatus;
  beliefScore: number;         // 0.0 to 1.0, decays over time
  observationCount: number;    // Total observations recorded
  totalSupply: number;         // Tokens in existence
  circulatingSupply: number;   // Tokens in circulation
  narrativeContext?: string;   // Canon/universe context
  readonly: true;
}

export interface BeliefMetrics {
  observationCount: number;
  narrativeIntensity: number;   // 0.0 to 1.0
  participationVelocity: number; // observations per day
  culturalContext: number;       // 0.0 to 1.0 (from Currency Layer)
  timeDecayFactor: number;       // 0.0 to 1.0
  compositeScore: number;        // Weighted combination
}

// ========================================
// DECAY CONSTANTS
// ========================================

export const DECAY_HALF_LIVES: Record<CryptoAssetType, number | null> = {
  canon_coin: 180,        // 180-day half-life
  meme_coin: 14,          // 14-day half-life
  utility_token: null,    // No decay
  defi_experiment: 30,    // 30-day half-life
};

export const COLLAPSE_THRESHOLD = 0.01;  // Below 1% belief = collapsed
export const ABANDONMENT_DAYS = 90;      // 90 days no activity = abandoned

// ========================================
// CRYPTO REGISTRY
// ========================================

const cryptoAssets: Map<string, CryptoAsset> = new Map();

// ========================================
// ASSET CREATION (SENIOR PARTNER ONLY)
// ========================================

export interface CreateCryptoParams {
  type: CryptoAssetType;
  name: string;
  symbol: string;
  stewardId: string;
  firmId?: string;
  initialSupply: number;
  narrativeContext?: string;
}

export function createCryptoAsset(params: CreateCryptoParams): CryptoAsset {
  const id = `CRYPTO-${params.symbol}-${Date.now()}`;
  
  const asset: CryptoAsset = {
    id,
    type: params.type,
    name: params.name,
    symbol: params.symbol,
    stewardId: params.stewardId,
    firmId: params.firmId,
    createdAt: new Date(),
    lastActivityAt: new Date(),
    status: 'active',
    beliefScore: 1.0,
    observationCount: 0,
    totalSupply: params.initialSupply,
    circulatingSupply: params.initialSupply,
    narrativeContext: params.narrativeContext,
    readonly: true,
  };
  
  cryptoAssets.set(id, asset);
  
  stenographer.recordCryptoCreation(
    id,
    params.type,
    params.stewardId,
    params.firmId
  );
  
  return { ...asset };
}

export function getCryptoAsset(id: string): CryptoAsset | null {
  const asset = cryptoAssets.get(id);
  return asset ? { ...asset } : null;
}

export function getAllCryptoAssets(): CryptoAsset[] {
  return Array.from(cryptoAssets.values()).map(a => ({ ...a }));
}

export function getCryptoAssetsByType(type: CryptoAssetType): CryptoAsset[] {
  return Array.from(cryptoAssets.values())
    .filter(a => a.type === type)
    .map(a => ({ ...a }));
}

export function getCryptoAssetsBySteward(stewardId: string): CryptoAsset[] {
  return Array.from(cryptoAssets.values())
    .filter(a => a.stewardId === stewardId)
    .map(a => ({ ...a }));
}

// ========================================
// BELIEF DECAY MECHANICS
// ========================================

export function calculateDecay(
  currentScore: number,
  assetType: CryptoAssetType,
  daysSinceActivity: number
): number {
  const halfLife = DECAY_HALF_LIVES[assetType];
  
  if (halfLife === null) {
    return currentScore;
  }
  
  const decayFactor = Math.pow(0.5, daysSinceActivity / halfLife);
  return currentScore * decayFactor;
}

export function applyDecay(assetId: string): CryptoAsset | null {
  const asset = cryptoAssets.get(assetId);
  if (!asset) return null;
  
  const now = new Date();
  const daysSinceActivity = (now.getTime() - asset.lastActivityAt.getTime()) / (1000 * 60 * 60 * 24);
  
  if (daysSinceActivity < 1) {
    return { ...asset };
  }
  
  const previousScore = asset.beliefScore;
  const newScore = calculateDecay(previousScore, asset.type, daysSinceActivity);
  
  const updatedAsset: CryptoAsset = {
    ...asset,
    beliefScore: newScore,
    status: newScore < COLLAPSE_THRESHOLD ? 'collapsed' : 
            daysSinceActivity > ABANDONMENT_DAYS ? 'abandoned' : 'decaying',
  };
  
  cryptoAssets.set(assetId, updatedAsset);
  
  stenographer.recordCryptoDecay(
    assetId,
    previousScore,
    newScore,
    Math.floor(daysSinceActivity)
  );
  
  if (newScore < COLLAPSE_THRESHOLD) {
    stenographer.recordCryptoCollapse(
      assetId,
      newScore,
      'Belief score below collapse threshold'
    );
  }
  
  if (daysSinceActivity > ABANDONMENT_DAYS && asset.status !== 'abandoned') {
    stenographer.recordCryptoAbandonment(assetId, Math.floor(daysSinceActivity));
  }
  
  return { ...updatedAsset };
}

export function applyDecayToAll(): CryptoAsset[] {
  const results: CryptoAsset[] = [];
  
  for (const [id] of cryptoAssets) {
    const updated = applyDecay(id);
    if (updated) {
      results.push(updated);
    }
  }
  
  return results;
}

// ========================================
// BELIEF METRICS (OBSERVATION-BASED)
// ========================================

export function calculateBeliefMetrics(assetId: string): BeliefMetrics | null {
  const asset = cryptoAssets.get(assetId);
  if (!asset) return null;
  
  const now = new Date();
  const ageInDays = (now.getTime() - asset.createdAt.getTime()) / (1000 * 60 * 60 * 24);
  const daysSinceActivity = (now.getTime() - asset.lastActivityAt.getTime()) / (1000 * 60 * 60 * 24);
  
  const participationVelocity = ageInDays > 0 
    ? asset.observationCount / ageInDays 
    : 0;
  
  const narrativeIntensity = Math.min(1.0, asset.observationCount / 100);
  
  const halfLife = DECAY_HALF_LIVES[asset.type];
  const timeDecayFactor = halfLife === null 
    ? 1.0 
    : Math.pow(0.5, daysSinceActivity / halfLife);
  
  const culturalContext = asset.narrativeContext ? 0.75 : 0.5;
  
  const compositeScore = (
    0.25 * Math.min(1.0, asset.observationCount / 50) +
    0.25 * narrativeIntensity +
    0.20 * Math.min(1.0, participationVelocity / 10) +
    0.15 * culturalContext +
    0.15 * timeDecayFactor
  );
  
  return {
    observationCount: asset.observationCount,
    narrativeIntensity,
    participationVelocity,
    culturalContext,
    timeDecayFactor,
    compositeScore,
  };
}

// ========================================
// BELIEF REINFORCEMENT
// ========================================

export type ReinforcementType = 
  | 'observation'       // Someone observed the asset
  | 'narrative_event'   // Story event referenced this asset
  | 'cultural_moment';  // Cultural context reinforcement

const REINFORCEMENT_WEIGHTS: Record<ReinforcementType, number> = {
  observation: 0.01,        // +1% per observation (capped)
  narrative_event: 0.05,    // +5% per story event
  cultural_moment: 0.02,    // +2% per cultural moment
};

export function reinforceAsset(
  assetId: string,
  reinforcementType: ReinforcementType
): CryptoAsset | null {
  const asset = cryptoAssets.get(assetId);
  if (!asset) return null;
  
  if (asset.status === 'collapsed' || asset.status === 'abandoned') {
    return { ...asset };
  }
  
  const weight = REINFORCEMENT_WEIGHTS[reinforcementType];
  const newObservationCount = asset.observationCount + 1;
  
  const currentScore = asset.beliefScore;
  const reinforcement = weight * (1 - currentScore);
  const newScore = Math.min(1.0, currentScore + reinforcement);
  
  const updatedAsset: CryptoAsset = {
    ...asset,
    beliefScore: newScore,
    observationCount: newObservationCount,
    lastActivityAt: new Date(),
    status: 'active',
  };
  
  cryptoAssets.set(assetId, updatedAsset);
  
  stenographer.recordCryptoReinforcement(
    assetId,
    reinforcementType,
    newScore
  );
  
  stenographer.recordCryptoBeliefUpdate(
    assetId,
    newScore,
    newObservationCount
  );
  
  return { ...updatedAsset };
}

// ========================================
// CRYPTO PRICING (BELIEF-BASED, NOT FINANCIAL)
// ========================================

export interface CryptoBeliefPrice {
  assetId: string;
  beliefScore: number;
  displayValue: number;      // Arbitrary unit, not dollars
  volatilityIndex: number;   // 0.0 to 1.0
  isAuthoritative: false;    // ALWAYS false - never authoritative
}

export function getCryptoBeliefPrice(assetId: string): CryptoBeliefPrice | null {
  const asset = cryptoAssets.get(assetId);
  if (!asset) return null;
  
  const metrics = calculateBeliefMetrics(assetId);
  if (!metrics) return null;
  
  const volatilityByType: Record<CryptoAssetType, number> = {
    canon_coin: 0.2,
    meme_coin: 0.9,
    utility_token: 0.1,
    defi_experiment: 0.7,
  };
  
  const displayValue = asset.beliefScore * 100;
  
  return {
    assetId,
    beliefScore: asset.beliefScore,
    displayValue,
    volatilityIndex: volatilityByType[asset.type],
    isAuthoritative: false,
  };
}

// ========================================
// STRUCTURAL ISOLATION ENFORCEMENT
// ========================================

export function cryptoAffectsPricing(): false {
  return false;
}

export function cryptoCanBeIndexed(): false {
  return false;
}

export function cryptoCanBeWrapped(): false {
  return false;
}

export function cryptoCanBeCollateralized(): false {
  return false;
}

export function cryptoAffectsGovernance(): false {
  return false;
}

export function cryptoProducesYield(): false {
  return false;
}

export function validateCryptoIsolation(): {
  isolated: true;
  violations: never[];
} {
  return {
    isolated: true,
    violations: [],
  };
}

// ========================================
// RISK WARNINGS (MANDATORY, UNSUPPRESSABLE)
// ========================================

export interface CryptoWarning {
  assetId: string;
  warningText: string;
  canBeSuppressed: false;
  displayRequired: true;
}

export function getCryptoWarning(assetId: string): CryptoWarning {
  return {
    assetId,
    warningText: 'UNBACKED · UNINSURED · UNSTABLE\nThis instrument is not supported by Panel Profits pricing systems.\nLoss is expected.\nParticipation is voluntary.',
    canBeSuppressed: false,
    displayRequired: true,
  };
}

// ========================================
// TIER ENFORCEMENT
// ========================================

export type PlayerTier = 
  | 'regular_player'
  | 'junior_broker'
  | 'senior_broker'
  | 'senior_partner'
  | 'agency_owner';

export function canCreateCrypto(tier: PlayerTier): boolean {
  return tier === 'senior_partner';
}

export function canOwnCrypto(tier: PlayerTier): boolean {
  return tier === 'senior_partner';
}

export function canApproveCryptoParticipation(tier: PlayerTier): boolean {
  return tier === 'agency_owner';
}

export function validateCryptoCreationPermission(tier: PlayerTier): {
  allowed: boolean;
  reason: string;
} {
  if (tier === 'senior_partner') {
    return { allowed: true, reason: 'Senior Partner has Unbacked Asset Stewardship ability' };
  }
  
  if (tier === 'agency_owner') {
    return { allowed: false, reason: 'Agency Owners approve but do not operate crypto directly' };
  }
  
  return { allowed: false, reason: `${tier} does not have crypto creation privileges` };
}

// ========================================
// UTILITY FUNCTIONS
// ========================================

export function clearCryptoRegistry(): void {
  cryptoAssets.clear();
}

export function getCryptoStats(): {
  totalAssets: number;
  byType: Record<CryptoAssetType, number>;
  byStatus: Record<CryptoStatus, number>;
  averageBeliefScore: number;
} {
  const assets = Array.from(cryptoAssets.values());
  
  const byType: Record<CryptoAssetType, number> = {
    canon_coin: 0,
    meme_coin: 0,
    utility_token: 0,
    defi_experiment: 0,
  };
  
  const byStatus: Record<CryptoStatus, number> = {
    active: 0,
    decaying: 0,
    collapsed: 0,
    abandoned: 0,
  };
  
  let totalBelief = 0;
  
  for (const asset of assets) {
    byType[asset.type]++;
    byStatus[asset.status]++;
    totalBelief += asset.beliefScore;
  }
  
  return {
    totalAssets: assets.length,
    byType,
    byStatus,
    averageBeliefScore: assets.length > 0 ? totalBelief / assets.length : 0,
  };
}
