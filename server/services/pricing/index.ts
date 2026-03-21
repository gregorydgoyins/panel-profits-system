/**
 * PRICING INFRASTRUCTURE
 * 
 * Complete pricing stack for Panel Profits:
 * - Price Confidence States: LIVE, THIN, INDICATIVE, STALE, CLOSED
 * - Order Book Engine: Full matching with price-time priority
 * - Market Hours: Time-aware state transitions
 * - Asset Pricing: Unified pricing for all asset types
 * - Firm Competency: Fee/spread modifiers per firm per asset class
 * - Firm Broker Assignment: 500k agents assigned to firms
 * - Firm Market Hours: Timezone-aware trading windows
 * 
 * Core Principle:
 * No price shown to a broker may exist without an order-book context.
 */

export * as PriceConfidence from './priceConfidenceService.js';
export * as OrderBook from './orderBookEngineService.js';
export * as MarketHours from './marketHoursService.js';
export * as AssetPricing from './assetPricingService.js';
export * as FirmCompetency from './firmCompetencyService.js';
export * as FirmBrokerAssignment from './firmBrokerAssignmentService.js';
export * as FirmMarketHours from './firmMarketHoursService.js';

export {
  executeWithCompetency,
  calculateExecutionFees,
  previewExecution,
  getCompetencyComparisonForTrade,
  type CompetencyExecutionRequest,
  type CompetencyExecutionResult,
  type ExecutionFeeBreakdown
} from './orderBookEngineService.js';
