/**
 * CROSS-LAYER INTEGRATION ADAPTER
 * 
 * Connects Phase 4 Hybrids & Wrappers to Phase 1-3 infrastructure:
 * - RFORE (Risk-Free Overnight Rate Engine)
 * - Repo/Reverse Repo Engine
 * - Commercial Paper & Banker's Acceptances
 * - CDS Engine
 * - IRS Engine
 * - TRS Engine
 * - Securitization Engine
 * 
 * Provides unified interface for:
 * - Rate lookups (discount factors, funding costs)
 * - Credit risk (CDS spreads, default probabilities)
 * - Liquidity conditions (repo haircuts, funding stress)
 * - Crisis propagation (stress injection into underlying layers)
 */

import { v4 as uuidv4 } from 'uuid';

export type LayerType = 
  | 'RFORE'
  | 'REPO'
  | 'COMMERCIAL_PAPER'
  | 'CDS'
  | 'IRS'
  | 'TRS'
  | 'SECURITIZATION';

export type MoneyMarketState = 
  | 'CALM'
  | 'TIGHTENING'
  | 'STRESSED'
  | 'CRISIS'
  | 'SCARRED';

export interface RateSnapshot {
  layer: LayerType;
  timestamp: Date;
  baseRate: number;
  spread: number;
  effectiveRate: number;
  state: MoneyMarketState;
}

export interface CreditSnapshot {
  entityId: string;
  cdsSpread: number;
  defaultProbability: number;
  recoveryRate: number;
  rating: string;
  timestamp: Date;
}

export interface LiquiditySnapshot {
  layer: LayerType;
  haircut: number;
  fundingCost: number;
  rolloverRisk: number;
  marginRequirement: number;
  state: MoneyMarketState;
}

export interface PropagationResult {
  layer: LayerType;
  previousState: MoneyMarketState;
  newState: MoneyMarketState;
  impactMagnitude: number;
  timestamp: Date;
}

const layerStates = new Map<LayerType, MoneyMarketState>();
const rateCache = new Map<string, RateSnapshot>();
const creditCache = new Map<string, CreditSnapshot>();
const liquidityCache = new Map<LayerType, LiquiditySnapshot>();
const propagationLog: PropagationResult[] = [];

const BASE_RATES: Record<LayerType, number> = {
  RFORE: 0.05,
  REPO: 0.052,
  COMMERCIAL_PAPER: 0.055,
  CDS: 0.01,
  IRS: 0.048,
  TRS: 0.058,
  SECURITIZATION: 0.065
};

const STATE_SPREADS: Record<MoneyMarketState, number> = {
  CALM: 0,
  TIGHTENING: 0.005,
  STRESSED: 0.015,
  CRISIS: 0.04,
  SCARRED: 0.025
};

const LAYER_DEPENDENCIES: Record<LayerType, LayerType[]> = {
  RFORE: [],
  REPO: ['RFORE'],
  COMMERCIAL_PAPER: ['RFORE', 'REPO'],
  CDS: ['RFORE'],
  IRS: ['RFORE'],
  TRS: ['RFORE', 'CDS'],
  SECURITIZATION: ['RFORE', 'REPO', 'CDS']
};

function initializeLayers(): void {
  const layers: LayerType[] = ['RFORE', 'REPO', 'COMMERCIAL_PAPER', 'CDS', 'IRS', 'TRS', 'SECURITIZATION'];
  for (const layer of layers) {
    if (!layerStates.has(layer)) {
      layerStates.set(layer, 'CALM');
    }
  }
}

initializeLayers();

export function getLayerState(layer: LayerType): MoneyMarketState {
  return layerStates.get(layer) || 'CALM';
}

export function setLayerState(layer: LayerType, state: MoneyMarketState): void {
  layerStates.set(layer, state);
}

export function getRateSnapshot(layer: LayerType): RateSnapshot {
  const cacheKey = `${layer}-${new Date().toISOString().slice(0, 10)}`;
  
  if (rateCache.has(cacheKey)) {
    return rateCache.get(cacheKey)!;
  }
  
  const state = getLayerState(layer);
  const baseRate = BASE_RATES[layer];
  const stateSpread = STATE_SPREADS[state];
  
  let dependencySpread = 0;
  const deps = LAYER_DEPENDENCIES[layer];
  for (const dep of deps) {
    const depState = getLayerState(dep);
    dependencySpread += STATE_SPREADS[depState] * 0.5;
  }
  
  const snapshot: RateSnapshot = {
    layer,
    timestamp: new Date(),
    baseRate,
    spread: stateSpread + dependencySpread,
    effectiveRate: baseRate + stateSpread + dependencySpread,
    state
  };
  
  rateCache.set(cacheKey, snapshot);
  return snapshot;
}

