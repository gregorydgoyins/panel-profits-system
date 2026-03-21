/**
 * ALTERNATIVES PRICING ENGINE
 * 
 * Covers: Commodities, Currencies, Crypto, NFT, Private Equity, Hedge Fund
 * 
 * These are thematic assets with various pricing models anchored to WAV.
 */

export type AlternativeType = 'commodity' | 'currency' | 'crypto' | 'nft' | 'private_equity' | 'hedge_fund';

export interface CommodityInput {
  commodityId: string;
  commodityName: string;
  subclass: 'physical' | 'synthetic' | 'sentiment';
  spotIndex: number;
  scarcityFactor: number;
  narrativeDemand?: number;
}

export interface CommodityPricingResult {
  commodityId: string;
  price: number;
  settlementType: 'cash';
  breakdown: {
    spotIndex: number;
    scarcityMultiplier: number;
    demandMultiplier: number;
  };
}

export function calculateCommodityPrice(input: CommodityInput): CommodityPricingResult {
  const {
    commodityId,
    spotIndex,
    scarcityFactor,
    narrativeDemand = 1.0
  } = input;

  const price = spotIndex * scarcityFactor * narrativeDemand;

  return {
    commodityId,
    price,
    settlementType: 'cash',
    breakdown: {
      spotIndex,
      scarcityMultiplier: scarcityFactor,
      demandMultiplier: narrativeDemand
    }
  };
}

export interface CurrencyInput {
  currencyId: string;
  currencyPair: string;
  wavBasketValue: number;
  relativeStrength: number;
}

export interface CurrencyPricingResult {
  currencyId: string;
  exchangeRate: number;
  settlementType: 'notional_cash';
  breakdown: {
    baseWAV: number;
    pppAdjustment: number;
  };
}

export function calculateCurrencyRate(input: CurrencyInput): CurrencyPricingResult {
  const { currencyId, wavBasketValue, relativeStrength } = input;

  const baseRate = 1.0;
  const pppAdjustment = relativeStrength / wavBasketValue;
  const exchangeRate = baseRate * pppAdjustment;

  return {
    currencyId,
    exchangeRate,
    settlementType: 'notional_cash',
    breakdown: {
      baseWAV: wavBasketValue,
      pppAdjustment
    }
  };
}

export interface CryptoInput {
  tokenId: string;
  tokenName: string;
  subclass: 'utility' | 'governance' | 'stable';
  reserveA: number;
  reserveB: number;
  wavOracleValue?: number;
}

export interface CryptoPricingResult {
  tokenId: string;
  price: number;
  settlementType: 'wallet';
  breakdown: {
    reserveRatio: number;
    oracleAnchor: number;
  };
}

export function calculateCryptoPrice(input: CryptoInput): CryptoPricingResult {
  const {
    tokenId,
    subclass,
    reserveA,
    reserveB,
    wavOracleValue = 1.0
  } = input;

  let price: number;
  
  if (subclass === 'stable') {
    price = wavOracleValue;
  } else {
    const reserveRatio = reserveA / Math.max(0.001, reserveB);
    price = reserveRatio * wavOracleValue;
  }

  return {
    tokenId,
    price,
    settlementType: 'wallet',
    breakdown: {
      reserveRatio: reserveA / Math.max(0.001, reserveB),
      oracleAnchor: wavOracleValue
    }
  };
}

export interface NFTInput {
  nftId: string;
  nftName: string;
  subclass: 'one_of_one' | 'limited' | 'dynamic';
  lastAuctionPrice?: number;
  supply?: number;
  bondingCurveBase?: number;
}

export interface NFTPricingResult {
  nftId: string;
  price: number;
  settlementType: 'on_chain';
  pricingMethod: 'auction' | 'bonding_curve';
  breakdown: {
    basePrice: number;
    scarcityPremium: number;
  };
}

