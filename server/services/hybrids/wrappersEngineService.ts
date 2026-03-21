/**
 * WRAPPERS ENGINE SERVICE
 * Phase 4: Hybrids & Wrappers
 * 
 * Wrappers change ACCESS, not risk economics.
 * 
 * ETNs: Unsecured debt tracking underlying strategy. Issuer credit risk applies.
 * ADRs/GDRs: Foreign exposure wrappers with FX risk.
 * SPVs: Securitization access, bankruptcy-remote, governance-heavy.
 */

import { v4 as uuidv4 } from 'uuid';

export type WrapperType = 
  | 'ETN'       // Exchange-Traded Note
  | 'ADR'       // American Depositary Receipt
  | 'GDR'       // Global Depositary Receipt
  | 'SPV';      // Special Purpose Vehicle

export type WrapperState = 
  | 'ACTIVE'
  | 'SUSPENDED'    // Trading halted
  | 'DEFAULTED'    // Issuer default (ETN)
  | 'LIQUIDATED'   // SPV wound down
  | 'DELISTED';    // Removed from exchange

export interface ETN {
  id: string;
  type: 'ETN';
  issuerId: string;
  issuerName: string;
  issuerCreditRating: string;
  
  underlyingStrategyId: string;
  underlyingStrategyName: string;
  
  notional: number;
  indicativeValue: number;      // Tracking value
  tradingPrice: number;         // Market price (can deviate)
  premium: number;              // premium over indicative value
  
  maturityDate: Date;
  issueDate: Date;
  
  trackingError: number;        // Annual tracking error
  expenseRatio: number;
  
  state: WrapperState;
  
  issuerDefaultProbability: number;
  issuerSpread: number;         // Credit spread over risk-free
  
  createdAt: Date;
  updatedAt: Date;
}

export interface ADR {
  id: string;
  type: 'ADR' | 'GDR';
  
  depositaryBankId: string;
  depositaryBankName: string;
  
  underlyingEquityId: string;
  underlyingEquitySymbol: string;
  underlyingCountry: string;
  underlyingCurrency: string;
  
  ratio: number;                // ADR shares per underlying share
  
  underlyingPrice: number;      // In local currency
  fxRate: number;               // Local currency per USD
  theoreticalPrice: number;     // underlyingPrice * ratio / fxRate
  tradingPrice: number;         // Market price
  premium: number;              // Premium over theoretical
  
  fxVolatility: number;
  
  state: WrapperState;
  
  depositaryFee: number;        // Annual fee
  dividendWithholdingRate: number;
  
  createdAt: Date;
  updatedAt: Date;
}

export interface SPV {
  id: string;
  type: 'SPV';
  
  sponsorId: string;
  sponsorName: string;
  
  purpose: string;
  
  totalAssets: number;
  totalLiabilities: number;
  nav: number;
  
  isBankruptcyRemote: boolean;
  governanceScore: number;      // 0-100
  
  underlyingPoolId?: string;    // Link to securitization pool
  
  state: WrapperState;
  
  adminFee: number;
  trusteeFee: number;
  
  waterfallRules: string[];
  
  createdAt: Date;
  updatedAt: Date;
  liquidatedAt?: Date;
}

export type Wrapper = ETN | ADR | SPV;

export interface ETNParams {
  issuerId: string;
  issuerName: string;
  issuerCreditRating: string;
  underlyingStrategyId: string;
  underlyingStrategyName: string;
  notional: number;
  maturityYears: number;
  expenseRatio?: number;
  issuerSpread?: number;
}

export interface ADRParams {
  type: 'ADR' | 'GDR';
  depositaryBankId: string;
  depositaryBankName: string;
  underlyingEquityId: string;
  underlyingEquitySymbol: string;
  underlyingCountry: string;
  underlyingCurrency: string;
  ratio: number;
  underlyingPrice: number;
  fxRate: number;
  fxVolatility?: number;
  dividendWithholdingRate?: number;
}

export interface SPVParams {
  sponsorId: string;
  sponsorName: string;
  purpose: string;
  totalAssets: number;
  totalLiabilities: number;
  isBankruptcyRemote?: boolean;
  governanceScore?: number;
  underlyingPoolId?: string;
  waterfallRules?: string[];
}

interface EventLogEntry {
  timestamp: Date;
  event: string;
  details: Record<string, any>;
}

const wrappers = new Map<string, Wrapper>();
const eventLog: EventLogEntry[] = [];

function logEvent(wrapperId: string, event: string, details: Record<string, any> = {}): void {
  eventLog.push({
    timestamp: new Date(),
    event,
    details: { wrapperId, ...details }
  });
}

