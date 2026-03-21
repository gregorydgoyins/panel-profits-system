import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('⚠️ Supabase credentials not configured. Some features may be limited.');
}

export const supabase: SupabaseClient | null = (supabaseUrl && supabaseAnonKey)
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export function isSupabaseConfigured(): boolean {
  return supabase !== null;
}

export async function queryComicIssues(options: {
  limit?: number;
  offset?: number;
  publisherFilter?: string;
}) {
  if (!supabase) {
    console.warn('Supabase not configured, returning empty array');
    return [];
  }

  const { limit = 50, offset = 0, publisherFilter } = options;

  let query = supabase
    .from('comic_issues')
    .select('id, title, series, issue_number, current_price, cover_price, grade_value, grading_company, grade, is_key, key_category, key_reason, cover_year, publisher, cover_image_url, era')
    .not('current_price', 'is', null)
    .gt('current_price', 0)
    .range(offset, offset + limit - 1);

  if (publisherFilter) {
    query = query.ilike('publisher', `%${publisherFilter}%`);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching comic issues:', error);
    return [];
  }

  return data || [];
}

export async function queryGadgets(limit: number = 10) {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('marvel_gadgets')
    .select('id, symbol, name, description, image_url, gadget_category, tier, current_price, base_market_value, total_float')
    .not('current_price', 'is', null)
    .limit(limit);

  if (error) {
    console.error('Error fetching gadgets:', error);
    return [];
  }

  return data || [];
}

export async function queryLocations(limit: number = 10) {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('marvel_locations')
    .select('id, symbol, name, description, image_url, location_type, tier, current_price, base_market_value, total_float')
    .not('current_price', 'is', null)
    .limit(limit);

  if (error) {
    console.error('Error fetching locations:', error);
    return [];
  }

  return data || [];
}
