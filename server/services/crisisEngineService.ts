/**
 * SYSTEMIC CRISIS ENGINE — WHEN EVERYTHING FAILS AT ONCE
 * 
 * This is not a feature. It is an inevitability simulator.
 * 
 * Crises are correlations pretending to be surprises.
 * 
 * The Crisis Engine activates when:
 * - Multiple layers fail simultaneously
 * - Liquidity evaporates
 * - Trust collapses
 */

import { v4 as uuidv4 } from 'uuid';
import { record, type EventType } from './observation/stenographer';

// ============================================================
// CUSTOM ERROR TYPES
// ============================================================

export class CrisisEngineViolation extends Error {
  constructor(message: string) {
    super(`CRISIS_ENGINE_VIOLATION: ${message}`);
    this.name = 'CrisisEngineViolation';
  }
}

// ============================================================
// TYPES
// ============================================================

export type CrisisState = 'NORMAL' | 'VOLATILITY_SHOCK' | 'LIQUIDITY_STRESS' | 'SYSTEMIC_EVENT' | 'RESOLUTION';

export type CrisisTrigger = 
  | 'HEDGE_FUND_CASCADE'
  | 'CLEARINGHOUSE_STRESS'
  | 'MARKET_MAKER_WITHDRAWAL'
  | 'HOUSE_REPUTATION_COLLAPSE'
  | 'REGULATORY_SHOCK'
  | 'POLITICAL_SHOCK';

export type ContagionChannel = 'CAPITAL_EXPOSURE' | 'COUNTERPARTY_LINK' | 'REPUTATION_ADJACENCY' | 'GOVERNANCE_OVERLAP';

export interface Crisis {
  id: string;
  state: CrisisState;
  triggers: CrisisTrigger[];
  startTime: string;
  endTime: string | null;
  peakSeverity: number; // 0-100
  affectedHouses: string[];
  affectedLayers: string[];
  leverageMultiplier: number;
  marginMultiplier: number;
  spreadMultiplier: number;
  tradingHalted: boolean;
  emergencyPowers: boolean;
}

export interface ContagionNode {
  entityId: string;
  entityType: 'HOUSE' | 'FUND' | 'COUNTERPARTY' | 'MARKET_MAKER';
  exposureLevel: number;
  failureProbability: number;
  adjacentNodes: string[];
  channels: ContagionChannel[];
}

export interface PostCrisisScar {
  houseId: string;
  reputationDamage: number;
  leverageCapReduction: number;
  eligibilityThresholdIncrease: number;
  appliedAt: string;
  crisisId: string;
}

export interface CrisisEvent {
  id: string;
  crisisId: string;
  eventType: string;
  timestamp: string;
  details: Record<string, any>;
  immutable: true;
}

// ============================================================
// CANONICAL TABLES (LOCKED)
// ============================================================

const CRISIS_THRESHOLDS = {
  VOLATILITY_SHOCK: 3, // 3 simultaneous stress events
  LIQUIDITY_STRESS: 5, // 5 simultaneous stress events
  SYSTEMIC_EVENT: 8 // 8 simultaneous stress events
};

const CONTAGION_SPEEDS: Record<string, number> = {
  LEVERAGE: 1.5, // Faster through leverage
  MEMORY: 0.5 // Slower through PE, Municipal
};

const EMERGENCY_MECHANICS = {
  TRADING_HALT_THRESHOLD: 0.8,
  FORCED_DELEVERAGE_ACCELERATION: 2.0,
  MARGIN_INCREASE_FACTOR: 1.5
};

const SCARRING_EFFECTS = {
  REPUTATION_DAMAGE: 20,
  LEVERAGE_CAP_REDUCTION: 0.20, // 20% reduction
  ELIGIBILITY_THRESHOLD_INCREASE: 0.15 // 15% increase
};

// ============================================================
// STATE
// ============================================================

let currentCrisis: Crisis | null = null;
const crisisHistory: Crisis[] = [];
const contagionGraph: Map<string, ContagionNode> = new Map();
const scarRegistry: Map<string, PostCrisisScar[]> = new Map();
const eventRegistry: CrisisEvent[] = [];

let observationCallback: ((event: string, data: any) => void) | null = null;

// ============================================================
// OBSERVATION
// ============================================================

export function setObservationCallback(cb: (event: string, data: any) => void): void {
  observationCallback = cb;
}

function logObservation(event: EventType, data: any): void {
  const details = JSON.stringify(data);
  record('CRISIS_ENGINE', event, details);
  if (observationCallback) {
    observationCallback(event, data);
  }
}

