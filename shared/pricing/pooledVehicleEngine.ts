/**
 * POOLED VEHICLE PRICING ENGINE
 * 
 * VALIDITY DECLARATION — POOLED VEHICLE NAV
 * PATH: MODELED
 * Price Domain: TRADING (SIMULATED)
 * NAV is computed from constituent TSP (Trading Share Price), not canonical prices.
 * Canonical prices are reference-only and must not be used for NAV.
 * 
 * INVARIANT: "Funds are policy layers, not pricing engines."
 * - Pooled vehicles do NOT invent prices
 * - Pooled vehicles do NOT apply decay or volatility
 * - Fees are declared parameters, not inferred
 * - NAV = Σ(weight_i × TSP_i) - fees
 * 
 * Covers: ETF, Mutual Fund, Index Fund, REIT
 * 
 * Formula: NAV = Σ(weight_i × TSP_i) - fees
 * Settlement: Shares (ETF/Index) or Cash (Mutual Fund)
 * 
 * ETFs enforce publisher caps from PPiB system.
 */

import { getPublisherETFMaxWeight } from './anchorDerivation.js';

export type PooledVehicleType = 'etf' | 'mutual_fund' | 'index_fund' | 'reit';

export interface PooledHolding {
  assetId: string;
  assetSymbol: string;
  tsp: number;
  weight: number;
  publisher?: string;
}

export interface PooledVehicleInput {
  vehicleId: string;
  vehicleName: string;
  vehicleType: PooledVehicleType;
  subclass: string;
  holdings: PooledHolding[];
  managementFee?: number;
  performanceFee?: number;
  totalShares?: number;
}

export interface NAVResult {
  vehicleId: string;
  vehicleType: PooledVehicleType;
  nav: number;
  navPerShare: number;
  totalHoldings: number;
  settlementType: 'shares' | 'cash';
  fees: {
    managementFee: number;
    performanceFee: number;
    totalFees: number;
  };
  breakdown: {
    grossNAV: number;
    netNAV: number;
    weightedTSPSum: number;
  };
  publisherConcentration?: Record<string, number>;
}

export function calculateETFNav(input: PooledVehicleInput): NAVResult {
  const {
    vehicleId,
    vehicleName,
    vehicleType,
    holdings,
    managementFee = 0.001,
    totalShares = 1000000
  } = input;

  const enforcedHoldings = enforcePublisherCapsWithConservation(holdings);

  const grossNAV = enforcedHoldings.reduce((sum, h) => {
    return sum + (h.tsp * h.weight);
  }, 0);

  const totalFees = grossNAV * managementFee;
  const netNAV = grossNAV - totalFees;

  const publisherWeights: Record<string, number> = {};
  enforcedHoldings.forEach(h => {
    const pub = h.publisher || 'unknown';
    publisherWeights[pub] = (publisherWeights[pub] || 0) + h.weight;
  });

  return {
    vehicleId,
    vehicleType,
    nav: netNAV * totalShares,
    navPerShare: netNAV,
    totalHoldings: holdings.length,
    settlementType: 'shares',
    fees: {
      managementFee,
      performanceFee: 0,
      totalFees
    },
    breakdown: {
      grossNAV,
      netNAV,
      weightedTSPSum: grossNAV
    },
    publisherConcentration: publisherWeights
  };
}

function enforcePublisherCapsWithConservation(holdings: PooledHolding[]): PooledHolding[] {
  const publisherCaps: Record<string, number> = {};
  holdings.forEach(h => {
    const pub = h.publisher || 'unknown';
    if (!publisherCaps[pub]) {
      publisherCaps[pub] = getPublisherETFMaxWeight(pub);
    }
  });

  const originalTotal = holdings.reduce((sum, h) => sum + h.weight, 0);
  if (originalTotal === 0) return holdings;

  const normalizedInput = holdings.map(h => ({
    ...h,
    weight: h.weight / originalTotal
  }));

  let currentHoldings = normalizedInput.map(h => ({ ...h }));
  const maxIterations = 10;
  
  for (let iteration = 0; iteration < maxIterations; iteration++) {
    const publisherTotals: Record<string, number> = {};
    currentHoldings.forEach(h => {
      const pub = h.publisher || 'unknown';
      publisherTotals[pub] = (publisherTotals[pub] || 0) + h.weight;
    });

    let excessTotal = 0;
    const breachedPublishers: Record<string, number> = {};
    
    for (const pub in publisherTotals) {
      const cap = publisherCaps[pub];
      if (publisherTotals[pub] > cap) {
        const excess = publisherTotals[pub] - cap;
        excessTotal += excess;
        breachedPublishers[pub] = excess;
      }
    }

    if (excessTotal < 0.0001) break;

    currentHoldings = currentHoldings.map(h => {
      const pub = h.publisher || 'unknown';
      if (breachedPublishers[pub]) {
        const cap = publisherCaps[pub];
        const scaleFactor = cap / publisherTotals[pub];
        return { ...h, weight: h.weight * scaleFactor };
      }
      return h;
    });

    const currentTotal = currentHoldings.reduce((sum, h) => sum + h.weight, 0);
    const remainingExcess = 1 - currentTotal;

    if (remainingExcess < 0.0001) continue;

    const uncappedHoldings: { index: number; pub: string; headroom: number; weight: number }[] = [];
    const newPublisherTotals: Record<string, number> = {};
    currentHoldings.forEach(h => {
      const pub = h.publisher || 'unknown';
      newPublisherTotals[pub] = (newPublisherTotals[pub] || 0) + h.weight;
    });

    currentHoldings.forEach((h, i) => {
      const pub = h.publisher || 'unknown';
      const cap = publisherCaps[pub];
      const currentPubTotal = newPublisherTotals[pub];
      const headroom = cap - currentPubTotal;
      
      if (headroom > 0.0001) {
        uncappedHoldings.push({ index: i, pub, headroom, weight: h.weight });
      }
    });

    if (uncappedHoldings.length === 0) {
      break;
    }

    const totalHeadroom = uncappedHoldings.reduce((sum, u) => sum + u.headroom, 0);
    const redistributable = Math.min(remainingExcess, totalHeadroom);

    uncappedHoldings.forEach(u => {
      const share = (u.headroom / totalHeadroom) * redistributable;
      currentHoldings[u.index].weight += share;
    });
  }

  const finalPublisherTotals: Record<string, number> = {};
  currentHoldings.forEach(h => {
    const pub = h.publisher || 'unknown';
    finalPublisherTotals[pub] = (finalPublisherTotals[pub] || 0) + h.weight;
  });

  for (const pub in finalPublisherTotals) {
    const cap = publisherCaps[pub];
    if (finalPublisherTotals[pub] > cap + 0.001) {
      throw new Error(`CONSERVATION VIOLATION: ETF publisher ${pub} weight ${finalPublisherTotals[pub].toFixed(4)} exceeds hard cap ${cap}. Cannot construct compliant ETF.`);
    }
  }

  return currentHoldings;
}

