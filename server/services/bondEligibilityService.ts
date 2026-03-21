/**
 * PANEL PROFITS — BOND ELIGIBILITY SERVICE (PHASE 1)
 * 
 * Determines which assets may issue bonds based on stability,
 * confidence, and era constraints.
 * 
 * RULE: Only assets that behave as long-term stores of value may issue bonds.
 * If an asset's value is driven by hype, narrative, or short-term volatility, it is equity-only.
 */

// ============================================================================
// ELIGIBILITY THRESHOLDS (LOCKED)
// ============================================================================

export const ELIGIBILITY_THRESHOLDS = {
  AVE_VOLATILITY_MAX: 0.15,      // Must be <= 0.15
  WAV_CONFIDENCE_MIN: 0.70,      // Must be >= 70%
  CENSUS_CONFIDENCE_MIN: 0.60,   // Must be >= 60%
  MIN_PRICING_SOURCES: 3,        // Must have >= 3 sources
  MIN_ASSET_AGE_YEARS: 5,        // Must be >= 5 years old
  WAV_FLOOR: 50,                 // Minimum WAV for bond issuance
} as const;

// Era eligibility (locked)
export const ERA_ELIGIBILITY: Record<string, 'eligible' | 'selective' | 'ineligible'> = {
  'golden_age': 'eligible',
  'silver_age': 'eligible',
  'early_bronze': 'eligible',
  'late_bronze_copper': 'selective',
  'modern_mainstream': 'selective',  // Keys only
  'independent': 'selective',         // Proven survivors only
  'post_modern': 'ineligible',        // Too new
} as const;

// ============================================================================
// TYPES
// ============================================================================

export interface EligibilityInput {
  assetId: string;
  assetName: string;
  era: string;
  yearPublished: number;
  wavConditioned: number;
  aveVolatility: number;
  wavConfidence: number;
  censusConfidence: number;
  pricingSources: number;
  isKey?: boolean;              // For modern keys
  hasProvenDemand?: boolean;    // For independents
  flags?: {
    speculative?: boolean;
    eventDriven?: boolean;
    memeSpike?: boolean;
  };
}

export interface EligibilityResult {
  eligible: boolean;
  issuanceCap: number;          // Maximum bond principal allowed
  recommendedCapPercent: number; // Suggested issuance percentage
  stabilityScore: number;       // For ABI-100 weighting
  riskWeight: number;           // For portfolio calculations
  reasons: string[];            // Why eligible or not
  disqualifiers: string[];      // Hard fails
}

// ============================================================================
// HARD DISQUALIFIER CHECK
// ============================================================================

