/**
 * FIRM COMPETENCY SERVICE
 * 
 * Bridges canonical firms data to the pricing infrastructure.
 * Applies competency-based fee/spread modifiers to all trades.
 * 
 * Competency Effects:
 * - ELITE:    -20% fees, -25% spread, +2 fill priority
 * - STRONG:   -10% fees, -10% spread, +1 fill priority
 * - PASSABLE:   0% fees,   0% spread,  0 fill priority
 * - WEAK:     +10% fees, +15% spread, -1 fill priority
 * - AVOID:    +25% fees, +40% spread, -2 fill priority, +stress contribution
 * 
 * Usage:
 * - Call getTradeModifiers() before executing any trade
 * - Apply fee/spread adjustments to order execution
 * - Use fill priority to determine order queue position
 */

import {
  CANONICAL_FIRMS,
  FirmDefinition,
  CompetencyRating,
  AssetClass,
  ASSET_CLASSES,
  getFirmById
} from '../../data/canonicalFirms.js';

export interface CompetencyModifiers {
  feeMultiplier: number;
  spreadMultiplier: number;
  fillPriority: number;
  deskStressContribution: number;
  displayLabel: string;
}

export interface TradeModifiers {
  firmId: string;
  firmName: string;
  assetClass: AssetClass;
  competency: CompetencyRating;
  modifiers: CompetencyModifiers;
  effectiveFeeBps: number;
  effectiveSpreadBps: number;
  isRestricted: boolean;
  restrictionReason: string | null;
}

export interface FirmAssetCapability {
  firmId: string;
  assetClass: AssetClass;
  competency: CompetencyRating;
  canTrade: boolean;
  requiresApproval: boolean;
  maxPositionPercent: number;
  concentrationWarningPercent: number;
}

const COMPETENCY_EFFECTS: Record<CompetencyRating, CompetencyModifiers> = {
  ELITE: {
    feeMultiplier: 0.80,
    spreadMultiplier: 0.75,
    fillPriority: 2,
    deskStressContribution: 0,
    displayLabel: 'Elite Execution'
  },
  STRONG: {
    feeMultiplier: 0.90,
    spreadMultiplier: 0.90,
    fillPriority: 1,
    deskStressContribution: 0,
    displayLabel: 'Strong Execution'
  },
  PASSABLE: {
    feeMultiplier: 1.00,
    spreadMultiplier: 1.00,
    fillPriority: 0,
    deskStressContribution: 0,
    displayLabel: 'Standard Execution'
  },
  WEAK: {
    feeMultiplier: 1.10,
    spreadMultiplier: 1.15,
    fillPriority: -1,
    deskStressContribution: 0.05,
    displayLabel: 'Weak Execution'
  },
  AVOID: {
    feeMultiplier: 1.25,
    spreadMultiplier: 1.40,
    fillPriority: -2,
    deskStressContribution: 0.15,
    displayLabel: 'Avoid - High Risk'
  }
};

const BASE_FEE_BPS = 25;
const BASE_SPREAD_BPS = 15;

const MAX_POSITION_PERCENT: Record<CompetencyRating, number> = {
  ELITE: 0.25,
  STRONG: 0.20,
  PASSABLE: 0.15,
  WEAK: 0.10,
  AVOID: 0.05
};

const CONCENTRATION_WARNING: Record<CompetencyRating, number> = {
  ELITE: 0.20,
  STRONG: 0.15,
  PASSABLE: 0.10,
  WEAK: 0.07,
  AVOID: 0.03
};

export function getCompetencyModifiers(rating: CompetencyRating): CompetencyModifiers {
  return COMPETENCY_EFFECTS[rating];
}

export function getTradeModifiers(
  firmId: string,
  assetClass: AssetClass,
  brokerTier?: number
): TradeModifiers | null {
  const firm = getFirmById(firmId);
  if (!firm) {
    return null;
  }

  const competency = firm.competencies[assetClass];
  if (!competency) {
    return null;
  }

  const modifiers = COMPETENCY_EFFECTS[competency];
  
  let tierFeeAdjust = 1.0;
  if (brokerTier !== undefined) {
    tierFeeAdjust = Math.max(0.85, 1 - (brokerTier * 0.015));
  }

  const effectiveFeeBps = Math.round(BASE_FEE_BPS * modifiers.feeMultiplier * tierFeeAdjust);
  const effectiveSpreadBps = Math.round(BASE_SPREAD_BPS * modifiers.spreadMultiplier);

  const isRestricted = competency === 'AVOID' && brokerTier !== undefined && brokerTier < 5;
  const restrictionReason = isRestricted 
    ? `AVOID-rated assets require Senior VP (T5) or higher. Current tier: T${brokerTier}`
    : null;

  return {
    firmId,
    firmName: firm.name,
    assetClass,
    competency,
    modifiers,
    effectiveFeeBps,
    effectiveSpreadBps,
    isRestricted,
    restrictionReason
  };
}

