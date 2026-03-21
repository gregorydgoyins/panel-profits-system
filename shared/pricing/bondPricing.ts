/**
 * PANEL PROFITS — CANONICAL BOND PRICING (PHASE 1)
 * 
 * Implements yield-driven bond pricing with proper DCF formula.
 * Bonds trade yield and risk, NOT narrative or upside.
 * 
 * CORE RULE: If a bond ever behaves like a stock, the system is broken.
 */

import type { Era } from '../../server/services/stockPricingConstants';

// ============================================================================
// CONSTANTS (LOCKED)
// ============================================================================

// ═══════════════════════════════════════════════════════════════════════════
// BOND PRICING CONSTANTS
// 
// VALIDITY NOTE: SYNTHETIC_YIELD_FLOOR is NOT a "risk-free" rate. It is a
// DECLARED synthetic floor for modeling WAV-backed bonds. The canonical
// yield curve lives in treasuryService.ts. This floor (2%) approximates
// the short-end of the curve for bonds backed by comic asset baskets.
// ═══════════════════════════════════════════════════════════════════════════
export const BOND_CONSTANTS = {
  SYNTHETIC_YIELD_FLOOR: 0.02,  // 2.0% synthetic floor (NOT "risk-free")
  RECOVERY_FLOOR_FACTOR: 0.50, // Bond price >= 50% of WAV
  COUPON_FREQUENCY: 1,         // Annual coupons only
  MAX_TRADES_PER_DAY: 3,
  MIN_HOURS_BETWEEN_TRADES: 6,
  MAX_ISSUANCE_CAP_PERCENT: 0.40, // 40% of WAV cumulative
} as const;

// Era spreads (locked)
export const ERA_SPREADS: Record<string, number> = {
  'golden_age': 0.005,      // +0.5%
  'silver_age': 0.010,      // +1.0%
  'early_bronze': 0.020,    // +2.0%
  'late_bronze_copper': 0.020, // +2.0%
  'modern_mainstream': 0.030, // +3.0%
  'independent': 0.050,     // +5.0%
  'post_modern': 0.030,     // +3.0% (treated as modern)
} as const;

// Stability scores for ABI-100 weighting
export const STABILITY_SCORES: Record<string, number> = {
  'golden_age': 1.00,
  'silver_age': 0.85,
  'early_bronze': 0.75,
  'late_bronze_copper': 0.70,
  'modern_mainstream': 0.55,
  'independent': 0.50,
  'post_modern': 0.55,
} as const;

// Risk weights for portfolio calculations
export const BOND_RISK_WEIGHTS: Record<string, number> = {
  'golden_age': 0.25,
  'silver_age': 0.35,
  'early_bronze': 0.50,
  'late_bronze_copper': 0.50,
  'modern_mainstream': 0.65,
  'independent': 0.80,
  'post_modern': 0.65,
} as const;

// ============================================================================
// TYPES
// ============================================================================

export interface BondIssuanceInput {
  assetId: string;
  assetName: string;
  era: string;
  principal: number;           // P₀ (par value)
  couponRate: number;          // C (annual coupon rate, e.g., 0.025 for 2.5%)
  yearsToMaturity: number;     // T
  wavConditioned: number;      // AVE-conditioned WAV
  aveVolatility: number;       // 0-1
  wavConfidence: number;       // 0-1
  censusConfidence: number;    // 0-1
}

export interface BondPricingInput {
  principal: number;
  couponRate: number;
  yearsRemaining: number;
  requiredYield: number;       // Y_req
  wavConditioned: number;
}

export interface BondPricingResult {
  marketPrice: number;
  requiredYield: number;
  couponPayment: number;
  presentValueCoupons: number;
  presentValuePrincipal: number;
  upperBound: number;
  lowerBound: number;
  pullToParProgress: number;   // 0-1, how close to maturity
  breakdown: {
    baseYield: number;
    eraSpread: number;
    riskSpread: number;
    liquiditySpread: number;
  };
}

export interface LiquiditySpreadInput {
  trades30d: number;
  floatUtilization: number;    // Outstanding / IssuanceCap
  yearsRemaining: number;
}

export interface RiskSpreadInput {
  aveVolatility: number;
  wavConfidence: number;
  censusConfidence: number;
  wavDelta?: number;           // Change in WAV since issuance
}

// ============================================================================
// LIQUIDITY SPREAD CALCULATION (DETERMINISTIC)
// ============================================================================

