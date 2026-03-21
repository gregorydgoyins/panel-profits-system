/**
 * ENGINE INDEX - REAL IMPLEMENTATIONS
 * 
 * Central export for all simulation engine interfaces.
 * These engines are called by the Simulation Orchestrator in strict order per tick.
 * 
 * TICK CALL ORDER (enforced by orchestrator):
 * 1. NewsVolatilityEngine - Process news → volatility injections
 * 2. LiquidityDecayEngine - Calculate liquidity decay per firm
 * 3. OrderBookEngine - Process orders, generate fills/spreads
 * 4. ArbitrageGraphEngine - Detect cross-firm opportunities
 * 
 * All engines implement deterministic, aggregate market mechanics.
 * No per-agent behavior. Agents are weights, not actors.
 */

export {
  orderBookEngine,
  OrderBookEngine,
  type OrderBookInput,
  type OrderBookOutput,
  type OrderFill,
  type SpreadSnapshot,
  type MarketDepth,
  type DepthLevel,
  type ExecutionQuality
} from './orderBookEngine.js';

export {
  liquidityDecayEngine,
  LiquidityDecayEngine,
  type LiquidityDecayInput,
  type LiquidityDecayOutput,
  type FirmLiquidityState,
  type FirmDecayFactor,
  type AssetLiquidityFactor,
  type LiquidityDistribution
} from './liquidityDecayEngine.js';

export {
  newsVolatilityEngine,
  NewsVolatilityEngine,
  type NewsVolatilityInput,
  type NewsVolatilityOutput,
  type NewsEvent,
  type VolatilityState,
  type VolatilityInjection,
  type VolatilityEnvelope,
  type RegionalVolatility
} from './newsVolatilityEngine.js';

export {
  arbitrageGraphEngine,
  ArbitrageGraphEngine,
  type ArbitrageGraphInput,
  type ArbitrageGraphOutput,
  type SpreadData,
  type FirmLiquidityFactor,
  type ArbitrageEdge,
  type ArbitrageCluster,
  type MarketEfficiencyMetrics,
  type RiskDistribution
} from './arbitrageGraphEngine.js';

export function initializeAllEngines(): void {
  console.log('🔧 Initializing all real engines...');
  
  const { newsVolatilityEngine } = require('./newsVolatilityEngine.js');
  const { liquidityDecayEngine } = require('./liquidityDecayEngine.js');
  const { orderBookEngine } = require('./orderBookEngine.js');
  const { arbitrageGraphEngine } = require('./arbitrageGraphEngine.js');
  
  newsVolatilityEngine.initialize();
  liquidityDecayEngine.initialize();
  orderBookEngine.initialize();
  arbitrageGraphEngine.initialize();
  
  console.log('✅ All real engines initialized');
}

export function getEngineStatuses(): Record<string, string> {
  const { newsVolatilityEngine } = require('./newsVolatilityEngine.js');
  const { liquidityDecayEngine } = require('./liquidityDecayEngine.js');
  const { orderBookEngine } = require('./orderBookEngine.js');
  const { arbitrageGraphEngine } = require('./arbitrageGraphEngine.js');
  
  return {
    newsVolatility: newsVolatilityEngine.getStatus(),
    liquidityDecay: liquidityDecayEngine.getStatus(),
    orderBook: orderBookEngine.getStatus(),
    arbitrageGraph: arbitrageGraphEngine.getStatus()
  };
}

export function resetAllEngineState(): void {
  console.log('🔄 Resetting all engine persistent state...');
  
  const { newsVolatilityEngine } = require('./newsVolatilityEngine.js');
  const { liquidityDecayEngine } = require('./liquidityDecayEngine.js');
  
  newsVolatilityEngine.resetPersistentState();
  liquidityDecayEngine.resetPersistentState();
  
  console.log('✅ All engine state reset');
}
