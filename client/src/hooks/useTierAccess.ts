/**
 * TIER ACCESS HOOK — READ-ONLY FEATURE GATING
 * 
 * PANEL PROFITS SUBSCRIPTION TIERS — LOCKED SPECIFICATION
 * Tiers: Observer (Free) → Scout ($4.99) → Analyst ($9.99) → Strategist ($12.00) → Architect ($20.00)
 * 
 * Usage:
 *   const { tier, features, canAccess, isLocked } = useTierAccess();
 *   
 *   if (features.oracleConfidence) { ... }
 *   if (canAccess('oracleStability')) { ... }
 *   if (isLocked('exports')) { ... }
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Tier = 
  | "observer"
  | "scout"
  | "analyst"
  | "strategist"
  | "architect";

export const TierRank: Record<Tier, number> = {
  observer: 0,
  scout: 1,
  analyst: 2,
  strategist: 3,
  architect: 4,
};

export const TierPricing: Record<Tier, number> = {
  observer: 0,
  scout: 4.99,
  analyst: 9.99,
  strategist: 12.00,
  architect: 20.00,
};

export const TierLabels: Record<Tier, string> = {
  observer: "Observer",
  scout: "Scout",
  analyst: "Analyst",
  strategist: "Strategist",
  architect: "Architect",
};

export const TierFantasies: Record<Tier, string> = {
  observer: "You're watching the market breathe.",
  scout: "You see movement before the crowd.",
  analyst: "You interpret signals, not noise.",
  strategist: "You plan moves, not reactions.",
  architect: "You shape the market's understanding.",
};

export type WatchlistAccess = "unlimited" | "limited";
export type PaperTradingAccess = "full" | "14-day" | "expired";
export type NarrativeAccess = "full" | "partial" | "preview" | "none";
export type CanonicalAccess = "full" | "preview" | "none";
export type HistoricalAccess = "full" | "limited" | "none";

export interface TierFeatures {
  viewAssets: boolean;
  livePrices: boolean;
  delayedPrices: boolean;
  watchlists: WatchlistAccess;
  
  paperTrading: PaperTradingAccess;
  tradeReplay: boolean;
  
  oracleSentiment: boolean;
  oracleConfidence: boolean;
  oracleStability: boolean;
  oracleNarrative: NarrativeAccess;
  oracleVersioning: boolean;
  
  ppibSpeculative: boolean;
  ppibProbable: boolean;
  ppibVerified: boolean;
  ppibCanonical: CanonicalAccess;
  
  comparisons: boolean;
  historicalDepth: HistoricalAccess;
  
  exports: boolean;
  priorityCompute: boolean;
}

export const hasFeature = (tier: Tier): TierFeatures => ({
  viewAssets: true,
  livePrices: true,
  delayedPrices: tier === "observer",
  watchlists: TierRank[tier] >= 1 ? "unlimited" : "limited",

  paperTrading: tier === "observer" ? "14-day" : "full",
  tradeReplay: TierRank[tier] >= 4,

  oracleSentiment: true,
  oracleConfidence: TierRank[tier] >= 1,
  oracleStability: TierRank[tier] >= 2,
  oracleNarrative:
    TierRank[tier] >= 4
      ? "full"
      : TierRank[tier] >= 3
      ? "partial"
      : TierRank[tier] >= 2
      ? "preview"
      : "none",
  oracleVersioning: TierRank[tier] >= 4,

  ppibSpeculative: true,
  ppibProbable: TierRank[tier] >= 1,
  ppibVerified: TierRank[tier] >= 2,
  ppibCanonical:
    TierRank[tier] >= 4
      ? "full"
      : TierRank[tier] >= 3
      ? "preview"
      : "none",

  comparisons: TierRank[tier] >= 2,
  historicalDepth:
    TierRank[tier] >= 3
      ? "full"
      : TierRank[tier] >= 2
      ? "limited"
      : "none",

  exports: TierRank[tier] >= 4,
  priorityCompute: TierRank[tier] >= 4,
});

export const getMinimumTierFor = (feature: keyof TierFeatures): Tier => {
  const tiers: Tier[] = ["observer", "scout", "analyst", "strategist", "architect"];
  for (const tier of tiers) {
    const features = hasFeature(tier);
    const value = features[feature];
    if (typeof value === "boolean" && value) return tier;
    if (typeof value === "string" && value !== "none" && value !== "limited" && value !== "14-day" && value !== "expired") return tier;
  }
  return "architect";
};

export const TIER_ORDER: Tier[] = ["observer", "scout", "analyst", "strategist", "architect"];

export const getNextTier = (current: Tier): Tier | null => {
  const idx = TIER_ORDER.indexOf(current);
  return idx < TIER_ORDER.length - 1 ? TIER_ORDER[idx + 1] : null;
};

interface TierState {
  tier: Tier;
  trialStartDate: string | null;
  setTier: (tier: Tier) => void;
  startTrial: () => void;
}

const useTierStore = create<TierState>()(
  persist(
    (set) => ({
      tier: 'observer' as Tier,
      trialStartDate: null,
      setTier: (tier: Tier) => set({ tier }),
      startTrial: () => set({ trialStartDate: new Date().toISOString() }),
    }),
    { name: 'panel-profits-tier' }
  )
);

export const useTierAccess = () => {
  const { tier, trialStartDate, setTier, startTrial } = useTierStore();
  const features = hasFeature(tier);
  
  const daysSinceTrial = trialStartDate 
    ? Math.floor((Date.now() - new Date(trialStartDate).getTime()) / (1000 * 60 * 60 * 24))
    : 0;
  
  const isTrialExpired = tier === 'observer' && trialStartDate && daysSinceTrial >= 14;
  
  const effectiveFeatures: TierFeatures = isTrialExpired
    ? {
        ...features,
        paperTrading: 'expired',
        watchlists: 'limited',
      }
    : features;

  const canAccess = (feature: keyof TierFeatures): boolean => {
    const value = effectiveFeatures[feature];
    if (typeof value === 'boolean') return value;
    if (value === 'none' || value === 'expired') return false;
    return true;
  };

  const isLocked = (feature: keyof TierFeatures): boolean => !canAccess(feature);

  const getAccessLevel = (feature: keyof TierFeatures) => effectiveFeatures[feature];

  const nextTier = getNextTier(tier);

  return {
    tier,
    tierRank: TierRank[tier],
    tierLabel: TierLabels[tier],
    tierPrice: TierPricing[tier],
    tierFantasy: TierFantasies[tier],
    features: effectiveFeatures,
    canAccess,
    isLocked,
    getAccessLevel,
    isTrialExpired,
    daysSinceTrial,
    daysRemaining: Math.max(0, 14 - daysSinceTrial),
    nextTier,
    nextTierLabel: nextTier ? TierLabels[nextTier] : null,
    nextTierPrice: nextTier ? TierPricing[nextTier] : null,
    setTier,
    startTrial,
    allTiers: TIER_ORDER,
    TierLabels,
    TierPricing,
  };
};
