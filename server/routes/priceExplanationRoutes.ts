/**
 * PRICE EXPLANATION API
 * 
 * Exposes price confidence state, liquidity metrics, and volatility sources
 * so players can understand WHY prices move.
 * 
 * Key endpoints:
 * - GET /api/price-explanation/:ticker - Full explanation for a single asset
 * - GET /api/price-explanation/batch - Batch explanations for multiple assets
 */

import { Router, Request, Response } from "express";
import * as LiquidityDecayEngine from "../services/pricing/liquidityDecayEngine";
import * as NewsVolatilityService from "../services/pricing/newsVolatilityService";
import * as BrokerAIService from "../services/pricing/brokerAIService";
import * as ArbitrageGraphService from "../services/pricing/arbitrageGraphService";

const router = Router();

export interface PriceExplanation {
  ticker: string;
  confidence: {
    state: LiquidityDecayEngine.PriceConfidenceState;
    stateLabel: string;
    stateDescription: string;
    liquidity: number;
    liquidityLabel: string;
  };
  causes: PriceCause[];
  activeBrokers: ActiveBrokerSummary[];
  arbitrageOpportunity: boolean;
  lastUpdated: Date;
}

export interface PriceCause {
  source: 'news' | 'liquidity_decay' | 'ai_broker' | 'arbitrage' | 'market_hours' | 'stress_event';
  label: string;
  description: string;
  impact: 'positive' | 'negative' | 'neutral';
  magnitude: 'low' | 'medium' | 'high';
  timestamp: Date;
}

export interface ActiveBrokerSummary {
  archetype: string;
  count: number;
  dominantAction: 'BUY' | 'SELL' | 'HOLD';
}

const STATE_LABELS: Record<LiquidityDecayEngine.PriceConfidenceState, { label: string; description: string }> = {
  LIVE: { 
    label: 'Live', 
    description: 'Active trading with strong liquidity. Price reflects current market consensus.' 
  },
  THIN: { 
    label: 'Thin', 
    description: 'Trading active but liquidity is declining. Prices may gap on larger orders.' 
  },
  INDICATIVE: { 
    label: 'Indicative', 
    description: 'Limited trading activity. Price is a reference only, may not be executable.' 
  },
  STALE: { 
    label: 'Stale', 
    description: 'No recent trades. Price based on last known data, proceed with caution.' 
  },
  CLOSED: { 
    label: 'Closed', 
    description: 'Market closed or no liquidity. Trading suspended until conditions improve.' 
  },
};

function getLiquidityLabel(liquidity: number): string {
  if (liquidity >= 0.9) return 'Excellent';
  if (liquidity >= 0.7) return 'Strong';
  if (liquidity >= 0.5) return 'Moderate';
  if (liquidity >= 0.3) return 'Weak';
  if (liquidity >= 0.1) return 'Thin';
  return 'Dry';
}

function getImpactMagnitude(value: number): 'low' | 'medium' | 'high' {
  const abs = Math.abs(value);
  if (abs >= 0.3) return 'high';
  if (abs >= 0.1) return 'medium';
  return 'low';
}

