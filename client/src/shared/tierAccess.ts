/**
 * PANEL PROFITS SUBSCRIPTION TIERS — LOCKED SPECIFICATION
 * 
 * Tiers: Observer (Free) → Scout ($4.99) → Analyst ($9.99) → Strategist ($12.00) → Architect ($20.00)
 * 
 * ENFORCEMENT RULES (NON-NEGOTIABLE):
 * - No hard blocks
 * - No error screens
 * - No fake data
 * 
 * Instead:
 * - Numbers fade
 * - Controls disable
 * - Narratives collapse
 * - Signals downgrade tier
 * 
 * The system always works — it just stops being useful.
 */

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
