/**
 * Supabase Asset Service
 * 
 * CANON ALIGNMENT: Returns ONLY Hammer-validated prices from asset_current_prices (421K records).
 * NO PLACEHOLDERS - if price not in database, returns null.
 * 
 * Sources:
 * - asset_current_prices table (Hammer-validated pricing)
 * - comic_issues table (asset metadata)
 * - comic_covers table (cover images)
 * - oracle_* tables (Oracle intelligence data)
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

let supabase: SupabaseClient | null = null;

function getSupabase(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }
  if (!supabase) {
    supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  }
  return supabase;
}

export interface CanonicalAssetPrice {
  id: string;
  asset_id: string;
  current_price: number;
  bid_price: number | null;
  ask_price: number | null;
  day_change: number | null;
  day_change_percent: number | null;
  volume: number | null;
  last_trade_price: number | null;
  last_trade_time: string | null;
  market_status: string | null;
  price_source: string | null;
  volatility: number | null;
  beta: number | null;
  week_high: number | null;
  total_market_value: number | null;
  scarcity_modifier: number | null;
  updated_at: string | null;
}

export interface StreamingAssetData {
  id: string;
  asset_id: string;
  title: string | null;
  publisher: string | null;
  series_name: string | null;
  issue_number: string | null;
  current_price: number;
  day_change_percent: number | null;
  volume: number | null;
  market_status: string | null;
  price_source: string | null;
  volatility: number | null;
  cover_url: string | null;
}

export interface OracleAlert {
  id: string;
  asset_id: string;
  alert_type: string;
  severity: string;
  message: string;
  metadata: Record<string, any> | null;
  created_at: string;
  resolved_at: string | null;
}

export interface OracleConfidenceSnapshot {
  id: string;
  asset_id: string;
  grade: string | null;
  grading_company: string | null;
  confidence: number;
  source_price_id: string | null;
  captured_at: string;
}

/**
 * Get streaming assets with canonical pricing from asset_current_prices
 */
export async function getStreamingAssetsCanonical(limit: number = 50): Promise<StreamingAssetData[]> {
  const client = getSupabase();
  if (!client) return [];

  const { data: prices, error } = await client
    .from('asset_current_prices')
    .select(`
      id, asset_id, current_price, day_change_percent, volume, 
      market_status, price_source, volatility, updated_at
    `)
    .gt('current_price', 0)
    .order('updated_at', { ascending: false })
    .limit(limit);

  if (error || !prices || prices.length === 0) return [];

  // Get asset metadata from comic_issues
  const assetIds = prices.map(p => p.asset_id);
  const { data: issues } = await client
    .from('comic_issues')
    .select('id, title, publisher, series_name, issue_number')
    .in('id', assetIds);

  const issueMap = new Map(issues?.map(i => [i.id, i]) || []);

  // Get covers
  const { data: covers } = await client
    .from('comic_covers')
    .select('comic_id, cover_url')
    .in('comic_id', assetIds);

  const coverMap = new Map(covers?.map(c => [c.comic_id, c.cover_url]) || []);

  return prices.map(p => {
    const issue = issueMap.get(p.asset_id);
    return {
      id: p.id,
      asset_id: p.asset_id,
      title: issue?.title || null,
      publisher: issue?.publisher || null,
      series_name: issue?.series_name || null,
      issue_number: issue?.issue_number || null,
      current_price: p.current_price,
      day_change_percent: p.day_change_percent,
      volume: p.volume,
      market_status: p.market_status,
      price_source: p.price_source,
      volatility: p.volatility,
      cover_url: coverMap.get(p.asset_id) || null
    };
  });
}

/**
 * Get trending assets by volume or price change
 */
