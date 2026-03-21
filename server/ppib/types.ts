/**
 * P.P.I.B. - Panel Profits Intelligence Bureau
 * 
 * CORE PRINCIPLES (LOCKED):
 * - News does NOT move prices
 * - News does NOT execute trades
 * - News only provides context, asymmetry, and memory
 * - All effects are indirect via Event Engine and NPC decision context
 */

export type SourceType = 'institutional' | 'indie' | 'foreign' | 'long_tail' | 'corporate' | 'entertainment';
export type SourceReliability = 'verified' | 'trusted' | 'unverified' | 'suspect';
export type PollingTier = 'high_priority' | 'standard' | 'long_tail';
export type FeedType = 'rss' | 'atom' | 'json_api' | 'scrape';

export type TemporalCertainty = 'rumor' | 'announced' | 'confirmed' | 'in_production' | 'completed' | 'cancelled' | 'delayed';
export type CascadePotential = 'isolated' | 'phase_trigger' | 'market_mover';
export type ControversyType = 'creative' | 'political' | 'legal' | 'financial' | 'ethical' | 'none';
export type ResolutionPattern = 'fades' | 'escalates' | 'cultifies' | 'rehabilitates' | 'unknown';
export type CascadePhase = 'forming' | 'active' | 'peaked' | 'decaying' | 'resolved';

export type EventType = 
  | 'film_announcement'
  | 'tv_announcement'
  | 'casting'
  | 'new_series'
  | 'series_cancelled'
  | 'publishing_deal'
  | 'award'
  | 'controversy'
  | 'distribution_change'
  | 'reprint_announcement'
  | 'creator_news'
  | 'corporate'
  | 'convention'
  | 'auction_result'
  | 'other';

export interface RawStoryInput {
  sourceId: string;
  sourceName: string;
  sourceUrl: string;
  headline: string;
  summary?: string;
  fullText?: string;
  publishedAt: Date;
  language?: string;
  regions?: string[];
}

export interface NormalizedStory {
  id?: string;
  sourceId: string;
  sourceName: string;
  sourceUrl: string;
  headline: string;
  normalizedSummary?: string;
  fullTextReference?: string;
  publishedAt: Date;
  ingestedAt: Date;
  language: string;
  regions: string[];
  eventType?: EventType;
  eventSubtype?: string;
  sentimentPolarity?: number;
  affectedTickers: string[];
  winnerTickers: string[];
  loserTickers: string[];
  uncertaintyZoneTickers: string[];
  controversyType: ControversyType;
  controversySeverity?: number;
  historicalResolutionPattern?: ResolutionPattern;
  temporalCertainty: TemporalCertainty;
  announcementDeadline?: Date;
  cascadePotential: CascadePotential;
  cascadeClusterId?: string;
  confidenceScore: number;
  isProcessed: boolean;
}

export interface SourceConfig {
  id?: string;
  name: string;
  url: string;
  feedUrl?: string;
  feedType?: FeedType;
  sourceType: SourceType;
  category?: string;
  region?: string;
  language?: string;
  pollingTier?: PollingTier;
  pollingIntervalMinutes?: number;
}

export interface IngestionResult {
  sourceId: string;
  sourceName: string;
  storiesIngested: number;
  storiesSkipped: number;
  errors: string[];
  duration: number;
}

export interface EntityMention {
  entityType: 'publisher' | 'creator' | 'character' | 'franchise' | 'asset';
  entityName: string;
  entityTicker?: string;
  mentionType: 'primary' | 'secondary' | 'mentioned';
  sentimentImpact?: number;
  matchConfidence: number;
}

export const POLLING_INTERVALS: Record<PollingTier, number> = {
  high_priority: 15,
  standard: 60,
  long_tail: 360,
};

export const EVENT_TYPE_KEYWORDS: Record<EventType, string[]> = {
  film_announcement: ['movie', 'film', 'theatrical', 'cinema', 'box office', 'mcu', 'dceu'],
  tv_announcement: ['series', 'show', 'streaming', 'netflix', 'disney+', 'hbo', 'amazon'],
  casting: ['cast', 'starring', 'plays', 'role', 'actor', 'actress', 'portray'],
  new_series: ['new series', 'debut', 'launch', 'premiere', 'first issue', '#1'],
  series_cancelled: ['cancelled', 'ends', 'final issue', 'concludes', 'axed'],
  publishing_deal: ['signing', 'deal', 'exclusive', 'contract', 'imprint'],
  award: ['eisner', 'harvey', 'award', 'wins', 'nominated', 'best'],
  controversy: ['controversy', 'backlash', 'fired', 'accused', 'allegations'],
  distribution_change: ['distribution', 'distributor', 'diamond', 'lunar', 'prh'],
  reprint_announcement: ['reprint', 'facsimile', 'collected', 'omnibus', 'treasury'],
  creator_news: ['creator', 'writer', 'artist', 'leaves', 'joins', 'exclusive'],
  corporate: ['merger', 'acquisition', 'earnings', 'layoffs', 'restructure'],
  convention: ['sdcc', 'nycc', 'comic-con', 'wondercon', 'convention', 'panel'],
  auction_result: ['auction', 'sold', 'heritage', 'comicconnect', 'cgc'],
  other: [],
};
