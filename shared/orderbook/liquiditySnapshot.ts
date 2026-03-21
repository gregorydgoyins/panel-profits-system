import type { LiquidityStateRecord } from './liquidityState';
import type { OrderBookView } from './aiDeskPacket';

export interface LiquiditySnapshot {
  id: string;
  timestamp: number;
  asset_id: string;
  event_type: 'STATE_CHANGE' | 'DEPTH_COLLAPSE' | 'SPREAD_JUMP' | 'LIQUIDITY_RETURN';
  before_state?: LiquidityStateRecord;
  after_state: LiquidityStateRecord;
  order_book_view?: OrderBookView;
  metadata?: Record<string, unknown>;
}

const snapshots: LiquiditySnapshot[] = [];
const MAX_SNAPSHOTS = 10000;

export function recordSnapshot(snapshot: Omit<LiquiditySnapshot, 'id' | 'timestamp'>): LiquiditySnapshot {
  const full: LiquiditySnapshot = {
    ...snapshot,
    id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    timestamp: Date.now(),
  };

  snapshots.push(full);

  if (snapshots.length > MAX_SNAPSHOTS) {
    snapshots.splice(0, snapshots.length - MAX_SNAPSHOTS);
  }

  return full;
}

export function getSnapshots(
  asset_id?: string,
  event_type?: LiquiditySnapshot['event_type'],
  since?: number
): LiquiditySnapshot[] {
  return snapshots.filter(s => {
    if (asset_id && s.asset_id !== asset_id) return false;
    if (event_type && s.event_type !== event_type) return false;
    if (since && s.timestamp < since) return false;
    return true;
  });
}

export function getRecentSnapshots(count: number = 100): LiquiditySnapshot[] {
  return snapshots.slice(-count);
}

export function exportSnapshots(): LiquiditySnapshot[] {
  return [...snapshots];
}

export function clearSnapshots(): void {
  snapshots.length = 0;
}