export async function getTrendingAssetsCanonical(
  sortBy: 'volume' | 'day_change' = 'volume',
  limit: number = 20
): Promise<StreamingAssetData[]> {
  const client = getSupabase();
  if (!client) return [];

  const orderColumn = sortBy === 'volume' ? 'volume' : 'day_change_percent';
  
  const { data: prices, error } = await client
    .from('asset_current_prices')
    .select(`
      id, asset_id, current_price, day_change_percent, volume, 
      market_status, price_source, volatility
    `)
    .gt('current_price', 0)
    .order(orderColumn, { ascending: false, nullsFirst: false })
    .limit(limit);

  if (error || !prices) return [];

  // Enrich with metadata
  const assetIds = prices.map(p => p.asset_id);
  const { data: issues } = await client
    .from('comic_issues')
    .select('id, title, publisher, series_name, issue_number')
    .in('id', assetIds);

  const issueMap = new Map(issues?.map(i => [i.id, i]) || []);

  const { data: covers } = await client
    .from('comic_covers')
    .select('comic_id, cover_url')
    .in('comic_id', assetIds);

  const coverMap = new Map(covers?.map(c => [c.comic_id, c.cover_url]) || []);

  return prices.map(p => {
    const issue = issueMap.get(p.asset_id);
    return {
      id: p.id,
      asset_id: p.asset_id,
      title: issue?.title || null,
      publisher: issue?.publisher || null,
      series_name: issue?.series_name || null,
      issue_number: issue?.issue_number || null,
      current_price: p.current_price,
      day_change_percent: p.day_change_percent,
      volume: p.volume,
      market_status: p.market_status,
      price_source: p.price_source,
      volatility: p.volatility,
      cover_url: coverMap.get(p.asset_id) || null
    };
  });
}

/**
 * Get canonical price for a specific asset
 */
export async function getAssetPriceCanonical(assetId: string): Promise<CanonicalAssetPrice | null> {
  const client = getSupabase();
  if (!client) return null;

  const { data, error } = await client
    .from('asset_current_prices')
    .select('*')
    .eq('asset_id', assetId)
    .single();

  if (error || !data) return null;
  return data as CanonicalAssetPrice;
}

/**
 * Get price history for an asset
 */
export async function getAssetPriceHistory(
  assetId: string, 
  limit: number = 30
): Promise<Array<{ date: string; price: number; grade: string | null; source: string | null }>> {
  const client = getSupabase();
  if (!client) return [];

  const { data, error } = await client
    .from('price_history')
    .select('snapshot_date, price, grade, source')
    .eq('asset_id', assetId)
    .order('snapshot_date', { ascending: false })
    .limit(limit);

  if (error || !data) return [];

  return data.map(d => ({
    date: d.snapshot_date,
    price: d.price,
    grade: d.grade,
    source: d.source
  }));
}

/**
 * Get Oracle alerts for an asset (or all recent alerts)
 */
export async function getOracleAlerts(assetId?: string, limit: number = 50): Promise<OracleAlert[]> {
  const client = getSupabase();
  if (!client) return [];

  let query = client
    .from('oracle_alerts')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (assetId) {
    query = query.eq('asset_id', assetId);
  }

  const { data, error } = await query;
  if (error || !data) return [];

  return data as OracleAlert[];
}

/**
 * Get Oracle confidence snapshots
 */
export async function getOracleConfidenceSnapshots(
  assetId?: string, 
  limit: number = 50
): Promise<OracleConfidenceSnapshot[]> {
  const client = getSupabase();
  if (!client) return [];

  let query = client
    .from('oracle_confidence_snapshots')
    .select('*')
    .order('captured_at', { ascending: false })
    .limit(limit);

  if (assetId) {
    query = query.eq('asset_id', assetId);
  }

  const { data, error } = await query;
  if (error || !data) return [];

  return data as OracleConfidenceSnapshot[];
}

/**
 * Get cover image for an asset
 */
export async function getAssetCover(assetId: string): Promise<string | null> {
  const client = getSupabase();
  if (!client) return null;

  const { data, error } = await client
    .from('comic_covers')
    .select('cover_url')
    .eq('comic_id', assetId)
    .single();

  if (error || !data) return null;
  return data.cover_url;
}

/**
 * Get covers for multiple assets
 */
export async function getAssetCovers(assetIds: string[]): Promise<Map<string, string>> {
  const client = getSupabase();
  if (!client || assetIds.length === 0) return new Map();

  const { data, error } = await client
    .from('comic_covers')
    .select('comic_id, cover_url')
    .in('comic_id', assetIds);

  if (error || !data) return new Map();

  return new Map(data.map(c => [c.comic_id, c.cover_url]));
}

/**
 * Get top movers (gainers and losers)
 */
