/**
 * PANEL PROFITS — BOND INDEX SERVICE (PHASE 3)
 * 
 * Implements ABI-100 (Anchor Bond Index) construction.
 * Weighting: RawWeight = Principal × StabilityScore × ProvenanceFactor
 * 
 * RULE: Index observes bonds. Index never changes bond prices or yields.
 */

import type { ProvenanceGrade } from './bondProvenance';

// ============================================================================
// CONSTANTS (LOCKED)
// ============================================================================

export const STABILITY_SCORES_BY_ERA: Record<string, number> = {
  'golden_age': 1.00,
  'silver_age': 0.85,
  'early_bronze': 0.75,
  'late_bronze_copper': 0.70,
  'modern_mainstream': 0.55,
  'independent': 0.50,
  'post_modern': 0.55,
};

export const PROVENANCE_FACTORS: Record<ProvenanceGrade, number> = {
  'anchor_grade': 1.05,
  'investment_grade': 1.00,
  'speculative_survivor': 0.95,
  'unrated': 0.90,
};

export const INDEX_CAPS = {
  SINGLE_BOND_MAX: 0.02,    // 2% per bond
  SINGLE_ISSUER_MAX: 0.05,  // 5% per issuer
  MIN_YEARS_TO_MATURITY: 0.5, // Exclude bonds near maturity
} as const;

// ============================================================================
// TYPES
// ============================================================================

export interface IndexConstituent {
  bondId: string;
  issuerId: string;
  principal: number;
  era: string;
  provenanceGrade: ProvenanceGrade;
  currentPrice: number;
  couponRate: number;
  yearsRemaining: number;
  currentYield: number;
}

export interface WeightedConstituent extends IndexConstituent {
  rawWeight: number;
  normalizedWeight: number;
}

export interface ABI100Index {
  indexId: string;
  name: string;
  generatedAt: Date;
  constituents: WeightedConstituent[];
  totalValue: number;
  weightedYield: number;
}

export interface ReconstitutionResult {
  constituents: IndexConstituent[];
  added: string[];
  removed: string[];
  retained: string[];
}

// ============================================================================
// WEIGHT CALCULATION
// ============================================================================

/**
 * Calculate raw and normalized weights for index constituents.
 * Formula: RawWeight = Principal × StabilityScore × ProvenanceFactor
 */
export function calculateIndexWeights(constituents: IndexConstituent[]): WeightedConstituent[] {
  if (constituents.length === 0) {
    return [];
  }
  
  // Calculate raw weights
  const withRawWeights = constituents.map(c => {
    const stabilityScore = STABILITY_SCORES_BY_ERA[c.era] ?? 0.50;
    const provenanceFactor = PROVENANCE_FACTORS[c.provenanceGrade] ?? 0.90;
    const rawWeight = c.principal * stabilityScore * provenanceFactor;
    
    return {
      ...c,
      rawWeight,
      normalizedWeight: 0, // Will be set below
    };
  });
  
  // Calculate total raw weight
  const totalRawWeight = withRawWeights.reduce((sum, c) => sum + c.rawWeight, 0);
  
  // Normalize weights to sum to 1.0
  return withRawWeights.map(c => ({
    ...c,
    normalizedWeight: totalRawWeight > 0 ? c.rawWeight / totalRawWeight : 0,
  }));
}

// ============================================================================
// WEIGHT CAP ENFORCEMENT
// ============================================================================

/**
 * Enforce single-bond (2%) and single-issuer (5%) weight caps.
 * Excess weight is redistributed proportionally to bonds that can absorb it.
 * 
 * Algorithm:
 * 1. Track which bonds/issuers are "frozen" (at their cap)
 * 2. Redistribute excess only to non-frozen bonds
 * 3. Repeat until stable
 * 4. If excess remains (all at caps), keep caps in place (sum may be < 1.0)
 */
