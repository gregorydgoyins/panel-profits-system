/**
 * ORACLE DATA ADAPTER
 * 
 * READ-ONLY adapter for consuming Oracle-produced intelligence.
 * 
 * RULES:
 * - NEVER write to Oracle tables
 * - NEVER synthesize or fallback data
 * - Empty tables = empty arrays (correct behavior)
 * - All data comes from Hammer-approved, Oracle-interpreted sources
 * 
 * TABLES READ:
 * - oracle_interpretations (sentiment, confidence, stability)
 * - oracle_narratives (explanation text)
 * - oracle_signals (alerts, anomalies)
 * 
 * If data is missing, the UI must render empty state.
 * This adapter never guesses or invents.
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseServiceKey) {
  throw new Error('CRITICAL: SUPABASE_SERVICE_ROLE_KEY is required for Oracle adapter.');
}

if (!supabaseUrl) {
  throw new Error('CRITICAL: SUPABASE_URL is required for Oracle adapter.');
}

const supabase: SupabaseClient = createClient(supabaseUrl, supabaseServiceKey);

console.log('✅ Oracle Data Adapter initialized (READ-ONLY)');

// Types matching the canonical Oracle table schemas
export interface OracleInterpretation {
  id: string;
  asset_id: string;
  confidence_score: number;
  sentiment: 'bullish' | 'neutral' | 'bearish';
  price_stability: 'stable' | 'volatile';
  interpretation_version: number;
  generated_at: string;
}

export interface OracleNarrative {
  id: string;
  asset_id: string;
  narrative_type: string;
  narrative_text: string;
  model_used: string | null;
  prompt_hash: string | null;
  generated_at: string;
}

export interface OracleSignal {
  id: string;
  asset_id: string;
  signal_type: string;
  severity: number;
  details: Record<string, any> | null;
  generated_at: string;
}

/**
 * Get latest interpretations for an asset
 * Returns empty array if no data exists (correct behavior)
 */
export async function getInterpretations(options: {
  assetId?: string;
  limit?: number;
  sentiment?: 'bullish' | 'neutral' | 'bearish';
} = {}): Promise<OracleInterpretation[]> {
  const { assetId, limit = 100, sentiment } = options;

  let query = supabase
    .from('oracle_interpretations')
    .select('*')
    .order('generated_at', { ascending: false })
    .limit(limit);

  if (assetId) {
    query = query.eq('asset_id', assetId);
  }

  if (sentiment) {
    query = query.eq('sentiment', sentiment);
  }

  const { data, error } = await query;

  if (error) {
    console.error('[ORACLE ADAPTER] Error fetching interpretations:', error.message);
    return [];
  }

  return data || [];
}

/**
 * Get latest interpretation for a specific asset
 * Returns null if no data exists (correct behavior)
 */
export async function getLatestInterpretation(assetId: string): Promise<OracleInterpretation | null> {
  const { data, error } = await supabase
    .from('oracle_interpretations')
    .select('*')
    .eq('asset_id', assetId)
    .order('generated_at', { ascending: false })
    .limit(1);

  if (error) {
    console.error('[ORACLE ADAPTER] Error fetching interpretation:', error.message);
    return null;
  }

  return data?.[0] || null;
}

/**
 * Get narratives for an asset
 * Returns empty array if no data exists (correct behavior)
 */
export async function getNarratives(options: {
  assetId?: string;
  narrativeType?: string;
  limit?: number;
} = {}): Promise<OracleNarrative[]> {
  const { assetId, narrativeType, limit = 50 } = options;

  let query = supabase
    .from('oracle_narratives')
    .select('*')
    .order('generated_at', { ascending: false })
    .limit(limit);

  if (assetId) {
    query = query.eq('asset_id', assetId);
  }

  if (narrativeType) {
    query = query.eq('narrative_type', narrativeType);
  }

  const { data, error } = await query;

  if (error) {
    console.error('[ORACLE ADAPTER] Error fetching narratives:', error.message);
    return [];
  }

  return data || [];
}

/**
 * Get the latest narrative for an asset
 * Returns null if no data exists (correct behavior)
 */
export async function getLatestNarrative(assetId: string): Promise<OracleNarrative | null> {
  const { data, error } = await supabase
    .from('oracle_narratives')
    .select('*')
    .eq('asset_id', assetId)
    .order('generated_at', { ascending: false })
    .limit(1);

  if (error) {
    console.error('[ORACLE ADAPTER] Error fetching narrative:', error.message);
    return null;
  }

  return data?.[0] || null;
}

/**
 * Get signals (alerts, anomalies)
 * Returns empty array if no data exists (correct behavior)
 */
export async function getSignals(options: {
  assetId?: string;
  signalType?: string;
  minSeverity?: number;
  limit?: number;
} = {}): Promise<OracleSignal[]> {
  const { assetId, signalType, minSeverity = 1, limit = 100 } = options;

  let query = supabase
    .from('oracle_signals')
    .select('*')
    .gte('severity', minSeverity)
    .order('generated_at', { ascending: false })
    .limit(limit);

  if (assetId) {
    query = query.eq('asset_id', assetId);
  }

  if (signalType) {
    query = query.eq('signal_type', signalType);
  }

  const { data, error } = await query;

  if (error) {
    console.error('[ORACLE ADAPTER] Error fetching signals:', error.message);
    return [];
  }

  return data || [];
}

/**
 * Get high-severity signals (severity >= 4)
 */
export async function getCriticalSignals(limit: number = 20): Promise<OracleSignal[]> {
  return getSignals({ minSeverity: 4, limit });
}

/**
 * Get Oracle data summary (for health checks)
 * Returns counts - zero counts are valid
 */
export async function getOracleSummary(): Promise<{
  interpretationsCount: number;
  narrativesCount: number;
  signalsCount: number;
  latestUpdate: string | null;
}> {
  const [intCount, narrCount, sigCount, latestData] = await Promise.all([
    supabase.from('oracle_interpretations').select('*', { count: 'exact', head: true }),
    supabase.from('oracle_narratives').select('*', { count: 'exact', head: true }),
    supabase.from('oracle_signals').select('*', { count: 'exact', head: true }),
    supabase.from('oracle_interpretations')
      .select('generated_at')
      .order('generated_at', { ascending: false })
      .limit(1)
  ]);

  return {
    interpretationsCount: intCount.count || 0,
    narrativesCount: narrCount.count || 0,
    signalsCount: sigCount.count || 0,
    latestUpdate: latestData.data?.[0]?.generated_at || null
  };
}

/**
 * Aggregate sentiment summary across all assets
 */
export async function getSentimentSummary(): Promise<{
  bullish: number;
  neutral: number;
  bearish: number;
  total: number;
}> {
  const { data, error } = await supabase
    .from('oracle_interpretations')
    .select('sentiment');

  if (error || !data) {
    return { bullish: 0, neutral: 0, bearish: 0, total: 0 };
  }

  const counts = { bullish: 0, neutral: 0, bearish: 0, total: data.length };
  for (const row of data) {
    if (row.sentiment in counts) {
      counts[row.sentiment as keyof typeof counts]++;
    }
  }

  return counts;
}

export const oracleDataAdapter = {
  getInterpretations,
  getLatestInterpretation,
  getNarratives,
  getLatestNarrative,
  getSignals,
  getCriticalSignals,
  getOracleSummary,
  getSentimentSummary
};
