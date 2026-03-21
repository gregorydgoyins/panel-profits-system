/**
 * REPO / REVERSE REPO ENGINE
 * Phase 1 — Step 2 (Money Market Spine)
 * 
 * Built directly on RFORE — no new primitives.
 * 
 * Repo is secured overnight funding.
 * It is how institutions turn balance sheets into liquidity.
 * 
 * CRITICAL RULES:
 * ❌ Repo is not tradable
 * ❌ No manual haircuts
 * ❌ No roll grace periods
 * ❌ No PE or illiquid collateral
 * ❌ No instant resets post-crisis
 * 
 * Repo is boring, brutal, and correct.
 */

import {
  getCurrentRate,
  getCurrentState,
  getCurrentOutput,
  type RFOREState
} from '../rfore/riskFreeOvernightRateService';

// =============================================================================
// TYPES
// =============================================================================

export type RepoState = 'NORMAL' | 'HAIRCUT_WIDENING' | 'ROLL_DIFFICULT' | 'ROLL_FAIL' | 'LIQUIDATION';

export type CollateralType = 
  | 'TREASURY'
  | 'HIGH_GRADE_CORP_DEBT'
  | 'WAV_ASSET'
  | 'ABS_SENIOR_TRANCHE'
  | 'MUNICIPAL_DEBT'
  | 'PRIVATE_EQUITY'
  | 'PRE_EVENT_ASSET';

export interface CollateralAsset {
  id: string;
  type: CollateralType;
  marketValue: number;
  volatility: number;           // Rolling price variance (0-1)
  rating?: string;              // For corp debt
  isLiquid: boolean;
}

export interface RepoContract {
  id: string;
  borrowerId: string;
  lenderId: string;
  collateral: CollateralAsset[];
  principal: number;            // Cash borrowed
  repoRate: number;             // Annualized rate
  effectiveHaircut: number;     // Aggregate haircut applied
  createdAt: number;
  maturityAt: number;           // Overnight = createdAt + 1 day
  state: RepoState;
  rollAttempts: number;
  lastRollAt: number | null;
}

export interface RepoConfig {
  baseHaircuts: {
    TREASURY: number;
    HIGH_GRADE_CORP_DEBT: number;
    WAV_ASSET_LOW: number;
    WAV_ASSET_HIGH: number;
  };
  rforeStateAddon: {
    CALM: number;
    TIGHTENING: number;
    STRESSED: number;
    CRISIS: number;
    SCARRED: number;
  };
  counterpartyRiskSpreadBase: number;
  maxRollAttempts: number;
  rollDifficultyThreshold: number;
  reverseRepoSpread: number;    // Spread below RFORE for reverse repo
}

export interface HaircutComponents {
  baseHaircut: number;
  volatilityAddon: number;
  counterpartyPenalty: number;
  rforeStateAddon: number;
  effectiveHaircut: number;
}

export interface RepoRateComponents {
  rfore: number;
  haircutPremium: number;
  counterpartyRiskSpread: number;
  systemStressAddon: number;
  totalRate: number;
}

export interface RepoEvent {
  id: string;
  timestamp: number;
  eventType: 'REPO_CREATED' | 'REPO_ROLLED' | 'ROLL_FAILED' | 'LIQUIDATION_STARTED' | 'LIQUIDATION_COMPLETE' | 'STATE_TRANSITION';
  contractId: string;
  borrowerId: string;
  details: string;
  previousState?: RepoState;
  newState?: RepoState;
  lossAmount?: number;
}

export interface EntityReputation {
  entityId: string;
  marginUtilization: number;    // 0-1
  leverageBreaches: number;     // Count
  rollFailures: number;         // Count
  lastFailureAt: number | null;
}

export interface LiquidationResult {
  contractId: string;
  collateralSeized: CollateralAsset[];
  collateralValue: number;
  lossToLender: number;
  lossAppliedToBorrower: number;
  clearingStressImpact: number;
  reputationPenalty: number;
}

// =============================================================================
// DEFAULT CONFIGURATION
// =============================================================================

