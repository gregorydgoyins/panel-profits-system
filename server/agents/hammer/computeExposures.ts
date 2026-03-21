/**
 * HAMMER - Exposure Valuation Aggregator
 * Panel Profits Intelligence Bureau
 * 
 * EXPOSURE SEMANTICS INVARIANT:
 * Exposures are claims, not assets. They never price themselves.
 * 
 * Hammer's role is LIMITED to:
 * 1. Fetching externally resolved prices from price_history (Oracle layer)
 * 2. Aggregating component prices using declared weights
 * 3. Writing valuation snapshots with full price provenance
 * 
 * Hammer must NEVER:
 * - Compute or invent prices
 * - Parse prices from rationale strings
 * - Smooth, modify, or adjust prices
 * - Store "exposure spot price" as intrinsic property
 * 
 * Price flow is one-way only:
 * Oracle → Component Prices → Weight Matrix → Aggregate Value
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { ComponentPriceInput } from '../../../shared/types/exposure';

// ============================================================================
// VALIDITY HEADER
// ============================================================================
// DOMAIN: EXPOSURE_VALUATION
// PATH: AGGREGATION (not PRICING)
// INPUTS: externally resolved prices from Oracle
// OUTPUTS: aggregate_value_usd (derived)
// INVARIANT: Exposures are claims, not assets. They never price themselves.
// ============================================================================

interface ExposureDefinition {
  id: string;
  exposure_type: string;
  canonical_name: string;
  universe: string;
  status: string;
}

interface ExposureComponent {
  id: string;
  exposure_id: string;
  component_type: string;
  component_ref: string;
  component_title?: string;
  weight: number;
  rationale: string;
}

/**
 * Valuation result with explicit price provenance.
 * aggregate_value_usd is DERIVED from component_price_inputs.
 */
interface ValuationResult {
  exposure_id: string;
  aggregate_value_usd: number;
  component_price_inputs: ComponentPriceInput[];
  price_source_tick: number;
  volatility: number;
  liquidity_score: number;
  component_count: number;
  price_dispersion: number;
}

/**
 * Legacy result for backward compatibility during migration.
 * @deprecated Use ValuationResult instead.
 */
interface LegacyValuationResult {
  exposure_id: string;
  total_value: number;
  volatility: number;
  liquidity_score: number;
  component_count: number;
  avg_price: number;
  price_dispersion: number;
}

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

let supabase: SupabaseClient | null = null;

if (supabaseUrl && supabaseKey) {
  supabase = createClient(supabaseUrl, supabaseKey);
}

function getClient(): SupabaseClient {
  if (!supabase) {
    throw new Error('[HAMMER] Supabase client not configured');
  }
  return supabase;
}

/**
 * Fetch price from Oracle (price_history table).
 * 
 * INVARIANT: This is a READ-ONLY operation.
 * Hammer receives prices; it does not compute them.
 */
async function fetchOraclePrice(
  componentRef: string,
  componentType: string
): Promise<{ price_usd: number; price_date: string; source: 'price_history' | 'oracle_snapshot' | 'hammer_resolved' } | null> {
  const client = getClient();
  
  if (componentType === 'comic_issue' && componentRef) {
    const { data, error } = await client
      .from('price_history')
      .select('price, sale_date')
      .eq('id', componentRef)
      .not('price', 'is', null)
      .gt('price', 0)
      .order('sale_date', { ascending: false })
      .limit(1)
      .single();
      
    if (!error && data && data.price) {
      return {
        price_usd: Number(data.price),
        price_date: data.sale_date || new Date().toISOString().split('T')[0],
        source: 'price_history'
      };
    }
  }
  
  return null;
}

/**
 * Compute aggregate valuation from externally resolved component prices.
 * 
 * INVARIANT: All prices come from Oracle (price_history).
 * Hammer NEVER invents, parses, or smooths prices.
 */
export async function computeExposureValuation(
  exposureId: string,
  currentTick: number = 0
): Promise<ValuationResult | null> {
  const client = getClient();
  
  const { data: exposure, error: expError } = await client
    .from('exposure_definitions')
    .select('*')
    .eq('id', exposureId)
    .single();
    
  if (expError || !exposure) {
    console.error(`[HAMMER] Exposure not found: ${exposureId}`);
    return null;
  }
  
  const { data: components, error: compError } = await client
    .from('exposure_components')
    .select('*')
    .eq('exposure_id', exposureId);
    
  if (compError || !components || components.length === 0) {
    console.error(`[HAMMER] No components for exposure: ${exposure.canonical_name}`);
    return null;
  }
  
  const componentPriceInputs: ComponentPriceInput[] = [];
  const allPrices: number[] = [];
  let totalWeightedValue = 0;
  let totalWeight = 0;
  
  for (const component of components) {
    const oraclePrice = await fetchOraclePrice(
      component.component_ref,
      component.component_type
    );
    
    if (oraclePrice) {
      const weightedValue = oraclePrice.price_usd * component.weight;
      
      componentPriceInputs.push({
        component_id: component.id,
        component_ref: component.component_ref,
        weight: component.weight,
        oracle_price_usd: oraclePrice.price_usd,
        weighted_value_usd: weightedValue,
        price_source: oraclePrice.source,
        price_date: oraclePrice.price_date
      });
      
      totalWeightedValue += weightedValue;
      totalWeight += component.weight;
      allPrices.push(oraclePrice.price_usd);
    }
  }
  
  if (componentPriceInputs.length === 0 || totalWeight === 0) {
    console.warn(`[HAMMER] No oracle prices for exposure: ${exposure.canonical_name}`);
    return null;
  }
  
  const avgPrice = allPrices.reduce((a, b) => a + b, 0) / allPrices.length;
  const volatility = computeVolatility(allPrices);
  const dispersion = computeDispersion(allPrices, avgPrice);
  const liquidityScore = Math.min(100, Math.round(componentPriceInputs.length / 10 * 100));
  
  return {
    exposure_id: exposureId,
    aggregate_value_usd: totalWeightedValue / totalWeight,
    component_price_inputs: componentPriceInputs,
    price_source_tick: currentTick,
    volatility,
    liquidity_score: liquidityScore,
    component_count: components.length,
    price_dispersion: dispersion
  };
}

