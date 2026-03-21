// PANEL PROFITS — CANONICAL ASSET TYPES (SECTION 1, LOCKED)
// These are the EXACT 20 financial asset categories from the canonical document
export type AssetType =
  | 'equities'           // Stocks (common + preferred)
  | 'bonds'              // All bond types
  | 'etf'                // Exchange-Traded Funds
  | 'mutual_fund'        // Mutual Funds
  | 'index_fund'         // Index Funds
  | 'commodities'        // Physical commodities
  | 'currencies'         // FX pairs
  | 'cryptocurrency'     // Crypto assets
  | 'options'            // Options contracts
  | 'futures'            // Futures contracts
  | 'reit'               // Real Estate Investment Trusts
  | 'derivatives'        // Non-options derivatives (swaps, forwards)
  | 'nft'                // Non-Fungible Tokens
  | 'fractional_shares'  // Fractional ownership
  | 'structured_products'// Structured notes/products
  | 'treasury'           // Treasury Instruments
  | 'corporate_debt'     // Corporate bonds/debt
  | 'municipal_debt'     // Municipal bonds
  | 'private_equity'     // Private Equity Funds
  | 'hedge_fund'         // Hedge-style Funds
  // Panel Profits thematic assets (comics universe)
  | 'comic'              // Graded comic books
  | 'gadget'             // Character gadgets/memorabilia
  | 'location'           // Iconic locations
  | 'character'          // Character-linked assets
  | 'team';              // Team-linked assets

export type MarketSession = 'pre_market' | 'open' | 'post_market' | 'closed';
export type TrendDirection = 'bullish' | 'bearish' | 'neutral' | 'volatile';

// NPC HOUSE SYSTEM (CANONICAL, SECTION 4)
// 13 Houses total: 10 active at start, 3 unlock later
export type HouseId = 
  | 'house_aurora'      // Eastern European core
  | 'house_meridian'    // Western European core
  | 'house_zenith'      // North American core
  | 'house_solstice'    // South American core
  | 'house_sakura'      // Japanese core
  | 'house_lotus'       // Indian core
  | 'house_dragon'      // Chinese core
  | 'house_falcon'      // Middle Eastern core
  | 'house_oasis'       // African core
  | 'house_southern'    // Oceanic core
  // Unlockable Houses (mid/late/end game)
  | 'house_void'        // Mid-game unlock
  | 'house_nexus'       // Late-game unlock
  | 'house_omega';      // End-game unlock

export interface HousePressure {
  house_id: HouseId;
  buy_bias: number;      // -1 to 1 (negative = sell, positive = buy)
  pressure_weight: number; // 0 to 1 (how much this house affects this asset)
  is_active: boolean;
}

export interface AssetHousePressure {
  active_houses: HousePressure[];
  net_pressure: number;  // Aggregate -1 to 1
  institutional_skew: number; // -1 (retail heavy) to 1 (institutional heavy)
  dominant_house: HouseId | null;
}

export interface AssetPricing {
  current_price: number;
  open: number | null;
  high: number | null;
  low: number | null;
  change_abs: number;
  change_pct: number;
  volume: number;
  market_cap_or_nav: number | null;
  volatility: number;
  liquidity_score: number; // 0-100
}

export interface MarketContext {
  market: string;
  session: MarketSession;
  last_updated: string;
}

export interface AssetAnalytics {
  volatility: number;
  trend: TrendDirection;
  confidence_score: number;
  options_open_interest?: number | null;
}

export interface NarrativeLinks {
  related_news_ids: string[];
  sector: string | null;
  macro_theme: string | null;
}

export interface UnifiedAsset {
  id: string;
  asset_type: AssetType;
  symbol: string;
  name: string;
  description: string | null;
  pricing: AssetPricing;
  market_context: MarketContext;
  analytics: AssetAnalytics;
  narrative_links: NarrativeLinks;
  house_pressure: AssetHousePressure;
  cover_image_url?: string | null;
  publisher?: string | null;
  era?: string | null;
  is_key?: boolean;
  key_reason?: string | null;
  grade_label?: string | null;
  grade_value?: number | null;
  scarcity_tier?: 'mythic' | 'legendary' | 'epic' | 'rare' | 'uncommon' | 'common';
  detail_page_url: string;
}

