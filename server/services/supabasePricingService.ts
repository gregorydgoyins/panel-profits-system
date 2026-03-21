/**
 * SUPABASE PRICING SERVICE
 * 
 * Queries price_history (433k+ records) from Supabase - THE canonical pricing source.
 * Applies WAV÷100=TSP transformation at read time.
 * 
 * RULES:
 * - MUST use SUPABASE_SERVICE_ROLE_KEY (never anon)
 * - Returns 503 if no verified pricing data available
 * - Zero demo/placeholder fallbacks
 * - price_history contains WAV values from PriceCharting
 * 
 * TABLE STRUCTURE (verified):
 * - id: string (UUID or formatted ID)
 * - asset_id: string | null
 * - grade: string (e.g., "9.8", "4.0")
 * - price: number (WAV - Whole Asset Value)
 * - source: string (e.g., "pricecharting_html")
 * - snapshot_date: string
 * - metadata: { title, series, issue, source_url, last_sale, chart_data, sales_count }
 * - created_at: string
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseServiceKey) {
  throw new Error('CRITICAL: SUPABASE_SERVICE_ROLE_KEY is required. Anon key not permitted for pricing operations.');
}

if (!supabaseUrl) {
  throw new Error('CRITICAL: SUPABASE_URL or VITE_SUPABASE_URL is required.');
}

const supabase: SupabaseClient = createClient(supabaseUrl, supabaseServiceKey);

console.log('✅ Supabase Pricing Service initialized with SERVICE_ROLE_KEY');

export interface PriceHistoryRecord {
  id: string;
  asset_id: string | null;
  grade: string;
  price: number;
  source: string;
  snapshot_date: string;
  metadata: {
    title?: string;
    series?: string;
    issue?: string;
    source_url?: string;
    last_sale?: number | null;
    chart_data?: any;
    sales_count?: number | null;
  };
  created_at: string;
}

export interface TradedSharePrice {
  id: string;
  assetId: string | null;
  grade: string;
  wav: number;
  tsp: number;
  source: string;
  title: string;
  sourceUrl?: string;
  snapshotDate: Date;
}

export interface AssetCurrentPrice {
  asset_id: string;
  current_price: number;
  price_source: string;
  last_updated: string;
}

/**
 * Convert WAV (Whole Asset Value) to TSP (Traded Share Price)
 * Canonical formula: TSP = WAV / 100
 */
function wavToTsp(wav: number): number {
  return wav / 100;
}

/**
 * Format price with full decimals (user preference: $121.50 not $121.5)
 */
function formatPrice(price: number): string {
  return price.toFixed(2);
}

/**
 * Convert a PriceHistoryRecord to TradedSharePrice
 */
function recordToTsp(record: PriceHistoryRecord): TradedSharePrice {
  return {
    id: record.id,
    assetId: record.asset_id,
    grade: record.grade,
    wav: record.price,
    tsp: wavToTsp(record.price),
    source: record.source,
    title: record.metadata?.title || 'Unknown',
    sourceUrl: record.metadata?.source_url,
    snapshotDate: new Date(record.snapshot_date)
  };
}

/**
 * Get latest prices (most recent snapshot) - paginated
 */
export async function getLatestPrices(options: { 
  limit?: number; 
  offset?: number;
  minPrice?: number;
}): Promise<TradedSharePrice[]> {
  const { limit = 100, offset = 0, minPrice = 0 } = options;

  let query = supabase
    .from('price_history')
    .select('*')
    .gt('price', minPrice)
    .order('snapshot_date', { ascending: false })
    .range(offset, offset + limit - 1);

  const { data, error } = await query;

  if (error) {
    console.error('[PRICING] Error fetching latest prices:', error);
    return [];
  }

  return (data || []).map((record: PriceHistoryRecord) => recordToTsp(record));
}

/**
 * Search price history by title/series
 */