const DEFAULT_CONFIG: RepoConfig = {
  baseHaircuts: {
    TREASURY: 0.02,             // 2%
    HIGH_GRADE_CORP_DEBT: 0.05, // 5%
    WAV_ASSET_LOW: 0.10,        // 10% (low volatility)
    WAV_ASSET_HIGH: 0.15        // 15% (high volatility)
  },
  rforeStateAddon: {
    CALM: 0,
    TIGHTENING: 0.01,           // +1%
    STRESSED: 0.03,             // +3%
    CRISIS: 0.06,               // +6%
    SCARRED: 0.02               // +2% (reduced from crisis)
  },
  counterpartyRiskSpreadBase: 0.002, // 20 bps base
  maxRollAttempts: 3,
  rollDifficultyThreshold: 0.6, // Stress score threshold
  reverseRepoSpread: 0.001      // 10 bps below RFORE
};

// =============================================================================
// STATE
// =============================================================================

let config: RepoConfig = { ...DEFAULT_CONFIG };
let activeContracts: Map<string, RepoContract> = new Map();
let entityReputations: Map<string, EntityReputation> = new Map();
let systemRepoState: RepoState = 'NORMAL';
let eventLog: RepoEvent[] = [];
let totalRollFailures: number = 0;
let dailyRollFailures: number = 0;

// =============================================================================
// INITIALIZATION
// =============================================================================

export function initializeRepoEngine(customConfig?: Partial<RepoConfig>): void {
  config = { ...DEFAULT_CONFIG, ...customConfig };
  activeContracts = new Map();
  entityReputations = new Map();
  systemRepoState = 'NORMAL';
  eventLog = [];
  totalRollFailures = 0;
  dailyRollFailures = 0;
}

export function resetRepoEngine(): void {
  initializeRepoEngine();
}

// =============================================================================
// COLLATERAL ELIGIBILITY (HARD RULES)
// =============================================================================

const ELIGIBLE_COLLATERAL: Set<CollateralType> = new Set([
  'TREASURY',
  'HIGH_GRADE_CORP_DEBT',
  'WAV_ASSET',
  'ABS_SENIOR_TRANCHE'  // Only after securitization layer is live
]);

const INELIGIBLE_COLLATERAL: Set<CollateralType> = new Set([
  'MUNICIPAL_DEBT',
  'PRIVATE_EQUITY',
  'PRE_EVENT_ASSET'
]);

export function isCollateralEligible(asset: CollateralAsset): boolean {
  if (INELIGIBLE_COLLATERAL.has(asset.type)) {
    return false;
  }
  
  if (!ELIGIBLE_COLLATERAL.has(asset.type)) {
    return false;
  }
  
  if (!asset.isLiquid) {
    return false;
  }
  
  if (asset.type === 'HIGH_GRADE_CORP_DEBT') {
    const validRatings = ['AAA', 'AA+', 'AA', 'AA-', 'A+', 'A'];
    if (!asset.rating || !validRatings.includes(asset.rating)) {
      return false;
    }
  }
  
  if (asset.type === 'ABS_SENIOR_TRANCHE') {
    return false;
  }
  
  return true;
}

export function filterEligibleCollateral(assets: CollateralAsset[]): CollateralAsset[] {
  return assets.filter(isCollateralEligible);
}

// =============================================================================
// HAIRCUT MATH (EXACT)
// =============================================================================

export function calculateHaircut(
  asset: CollateralAsset,
  counterpartyReputation: EntityReputation | null
): HaircutComponents {
  let baseHaircut: number;
  
  switch (asset.type) {
    case 'TREASURY':
      baseHaircut = config.baseHaircuts.TREASURY;
      break;
    case 'HIGH_GRADE_CORP_DEBT':
      baseHaircut = config.baseHaircuts.HIGH_GRADE_CORP_DEBT;
      break;
    case 'WAV_ASSET':
      baseHaircut = asset.volatility > 0.5 
        ? config.baseHaircuts.WAV_ASSET_HIGH 
        : config.baseHaircuts.WAV_ASSET_LOW;
      break;
    case 'ABS_SENIOR_TRANCHE':
      baseHaircut = config.baseHaircuts.HIGH_GRADE_CORP_DEBT * 1.2;
      break;
    default:
      baseHaircut = 0.20;
  }
  
  const volatilityAddon = Math.min(0.10, asset.volatility * 0.15);
  
  let counterpartyPenalty = 0;
  if (counterpartyReputation) {
    counterpartyPenalty = 
      counterpartyReputation.marginUtilization * 0.02 +
      counterpartyReputation.leverageBreaches * 0.01 +
      counterpartyReputation.rollFailures * 0.02;
    counterpartyPenalty = Math.min(0.10, counterpartyPenalty);
  }
  
  const rforeState = getCurrentState();
  const rforeStateAddon = config.rforeStateAddon[rforeState] || 0;
  
  const effectiveHaircut = baseHaircut + volatilityAddon + counterpartyPenalty + rforeStateAddon;
  
  return {
    baseHaircut,
    volatilityAddon,
    counterpartyPenalty,
    rforeStateAddon,
    effectiveHaircut: Math.min(0.50, effectiveHaircut)
  };
}

