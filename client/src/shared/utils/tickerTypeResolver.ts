/**
 * CANONICAL TICKER PREFIX TO ASSET TYPE RESOLVER
 * 
 * This is the SINGLE SOURCE OF TRUTH for deriving asset types from ticker prefixes.
 * Any asset with a valid PPCTG ticker prefix is automatically a valid tradable asset.
 * 
 * Rules:
 * 1. Asset type is ALWAYS derived from ticker prefix
 * 2. NO placeholder categories (no "Collectible", "Other", "Unknown")
 * 3. New prefixes inherit inclusion automatically
 * 4. If prefix is unrecognized, derive a reasonable type from the prefix itself
 */

export type DisplayUnit = 'USD' | 'INDEX' | 'EXPOSURE' | 'SIGNAL';

export interface AssetTypeInfo {
  type: string;
  displayName: string;
  category: 'equity' | 'fixed_income' | 'derivative' | 'fund' | 'index' | 'ip_asset' | 'alternative';
  color: string;
  description: string;
  /** Display unit controls formatting: USD = currency, INDEX/EXPOSURE/SIGNAL = numeric only (no $) */
  displayUnit: DisplayUnit;
}

const TICKER_PREFIX_MAP: Record<string, AssetTypeInfo> = {
  'STK': {
    type: 'stock',
    displayName: 'Graded Comic',
    category: 'equity',
    color: '#22C55E',
    description: 'Physical graded comic book equity',
    displayUnit: 'USD'
  },
  'CHR': {
    type: 'character',
    displayName: 'Character',
    category: 'ip_asset',
    color: '#A855F7',
    description: 'Character intellectual property asset',
    displayUnit: 'INDEX'
  },
  'FRN': {
    type: 'franchise',
    displayName: 'Franchise',
    category: 'ip_asset',
    color: '#EC4899',
    description: 'Franchise/universe intellectual property',
    displayUnit: 'INDEX'
  },
  'CRT': {
    type: 'creator',
    displayName: 'Creator',
    category: 'ip_asset',
    color: '#F59E0B',
    description: 'Creator reputation asset',
    displayUnit: 'INDEX'
  },
  'ETF': {
    type: 'etf',
    displayName: 'ETF',
    category: 'fund',
    color: '#FB923C',
    description: 'Exchange-traded fund tracking comic assets',
    displayUnit: 'USD'
  },
  'BND': {
    type: 'bond',
    displayName: 'Bond',
    category: 'fixed_income',
    color: '#3B82F6',
    description: 'Fixed income security backed by IP royalties',
    displayUnit: 'USD'
  },
  'OPT': {
    type: 'option',
    displayName: 'Option',
    category: 'derivative',
    color: '#22C55E',
    description: 'Derivative contract on underlying asset',
    displayUnit: 'USD'
  },
  'FUT': {
    type: 'future',
    displayName: 'Future',
    category: 'derivative',
    color: '#14B8A6',
    description: 'Futures contract for future delivery',
    displayUnit: 'USD'
  },
  'IDX': {
    type: 'index',
    displayName: 'Index',
    category: 'index',
    color: '#A855F7',
    description: 'Composite market index',
    displayUnit: 'INDEX'
  },
  'REIT': {
    type: 'reit',
    displayName: 'REIT',
    category: 'alternative',
    color: '#06B6D4',
    description: 'Real estate investment trust',
    displayUnit: 'USD'
  },
  'LOC': {
    type: 'location',
    displayName: 'Location',
    category: 'ip_asset',
    color: '#84CC16',
    description: 'Iconic location intellectual property',
    displayUnit: 'INDEX'
  },
  'ART': {
    type: 'art',
    displayName: 'Original Art',
    category: 'alternative',
    color: '#E11D48',
    description: 'Original comic artwork asset',
    displayUnit: 'USD'
  },
  'GAD': {
    type: 'gadget',
    displayName: 'Gadget',
    category: 'ip_asset',
    color: '#6366F1',
    description: 'Iconic gadget/item intellectual property',
    displayUnit: 'INDEX'
  },
  'VEH': {
    type: 'vehicle',
    displayName: 'Vehicle',
    category: 'ip_asset',
    color: '#8B5CF6',
    description: 'Iconic vehicle intellectual property',
    displayUnit: 'INDEX'
  },
  'TEAM': {
    type: 'team',
    displayName: 'Team',
    category: 'ip_asset',
    color: '#F472B6',
    description: 'Superhero team intellectual property',
    displayUnit: 'INDEX'
  },
  'EVT': {
    type: 'event',
    displayName: 'Event',
    category: 'ip_asset',
    color: '#FBBF24',
    description: 'Major crossover event intellectual property',
    displayUnit: 'INDEX'
  },
  'PUB': {
    type: 'publisher',
    displayName: 'Publisher',
    category: 'equity',
    color: '#10B981',
    description: 'Comic book publisher equity',
    displayUnit: 'USD'
  },
  'FUND': {
    type: 'fund',
    displayName: 'Fund',
    category: 'fund',
    color: '#EC4899',
    description: 'Managed investment fund',
    displayUnit: 'USD'
  },
  'TRST': {
    type: 'trust',
    displayName: 'Trust',
    category: 'fund',
    color: '#14B8A6',
    description: 'Investment trust holding assets',
    displayUnit: 'USD'
  },
  'SWP': {
    type: 'swap',
    displayName: 'Swap',
    category: 'derivative',
    color: '#0EA5E9',
    description: 'Swap contract derivative',
    displayUnit: 'USD'
  },
  'TBILL': {
    type: 'treasury',
    displayName: 'T-Bill',
    category: 'fixed_income',
    color: '#64748B',
    description: 'Treasury bill (risk-free rate)',
    displayUnit: 'USD'
  },
  'TNOTE': {
    type: 'treasury',
    displayName: 'T-Note',
    category: 'fixed_income',
    color: '#64748B',
    description: 'Treasury note (medium-term)',
    displayUnit: 'USD'
  },
  'TBOND': {
    type: 'treasury',
    displayName: 'T-Bond',
    category: 'fixed_income',
    color: '#64748B',
    description: 'Treasury bond (long-term)',
    displayUnit: 'USD'
  }
};

