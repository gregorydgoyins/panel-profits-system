/**
 * NEWS → VOLATILITY TRANSLATION SERVICE
 * 
 * Makes news move markets without sensationalism.
 * 
 * CLASSIFICATION DIMENSIONS:
 * - Asset Scope: Single / Basket / Market
 * - Type: Earnings, Legal, Editorial, Death, Merger, Retcon
 * - Credibility: Tier 1 / 2 / 3
 * - Surprise: Expected / Mixed / Shock
 * - Sentiment: Positive / Neutral / Negative
 * 
 * VOLATILITY INJECTION FORMULA:
 * Δσ = BaseImpact × Credibility × Surprise × Scope × Decay(t)
 * 
 * CROSS-ASSET PROPAGATION:
 * - Same root: 100%
 * - Same character: 70%
 * - Same team: 50%
 * - Same publisher: 30%
 * - Market-wide: 15%
 * 
 * VOLATILITY DECAY:
 * - EQ, NC: 3 hours half-life
 * - OP: 1 hour half-life
 * - BD, SP: 6 hours half-life
 */

import { AssetClass } from '../ticker/tickerGrammarService';
import { LiquidityDecayEngine } from './liquidityDecayEngine';

export type NewsScope = 'single' | 'basket' | 'market';

export type NewsType = 
  | 'earnings'
  | 'legal'
  | 'editorial'
  | 'death'
  | 'merger'
  | 'retcon';

export type CredibilityTier = 1 | 2 | 3;

export type SurpriseLevel = 'expected' | 'mixed' | 'shock';

export type NewsSentiment = 'positive' | 'neutral' | 'negative';

export type PropagationRelation = 
  | 'same_root'
  | 'same_character'
  | 'same_team'
  | 'same_publisher'
  | 'market_wide';

export interface NewsClassification {
  scope: NewsScope;
  type: NewsType;
  credibility: CredibilityTier;
  surprise: SurpriseLevel;
  sentiment: NewsSentiment;
}

export interface NewsItem {
  id: string;
  headline: string;
  classification: NewsClassification;
  primaryTicker: string;
  relatedTickers: string[];
  publishedAt: Date;
  source: string;
}

export interface VolatilityInjection {
  ticker: string;
  deltaVolatility: number;
  injectedAt: Date;
  expiresAt: Date;
  newsId: string;
  propagationType: PropagationRelation | 'primary';
}

export interface PropagationTarget {
  ticker: string;
  relation: PropagationRelation;
  propagationFactor: number;
}

const BASE_IMPACT_BY_TYPE: Record<NewsType, number> = {
  earnings: 0.10,
  editorial: 0.20,
  legal: 0.35,
  death: 0.50,
  merger: 0.45,
  retcon: 0.40,
};

const CREDIBILITY_MULTIPLIERS: Record<CredibilityTier, number> = {
  1: 1.0,
  2: 0.7,
  3: 0.4,
};

const SURPRISE_MULTIPLIERS: Record<SurpriseLevel, number> = {
  expected: 0.6,
  mixed: 1.0,
  shock: 1.4,
};

const SCOPE_MULTIPLIERS: Record<NewsScope, number> = {
  single: 1.0,
  basket: 0.8,
  market: 0.5,
};

const PROPAGATION_FACTORS: Record<PropagationRelation, number> = {
  same_root: 1.00,
  same_character: 0.70,
  same_team: 0.50,
  same_publisher: 0.30,
  market_wide: 0.15,
};

const VOLATILITY_DECAY_HALF_LIVES: Record<AssetClass, number> = {
  [AssetClass.EQ]: 3,
  [AssetClass.OP]: 1,
  [AssetClass.FT]: 2,
  [AssetClass.BD]: 6,
  [AssetClass.SP]: 6,
  [AssetClass.CM]: 3,
  [AssetClass.FD]: 3,
  [AssetClass.WR]: 3,
  [AssetClass.SW]: 4,
  [AssetClass.NC]: 3,
  [AssetClass.NW]: 3,
  [AssetClass.NL]: 3,
  [AssetClass.NT]: 3,
};