export function calculateAggregateHaircut(
  collateral: CollateralAsset[],
  counterpartyReputation: EntityReputation | null
): number {
  if (collateral.length === 0) return 1.0;
  
  let totalValue = 0;
  let weightedHaircut = 0;
  
  for (const asset of collateral) {
    const { effectiveHaircut } = calculateHaircut(asset, counterpartyReputation);
    weightedHaircut += asset.marketValue * effectiveHaircut;
    totalValue += asset.marketValue;
  }
  
  return totalValue > 0 ? weightedHaircut / totalValue : 1.0;
}

// =============================================================================
// REPO RATE FORMULA
// =============================================================================

export function calculateRepoRate(
  collateral: CollateralAsset[],
  counterpartyReputation: EntityReputation | null
): RepoRateComponents {
  const rfore = getCurrentRate();
  
  const aggregateHaircut = calculateAggregateHaircut(collateral, counterpartyReputation);
  const haircutPremium = aggregateHaircut * 0.15;
  
  let counterpartyRiskSpread = config.counterpartyRiskSpreadBase;
  if (counterpartyReputation) {
    counterpartyRiskSpread += 
      counterpartyReputation.marginUtilization * 0.01 +
      counterpartyReputation.rollFailures * 0.005;
  }
  
  const rforeOutput = getCurrentOutput();
  const stressScore = rforeOutput?.liquidityStressScore || 0;
  const systemStressAddon = stressScore * 0.02;
  
  const totalRate = rfore + haircutPremium + counterpartyRiskSpread + systemStressAddon;
  
  return {
    rfore,
    haircutPremium,
    counterpartyRiskSpread,
    systemStressAddon,
    totalRate: Math.max(rfore, totalRate)
  };
}

// =============================================================================
// REPO STATE MACHINE (MONOTONIC TRANSITIONS)
// =============================================================================

const STATE_ORDER: RepoState[] = ['NORMAL', 'HAIRCUT_WIDENING', 'ROLL_DIFFICULT', 'ROLL_FAIL', 'LIQUIDATION'];

function getStateIndex(state: RepoState): number {
  return STATE_ORDER.indexOf(state);
}

function determineTargetState(): RepoState {
  const rforeOutput = getCurrentOutput();
  const stressScore = rforeOutput?.liquidityStressScore || 0;
  const rforeState = getCurrentState();
  
  if (dailyRollFailures >= 5 || totalRollFailures >= 10) {
    return 'LIQUIDATION';
  }
  
  if (dailyRollFailures >= 3) {
    return 'ROLL_FAIL';
  }
  
  if (dailyRollFailures >= 1 || (stressScore >= 0.7 && rforeState === 'CRISIS')) {
    return 'ROLL_DIFFICULT';
  }
  
  if (stressScore >= config.rollDifficultyThreshold || rforeState === 'STRESSED') {
    return 'HAIRCUT_WIDENING';
  }
  
  return 'NORMAL';
}

function determineSystemRepoState(): RepoState {
  const targetState = determineTargetState();
  const currentIndex = getStateIndex(systemRepoState);
  const targetIndex = getStateIndex(targetState);
  
  if (targetIndex > currentIndex) {
    return STATE_ORDER[currentIndex + 1] as RepoState;
  }
  
  if (targetIndex < currentIndex && currentIndex > 0) {
    return STATE_ORDER[currentIndex - 1] as RepoState;
  }
  
  return systemRepoState;
}