function checkHardDisqualifiers(input: EligibilityInput): string[] {
  const disqualifiers: string[] = [];
  
  // WAV floor
  if (input.wavConditioned < ELIGIBILITY_THRESHOLDS.WAV_FLOOR) {
    disqualifiers.push(`WAV ($${input.wavConditioned}) below minimum floor ($${ELIGIBILITY_THRESHOLDS.WAV_FLOOR})`);
  }
  
  // Pricing sources
  if (input.pricingSources < ELIGIBILITY_THRESHOLDS.MIN_PRICING_SOURCES) {
    disqualifiers.push(`Fewer than ${ELIGIBILITY_THRESHOLDS.MIN_PRICING_SOURCES} pricing sources (${input.pricingSources})`);
  }
  
  // Census volatility (high volatility = ineligible)
  if (input.aveVolatility > ELIGIBILITY_THRESHOLDS.AVE_VOLATILITY_MAX) {
    disqualifiers.push(`AVE volatility (${(input.aveVolatility * 100).toFixed(1)}%) exceeds limit (${ELIGIBILITY_THRESHOLDS.AVE_VOLATILITY_MAX * 100}%)`);
  }
  
  // WAV confidence
  if (input.wavConfidence < ELIGIBILITY_THRESHOLDS.WAV_CONFIDENCE_MIN) {
    disqualifiers.push(`WAV confidence (${(input.wavConfidence * 100).toFixed(1)}%) below minimum (${ELIGIBILITY_THRESHOLDS.WAV_CONFIDENCE_MIN * 100}%)`);
  }
  
  // Census confidence
  if (input.censusConfidence < ELIGIBILITY_THRESHOLDS.CENSUS_CONFIDENCE_MIN) {
    disqualifiers.push(`Census confidence (${(input.censusConfidence * 100).toFixed(1)}%) below minimum (${ELIGIBILITY_THRESHOLDS.CENSUS_CONFIDENCE_MIN * 100}%)`);
  }
  
  // Asset age
  const currentYear = new Date().getFullYear();
  const assetAge = currentYear - input.yearPublished;
  if (assetAge < ELIGIBILITY_THRESHOLDS.MIN_ASSET_AGE_YEARS) {
    disqualifiers.push(`Asset too young (${assetAge} years, minimum ${ELIGIBILITY_THRESHOLDS.MIN_ASSET_AGE_YEARS})`);
  }
  
  // Speculative flags
  if (input.flags?.speculative) {
    disqualifiers.push('Asset flagged as speculative');
  }
  if (input.flags?.eventDriven) {
    disqualifiers.push('Asset flagged as event-driven');
  }
  if (input.flags?.memeSpike) {
    disqualifiers.push('Asset flagged as meme-driven spike');
  }
  
  return disqualifiers;
}

// ============================================================================
// ERA-BASED ELIGIBILITY
// ============================================================================

function checkEraEligibility(input: EligibilityInput): { eligible: boolean; reason: string } {
  const eraStatus = ERA_ELIGIBILITY[input.era] ?? 'ineligible';
  
  if (eraStatus === 'eligible') {
    return { eligible: true, reason: `${input.era} era is bond-eligible by default` };
  }
  
  if (eraStatus === 'selective') {
    // Modern mainstream: keys only
    if (input.era === 'modern_mainstream') {
      if (input.isKey) {
        return { eligible: true, reason: 'Modern mainstream key issue' };
      }
      return { eligible: false, reason: 'Modern non-keys are not bond-eligible' };
    }
    
    // Independent: proven survivors only
    if (input.era === 'independent') {
      if (input.hasProvenDemand) {
        return { eligible: true, reason: 'Independent with proven survivorship and demand' };
      }
      return { eligible: false, reason: 'Independent without proven demand not bond-eligible' };
    }
    
    // Late bronze/copper: selective
    if (input.era === 'late_bronze_copper') {
      return { eligible: true, reason: 'Late Bronze/Copper era selectively eligible' };
    }
  }
  
  return { eligible: false, reason: `${input.era} era is not bond-eligible` };
}

// ============================================================================
// ISSUANCE CAP CALCULATION
// ============================================================================

function calculateIssuanceCap(era: string, wavConditioned: number): { cap: number; percent: number } {
  // Maximum is always 40% of WAV
  const maxPercent = 0.40;
  
  // Recommended percentages by era
  const recommendedPercents: Record<string, number> = {
    'golden_age': 0.35,          // 35% - blue chip
    'silver_age': 0.30,          // 30%
    'early_bronze': 0.25,        // 25%
    'late_bronze_copper': 0.20,  // 20%
    'modern_mainstream': 0.15,   // 15% - keys only
    'independent': 0.10,         // 10% - conservative
    'post_modern': 0.00,         // 0% - ineligible
  };
  
  const percent = recommendedPercents[era] ?? 0.10;
  const cap = wavConditioned * maxPercent; // Always use max 40% for cap
  
  return { cap, percent };
}

// ============================================================================
// STABILITY SCORE (FOR ABI-100)
// ============================================================================

