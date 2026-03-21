/**
 * TIME-SLICE REPLAY RESOLVER - PHASE 6.4
 * 
 * ============================================================================
 * MANDATE: HISTORICAL RECONSTRUCTION ONLY - NO DATA MODIFICATION
 * ============================================================================
 * 
 * This resolver reconstructs the system's worldview at a historical timestamp.
 * It has NO AUTHORITY to write to any tables.
 * 
 * ============================================================================
 * WHAT THIS RESOLVER DOES:
 * ============================================================================
 * - Reconstructs price state at a given timestamp
 * - Reconstructs confidence state at a given timestamp
 * - Reconstructs active alerts at a given timestamp
 * - Reconstructs UI framing for a given tier at a given timestamp
 * - Returns an in-memory response object (NO PERSISTENCE)
 * 
 * ============================================================================
 * WHAT THIS RESOLVER DOES NOT DO:
 * ============================================================================
 * - NO writes to any tables
 * - NO backfilling of missing data
 * - NO interpolation between data points
 * - NO guessing or inference
 * 
 * ============================================================================
 * RESOLUTION LOGIC:
 * ============================================================================
 * 
 * Given (asset_id, timestamp, tier):
 * 
 * 1. PRICE RESOLUTION:
 *    Select the most recent asset_current_prices row
 *    where synthesized_at <= timestamp
 * 
 * 2. CONFIDENCE RESOLUTION:
 *    Select the most recent oracle_confidence_snapshot
 *    where captured_at <= timestamp
 * 
 * 3. ALERTS RESOLUTION:
 *    Select all oracle_alerts active at timestamp
 *    (created_at <= timestamp and not resolved/expired)
 * 
 * 4. UI CONTRACT RESOLUTION:
 *    Select ui_price_contract for the given tier
 *    corresponding to the selected price snapshot
 * 
 * 5. RESPONSE ASSEMBLY:
 *    Combine all resolved components with gap tracking
 * 
 * ============================================================================
 * HARD RULES:
 * ============================================================================
 * - No backfilling: Missing data stays missing
 * - No interpolation: We don't estimate between points
 * - No guessing: We don't infer what data should be
 * - Partial results: If data is missing, return what we have with gaps noted
 * 
 * ============================================================================
 * INPUTS (READ-ONLY):
 * ============================================================================
 * - asset_current_prices
 * - oracle_confidence_snapshots
 * - oracle_alerts
 * - ui_price_contracts
 * 
 * ============================================================================
 * OUTPUT:
 * ============================================================================
 * - In-memory TimeSliceResponse object (no persistence)
 * 
 * ============================================================================
 * FAILURE ISOLATION:
 * ============================================================================
 * - Missing component data must not crash resolution
 * - Resolver returns best-known state at time
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export type SubscriptionTier = 'FREE' | 'T1' | 'T3' | 'T5';

export interface TimeSliceRequest {
  asset_id: string;
  grade?: string | null;
  grading_company?: string | null;
  timestamp: Date;
  tier: SubscriptionTier;
}

export interface ResolvedPrice {
  id: string;
  asset_id: string;
  grade: string | null;
  grading_company: string | null;
  price_cents: number;
  confidence: number;
  synthesized_at: string;
  source_price_id: string | null;
}

export interface ResolvedConfidence {
  id: string;
  asset_id: string;
  grade: string | null;
  grading_company: string | null;
  confidence: number;
  captured_at: string;
  source_price_id: string | null;
}

export interface ResolvedAlert {
  id: string;
  asset_id: string;
  alert_type: string;
  severity: 'INFO' | 'WARN' | 'CRITICAL';
  message: string;
  created_at: string;
  resolved_at: string | null;
  metadata: Record<string, unknown> | null;
}

export interface ResolvedUIContract {
  id: string;
  source_price_id: string;
  tier: SubscriptionTier;
  display_price: string | null;
  display_confidence: string | null;
  price_masked: boolean;
  confidence_masked: boolean;
  lineage_visible: boolean;
  raw_data_visible: boolean;
  created_at: string;
}

export interface TimeSliceGaps {
  price_missing: boolean;
  confidence_missing: boolean;
  ui_contract_missing: boolean;
  price_gap_reason?: string;
  confidence_gap_reason?: string;
  ui_contract_gap_reason?: string;
}

export interface TimeSliceResponse {
  request: {
    asset_id: string;
    grade: string | null;
    grading_company: string | null;
    timestamp: string;
    tier: SubscriptionTier;
  };
  
  price: ResolvedPrice | null;
  confidence: ResolvedConfidence | null;
  alerts: ResolvedAlert[];
  ui_contract: ResolvedUIContract | null;
  
  source_timestamps: {
    price_at: string | null;
    confidence_at: string | null;
    ui_contract_at: string | null;
    alerts_count: number;
  };
  
  gaps: TimeSliceGaps;
  
  resolved_at: string;
}

export interface TimeSliceResolverConfig {
  supabaseUrl?: string;
  supabaseServiceKey?: string;
}

// ============================================================================
// PRICE RESOLUTION
// ============================================================================

/**
 * Step 1: Select the most recent asset_current_prices row
 * where synthesized_at <= timestamp
 * 
 * NO interpolation. NO guessing. If no row exists before timestamp, return null.
 */