function updateSystemState(): void {
  const previousState = systemRepoState;
  const newState = determineSystemRepoState();
  
  if (previousState !== newState) {
    systemRepoState = newState;
    logEvent({
      eventType: 'STATE_TRANSITION',
      contractId: 'SYSTEM',
      borrowerId: 'SYSTEM',
      details: `System repo state: ${previousState} → ${newState}`,
      previousState,
      newState
    });
    
    if (getStateIndex(determineTargetState()) > getStateIndex(systemRepoState)) {
      updateSystemState();
    }
  }
}

// =============================================================================
// REPO OPERATIONS
// =============================================================================

export function createRepo(
  borrowerId: string,
  lenderId: string,
  collateral: CollateralAsset[],
  requestedPrincipal: number
): { success: boolean; contract?: RepoContract; error?: string } {
  const eligibleCollateral = filterEligibleCollateral(collateral);
  
  if (eligibleCollateral.length === 0) {
    return { success: false, error: 'No eligible collateral provided' };
  }
  
  const reputation = getOrCreateReputation(borrowerId);
  const aggregateHaircut = calculateAggregateHaircut(eligibleCollateral, reputation);
  
  const totalCollateralValue = eligibleCollateral.reduce((sum, a) => sum + a.marketValue, 0);
  const maxPrincipal = totalCollateralValue * (1 - aggregateHaircut);
  
  if (requestedPrincipal > maxPrincipal) {
    return { 
      success: false, 
      error: `Principal exceeds haircut limit. Max: ${maxPrincipal.toFixed(2)}, Requested: ${requestedPrincipal.toFixed(2)}` 
    };
  }
  
  const { totalRate } = calculateRepoRate(eligibleCollateral, reputation);
  
  const now = Date.now();
  const contract: RepoContract = {
    id: `repo-${now}-${Math.random().toString(36).substr(2, 9)}`,
    borrowerId,
    lenderId,
    collateral: eligibleCollateral,
    principal: requestedPrincipal,
    repoRate: totalRate,
    effectiveHaircut: aggregateHaircut,
    createdAt: now,
    maturityAt: now + 24 * 60 * 60 * 1000,
    state: 'NORMAL',
    rollAttempts: 0,
    lastRollAt: null
  };
  
  activeContracts.set(contract.id, contract);
  
  logEvent({
    eventType: 'REPO_CREATED',
    contractId: contract.id,
    borrowerId,
    details: `Repo created: principal=${requestedPrincipal.toFixed(2)}, rate=${(totalRate * 100).toFixed(4)}%, haircut=${(aggregateHaircut * 100).toFixed(2)}%`
  });
  
  return { success: true, contract };
}

