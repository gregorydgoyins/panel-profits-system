/**
 * P.P.I.B. INGESTION ENGINE
 * 
 * Multi-source ingestion pipeline with tiered polling.
 * Supports RSS, Atom, JSON APIs, and rate-limited scraping.
 * 
 * CRITICAL: This system NEVER moves prices directly.
 */

import Parser from 'rss-parser';
import { Pool } from 'pg';
import { 
  SourceConfig, 
  RawStoryInput, 
  IngestionResult, 
  PollingTier,
  POLLING_INTERVALS 
} from './types.js';
import { COMIC_NEWS_SOURCES, getSourcesByTier } from './sources.js';

const parser = new Parser({
  timeout: 10000,
  maxRedirects: 3,
  headers: {
    'User-Agent': 'PanelProfits-PPIB/1.0 (Comic News Intelligence)',
  },
});

export class IngestionEngine {
  private pool: Pool;
  private isRunning: boolean = false;
  private pollingTimers: Map<string, NodeJS.Timeout> = new Map();

  constructor(databaseUrl: string) {
    process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
    this.pool = new Pool({
      connectionString: databaseUrl,
      ssl: { rejectUnauthorized: false },
    });
  }

  async initialize(): Promise<void> {
    await this.ensureSourcesRegistered();
    console.log('[PPIB] Ingestion engine initialized');
  }

  async ensureSourcesRegistered(): Promise<void> {
    const client = await this.pool.connect();
    try {
      for (const source of COMIC_NEWS_SOURCES) {
        const existing = await client.query(
          'SELECT id FROM ppib_sources WHERE url = $1',
          [source.url]
        );

        if (existing.rows.length === 0) {
          await client.query(
            `INSERT INTO ppib_sources 
             (name, url, feed_url, feed_type, source_type, category, region, language, polling_tier, polling_interval_minutes)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
            [
              source.name,
              source.url,
              source.feedUrl || null,
              source.feedType || null,
              source.sourceType,
              source.category || null,
              source.region || 'USA',
              source.language || 'en',
              source.pollingTier || 'standard',
              source.pollingIntervalMinutes || POLLING_INTERVALS[source.pollingTier || 'standard'],
            ]
          );
          console.log(`[PPIB] Registered source: ${source.name}`);
        }
      }
    } finally {
      client.release();
    }
  }

  async ingestFromRss(sourceId: string, feedUrl: string, sourceName: string): Promise<IngestionResult> {
    const startTime = Date.now();
    const result: IngestionResult = {
      sourceId,
      sourceName,
      storiesIngested: 0,
      storiesSkipped: 0,
      errors: [],
      duration: 0,
    };

    try {
      const feed = await parser.parseURL(feedUrl);
      const client = await this.pool.connect();

      try {
        for (const item of feed.items) {
          if (!item.title || !item.pubDate) {
            result.storiesSkipped++;
            continue;
          }

          const existingStory = await client.query(
            'SELECT id FROM ppib_stories WHERE source_id = $1 AND headline = $2',
            [sourceId, item.title]
          );

          if (existingStory.rows.length > 0) {
            result.storiesSkipped++;
            continue;
          }

          const publishedAt = new Date(item.pubDate);
          if (isNaN(publishedAt.getTime())) {
            result.storiesSkipped++;
            continue;
          }

          await client.query(
            `INSERT INTO ppib_stories 
             (source_id, source_name, source_url, headline, normalized_summary, published_at, language, is_processed)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [
              sourceId,
              sourceName,
              item.link || null,
              item.title,
              item.contentSnippet || item.content || null,
              publishedAt,
              'en',
              false,
            ]
          );

          result.storiesIngested++;
        }

        await client.query(
          'UPDATE ppib_sources SET last_polled_at = NOW(), last_success_at = NOW(), consecutive_failures = 0 WHERE id = $1',
          [sourceId]
        );
      } finally {
        client.release();
      }
    } catch (error) {
      result.errors.push(error instanceof Error ? error.message : String(error));
      
      const client = await this.pool.connect();
      try {
        await client.query(
          'UPDATE ppib_sources SET last_polled_at = NOW(), consecutive_failures = consecutive_failures + 1 WHERE id = $1',
          [sourceId]
        );
      } finally {
        client.release();
      }
    }

    result.duration = Date.now() - startTime;
    return result;
  }

