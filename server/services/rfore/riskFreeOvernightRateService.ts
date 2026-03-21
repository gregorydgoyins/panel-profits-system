/**
 * RISK-FREE OVERNIGHT RATE ENGINE (RFORE)
 * 
 * The time anchor for the entire Panel Profits financial system.
 * 
 * This engine defines:
 * - The cost of money for one day (overnight rate)
 * - The base discount factor for all cash flows
 * - The transmission channel for liquidity stress
 * 
 * CRITICAL RULES:
 * ❌ Not tradable
 * ❌ No user overrides
 * ❌ No instant resets
 * ❌ No long-term curve inference (only 1-30 days)
 * 
 * This is pure infrastructure - boring on purpose.
 */

// =============================================================================
// TYPES
// =============================================================================

export type RFOREState = 'CALM' | 'TIGHTENING' | 'STRESSED' | 'CRISIS' | 'SCARRED';

export interface RFOREConfig {
  basePolicyRate: number;           // System constant, changes only by Admin/CGO
  stressWeights: {
    hedgeFundMargin: number;        // w₁
    marketMakerInventory: number;   // w₂
    clearingPressure: number;       // w₃
    crisisState: number;            // w₄
  };
  stateThresholds: {
    tightening: number;             // LiquidityStressScore threshold
    stressed: number;
    crisis: number;
  };
  crisisAmplifierBase: number;      // Non-linear amplification in CRISIS
  scarDecayHalfLifeDays: number;    // How fast scar penalty decays
  maxScarPenalty: number;           // Cap on scar penalty
}

export interface StressInputs {
  hedgeFundMarginUtilization: number;   // 0-1, avg margin utilization
  hedgeFundLeverageBreaches: number;    // Count of funds over leverage
  marketMakerInventoryImbalance: number; // 0-1, inventory stress
  marketMakerQuoteWithdrawal: number;   // 0-1, withdrawal severity
  clearingMarginCallFrequency: number;  // 0-1, normalized call rate
  clearingDefaultProximity: number;     // 0-1, how close to default
  crisisEngineLevel: number;            // 0-4 (NORMAL=0, RESOLUTION=4)
}

export interface RFOREOutput {
  overnightRate: number;            // r₀(t) - daily continuous rate
  state: RFOREState;                // Current state
  liquidityStressScore: number;     // Aggregated stress score
  fundingStressIndex: number;       // Read-only telemetry (FSI)
  forwardCurve: Map<number, number>; // Day -> implied forward rate
  discountFactors: Map<number, number>; // Day -> discount factor
  scarPenalty: number;              // Current scar penalty
  timestamp: number;                // Last update time
}

export interface RFOREEvent {
  id: string;
  timestamp: number;
  eventType: 'STATE_TRANSITION' | 'RATE_UPDATE' | 'SCAR_APPLIED' | 'SCAR_DECAY' | 'POLICY_CHANGE';
  previousState: RFOREState;
  newState: RFOREState;
  previousRate: number;
  newRate: number;
  stressInputs: StressInputs;
  details: string;
}

// =============================================================================
// DEFAULT CONFIGURATION
// =============================================================================

const DEFAULT_CONFIG: RFOREConfig = {
  basePolicyRate: 0.0525,           // 5.25% annual, expressed as decimal
  stressWeights: {
    hedgeFundMargin: 0.30,          // 30% weight
    marketMakerInventory: 0.25,     // 25% weight
    clearingPressure: 0.25,         // 25% weight
    crisisState: 0.20               // 20% weight
  },
  stateThresholds: {
    tightening: 0.30,               // 30% stress → TIGHTENING
    stressed: 0.55,                 // 55% stress → STRESSED
    crisis: 0.80                    // 80% stress → CRISIS
  },
  crisisAmplifierBase: 1.5,         // 150% multiplier in CRISIS
  scarDecayHalfLifeDays: 90,        // 90 days to halve scar
  maxScarPenalty: 0.03              // Max 3% scar penalty
};

// =============================================================================
// STATE
// =============================================================================