export function getFirmAssetCapability(
  firmId: string,
  assetClass: AssetClass
): FirmAssetCapability | null {
  const firm = getFirmById(firmId);
  if (!firm) {
    return null;
  }

  const competency = firm.competencies[assetClass];
  if (!competency) {
    return null;
  }

  return {
    firmId,
    assetClass,
    competency,
    canTrade: competency !== 'AVOID',
    requiresApproval: competency === 'WEAK' || competency === 'AVOID',
    maxPositionPercent: MAX_POSITION_PERCENT[competency],
    concentrationWarningPercent: CONCENTRATION_WARNING[competency]
  };
}

export function getFirmCompetencyMatrix(firmId: string): Record<AssetClass, CompetencyRating> | null {
  const firm = getFirmById(firmId);
  if (!firm) {
    return null;
  }
  return { ...firm.competencies };
}

export function getEliteAssets(firmId: string): AssetClass[] {
  const firm = getFirmById(firmId);
  if (!firm) {
    return [];
  }
  return ASSET_CLASSES.filter(ac => firm.competencies[ac] === 'ELITE');
}

export function getAvoidAssets(firmId: string): AssetClass[] {
  const firm = getFirmById(firmId);
  if (!firm) {
    return [];
  }
  return ASSET_CLASSES.filter(ac => firm.competencies[ac] === 'AVOID');
}

export function calculateDeskStress(
  firmId: string,
  assetClassExposures: Record<AssetClass, number>
): number {
  const firm = getFirmById(firmId);
  if (!firm) {
    return 0;
  }

  let totalStress = 0;
  let totalExposure = 0;

  for (const [assetClass, exposure] of Object.entries(assetClassExposures)) {
    const competency = firm.competencies[assetClass as AssetClass];
    if (competency) {
      const stressContrib = COMPETENCY_EFFECTS[competency].deskStressContribution;
      totalStress += stressContrib * exposure;
      totalExposure += exposure;
    }
  }

  return totalExposure > 0 ? totalStress / totalExposure : 0;
}

export function getBestFirmForAsset(assetClass: AssetClass): FirmDefinition[] {
  return CANONICAL_FIRMS
    .filter(f => f.isActive && f.competencies[assetClass] === 'ELITE')
    .sort((a, b) => b.aumBillions - a.aumBillions);
}

export function compareFirmCompetencies(
  firmIdA: string,
  firmIdB: string,
  assetClass: AssetClass
): {
  firmA: { id: string; name: string; competency: CompetencyRating; feeBps: number };
  firmB: { id: string; name: string; competency: CompetencyRating; feeBps: number };
  recommendation: 'A' | 'B' | 'EQUAL';
  savingsBps: number;
} | null {
  const firmA = getFirmById(firmIdA);
  const firmB = getFirmById(firmIdB);
  
  if (!firmA || !firmB) {
    return null;
  }

  const modA = getTradeModifiers(firmIdA, assetClass);
  const modB = getTradeModifiers(firmIdB, assetClass);
  
  if (!modA || !modB) {
    return null;
  }

  const ratingOrder: CompetencyRating[] = ['ELITE', 'STRONG', 'PASSABLE', 'WEAK', 'AVOID'];
  const rankA = ratingOrder.indexOf(modA.competency);
  const rankB = ratingOrder.indexOf(modB.competency);

  let recommendation: 'A' | 'B' | 'EQUAL';
  if (rankA < rankB) {
    recommendation = 'A';
  } else if (rankB < rankA) {
    recommendation = 'B';
  } else {
    recommendation = 'EQUAL';
  }

  return {
    firmA: {
      id: firmIdA,
      name: firmA.name,
      competency: modA.competency,
      feeBps: modA.effectiveFeeBps
    },
    firmB: {
      id: firmIdB,
      name: firmB.name,
      competency: modB.competency,
      feeBps: modB.effectiveFeeBps
    },
    recommendation,
    savingsBps: Math.abs(modA.effectiveFeeBps - modB.effectiveFeeBps)
  };
}

export function getCompetencyLabel(rating: CompetencyRating): string {
  return COMPETENCY_EFFECTS[rating].displayLabel;
}

export function formatFeeDisplay(feeBps: number): string {
  return `${(feeBps / 100).toFixed(2)}%`;
}

export function formatSpreadDisplay(spreadBps: number): string {
  return `${spreadBps} bps`;
}

export {
  COMPETENCY_EFFECTS,
  BASE_FEE_BPS,
  BASE_SPREAD_BPS
};