export function getDiscountFactor(maturityYears: number, layer: LayerType = 'RFORE'): number {
  const rate = getRateSnapshot(layer);
  return Math.exp(-rate.effectiveRate * maturityYears);
}

export function getFundingRate(layer: LayerType = 'RFORE'): number {
  const rate = getRateSnapshot(layer);
  return rate.effectiveRate;
}

export function getCreditSnapshot(entityId: string): CreditSnapshot {
  if (creditCache.has(entityId)) {
    return creditCache.get(entityId)!;
  }
  
  const cdsState = getLayerState('CDS');
  const basePD = 0.02;
  const stateMultiplier = cdsState === 'CRISIS' ? 5 : cdsState === 'STRESSED' ? 2.5 : cdsState === 'TIGHTENING' ? 1.5 : 1;
  
  const snapshot: CreditSnapshot = {
    entityId,
    cdsSpread: 0.01 * stateMultiplier,
    defaultProbability: basePD * stateMultiplier,
    recoveryRate: cdsState === 'CRISIS' ? 0.25 : 0.40,
    rating: cdsState === 'CRISIS' ? 'CCC' : cdsState === 'STRESSED' ? 'BB' : 'BBB',
    timestamp: new Date()
  };
  
  creditCache.set(entityId, snapshot);
  return snapshot;
}

export function getCDSSpread(entityId: string): number {
  return getCreditSnapshot(entityId).cdsSpread;
}

export function getDefaultProbability(entityId: string): number {
  return getCreditSnapshot(entityId).defaultProbability;
}

export function getLiquiditySnapshot(layer: LayerType): LiquiditySnapshot {
  if (liquidityCache.has(layer)) {
    return liquidityCache.get(layer)!;
  }
  
  const state = getLayerState(layer);
  
  const baseHaircuts: Record<LayerType, number> = {
    RFORE: 0,
    REPO: 0.02,
    COMMERCIAL_PAPER: 0.05,
    CDS: 0.03,
    IRS: 0.02,
    TRS: 0.04,
    SECURITIZATION: 0.08
  };
  
  const stateHaircutMultiplier: Record<MoneyMarketState, number> = {
    CALM: 1,
    TIGHTENING: 1.25,
    STRESSED: 2,
    CRISIS: 4,
    SCARRED: 2.5
  };
  
  const snapshot: LiquiditySnapshot = {
    layer,
    haircut: baseHaircuts[layer] * stateHaircutMultiplier[state],
    fundingCost: getFundingRate(layer),
    rolloverRisk: state === 'CRISIS' ? 0.8 : state === 'STRESSED' ? 0.4 : state === 'TIGHTENING' ? 0.15 : 0.05,
    marginRequirement: baseHaircuts[layer] * stateHaircutMultiplier[state] * 1.5,
    state
  };
  
  liquidityCache.set(layer, snapshot);
  return snapshot;
}

export function getRepoHaircut(collateralType: string = 'TREASURY'): number {
  const repoState = getLayerState('REPO');
  const baseHaircut = collateralType === 'TREASURY' ? 0.01 : 
                      collateralType === 'AGENCY' ? 0.02 :
                      collateralType === 'CORPORATE' ? 0.05 : 0.10;
  
  const stateMultiplier = repoState === 'CRISIS' ? 3 : repoState === 'STRESSED' ? 2 : 1;
  return baseHaircut * stateMultiplier;
}

export function propagateStress(
  sourceLayer: LayerType, 
  severity: number, 
  reason: string
): PropagationResult[] {
  const results: PropagationResult[] = [];
  const currentState = getLayerState(sourceLayer);
  const newState = determineNewState(currentState, severity);
  
  if (newState !== currentState) {
    setLayerState(sourceLayer, newState);
    results.push({
      layer: sourceLayer,
      previousState: currentState,
      newState,
      impactMagnitude: severity,
      timestamp: new Date()
    });
  }
  
  const downstreamLayers = findDownstreamLayers(sourceLayer);
  for (const downstream of downstreamLayers) {
    const transmissionFactor = getTransmissionFactor(sourceLayer, downstream);
    const propagatedSeverity = severity * transmissionFactor;
    
    if (propagatedSeverity > 10) {
      const downstreamCurrent = getLayerState(downstream);
      const downstreamNew = determineNewState(downstreamCurrent, propagatedSeverity);
      
      if (downstreamNew !== downstreamCurrent) {
        setLayerState(downstream, downstreamNew);
        results.push({
          layer: downstream,
          previousState: downstreamCurrent,
          newState: downstreamNew,
          impactMagnitude: propagatedSeverity,
          timestamp: new Date()
        });
      }
    }
  }
  
  propagationLog.push(...results);
  clearCaches();
  
  return results;
}

