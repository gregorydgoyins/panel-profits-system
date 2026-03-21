/**
 * OPTIONS & FUTURES PRICING ENGINE
 * 
 * Options: Black-Scholes adapted with volatility caps
 * Futures: F = Spot × (1 + r - dividend_yield) × carry_adjustment
 * 
 * Settlement: Cash P&L (no physical delivery)
 * Career Tier: T4+
 */

export type OptionType = 'call' | 'put';
export type OptionStyle = 'european' | 'american' | 'leap';
export type FutureType = 'standard' | 'mini' | 'event';

export interface OptionInput {
  optionId: string;
  underlyingSymbol: string;
  underlyingTSP: number;
  strikePrice: number;
  timeToExpiryYears: number;
  volatility: number;
  optionType: OptionType;
  optionStyle: OptionStyle;
}

export interface OptionPricingResult {
  optionId: string;
  price: number;
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
  intrinsicValue: number;
  timeValue: number;
  settlementType: 'cash_pnl';
  riskLabel: 'leveraged_exposure';
  breakdown: {
    d1: number;
    d2: number;
    nd1: number;
    nd2: number;
    effectiveVolatility: number;
  };
}

export interface FutureInput {
  futureId: string;
  underlyingSymbol: string;
  spotPrice: number;
  timeToExpiryYears: number;
  carryRate?: number;
  dividendYield?: number;
  futureType: FutureType;
  lotSize?: number;
}

export interface FuturePricingResult {
  futureId: string;
  price: number;
  basis: number;
  basisPercent: number;
  contractValue: number;
  settlementType: 'margin_cash';
  riskLabel: 'leveraged_exposure';
  breakdown: {
    spotPrice: number;
    carryComponent: number;
    dividendYieldComponent: number;
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// SYNTHETIC BASELINE RATE
// 
// VALIDITY NOTE: This is NOT a true "risk-free" rate. It is a DECLARED
// synthetic baseline for modeling options and futures pricing. The canonical
// yield curve lives in treasuryService.ts. This constant (4%) approximates
// the long-end of the curve for discounting purposes.
// ═══════════════════════════════════════════════════════════════════════════
const SYNTHETIC_DISCOUNT_RATE = 0.04;
const VOLATILITY_CAP = 2.0;

function normalCDF(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x) / Math.sqrt(2);

  const t = 1.0 / (1.0 + p * x);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);

  return 0.5 * (1.0 + sign * y);
}

function normalPDF(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

export function calculateOptionPrice(input: OptionInput): OptionPricingResult {
  const {
    optionId,
    underlyingTSP,
    strikePrice,
    timeToExpiryYears,
    volatility,
    optionType
  } = input;

  const S = underlyingTSP;
  const K = strikePrice;
  const T = Math.max(0.001, timeToExpiryYears);
  const r = SYNTHETIC_DISCOUNT_RATE;
  const sigma = Math.min(volatility, VOLATILITY_CAP);

  const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * Math.sqrt(T));
  const d2 = d1 - sigma * Math.sqrt(T);

  const nd1 = normalCDF(d1);
  const nd2 = normalCDF(d2);
  const nNegD1 = normalCDF(-d1);
  const nNegD2 = normalCDF(-d2);

  let price: number;
  let delta: number;

  if (optionType === 'call') {
    price = S * nd1 - K * Math.exp(-r * T) * nd2;
    delta = nd1;
  } else {
    price = K * Math.exp(-r * T) * nNegD2 - S * nNegD1;
    delta = nd1 - 1;
  }

  const gamma = normalPDF(d1) / (S * sigma * Math.sqrt(T));
  const theta = (-S * normalPDF(d1) * sigma / (2 * Math.sqrt(T)) - 
                 r * K * Math.exp(-r * T) * nd2) / 365;
  const vega = S * Math.sqrt(T) * normalPDF(d1) / 100;

  const intrinsicValue = optionType === 'call' 
    ? Math.max(0, S - K) 
    : Math.max(0, K - S);
  const timeValue = price - intrinsicValue;

  return {
    optionId,
    price: Math.max(0, price),
    delta,
    gamma,
    theta,
    vega,
    intrinsicValue,
    timeValue,
    settlementType: 'cash_pnl',
    riskLabel: 'leveraged_exposure',
    breakdown: {
      d1,
      d2,
      nd1,
      nd2,
      effectiveVolatility: sigma
    }
  };
}

export function calculateFuturePrice(input: FutureInput): FuturePricingResult {
  const {
    futureId,
    spotPrice,
    timeToExpiryYears,
    carryRate = SYNTHETIC_DISCOUNT_RATE,
    dividendYield = 0,
    futureType,
    lotSize = 100
  } = input;

  const T = Math.max(0.001, timeToExpiryYears);
  
  const carryComponent = spotPrice * carryRate * T;
  const dividendComponent = spotPrice * dividendYield * T;
  
  const futurePrice = spotPrice * Math.exp((carryRate - dividendYield) * T);
  
  const basis = futurePrice - spotPrice;
  const basisPercent = (basis / spotPrice) * 100;
  
  const effectiveLotSize = futureType === 'mini' ? lotSize / 10 : lotSize;
  const contractValue = futurePrice * effectiveLotSize;

  return {
    futureId,
    price: futurePrice,
    basis,
    basisPercent,
    contractValue,
    settlementType: 'margin_cash',
    riskLabel: 'leveraged_exposure',
    breakdown: {
      spotPrice,
      carryComponent,
      dividendYieldComponent: dividendComponent
    }
  };
}

export function calculateEventFuturePrice(
  baseSpotPrice: number,
  eventProbability: number,
  eventImpactMultiplier: number,
  timeToEvent: number
): number {
  const expectedValue = baseSpotPrice * (1 + eventProbability * (eventImpactMultiplier - 1));
  const discountFactor = Math.exp(-SYNTHETIC_DISCOUNT_RATE * timeToEvent);
  return expectedValue * discountFactor;
}

export function calculateImpliedVolatility(
  optionPrice: number,
  underlyingTSP: number,
  strikePrice: number,
  timeToExpiry: number,
  optionType: OptionType,
  tolerance: number = 0.0001,
  maxIterations: number = 100
): number {
  let sigma = 0.3;
  
  for (let i = 0; i < maxIterations; i++) {
    const result = calculateOptionPrice({
      optionId: 'temp',
      underlyingSymbol: 'temp',
      underlyingTSP,
      strikePrice,
      timeToExpiryYears: timeToExpiry,
      volatility: sigma,
      optionType,
      optionStyle: 'european'
    });
    
    const priceDiff = result.price - optionPrice;
    
    if (Math.abs(priceDiff) < tolerance) {
      return sigma;
    }
    
    sigma = sigma - priceDiff / (result.vega * 100);
    sigma = Math.max(0.01, Math.min(VOLATILITY_CAP, sigma));
  }
  
  return sigma;
}