function recordEvent(crisisId: string, eventType: string, details: Record<string, any>): void {
  const event: CrisisEvent = {
    id: uuidv4(),
    crisisId,
    eventType,
    timestamp: new Date().toISOString(),
    details,
    immutable: true
  };
  
  eventRegistry.push(event);
}

// ============================================================
// CONTAGION GRAPH MANAGEMENT
// ============================================================

export function registerNode(
  entityId: string,
  entityType: 'HOUSE' | 'FUND' | 'COUNTERPARTY' | 'MARKET_MAKER',
  exposureLevel: number,
  adjacentNodes: string[],
  channels: ContagionChannel[]
): void {
  const node: ContagionNode = {
    entityId,
    entityType,
    exposureLevel,
    failureProbability: 0,
    adjacentNodes,
    channels
  };
  
  contagionGraph.set(entityId, node);
}

export function updateExposure(entityId: string, newExposure: number): void {
  const node = contagionGraph.get(entityId);
  if (node) {
    node.exposureLevel = newExposure;
    node.failureProbability = calculateFailureProbability(node);
  }
}

function calculateFailureProbability(node: ContagionNode): number {
  const baseProb = node.exposureLevel * 0.1;
  const crisisBonus = currentCrisis ? currentCrisis.peakSeverity * 0.01 : 0;
  return Math.min(1, baseProb + crisisBonus);
}

// ============================================================
// CRISIS DETECTION & TRIGGERING
// ============================================================

export function evaluateCrisisTriggers(
  activeStressEvents: number,
  triggers: CrisisTrigger[]
): { triggered: boolean; newState?: CrisisState } {
  if (!currentCrisis) {
    if (activeStressEvents >= CRISIS_THRESHOLDS.VOLATILITY_SHOCK) {
      return { triggered: true, newState: 'VOLATILITY_SHOCK' };
    }
    return { triggered: false };
  }
  
  if (activeStressEvents >= CRISIS_THRESHOLDS.SYSTEMIC_EVENT) {
    return { triggered: true, newState: 'SYSTEMIC_EVENT' };
  }
  
  if (activeStressEvents >= CRISIS_THRESHOLDS.LIQUIDITY_STRESS) {
    return { triggered: true, newState: 'LIQUIDITY_STRESS' };
  }
  
  return { triggered: false };
}

export function triggerCrisis(
  triggers: CrisisTrigger[],
  affectedHouses: string[],
  affectedLayers: string[]
): { success: boolean; crisisId?: string; error?: string } {
  if (currentCrisis && currentCrisis.state !== 'RESOLUTION') {
    return { success: false, error: 'Crisis already active' };
  }
  
  const crisis: Crisis = {
    id: uuidv4(),
    state: 'VOLATILITY_SHOCK',
    triggers,
    startTime: new Date().toISOString(),
    endTime: null,
    peakSeverity: 30,
    affectedHouses,
    affectedLayers,
    leverageMultiplier: 0.8, // 20% leverage reduction
    marginMultiplier: 1.3, // 30% margin increase
    spreadMultiplier: 2.0, // 2x spreads
    tradingHalted: false,
    emergencyPowers: false
  };
  
  currentCrisis = crisis;
  
  recordEvent(crisis.id, 'CRISIS_TRIGGERED', { triggers, affectedHouses });
  
  logObservation('CRISIS_TRIGGERED', {
    crisisId: crisis.id,
    triggers,
    initialState: 'VOLATILITY_SHOCK'
  });
  
  return { success: true, crisisId: crisis.id };
}

// ============================================================
// CRISIS ESCALATION
// ============================================================

export function escalateCrisis(
  additionalTriggers: CrisisTrigger[]
): { success: boolean; newState?: CrisisState; error?: string } {
  if (!currentCrisis) {
    return { success: false, error: 'No active crisis' };
  }
  
  currentCrisis.triggers = [...new Set([...currentCrisis.triggers, ...additionalTriggers])];
  
  const previousState = currentCrisis.state;
  let newState: CrisisState = currentCrisis.state;
  
  if (currentCrisis.state === 'VOLATILITY_SHOCK' && currentCrisis.triggers.length >= 3) {
    newState = 'LIQUIDITY_STRESS';
    currentCrisis.peakSeverity = 60;
    currentCrisis.marginMultiplier = 1.5;
    currentCrisis.spreadMultiplier = 3.0;
  } else if (currentCrisis.state === 'LIQUIDITY_STRESS' && currentCrisis.triggers.length >= 5) {
    newState = 'SYSTEMIC_EVENT';
    currentCrisis.peakSeverity = 90;
    currentCrisis.marginMultiplier = 2.0;
    currentCrisis.spreadMultiplier = 5.0;
    currentCrisis.tradingHalted = true;
    currentCrisis.emergencyPowers = true;
  }
  
  if (newState !== previousState) {
    currentCrisis.state = newState;
    
    recordEvent(currentCrisis.id, 'CRISIS_ESCALATED', { from: previousState, to: newState });
    
    logObservation('CRISIS_STAGE_ESCALATED', {
      crisisId: currentCrisis.id,
      from: previousState,
      to: newState
    });
  }
  
  return { success: true, newState };
}

