export const ASSETS = [
  // Traditional
  "EQUITIES",
  "OPTIONS",
  "BONDS",
  "FUNDS_ETFS",
  "DERIVATIVES",
  "COMMODITIES",

  // Alternative / Modern
  "CRYPTO",
  "NFTS",
  "MEDIA_RIGHTS",
  "SYNTHETIC_INDICES",
  "OPTIONS_ON_ALTS",

  // Panel Profits Core
  "CHARACTER_IP",
  "CREATOR_IPO",
  "KEY_ISSUES",
  "FRANCHISE_BONDS",
  "UNIVERSE_ETFS",
  "NARRATIVE_DERIVATIVES",

  // Meta / Systemic
  "LIQUIDITY_POOLS",
  "REPUTATION_INSTRUMENTS",
  "TEMPORAL_CONTRACTS"
];

export function emptyBias() {
  return Object.fromEntries(ASSETS.map(a => [a, 0]));
}