function ratingToDefaultProb(rating: string): number {
  const ratings: Record<string, number> = {
    'AAA': 0.0001, 'AA+': 0.0002, 'AA': 0.0003, 'AA-': 0.0005,
    'A+': 0.001, 'A': 0.002, 'A-': 0.003,
    'BBB+': 0.005, 'BBB': 0.01, 'BBB-': 0.02,
    'BB+': 0.03, 'BB': 0.05, 'BB-': 0.08,
    'B+': 0.10, 'B': 0.15, 'B-': 0.20,
    'CCC': 0.30, 'CC': 0.50, 'C': 0.70, 'D': 1.0
  };
  return ratings[rating] ?? 0.05;
}

export function createETN(params: ETNParams): ETN {
  const id = `ETN-${uuidv4().slice(0, 8).toUpperCase()}`;
  const now = new Date();
  
  const maturityDate = new Date(now);
  maturityDate.setFullYear(maturityDate.getFullYear() + params.maturityYears);
  
  const expenseRatio = params.expenseRatio ?? 0.0085;
  const issuerSpread = params.issuerSpread ?? 0.02;
  const defaultProb = ratingToDefaultProb(params.issuerCreditRating);
  
  const etn: ETN = {
    id,
    type: 'ETN',
    issuerId: params.issuerId,
    issuerName: params.issuerName,
    issuerCreditRating: params.issuerCreditRating,
    
    underlyingStrategyId: params.underlyingStrategyId,
    underlyingStrategyName: params.underlyingStrategyName,
    
    notional: params.notional,
    indicativeValue: params.notional,
    tradingPrice: params.notional,
    premium: 0,
    
    maturityDate,
    issueDate: now,
    
    trackingError: 0.005,
    expenseRatio,
    
    state: 'ACTIVE',
    
    issuerDefaultProbability: defaultProb,
    issuerSpread,
    
    createdAt: now,
    updatedAt: now
  };
  
  wrappers.set(id, etn);
  logEvent(id, 'ETN_CREATED', { issuer: params.issuerName, rating: params.issuerCreditRating });
  
  return etn;
}

export function createADR(params: ADRParams): ADR {
  const id = `${params.type}-${uuidv4().slice(0, 8).toUpperCase()}`;
  const now = new Date();
  
  const theoreticalPrice = (params.underlyingPrice * params.ratio) / params.fxRate;
  const fxVolatility = params.fxVolatility ?? 0.15;
  const dividendWithholdingRate = params.dividendWithholdingRate ?? 0.15;
  
  const adr: ADR = {
    id,
    type: params.type,
    
    depositaryBankId: params.depositaryBankId,
    depositaryBankName: params.depositaryBankName,
    
    underlyingEquityId: params.underlyingEquityId,
    underlyingEquitySymbol: params.underlyingEquitySymbol,
    underlyingCountry: params.underlyingCountry,
    underlyingCurrency: params.underlyingCurrency,
    
    ratio: params.ratio,
    
    underlyingPrice: params.underlyingPrice,
    fxRate: params.fxRate,
    theoreticalPrice,
    tradingPrice: theoreticalPrice,
    premium: 0,
    
    fxVolatility,
    
    state: 'ACTIVE',
    
    depositaryFee: 0.02,
    dividendWithholdingRate,
    
    createdAt: now,
    updatedAt: now
  };
  
  wrappers.set(id, adr);
  logEvent(id, 'ADR_CREATED', { country: params.underlyingCountry, currency: params.underlyingCurrency });
  
  return adr;
}

export function createSPV(params: SPVParams): SPV {
  const id = `SPV-${uuidv4().slice(0, 8).toUpperCase()}`;
  const now = new Date();
  
  const isBankruptcyRemote = params.isBankruptcyRemote ?? true;
  const governanceScore = params.governanceScore ?? 80;
  
  const spv: SPV = {
    id,
    type: 'SPV',
    
    sponsorId: params.sponsorId,
    sponsorName: params.sponsorName,
    
    purpose: params.purpose,
    
    totalAssets: params.totalAssets,
    totalLiabilities: params.totalLiabilities,
    nav: params.totalAssets - params.totalLiabilities,
    
    isBankruptcyRemote,
    governanceScore,
    
    underlyingPoolId: params.underlyingPoolId,
    
    state: 'ACTIVE',
    
    adminFee: 0.001,
    trusteeFee: 0.0005,
    
    waterfallRules: params.waterfallRules ?? [
      'Senior Interest → Senior Principal',
      'Mezzanine Interest → Mezzanine Principal',
      'Equity Residual'
    ],
    
    createdAt: now,
    updatedAt: now
  };
  
  wrappers.set(id, spv);
  logEvent(id, 'SPV_CREATED', { purpose: params.purpose, bankruptcyRemote: isBankruptcyRemote });
  
  return spv;
}