const volatilityRegistry: Map<string, VolatilityInjection[]> = new Map();
const newsHistory: Map<string, NewsItem> = new Map();

export function getBaseImpact(type: NewsType): number {
  return BASE_IMPACT_BY_TYPE[type];
}

export function getCredibilityMultiplier(tier: CredibilityTier): number {
  return CREDIBILITY_MULTIPLIERS[tier];
}

export function getSurpriseMultiplier(level: SurpriseLevel): number {
  return SURPRISE_MULTIPLIERS[level];
}

export function getScopeMultiplier(scope: NewsScope): number {
  return SCOPE_MULTIPLIERS[scope];
}

export function getPropagationFactor(relation: PropagationRelation): number {
  return PROPAGATION_FACTORS[relation];
}

export function getVolatilityDecayHalfLife(assetClass: AssetClass): number {
  return VOLATILITY_DECAY_HALF_LIVES[assetClass] || 3;
}

export function calculateVolatilityDecay(
  hoursElapsed: number,
  assetClass: AssetClass
): number {
  const halfLife = VOLATILITY_DECAY_HALF_LIVES[assetClass];
  return Math.exp(-Math.LN2 * hoursElapsed / halfLife);
}

export function calculateRawVolatilityInjection(
  classification: NewsClassification
): number {
  const baseImpact = BASE_IMPACT_BY_TYPE[classification.type];
  const credibility = CREDIBILITY_MULTIPLIERS[classification.credibility];
  const surprise = SURPRISE_MULTIPLIERS[classification.surprise];
  const scope = SCOPE_MULTIPLIERS[classification.scope];
  
  return baseImpact * credibility * surprise * scope;
}

export function calculateVolatilityChange(
  classification: NewsClassification,
  hoursElapsed: number,
  assetClass: AssetClass,
  propagationFactor: number = 1.0
): number {
  const rawInjection = calculateRawVolatilityInjection(classification);
  const decay = calculateVolatilityDecay(hoursElapsed, assetClass);
  
  return rawInjection * decay * propagationFactor;
}

