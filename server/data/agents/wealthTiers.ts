export type WealthTier = 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6' | 'C7';

export interface WealthTierDefinition {
  tier: WealthTier;
  label: string;
  minNetWorth: number;
  maxNetWorth: number;
  description: string;
}

export const WEALTH_TIERS: Record<WealthTier, WealthTierDefinition> = {
  C1: {
    tier: 'C1',
    label: 'Retail Starter',
    minNetWorth: 1_000,
    maxNetWorth: 50_000,
    description: 'Entry-level retail investors, paper trading graduates'
  },
  C2: {
    tier: 'C2',
    label: 'Active Retail',
    minNetWorth: 50_000,
    maxNetWorth: 250_000,
    description: 'Engaged retail investors with meaningful capital'
  },
  C3: {
    tier: 'C3',
    label: 'Affluent',
    minNetWorth: 250_000,
    maxNetWorth: 1_000_000,
    description: 'Affluent investors approaching HNW threshold'
  },
  C4: {
    tier: 'C4',
    label: 'High Net Worth',
    minNetWorth: 1_000_000,
    maxNetWorth: 5_000_000,
    description: 'Established high net worth individuals'
  },
  C5: {
    tier: 'C5',
    label: 'Very High Net Worth',
    minNetWorth: 5_000_000,
    maxNetWorth: 25_000_000,
    description: 'Sophisticated investors with significant assets'
  },
  C6: {
    tier: 'C6',
    label: 'Ultra High Net Worth',
    minNetWorth: 25_000_000,
    maxNetWorth: 100_000_000,
    description: 'UHNW clients requiring dedicated relationship teams'
  },
  C7: {
    tier: 'C7',
    label: 'Institutional Scale',
    minNetWorth: 100_000_000,
    maxNetWorth: 10_000_000_000,
    description: 'Family offices and institutional-scale private wealth'
  }
};

export const WEALTH_TIER_ORDER: WealthTier[] = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7'];

export function getWealthTier(tier: WealthTier): WealthTierDefinition {
  return WEALTH_TIERS[tier];
}

export function getNetWorthRange(tier: WealthTier): [number, number] {
  const def = WEALTH_TIERS[tier];
  return [def.minNetWorth, def.maxNetWorth];
}