function buildPriceCauses(ticker: string): PriceCause[] {
  const causes: PriceCause[] = [];
  const now = new Date();

  const liquidity = LiquidityDecayEngine.getAssetLiquidity(ticker);
  
  if (liquidity) {
    if (liquidity.timeDecay < 0.8) {
      causes.push({
        source: 'liquidity_decay',
        label: 'After-Hours Decay',
        description: `Liquidity has decayed ${Math.round((1 - liquidity.timeDecay) * 100)}% since last trade.`,
        impact: 'negative',
        magnitude: getImpactMagnitude(1 - liquidity.timeDecay),
        timestamp: liquidity.updatedAt,
      });
    }

    if (!liquidity.marketOpen) {
      causes.push({
        source: 'market_hours',
        label: 'Market Closed',
        description: 'Trading is suspended until market reopens.',
        impact: 'neutral',
        magnitude: 'high',
        timestamp: now,
      });
    }
  }

  const stressState = LiquidityDecayEngine.getGlobalStressState();
  if (stressState !== 'NORMAL') {
    const stressLabels: Record<LiquidityDecayEngine.GlobalStressState, string> = {
      NORMAL: '',
      VOLATILITY_SHOCK: 'Volatility Shock',
      LIQUIDITY_STRESS: 'Liquidity Crisis',
      SYSTEMIC_EVENT: 'Systemic Event',
      SCARRED: 'Market Scarring',
    };
    const stressDescriptions: Record<LiquidityDecayEngine.GlobalStressState, string> = {
      NORMAL: '',
      VOLATILITY_SHOCK: 'Markets experiencing elevated volatility. Prices may swing unexpectedly.',
      LIQUIDITY_STRESS: 'Widespread liquidity issues. Bid-ask spreads widening across the board.',
      SYSTEMIC_EVENT: 'Major market disruption. All asset classes affected. Trade with extreme caution.',
      SCARRED: 'Market recovering from recent crisis. Liquidity gradually returning.',
    };
    causes.push({
      source: 'stress_event',
      label: stressLabels[stressState],
      description: stressDescriptions[stressState],
      impact: 'negative',
      magnitude: stressState === 'SYSTEMIC_EVENT' ? 'high' : 'medium',
      timestamp: now,
    });
  }

  const activeInjections = NewsVolatilityService.getActiveInjections(ticker);
  if (activeInjections.length > 0) {
    const recentInjection = activeInjections[0];
    const newsItem = NewsVolatilityService.getNewsItem(recentInjection.newsId);
    
    if (newsItem) {
      const typeLabels: Record<NewsVolatilityService.NewsType, string> = {
        earnings: 'Earnings News',
        editorial: 'Editorial Shock',
        legal: 'Legal Development',
        death: 'Character Death',
        merger: 'Merger Activity',
        retcon: 'Continuity Change',
      };
      
      causes.push({
        source: 'news',
        label: typeLabels[newsItem.classification.type],
        description: newsItem.headline,
        impact: newsItem.classification.sentiment === 'positive' ? 'positive' : 
                newsItem.classification.sentiment === 'negative' ? 'negative' : 'neutral',
        magnitude: getImpactMagnitude(recentInjection.deltaVolatility),
        timestamp: recentInjection.injectedAt,
      });
    }
  }

  const relatedEdges = ArbitrageGraphService.findEdges({ ticker, includeSuppressed: false });
  if (relatedEdges.length > 0) {
    causes.push({
      source: 'arbitrage',
      label: 'Arbitrage Opportunity',
      description: `Cross-market pricing discrepancy detected across ${relatedEdges.length} related instruments.`,
      impact: 'neutral',
      magnitude: 'medium',
      timestamp: now,
    });
  }

  return causes;
}

function getActiveBrokerSummary(_ticker: string): ActiveBrokerSummary[] {
  const populationStats = BrokerAIService.getMarketPopulationStats();
  const summaries: ActiveBrokerSummary[] = [];

  for (const [archetype, count] of Object.entries(populationStats.byArchetype)) {
    if (count > 0) {
      summaries.push({
        archetype,
        count: count as number,
        dominantAction: 'HOLD',
      });
    }
  }

  return summaries;
}

