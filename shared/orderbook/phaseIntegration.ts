import type { LiquidityStateRecord, LiquidityState } from './liquidityState';
import type { OrderBookView } from './aiDeskPacket';
import { recordSnapshot } from './liquiditySnapshot';

export interface B1OrderBookService {
  getOrderBook(assetId: string, playerId: string, reputation: string): OrderBookView | null;
  subscribeToUpdates(assetId: string, callback: (view: OrderBookView) => void): () => void;
}

export interface B2StressService {
  propagateStress(sourceAssetId: string, stressLevel: number): void;
  triggerDeskCollapse(deskId: string, reason: string): void;
  getStressContagion(assetId: string): string[];
}

export interface B3RegulatoryService {
  checkCompliance(assetId: string, tradeSize: number): { allowed: boolean; reason?: string };
  issueHalt(assetId: string, reason: string, durationMs: number): void;
  withdrawDesk(deskId: string, reason: string): void;
  getActiveInterventions(): RegulatoryIntervention[];
}

export interface RegulatoryIntervention {
  id: string;
  assetId?: string;
  deskId?: string;
  type: 'HALT' | 'DESK_WITHDRAWAL' | 'MARGIN_INCREASE' | 'SIZE_CAP';
  reason: string;
  startedAt: number;
  expiresAt: number;
}

const orderBookCache = new Map<string, OrderBookView>();
const orderBookSubscribers = new Map<string, Set<(view: OrderBookView) => void>>();

export const b1Service: B1OrderBookService = {
  getOrderBook(assetId: string, playerId: string, reputation: string): OrderBookView | null {
    return orderBookCache.get(assetId) ?? null;
  },

  subscribeToUpdates(assetId: string, callback: (view: OrderBookView) => void): () => void {
    if (!orderBookSubscribers.has(assetId)) {
      orderBookSubscribers.set(assetId, new Set());
    }
    orderBookSubscribers.get(assetId)!.add(callback);

    return () => {
      orderBookSubscribers.get(assetId)?.delete(callback);
    };
  },
};

export function updateB1Cache(view: OrderBookView): void {
  const previous = orderBookCache.get(view.asset_id);
  orderBookCache.set(view.asset_id, view);

  const subscribers = orderBookSubscribers.get(view.asset_id);
  if (subscribers) {
    for (const callback of subscribers) {
      callback(view);
    }
  }

  if (previous && previous.levels.length > 0 && view.levels.length === 0) {
    recordSnapshot({
      asset_id: view.asset_id,
      event_type: 'DEPTH_COLLAPSE',
      after_state: { asset_id: view.asset_id, state: view.state, reason: 'NORMAL', updated_at: Date.now(), stress_memory: 0 },
      order_book_view: view,
    });
  }
}

const stressNetwork = new Map<string, Set<string>>();
const deskStates = new Map<string, { active: boolean; collapseReason?: string }>();

export const b2Service: B2StressService = {
  propagateStress(sourceAssetId: string, stressLevel: number): void {
    const contagion = stressNetwork.get(sourceAssetId) ?? new Set();
    
    for (const targetAssetId of contagion) {
      const cached = orderBookCache.get(targetAssetId);
      if (cached && stressLevel > 0.5) {
        recordSnapshot({
          asset_id: targetAssetId,
          event_type: 'STATE_CHANGE',
          after_state: {
            asset_id: targetAssetId,
            state: stressLevel > 0.8 ? 'STRESSED' : 'THIN',
            reason: 'VOLATILITY',
            updated_at: Date.now(),
            stress_memory: stressLevel,
          },
          metadata: { source: sourceAssetId, propagated: true },
        });
      }
    }
  },

  triggerDeskCollapse(deskId: string, reason: string): void {
    deskStates.set(deskId, { active: false, collapseReason: reason });
    
    recordSnapshot({
      asset_id: `DESK:${deskId}`,
      event_type: 'DEPTH_COLLAPSE',
      after_state: {
        asset_id: `DESK:${deskId}`,
        state: 'LOCKED',
        reason: 'VOLATILITY',
        updated_at: Date.now(),
        stress_memory: 1.0,
      },
      metadata: { desk_collapse: true, reason },
    });
  },

  getStressContagion(assetId: string): string[] {
    return Array.from(stressNetwork.get(assetId) ?? []);
  },
};

export function linkStressContagion(sourceAssetId: string, targetAssetId: string): void {
  if (!stressNetwork.has(sourceAssetId)) {
    stressNetwork.set(sourceAssetId, new Set());
  }
  stressNetwork.get(sourceAssetId)!.add(targetAssetId);
}

const activeInterventions: RegulatoryIntervention[] = [];

export const b3Service: B3RegulatoryService = {
  checkCompliance(assetId: string, tradeSize: number): { allowed: boolean; reason?: string } {
    const halt = activeInterventions.find(
      i => i.assetId === assetId && i.type === 'HALT' && Date.now() < i.expiresAt
    );
    
    if (halt) {
      return { allowed: false, reason: halt.reason };
    }

    const sizeCap = activeInterventions.find(
      i => i.assetId === assetId && i.type === 'SIZE_CAP' && Date.now() < i.expiresAt
    );
    
    if (sizeCap && tradeSize > 1000) {
      return { allowed: false, reason: 'Trade exceeds regulatory size cap' };
    }

    return { allowed: true };
  },

  issueHalt(assetId: string, reason: string, durationMs: number): void {
    const intervention: RegulatoryIntervention = {
      id: `halt_${Date.now()}`,
      assetId,
      type: 'HALT',
      reason,
      startedAt: Date.now(),
      expiresAt: Date.now() + durationMs,
    };
    
    activeInterventions.push(intervention);

    recordSnapshot({
      asset_id: assetId,
      event_type: 'STATE_CHANGE',
      after_state: {
        asset_id: assetId,
        state: 'LOCKED',
        reason: 'REGULATORY',
        updated_at: Date.now(),
        stress_memory: 0,
      },
      metadata: { intervention },
    });
  },

  withdrawDesk(deskId: string, reason: string): void {
    const intervention: RegulatoryIntervention = {
      id: `withdraw_${Date.now()}`,
      deskId,
      type: 'DESK_WITHDRAWAL',
      reason,
      startedAt: Date.now(),
      expiresAt: Date.now() + 3600000,
    };
    
    activeInterventions.push(intervention);
    deskStates.set(deskId, { active: false, collapseReason: reason });
  },

  getActiveInterventions(): RegulatoryIntervention[] {
    const now = Date.now();
    return activeInterventions.filter(i => i.expiresAt > now);
  },
};

export function cleanupExpiredInterventions(): void {
  const now = Date.now();
  const expired = activeInterventions.filter(i => i.expiresAt <= now);
  
  for (const intervention of expired) {
    const index = activeInterventions.indexOf(intervention);
    if (index > -1) {
      activeInterventions.splice(index, 1);
    }

    if (intervention.deskId) {
      deskStates.set(intervention.deskId, { active: true });
    }
  }
}

export function isDeskActive(deskId: string): boolean {
  return deskStates.get(deskId)?.active !== false;
}
