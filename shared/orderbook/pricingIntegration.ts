import { priceAsset, getAssetClassMetadata, type PricingRequest, type PricingResult, type AssetClass } from '../pricing/assetPricingService';
import { determineLiquidityState, generateDeskPacket, projectSpread, type AssetLiquidityContext, type DeskWillingness } from './liquidityProjection';
import { renderOrderBook, type RenderOptions } from './orderBookRenderer';
import { recordSnapshot } from './liquiditySnapshot';
import type { OrderBookView } from './aiDeskPacket';
import type { LiquidityStateRecord } from './liquidityState';
import type { TellProfile } from './playerTellProfile';

export interface MarketQuoteRequest {
  assetId: string;
  assetClass: AssetClass;
  pricingParams: Record<string, any>;
  playerId: string;
  playerReputation: string;
  playerProfile?: TellProfile;
}

export interface MarketQuoteResult {
  pricing: PricingResult;
  liquidity: LiquidityStateRecord;
  orderBook: OrderBookView;
  spreadComponents: {
    liquidity_risk: number;
    volatility_risk: number;
    information_asymmetry: number;
    inventory_risk: number;
    total_spread_bps: number;
  };
}

const CANONICAL_DESKS: DeskWillingness[] = [
  { desk_id: 'VALUATION', base_willingness: 0.9, risk_tolerance: 0.7, inventory_pressure: 0.1 },
  { desk_id: 'EXECUTION', base_willingness: 0.85, risk_tolerance: 0.8, inventory_pressure: 0.15 },
  { desk_id: 'CARRY', base_willingness: 0.7, risk_tolerance: 0.5, inventory_pressure: 0.2 },
  { desk_id: 'NARRATIVE', base_willingness: 0.6, risk_tolerance: 0.9, inventory_pressure: 0.05 },
];

const ASSET_CLASS_VOLATILITY: Record<string, number> = {
  equity: 0.02,
  derivative_character: 0.08,
  derivative_team: 0.07,
  derivative_location: 0.06,
  derivative_gadget: 0.05,
  derivative_creator: 0.06,
  bond: 0.01,
  treasury: 0.005,
  corporate: 0.015,
  municipal: 0.012,
  etf: 0.025,
  mutual_fund: 0.02,
  index_fund: 0.018,
  reit: 0.035,
  option: 0.15,
  future: 0.10,
  swap: 0.08,
  structured: 0.12,
  commodity: 0.06,
  currency: 0.03,
  crypto: 0.20,
  nft: 0.25,
  private_equity: 0.05,
  hedge_fund: 0.07,
};

const ASSET_CLASS_LIQUIDITY_MAP: Record<AssetClass, string> = {
  equity: 'equity_bluechip',
  derivative_character: 'derivative',
  derivative_team: 'derivative',
  derivative_location: 'derivative',
  derivative_gadget: 'derivative',
  derivative_creator: 'derivative',
  bond: 'bond',
  treasury: 'bond',
  corporate: 'bond',
  municipal: 'bond',
  etf: 'etf',
  mutual_fund: 'etf',
  index_fund: 'etf',
  reit: 'reit',
  option: 'option',
  future: 'option',
  swap: 'swap',
  structured: 'structured',
  commodity: 'commodity',
  currency: 'currency_fx',
  crypto: 'crypto_ultra',
  nft: 'nft_illiquid',
  private_equity: 'pe_illiquid',
  hedge_fund: 'hedge_fund',
};

function mapAssetClassToLiquidityType(assetClass: AssetClass): string {
  return ASSET_CLASS_LIQUIDITY_MAP[assetClass] ?? 'equity_raw';
}

export function getMarketQuote(request: MarketQuoteRequest): MarketQuoteResult {
  const pricingResult = priceAsset({
    assetClass: request.assetClass,
    assetId: request.assetId,
    params: request.pricingParams,
  });

  const liquidityContext: AssetLiquidityContext = {
    asset_id: request.assetId,
    asset_class: mapAssetClassToLiquidityType(request.assetClass),
    base_price: pricingResult.price,
    volatility: ASSET_CLASS_VOLATILITY[request.assetClass] ?? 0.05,
    price_confidence: pricingResult.confidence,
    news_active: false,
    regulatory_flag: false,
  };

  const liquidityState = determineLiquidityState(liquidityContext);

  const deskPackets = CANONICAL_DESKS.map(desk =>
    generateDeskPacket(liquidityContext, liquidityState, desk, request.playerProfile)
  );

  const renderOptions: RenderOptions = {
    player_id: request.playerId,
    reputation: request.playerReputation,
  };

  const orderBook = renderOrderBook(
    request.assetId,
    liquidityState.state,
    deskPackets,
    renderOptions
  );

  const spreadComponents = projectSpread(liquidityContext, liquidityState, request.playerProfile);
  const totalSpread = Object.values(spreadComponents).reduce((a, b) => a + b, 0);

  if (liquidityState.previous_state && liquidityState.previous_state !== liquidityState.state) {
    recordSnapshot({
      asset_id: request.assetId,
      event_type: 'STATE_CHANGE',
      before_state: { ...liquidityState, state: liquidityState.previous_state },
      after_state: liquidityState,
      order_book_view: orderBook,
    });
  }

  return {
    pricing: pricingResult,
    liquidity: liquidityState,
    orderBook,
    spreadComponents: {
      ...spreadComponents,
      total_spread_bps: Math.round(totalSpread * 10000),
    },
  };
}

export function batchGetMarketQuotes(requests: MarketQuoteRequest[]): MarketQuoteResult[] {
  return requests.map(request => getMarketQuote(request));
}

export interface MarketSummary {
  totalAssets: number;
  stateDistribution: Record<string, number>;
  averageSpreadBps: number;
  stressedAssets: string[];
  lockedAssets: string[];
}

const marketStates = new Map<string, LiquidityStateRecord>();

export function updateMarketState(assetId: string, state: LiquidityStateRecord): void {
  marketStates.set(assetId, state);
}

export function getMarketSummary(): MarketSummary {
  const states = Array.from(marketStates.values());
  
  const distribution: Record<string, number> = {
    OPEN: 0,
    THIN: 0,
    STRESSED: 0,
    LOCKED: 0,
  };

  const stressedAssets: string[] = [];
  const lockedAssets: string[] = [];

  for (const state of states) {
    distribution[state.state]++;
    if (state.state === 'STRESSED') stressedAssets.push(state.asset_id);
    if (state.state === 'LOCKED') lockedAssets.push(state.asset_id);
  }

  return {
    totalAssets: states.length,
    stateDistribution: distribution,
    averageSpreadBps: 0,
    stressedAssets,
    lockedAssets,
  };
}
