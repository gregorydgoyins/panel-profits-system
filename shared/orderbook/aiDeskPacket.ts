import type { DepthLevel, LiquidityState } from './liquidityState';

export interface AIDesksPacket {
  asset_id: string;
  willingness: Record<DepthLevel, boolean>;
  bid_price: number;
  ask_price: number;
  size_cap: number;
  confidence_score: number;
  probe_sensitivity: number;
  expiry_ts: number;
}

export interface AggregatedQuote {
  level: DepthLevel;
  bid: number;
  ask: number;
  size: number;
  spread: number;
  spread_bps: number;
}

export interface OrderBookView {
  asset_id: string;
  state: LiquidityState;
  levels: AggregatedQuote[];
  updated_at: number;
}

export interface SpreadComponents {
  liquidity_risk: number;
  volatility_risk: number;
  information_asymmetry: number;
  inventory_risk: number;
}

export function calculateSpread(components: SpreadComponents): number {
  return (
    components.liquidity_risk +
    components.volatility_risk +
    components.information_asymmetry +
    components.inventory_risk
  );
}

export function spreadToBps(spread: number, mid: number): number {
  if (mid <= 0) return 0;
  return Math.round((spread / mid) * 10000);
}

export function aggregatePackets(
  packets: AIDesksPacket[],
  level: DepthLevel
): AggregatedQuote | null {
  const willing = packets.filter(p => p.willingness[level]);
  if (willing.length === 0) return null;

  const tightestBid = Math.max(...willing.map(p => p.bid_price));
  const tightestAsk = Math.min(...willing.map(p => p.ask_price));
  const minSize = Math.min(...willing.map(p => p.size_cap));
  const spread = tightestAsk - tightestBid;
  const mid = (tightestBid + tightestAsk) / 2;

  return {
    level,
    bid: tightestBid,
    ask: tightestAsk,
    size: minSize,
    spread,
    spread_bps: spreadToBps(spread, mid),
  };
}
