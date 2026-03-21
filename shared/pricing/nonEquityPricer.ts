/**
 * PANEL PROFITS — NON-EQUITY ASSET PRICING
 * 
 * CRITICAL RULE: NO ÷100 ANYWHERE IN THIS FILE
 * Only comic equities are divided into shares.
 * All other assets price in WHOLE UNITS.
 * 
 * Commissions and house effects are applied at EXECUTION, not embedded in price.
 */

// ============================================
// ASSET MATH DOMAINS (LOCKED)
// ============================================
/**
 * Asset Type        | Base Unit        | Share Split? | Why
 * ------------------|------------------|--------------|------------------
 * Equities (Comics) | WAV              | ✅ ÷100      | Fractional ownership
 * Bonds             | Face Value       | ❌           | Debt claim
 * ETFs              | NAV              | ❌           | Already pooled
 * Funds             | NAV              | ❌           | Already pooled
 * Options           | Contract Premium | ❌           | Derivative
 * Characters        | Index Level      | ❌           | Cash-settled
 * Creators          | Influence Index  | ❌           | Forward-looking
 * Locations         | Exposure Index   | ❌           | Narrative weight
 */

// ============================================
// BOND PRICING (DEBT INSTRUMENTS)
// ============================================

export type BondInputs = {
  equity_float_wav: number;      // Sum of all tradable comic WAVs
  issuance_percent: number;      // 0.001 to 0.01 (0.1% to 1.0%)
  publisher_credit_mult: number; // 0.5 to 1.2 based on publisher credit
  risk_tier: 'senior' | 'mezzanine' | 'junior';
  coupon_rate: number;           // Annual yield (e.g., 0.04 = 4%)
};

export type BondResult = {
  face_value: number;            // Price per bond (whole unit, NO ÷100)
  coupon_payment: number;        // Annual coupon
  yield_percent: number;
  tranche: string;
};

const TRANCHE_CONFIG = {
  senior: { pool_pct: 0.65, yield_range: [0.03, 0.04] },
  mezzanine: { pool_pct: 0.25, yield_range: [0.06, 0.08] },
  junior: { pool_pct: 0.10, yield_range: [0.12, 0.18] },
};

export function priceBond(inputs: BondInputs): BondResult {
  // Bond Issuance Pool = Equity Float × Issuance %
  const bondPool = inputs.equity_float_wav * inputs.issuance_percent;
  
  // Tranche allocation
  const tranchePool = bondPool * TRANCHE_CONFIG[inputs.risk_tier].pool_pct;
  
  // Apply publisher credit multiplier
  const adjustedPool = tranchePool * inputs.publisher_credit_mult;
  
  // Issue as ~$100 face value bonds (whole units)
  const STANDARD_FACE_VALUE = 100;
  const numBonds = Math.floor(adjustedPool / STANDARD_FACE_VALUE);
  const faceValue = numBonds > 0 ? STANDARD_FACE_VALUE : adjustedPool;
  
  // Coupon payment (annual)
  const couponPayment = round(faceValue * inputs.coupon_rate);
  
  return {
    face_value: round(faceValue),        // NO ÷100 - this is the price
    coupon_payment: couponPayment,
    yield_percent: inputs.coupon_rate * 100,
    tranche: inputs.risk_tier,
  };
}

// ============================================
// ETF / FUND PRICING (POOLED VEHICLES)
// ============================================

export type ETFInputs = {
  constituent_tsp_sum: number;   // Sum of underlying equity TSPs
  fund_expense_ratio: number;    // e.g., 0.0025 = 0.25%
  nav_premium_discount: number;  // e.g., 0.02 = 2% premium, -0.01 = 1% discount
};

export type ETFResult = {
  nav: number;                   // Net Asset Value per share (whole unit)
  market_price: number;          // Trading price (may differ from NAV)
};

export function priceETF(inputs: ETFInputs): ETFResult {
  // NAV = Sum of constituent values minus expenses
  const nav = inputs.constituent_tsp_sum * (1 - inputs.fund_expense_ratio);
  
  // Market price may trade at premium/discount to NAV
  const marketPrice = nav * (1 + inputs.nav_premium_discount);
  
  return {
    nav: round(nav),              // NO ÷100 - already in correct units
    market_price: round(marketPrice),
  };
}