export function enforceWeightCaps(constituents: WeightedConstituent[]): WeightedConstituent[] {
  if (constituents.length === 0) {
    return [];
  }
  
  let capped = [...constituents.map(c => ({ ...c }))];
  const frozenBonds = new Set<string>();
  const frozenIssuers = new Set<string>();
  
  let iterations = 0;
  const maxIterations = 50;
  
  while (iterations < maxIterations) {
    iterations++;
    let totalExcess = 0;
    
    // Step 1: Apply single bond cap (2%) - mark frozen
    for (const c of capped) {
      if (c.normalizedWeight > INDEX_CAPS.SINGLE_BOND_MAX && !frozenBonds.has(c.bondId)) {
        totalExcess += c.normalizedWeight - INDEX_CAPS.SINGLE_BOND_MAX;
        c.normalizedWeight = INDEX_CAPS.SINGLE_BOND_MAX;
        frozenBonds.add(c.bondId);
      }
    }
    
    // Step 2: Apply single issuer cap (5%) - mark frozen
    const issuerWeights = new Map<string, number>();
    for (const c of capped) {
      const current = issuerWeights.get(c.issuerId) ?? 0;
      issuerWeights.set(c.issuerId, current + c.normalizedWeight);
    }
    
    for (const [issuerId, issuerTotal] of issuerWeights) {
      if (issuerTotal > INDEX_CAPS.SINGLE_ISSUER_MAX && !frozenIssuers.has(issuerId)) {
        const scaleFactor = INDEX_CAPS.SINGLE_ISSUER_MAX / issuerTotal;
        const issuerExcess = issuerTotal - INDEX_CAPS.SINGLE_ISSUER_MAX;
        totalExcess += issuerExcess;
        
        for (const c of capped) {
          if (c.issuerId === issuerId) {
            c.normalizedWeight *= scaleFactor;
            frozenBonds.add(c.bondId); // All bonds from capped issuer are frozen
          }
        }
        frozenIssuers.add(issuerId);
      }
    }
    
    // If no excess, we're done
    if (totalExcess < 0.0001) {
      break;
    }
    
    // Step 3: Find bonds that can absorb excess
    const absorbingBonds = capped.filter(c => {
      if (frozenBonds.has(c.bondId)) return false;
      if (frozenIssuers.has(c.issuerId)) return false;
      
      // Check if this bond's issuer has room
      const issuerCurrentWeight = capped
        .filter(x => x.issuerId === c.issuerId)
        .reduce((sum, x) => sum + x.normalizedWeight, 0);
      
      return c.normalizedWeight < INDEX_CAPS.SINGLE_BOND_MAX &&
             issuerCurrentWeight < INDEX_CAPS.SINGLE_ISSUER_MAX;
    });
    
    // If no bonds can absorb, we're done (caps respected, sum may be < 1.0)
    if (absorbingBonds.length === 0) {
      break;
    }
    
    // Redistribute excess proportionally to absorbing bonds
    const absorbingTotal = absorbingBonds.reduce((sum, c) => sum + c.normalizedWeight, 0);
    
    for (const c of absorbingBonds) {
      const share = absorbingTotal > 0 
        ? c.normalizedWeight / absorbingTotal 
        : 1 / absorbingBonds.length;
      
      // Calculate how much this bond can absorb before hitting its cap
      const bondRoom = INDEX_CAPS.SINGLE_BOND_MAX - c.normalizedWeight;
      
      // Calculate issuer's room
      const issuerCurrentWeight = capped
        .filter(x => x.issuerId === c.issuerId)
        .reduce((sum, x) => sum + x.normalizedWeight, 0);
      const issuerRoom = INDEX_CAPS.SINGLE_ISSUER_MAX - issuerCurrentWeight;
      
      const maxAbsorb = Math.min(bondRoom, issuerRoom, totalExcess * share);
      c.normalizedWeight += Math.max(0, maxAbsorb);
    }
  }
  
  // Final step: normalize only if total < 1.0 and there's room to grow
  // This handles cases where caps allow sum > total bonds at cap
  const totalWeight = capped.reduce((sum, c) => sum + c.normalizedWeight, 0);
  
  if (totalWeight > 0 && totalWeight < 1.0) {
    // Only scale up non-frozen bonds that have room
    const unfrozenBonds = capped.filter(c => !frozenBonds.has(c.bondId));
    
    if (unfrozenBonds.length > 0) {
      const unfrozenTotal = unfrozenBonds.reduce((sum, c) => sum + c.normalizedWeight, 0);
      const deficit = 1.0 - totalWeight;
      
      for (const c of unfrozenBonds) {
        if (unfrozenTotal > 0) {
          const share = c.normalizedWeight / unfrozenTotal;
          const bondRoom = INDEX_CAPS.SINGLE_BOND_MAX - c.normalizedWeight;
          const addition = Math.min(bondRoom, deficit * share);
          c.normalizedWeight += Math.max(0, addition);
        }
      }
    }
  }
  
  return capped;
}

// ============================================================================
// RECONSTITUTION (QUARTERLY)
// ============================================================================

/**
 * Quarterly reconstitution: add/remove constituents based on eligibility.
 * Eligible bonds must:
 * - Have years remaining > MIN_YEARS_TO_MATURITY
 * - Be governance-compliant (assumed by caller)
 * - Have active outstanding principal (assumed by caller)
 */
