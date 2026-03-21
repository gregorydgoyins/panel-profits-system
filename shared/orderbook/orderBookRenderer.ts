import type { DepthLevel, LiquidityState } from './liquidityState';
import { getVisibleDepthLevels, getSizeMultiplier } from './liquidityState';
import type { AIDesksPacket, AggregatedQuote, OrderBookView } from './aiDeskPacket';
import { aggregatePackets } from './aiDeskPacket';
import { getActivePenalties } from './probeMonitor';

export interface RenderOptions {
  player_id: string;
  reputation: string;
}

export function renderOrderBook(
  asset_id: string,
  state: LiquidityState,
  packets: AIDesksPacket[],
  options: RenderOptions
): OrderBookView {
  const visibleLevels = getVisibleDepthLevels(state);
  const penalty = getActivePenalties(options.player_id, asset_id);
  const repMultiplier = getSizeMultiplier(options.reputation);

  let effectiveLevels = [...visibleLevels];
  if (penalty && penalty.depth_reduction > 0.5) {
    effectiveLevels = effectiveLevels.filter(l => l === 'BEST');
  } else if (penalty && penalty.depth_reduction > 0.25) {
    effectiveLevels = effectiveLevels.filter(l => l !== 'FAR');
  }

  const levels: AggregatedQuote[] = [];

  for (const level of effectiveLevels) {
    const quote = aggregatePackets(packets, level);
    if (quote) {
      let adjustedQuote = { ...quote };
      adjustedQuote.size = Math.floor(adjustedQuote.size * repMultiplier);

      if (penalty) {
        const spreadAdj = 1 + penalty.spread_widening;
        const mid = (adjustedQuote.bid + adjustedQuote.ask) / 2;
        const halfSpread = adjustedQuote.spread / 2;
        adjustedQuote.bid = mid - (halfSpread * spreadAdj);
        adjustedQuote.ask = mid + (halfSpread * spreadAdj);
        adjustedQuote.spread = adjustedQuote.ask - adjustedQuote.bid;
        adjustedQuote.spread_bps = Math.round((adjustedQuote.spread / mid) * 10000);

        adjustedQuote.size = Math.floor(adjustedQuote.size * (1 - penalty.depth_reduction));
      }

      if (adjustedQuote.size >= 100) {
        levels.push(adjustedQuote);
      }
    }
  }

  return {
    asset_id,
    state,
    levels,
    updated_at: Date.now(),
  };
}

export function formatOrderBookDisplay(view: OrderBookView): string {
  const lines: string[] = [
    `Asset: ${view.asset_id} | State: ${view.state}`,
    '─'.repeat(50),
  ];

  if (view.levels.length === 0) {
    lines.push('  [NO LIQUIDITY]');
  } else {
    for (const level of view.levels) {
      lines.push(
        `  ${level.level.padEnd(5)} | Bid: $${level.bid.toFixed(2)} | Ask: $${level.ask.toFixed(2)} | Size: ${level.size} | Spread: ${level.spread_bps}bps`
      );
    }
  }

  lines.push('─'.repeat(50));
  return lines.join('\n');
}