/**
 * Extracts the prefix from a ticker symbol
 * Examples:
 *   STK-ACCO1-98 → STK
 *   CHR-SPDR → CHR
 *   BND-MRVL2030 → BND
 *   ETF-GLDN → ETF
 */
export function extractTickerPrefix(symbol: string): string {
  if (!symbol) return '';
  const parts = symbol.split('-');
  return parts[0]?.toUpperCase() || '';
}

/**
 * Resolves asset type information from a ticker symbol
 * This is the CANONICAL way to determine asset type - always use this function
 */
export function resolveAssetType(symbol: string): AssetTypeInfo {
  const prefix = extractTickerPrefix(symbol);
  
  if (TICKER_PREFIX_MAP[prefix]) {
    return TICKER_PREFIX_MAP[prefix];
  }
  
  return {
    type: prefix.toLowerCase() || 'asset',
    displayName: prefix || 'Asset',
    category: 'alternative',
    color: '#9CA3AF',
    description: `${prefix || 'Unknown'} market instrument`,
    displayUnit: 'INDEX'
  };
}

/**
 * Checks if a symbol is an equity (STK-*) asset
 * CANONICAL: This is the single source of truth for equity classification
 */
export function isEquitySymbol(symbol: string): boolean {
  return extractTickerPrefix(symbol) === 'STK';
}

/**
 * Checks if a symbol is a Live Market (non-equity) asset
 */
export function isLiveMarketSymbol(symbol: string): boolean {
  return !isEquitySymbol(symbol) && extractTickerPrefix(symbol) !== '';
}

/**
 * Gets the badge color for an asset type
 */
export function getAssetTypeBadgeColor(symbol: string): string {
  return resolveAssetType(symbol).color;
}

/**
 * Gets the display name for an asset type
 */
export function getAssetTypeDisplayName(symbol: string): string {
  return resolveAssetType(symbol).displayName;
}

/**
 * Gets all known ticker prefixes
 */
export function getKnownPrefixes(): string[] {
  return Object.keys(TICKER_PREFIX_MAP);
}

/**
 * Checks if a prefix is a known/documented prefix
 * Note: Unknown prefixes are still VALID - they just use fallback styling
 */
export function isKnownPrefix(prefix: string): boolean {
  return prefix.toUpperCase() in TICKER_PREFIX_MAP;
}
