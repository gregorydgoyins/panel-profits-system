export interface OptionsContext {
  type: 'option';
  optionId: string;
  optionType: 'call' | 'put';
  underlyingAssetId: string;
  underlyingPrice: number;
  strikePrice: number;
  expirationDays: number;
  volatility: number;
  riskFreeRate?: number;
}

export interface SimpleOptionResult {
  type: 'option';
  mode: 'simple';
  premium: number;
  intrinsicValue: number;
  timeValue: number;
  breakeven: number;
  contractValue: number;
  formula: string;
}

export interface BlackScholesResult {
  type: 'option';
  mode: 'black-scholes';
  premium: number;
  intrinsicValue: number;
  timeValue: number;
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
  rho: number;
  breakeven: number;
  contractValue: number;
  d1: number;
  d2: number;
}

export type OptionsPricingResult = SimpleOptionResult | BlackScholesResult;

const STANDARD_LOT_SIZE = 100;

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

export function priceOptionSimple(ctx: OptionsContext): SimpleOptionResult {
  const S = ctx.underlyingPrice;
  const K = ctx.strikePrice;
  const T = ctx.expirationDays / 365;
  const sigma = ctx.volatility;
  
  const premium = S * Math.sqrt(sigma) * Math.sqrt(T);
  
  const intrinsicValue = ctx.optionType === 'call' 
    ? Math.max(S - K, 0) 
    : Math.max(K - S, 0);
  
  const timeValue = Math.max(premium - intrinsicValue, 0);
  
  const breakeven = ctx.optionType === 'call' 
    ? K + premium 
    : K - premium;
  
  const contractValue = premium * STANDARD_LOT_SIZE;
  
  return {
    type: 'option',
    mode: 'simple',
    premium: Math.round(premium * 100) / 100,
    intrinsicValue: Math.round(intrinsicValue * 100) / 100,
    timeValue: Math.round(timeValue * 100) / 100,
    breakeven: Math.round(breakeven * 100) / 100,
    contractValue: Math.round(contractValue * 100) / 100,
    formula: 'premium = underlying × √volatility × √(time/365)',
  };
}

export function priceOptionBlackScholes(ctx: OptionsContext): BlackScholesResult {
  const S = ctx.underlyingPrice;
  const K = ctx.strikePrice;
  const T = ctx.expirationDays / 365;
  const sigma = ctx.volatility;
  const r = ctx.riskFreeRate || 0.05;
  
  if (T <= 0 || sigma <= 0) {
    const intrinsic = ctx.optionType === 'call' 
      ? Math.max(S - K, 0) 
      : Math.max(K - S, 0);
    
    return {
      type: 'option',
      mode: 'black-scholes',
      premium: intrinsic,
      intrinsicValue: intrinsic,
      timeValue: 0,
      delta: ctx.optionType === 'call' ? (S > K ? 1 : 0) : (S < K ? -1 : 0),
      gamma: 0,
      theta: 0,
      vega: 0,
      rho: 0,
      breakeven: ctx.optionType === 'call' ? K + intrinsic : K - intrinsic,
      contractValue: intrinsic * STANDARD_LOT_SIZE,
      d1: 0,
      d2: 0,
    };
  }
  
  const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * Math.sqrt(T));
  const d2 = d1 - sigma * Math.sqrt(T);
  
  let premium: number;
  let delta: number;
  let rho: number;
  
  if (ctx.optionType === 'call') {
    premium = S * normalCDF(d1) - K * Math.exp(-r * T) * normalCDF(d2);
    delta = normalCDF(d1);
    rho = K * T * Math.exp(-r * T) * normalCDF(d2) / 100;
  } else {
    premium = K * Math.exp(-r * T) * normalCDF(-d2) - S * normalCDF(-d1);
    delta = normalCDF(d1) - 1;
    rho = -K * T * Math.exp(-r * T) * normalCDF(-d2) / 100;
  }
  
  const gamma = normalPDF(d1) / (S * sigma * Math.sqrt(T));
  
  const thetaPart1 = -(S * normalPDF(d1) * sigma) / (2 * Math.sqrt(T));
  let theta: number;
  if (ctx.optionType === 'call') {
    theta = (thetaPart1 - r * K * Math.exp(-r * T) * normalCDF(d2)) / 365;
  } else {
    theta = (thetaPart1 + r * K * Math.exp(-r * T) * normalCDF(-d2)) / 365;
  }
  
  const vega = S * Math.sqrt(T) * normalPDF(d1) / 100;
  
  const intrinsicValue = ctx.optionType === 'call' 
    ? Math.max(S - K, 0) 
    : Math.max(K - S, 0);
  const timeValue = premium - intrinsicValue;
  
  const breakeven = ctx.optionType === 'call' 
    ? K + premium 
    : K - premium;
  
  const contractValue = premium * STANDARD_LOT_SIZE;
  
  return {
    type: 'option',
    mode: 'black-scholes',
    premium: Math.round(premium * 100) / 100,
    intrinsicValue: Math.round(intrinsicValue * 100) / 100,
    timeValue: Math.round(timeValue * 100) / 100,
    delta: Math.round(delta * 1000) / 1000,
    gamma: Math.round(gamma * 10000) / 10000,
    theta: Math.round(theta * 100) / 100,
    vega: Math.round(vega * 100) / 100,
    rho: Math.round(rho * 100) / 100,
    breakeven: Math.round(breakeven * 100) / 100,
    contractValue: Math.round(contractValue * 100) / 100,
    d1: Math.round(d1 * 1000) / 1000,
    d2: Math.round(d2 * 1000) / 1000,
  };
}

export function priceOption(ctx: OptionsContext, mode: 'simple' | 'black-scholes' = 'black-scholes'): OptionsPricingResult {
  if (mode === 'simple') {
    return priceOptionSimple(ctx);
  }
  return priceOptionBlackScholes(ctx);
}

export function calculateOptionChain(
  underlyingPrice: number,
  volatility: number,
  expirationDays: number,
  strikeInterval: number = 5,
  strikeRange: number = 0.2,
  mode: 'simple' | 'black-scholes' = 'black-scholes'
): OptionsPricingResult[] {
  const chain: OptionsPricingResult[] = [];
  
  const minStrike = Math.floor(underlyingPrice * (1 - strikeRange) / strikeInterval) * strikeInterval;
  const maxStrike = Math.ceil(underlyingPrice * (1 + strikeRange) / strikeInterval) * strikeInterval;
  
  for (let strike = minStrike; strike <= maxStrike; strike += strikeInterval) {
    const callCtx: OptionsContext = {
      type: 'option',
      optionId: `CALL-${strike}-${expirationDays}`,
      optionType: 'call',
      underlyingAssetId: 'underlying',
      underlyingPrice,
      strikePrice: strike,
      expirationDays,
      volatility,
    };
    
    const putCtx: OptionsContext = {
      type: 'option',
      optionId: `PUT-${strike}-${expirationDays}`,
      optionType: 'put',
      underlyingAssetId: 'underlying',
      underlyingPrice,
      strikePrice: strike,
      expirationDays,
      volatility,
    };
    
    chain.push(priceOption(callCtx, mode));
    chain.push(priceOption(putCtx, mode));
  }
  
  return chain;
}