  async ingestAllSources(): Promise<IngestionResult[]> {
    const client = await this.pool.connect();
    const results: IngestionResult[] = [];

    try {
      const sources = await client.query(
        'SELECT id, name, feed_url, feed_type FROM ppib_sources WHERE is_active = true AND feed_url IS NOT NULL'
      );

      for (const source of sources.rows) {
        if (source.feed_type === 'rss' || source.feed_type === 'atom') {
          const result = await this.ingestFromRss(source.id, source.feed_url, source.name);
          results.push(result);
          console.log(`[PPIB] ${source.name}: ${result.storiesIngested} new, ${result.storiesSkipped} skipped`);
        }
      }
    } finally {
      client.release();
    }

    return results;
  }

  async ingestByTier(tier: PollingTier): Promise<IngestionResult[]> {
    const client = await this.pool.connect();
    const results: IngestionResult[] = [];

    try {
      const sources = await client.query(
        'SELECT id, name, feed_url, feed_type FROM ppib_sources WHERE is_active = true AND feed_url IS NOT NULL AND polling_tier = $1',
        [tier]
      );

      for (const source of sources.rows) {
        if (source.feed_type === 'rss' || source.feed_type === 'atom') {
          const result = await this.ingestFromRss(source.id, source.feed_url, source.name);
          results.push(result);
        }
      }
    } finally {
      client.release();
    }

    return results;
  }

  startPolling(): void {
    if (this.isRunning) return;
    this.isRunning = true;

    const tiers: PollingTier[] = ['high_priority', 'standard', 'long_tail'];

    for (const tier of tiers) {
      const intervalMs = POLLING_INTERVALS[tier] * 60 * 1000;
      
      const timer = setInterval(async () => {
        console.log(`[PPIB] Polling ${tier} sources...`);
        await this.ingestByTier(tier);
      }, intervalMs);

      this.pollingTimers.set(tier, timer);
    }

    console.log('[PPIB] Polling started');
  }

  stopPolling(): void {
    for (const timer of this.pollingTimers.values()) {
      clearInterval(timer);
    }
    this.pollingTimers.clear();
    this.isRunning = false;
    console.log('[PPIB] Polling stopped');
  }

  async getStats(): Promise<{
    totalSources: number;
    activeSources: number;
    totalStories: number;
    unprocessedStories: number;
    recentStories: number;
  }> {
    const client = await this.pool.connect();
    try {
      const [sources, activeSourcesQ, storiesQ, unprocessedQ, recentQ] = await Promise.all([
        client.query('SELECT COUNT(*) FROM ppib_sources'),
        client.query('SELECT COUNT(*) FROM ppib_sources WHERE is_active = true'),
        client.query('SELECT COUNT(*) FROM ppib_stories'),
        client.query('SELECT COUNT(*) FROM ppib_stories WHERE is_processed = false'),
        client.query("SELECT COUNT(*) FROM ppib_stories WHERE published_at > NOW() - INTERVAL '24 hours'"),
      ]);

      return {
        totalSources: parseInt(sources.rows[0].count),
        activeSources: parseInt(activeSourcesQ.rows[0].count),
        totalStories: parseInt(storiesQ.rows[0].count),
        unprocessedStories: parseInt(unprocessedQ.rows[0].count),
        recentStories: parseInt(recentQ.rows[0].count),
      };
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    this.stopPolling();
    await this.pool.end();
  }
}

export async function createIngestionEngine(): Promise<IngestionEngine> {
  const databaseUrl = process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL;
  if (!databaseUrl) {
    throw new Error('SUPABASE_DIRECT_URL or SUPABASE_POOLER_URL not set');
  }

  const engine = new IngestionEngine(databaseUrl);
  await engine.initialize();
  return engine;
}