function getStabilityScore(era: string): number {
  const scores: Record<string, number> = {
    'golden_age': 1.00,
    'silver_age': 0.85,
    'early_bronze': 0.75,
    'late_bronze_copper': 0.70,
    'modern_mainstream': 0.55,
    'independent': 0.50,
    'post_modern': 0.40,
  };
  
  return scores[era] ?? 0.50;
}

// ============================================================================
// RISK WEIGHT (FOR PORTFOLIO)
// ============================================================================

function getRiskWeight(era: string): number {
  const weights: Record<string, number> = {
    'golden_age': 0.25,
    'silver_age': 0.35,
    'early_bronze': 0.50,
    'late_bronze_copper': 0.50,
    'modern_mainstream': 0.65,
    'independent': 0.80,
    'post_modern': 0.90,
  };
  
  return weights[era] ?? 0.75;
}

// ============================================================================
// MAIN ELIGIBILITY CHECK
// ============================================================================

export function checkBondEligibility(input: EligibilityInput): EligibilityResult {
  const reasons: string[] = [];
  const disqualifiers = checkHardDisqualifiers(input);
  
  // If any hard disqualifier, immediately ineligible
  if (disqualifiers.length > 0) {
    return {
      eligible: false,
      issuanceCap: 0,
      recommendedCapPercent: 0,
      stabilityScore: 0,
      riskWeight: 1.0,
      reasons: [],
      disqualifiers
    };
  }
  
  // Check era eligibility
  const eraCheck = checkEraEligibility(input);
  if (!eraCheck.eligible) {
    return {
      eligible: false,
      issuanceCap: 0,
      recommendedCapPercent: 0,
      stabilityScore: getStabilityScore(input.era),
      riskWeight: getRiskWeight(input.era),
      reasons: [],
      disqualifiers: [eraCheck.reason]
    };
  }
  
  reasons.push(eraCheck.reason);
  
  // Add confidence reasons
  reasons.push(`WAV confidence: ${(input.wavConfidence * 100).toFixed(1)}%`);
  reasons.push(`Census confidence: ${(input.censusConfidence * 100).toFixed(1)}%`);
  reasons.push(`AVE volatility: ${(input.aveVolatility * 100).toFixed(1)}%`);
  
  // Calculate issuance cap
  const { cap, percent } = calculateIssuanceCap(input.era, input.wavConditioned);
  
  return {
    eligible: true,
    issuanceCap: Math.round(cap * 100) / 100,
    recommendedCapPercent: percent,
    stabilityScore: getStabilityScore(input.era),
    riskWeight: getRiskWeight(input.era),
    reasons,
    disqualifiers: []
  };
}

// ============================================================================
// ISSUANCE VALIDATION
// ============================================================================

export interface IssuanceValidationInput {
  requestedPrincipal: number;
  existingOutstanding: number;
  issuanceCap: number;
  wavConditioned: number;
}

export interface IssuanceValidationResult {
  allowed: boolean;
  maxAllowed: number;
  reason: string;
}

export function validateBondIssuance(input: IssuanceValidationInput): IssuanceValidationResult {
  const { requestedPrincipal, existingOutstanding, issuanceCap, wavConditioned } = input;
  
  // Check cumulative cap
  const totalAfterIssuance = existingOutstanding + requestedPrincipal;
  const absoluteMax = wavConditioned * 0.40; // 40% of WAV
  
  if (totalAfterIssuance > absoluteMax) {
    return {
      allowed: false,
      maxAllowed: Math.max(0, absoluteMax - existingOutstanding),
      reason: `Issuance would exceed cumulative cap (${totalAfterIssuance.toFixed(2)} > ${absoluteMax.toFixed(2)})`
    };
  }
  
  if (totalAfterIssuance > issuanceCap) {
    return {
      allowed: false,
      maxAllowed: Math.max(0, issuanceCap - existingOutstanding),
      reason: `Issuance would exceed era-recommended cap`
    };
  }
  
  return {
    allowed: true,
    maxAllowed: issuanceCap - existingOutstanding,
    reason: 'Issuance within allowed limits'
  };
}
