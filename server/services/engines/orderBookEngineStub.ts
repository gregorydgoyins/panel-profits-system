/**
 * ORDER BOOK ENGINE STUB
 * 
 * Stub interface for the Order Book Engine.
 * The orchestrator calls this engine to process pending orders and 
 * determine fills, spreads, and market depth for active firms.
 * 
 * INPUT: Active firms, simulated time, global stress level
 * OUTPUT: Order fills, bid-ask spreads, market depth per asset
 * 
 * STUB BEHAVIOR: Returns neutral market conditions (no fills, default spreads)
 * REAL IMPLEMENTATION: Will process order queue, match bids/asks, emit fills
 */

import { AssetClass } from '../../data/canonicalFirms.js';

export interface OrderBookInput {
  activeFirmIds: string[];
  simulatedTime: Date;
  globalStressLevel: number;
  tickNumber: number;
}

export interface OrderFill {
  orderId: string;
  assetId: string;
  firmId: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  fillTime: Date;
  slippage: number;
}

export interface SpreadSnapshot {
  assetId: string;
  firmId: string;
  bid: number;
  ask: number;
  spread: number;
  spreadBps: number;
  timestamp: Date;
}

export interface DepthLevel {
  price: number;
  quantity: number;
  orderCount: number;
}

export interface MarketDepth {
  assetId: string;
  firmId: string;
  bids: DepthLevel[];
  asks: DepthLevel[];
  imbalance: number;
  timestamp: Date;
}

export interface OrderBookOutput {
  fills: OrderFill[];
  spreads: SpreadSnapshot[];
  depths: MarketDepth[];
  processedOrderCount: number;
  rejectedOrderCount: number;
  averageSlippage: number;
  processingTimeMs: number;
}

class OrderBookEngineStub {
  private isInitialized: boolean = false;
  
  public initialize(): void {
    console.log('📚 OrderBookEngineStub: Initialized (stub mode)');
    this.isInitialized = true;
  }
  
  public process(input: OrderBookInput): OrderBookOutput {
    const startTime = Date.now();
    
    const spreads: SpreadSnapshot[] = input.activeFirmIds.map(firmId => ({
      assetId: 'MARKET_COMPOSITE',
      firmId,
      bid: 100.00,
      ask: 100.05,
      spread: 0.05,
      spreadBps: 5,
      timestamp: input.simulatedTime
    }));
    
    const depths: MarketDepth[] = input.activeFirmIds.map(firmId => ({
      assetId: 'MARKET_COMPOSITE',
      firmId,
      bids: [
        { price: 100.00, quantity: 1000, orderCount: 10 },
        { price: 99.95, quantity: 2000, orderCount: 15 },
        { price: 99.90, quantity: 3000, orderCount: 20 }
      ],
      asks: [
        { price: 100.05, quantity: 1000, orderCount: 10 },
        { price: 100.10, quantity: 2000, orderCount: 15 },
        { price: 100.15, quantity: 3000, orderCount: 20 }
      ],
      imbalance: 0,
      timestamp: input.simulatedTime
    }));
    
    return {
      fills: [],
      spreads,
      depths,
      processedOrderCount: 0,
      rejectedOrderCount: 0,
      averageSlippage: 0,
      processingTimeMs: Date.now() - startTime
    };
  }
  
  public isReady(): boolean {
    return this.isInitialized;
  }
  
  public getStatus(): string {
    return this.isInitialized ? 'STUB_READY' : 'NOT_INITIALIZED';
  }
}

export const orderBookEngine = new OrderBookEngineStub();
export { OrderBookEngineStub };
