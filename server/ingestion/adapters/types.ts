import { CoverCandidate, SourceDefinition } from '../types.js';

export type AdapterType =
  | 'internet-archive'
  | 'open-library'
  | 'pricecharting'
  | 'marvel-cdn'
  | 'wiki-commons'
  | 'comic-book-plus'
  | 'loc-api'
  | 'dpla-api'
  | 'html-scraper'
  | 'cdn-pattern'
  | 'supabase-table'
  | 'generic-api'
  | 'gocollect'
  | 'league-of-comic-geeks'
  | 'grand-comics-db'
  | 'comic-book-realm'
  | 'mycomicshop'
  | 'comics-price-guide'
  | 'anilist'
  | 'jikan'
  | 'cover-browser'
  | 'heritage-auctions'
  | 'quality-comix';

export interface SourceConfig {
  id: string;
  name: string;
  adapter: AdapterType;
  baseUrl: string;
  priority: number;
  rateLimit: number;
  enabled: boolean;
  category: string;
  config: Record<string, any>;
}

export interface SourceAdapter {
  discover(config: SourceConfig, batchSize: number): Promise<CoverCandidate[]>;
}

export function configToDefinition(cfg: SourceConfig): SourceDefinition {
  return {
    id: cfg.id,
    name: cfg.name,
    type: cfg.adapter,
    baseUrl: cfg.baseUrl,
    enabled: cfg.enabled,
    priority: cfg.priority,
    config: { ...cfg.config, rateLimit: cfg.rateLimit },
  };
}