async function resolvePrice(
  supabase: SupabaseClient,
  assetId: string,
  grade: string | null,
  gradingCompany: string | null,
  timestamp: Date
): Promise<{ price: ResolvedPrice | null; gap_reason?: string }> {
  try {
    let query = supabase
      .from('asset_current_prices')
      .select('id, asset_id, grade, grading_company, price_cents, confidence, synthesized_at, source_price_id')
      .eq('asset_id', assetId)
      .lte('synthesized_at', timestamp.toISOString())
      .order('synthesized_at', { ascending: false })
      .limit(1);
    
    if (grade !== null && grade !== undefined) {
      query = query.eq('grade', grade);
    } else {
      query = query.is('grade', null);
    }
    
    if (gradingCompany !== null && gradingCompany !== undefined) {
      query = query.eq('grading_company', gradingCompany);
    } else {
      query = query.is('grading_company', null);
    }
    
    const { data, error } = await query.single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        return { price: null, gap_reason: 'No price data exists before requested timestamp' };
      }
      return { price: null, gap_reason: `Database error: ${error.message}` };
    }
    
    return { price: data as ResolvedPrice };
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    return { price: null, gap_reason: `Resolution error: ${message}` };
  }
}

// ============================================================================
// CONFIDENCE RESOLUTION
// ============================================================================

/**
 * Step 2: Select the most recent oracle_confidence_snapshot
 * where captured_at <= timestamp
 * 
 * NO interpolation. NO guessing. If no snapshot exists before timestamp, return null.
 */
async function resolveConfidence(
  supabase: SupabaseClient,
  assetId: string,
  grade: string | null,
  gradingCompany: string | null,
  timestamp: Date
): Promise<{ confidence: ResolvedConfidence | null; gap_reason?: string }> {
  try {
    let query = supabase
      .from('oracle_confidence_snapshots')
      .select('id, asset_id, grade, grading_company, confidence, captured_at, source_price_id')
      .eq('asset_id', assetId)
      .lte('captured_at', timestamp.toISOString())
      .order('captured_at', { ascending: false })
      .limit(1);
    
    if (grade !== null && grade !== undefined) {
      query = query.eq('grade', grade);
    } else {
      query = query.is('grade', null);
    }
    
    if (gradingCompany !== null && gradingCompany !== undefined) {
      query = query.eq('grading_company', gradingCompany);
    } else {
      query = query.is('grading_company', null);
    }
    
    const { data, error } = await query.single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        return { confidence: null, gap_reason: 'No confidence snapshot exists before requested timestamp' };
      }
      return { confidence: null, gap_reason: `Database error: ${error.message}` };
    }
    
    return { confidence: data as ResolvedConfidence };
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    return { confidence: null, gap_reason: `Resolution error: ${message}` };
  }
}

// ============================================================================
// ALERTS RESOLUTION
// ============================================================================

/**
 * Step 3: Select all oracle_alerts active at timestamp
 * 
 * ACTIVE DEFINITION:
 *   created_at <= timestamp 
 *   AND (resolved_at IS NULL OR resolved_at > timestamp)
 * 
 * This means: the alert was created before/at the timestamp AND
 * either it was never resolved OR it was resolved after the timestamp.
 * 
 * Returns all alerts that were visible at the given timestamp.
 * NO filtering by severity. NO prioritization.
 */
async function resolveAlerts(
  supabase: SupabaseClient,
  assetId: string,
  timestamp: Date
): Promise<ResolvedAlert[]> {
  try {
    const timestampStr = timestamp.toISOString();
    
    const { data, error } = await supabase
      .from('oracle_alerts')
      .select('id, asset_id, alert_type, severity, message, created_at, resolved_at, metadata')
      .eq('asset_id', assetId)
      .lte('created_at', timestampStr);
    
    if (error) {
      console.error(`[TIME_SLICE_RESOLVER] Failed to resolve alerts: ${error.message}`);
      return [];
    }
    
    const timestampMs = timestamp.getTime();
    const activeAlerts = (data || []).filter((alert: ResolvedAlert) => {
      if (alert.resolved_at === null) {
        return true;
      }
      const resolvedMs = new Date(alert.resolved_at).getTime();
      return resolvedMs > timestampMs;
    });
    
    activeAlerts.sort((a: ResolvedAlert, b: ResolvedAlert) => 
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    
    return activeAlerts as ResolvedAlert[];
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    console.error(`[TIME_SLICE_RESOLVER] Alert resolution error: ${message}`);
    return [];
  }
}

// ============================================================================
// UI CONTRACT RESOLUTION
// ============================================================================

/**
 * Step 4: Select ui_price_contract for the given tier
 * corresponding to the selected price snapshot
 * 
 * The UI contract is linked to the price via source_price_id.
 * If no contract exists for the tier, return null.
 */
async function resolveUIContract(
  supabase: SupabaseClient,
  sourcePriceId: string | null,
  tier: SubscriptionTier
): Promise<{ ui_contract: ResolvedUIContract | null; gap_reason?: string }> {
  if (!sourcePriceId) {
    return { ui_contract: null, gap_reason: 'No source_price_id available for UI contract lookup' };
  }
  
  try {
    const { data, error } = await supabase
      .from('ui_price_contracts')
      .select('id, source_price_id, tier, display_price, display_confidence, price_masked, confidence_masked, lineage_visible, raw_data_visible, created_at')
      .eq('source_price_id', sourcePriceId)
      .eq('tier', tier)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        return { ui_contract: null, gap_reason: `No UI contract exists for tier ${tier}` };
      }
      return { ui_contract: null, gap_reason: `Database error: ${error.message}` };
    }
    
    return { ui_contract: data as ResolvedUIContract };
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    return { ui_contract: null, gap_reason: `Resolution error: ${message}` };
  }
}