export function calculateMutualFundNav(input: PooledVehicleInput): NAVResult {
  const {
    vehicleId,
    holdings,
    managementFee = 0.015,
    performanceFee = 0,
    totalShares = 1000000
  } = input;

  const grossNAV = holdings.reduce((sum, h) => {
    return sum + (h.tsp * h.weight);
  }, 0);

  const totalFees = grossNAV * (managementFee + performanceFee);
  const netNAV = grossNAV - totalFees;

  return {
    vehicleId,
    vehicleType: 'mutual_fund',
    nav: netNAV * totalShares,
    navPerShare: netNAV,
    totalHoldings: holdings.length,
    settlementType: 'cash',
    fees: {
      managementFee,
      performanceFee,
      totalFees
    },
    breakdown: {
      grossNAV,
      netNAV,
      weightedTSPSum: grossNAV
    }
  };
}

export function calculateIndexFundNav(input: PooledVehicleInput): NAVResult {
  const result = calculateETFNav({
    ...input,
    managementFee: 0.001
  });
  
  return {
    ...result,
    vehicleType: 'index_fund'
  };
}

export interface REITInput extends PooledVehicleInput {
  rentalIncome: number;
  lendingFees: number;
  operatingCosts: number;
}

export function calculateREITValue(input: REITInput): NAVResult {
  const {
    vehicleId,
    rentalIncome,
    lendingFees,
    operatingCosts,
    totalShares = 1000000
  } = input;

  const ffo = rentalIncome + lendingFees - operatingCosts;
  const navPerShare = ffo / totalShares;

  return {
    vehicleId,
    vehicleType: 'reit',
    nav: ffo,
    navPerShare,
    totalHoldings: 0,
    settlementType: 'cash',
    fees: {
      managementFee: 0,
      performanceFee: 0,
      totalFees: 0
    },
    breakdown: {
      grossNAV: ffo,
      netNAV: ffo,
      weightedTSPSum: ffo
    }
  };
}

export function redistributeExcessWeight(
  holdings: PooledHolding[],
  publisherCaps: Record<string, number>
): PooledHolding[] {
  const publisherTotals: Record<string, number> = {};
  
  holdings.forEach(h => {
    const pub = h.publisher || 'unknown';
    publisherTotals[pub] = (publisherTotals[pub] || 0) + h.weight;
  });

  let excessWeight = 0;
  const cappedHoldings = holdings.map(h => {
    const pub = h.publisher || 'unknown';
    const cap = publisherCaps[pub] || 0.30;
    const pubTotal = publisherTotals[pub];
    
    if (pubTotal > cap) {
      const scaleFactor = cap / pubTotal;
      const originalWeight = h.weight;
      const newWeight = h.weight * scaleFactor;
      excessWeight += originalWeight - newWeight;
      return { ...h, weight: newWeight };
    }
    return h;
  });

  if (excessWeight > 0) {
    const uncappedHoldings = cappedHoldings.filter(h => {
      const pub = h.publisher || 'unknown';
      return publisherTotals[pub] <= (publisherCaps[pub] || 0.30);
    });
    
    const uncappedTotal = uncappedHoldings.reduce((sum, h) => sum + h.weight, 0);
    
    return cappedHoldings.map(h => {
      const pub = h.publisher || 'unknown';
      if (publisherTotals[pub] <= (publisherCaps[pub] || 0.30)) {
        const redistribution = (h.weight / uncappedTotal) * excessWeight;
        return { ...h, weight: h.weight + redistribution };
      }
      return h;
    });
  }

  return cappedHoldings;
}
