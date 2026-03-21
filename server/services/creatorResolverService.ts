/**
 * Creator Resolver Service
 * 
 * CANON ALIGNMENT: Resolves creators ONLY from Supabase database.
 * NO PLACEHOLDERS - if creator unknown, returns "Creator: Unknown (not yet resolved)"
 * NO SYNTHETIC DATA - no hardcoded mappings, no fallback data sources
 * 
 * Canonical Source:
 * - creators table (124 records - Stan Lee, Jack Kirby, Steve Ditko, etc.)
 * - issue_creators table (links issues to creators via direct DB link)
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

export interface ResolvedCreator {
  id: string;
  name: string;
  role: string;
  bio?: string | null;
  birth_year?: number | null;
}

export interface CreatorResolutionResult {
  resolved: boolean;
  creators: ResolvedCreator[];
  resolution_method: 'direct_link' | 'unresolved';
  message: string;
}

/**
 * Resolve creators for a specific asset by ID
 * ONLY uses direct database links - NO synthetic fallbacks
 */
export async function resolveCreatorsForAsset(assetId: string): Promise<CreatorResolutionResult> {
  const client = getSupabase();
  if (!client) {
    return {
      resolved: false,
      creators: [],
      resolution_method: 'unresolved',
      message: 'Database not configured'
    };
  }

  // Query issue_creators for direct link to creators table
  const { data: issueCreators, error: issueError } = await client
    .from('issue_creators')
    .select(`
      role,
      creator_id,
      creators:creator_id (
        id, name, role, bio, birth_year
      )
    `)
    .eq('issue_id', assetId);

  if (!issueError && issueCreators && issueCreators.length > 0) {
    const resolvedCreators: ResolvedCreator[] = issueCreators
      .filter((ic: any) => ic.creators)
      .map((ic: any) => ({
        id: ic.creators.id,
        name: ic.creators.name,
        role: ic.role || ic.creators.role || 'creator',
        bio: ic.creators.bio,
        birth_year: ic.creators.birth_year
      }));

    if (resolvedCreators.length > 0) {
      return {
        resolved: true,
        creators: resolvedCreators,
        resolution_method: 'direct_link',
        message: `Resolved ${resolvedCreators.length} creator(s) via direct database link`
      };
    }
  }

  // No direct link found - return unresolved (NO fallbacks, NO synthetic data)
  return {
    resolved: false,
    creators: [],
    resolution_method: 'unresolved',
    message: 'Creator: Unknown (not yet resolved)'
  };
}

/**
 * Get all creators from the canonical creators table
 * ONLY uses creators table - NO fallback to other tables
 */
export async function getAllCreators(limit: number = 50): Promise<ResolvedCreator[]> {
  const client = getSupabase();
  if (!client) return [];

  const { data: creators, error } = await client
    .from('creators')
    .select('id, name, role, bio, birth_year')
    .limit(limit);

  if (error || !creators) {
    return [];
  }

  return creators.map(c => ({
    id: c.id,
    name: c.name,
    role: c.role || 'creator',
    bio: c.bio,
    birth_year: c.birth_year
  }));
}

/**
 * Search creators by name
 * ONLY uses creators table - NO fallback to other tables
 */
export async function searchCreators(query: string, limit: number = 20): Promise<ResolvedCreator[]> {
  const client = getSupabase();
  if (!client || !query) return [];

  const { data: creators, error } = await client
    .from('creators')
    .select('id, name, role, bio, birth_year')
    .ilike('name', `%${query}%`)
    .limit(limit);

  if (error || !creators) {
    return [];
  }

  return creators.map(c => ({
    id: c.id,
    name: c.name,
    role: c.role || 'creator',
    bio: c.bio,
    birth_year: c.birth_year
  }));
}

export default {
  resolveCreatorsForAsset,
  getAllCreators,
  searchCreators
};