export function calculateNFTPrice(input: NFTInput): NFTPricingResult {
  const {
    nftId,
    subclass,
    lastAuctionPrice,
    supply = 1,
    bondingCurveBase = 1.0
  } = input;

  let price: number;
  let pricingMethod: 'auction' | 'bonding_curve';
  let scarcityPremium = 1.0;

  if (lastAuctionPrice && lastAuctionPrice > 0) {
    price = lastAuctionPrice;
    pricingMethod = 'auction';
  } else {
    scarcityPremium = 1 / Math.sqrt(Math.max(1, supply));
    price = bondingCurveBase * scarcityPremium;
    pricingMethod = 'bonding_curve';
  }

  if (subclass === 'one_of_one') {
    scarcityPremium *= 2.0;
  } else if (subclass === 'limited') {
    scarcityPremium *= 1.5;
  }

  return {
    nftId,
    price: price * scarcityPremium,
    settlementType: 'on_chain',
    pricingMethod,
    breakdown: {
      basePrice: price,
      scarcityPremium
    }
  };
}

export interface PrivateEquityInput {
  fundId: string;
  fundName: string;
  subclass: 'venture' | 'buyout' | 'distress';
  portfolioWAV: number;
  ipMultiple: number;
  quarterlyAppraisal: number;
  lockupYears?: number;
}

export interface PrivateEquityResult {
  fundId: string;
  nav: number;
  navPerUnit: number;
  lockupRemaining: number;
  settlementType: 'capital_distributions';
  breakdown: {
    portfolioValue: number;
    ipMultipleAdjustment: number;
    quarterlyMark: number;
  };
}

export function calculatePrivateEquityNAV(input: PrivateEquityInput): PrivateEquityResult {
  const {
    fundId,
    portfolioWAV,
    ipMultiple,
    quarterlyAppraisal,
    lockupYears = 5
  } = input;

  const nav = quarterlyAppraisal * ipMultiple;
  const navPerUnit = nav / 1000000;

  return {
    fundId,
    nav,
    navPerUnit,
    lockupRemaining: lockupYears,
    settlementType: 'capital_distributions',
    breakdown: {
      portfolioValue: portfolioWAV,
      ipMultipleAdjustment: ipMultiple,
      quarterlyMark: quarterlyAppraisal
    }
  };
}

export interface HedgeFundInput {
  fundId: string;
  fundName: string;
  subclass: 'long_short' | 'market_neutral' | 'event_driven' | 'arbitrage';
  grossExposure: number;
  netExposure: number;
  markedHoldings: number;
  managementFee?: number;
  performanceFee?: number;
  highWaterMark?: number;
}

export interface HedgeFundResult {
  fundId: string;
  nav: number;
  navAfterFees: number;
  performanceVsHWM: number;
  settlementType: 'gated_redemptions';
  breakdown: {
    grossNAV: number;
    managementFeeCost: number;
    performanceFeeCost: number;
    netExposureRatio: number;
  };
}

export function calculateHedgeFundNAV(input: HedgeFundInput): HedgeFundResult {
  const {
    fundId,
    markedHoldings,
    grossExposure,
    netExposure,
    managementFee = 0.02,
    performanceFee = 0.20,
    highWaterMark = markedHoldings
  } = input;

  const managementFeeCost = markedHoldings * managementFee;
  
  let performanceFeeCost = 0;
  if (markedHoldings > highWaterMark) {
    const performanceGain = markedHoldings - highWaterMark;
    performanceFeeCost = performanceGain * performanceFee;
  }

  const navAfterFees = markedHoldings - managementFeeCost - performanceFeeCost;
  const performanceVsHWM = ((markedHoldings - highWaterMark) / highWaterMark) * 100;

  return {
    fundId,
    nav: markedHoldings,
    navAfterFees,
    performanceVsHWM,
    settlementType: 'gated_redemptions',
    breakdown: {
      grossNAV: markedHoldings,
      managementFeeCost,
      performanceFeeCost,
      netExposureRatio: netExposure / Math.max(0.001, grossExposure)
    }
  };
}