export interface TickerAsset {
  id: string;
  asset_type: AssetType;
  symbol: string;
  display_name: string;
  value: number;
  delta_value: number;
  delta_percent: number;
  market_status: MarketSession;
  detail_page_url: string;
  cover_image_url?: string | null;
  scarcity_tier?: 'mythic' | 'legendary' | 'epic' | 'rare' | 'uncommon' | 'common';
  publisher?: string | null;
  era?: string | null;
  is_key?: boolean;
  house_pressure?: number; // Net pressure -1 to 1
  dominant_house?: HouseId | null;
}

export interface NewsItem {
  id: string;
  headline: string;
  url: string;
  published_at: string;
  source: string;
  content?: string | null;
  description?: string | null;
  impact_level?: 'critical' | 'high' | 'medium' | 'low';
  price_impact?: {
    direction: 'bullish' | 'bearish' | 'neutral';
    percent_change: number;
    affected_symbols: string[];
  } | null;
  exposure_count?: number;
  exposure_tier?: 'white' | 'yellow' | 'red' | 'green';
  tier_label?: string | null;
  sources_list?: string[];
  keywords?: string[];
  category?: string | null;
  related_asset_ids?: string[];
  detail_page_url: string;
}

// HOUSE DEFINITIONS (CANONICAL)
export interface House {
  id: HouseId;
  name: string;
  display_name: string; // What players see (firm name)
  regional_core: string;
  timezone: string;
  capital_philosophy: string;
  risk_posture: 'aggressive' | 'moderate' | 'conservative';
  time_horizon: 'short' | 'medium' | 'long';
  reaction_speed: 'fast' | 'medium' | 'slow';
  preferred_asset_classes: AssetType[];
  is_unlocked: boolean;
  unlock_phase: 'start' | 'mid' | 'late' | 'end';
  npc_client_count: number;
  npc_broker_count: number;
  npc_senior_broker_count: number;
  field_offices: string[]; // Cities
}

// Internal House roles (ADMIN/SYSTEM FACING ONLY - never shown in UI)
export interface HouseControlRoles {
  sun: number;        // Long-horizon strategy weight
  moon: number;       // Liquidity timing weight
  star: number;       // High-impact move probability
  soothsayer: number; // Forecast accuracy
}

export function getAssetDetailUrl(symbol: string, name?: string): string {
  const base = `/asset/${encodeURIComponent(symbol)}`;
  return name ? `${base}?name=${encodeURIComponent(name)}` : base;
}

export function getNewsDetailUrl(id: string): string {
  return `/news/${encodeURIComponent(id)}`;
}

export function deriveTrend(changePct: number): TrendDirection {
  if (changePct > 3) return 'bullish';
  if (changePct < -3) return 'bearish';
  if (Math.abs(changePct) > 1.5) return 'volatile';
  return 'neutral';
}

export function deriveSession(): MarketSession {
  const now = new Date();
  const hour = now.getUTCHours();
  if (hour >= 13 && hour < 14) return 'pre_market';
  if (hour >= 14 && hour < 21) return 'open';
  if (hour >= 21 && hour < 22) return 'post_market';
  return 'closed';
}

export function deriveHousePressure(seed: number): AssetHousePressure {
  const houseIds: HouseId[] = [
    'house_aurora', 'house_meridian', 'house_zenith', 'house_solstice',
    'house_sakura', 'house_lotus', 'house_dragon', 'house_falcon',
    'house_oasis', 'house_southern'
  ];
  
  const activeCount = 2 + (seed % 4); // 2-5 active houses per asset
  const activeHouses: HousePressure[] = [];
  let netPressure = 0;
  let maxWeight = 0;
  let dominant: HouseId | null = null;
  
  for (let i = 0; i < activeCount; i++) {
    const houseIndex = (seed + i * 7) % houseIds.length;
    const bias = ((seed * (i + 1) * 13) % 200 - 100) / 100; // -1 to 1
    const weight = ((seed * (i + 1) * 17) % 80 + 20) / 100; // 0.2 to 1
    
    activeHouses.push({
      house_id: houseIds[houseIndex],
      buy_bias: bias,
      pressure_weight: weight,
      is_active: true
    });
    
    netPressure += bias * weight;
    if (weight > maxWeight) {
      maxWeight = weight;
      dominant = houseIds[houseIndex];
    }
  }
  
  const totalWeight = activeHouses.reduce((sum, h) => sum + h.pressure_weight, 0);
  netPressure = totalWeight > 0 ? netPressure / totalWeight : 0;
  
  return {
    active_houses: activeHouses,
    net_pressure: Math.max(-1, Math.min(1, netPressure)),
    institutional_skew: ((seed * 23) % 200 - 100) / 100,
    dominant_house: dominant
  };
}