// ============================================================
// CONTAGION PROPAGATION
// ============================================================

export function propagateContagion(
  originEntityId: string,
  failureType: string
): { affectedEntities: string[]; cascadeDepth: number } {
  const origin = contagionGraph.get(originEntityId);
  if (!origin) {
    return { affectedEntities: [], cascadeDepth: 0 };
  }
  
  const affected: Set<string> = new Set();
  const queue: { id: string; depth: number }[] = [{ id: originEntityId, depth: 0 }];
  let maxDepth = 0;
  
  while (queue.length > 0) {
    const current = queue.shift()!;
    const node = contagionGraph.get(current.id);
    
    if (!node || affected.has(current.id)) continue;
    
    affected.add(current.id);
    maxDepth = Math.max(maxDepth, current.depth);
    
    for (const adjacentId of node.adjacentNodes) {
      const adjacent = contagionGraph.get(adjacentId);
      if (!adjacent || affected.has(adjacentId)) continue;
      
      const contagionProb = calculateContagionProbability(node, adjacent);
      
      if (Math.random() < contagionProb) {
        adjacent.failureProbability = Math.min(1, adjacent.failureProbability + 0.2);
        queue.push({ id: adjacentId, depth: current.depth + 1 });
      }
    }
  }
  
  logObservation('CONTAGION_PROPAGATED', {
    origin: originEntityId,
    affectedCount: affected.size,
    cascadeDepth: maxDepth
  });
  
  return {
    affectedEntities: Array.from(affected),
    cascadeDepth: maxDepth
  };
}

function calculateContagionProbability(source: ContagionNode, target: ContagionNode): number {
  let baseProb = 0.3;
  
  if (source.channels.includes('CAPITAL_EXPOSURE') && target.channels.includes('CAPITAL_EXPOSURE')) {
    baseProb *= CONTAGION_SPEEDS.LEVERAGE;
  }
  
  if (target.entityType === 'FUND' && (target as any).isMemoryLayer) {
    baseProb *= CONTAGION_SPEEDS.MEMORY;
  }
  
  if (currentCrisis) {
    baseProb *= 1 + (currentCrisis.peakSeverity / 100);
  }
  
  return Math.min(0.9, baseProb);
}

// ============================================================
// EMERGENCY MECHANICS
// ============================================================

export function activateTradingHalt(): { success: boolean; error?: string } {
  if (!currentCrisis) {
    return { success: false, error: 'No active crisis' };
  }
  
  if (currentCrisis.peakSeverity < EMERGENCY_MECHANICS.TRADING_HALT_THRESHOLD * 100) {
    return { success: false, error: 'Severity threshold not met for trading halt' };
  }
  
  currentCrisis.tradingHalted = true;
  
  recordEvent(currentCrisis.id, 'TRADING_HALT_ACTIVATED', {});
  
  logObservation('EMERGENCY_HALT_ACTIVATED', {
    crisisId: currentCrisis.id
  });
  
  return { success: true };
}

export function triggerForcedDeleverageCascade(
  targetEntities: string[]
): { success: boolean; entitiesAffected?: number; error?: string } {
  if (!currentCrisis || !currentCrisis.emergencyPowers) {
    return { success: false, error: 'Emergency powers not active' };
  }
  
  let affected = 0;
  
  for (const entityId of targetEntities) {
    const node = contagionGraph.get(entityId);
    if (node) {
      node.exposureLevel *= (1 - 0.3); // Force 30% exposure reduction
      affected++;
    }
  }
  
  recordEvent(currentCrisis.id, 'FORCED_DELEVERAGE_CASCADE', { entitiesAffected: affected });
  
  logObservation('FORCED_DELEVERAGE_CASCADE', {
    crisisId: currentCrisis.id,
    entitiesAffected: affected
  });
  
  return { success: true, entitiesAffected: affected };
}

export function activateCGOEmergencyPowers(): { success: boolean; error?: string } {
  if (!currentCrisis) {
    return { success: false, error: 'No active crisis' };
  }
  
  if (currentCrisis.state !== 'SYSTEMIC_EVENT') {
    return { success: false, error: 'Emergency powers only available during SYSTEMIC_EVENT' };
  }
  
  currentCrisis.emergencyPowers = true;
  
  recordEvent(currentCrisis.id, 'CGO_EMERGENCY_POWERS_ACTIVATED', {});
  
  return { success: true };
}