export function rollRepo(contractId: string): { success: boolean; contract?: RepoContract; error?: string } {
  const contract = activeContracts.get(contractId);
  
  if (!contract) {
    return { success: false, error: 'Contract not found' };
  }
  
  if (contract.state === 'LIQUIDATION') {
    return { success: false, error: 'Contract is in liquidation' };
  }
  
  if (systemRepoState === 'LIQUIDATION') {
    const reputation = getOrCreateReputation(contract.borrowerId);
    reputation.rollFailures++;
    reputation.lastFailureAt = Date.now();
    dailyRollFailures++;
    totalRollFailures++;
    contract.rollAttempts++;
    contract.state = 'ROLL_FAIL';
    
    logEvent({
      eventType: 'ROLL_FAILED',
      contractId: contract.id,
      borrowerId: contract.borrowerId,
      details: `Roll failed due to system LIQUIDATION state. Initiating forced liquidation.`
    });
    
    return triggerLiquidation(contract.id);
  }
  
  const reputation = getOrCreateReputation(contract.borrowerId);
  const rforeOutput = getCurrentOutput();
  const stressScore = rforeOutput?.liquidityStressScore || 0;
  
  let rollProbability = 1.0;
  
  if (systemRepoState === 'ROLL_DIFFICULT') {
    rollProbability = 0.7;
  } else if (systemRepoState === 'ROLL_FAIL') {
    rollProbability = 0.3;
  }
  
  rollProbability -= reputation.rollFailures * 0.1;
  rollProbability -= Math.max(0, stressScore - 0.5) * 0.3;
  rollProbability = Math.max(0, Math.min(1, rollProbability));
  
  let rollSuccess: boolean;
  
  if (rollProbability <= 0) {
    rollSuccess = false;
  } else if (rollProbability >= 1) {
    rollSuccess = true;
  } else {
    const attemptRatio = (contract.rollAttempts + 1) / config.maxRollAttempts;
    rollSuccess = attemptRatio < rollProbability;
  }
  
  contract.rollAttempts++;
  contract.lastRollAt = Date.now();
  
  if (!rollSuccess) {
    reputation.rollFailures++;
    reputation.lastFailureAt = Date.now();
    dailyRollFailures++;
    totalRollFailures++;
    
    if (contract.rollAttempts >= config.maxRollAttempts) {
      contract.state = 'ROLL_FAIL';
      
      logEvent({
        eventType: 'ROLL_FAILED',
        contractId: contract.id,
        borrowerId: contract.borrowerId,
        details: `Roll failed after ${contract.rollAttempts} attempts. Initiating liquidation.`
      });
      
      return triggerLiquidation(contract.id);
    } else {
      contract.state = 'ROLL_DIFFICULT';
      
      logEvent({
        eventType: 'ROLL_FAILED',
        contractId: contract.id,
        borrowerId: contract.borrowerId,
        details: `Roll attempt ${contract.rollAttempts} failed. ${config.maxRollAttempts - contract.rollAttempts} attempts remaining.`
      });
      
      updateSystemState();
      return { success: false, contract, error: 'Roll failed. Retry possible.' };
    }
  }
  
  const newHaircut = calculateAggregateHaircut(contract.collateral, reputation);
  const { totalRate } = calculateRepoRate(contract.collateral, reputation);
  
  const now = Date.now();
  contract.repoRate = totalRate;
  contract.effectiveHaircut = newHaircut;
  contract.maturityAt = now + 24 * 60 * 60 * 1000;
  contract.state = systemRepoState === 'HAIRCUT_WIDENING' ? 'HAIRCUT_WIDENING' : 'NORMAL';
  
  logEvent({
    eventType: 'REPO_ROLLED',
    contractId: contract.id,
    borrowerId: contract.borrowerId,
    details: `Repo rolled: new rate=${(totalRate * 100).toFixed(4)}%, haircut=${(newHaircut * 100).toFixed(2)}%`
  });
  
  updateSystemState();
  return { success: true, contract };
}

// =============================================================================
// LIQUIDATION
// =============================================================================

export function triggerLiquidation(contractId: string): { success: boolean; result?: LiquidationResult; error?: string } {
  const contract = activeContracts.get(contractId);
  
  if (!contract) {
    return { success: false, error: 'Contract not found' };
  }
  
  contract.state = 'LIQUIDATION';
  
  logEvent({
    eventType: 'LIQUIDATION_STARTED',
    contractId: contract.id,
    borrowerId: contract.borrowerId,
    details: `Liquidation initiated for contract with principal ${contract.principal.toFixed(2)}`
  });
  
  const collateralValue = contract.collateral.reduce((sum, a) => sum + a.marketValue, 0);
  const stressDiscount = getCurrentState() === 'CRISIS' ? 0.15 : 0.05;
  const liquidationValue = collateralValue * (1 - stressDiscount);
  
  const amountOwed = contract.principal * (1 + contract.repoRate * (1 / 365));
  
  const lossToLender = Math.max(0, amountOwed - liquidationValue);
  const lossAppliedToBorrower = lossToLender;
  
  const clearingStressImpact = (lossToLender / contract.principal) * 0.1;
  
  const reputation = getOrCreateReputation(contract.borrowerId);
  const reputationPenalty = 0.1 + contract.rollAttempts * 0.05;
  reputation.rollFailures++;
  
  const result: LiquidationResult = {
    contractId: contract.id,
    collateralSeized: contract.collateral,
    collateralValue: liquidationValue,
    lossToLender,
    lossAppliedToBorrower,
    clearingStressImpact,
    reputationPenalty
  };
  
  logEvent({
    eventType: 'LIQUIDATION_COMPLETE',
    contractId: contract.id,
    borrowerId: contract.borrowerId,
    details: `Liquidation complete: collateral=${liquidationValue.toFixed(2)}, loss=${lossToLender.toFixed(2)}`,
    lossAmount: lossToLender
  });
  
  activeContracts.delete(contractId);
  updateSystemState();
  
  return { success: true, result };
}

// =============================================================================
// REVERSE REPO (SYSTEM STABILIZER)
// =============================================================================

