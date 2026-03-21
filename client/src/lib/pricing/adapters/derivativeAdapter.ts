import type { DerivativeContext, DerivativePricingResult } from '../types';

const BASE_VOLATILITY_BY_EVENT: Record<string, number> = {
  'movie_release': 0.60,
  'tv_premiere': 0.45,
  'reboot': 0.55,
  'death': 0.70,
  'resurrection': 0.65,
  'default': 0.40,
};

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

function blackScholes(
  S: number,
  K: number,
  T: number,
  r: number,
  sigma: number,
  optionType: 'call' | 'put'
): { price: number; d1: number; d2: number } {
  if (T <= 0) {
    const intrinsic = optionType === 'call' 
      ? Math.max(S - K, 0) 
      : Math.max(K - S, 0);
    return { price: intrinsic, d1: 0, d2: 0 };
  }
  
  const d1 = (Math.log(S / K) + (r + sigma * sigma / 2) * T) / (sigma * Math.sqrt(T));
  const d2 = d1 - sigma * Math.sqrt(T);
  
  let price: number;
  if (optionType === 'call') {
    price = S * normalCDF(d1) - K * Math.exp(-r * T) * normalCDF(d2);
  } else {
    price = K * Math.exp(-r * T) * normalCDF(-d2) - S * normalCDF(-d1);
  }
  
  return { price: Math.max(price, 0), d1, d2 };
}

function calculateGreeks(
  S: number,
  K: number,
  T: number,
  r: number,
  sigma: number,
  optionType: 'call' | 'put',
  d1: number,
  d2: number
): { delta: number; gamma: number; theta: number; vega: number } {
  if (T <= 0) {
    return { delta: 0, gamma: 0, theta: 0, vega: 0 };
  }
  
  const sqrtT = Math.sqrt(T);
  const nd1 = Math.exp(-d1 * d1 / 2) / Math.sqrt(2 * Math.PI);
  
  let delta: number;
  if (optionType === 'call') {
    delta = normalCDF(d1);
  } else {
    delta = normalCDF(d1) - 1;
  }
  
  const gamma = nd1 / (S * sigma * sqrtT);
  
  let theta: number;
  const term1 = -(S * nd1 * sigma) / (2 * sqrtT);
  if (optionType === 'call') {
    theta = term1 - r * K * Math.exp(-r * T) * normalCDF(d2);
  } else {
    theta = term1 + r * K * Math.exp(-r * T) * normalCDF(-d2);
  }
  theta = theta / 365;
  
  const vega = S * sqrtT * nd1 / 100;
  
  return {
    delta: Math.round(delta * 100) / 100,
    gamma: Math.round(gamma * 10000) / 10000,
    theta: Math.round(theta * 100) / 100,
    vega: Math.round(vega * 100) / 100,
  };
}

export function priceDerivative(ctx: DerivativeContext): DerivativePricingResult {
  const S = ctx.underlyingPrice;
  const K = ctx.strikePrice;
  const T = ctx.expirationDays / 365;
  const r = 0.05;
  
  let sigma = ctx.impliedVolatility || BASE_VOLATILITY_BY_EVENT[ctx.eventType || 'default'] || 0.40;
  
  if (ctx.eventProbability) {
    sigma *= (1 + ctx.eventProbability * 0.5);
  }
  
  const isFuture = ctx.subtype === 'future' || ctx.subtype === 'speculation_future';
  
  if (isFuture) {
    const effectiveT = Math.max(T, 1/365);
    const futuresPrice = S * Math.exp(r * effectiveT);
    const contractValue = futuresPrice - K;
    
    const carryValue = S * (Math.exp(r * effectiveT) - 1);
    const timeValue = effectiveT > 0 ? carryValue : 0;
    
    const delta = Math.exp(r * effectiveT);
    const gamma = 0;
    const theta = T > 0 ? (-r * S * Math.exp(r * effectiveT) / 365) : 0;
    const vega = T > 0 ? (S * Math.sqrt(effectiveT) * sigma / 100) : 0;
    
    return {
      type: 'derivative',
      premium: Math.round(Math.max(contractValue, 0) * 100) / 100,
      intrinsicValue: Math.round((S - K) * 100) / 100,
      timeValue: Math.round(timeValue * 100) / 100,
      delta: Math.round(delta * 100) / 100,
      gamma,
      theta: Math.round(theta * 100) / 100,
      vega: Math.round(vega * 100) / 100,
      impliedVolatility: Math.round(sigma * 100) / 100,
      breakeven: Math.round(K * 100) / 100,
    };
  }
  
  const isCall = ctx.subtype === 'call_option';
  const optionType = isCall ? 'call' : 'put';
  
  const { price: premium, d1, d2 } = blackScholes(S, K, T, r, sigma, optionType);
  
  let intrinsicValue: number;
  if (isCall) {
    intrinsicValue = Math.max(S - K, 0);
  } else {
    intrinsicValue = Math.max(K - S, 0);
  }
  
  const timeValue = Math.max(premium - intrinsicValue, 0);
  
  const greeks = calculateGreeks(S, K, T, r, sigma, optionType, d1, d2);
  
  let breakeven: number;
  if (isCall) {
    breakeven = K + premium;
  } else {
    breakeven = K - premium;
  }
  
  return {
    type: 'derivative',
    premium: Math.round(premium * 100) / 100,
    intrinsicValue: Math.round(intrinsicValue * 100) / 100,
    timeValue: Math.round(timeValue * 100) / 100,
    delta: greeks.delta,
    gamma: greeks.gamma,
    theta: greeks.theta,
    vega: greeks.vega,
    impliedVolatility: Math.round(sigma * 100) / 100,
    breakeven: Math.round(breakeven * 100) / 100,
  };
}