// ============================================================
// CRISIS RESOLUTION
// ============================================================

export function resolveCrisis(): { success: boolean; scarsApplied?: number; error?: string } {
  if (!currentCrisis) {
    return { success: false, error: 'No active crisis' };
  }
  
  currentCrisis.state = 'RESOLUTION';
  currentCrisis.endTime = new Date().toISOString();
  currentCrisis.tradingHalted = false;
  
  let scarsApplied = 0;
  
  for (const houseId of currentCrisis.affectedHouses) {
    const scar: PostCrisisScar = {
      houseId,
      reputationDamage: SCARRING_EFFECTS.REPUTATION_DAMAGE * (currentCrisis.peakSeverity / 100),
      leverageCapReduction: SCARRING_EFFECTS.LEVERAGE_CAP_REDUCTION * (currentCrisis.peakSeverity / 100),
      eligibilityThresholdIncrease: SCARRING_EFFECTS.ELIGIBILITY_THRESHOLD_INCREASE * (currentCrisis.peakSeverity / 100),
      appliedAt: new Date().toISOString(),
      crisisId: currentCrisis.id
    };
    
    if (!scarRegistry.has(houseId)) {
      scarRegistry.set(houseId, []);
    }
    scarRegistry.get(houseId)!.push(scar);
    scarsApplied++;
  }
  
  crisisHistory.push(currentCrisis);
  
  recordEvent(currentCrisis.id, 'CRISIS_RESOLVED', { scarsApplied });
  
  logObservation('CRISIS_RESOLVED', {
    crisisId: currentCrisis.id,
    peakSeverity: currentCrisis.peakSeverity,
    scarsApplied
  });
  
  logObservation('POST_CRISIS_SCARRING_APPLIED', {
    crisisId: currentCrisis.id,
    affectedHouses: currentCrisis.affectedHouses.length
  });
  
  currentCrisis = null;
  
  return { success: true, scarsApplied };
}

// ============================================================
// NO BAILOUT RULE
// ============================================================

export function requestBailout(houseId: string): { success: false; error: string } {
  return {
    success: false,
    error: 'NO_BAILOUT_RULE: There are no free rescues. Survival always costs something.'
  };
}

export function requestLiquidityBridge(
  houseId: string,
  amount: number,
  collateralOffered: number
): { success: boolean; bridgeTerms?: { interestRate: number; duration: number }; error?: string } {
  if (collateralOffered < amount * 1.2) {
    return { success: false, error: 'Insufficient collateral for liquidity bridge (minimum 120%)' };
  }
  
  const interestRate = currentCrisis ? 0.15 : 0.08; // Higher during crisis
  const duration = 90; // 90 days
  
  return {
    success: true,
    bridgeTerms: { interestRate, duration }
  };
}

// ============================================================
// QUERIES
// ============================================================

export function getCurrentCrisis(): Crisis | null {
  return currentCrisis;
}

export function getCrisisHistory(): Crisis[] {
  return [...crisisHistory];
}

export function getContagionGraph(): Map<string, ContagionNode> {
  return new Map(contagionGraph);
}

export function getScars(houseId: string): PostCrisisScar[] {
  return scarRegistry.get(houseId) || [];
}

export function getAllScars(): PostCrisisScar[] {
  const all: PostCrisisScar[] = [];
  for (const scars of scarRegistry.values()) {
    all.push(...scars);
  }
  return all;
}

export function getEvents(): CrisisEvent[] {
  return [...eventRegistry];
}

export function getCrisisEvents(crisisId: string): CrisisEvent[] {
  return eventRegistry.filter(e => e.crisisId === crisisId);
}

// ============================================================
// STATS
// ============================================================

export function getCrisisStats(): {
  isActive: boolean;
  currentState: CrisisState | null;
  currentSeverity: number;
  totalCrises: number;
  totalScars: number;
  contagionGraphSize: number;
} {
  return {
    isActive: currentCrisis !== null && currentCrisis.state !== 'RESOLUTION',
    currentState: currentCrisis?.state || null,
    currentSeverity: currentCrisis?.peakSeverity || 0,
    totalCrises: crisisHistory.length,
    totalScars: getAllScars().length,
    contagionGraphSize: contagionGraph.size
  };
}

// ============================================================
// RESET (TESTING)
// ============================================================

export function resetAll(): void {
  currentCrisis = null;
  crisisHistory.length = 0;
  contagionGraph.clear();
  scarRegistry.clear();
  eventRegistry.length = 0;
}
