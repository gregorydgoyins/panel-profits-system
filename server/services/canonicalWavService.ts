/**
 * CANONICAL WAV SERVICE (MATERIALIZED)
 * 
 * Reads pre-computed WAV/TSP from canonical_comic_prices table.
 * The Canonical Price Materializer runs every 5 minutes in background services,
 * so this service just reads the results.
 * 
 * FLOW:
 * 1. Materializer reads 34k+ raw prices from price_history
 * 2. Computes WAV with 10 multipliers (era, genre, key, scarcity, float, rarity)
 * 3. Writes results to canonical_comic_prices
 * 4. This service reads from canonical_comic_prices
 * 
 * RULES:
 * - No mock data
 * - No on-the-fly calculation (materializer does that)
 * - All math is auditable via modifier columns
 * - Graded comics floor at $25 WAV
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { pool } from '../db.js';
import {
  Era,
  Genre,
  TOTAL_SHARES
} from '../../shared/pricing/wavEngine.js';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

let supabase: SupabaseClient | null = null;

if (supabaseServiceKey && supabaseUrl) {
  supabase = createClient(supabaseUrl, supabaseServiceKey);
  console.log('✅ Canonical WAV Service initialized (materialized mode)');
} else {
  console.warn('⚠️ Canonical WAV Service: Supabase not configured');
}

export interface CanonicalPriceResult {
  id: string;
  cover_id: string;
  title: string;
  issue_number: string;
  publisher: string;
  year: number | null;
  rawPrice: number;
  wav: number;
  tsp: number;
  bid: number;
  ask: number;
  spread: number;
  spread_bps: number;
  grade: string;
  isGraded: boolean;
  era: string;
  rarity_tier: string;
  is_key_issue: boolean;
  combined_multiplier: number;
  era_mult: number;
  genre_mult: number;
  key_mult: number;
  scarcity_mult: number;
  float_mult: number;
  rarity_mult: number;
  anchor_count: number;
  cover_url: string | null;
}

export async function getCanonicalPrices(options: {
  limit?: number;
  offset?: number;
  minRawPrice?: number;
  minWav?: number;
  era?: string;
  rarity?: string;
  publisher?: string;
  sortBy?: 'wav' | 'tsp' | 'raw_price' | 'combined_multiplier';
  sortDir?: 'asc' | 'desc';
}): Promise<CanonicalPriceResult[]> {
  const { 
    limit = 100, 
    offset = 0, 
    minRawPrice = 0,
    minWav = 0,
    era,
    rarity,
    publisher,
    sortBy = 'wav',
    sortDir = 'desc'
  } = options;
  
  const conditions: string[] = [];
  const params: any[] = [];
  let paramIdx = 1;
  
  if (minRawPrice > 0) {
    conditions.push(`raw_price >= $${paramIdx++}`);
    params.push(minRawPrice);
  }
  if (minWav > 0) {
    conditions.push(`wav >= $${paramIdx++}`);
    params.push(minWav);
  }
  if (era) {
    conditions.push(`era = $${paramIdx++}`);
    params.push(era);
  }
  if (rarity) {
    conditions.push(`rarity_tier = $${paramIdx++}`);
    params.push(rarity);
  }
  if (publisher) {
    conditions.push(`publisher ILIKE $${paramIdx++}`);
    params.push(`%${publisher}%`);
  }
  
  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const validSorts = ['wav', 'tsp', 'raw_price', 'combined_multiplier'];
  const sortCol = validSorts.includes(sortBy) ? sortBy : 'wav';
  const dir = sortDir === 'asc' ? 'ASC' : 'DESC';
  
  params.push(limit);
  params.push(offset);
  
  const query = `
    SELECT cp.*, cc.cover_url 
    FROM canonical_comic_prices cp
    LEFT JOIN comic_covers cc ON cp.cover_id = cc.id
    ${whereClause}
    ORDER BY ${sortCol} ${dir}
    LIMIT $${paramIdx++} OFFSET $${paramIdx++}
  `;
  
  try {
    const result = await pool.query(query, params);
    return result.rows.map(mapRow);
  } catch (err) {
    console.error('[WAV] Error fetching canonical prices:', err);
    return [];
  }
}

export async function getCanonicalPriceById(id: string): Promise<CanonicalPriceResult | null> {
  try {
    const result = await pool.query(
      `SELECT cp.*, cc.cover_url 
       FROM canonical_comic_prices cp
       LEFT JOIN comic_covers cc ON cp.cover_id = cc.id
       WHERE cp.id = $1`,
      [id]
    );
    if (result.rows.length === 0) return null;
    return mapRow(result.rows[0]);
  } catch (err) {
    console.error('[WAV] Error fetching price by ID:', err);
    return null;
  }
}

export async function searchCanonicalPrices(searchTerm: string, options: {
  limit?: number;
  grade?: string;
}): Promise<CanonicalPriceResult[]> {
  const { limit = 50, grade } = options;
  
  const conditions = [`title ILIKE $1`];
  const params: any[] = [`%${searchTerm}%`];
  let paramIdx = 2;
  
  if (grade) {
    conditions.push(`grade = $${paramIdx++}`);
    params.push(grade);
  }
  
  params.push(limit);
  
  try {
    const result = await pool.query(
      `SELECT cp.*, cc.cover_url 
       FROM canonical_comic_prices cp
       LEFT JOIN comic_covers cc ON cp.cover_id = cc.id
       WHERE ${conditions.join(' AND ')}
       ORDER BY wav DESC
       LIMIT $${paramIdx}`,
      params
    );
    return result.rows.map(mapRow);
  } catch (err) {
    console.error('[WAV] Error searching prices:', err);
    return [];
  }
}

export async function getMarketSummary(): Promise<{
  totalRecords: number;
  avgWAV: number;
  avgTSP: number;
  totalMarketCap: number;
  byEra: Record<string, { count: number; avgWAV: number; avgTSP: number }>;
  byRarity: Record<string, { count: number; avgWAV: number }>;
  topAssets: { title: string; wav: number; tsp: number }[];
  lastUpdated: string | null;
}> {
  try {
    const [totals, byEra, byRarity, top5, lastUpdate] = await Promise.all([
      pool.query(`
        SELECT COUNT(*) as total, 
          AVG(wav) as avg_wav, AVG(tsp) as avg_tsp,
          SUM(wav) as total_market_cap
        FROM canonical_comic_prices
      `),
      pool.query(`
        SELECT era, COUNT(*) as cnt, AVG(wav) as avg_wav, AVG(tsp) as avg_tsp
        FROM canonical_comic_prices
        GROUP BY era ORDER BY avg_wav DESC
      `),
      pool.query(`
        SELECT rarity_tier, COUNT(*) as cnt, AVG(wav) as avg_wav
        FROM canonical_comic_prices
        GROUP BY rarity_tier ORDER BY avg_wav DESC
      `),
      pool.query(`
        SELECT title, issue_number, wav, tsp FROM canonical_comic_prices
        ORDER BY wav DESC LIMIT 5
      `),
      pool.query(`
        SELECT MAX(updated_at) as last_updated FROM canonical_comic_prices
      `)
    ]);
    
    const eraMap: Record<string, { count: number; avgWAV: number; avgTSP: number }> = {};
    for (const row of byEra.rows) {
      eraMap[row.era] = { 
        count: parseInt(row.cnt), 
        avgWAV: parseFloat(row.avg_wav), 
        avgTSP: parseFloat(row.avg_tsp) 
      };
    }
    
    const rarityMap: Record<string, { count: number; avgWAV: number }> = {};
    for (const row of byRarity.rows) {
      rarityMap[row.rarity_tier] = { 
        count: parseInt(row.cnt), 
        avgWAV: parseFloat(row.avg_wav)
      };
    }
    
    return {
      totalRecords: parseInt(totals.rows[0]?.total || '0'),
      avgWAV: parseFloat(totals.rows[0]?.avg_wav || '0'),
      avgTSP: parseFloat(totals.rows[0]?.avg_tsp || '0'),
      totalMarketCap: parseFloat(totals.rows[0]?.total_market_cap || '0'),
      byEra: eraMap,
      byRarity: rarityMap,
      topAssets: top5.rows.map(r => ({
        title: `${r.title} #${r.issue_number}`,
        wav: parseFloat(r.wav),
        tsp: parseFloat(r.tsp)
      })),
      lastUpdated: lastUpdate.rows[0]?.last_updated || null
    };
  } catch (err) {
    console.error('[WAV] Error getting market summary:', err);
    return {
      totalRecords: 0,
      avgWAV: 0,
      avgTSP: 0,
      totalMarketCap: 0,
      byEra: {},
      byRarity: {},
      topAssets: [],
      lastUpdated: null
    };
  }
}

export async function getTickerPrices(options: {
  limit?: number;
  minWav?: number;
  shuffle?: boolean;
}): Promise<CanonicalPriceResult[]> {
  const { limit = 100, minWav = 100, shuffle = true } = options;
  
  try {
    const fetchLimit = shuffle ? Math.min(limit * 5, 2500) : limit;
    
    const result = await pool.query(
      `SELECT cp.*, cc.cover_url 
       FROM canonical_comic_prices cp
       LEFT JOIN comic_covers cc ON cp.cover_id = cc.id
       WHERE cp.wav >= $1
       ORDER BY ${shuffle ? 'RANDOM()' : 'cp.wav DESC'}
       LIMIT $2`,
      [minWav, fetchLimit]
    );
    
    const mapped = result.rows.map(mapRow);
    
    if (shuffle && mapped.length > limit) {
      return mapped.slice(0, limit);
    }
    
    return mapped;
  } catch (err) {
    console.error('[WAV] Error fetching ticker prices:', err);
    return [];
  }
}

function mapRow(row: any): CanonicalPriceResult {
  return {
    id: row.id?.toString(),
    cover_id: row.cover_id?.toString(),
    title: row.title || '',
    issue_number: row.issue_number || '',
    publisher: row.publisher || '',
    year: row.year ? parseInt(row.year) : null,
    rawPrice: parseFloat(row.raw_price || 0),
    wav: parseFloat(row.wav || 0),
    tsp: parseFloat(row.tsp || 0),
    bid: parseFloat(row.bid || 0),
    ask: parseFloat(row.ask || 0),
    spread: parseFloat(row.ask || 0) - parseFloat(row.bid || 0),
    spread_bps: parseInt(row.spread_bps || 0),
    grade: row.grade || 'raw',
    isGraded: row.is_graded || false,
    era: row.era || 'modern',
    rarity_tier: row.rarity_tier || 'common',
    is_key_issue: row.is_key_issue || false,
    combined_multiplier: parseFloat(row.combined_multiplier || 1),
    era_mult: parseFloat(row.era_mult || 1),
    genre_mult: parseFloat(row.genre_mult || 1),
    key_mult: parseFloat(row.key_mult || 1),
    scarcity_mult: parseFloat(row.scarcity_mult || 1),
    float_mult: parseFloat(row.float_mult || 1),
    rarity_mult: parseFloat(row.rarity_mult || 1),
    anchor_count: parseInt(row.anchor_count || 0),
    cover_url: row.cover_url || null
  };
}

export const canonicalWavService = {
  getCanonicalPrices,
  searchCanonicalPrices,
  getCanonicalPriceById,
  getMarketSummary,
  getTickerPrices
};