export async function searchPrices(searchTerm: string, options: {
  limit?: number;
  grade?: string;
}): Promise<TradedSharePrice[]> {
  const { limit = 50, grade } = options;

  let query = supabase
    .from('price_history')
    .select('*')
    .ilike('metadata->>title', `%${searchTerm}%`)
    .order('snapshot_date', { ascending: false })
    .limit(limit);

  if (grade) {
    query = query.eq('grade', grade);
  }

  const { data, error } = await query;

  if (error) {
    console.error('[PRICING] Error searching prices:', error);
    return [];
  }

  return (data || []).map((record: PriceHistoryRecord) => recordToTsp(record));
}

/**
 * Get price by ID
 */
export async function getPriceById(id: string): Promise<TradedSharePrice | null> {
  const { data, error } = await supabase
    .from('price_history')
    .select('*')
    .eq('id', id)
    .limit(1);

  if (error) {
    console.error('[PRICING] Error fetching price by ID:', error);
    return null;
  }

  if (!data || data.length === 0) {
    return null;
  }

  return recordToTsp(data[0] as PriceHistoryRecord);
}

/**
 * Get prices for a specific asset_id
 */
export async function getPricesByAssetId(assetId: string, options: {
  grade?: string;
  limit?: number;
} = {}): Promise<TradedSharePrice[]> {
  const { grade, limit = 100 } = options;

  let query = supabase
    .from('price_history')
    .select('*')
    .eq('asset_id', assetId)
    .order('snapshot_date', { ascending: false })
    .limit(limit);

  if (grade) {
    query = query.eq('grade', grade);
  }

  const { data, error } = await query;

  if (error) {
    console.error('[PRICING] Error fetching prices by asset_id:', error);
    return [];
  }

  return (data || []).map((record: PriceHistoryRecord) => recordToTsp(record));
}

/**
 * Get market data summary from price_history
 */
export async function getMarketSummary(): Promise<{
  totalRecords: number;
  latestUpdate: Date | null;
  sources: string[];
}> {
  const { count } = await supabase
    .from('price_history')
    .select('*', { count: 'exact', head: true });

  const { data: latestData } = await supabase
    .from('price_history')
    .select('snapshot_date, source')
    .order('snapshot_date', { ascending: false })
    .limit(1);

  const { data: sourcesData } = await supabase
    .from('price_history')
    .select('source')
    .limit(1000);

  const uniqueSources = [...new Set((sourcesData || []).map((r: any) => r.source))];

  return {
    totalRecords: count || 0,
    latestUpdate: latestData?.[0]?.snapshot_date ? new Date(latestData[0].snapshot_date) : null,
    sources: uniqueSources
  };
}

/**
 * Query asset_current_prices table for real-time pricing
 */
export async function getAssetCurrentPrices(limit: number = 100): Promise<AssetCurrentPrice[]> {
  const { data, error } = await supabase
    .from('asset_current_prices')
    .select('*')
    .not('price_source', 'is', null)
    .limit(limit);

  if (error) {
    console.error('[PRICING] Error fetching asset_current_prices:', error);
    return [];
  }

  return data || [];
}

/**
 * Check if pricing data exists for an asset (non-tradable enforcement)
 * Returns 503 status info if no pricing available
 */
export async function checkPricingAvailability(assetId: string): Promise<{
  available: boolean;
  reason?: string;
  statusCode: number;
}> {
  const prices = await getPricesByAssetId(assetId, { limit: 1 });

  if (prices.length === 0) {
    return {
      available: false,
      reason: 'No verified pricing data available for this asset',
      statusCode: 503
    };
  }

  return {
    available: true,
    statusCode: 200
  };
}

/**
 * Get distinct grades available in price_history
 */
export async function getAvailableGrades(): Promise<string[]> {
  const { data, error } = await supabase
    .from('price_history')
    .select('grade')
    .limit(10000);

  if (error) {
    console.error('[PRICING] Error fetching grades:', error);
    return [];
  }

  return [...new Set((data || []).map((r: any) => r.grade))].sort();
}

export const supabasePricingService = {
  getLatestPrices,
  searchPrices,
  getPriceById,
  getPricesByAssetId,
  getMarketSummary,
  getAssetCurrentPrices,
  checkPricingAvailability,
  getAvailableGrades,
  wavToTsp,
  formatPrice
};
