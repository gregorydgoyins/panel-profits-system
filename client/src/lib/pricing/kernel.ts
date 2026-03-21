import type { 
  PricingContext, 
  PricingResult, 
  StockContext, 
  BondContext, 
  ETFContext, 
  DerivativeContext,
  GadgetContext,
  LocationContext,
  CharacterAssetContext,
  TeamContext,
  NFTContext,
  CryptoContext,
  FundContext
} from './types';
import { priceStock } from './adapters/stockAdapter';
import { priceBond } from './adapters/bondAdapter';
import { priceETF } from './adapters/etfAdapter';
import { priceDerivative } from './adapters/derivativeAdapter';
import { priceGadget } from './adapters/gadgetAdapter';
import { priceLocation } from './adapters/locationAdapter';
import { priceCharacter } from './adapters/characterAdapter';
import { priceTeam } from './adapters/teamAdapter';
import { priceNFT } from './adapters/nftAdapter';
import { priceCrypto } from './adapters/cryptoAdapter';
import { priceFund } from './adapters/fundAdapter';

export function computePrice(context: PricingContext): PricingResult {
  switch (context.type) {
    case 'stock':
      return priceStock(context as StockContext);
    case 'bond':
      return priceBond(context as BondContext);
    case 'etf':
      return priceETF(context as ETFContext);
    case 'derivative':
      return priceDerivative(context as DerivativeContext);
    case 'gadget':
      return priceGadget(context as GadgetContext);
    case 'location':
      return priceLocation(context as LocationContext);
    case 'character':
      return priceCharacter(context as CharacterAssetContext);
    case 'team':
      return priceTeam(context as TeamContext);
    case 'nft':
      return priceNFT(context as NFTContext);
    case 'crypto':
      return priceCrypto(context as CryptoContext);
    case 'fund':
      return priceFund(context as FundContext);
    default:
      throw new Error(`Unknown asset type: ${(context as any).type}`);
  }
}

export function computeStockPrice(context: StockContext) {
  return priceStock(context);
}

export function computeBondPrice(context: BondContext) {
  return priceBond(context);
}

export function computeETFPrice(context: ETFContext) {
  return priceETF(context);
}

export function computeDerivativePrice(context: DerivativeContext) {
  return priceDerivative(context);
}

export function computeGadgetPrice(context: GadgetContext) {
  return priceGadget(context);
}

export function computeLocationPrice(context: LocationContext) {
  return priceLocation(context);
}

export function computeCharacterPrice(context: CharacterAssetContext) {
  return priceCharacter(context);
}

export function computeTeamPrice(context: TeamContext) {
  return priceTeam(context);
}

export function computeNFTPrice(context: NFTContext) {
  return priceNFT(context);
}

export function computeCryptoPrice(context: CryptoContext) {
  return priceCrypto(context);
}

export function computeFundPrice(context: FundContext) {
  return priceFund(context);
}

export function createSimpleStockContext(params: {
  id: string;
  seriesName: string;
  issueNumber: number;
  year: number;
  publisher: string;
  baseValue: number;
  isKeyIssue?: boolean;
  keyTier?: StockContext['keyTier'];
  era?: StockContext['era'];
  grade?: number;
  variantType?: StockContext['coverRarity']['variantType'];
  variantRatio?: string;
  characterNames?: string[];
  hasMediaBoost?: boolean;
}): StockContext {
  const era = params.era || detectEra(params.year);
  
  return {
    type: 'stock',
    subtype: params.isKeyIssue ? 'key_cover' : 'common_cover',
    issueId: params.id,
    seriesName: params.seriesName,
    issueNumber: params.issueNumber,
    year: params.year,
    era,
    publisher: {
      name: params.publisher,
      tier: getPublisherTier(params.publisher),
      marketShare: getPublisherMarketShare(params.publisher),
      avgLiquidity: 0.8,
      volatility: 0.2,
    },
    characters: (params.characterNames || []).map(name => ({
      name,
      tier: 'c_list' as const,
      franchises: [],
    })),
    creators: [],
    storylines: [],
    franchises: [],
    coverRarity: {
      variantType: params.variantType || 'regular',
      variantRatio: params.variantRatio,
    },
    grade: params.grade ? {
      grade: params.grade,
      certification: 'raw',
    } : undefined,
    isKeyIssue: params.isKeyIssue || false,
    keyTier: params.keyTier || 'common',
    baseValue: params.baseValue,
    market: params.hasMediaBoost ? {
      mediaAnnouncement: true,
      announcementType: 'movie',
    } : undefined,
  };
}

function detectEra(year: number): StockContext['era'] {
  if (year <= 1956) return 'golden';
  if (year <= 1970) return 'silver';
  if (year <= 1985) return 'bronze';
  if (year <= 1991) return 'copper';
  if (year <= 2004) return 'modern';
  return 'post_modern';
}

function getPublisherTier(publisher: string): 'major' | 'mid_tier' | 'indie' | 'underground' {
  const p = publisher.toLowerCase();
  if (p.includes('marvel') || p.includes('dc')) return 'major';
  if (p.includes('image') || p.includes('dark horse') || p.includes('idw') || p.includes('valiant')) return 'mid_tier';
  if (p.includes('boom') || p.includes('dynamite') || p.includes('aftershock')) return 'indie';
  return 'indie';
}

function getPublisherMarketShare(publisher: string): number {
  const p = publisher.toLowerCase();
  if (p.includes('marvel')) return 0.40;
  if (p.includes('dc')) return 0.30;
  if (p.includes('image')) return 0.08;
  if (p.includes('dark horse')) return 0.03;
  if (p.includes('idw')) return 0.02;
  return 0.01;
}

export function formatPrice(value: number | undefined | null): string {
  if (value === undefined || value === null || isNaN(value)) {
    return '$0.00';
  }
  if (value >= 1000000) {
    return `$${(value / 1000000).toFixed(2)}M`;
  }
  if (value >= 100000) {
    return `$${(value / 1000).toFixed(1)}K`;
  }
  return `$${value.toFixed(2)}`;
}

export function formatPriceChange(change: number): string {
  const sign = change >= 0 ? '+' : '';
  return `${sign}${change.toFixed(1)}%`;
}

export function formatVolume(volume: number): string {
  if (volume >= 1000000) {
    return `${(volume / 1000000).toFixed(1)}M`;
  }
  if (volume >= 1000) {
    return `${(volume / 1000).toFixed(1)}K`;
  }
  return volume.toString();
}

export function formatYield(yieldPercent: number): string {
  return `${yieldPercent.toFixed(2)}%`;
}

export function formatDuration(duration: number): string {
  return `${duration.toFixed(1)} yrs`;
}

export const SHARES_PER_ASSET_TYPE: Record<string, number> = {
  'stock_standard': 100,
  'stock_rare': 50,
  'stock_grail': 10,
  'stock_mythic': 1,
  'character_hero': 100,
  'character_villain': 50,
  'character_sidekick': 25,
  'character_henchman': 10,
  'team_standard': 100,
  'team_elite': 50,
  'team_cosmic': 10,
  'location': 50,
  'gadget_standard': 25,
  'gadget_rare': 10,
  'gadget_mythic': 1,
  'creator_living': 100,
  'creator_legend': 50,
  'creator_estate': 10,
  'etf': 1000,
  'fund': 1000,
  'nft': 1,
  'crypto': 1000000000,
};

export function getSharesOutstanding(assetType: string, rarity?: string): number {
  const key = rarity ? `${assetType}_${rarity}` : assetType;
  return SHARES_PER_ASSET_TYPE[key] || SHARES_PER_ASSET_TYPE[assetType] || 100;
}