let config: RFOREConfig = { ...DEFAULT_CONFIG };
let currentState: RFOREState = 'CALM';
let currentRate: number = config.basePolicyRate;
let currentScarPenalty: number = 0;
let lastCrisisEndTime: number = 0;
let eventLog: RFOREEvent[] = [];
let currentOutput: RFOREOutput | null = null;

// =============================================================================
// CORE FUNCTIONS
// =============================================================================

export function initializeRFORE(customConfig?: Partial<RFOREConfig>): void {
  config = { ...DEFAULT_CONFIG, ...customConfig };
  currentState = 'CALM';
  currentRate = config.basePolicyRate;
  currentScarPenalty = 0;
  lastCrisisEndTime = 0;
  eventLog = [];
  currentOutput = null;
  
  logEvent({
    eventType: 'STATE_TRANSITION',
    previousState: 'CALM',
    newState: 'CALM',
    previousRate: 0,
    newRate: config.basePolicyRate,
    stressInputs: getDefaultStressInputs(),
    details: 'RFORE initialized'
  });
}

export function resetRFORE(): void {
  initializeRFORE();
}

function getDefaultStressInputs(): StressInputs {
  return {
    hedgeFundMarginUtilization: 0,
    hedgeFundLeverageBreaches: 0,
    marketMakerInventoryImbalance: 0,
    marketMakerQuoteWithdrawal: 0,
    clearingMarginCallFrequency: 0,
    clearingDefaultProximity: 0,
    crisisEngineLevel: 0
  };
}

// =============================================================================
// RATE CALCULATION
// =============================================================================

/**
 * Calculate the overnight risk-free rate based on current stress inputs.
 * 
 * Formula: r₀(t) = BasePolicyRate × LiquidityStressMultiplier × CrisisAmplifier + ScarPenalty
 */
export function calculateRate(inputs: StressInputs): RFOREOutput {
  const liquidityStressScore = calculateLiquidityStressScore(inputs);
  const previousState = currentState;
  const previousRate = currentRate;
  
  currentState = determineState(liquidityStressScore);
  
  if (previousState === 'CRISIS' && currentState !== 'CRISIS') {
    transitionToScarred();
  }
  
  if (currentState === 'SCARRED') {
    updateScarDecay();
  }
  
  const liquidityStressMultiplier = calculateLiquidityStressMultiplier(liquidityStressScore);
  const crisisAmplifier = calculateCrisisAmplifier(currentState, liquidityStressScore);
  
  currentRate = 
    config.basePolicyRate 
    * liquidityStressMultiplier 
    * crisisAmplifier 
    + currentScarPenalty;
  
  currentRate = Math.max(0, currentRate);
  
  const forwardCurve = generateForwardCurve(currentRate, liquidityStressScore, currentState);
  const discountFactors = generateDiscountFactors(forwardCurve);
  
  const fundingStressIndex = liquidityStressScore * 100;
  
  currentOutput = {
    overnightRate: currentRate,
    state: currentState,
    liquidityStressScore,
    fundingStressIndex,
    forwardCurve,
    discountFactors,
    scarPenalty: currentScarPenalty,
    timestamp: Date.now()
  };
  
  if (previousState !== currentState) {
    logEvent({
      eventType: 'STATE_TRANSITION',
      previousState,
      newState: currentState,
      previousRate,
      newRate: currentRate,
      stressInputs: inputs,
      details: `State transition: ${previousState} → ${currentState}`
    });
  } else if (Math.abs(previousRate - currentRate) > 0.0001) {
    logEvent({
      eventType: 'RATE_UPDATE',
      previousState,
      newState: currentState,
      previousRate,
      newRate: currentRate,
      stressInputs: inputs,
      details: `Rate updated: ${(previousRate * 100).toFixed(4)}% → ${(currentRate * 100).toFixed(4)}%`
    });
  }
  
  return currentOutput;
}

/**
 * Calculate aggregated liquidity stress score.
 * 
 * LiquidityStressScore = w₁(HF_margin) + w₂(MM_inventory) + w₃(Clearing_pressure) + w₄(Crisis_state)
 */