// ============================================
// CHARACTER / TEAM INDEX PRICING
// ============================================

export type CharacterIndexInputs = {
  constituent_tsp_sum: number;   // Sum of all comics featuring this character
  appearance_weight: number;     // 0.5 to 2.0 based on significance
  popularity_mult: number;       // 0.8 to 1.5 based on current popularity
};

export type CharacterIndexResult = {
  index_level: number;           // Cash-settled index value (whole unit)
  settlement_value: number;      // What you get paid if you own the derivative
};

export function priceCharacterIndex(inputs: CharacterIndexInputs): CharacterIndexResult {
  // Index = Weighted sum of constituent equity values
  const indexLevel = inputs.constituent_tsp_sum * inputs.appearance_weight * inputs.popularity_mult;
  
  return {
    index_level: round(indexLevel),        // NO ÷100 - this IS the price
    settlement_value: round(indexLevel),
  };
}

// ============================================
// CREATOR INDEX PRICING (FORWARD-LOOKING)
// ============================================

export type CreatorIndexInputs = {
  historical_tfv_sum: number;    // Sum of TFV from past works
  future_influence: number;      // 0.5 to 2.0 based on expected output
  reputation_mult: number;       // 0.7 to 1.3 based on current reputation
};

export type CreatorIndexResult = {
  influence_index: number;       // Forward-looking index (whole unit)
};

export function priceCreatorIndex(inputs: CreatorIndexInputs): CreatorIndexResult {
  // Creator index is forward-looking, not based on current equity
  const influenceIndex = inputs.historical_tfv_sum * inputs.future_influence * inputs.reputation_mult;
  
  return {
    influence_index: round(influenceIndex),  // NO ÷100
  };
}

// ============================================
// OPTIONS PRICING (DERIVATIVES)
// ============================================

export type OptionInputs = {
  underlying_tsp: number;        // Current share price of underlying
  strike_price: number;          // Strike price
  time_to_expiry: number;        // Years to expiration
  volatility: number;            // Implied volatility (e.g., 0.30 = 30%)
  risk_free_rate: number;        // e.g., 0.05 = 5%
  option_type: 'call' | 'put';
};

export type OptionResult = {
  premium: number;               // Option price per contract (whole unit)
  intrinsic_value: number;
  time_value: number;
};

export function priceOption(inputs: OptionInputs): OptionResult {
  // Simplified Black-Scholes approximation
  const { underlying_tsp, strike_price, time_to_expiry, volatility, option_type } = inputs;
  
  // Intrinsic value
  let intrinsicValue = 0;
  if (option_type === 'call') {
    intrinsicValue = Math.max(0, underlying_tsp - strike_price);
  } else {
    intrinsicValue = Math.max(0, strike_price - underlying_tsp);
  }
  
  // Time value (simplified)
  const timeValue = underlying_tsp * volatility * Math.sqrt(time_to_expiry) * 0.4;
  
  // Total premium
  const premium = intrinsicValue + timeValue;
  
  return {
    premium: round(premium),           // NO ÷100 - contract price
    intrinsic_value: round(intrinsicValue),
    time_value: round(timeValue),
  };
}

// ============================================
// UTILITY
// ============================================

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

// ============================================
// PUBLISHER CREDIT MULTIPLIERS
// ============================================

export const PUBLISHER_CREDIT: Record<string, number> = {
  'Marvel': 1.0,
  'DC': 0.95,
  'Image': 0.85,
  'Dark Horse': 0.80,
  'IDW': 0.75,
  'Valiant': 0.70,
  'Boom': 0.70,
  'Dynamite': 0.65,
  'Aftershock': 0.60,
  'Independent': 0.55,
  'default': 0.60,
};

export function getPublisherCredit(publisher: string): number {
  return PUBLISHER_CREDIT[publisher] || PUBLISHER_CREDIT['default'];
}