router.get("/:ticker", async (req: Request, res: Response) => {
  try {
    const { ticker } = req.params;
    
    if (!ticker) {
      return res.status(400).json({ 
        success: false, 
        error: "Missing required parameter: ticker" 
      });
    }

    let liquidity = LiquidityDecayEngine.getAssetLiquidity(ticker);
    
    if (!liquidity) {
      LiquidityDecayEngine.initializeAssetLiquidity(ticker);
      liquidity = LiquidityDecayEngine.getAssetLiquidity(ticker);
    }

    const state = liquidity?.state || 'CLOSED';
    const stateInfo = STATE_LABELS[state];
    const effectiveLiquidity = liquidity?.effectiveLiquidity || 0;

    const causes = buildPriceCauses(ticker);
    const activeBrokers = getActiveBrokerSummary(ticker);
    const hasArbitrage = causes.some(c => c.source === 'arbitrage');

    const explanation: PriceExplanation = {
      ticker,
      confidence: {
        state,
        stateLabel: stateInfo.label,
        stateDescription: stateInfo.description,
        liquidity: Math.round(effectiveLiquidity * 100) / 100,
        liquidityLabel: getLiquidityLabel(effectiveLiquidity),
      },
      causes,
      activeBrokers,
      arbitrageOpportunity: hasArbitrage,
      lastUpdated: new Date(),
    };

    res.json({ success: true, data: explanation });
  } catch (error) {
    console.error("Error fetching price explanation:", error);
    res.status(500).json({ success: false, error: "Failed to fetch price explanation" });
  }
});

router.post("/batch", async (req: Request, res: Response) => {
  try {
    const { tickers } = req.body;
    
    if (!tickers || !Array.isArray(tickers)) {
      return res.status(400).json({ 
        success: false, 
        error: "Missing required field: tickers (array)" 
      });
    }

    const explanations: Record<string, PriceExplanation> = {};

    for (const ticker of tickers.slice(0, 50)) {
      let liquidity = LiquidityDecayEngine.getAssetLiquidity(ticker);
      
      if (!liquidity) {
        LiquidityDecayEngine.initializeAssetLiquidity(ticker);
        liquidity = LiquidityDecayEngine.getAssetLiquidity(ticker);
      }

      const state = liquidity?.state || 'CLOSED';
      const stateInfo = STATE_LABELS[state];
      const effectiveLiquidity = liquidity?.effectiveLiquidity || 0;

      const causes = buildPriceCauses(ticker);
      const activeBrokers = getActiveBrokerSummary(ticker);
      const hasArbitrage = causes.some(c => c.source === 'arbitrage');

      explanations[ticker] = {
        ticker,
        confidence: {
          state,
          stateLabel: stateInfo.label,
          stateDescription: stateInfo.description,
          liquidity: Math.round(effectiveLiquidity * 100) / 100,
          liquidityLabel: getLiquidityLabel(effectiveLiquidity),
        },
        causes,
        activeBrokers,
        arbitrageOpportunity: hasArbitrage,
        lastUpdated: new Date(),
      };
    }

    res.json({ success: true, data: explanations });
  } catch (error) {
    console.error("Error fetching batch price explanations:", error);
    res.status(500).json({ success: false, error: "Failed to fetch price explanations" });
  }
});

router.get("/market/summary", async (req: Request, res: Response) => {
  try {
    const liquidityStats = LiquidityDecayEngine.getLiquidityStats();
    const stressState = LiquidityDecayEngine.getGlobalStressState();
    const brokerStats = BrokerAIService.getMarketPopulationStats();
    const arbStats = ArbitrageGraphService.getGraphStats();

    res.json({
      success: true,
      data: {
        stressState,
        stressLabel: stressState === 'NORMAL' ? 'Normal' : stressState.replace(/_/g, ' ').toLowerCase(),
        liquiditySummary: {
          total: liquidityStats.total,
          byState: liquidityStats.byState,
          averageLiquidity: Math.round(liquidityStats.averageEffectiveLiquidity * 100) / 100,
        },
        brokerActivity: {
          totalBrokers: brokerStats.totalBrokers,
          byArchetype: brokerStats.byArchetype,
        },
        arbitrage: {
          activeEdges: arbStats.activeEdges,
          suppressedEdges: arbStats.suppressedEdges,
        },
        lastUpdated: new Date(),
      },
    });
  } catch (error) {
    console.error("Error fetching market summary:", error);
    res.status(500).json({ success: false, error: "Failed to fetch market summary" });
  }
});

export default router;