function calculateLiquidityStressScore(inputs: StressInputs): number {
  const w = config.stressWeights;
  
  const hfStress = Math.max(
    inputs.hedgeFundMarginUtilization,
    inputs.hedgeFundLeverageBreaches > 0 ? Math.min(1, inputs.hedgeFundLeverageBreaches * 0.2) : 0
  );
  
  const mmStress = Math.max(
    inputs.marketMakerInventoryImbalance,
    inputs.marketMakerQuoteWithdrawal
  );
  
  const clearingStress = Math.max(
    inputs.clearingMarginCallFrequency,
    inputs.clearingDefaultProximity
  );
  
  const crisisStress = inputs.crisisEngineLevel / 4;
  
  const score = 
    w.hedgeFundMargin * hfStress +
    w.marketMakerInventory * mmStress +
    w.clearingPressure * clearingStress +
    w.crisisState * crisisStress;
  
  return Math.min(1, Math.max(0, score));
}

function calculateLiquidityStressMultiplier(stressScore: number): number {
  return 1 + stressScore * 0.5;
}

function calculateCrisisAmplifier(state: RFOREState, stressScore: number): number {
  if (state === 'CRISIS') {
    return config.crisisAmplifierBase + (stressScore - config.stateThresholds.crisis) * 2;
  }
  return 1.0;
}

// =============================================================================
// STATE MACHINE
// =============================================================================

function determineState(stressScore: number): RFOREState {
  if (currentState === 'SCARRED') {
    if (stressScore >= config.stateThresholds.crisis) {
      return 'CRISIS';
    }
    if (currentScarPenalty <= 0.0001) {
      return 'CALM';
    }
    return 'SCARRED';
  }
  
  if (stressScore >= config.stateThresholds.crisis) {
    return 'CRISIS';
  } else if (stressScore >= config.stateThresholds.stressed) {
    return 'STRESSED';
  } else if (stressScore >= config.stateThresholds.tightening) {
    return 'TIGHTENING';
  }
  return 'CALM';
}

function transitionToScarred(): void {
  currentState = 'SCARRED';
  lastCrisisEndTime = Date.now();
  currentScarPenalty = config.maxScarPenalty;
  
  logEvent({
    eventType: 'SCAR_APPLIED',
    previousState: 'CRISIS',
    newState: 'SCARRED',
    previousRate: currentRate,
    newRate: currentRate + currentScarPenalty,
    stressInputs: getDefaultStressInputs(),
    details: `Scar penalty applied: ${(currentScarPenalty * 100).toFixed(2)}%`
  });
}

function updateScarDecay(): void {
  if (lastCrisisEndTime === 0) return;
  
  const daysSinceCrisis = (Date.now() - lastCrisisEndTime) / (1000 * 60 * 60 * 24);
  const halfLives = daysSinceCrisis / config.scarDecayHalfLifeDays;
  currentScarPenalty = config.maxScarPenalty * Math.pow(0.5, halfLives);
  
  if (currentScarPenalty < 0.0001) {
    currentScarPenalty = 0;
  }
}

// =============================================================================
// FORWARD CURVE & DISCOUNT FACTORS
// =============================================================================

/**
 * Generate forward curve for 1-30 days.
 * Uses implied forwards from expected state persistence.
 */
function generateForwardCurve(
  overnightRate: number, 
  stressScore: number, 
  state: RFOREState
): Map<number, number> {
  const curve = new Map<number, number>();
  
  let persistenceFactor = 1.0;
  switch (state) {
    case 'CALM':
      persistenceFactor = 1.0;
      break;
    case 'TIGHTENING':
      persistenceFactor = 1.02;
      break;
    case 'STRESSED':
      persistenceFactor = 1.05;
      break;
    case 'CRISIS':
      persistenceFactor = 1.15;
      break;
    case 'SCARRED':
      persistenceFactor = 1.03;
      break;
  }
  
  for (let day = 1; day <= 30; day++) {
    const convexity = state === 'CRISIS' ? 1 + (day / 30) * 0.2 : 1;
    const forwardRate = overnightRate * Math.pow(persistenceFactor, Math.log(day + 1)) * convexity;
    curve.set(day, forwardRate);
  }
  
  return curve;
}