function generateNewsId(): string {
  return `NEWS-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

function getDefaultDecayHours(assetClass: AssetClass): number {
  return VOLATILITY_DECAY_HALF_LIVES[assetClass] * 4;
}

function parseAssetClass(ticker: string): AssetClass {
  const classCode = ticker.substring(0, 2);
  return (classCode as AssetClass) || AssetClass.EQ;
}

export function injectNews(news: Omit<NewsItem, 'id'>): {
  newsId: string;
  primaryInjection: VolatilityInjection;
  propagations: VolatilityInjection[];
} {
  const newsId = generateNewsId();
  const now = new Date();
  
  const fullNews: NewsItem = {
    ...news,
    id: newsId,
    publishedAt: news.publishedAt || now,
  };
  
  newsHistory.set(newsId, fullNews);
  
  const rawDelta = calculateRawVolatilityInjection(news.classification);
  const assetClass = parseAssetClass(news.primaryTicker);
  const decayHours = getDefaultDecayHours(assetClass);
  
  const primaryInjection: VolatilityInjection = {
    ticker: news.primaryTicker,
    deltaVolatility: rawDelta,
    injectedAt: now,
    expiresAt: new Date(now.getTime() + decayHours * 60 * 60 * 1000),
    newsId,
    propagationType: 'primary',
  };
  
  const existing = volatilityRegistry.get(news.primaryTicker) || [];
  existing.push(primaryInjection);
  volatilityRegistry.set(news.primaryTicker, existing);
  
  LiquidityDecayEngine.applyNewsAttention(
    news.primaryTicker, 
    rawDelta * 2,
    decayHours * 60
  );
  
  const propagations: VolatilityInjection[] = [];
  
  for (const relatedTicker of news.relatedTickers) {
    const relation = determineRelation(news.primaryTicker, relatedTicker);
    const propagationFactor = PROPAGATION_FACTORS[relation];
    const relatedAssetClass = parseAssetClass(relatedTicker);
    const relatedDecayHours = getDefaultDecayHours(relatedAssetClass);
    
    const propagatedDelta = rawDelta * propagationFactor;
    
    const propagatedInjection: VolatilityInjection = {
      ticker: relatedTicker,
      deltaVolatility: propagatedDelta,
      injectedAt: now,
      expiresAt: new Date(now.getTime() + relatedDecayHours * 60 * 60 * 1000),
      newsId,
      propagationType: relation,
    };
    
    const relatedExisting = volatilityRegistry.get(relatedTicker) || [];
    relatedExisting.push(propagatedInjection);
    volatilityRegistry.set(relatedTicker, relatedExisting);
    
    LiquidityDecayEngine.applyNewsAttention(
      relatedTicker,
      propagatedDelta,
      relatedDecayHours * 60
    );
    
    propagations.push(propagatedInjection);
  }
  
  return { newsId, primaryInjection, propagations };
}

function determineRelation(primaryTicker: string, relatedTicker: string): PropagationRelation {
  const primaryRoot = extractRoot(primaryTicker);
  const relatedRoot = extractRoot(relatedTicker);
  
  if (primaryRoot === relatedRoot) {
    return 'same_root';
  }
  
  if (shareCharacter(primaryTicker, relatedTicker)) {
    return 'same_character';
  }
  
  if (shareTeam(primaryTicker, relatedTicker)) {
    return 'same_team';
  }
  
  if (sharePublisher(primaryTicker, relatedTicker)) {
    return 'same_publisher';
  }
  
  return 'market_wide';
}

function extractRoot(ticker: string): string {
  const colonIndex = ticker.indexOf(':');
  if (colonIndex === -1) return ticker;
  
  const afterColon = ticker.substring(colonIndex + 1);
  const dotIndex = afterColon.indexOf('.');
  const caretIndex = afterColon.indexOf('^');
  
  let endIndex = afterColon.length;
  if (dotIndex !== -1) endIndex = Math.min(endIndex, dotIndex);
  if (caretIndex !== -1) endIndex = Math.min(endIndex, caretIndex);
  
  return afterColon.substring(0, endIndex);
}

function shareCharacter(ticker1: string, ticker2: string): boolean {
  const characters = ['SPDRM', 'BATMAN', 'SUPRM', 'WOLVR', 'THANOS'];
  for (const char of characters) {
    if (ticker1.includes(char) && ticker2.includes(char)) {
      return true;
    }
  }
  return false;
}

function shareTeam(ticker1: string, ticker2: string): boolean {
  const teams = ['AVNGR', 'XMEN', 'JLA', 'FF', 'GUARD'];
  for (const team of teams) {
    if (ticker1.includes(team) && ticker2.includes(team)) {
      return true;
    }
  }
  return false;
}

function sharePublisher(ticker1: string, ticker2: string): boolean {
  const marvelRoots = ['MRVL', 'SPDRM', 'XMEN', 'AVNGR', 'FF', 'THANOS', 'WOLVR', 'CAP', 'IRON', 'THOR', 'HULK'];
  const dcRoots = ['DC', 'BATMAN', 'SUPRM', 'JLA', 'FLASH', 'AQUA', 'WW', 'GL'];
  
  const t1Marvel = marvelRoots.some(r => ticker1.includes(r));
  const t2Marvel = marvelRoots.some(r => ticker2.includes(r));
  const t1DC = dcRoots.some(r => ticker1.includes(r));
  const t2DC = dcRoots.some(r => ticker2.includes(r));
  
  return (t1Marvel && t2Marvel) || (t1DC && t2DC);
}

export function getCurrentVolatility(
  ticker: string,
  now: Date = new Date()
): number {
  const injections = volatilityRegistry.get(ticker) || [];
  const assetClass = parseAssetClass(ticker);
  
  let totalVolatility = 0;
  
  for (const injection of injections) {
    if (now > injection.expiresAt) continue;
    
    const hoursElapsed = (now.getTime() - injection.injectedAt.getTime()) / (1000 * 60 * 60);
    const decay = calculateVolatilityDecay(hoursElapsed, assetClass);
    totalVolatility += injection.deltaVolatility * decay;
  }
  
  return totalVolatility;
}

export function getActiveInjections(ticker: string, now: Date = new Date()): VolatilityInjection[] {
  const injections = volatilityRegistry.get(ticker) || [];
  return injections.filter(i => now <= i.expiresAt);
}

export function cleanupExpiredInjections(now: Date = new Date()): number {
  let cleaned = 0;
  
  for (const [ticker, injections] of volatilityRegistry.entries()) {
    const active = injections.filter(i => now <= i.expiresAt);
    if (active.length < injections.length) {
      cleaned += injections.length - active.length;
      if (active.length === 0) {
        volatilityRegistry.delete(ticker);
      } else {
        volatilityRegistry.set(ticker, active);
      }
    }
  }
  
  return cleaned;
}

export function getNewsItem(newsId: string): NewsItem | null {
  return newsHistory.get(newsId) || null;
}

export function getRecentNews(limit: number = 20): NewsItem[] {
  const allNews = Array.from(newsHistory.values());
  return allNews
    .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime())
    .slice(0, limit);
}

export function getNewsForTicker(ticker: string): NewsItem[] {
  const injections = volatilityRegistry.get(ticker) || [];
  const newsIds = new Set(injections.map(i => i.newsId));
  
  const news: NewsItem[] = [];
  for (const newsId of newsIds) {
    const item = newsHistory.get(newsId);
    if (item) news.push(item);
  }
  
  return news.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
}

export function calculatePropagationTargets(
  primaryTicker: string,
  allTickers: string[]
): PropagationTarget[] {
  const targets: PropagationTarget[] = [];
  
  for (const ticker of allTickers) {
    if (ticker === primaryTicker) continue;
    
    const relation = determineRelation(primaryTicker, ticker);
    targets.push({
      ticker,
      relation,
      propagationFactor: PROPAGATION_FACTORS[relation],
    });
  }
  
  return targets.sort((a, b) => b.propagationFactor - a.propagationFactor);
}

export function preventDuplicateHeadlines(
  headline: string,
  windowMinutes: number = 60
): boolean {
  const now = new Date();
  const cutoff = new Date(now.getTime() - windowMinutes * 60 * 1000);
  
  for (const news of newsHistory.values()) {
    if (news.publishedAt >= cutoff && news.headline === headline) {
      return true;
    }
  }
  
  return false;
}

export function getVolatilityStats(): {
  tickersWithVolatility: number;
  totalActiveInjections: number;
  averageVolatility: number;
  newsItemCount: number;
} {
  let totalActiveInjections = 0;
  let totalVolatility = 0;
  const now = new Date();
  
  for (const [ticker, injections] of volatilityRegistry.entries()) {
    const active = injections.filter(i => now <= i.expiresAt);
    totalActiveInjections += active.length;
    totalVolatility += getCurrentVolatility(ticker, now);
  }
  
  return {
    tickersWithVolatility: volatilityRegistry.size,
    totalActiveInjections,
    averageVolatility: volatilityRegistry.size > 0 ? totalVolatility / volatilityRegistry.size : 0,
    newsItemCount: newsHistory.size,
  };
}

export function resetEngine(): void {
  volatilityRegistry.clear();
  newsHistory.clear();
}

export const NewsVolatilityService = {
  getBaseImpact,
  getCredibilityMultiplier,
  getSurpriseMultiplier,
  getScopeMultiplier,
  getPropagationFactor,
  getVolatilityDecayHalfLife,
  calculateVolatilityDecay,
  calculateRawVolatilityInjection,
  calculateVolatilityChange,
  injectNews,
  getCurrentVolatility,
  getActiveInjections,
  cleanupExpiredInjections,
  getNewsItem,
  getRecentNews,
  getNewsForTicker,
  calculatePropagationTargets,
  preventDuplicateHeadlines,
  getVolatilityStats,
  resetEngine,
  BASE_IMPACT_BY_TYPE,
  CREDIBILITY_MULTIPLIERS,
  SURPRISE_MULTIPLIERS,
  SCOPE_MULTIPLIERS,
  PROPAGATION_FACTORS,
  VOLATILITY_DECAY_HALF_LIVES,
};

export default NewsVolatilityService;