function computeVolatility(prices: number[]): number {
  if (prices.length < 2) return 0;
  
  const mean = prices.reduce((a, b) => a + b, 0) / prices.length;
  const squaredDiffs = prices.map(p => Math.pow(p - mean, 2));
  const variance = squaredDiffs.reduce((a, b) => a + b, 0) / prices.length;
  const stdDev = Math.sqrt(variance);
  
  return mean > 0 ? (stdDev / mean) * 100 : 0;
}

function computeDispersion(prices: number[], mean: number): number {
  if (prices.length < 2 || mean === 0) return 0;
  
  const squaredDiffs = prices.map(p => Math.pow(p - mean, 2));
  const variance = squaredDiffs.reduce((a, b) => a + b, 0) / prices.length;
  const stdDev = Math.sqrt(variance);
  
  return (stdDev / mean) * 100;
}

/**
 * Write valuation snapshot with full price provenance.
 * 
 * Writes to legacy table format for backward compatibility,
 * with aggregate_value_usd stored as total_value.
 */
export async function writeValuationSnapshot(result: ValuationResult): Promise<boolean> {
  const client = getClient();
  
  const today = new Date().toISOString().split('T')[0];
  
  const { error } = await client
    .from('exposure_valuation_snapshots')
    .upsert({
      exposure_id: result.exposure_id,
      valuation_date: today,
      total_value: result.aggregate_value_usd,
      volatility: result.volatility,
      liquidity_score: result.liquidity_score,
      component_count: result.component_count,
      avg_price: result.component_price_inputs.length > 0
        ? result.component_price_inputs.reduce((sum, c) => sum + c.oracle_price_usd, 0) / result.component_price_inputs.length
        : 0,
      price_dispersion: result.price_dispersion
    }, {
      onConflict: 'exposure_id,valuation_date'
    });
    
  if (error) {
    console.error(`[HAMMER] Failed to write snapshot: ${error.message}`);
    return false;
  }
  
  console.log(`[HAMMER] Wrote snapshot: exposure=${result.exposure_id}, aggregate_value_usd=${result.aggregate_value_usd.toFixed(2)}, components=${result.component_price_inputs.length}`);
  return true;
}

/**
 * Run Hammer valuation for all active exposures.
 * 
 * @param currentTick - Oracle tick for price provenance
 */
export async function runHammer(currentTick: number = 0): Promise<{ processed: number; failed: number }> {
  console.log('[HAMMER] Starting valuation run...');
  console.log(`[HAMMER] Price source tick: ${currentTick}`);
  
  const client = getClient();
  
  const { data: exposures, error } = await client
    .from('exposure_definitions')
    .select('id, canonical_name, status')
    .in('status', ['DECLARED', 'ACTIVE']);
    
  if (error || !exposures) {
    console.error('[HAMMER] Failed to fetch exposures:', error);
    return { processed: 0, failed: 0 };
  }
  
  console.log(`[HAMMER] Found ${exposures.length} exposures to process`);
  
  let processed = 0;
  let failed = 0;
  
  for (const exposure of exposures) {
    try {
      const result = await computeExposureValuation(exposure.id, currentTick);
      
      if (result) {
        const written = await writeValuationSnapshot(result);
        if (written) {
          processed++;
          console.log(`[HAMMER] Valued ${exposure.canonical_name}: $${result.aggregate_value_usd.toFixed(2)} (${result.component_price_inputs.length} components)`);
        } else {
          failed++;
        }
      } else {
        failed++;
        console.warn(`[HAMMER] No oracle prices for ${exposure.canonical_name}`);
      }
    } catch (err) {
      failed++;
      console.error(`[HAMMER] Error processing ${exposure.canonical_name}:`, err);
    }
  }
  
  console.log(`[HAMMER] Complete. Processed: ${processed}, Failed: ${failed}`);
  return { processed, failed };
}

/**
 * Compute ETF valuation from exposure snapshots.
 * 
 * INVARIANT: ETF value is derived from exposure aggregate values.
 * No new pricing logic here.
 */
export async function computeETFValuation(etfId: string, exposureIds: string[]): Promise<number | null> {
  const client = getClient();
  
  let totalValue = 0;
  let validCount = 0;
  
  for (const exposureId of exposureIds) {
    const { data: snapshot } = await client
      .from('exposure_valuation_snapshots')
      .select('total_value')
      .eq('exposure_id', exposureId)
      .order('valuation_date', { ascending: false })
      .limit(1)
      .single();
      
    if (snapshot && snapshot.total_value) {
      totalValue += Number(snapshot.total_value);
      validCount++;
    }
  }
  
  if (validCount === 0) {
    console.warn(`[HAMMER] ETF ${etfId} has no valued exposures`);
    return null;
  }
  
  return totalValue / validCount;
}

if (require.main === module) {
  runHammer(0)
    .then(result => {
      console.log('[HAMMER] Final result:', result);
      process.exit(result.failed > 0 ? 1 : 0);
    })
    .catch(err => {
      console.error('[HAMMER] Fatal error:', err);
      process.exit(1);
    });
}