export function getWrapperById(id: string): Wrapper | null {
  return wrappers.get(id) || null;
}

export function getAllWrappers(): Wrapper[] {
  return Array.from(wrappers.values());
}

export function getActiveWrappers(): Wrapper[] {
  return getAllWrappers().filter(w => w.state === 'ACTIVE');
}

export function getETNs(): ETN[] {
  return getAllWrappers().filter((w): w is ETN => w.type === 'ETN');
}

export function getADRs(): ADR[] {
  return getAllWrappers().filter((w): w is ADR => w.type === 'ADR' || w.type === 'GDR');
}

export function getSPVs(): SPV[] {
  return getAllWrappers().filter((w): w is SPV => w.type === 'SPV');
}

export function updateETNIndicativeValue(etnId: string, newValue: number): ETN | null {
  const wrapper = wrappers.get(etnId);
  if (!wrapper || wrapper.type !== 'ETN' || wrapper.state !== 'ACTIVE') return null;
  
  const etn = wrapper as ETN;
  etn.indicativeValue = newValue;
  etn.premium = (etn.tradingPrice - newValue) / newValue;
  etn.updatedAt = new Date();
  
  logEvent(etnId, 'ETN_VALUE_UPDATED', { indicativeValue: newValue, premium: etn.premium });
  
  return etn;
}

export function updateETNTradingPrice(etnId: string, newPrice: number): ETN | null {
  const wrapper = wrappers.get(etnId);
  if (!wrapper || wrapper.type !== 'ETN' || wrapper.state !== 'ACTIVE') return null;
  
  const etn = wrapper as ETN;
  etn.tradingPrice = newPrice;
  etn.premium = (newPrice - etn.indicativeValue) / etn.indicativeValue;
  etn.updatedAt = new Date();
  
  logEvent(etnId, 'ETN_PRICE_UPDATED', { tradingPrice: newPrice, premium: etn.premium });
  
  return etn;
}

export function triggerETNIssuerDefault(etnId: string): { lossAmount: number } | null {
  const wrapper = wrappers.get(etnId);
  if (!wrapper || wrapper.type !== 'ETN' || wrapper.state !== 'ACTIVE') return null;
  
  const etn = wrapper as ETN;
  const lossAmount = etn.indicativeValue;
  
  etn.state = 'DEFAULTED';
  etn.indicativeValue = 0;
  etn.tradingPrice = 0;
  etn.updatedAt = new Date();
  
  logEvent(etnId, 'ETN_ISSUER_DEFAULT', { lossAmount });
  
  return { lossAmount };
}

export function updateADRPrices(
  adrId: string, 
  underlyingPrice: number, 
  fxRate: number
): ADR | null {
  const wrapper = wrappers.get(adrId);
  if (!wrapper || (wrapper.type !== 'ADR' && wrapper.type !== 'GDR') || wrapper.state !== 'ACTIVE') return null;
  
  const adr = wrapper as ADR;
  adr.underlyingPrice = underlyingPrice;
  adr.fxRate = fxRate;
  adr.theoreticalPrice = (underlyingPrice * adr.ratio) / fxRate;
  adr.premium = (adr.tradingPrice - adr.theoreticalPrice) / adr.theoreticalPrice;
  adr.updatedAt = new Date();
  
  logEvent(adrId, 'ADR_PRICES_UPDATED', { 
    underlyingPrice, 
    fxRate, 
    theoreticalPrice: adr.theoreticalPrice,
    premium: adr.premium
  });
  
  return adr;
}

export function updateADRTradingPrice(adrId: string, newPrice: number): ADR | null {
  const wrapper = wrappers.get(adrId);
  if (!wrapper || (wrapper.type !== 'ADR' && wrapper.type !== 'GDR') || wrapper.state !== 'ACTIVE') return null;
  
  const adr = wrapper as ADR;
  adr.tradingPrice = newPrice;
  adr.premium = (newPrice - adr.theoreticalPrice) / adr.theoreticalPrice;
  adr.updatedAt = new Date();
  
  return adr;
}

export function updateSPVNav(spvId: string, assets: number, liabilities: number): SPV | null {
  const wrapper = wrappers.get(spvId);
  if (!wrapper || wrapper.type !== 'SPV' || wrapper.state !== 'ACTIVE') return null;
  
  const spv = wrapper as SPV;
  spv.totalAssets = assets;
  spv.totalLiabilities = liabilities;
  spv.nav = assets - liabilities;
  spv.updatedAt = new Date();
  
  logEvent(spvId, 'SPV_NAV_UPDATED', { assets, liabilities, nav: spv.nav });
  
  return spv;
}

