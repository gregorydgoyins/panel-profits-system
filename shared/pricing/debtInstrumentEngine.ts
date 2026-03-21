/**
 * DEBT INSTRUMENT PRICING ENGINE
 * 
 * Covers: Bonds, Treasury, Corporate Debt, Municipal Debt
 * 
 * Formula: Price = PV(coupons @ effectiveYield) + PV(principal @ effectiveYield)
 *          where effectiveYield = SYNTHETIC_BASELINE_RATE + creditSpread
 * 
 * Settlement: Cash coupons
 * 
 * All debt is backed by comic WAV baskets or platform synthetic rate.
 * 
 * ═══════════════════════════════════════════════════════════════════════════
 * VALIDITY DECLARATION — PATH A (MARKET-FAITHFUL MODE)
 * 
 * This module operates in PATH A but is FULLY MODELED. There are NO observed
 * transaction prices in this asset class - all prices are synthetic.
 * 
 * Key validity properties:
 * 1. DB Value: MODELED (not observed) — computed from DCF with synthetic rates
 * 2. Base Value: SYNTHETIC_BASELINE_RATE is a DECLARED constant, not market-derived
 * 3. Scarcity: Not applicable — debt is valued by yield, not scarcity
 * 4. Double-counting: Credit spread is applied ONCE at yield construction
 * 5. Path: PATH A — prices are internally coherent but not market-observable
 * 
 * FUTURE: PATH B would calibrate to actual bond trading data if available.
 * ═══════════════════════════════════════════════════════════════════════════
 */

export type DebtInstrumentType = 'bond' | 'treasury' | 'corporate_debt' | 'municipal_debt';

export interface BondSubclass {
  type: 'coupon' | 'zero_coupon' | 'floating_rate';
}

export interface TreasurySubclass {
  type: 'bills' | 'notes' | 'bonds';
  maturity: string;
}

export interface CorporateDebtSubclass {
  type: 'senior' | 'subordinated' | 'convertible';
  priority: number;
}

export interface MunicipalDebtSubclass {
  type: 'general_obligation' | 'revenue' | 'special_district';
  backedBy: string;
}

export interface DebtInstrumentInput {
  instrumentId: string;
  instrumentType: DebtInstrumentType;
  subclass: string;
  parValue: number;
  couponRate: number;
  maturityYears: number;
  creditSpread: number;
  issuerPublisher?: string;
  underlyingWAVBasket?: number;
}

export interface DebtPricingResult {
  instrumentId: string;
  instrumentType: DebtInstrumentType;
  price: number;
  yield: number;
  duration: number;
  settlementType: 'cash_coupons';
  annualCoupon: number;
  breakdown: {
    pvCoupons: number;
    pvRedemption: number;
    creditSpreadDeduction: number;
    effectiveYield: number;
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// SYNTHETIC BASELINE RATE
// 
// VALIDITY NOTE: This is NOT a true "risk-free" rate. It is a DECLARED
// synthetic baseline for modeling purposes. The canonical yield curve
// lives in treasuryService.ts (getRiskFreeRate). This constant exists
// for standalone pricing when treasury interpolation is not available.
// 
// The value 4% approximates the long-end of the canonical curve (10y-30y).
// ═══════════════════════════════════════════════════════════════════════════
const SYNTHETIC_BASELINE_RATE = 0.04;

export function calculatePresentValue(
  cashFlow: number,
  discountRate: number,
  periods: number
): number {
  return cashFlow / Math.pow(1 + discountRate, periods);
}

/**
 * Compute MODELED bond price using DCF formula.
 * 
 * VALIDITY NOTE: This produces a MODELED price, not an observed market price.
 * The result is synthetic and computed from declared baseline rates and spreads.
 * There are no observed transaction prices for debt instruments in this system.
 */
export function computeModeledBondPrice(input: DebtInstrumentInput): DebtPricingResult {
  const {
    instrumentId,
    instrumentType,
    subclass,
    parValue,
    couponRate,
    maturityYears,
    creditSpread
  } = input;

  // Credit spread is applied ONCE in the effective yield (discount rate)
  // This follows standard bond pricing: higher yield = lower price
  const effectiveYield = SYNTHETIC_BASELINE_RATE + creditSpread;
  const annualCoupon = parValue * couponRate;
  
  let pvCoupons = 0;
  if (subclass !== 'zero_coupon') {
    for (let t = 1; t <= maturityYears; t++) {
      pvCoupons += calculatePresentValue(annualCoupon, effectiveYield, t);
    }
  }

  const pvRedemption = calculatePresentValue(parValue, effectiveYield, maturityYears);

  // VALIDITY FIX: Removed creditSpreadDeduction term that was double-counting
  // Credit spread is already encoded in effectiveYield for discounting
  const price = pvCoupons + pvRedemption;

  let duration = 0;
  if (subclass === 'zero_coupon') {
    duration = maturityYears;
  } else {
    let weightedSum = 0;
    for (let t = 1; t <= maturityYears; t++) {
      const pv = calculatePresentValue(annualCoupon, effectiveYield, t);
      weightedSum += t * pv;
    }
    weightedSum += maturityYears * pvRedemption;
    duration = weightedSum / price;
  }

  return {
    instrumentId,
    instrumentType,
    price: Math.max(0, price),
    yield: effectiveYield,
    duration,
    settlementType: 'cash_coupons',
    annualCoupon,
    breakdown: {
      pvCoupons,
      pvRedemption,
      creditSpreadDeduction: 0, // Removed - credit spread is now only in effectiveYield
      effectiveYield
    }
  };
}

export function computeModeledTreasuryPrice(input: DebtInstrumentInput): DebtPricingResult {
  const zeroSpreadInput = { ...input, creditSpread: 0 };
  const result = computeModeledBondPrice(zeroSpreadInput);
  return {
    ...result,
    instrumentType: 'treasury'
  };
}

export function calculateMunicipalYield(
  couponRate: number,
  taxRate: number
): number {
  return couponRate / (1 - taxRate);
}

export function calculateConvertibleValue(
  bondPrice: number,
  conversionRatio: number,
  underlyingTSP: number
): { bondFloor: number; conversionValue: number; optimalValue: number } {
  const conversionValue = conversionRatio * underlyingTSP;
  const optimalValue = Math.max(bondPrice, conversionValue);
  
  return {
    bondFloor: bondPrice,
    conversionValue,
    optimalValue
  };
}

export function getCreditSpreadByPublisherTier(publisherTier: string): number {
  const spreads: Record<string, number> = {
    'P0': 0.005,
    'P1': 0.01,
    'P2': 0.02,
    'P3': 0.04,
    'P4': 0.08
  };
  return spreads[publisherTier] ?? 0.03;
}

// ═══════════════════════════════════════════════════════════════════════════
// BACKWARD COMPATIBILITY ALIASES
// These preserve API compatibility while we migrate consumers to new names.
// ═══════════════════════════════════════════════════════════════════════════
/** @deprecated Use computeModeledBondPrice instead */
export const calculateBondPrice = computeModeledBondPrice;
/** @deprecated Use computeModeledTreasuryPrice instead */
export const calculateTreasuryPrice = computeModeledTreasuryPrice;
