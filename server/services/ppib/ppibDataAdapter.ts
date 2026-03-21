/**
 * P.P.I.B. DATA ADAPTER
 * 
 * READ-ONLY adapter for consuming PPIB news and Oracle narratives.
 * 
 * RULES:
 * - NEVER write to any tables
 * - NEVER synthesize or fallback data
 * - Empty tables = empty arrays (correct behavior)
 * - News comes from ppib_stories (ingested by PPIB)
 * - Intelligence comes from oracle_narratives (produced by Oracle)
 * 
 * TABLES READ:
 * - ppib_stories (news headlines)
 * - ppib_sources (source metadata)
 * - oracle_narratives (interpretation text)
 * - oracle_interpretations (sentiment/confidence)
 * 
 * If data is missing, the UI must render empty state.
 * This adapter never guesses or invents.
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseServiceKey) {
  throw new Error('CRITICAL: SUPABASE_SERVICE_ROLE_KEY is required for PPIB adapter.');
}

if (!supabaseUrl) {
  throw new Error('CRITICAL: SUPABASE_URL is required for PPIB adapter.');
}

const supabase: SupabaseClient = createClient(supabaseUrl, supabaseServiceKey);

console.log('✅ PPIB Data Adapter initialized (READ-ONLY)');

export interface PPIBStory {
  id: string;
  source_id: string;
  source_name: string;
  source_url: string | null;
  headline: string;
  normalized_summary: string | null;
  published_at: string;
  language: string;
  is_processed: boolean;
  created_at: string;
}

export interface PPIBSource {
  id: string;
  name: string;
  url: string;
  category: string | null;
  region: string;
  language: string;
  last_polled_at: string | null;
  is_active: boolean;
}

export interface PPIBNewsFeed {
  stories: PPIBStory[];
  totalCount: number;
  sources: number;
  latestUpdate: string | null;
}

/**
 * Get latest news stories
 * Returns empty array if no data exists (correct behavior)
 */
export async function getLatestStories(options: {
  limit?: number;
  offset?: number;
  sourceId?: string;
  hoursBack?: number;
} = {}): Promise<PPIBStory[]> {
  const { limit = 50, offset = 0, sourceId, hoursBack } = options;

  let query = supabase
    .from('ppib_stories')
    .select('*')
    .order('published_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (sourceId) {
    query = query.eq('source_id', sourceId);
  }

  if (hoursBack) {
    const cutoff = new Date(Date.now() - hoursBack * 60 * 60 * 1000).toISOString();
    query = query.gte('published_at', cutoff);
  }

  const { data, error } = await query;

  if (error) {
    console.error('[PPIB ADAPTER] Error fetching stories:', error.message);
    return [];
  }

  return data || [];
}

/**
 * Get news feed with metadata
 */
export async function getNewsFeed(options: {
  limit?: number;
  hoursBack?: number;
} = {}): Promise<PPIBNewsFeed> {
  const { limit = 50, hoursBack = 24 } = options;

  const [stories, countResult, sourcesResult, latestResult] = await Promise.all([
    getLatestStories({ limit, hoursBack }),
    supabase.from('ppib_stories').select('*', { count: 'exact', head: true }),
    supabase.from('ppib_sources').select('id', { count: 'exact', head: true }).eq('is_active', true),
    supabase.from('ppib_stories')
      .select('published_at')
      .order('published_at', { ascending: false })
      .limit(1)
  ]);

  return {
    stories,
    totalCount: countResult.count || 0,
    sources: sourcesResult.count || 0,
    latestUpdate: latestResult.data?.[0]?.published_at || null
  };
}

/**
 * Get active news sources
 */
export async function getActiveSources(): Promise<PPIBSource[]> {
  const { data, error } = await supabase
    .from('ppib_sources')
    .select('*')
    .eq('is_active', true)
    .order('name');

  if (error) {
    console.error('[PPIB ADAPTER] Error fetching sources:', error.message);
    return [];
  }

  return data || [];
}

/**
 * Search stories by headline
 */
export async function searchStories(searchTerm: string, limit: number = 20): Promise<PPIBStory[]> {
  const { data, error } = await supabase
    .from('ppib_stories')
    .select('*')
    .ilike('headline', `%${searchTerm}%`)
    .order('published_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('[PPIB ADAPTER] Error searching stories:', error.message);
    return [];
  }

  return data || [];
}

/**
 * Get PPIB health summary
 */
export async function getPPIBSummary(): Promise<{
  totalStories: number;
  storiesLast24h: number;
  activeSources: number;
  latestStory: string | null;
}> {
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const [totalCount, recentCount, sourcesCount, latest] = await Promise.all([
    supabase.from('ppib_stories').select('*', { count: 'exact', head: true }),
    supabase.from('ppib_stories').select('*', { count: 'exact', head: true }).gte('published_at', yesterday),
    supabase.from('ppib_sources').select('*', { count: 'exact', head: true }).eq('is_active', true),
    supabase.from('ppib_stories')
      .select('published_at')
      .order('published_at', { ascending: false })
      .limit(1)
  ]);

  return {
    totalStories: totalCount.count || 0,
    storiesLast24h: recentCount.count || 0,
    activeSources: sourcesCount.count || 0,
    latestStory: latest.data?.[0]?.published_at || null
  };
}

export const ppibDataAdapter = {
  getLatestStories,
  getNewsFeed,
  getActiveSources,
  searchStories,
  getPPIBSummary
};