export function liquidateSPV(spvId: string): { finalNav: number; distributed: number } | null {
  const wrapper = wrappers.get(spvId);
  if (!wrapper || wrapper.type !== 'SPV' || wrapper.state !== 'ACTIVE') return null;
  
  const spv = wrapper as SPV;
  const finalNav = spv.nav;
  const fees = spv.totalAssets * (spv.adminFee + spv.trusteeFee);
  const distributed = Math.max(0, finalNav - fees);
  
  spv.state = 'LIQUIDATED';
  spv.liquidatedAt = new Date();
  spv.updatedAt = new Date();
  
  logEvent(spvId, 'SPV_LIQUIDATED', { finalNav, fees, distributed });
  
  return { finalNav, distributed };
}

export function suspendWrapper(wrapperId: string): boolean {
  const wrapper = wrappers.get(wrapperId);
  if (!wrapper || wrapper.state !== 'ACTIVE') return false;
  
  wrapper.state = 'SUSPENDED';
  wrapper.updatedAt = new Date();
  
  logEvent(wrapperId, 'SUSPENDED', { type: wrapper.type });
  
  return true;
}

export function resumeWrapper(wrapperId: string): boolean {
  const wrapper = wrappers.get(wrapperId);
  if (!wrapper || wrapper.state !== 'SUSPENDED') return false;
  
  wrapper.state = 'ACTIVE';
  wrapper.updatedAt = new Date();
  
  logEvent(wrapperId, 'RESUMED', { type: wrapper.type });
  
  return true;
}

export function delistWrapper(wrapperId: string): boolean {
  const wrapper = wrappers.get(wrapperId);
  if (!wrapper) return false;
  
  wrapper.state = 'DELISTED';
  wrapper.updatedAt = new Date();
  
  logEvent(wrapperId, 'DELISTED', { type: wrapper.type });
  
  return true;
}

export function calculateFXExposure(adrId: string): { 
  dollarDelta: number; 
  fxVaR: number; 
} | null {
  const wrapper = wrappers.get(adrId);
  if (!wrapper || (wrapper.type !== 'ADR' && wrapper.type !== 'GDR')) return null;
  
  const adr = wrapper as ADR;
  
  const dollarDelta = adr.tradingPrice * (1 / adr.fxRate);
  const fxVaR = adr.tradingPrice * adr.fxVolatility * 2.33 * Math.sqrt(1/252);
  
  return { dollarDelta, fxVaR };
}

export function getEventLog(): EventLogEntry[] {
  return [...eventLog];
}

export function getWrapperEvents(wrapperId: string): EventLogEntry[] {
  return eventLog.filter(e => e.details.wrapperId === wrapperId);
}

export function getStatistics(): {
  totalWrappers: number;
  active: number;
  suspended: number;
  defaulted: number;
  liquidated: number;
  etnCount: number;
  adrCount: number;
  spvCount: number;
  totalETNNotional: number;
  totalSPVNav: number;
  averageETNPremium: number;
  averageADRPremium: number;
} {
  const allWrappers = getAllWrappers();
  const active = allWrappers.filter(w => w.state === 'ACTIVE');
  const etns = getETNs().filter(e => e.state === 'ACTIVE');
  const adrs = getADRs().filter(a => a.state === 'ACTIVE');
  const spvs = getSPVs().filter(s => s.state === 'ACTIVE');
  
  return {
    totalWrappers: allWrappers.length,
    active: active.length,
    suspended: allWrappers.filter(w => w.state === 'SUSPENDED').length,
    defaulted: allWrappers.filter(w => w.state === 'DEFAULTED').length,
    liquidated: allWrappers.filter(w => w.state === 'LIQUIDATED').length,
    etnCount: getETNs().length,
    adrCount: getADRs().length,
    spvCount: getSPVs().length,
    totalETNNotional: etns.reduce((sum, e) => sum + e.notional, 0),
    totalSPVNav: spvs.reduce((sum, s) => sum + s.nav, 0),
    averageETNPremium: etns.length > 0 
      ? etns.reduce((sum, e) => sum + e.premium, 0) / etns.length 
      : 0,
    averageADRPremium: adrs.length > 0 
      ? adrs.reduce((sum, a) => sum + a.premium, 0) / adrs.length 
      : 0
  };
}

export function resetEngine(): void {
  wrappers.clear();
  eventLog.length = 0;
}