export async function getTopMovers(limit: number = 10): Promise<{
  gainers: StreamingAssetData[];
  losers: StreamingAssetData[];
}> {
  const client = getSupabase();
  if (!client) return { gainers: [], losers: [] };

  // Get gainers
  const { data: gainersData } = await client
    .from('asset_current_prices')
    .select('id, asset_id, current_price, day_change_percent, volume, market_status, price_source, volatility')
    .gt('current_price', 0)
    .gt('day_change_percent', 0)
    .order('day_change_percent', { ascending: false })
    .limit(limit);

  // Get losers
  const { data: losersData } = await client
    .from('asset_current_prices')
    .select('id, asset_id, current_price, day_change_percent, volume, market_status, price_source, volatility')
    .gt('current_price', 0)
    .lt('day_change_percent', 0)
    .order('day_change_percent', { ascending: true })
    .limit(limit);

  const allAssetIds = [
    ...(gainersData?.map(d => d.asset_id) || []),
    ...(losersData?.map(d => d.asset_id) || [])
  ];

  const { data: issues } = await client
    .from('comic_issues')
    .select('id, title, publisher, series_name, issue_number')
    .in('id', allAssetIds);

  const issueMap = new Map(issues?.map(i => [i.id, i]) || []);

  const { data: covers } = await client
    .from('comic_covers')
    .select('comic_id, cover_url')
    .in('comic_id', allAssetIds);

  const coverMap = new Map(covers?.map(c => [c.comic_id, c.cover_url]) || []);

  const mapToAsset = (p: any): StreamingAssetData => {
    const issue = issueMap.get(p.asset_id);
    return {
      id: p.id,
      asset_id: p.asset_id,
      title: issue?.title || null,
      publisher: issue?.publisher || null,
      series_name: issue?.series_name || null,
      issue_number: issue?.issue_number || null,
      current_price: p.current_price,
      day_change_percent: p.day_change_percent,
      volume: p.volume,
      market_status: p.market_status,
      price_source: p.price_source,
      volatility: p.volatility,
      cover_url: coverMap.get(p.asset_id) || null
    };
  };

  return {
    gainers: (gainersData || []).map(mapToAsset),
    losers: (losersData || []).map(mapToAsset)
  };
}

/**
 * Get market summary statistics
 */
export async function getMarketSummary(): Promise<{
  total_assets: number;
  total_market_value: number;
  average_price: number;
  assets_up: number;
  assets_down: number;
  total_volume: number;
}> {
  const client = getSupabase();
  if (!client) {
    return {
      total_assets: 0,
      total_market_value: 0,
      average_price: 0,
      assets_up: 0,
      assets_down: 0,
      total_volume: 0
    };
  }

  // Get count aggregates
  const { count: totalCount } = await client
    .from('asset_current_prices')
    .select('*', { count: 'exact', head: true })
    .gt('current_price', 0);

  const { count: upCount } = await client
    .from('asset_current_prices')
    .select('*', { count: 'exact', head: true })
    .gt('current_price', 0)
    .gt('day_change_percent', 0);

  const { count: downCount } = await client
    .from('asset_current_prices')
    .select('*', { count: 'exact', head: true })
    .gt('current_price', 0)
    .lt('day_change_percent', 0);

  // Get sample for averages
  const { data: sample } = await client
    .from('asset_current_prices')
    .select('current_price, volume, total_market_value')
    .gt('current_price', 0)
    .limit(10000);

  const totalVolume = sample?.reduce((sum, d) => sum + (d.volume || 0), 0) || 0;
  const totalMarketValue = sample?.reduce((sum, d) => sum + (d.total_market_value || 0), 0) || 0;
  const avgPrice = sample && sample.length > 0 
    ? sample.reduce((sum, d) => sum + d.current_price, 0) / sample.length 
    : 0;

  return {
    total_assets: totalCount || 0,
    total_market_value: totalMarketValue,
    average_price: avgPrice,
    assets_up: upCount || 0,
    assets_down: downCount || 0,
    total_volume: totalVolume
  };
}

export default {
  getStreamingAssetsCanonical,
  getTrendingAssetsCanonical,
  getAssetPriceCanonical,
  getAssetPriceHistory,
  getOracleAlerts,
  getOracleConfidenceSnapshots,
  getAssetCover,
  getAssetCovers,
  getTopMovers,
  getMarketSummary
};
