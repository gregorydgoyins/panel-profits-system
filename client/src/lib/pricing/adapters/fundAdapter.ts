/**
 * FUND ADAPTER — PURE PASS-THROUGH, NOT A PRICING ENGINE
 * 
 * VALIDITY DECLARATION — FUND NAV
 * PATH: MODELED
 * Price Domain: TRADING (server-resolved)
 * 
 * INVARIANT: "Funds are policy layers, not pricing engines."
 * 
 * This adapter is a FORMATTER ONLY. It:
 * - Passes through NAV from the server
 * - Formats values for display
 * - NEVER computes, derives, or invents prices
 * - NEVER applies multipliers, decay, or volatility
 * - NEVER calculates NAV or share price locally
 * - Returns null for missing values (UI displays "—")
 * 
 * UI LAYER INVARIANT: The frontend is a renderer, not a calculator.
 * All price values must come directly from server-resolved canonical fields.
 * If a canonical field is null, display "—".
 */

import type { FundContext, WeightOutput } from '../types';

export interface ServerResolvedFundData {
  nav: number | null;
  sharePrice: number | null;
  priceChange24h: number | null;
  aum: number | null;
  expenseRatio: number | null;
  priceDomain: 'TRADING' | 'CANONICAL';
}

export interface FundDisplayResult {
  type: 'fund';
  nav: number | null;
  sharePrice: number | null;
  priceChange24h: number | null;
  aum: number | null;
  expenseRatio: number | null;
  priceDomain: 'TRADING' | 'CANONICAL';
  source: 'server_resolved';
}

/**
 * Format server-resolved fund data for display.
 * 
 * This function is a PURE PASS-THROUGH. It does NOT compute prices.
 * NAV and share price MUST come from the server's trading price domain.
 * Null values remain null — the UI layer must display "—" for nulls.
 * 
 * @param serverData - Server-resolved fund pricing data
 * @returns Formatted fund display result preserving nulls
 */
export function formatFundFromServer(serverData: ServerResolvedFundData): FundDisplayResult {
  return {
    type: 'fund',
    nav: serverData.nav,
    sharePrice: serverData.sharePrice,
    priceChange24h: serverData.priceChange24h,
    aum: serverData.aum,
    expenseRatio: serverData.expenseRatio,
    priceDomain: serverData.priceDomain,
    source: 'server_resolved',
  };
}

/**
 * @deprecated DO NOT USE - This function violates the "Funds are policy layers" invariant.
 * Use formatFundFromServer with server-resolved trading-domain data instead.
 * 
 * This function exists only as a placeholder during migration and will throw
 * if called to prevent accidental price invention.
 */
export function priceFund(_ctx: FundContext): never {
  throw new Error(
    'INVARIANT VIOLATION: priceFund() is deprecated. ' +
    'Funds are policy layers, not pricing engines. ' +
    'Use formatFundFromServer() with server-resolved trading-domain data.'
  );
}

function createPassthroughWeight(source: string): WeightOutput {
  return {
    weight: 1.0,
    breakdown: { source, priceDomain: 'TRADING', computed: false },
    confidence: 1.0,
  };
}