// ============================================================================
// MAIN RESOLVER FUNCTION
// ============================================================================

/**
 * Resolve the system's worldview at a historical timestamp.
 * 
 * This function reconstructs what the system "knew" at a given point in time.
 * It does NOT backfill, interpolate, or guess. Missing data is reported as gaps.
 * 
 * @param request - The time slice request containing asset_id, timestamp, and tier
 * @param config - Optional configuration for Supabase connection
 * @returns TimeSliceResponse with all resolved components and gap tracking
 */
export async function resolveTimeSlice(
  request: TimeSliceRequest,
  config?: TimeSliceResolverConfig
): Promise<TimeSliceResponse> {
  const supabaseUrl = config?.supabaseUrl || process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const supabaseServiceKey = config?.supabaseServiceKey || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  
  const response: TimeSliceResponse = {
    request: {
      asset_id: request.asset_id,
      grade: request.grade ?? null,
      grading_company: request.grading_company ?? null,
      timestamp: request.timestamp.toISOString(),
      tier: request.tier,
    },
    price: null,
    confidence: null,
    alerts: [],
    ui_contract: null,
    source_timestamps: {
      price_at: null,
      confidence_at: null,
      ui_contract_at: null,
      alerts_count: 0,
    },
    gaps: {
      price_missing: true,
      confidence_missing: true,
      ui_contract_missing: true,
    },
    resolved_at: new Date().toISOString(),
  };
  
  if (!supabaseUrl || !supabaseServiceKey) {
    response.gaps.price_gap_reason = 'Supabase credentials not configured';
    response.gaps.confidence_gap_reason = 'Supabase credentials not configured';
    response.gaps.ui_contract_gap_reason = 'Supabase credentials not configured';
    return response;
  }
  
  const supabase = createClient(supabaseUrl, supabaseServiceKey);
  
  const [priceResult, confidenceResult, alerts] = await Promise.all([
    resolvePrice(supabase, request.asset_id, request.grade ?? null, request.grading_company ?? null, request.timestamp),
    resolveConfidence(supabase, request.asset_id, request.grade ?? null, request.grading_company ?? null, request.timestamp),
    resolveAlerts(supabase, request.asset_id, request.timestamp),
  ]);
  
  response.price = priceResult.price;
  response.gaps.price_missing = priceResult.price === null;
  if (priceResult.gap_reason) {
    response.gaps.price_gap_reason = priceResult.gap_reason;
  }
  if (priceResult.price) {
    response.source_timestamps.price_at = priceResult.price.synthesized_at;
  }
  
  response.confidence = confidenceResult.confidence;
  response.gaps.confidence_missing = confidenceResult.confidence === null;
  if (confidenceResult.gap_reason) {
    response.gaps.confidence_gap_reason = confidenceResult.gap_reason;
  }
  if (confidenceResult.confidence) {
    response.source_timestamps.confidence_at = confidenceResult.confidence.captured_at;
  }
  
  response.alerts = alerts;
  response.source_timestamps.alerts_count = alerts.length;
  
  const sourcePriceId = response.price?.source_price_id ?? null;
  const uiContractResult = await resolveUIContract(supabase, sourcePriceId, request.tier);
  
  response.ui_contract = uiContractResult.ui_contract;
  response.gaps.ui_contract_missing = uiContractResult.ui_contract === null;
  if (uiContractResult.gap_reason) {
    response.gaps.ui_contract_gap_reason = uiContractResult.gap_reason;
  }
  if (uiContractResult.ui_contract) {
    response.source_timestamps.ui_contract_at = uiContractResult.ui_contract.created_at;
  }
  
  return response;
}

// ============================================================================
// BATCH RESOLVER (MULTIPLE ASSETS)
// ============================================================================

/**
 * Resolve time slices for multiple assets at the same timestamp.
 * 
 * Useful for reconstructing portfolio state or market snapshots.
 * Each asset is resolved independently; failures are isolated.
 */
export async function resolveTimeSliceBatch(
  requests: TimeSliceRequest[],
  config?: TimeSliceResolverConfig
): Promise<TimeSliceResponse[]> {
  const results = await Promise.all(
    requests.map(request => resolveTimeSlice(request, config))
  );
  return results;
}

// ============================================================================
// EXPORTS
// ============================================================================

export type {
  TimeSliceRequest as Request,
  TimeSliceResponse as Response,
};