/**
 * Generate discount factors from forward curve.
 * DF(t) = 1 / (1 + r(t) * t/365)
 */
function generateDiscountFactors(forwardCurve: Map<number, number>): Map<number, number> {
  const discountFactors = new Map<number, number>();
  
  for (const [day, rate] of forwardCurve) {
    const df = 1 / (1 + rate * (day / 365));
    discountFactors.set(day, df);
  }
  
  return discountFactors;
}

// =============================================================================
// EVENT LOGGING
// =============================================================================

function logEvent(event: Omit<RFOREEvent, 'id' | 'timestamp'>): void {
  const fullEvent: RFOREEvent = {
    id: `rfore-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    timestamp: Date.now(),
    ...event
  };
  eventLog.push(fullEvent);
}

// =============================================================================
// QUERY FUNCTIONS
// =============================================================================

export function getCurrentOutput(): RFOREOutput | null {
  return currentOutput;
}

export function getCurrentState(): RFOREState {
  return currentState;
}

export function getCurrentRate(): number {
  return currentRate;
}

export function getConfig(): RFOREConfig {
  return { ...config };
}

export function getEventLog(): RFOREEvent[] {
  return [...eventLog];
}

export function getForwardRate(days: number): number {
  if (!currentOutput) {
    return config.basePolicyRate;
  }
  
  if (days < 1) return currentOutput.overnightRate;
  if (days > 30) {
    return currentOutput.forwardCurve.get(30) || config.basePolicyRate;
  }
  
  return currentOutput.forwardCurve.get(Math.floor(days)) || currentOutput.overnightRate;
}

export function getDiscountFactor(days: number): number {
  if (!currentOutput) {
    return 1 / (1 + config.basePolicyRate * (days / 365));
  }
  
  if (days < 1) return 1 / (1 + currentOutput.overnightRate * (1 / 365));
  if (days > 30) {
    return currentOutput.discountFactors.get(30) || 1 / (1 + config.basePolicyRate * (30 / 365));
  }
  
  return currentOutput.discountFactors.get(Math.floor(days)) || 1;
}

// =============================================================================
// POLICY CONTROL (CGO/ADMIN ONLY)
// =============================================================================

export function setBasePolicyRate(newRate: number, _authorizedBy: string): { success: boolean; message: string } {
  if (newRate < 0) {
    return { success: false, message: 'Negative rates not allowed' };
  }
  if (newRate > 0.50) {
    return { success: false, message: 'Rate exceeds maximum allowed (50%)' };
  }
  
  const previousRate = config.basePolicyRate;
  config.basePolicyRate = newRate;
  
  logEvent({
    eventType: 'POLICY_CHANGE',
    previousState: currentState,
    newState: currentState,
    previousRate,
    newRate,
    stressInputs: getDefaultStressInputs(),
    details: `Base policy rate changed: ${(previousRate * 100).toFixed(2)}% → ${(newRate * 100).toFixed(2)}%`
  });
  
  return { success: true, message: `Base policy rate set to ${(newRate * 100).toFixed(2)}%` };
}

// =============================================================================
// INTEGRATION HELPERS
// =============================================================================

/**
 * Get funding cost for Hedge Funds.
 * Funding cost = overnight rate + spread based on fund risk
 */
export function getHedgeFundFundingCost(fundRiskScore: number): number {
  const baseRate = getCurrentRate();
  const riskSpread = fundRiskScore * 0.02;
  return baseRate + riskSpread;
}

/**
 * Get inventory financing rate for Market Makers.
 * Rate increases with inventory stress.
 */
export function getMarketMakerInventoryFinancingRate(inventoryStress: number): number {
  const baseRate = getCurrentRate();
  const stressSpread = inventoryStress * 0.015;
  return baseRate + stressSpread;
}

/**
 * Get discount rate for Clearing operations.
 */
export function getClearingDiscountRate(): number {
  return getCurrentRate();
}

/**
 * Get the Funding Stress Index (FSI) for Crisis Engine feedback.
 */
export function getFundingStressIndex(): number {
  return currentOutput?.fundingStressIndex || 0;
}

// =============================================================================
// INITIALIZATION
// =============================================================================

initializeRFORE();