export function getReverseRepoRate(): number {
  const rfore = getCurrentRate();
  const rforeState = getCurrentState();
  
  if (rforeState !== 'CRISIS' && rforeState !== 'SCARRED') {
    return 0;
  }
  
  return Math.max(0, rfore - config.reverseRepoSpread);
}

export function isReverseRepoActive(): boolean {
  const rforeState = getCurrentState();
  return rforeState === 'CRISIS' || rforeState === 'SCARRED';
}

// =============================================================================
// INTEGRATION HOOKS
// =============================================================================

export function getRepoFundingCost(entityId: string): number {
  const reputation = getOrCreateReputation(entityId);
  
  const dummyCollateral: CollateralAsset[] = [{
    id: 'reference',
    type: 'TREASURY',
    marketValue: 1000000,
    volatility: 0.1,
    isLiquid: true
  }];
  
  const { totalRate } = calculateRepoRate(dummyCollateral, reputation);
  return totalRate;
}

export function getInventoryRepoRate(marketMakerId: string): number {
  const reputation = getOrCreateReputation(marketMakerId);
  
  const inventoryCollateral: CollateralAsset[] = [{
    id: 'inventory',
    type: 'WAV_ASSET',
    marketValue: 1000000,
    volatility: 0.3,
    isLiquid: true
  }];
  
  const { totalRate } = calculateRepoRate(inventoryCollateral, reputation);
  return totalRate;
}

export function getRepoLiquidityImpact(): number {
  const totalPrincipal = Array.from(activeContracts.values())
    .reduce((sum, c) => sum + c.principal, 0);
  
  const failedContracts = Array.from(activeContracts.values())
    .filter(c => c.state === 'ROLL_FAIL' || c.state === 'LIQUIDATION').length;
  
  const liquidityImpact = (failedContracts / Math.max(1, activeContracts.size)) * 0.5 +
    (dailyRollFailures / 10) * 0.3 +
    (systemRepoState === 'LIQUIDATION' ? 0.2 : 0);
  
  return Math.min(1, liquidityImpact);
}

export function notifyRepoRollFailure(entityId: string): void {
  const reputation = getOrCreateReputation(entityId);
  reputation.rollFailures++;
  reputation.lastFailureAt = Date.now();
  totalRollFailures++;
  dailyRollFailures++;
  updateSystemState();
}

// =============================================================================
// REPUTATION MANAGEMENT
// =============================================================================

function getOrCreateReputation(entityId: string): EntityReputation {
  let reputation = entityReputations.get(entityId);
  
  if (!reputation) {
    reputation = {
      entityId,
      marginUtilization: 0,
      leverageBreaches: 0,
      rollFailures: 0,
      lastFailureAt: null
    };
    entityReputations.set(entityId, reputation);
  }
  
  return reputation;
}

export function updateEntityReputation(
  entityId: string,
  updates: Partial<Omit<EntityReputation, 'entityId'>>
): void {
  const reputation = getOrCreateReputation(entityId);
  Object.assign(reputation, updates);
}

export function getEntityReputation(entityId: string): EntityReputation {
  return getOrCreateReputation(entityId);
}

// =============================================================================
// EVENT LOGGING
// =============================================================================

function logEvent(event: Omit<RepoEvent, 'id' | 'timestamp'>): void {
  const fullEvent: RepoEvent = {
    id: `repo-event-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    timestamp: Date.now(),
    ...event
  };
  eventLog.push(fullEvent);
}

// =============================================================================
// QUERY FUNCTIONS
// =============================================================================

export function getSystemRepoState(): RepoState {
  return systemRepoState;
}

export function getConfig(): RepoConfig {
  return { ...config };
}

export function getActiveContracts(): RepoContract[] {
  return Array.from(activeContracts.values());
}

export function getContract(contractId: string): RepoContract | undefined {
  return activeContracts.get(contractId);
}

export function getEventLog(): RepoEvent[] {
  return [...eventLog];
}

export function getTotalRollFailures(): number {
  return totalRollFailures;
}

export function getDailyRollFailures(): number {
  return dailyRollFailures;
}

export function resetDailyRollFailures(): void {
  dailyRollFailures = 0;
  updateSystemState();
}

// =============================================================================
// INITIALIZATION
// =============================================================================

initializeRepoEngine();