export function calculateLiquiditySpread(input: LiquiditySpreadInput): number {
  const { trades30d, floatUtilization, yearsRemaining } = input;
  
  // Trade count component
  let tradeSpread: number;
  if (trades30d >= 20) {
    tradeSpread = 0.00;
  } else if (trades30d >= 10) {
    tradeSpread = 0.005;  // +0.50%
  } else if (trades30d >= 5) {
    tradeSpread = 0.01;   // +1.00%
  } else {
    tradeSpread = 0.02;   // +2.00%
  }
  
  // Float utilization component
  let floatSpread: number;
  if (floatUtilization <= 0.50) {
    floatSpread = 0.00;
  } else if (floatUtilization <= 0.75) {
    floatSpread = 0.005;  // +0.50%
  } else {
    floatSpread = 0.01;   // +1.00%
  }
  
  // Duration component (supports pull-to-par)
  let durationSpread: number;
  if (yearsRemaining >= 7) {
    durationSpread = 0.005;   // +0.50%
  } else if (yearsRemaining >= 3) {
    durationSpread = 0.00;
  } else {
    durationSpread = -0.0025; // -0.25%
  }
  
  return tradeSpread + floatSpread + durationSpread;
}

// ============================================================================
// RISK SPREAD CALCULATION
// ============================================================================

export function calculateRiskSpread(input: RiskSpreadInput): number {
  const { aveVolatility, wavConfidence, censusConfidence, wavDelta } = input;
  
  let riskSpread = 0;
  
  // AVE volatility component (higher volatility = higher spread)
  if (aveVolatility > 0.12) {
    riskSpread += 0.005;  // +0.50%
  } else if (aveVolatility > 0.08) {
    riskSpread += 0.0025; // +0.25%
  }
  
  // WAV confidence component (lower confidence = higher spread)
  if (wavConfidence < 0.75) {
    riskSpread += 0.005;  // +0.50%
  } else if (wavConfidence < 0.85) {
    riskSpread += 0.0025; // +0.25%
  }
  
  // Census confidence component
  if (censusConfidence < 0.65) {
    riskSpread += 0.005;  // +0.50%
  } else if (censusConfidence < 0.75) {
    riskSpread += 0.0025; // +0.25%
  }
  
  // WAV reconditioning component
  if (wavDelta !== undefined && wavDelta < -0.10) {
    riskSpread += 0.01;   // +1.00% if WAV dropped >10%
  } else if (wavDelta !== undefined && wavDelta < -0.05) {
    riskSpread += 0.005;  // +0.50% if WAV dropped 5-10%
  }
  
  return riskSpread;
}

// ============================================================================
// REQUIRED YIELD CALCULATION
// ============================================================================

export function calculateRequiredYield(
  era: string,
  liquidityInput: LiquiditySpreadInput,
  riskInput: RiskSpreadInput
): { yield: number; breakdown: BondPricingResult['breakdown'] } {
  const baseYield = BOND_CONSTANTS.SYNTHETIC_YIELD_FLOOR;
  const eraSpread = ERA_SPREADS[era] ?? ERA_SPREADS['modern_mainstream'];
  const liquiditySpread = calculateLiquiditySpread(liquidityInput);
  const riskSpread = calculateRiskSpread(riskInput);
  
  const totalYield = baseYield + eraSpread + riskSpread + liquiditySpread;
  
  return {
    yield: totalYield,
    breakdown: {
      baseYield,
      eraSpread,
      riskSpread,
      liquiditySpread,
    }
  };
}

// ============================================================================
// CANONICAL DCF FORMULA (ANNUAL COUPONS)
// ============================================================================

/**
 * Calculate bond market price using proper discounted cash flow.
 * 
 * Formula: Pₘ = Σ[(P₀ × C) / (1 + Y_req)^t] for t=1→T + [P₀ / (1 + Y_req)^T]
 * 
 * Where:
 * - P₀ = Principal (par value)
 * - C = Annual coupon rate
 * - Y_req = Required yield
 * - T = Years remaining to maturity
 */