function determineNewState(current: MoneyMarketState, severity: number): MoneyMarketState {
  if (severity >= 80) return 'CRISIS';
  if (severity >= 50) return 'STRESSED';
  if (severity >= 25) return 'TIGHTENING';
  if (current === 'CRISIS' && severity < 30) return 'SCARRED';
  return current;
}

function findDownstreamLayers(source: LayerType): LayerType[] {
  const downstream: LayerType[] = [];
  const allLayers: LayerType[] = ['RFORE', 'REPO', 'COMMERCIAL_PAPER', 'CDS', 'IRS', 'TRS', 'SECURITIZATION'];
  
  for (const layer of allLayers) {
    if (LAYER_DEPENDENCIES[layer].includes(source)) {
      downstream.push(layer);
    }
  }
  
  return downstream;
}

function getTransmissionFactor(from: LayerType, to: LayerType): number {
  const transmissionMatrix: Record<string, number> = {
    'RFORE-REPO': 0.9,
    'RFORE-COMMERCIAL_PAPER': 0.85,
    'RFORE-CDS': 0.7,
    'RFORE-IRS': 0.95,
    'RFORE-TRS': 0.8,
    'RFORE-SECURITIZATION': 0.75,
    'REPO-COMMERCIAL_PAPER': 0.6,
    'REPO-SECURITIZATION': 0.7,
    'CDS-TRS': 0.85,
    'CDS-SECURITIZATION': 0.8
  };
  
  return transmissionMatrix[`${from}-${to}`] || 0.5;
}

function clearCaches(): void {
  rateCache.clear();
  creditCache.clear();
  liquidityCache.clear();
}

export function getSwapRate(tenorYears: number): number {
  const irsState = getLayerState('IRS');
  const rfore = getRateSnapshot('RFORE');
  
  const termPremium = tenorYears * 0.001;
  const stateSpread = STATE_SPREADS[irsState];
  
  return rfore.effectiveRate + termPremium + stateSpread;
}

export function getTRSFundingRate(underlyingType: string): number {
  const trsState = getLayerState('TRS');
  const rfore = getRateSnapshot('RFORE');
  
  const typeSpread = underlyingType === 'EQUITY' ? 0.02 :
                     underlyingType === 'BOND' ? 0.01 :
                     underlyingType === 'INDEX' ? 0.015 : 0.025;
  
  return rfore.effectiveRate + typeSpread + STATE_SPREADS[trsState];
}

export function getSecuritizationYield(trancheType: string): number {
  const secState = getLayerState('SECURITIZATION');
  const rfore = getRateSnapshot('RFORE');
  
  const trancheSpread = trancheType === 'SENIOR' ? 0.01 :
                        trancheType === 'MEZZANINE' ? 0.04 :
                        trancheType === 'EQUITY' ? 0.15 : 0.02;
  
  return rfore.effectiveRate + trancheSpread + STATE_SPREADS[secState];
}

export function resetAdapter(): void {
  layerStates.clear();
  rateCache.clear();
  creditCache.clear();
  liquidityCache.clear();
  propagationLog.length = 0;
  initializeLayers();
}

export function getSystemHealth(): Record<LayerType, MoneyMarketState> {
  const health: Record<string, MoneyMarketState> = {};
  const layers: LayerType[] = ['RFORE', 'REPO', 'COMMERCIAL_PAPER', 'CDS', 'IRS', 'TRS', 'SECURITIZATION'];
  
  for (const layer of layers) {
    health[layer] = getLayerState(layer);
  }
  
  return health as Record<LayerType, MoneyMarketState>;
}

export function getPropagationHistory(): PropagationResult[] {
  return [...propagationLog];
}

export function getOverallSystemStress(): number {
  const layers: LayerType[] = ['RFORE', 'REPO', 'COMMERCIAL_PAPER', 'CDS', 'IRS', 'TRS', 'SECURITIZATION'];
  const stateScores: Record<MoneyMarketState, number> = {
    CALM: 0,
    TIGHTENING: 25,
    STRESSED: 50,
    CRISIS: 90,
    SCARRED: 60
  };
  
  let totalScore = 0;
  for (const layer of layers) {
    const state = getLayerState(layer);
    totalScore += stateScores[state];
  }
  
  return totalScore / layers.length;
}
