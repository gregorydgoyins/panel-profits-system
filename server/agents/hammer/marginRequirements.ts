/**
 * HAMMER — MARGIN REQUIREMENTS ENGINE
 * 
 * VALIDITY DECLARATION — MARGIN / LIQUIDATION
 * PATH: ENFORCEMENT
 * Price Domain: TRADING (READ-ONLY)
 * 
 * INVARIANT: "Margin and liquidation are constraint-enforcement, not pricing engines."
 * 
 * This module:
 * - Observes externally resolved trading-domain valuations
 * - Computes margin requirements from declared thresholds
 * - NEVER invents, modifies, smooths, or predicts prices
 * - Uses declared constants from MARGIN_CONFIG
 * 
 * Price Flow (One-Way):
 *   Prices → Positions → Equity → Margin Status → Policy Actions
 *   Never the reverse.
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

let client: SupabaseClient | null = null;
function getClient(): SupabaseClient {
  if (!client) {
    client = createClient(supabaseUrl, supabaseKey);
  }
  return client;
}

export interface MarginRequirement {
  exposure_id: string;
  canonical_name: string;
  notional_value: number;
  volatility: number;
  dominance_ratio: number;
  oracle_confidence: number;
  leverage_factor: number;
  initial_margin: number;
  maintenance_margin: number;
  margin_call_threshold: number;
  risk_tier: 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME';
  options_eligible: boolean;
  leverage_eligible: boolean;
  computed_at: string;
}

const MARGIN_CONFIG = {
  BASE_INITIAL_MARGIN_RATE: 0.20,
  MAINTENANCE_RATIO: 0.75,
  MARGIN_CALL_RATIO: 0.80,
  
  VOLATILITY_MULTIPLIERS: {
    LOW: 1.0,
    MEDIUM: 1.25,
    HIGH: 1.5,
    EXTREME: 2.0
  },
  
  DOMINANCE_PENALTY: {
    threshold: 0.30,
    rate: 0.5
  },
  
  CONFIDENCE_DISCOUNT: {
    threshold: 0.80,
    rate: 0.25
  },
  
  LEVERAGE_GATES: {
    minConfidence: 0.70,
    maxVolatility: 0.50,
    minAge: 14
  },
  
  // ═══════════════════════════════════════════════════════════════════════════
  // IMPACT SCALING WIRING (Section 11)
  // These modify THRESHOLDS, never PRICES.
  // High effective_impact → tighter margins (more collateral required)
  // ═══════════════════════════════════════════════════════════════════════════
  IMPACT_SCALING: {
    enabled: true,
    high_impact_threshold: 0.15,      // Position is "high impact" if effective_impact/portfolio > 15%
    high_impact_margin_multiplier: 1.25,  // 25% tighter margins for high-impact positions
    low_confidence_margin_floor: 0.35,    // Minimum margin rate when confidence < 0.5
  }
};

// ═══════════════════════════════════════════════════════════════════════════
// IMPACT-AWARE MARGIN ADJUSTMENT
// ═══════════════════════════════════════════════════════════════════════════
// 
// INVARIANT: "Impact scalers modify thresholds, not prices."
// 
// This function adjusts margin REQUIREMENTS based on effective_impact.
// It NEVER modifies the notional value or any price.
// 
// Allowed: "Because effective impact is high, the margin threshold tightens."
// Forbidden: "Because effective impact is low, the asset is worth less."
// ═══════════════════════════════════════════════════════════════════════════

export interface ImpactAwareMarginInput {
  notionalValue: number;           // From oracle (READ-ONLY, never modified)
  effectiveImpact: number;         // From impact scaling layer
  portfolioTotalValue: number;     // For impact ratio calculation
  confidence: number;              // Oracle confidence [0,1]
}

export function computeImpactAwareMarginAdjustment(input: ImpactAwareMarginInput): {
  marginMultiplier: number;
  marginFloor: number;
  reason: string;
} {
  if (!MARGIN_CONFIG.IMPACT_SCALING.enabled) {
    return { marginMultiplier: 1.0, marginFloor: 0, reason: 'Impact scaling disabled' };
  }

  const impactRatio = input.portfolioTotalValue > 0
    ? input.effectiveImpact / input.portfolioTotalValue
    : 0;

  let marginMultiplier = 1.0;
  let marginFloor = 0;
  const reasons: string[] = [];

  // High impact positions require tighter margins
  if (impactRatio > MARGIN_CONFIG.IMPACT_SCALING.high_impact_threshold) {
    marginMultiplier = MARGIN_CONFIG.IMPACT_SCALING.high_impact_margin_multiplier;
    reasons.push(`High impact (${(impactRatio * 100).toFixed(1)}% of portfolio)`);
  }

  // Low confidence positions have a margin floor
  if (input.confidence < 0.5) {
    marginFloor = MARGIN_CONFIG.IMPACT_SCALING.low_confidence_margin_floor;
    reasons.push(`Low confidence (${(input.confidence * 100).toFixed(0)}%)`);
  }

  return {
    marginMultiplier,
    marginFloor,
    reason: reasons.length > 0 ? reasons.join('; ') : 'Standard margin'
  };
}

function getVolatilityTier(volatility: number): 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME' {
  if (volatility <= 0.25) return 'LOW';
  if (volatility <= 0.50) return 'MEDIUM';
  if (volatility <= 0.75) return 'HIGH';
  return 'EXTREME';
}

function getRiskTier(volatility: number, dominance: number, confidence: number): 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME' {
  let riskScore = 0;
  
  if (volatility > 0.75) riskScore += 3;
  else if (volatility > 0.50) riskScore += 2;
  else if (volatility > 0.25) riskScore += 1;
  
  if (dominance > 0.40) riskScore += 2;
  else if (dominance > 0.30) riskScore += 1;
  
  if (confidence < 0.50) riskScore += 2;
  else if (confidence < 0.70) riskScore += 1;
  
  if (riskScore >= 5) return 'EXTREME';
  if (riskScore >= 3) return 'HIGH';
  if (riskScore >= 1) return 'MEDIUM';
  return 'LOW';
}

export interface MarginRequirementResult {
  initial_margin: number;
  maintenance_margin: number;
  margin_call_threshold: number;
  leverage_factor: number;
  risk_tier: 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME';
  options_eligible: boolean;
  leverage_eligible: boolean;
  impact_adjustment?: {
    applied: boolean;
    marginMultiplier: number;
    marginFloor: number;
    reason: string;
  };
}

export function computeMarginRequirement(
  notionalValue: number,
  volatility: number,
  dominanceRatio: number,
  oracleConfidence: number,
  exposureAgeDays: number = 30,
  impactScalingInput?: ImpactAwareMarginInput  // NEW: Optional impact scaling
): MarginRequirementResult {
  const volTier = getVolatilityTier(volatility);
  const volMultiplier = MARGIN_CONFIG.VOLATILITY_MULTIPLIERS[volTier];
  
  let marginRate = MARGIN_CONFIG.BASE_INITIAL_MARGIN_RATE * volMultiplier;
  
  if (dominanceRatio > MARGIN_CONFIG.DOMINANCE_PENALTY.threshold) {
    const excess = dominanceRatio - MARGIN_CONFIG.DOMINANCE_PENALTY.threshold;
    marginRate += excess * MARGIN_CONFIG.DOMINANCE_PENALTY.rate;
  }
  
  if (oracleConfidence < MARGIN_CONFIG.CONFIDENCE_DISCOUNT.threshold) {
    const deficit = MARGIN_CONFIG.CONFIDENCE_DISCOUNT.threshold - oracleConfidence;
    marginRate += deficit * MARGIN_CONFIG.CONFIDENCE_DISCOUNT.rate;
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // IMPACT SCALING WIRING — Applies to THRESHOLDS only, never PRICES
  // ═══════════════════════════════════════════════════════════════════════════
  let impactAdjustment: MarginRequirementResult['impact_adjustment'] = undefined;
  
  if (impactScalingInput && MARGIN_CONFIG.IMPACT_SCALING.enabled) {
    const adjustment = computeImpactAwareMarginAdjustment(impactScalingInput);
    
    // Apply multiplier to margin rate (tighter margins for high impact)
    marginRate *= adjustment.marginMultiplier;
    
    // Apply floor if specified (minimum margin for low confidence)
    if (adjustment.marginFloor > 0) {
      marginRate = Math.max(marginRate, adjustment.marginFloor);
    }
    
    impactAdjustment = {
      applied: true,
      marginMultiplier: adjustment.marginMultiplier,
      marginFloor: adjustment.marginFloor,
      reason: adjustment.reason
    };
  }
  
  marginRate = Math.min(marginRate, 1.0);
  
  const initialMargin = notionalValue * marginRate;
  const maintenanceMargin = initialMargin * MARGIN_CONFIG.MAINTENANCE_RATIO;
  const marginCallThreshold = initialMargin * MARGIN_CONFIG.MARGIN_CALL_RATIO;
  
  const leverageFactor = 1 / marginRate;
  
  const riskTier = getRiskTier(volatility, dominanceRatio, oracleConfidence);
  
  const optionsEligible = 
    oracleConfidence >= 0.50 && 
    volatility <= 0.85 && 
    riskTier !== 'EXTREME';
  
  const leverageEligible = 
    oracleConfidence >= MARGIN_CONFIG.LEVERAGE_GATES.minConfidence &&
    volatility <= MARGIN_CONFIG.LEVERAGE_GATES.maxVolatility &&
    exposureAgeDays >= MARGIN_CONFIG.LEVERAGE_GATES.minAge;
  
  return {
    initial_margin: Math.round(initialMargin * 100) / 100,
    maintenance_margin: Math.round(maintenanceMargin * 100) / 100,
    margin_call_threshold: Math.round(marginCallThreshold * 100) / 100,
    leverage_factor: Math.round(leverageFactor * 100) / 100,
    risk_tier: riskTier,
    options_eligible: optionsEligible,
    leverage_eligible: leverageEligible,
    impact_adjustment: impactAdjustment
  };
}

export async function computeAllMarginRequirements(): Promise<{
  processed: number;
  errors: number;
  requirements: MarginRequirement[];
}> {
  console.log('[HAMMER-MARGIN] Computing margin requirements for all active exposures...');
  
  const client = getClient();
  
  const { data: exposures, error: expError } = await client
    .from('exposure_definitions')
    .select('id, canonical_name, created_at')
    .eq('status', 'ACTIVE');
    
  if (expError || !exposures) {
    console.error('[HAMMER-MARGIN] Failed to fetch exposures:', expError?.message);
    return { processed: 0, errors: 1, requirements: [] };
  }
  
  console.log(`[HAMMER-MARGIN] Found ${exposures.length} active exposures`);
  
  const requirements: MarginRequirement[] = [];
  let errors = 0;
  
  for (const exp of exposures) {
    try {
      const { data: snapshot } = await client
        .from('exposure_valuation_snapshots')
        .select('total_value, volatility')
        .eq('exposure_id', exp.id)
        .order('valuation_date', { ascending: false })
        .limit(1)
        .single();
        
      const { data: components } = await client
        .from('exposure_components')
        .select('weight')
        .eq('exposure_id', exp.id)
        .order('weight', { ascending: false });
        
      const { data: confidence } = await client
        .from('oracle_confidence_snapshots')
        .select('confidence_score')
        .eq('exposure_id', exp.id)
        .order('snapshot_date', { ascending: false })
        .limit(1)
        .single();
        
      const notionalValue = parseFloat(snapshot?.total_value || 0);
      const volatility = parseFloat(snapshot?.volatility || 0.30);
      const dominanceRatio = components && components.length > 0 
        ? parseFloat(components[0].weight || 0)
        : 0.50;
      const oracleConfidence = (confidence?.confidence_score || 50) / 100;
      
      const createdAt = new Date(exp.created_at || Date.now());
      const ageDays = Math.floor((Date.now() - createdAt.getTime()) / (1000 * 60 * 60 * 24));
      
      const margin = computeMarginRequirement(
        notionalValue,
        volatility,
        dominanceRatio,
        oracleConfidence,
        ageDays
      );
      
      const requirement: MarginRequirement = {
        exposure_id: exp.id,
        canonical_name: exp.canonical_name,
        notional_value: notionalValue,
        volatility: volatility,
        dominance_ratio: dominanceRatio,
        oracle_confidence: oracleConfidence,
        leverage_factor: margin.leverage_factor,
        initial_margin: margin.initial_margin,
        maintenance_margin: margin.maintenance_margin,
        margin_call_threshold: margin.margin_call_threshold,
        risk_tier: margin.risk_tier,
        options_eligible: margin.options_eligible,
        leverage_eligible: margin.leverage_eligible,
        computed_at: new Date().toISOString()
      };
      
      requirements.push(requirement);
      
      await client
        .from('exposure_margin_requirements')
        .upsert({
          exposure_id: exp.id,
          notional_value: notionalValue,
          volatility: volatility,
          dominance_ratio: dominanceRatio,
          oracle_confidence: oracleConfidence,
          leverage_factor: margin.leverage_factor,
          initial_margin: margin.initial_margin,
          maintenance_margin: margin.maintenance_margin,
          margin_call_threshold: margin.margin_call_threshold,
          risk_tier: margin.risk_tier,
          options_eligible: margin.options_eligible,
          leverage_eligible: margin.leverage_eligible
        }, { onConflict: 'exposure_id' });
        
    } catch (err) {
      console.error(`[HAMMER-MARGIN] Error processing ${exp.canonical_name}:`, err);
      errors++;
    }
  }
  
  console.log(`[HAMMER-MARGIN] Complete: ${requirements.length} processed, ${errors} errors`);
  
  const byRisk = requirements.reduce((acc, r) => {
    acc[r.risk_tier] = (acc[r.risk_tier] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  
  console.log('[HAMMER-MARGIN] Risk distribution:', byRisk);
  console.log(`[HAMMER-MARGIN] Options eligible: ${requirements.filter(r => r.options_eligible).length}`);
  console.log(`[HAMMER-MARGIN] Leverage eligible: ${requirements.filter(r => r.leverage_eligible).length}`);
  
  return { processed: requirements.length, errors, requirements };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  computeAllMarginRequirements()
    .then(result => {
      console.log(`\n[HAMMER-MARGIN] Summary: ${result.processed} requirements computed`);
      process.exit(result.errors > 0 ? 1 : 0);
    })
    .catch(err => {
      console.error('[HAMMER-MARGIN] Fatal error:', err);
      process.exit(1);
    });
}