export function reconstitute(
  currentConstituents: IndexConstituent[],
  eligibleBonds: IndexConstituent[]
): ReconstitutionResult {
  const currentIds = new Set(currentConstituents.map(c => c.bondId));
  const eligibleIds = new Set(eligibleBonds.map(c => c.bondId));
  
  // Filter eligible bonds for maturity constraint
  const filtered = eligibleBonds.filter(
    b => b.yearsRemaining > INDEX_CAPS.MIN_YEARS_TO_MATURITY
  );
  const filteredIds = new Set(filtered.map(c => c.bondId));
  
  const added: string[] = [];
  const removed: string[] = [];
  const retained: string[] = [];
  
  // Find bonds to add (in eligible, not in current)
  for (const id of filteredIds) {
    if (!currentIds.has(id)) {
      added.push(id);
    } else {
      retained.push(id);
    }
  }
  
  // Find bonds to remove (in current, not in eligible or near maturity)
  for (const id of currentIds) {
    if (!filteredIds.has(id)) {
      removed.push(id);
    }
  }
  
  return {
    constituents: filtered,
    added,
    removed,
    retained,
  };
}

// ============================================================================
// REBALANCE (MONTHLY)
// ============================================================================

/**
 * Monthly rebalance: adjust weights only, no constituent changes.
 * Recalculates weights based on current principal/stability/provenance.
 */
export function rebalanceWeights(index: ABI100Index): ABI100Index {
  // Recalculate weights for existing constituents
  const reweighted = calculateIndexWeights(index.constituents);
  const capped = enforceWeightCaps(reweighted);
  
  return {
    ...index,
    constituents: capped,
    generatedAt: new Date(),
    weightedYield: calculateWeightedYield(capped),
  };
}

// ============================================================================
// INDEX YIELD CALCULATION
// ============================================================================

/**
 * Calculate weighted average yield for the index.
 */
export function getIndexYield(index: ABI100Index): number {
  return calculateWeightedYield(index.constituents);
}

function calculateWeightedYield(constituents: WeightedConstituent[]): number {
  if (constituents.length === 0) {
    return 0;
  }
  
  let weightedSum = 0;
  for (const c of constituents) {
    weightedSum += c.currentYield * c.normalizedWeight;
  }
  
  return Math.round(weightedSum * 10000) / 10000; // 4 decimal precision
}

// ============================================================================
// INDEX CONSTRUCTION (FULL PIPELINE)
// ============================================================================

/**
 * Build complete ABI-100 index from eligible bonds.
 */
export function buildABI100Index(eligibleBonds: IndexConstituent[]): ABI100Index {
  // Calculate and cap weights
  const weighted = calculateIndexWeights(eligibleBonds);
  const capped = enforceWeightCaps(weighted);
  
  // Calculate total value and yield
  const totalValue = capped.reduce((sum, c) => sum + c.currentPrice * c.normalizedWeight, 0);
  const weightedYield = calculateWeightedYield(capped);
  
  return {
    indexId: 'abi-100',
    name: 'Anchor Bond Index 100',
    generatedAt: new Date(),
    constituents: capped,
    totalValue: Math.round(totalValue * 100) / 100,
    weightedYield,
  };
}

// ============================================================================
// INDEX STATISTICS
// ============================================================================

export interface IndexStatistics {
  constituentCount: number;
  totalPrincipal: number;
  totalMarketValue: number;
  weightedYield: number;
  weightedDuration: number;
  topIssuers: { issuerId: string; weight: number }[];
  eraDistribution: { era: string; weight: number }[];
}

export function getIndexStatistics(index: ABI100Index): IndexStatistics {
  const totalPrincipal = index.constituents.reduce((sum, c) => sum + c.principal * c.normalizedWeight, 0);
  const totalMarketValue = index.constituents.reduce((sum, c) => sum + c.currentPrice * c.normalizedWeight, 0);
  const weightedDuration = index.constituents.reduce((sum, c) => sum + c.yearsRemaining * c.normalizedWeight, 0);
  
  // Aggregate by issuer
  const issuerWeights = new Map<string, number>();
  for (const c of index.constituents) {
    const current = issuerWeights.get(c.issuerId) ?? 0;
    issuerWeights.set(c.issuerId, current + c.normalizedWeight);
  }
  const topIssuers = Array.from(issuerWeights.entries())
    .map(([issuerId, weight]) => ({ issuerId, weight }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 10);
  
  // Aggregate by era
  const eraWeights = new Map<string, number>();
  for (const c of index.constituents) {
    const current = eraWeights.get(c.era) ?? 0;
    eraWeights.set(c.era, current + c.normalizedWeight);
  }
  const eraDistribution = Array.from(eraWeights.entries())
    .map(([era, weight]) => ({ era, weight }))
    .sort((a, b) => b.weight - a.weight);
  
  return {
    constituentCount: index.constituents.length,
    totalPrincipal: Math.round(totalPrincipal * 100) / 100,
    totalMarketValue: Math.round(totalMarketValue * 100) / 100,
    weightedYield: index.weightedYield,
    weightedDuration: Math.round(weightedDuration * 100) / 100,
    topIssuers,
    eraDistribution,
  };
}