export function calculateBondMarketPrice(input: BondPricingInput): BondPricingResult {
  const { principal, couponRate, yearsRemaining, requiredYield, wavConditioned } = input;
  
  // Annual coupon payment
  const couponPayment = principal * couponRate;
  
  // Present value of all coupon payments
  let presentValueCoupons = 0;
  for (let t = 1; t <= yearsRemaining; t++) {
    presentValueCoupons += couponPayment / Math.pow(1 + requiredYield, t);
  }
  
  // Present value of principal at maturity
  const presentValuePrincipal = principal / Math.pow(1 + requiredYield, yearsRemaining);
  
  // Total market price
  let marketPrice = presentValueCoupons + presentValuePrincipal;
  
  // Calculate bounds
  const upperBound = principal + presentValueCoupons; // Par + PV(remaining coupons)
  
  // Recovery floor is WAV-based but capped at principal to prevent inflation
  // The floor prevents zeroing, not guaranteed returns
  const wavRecoveryFloor = wavConditioned * BOND_CONSTANTS.RECOVERY_FLOOR_FACTOR;
  const lowerBound = Math.min(wavRecoveryFloor, principal * 0.50); // Never exceed 50% of par
  
  // Enforce bounds
  if (marketPrice > upperBound) {
    marketPrice = upperBound;
  }
  if (marketPrice < lowerBound) {
    marketPrice = lowerBound;
  }
  
  // Pull-to-par progress (1.0 = at maturity)
  const pullToParProgress = yearsRemaining <= 0 ? 1.0 : 
    Math.max(0, 1 - (yearsRemaining / 10)); // Assumes 10-year baseline
  
  return {
    marketPrice: Math.round(marketPrice * 100) / 100,
    requiredYield,
    couponPayment: Math.round(couponPayment * 100) / 100,
    presentValueCoupons: Math.round(presentValueCoupons * 100) / 100,
    presentValuePrincipal: Math.round(presentValuePrincipal * 100) / 100,
    upperBound: Math.round(upperBound * 100) / 100,
    lowerBound: Math.round(lowerBound * 100) / 100,
    pullToParProgress,
    breakdown: {
      baseYield: BOND_CONSTANTS.SYNTHETIC_YIELD_FLOOR,
      eraSpread: 0, // Will be set by caller
      riskSpread: 0,
      liquiditySpread: 0,
    }
  };
}

// ============================================================================
// FULL BOND PRICING (COMBINES ALL COMPONENTS)
// ============================================================================

export interface FullBondPricingInput {
  principal: number;
  couponRate: number;
  yearsRemaining: number;
  era: string;
  wavConditioned: number;
  trades30d: number;
  outstandingPrincipal: number;
  issuanceCap: number;
  aveVolatility: number;
  wavConfidence: number;
  censusConfidence: number;
  wavDelta?: number;
}

export function calculateFullBondPrice(input: FullBondPricingInput): BondPricingResult {
  const {
    principal, couponRate, yearsRemaining, era, wavConditioned,
    trades30d, outstandingPrincipal, issuanceCap,
    aveVolatility, wavConfidence, censusConfidence, wavDelta
  } = input;
  
  // Calculate float utilization
  const floatUtilization = issuanceCap > 0 ? outstandingPrincipal / issuanceCap : 0;
  
  // Calculate required yield with all spreads
  const { yield: requiredYield, breakdown } = calculateRequiredYield(
    era,
    { trades30d, floatUtilization, yearsRemaining },
    { aveVolatility, wavConfidence, censusConfidence, wavDelta }
  );
  
  // Calculate market price using DCF
  const result = calculateBondMarketPrice({
    principal,
    couponRate,
    yearsRemaining,
    requiredYield,
    wavConditioned
  });
  
  // Merge breakdown
  result.breakdown = breakdown;
  
  return result;
}

// ============================================================================
// MATURITY HANDLING
// ============================================================================

export interface MaturityResult {
  finalCouponPaid: number;
  principalReturned: number;
  bondExtinguished: boolean;
}

export function handleBondMaturity(principal: number, couponRate: number): MaturityResult {
  return {
    finalCouponPaid: Math.round(principal * couponRate * 100) / 100,
    principalReturned: principal,
    bondExtinguished: true
  };
}

// ============================================================================
// PULL-TO-PAR CALCULATION
// ============================================================================

export function calculatePullToPar(
  principal: number,
  currentPrice: number,
  yearsRemaining: number
): number {
  if (yearsRemaining <= 0) {
    return principal; // At maturity, price = par
  }
  
  // Linear pull toward par as maturity approaches
  const priceDelta = principal - currentPrice;
  const pullFactor = Math.max(0, 1 - (yearsRemaining / 10));
  
  return currentPrice + (priceDelta * pullFactor);
}

// ============================================================================
// VALIDATION: NO EQUITY FEEDBACK
// ============================================================================

export function validateNoEquityFeedback(
  bondPriceChange: number,
  equityPriceChange: number,
  wavChange: number
): { valid: boolean; reason?: string } {
  // If equity moved but WAV didn't, bond should NOT have moved
  if (Math.abs(equityPriceChange) > 0.01 && Math.abs(wavChange) < 0.01) {
    if (Math.abs(bondPriceChange) > 0.01) {
      return {
        valid: false,
        reason: 'Bond price moved in response to equity without WAV change'
      };
    }
  }
  
  return { valid: true };
}
