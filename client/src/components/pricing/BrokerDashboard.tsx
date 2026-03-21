import { useState, useEffect } from 'react';
import { 
  Activity, Users, TrendingUp, TrendingDown, Eye, 
  Lock, Zap, AlertTriangle, Clock, Target, ChevronRight,
  Shield, Brain, Gauge
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { 
  useBrokerTier, 
  useBrokerFeed, 
  useArbitrageSignals,
  useAIBrokerPresence,
  useAssetSliders,
  useBrokerIntelligence,
  useDeskIntelligence,
  useRegulatoryIntelligence,
  FeedItem,
  ArbitrageSignal,
  AIBrokerPresence,
  AssetAllocation,
  MarketStatusData,
  DeskHealthData,
  RegulatoryData,
} from '@/hooks/useBrokerDashboard';

interface BrokerDashboardProps {
  capital?: number;
  className?: string;
}

function FeedItemCard({ item }: { item: FeedItem }) {
  const getIcon = () => {
    switch (item.type) {
      case 'price_update': return <Activity className="w-4 h-4 text-blue-400" />;
      case 'sentiment_alert': return <TrendingUp className="w-4 h-4 text-green-400" />;
      case 'liquidity_warning': return <AlertTriangle className="w-4 h-4 text-amber-400" />;
      case 'broker_intel': return <Brain className="w-4 h-4 text-purple-400" />;
      default: return <Activity className="w-4 h-4" />;
    }
  };

  const getPriorityColor = () => {
    switch (item.priority) {
      case 'high': return 'border-l-red-500';
      case 'medium': return 'border-l-amber-500';
      default: return 'border-l-gray-600';
    }
  };

  return (
    <div className={`bg-gray-800/40 rounded-lg p-3 border-l-2 ${getPriorityColor()}`}>
      <div className="flex items-start gap-2">
        {getIcon()}
        <div className="flex-1 min-w-0">
          <p className="text-sm text-gray-200 truncate">{item.content}</p>
          {item.archetypeName && (
            <p className="text-xs text-purple-400 mt-1">
              {item.archetypeName} • {item.action}
            </p>
          )}
          <p className="text-xs text-gray-500 mt-1">
            {new Date(item.timestamp).toLocaleTimeString()}
          </p>
        </div>
      </div>
    </div>
  );
}

function ArbitrageCard({ signal }: { signal: ArbitrageSignal }) {
  const getRiskColor = () => {
    switch (signal.riskLevel) {
      case 'low': return 'bg-green-500/20 text-green-400 border-green-500/30';
      case 'medium': return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
      case 'high': return 'bg-red-500/20 text-red-400 border-red-500/30';
      default: return 'bg-gray-500/20 text-gray-400';
    }
  };

  return (
    <div className="bg-gradient-to-r from-purple-900/30 to-blue-900/30 border border-purple-700/30 rounded-lg p-4">
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-yellow-400" />
          <span className="text-sm font-semibold text-purple-200">
            {signal.type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
          </span>
        </div>
        <Badge className={getRiskColor()}>{signal.riskLevel}</Badge>
      </div>
      <p className="text-xs text-gray-300 mb-3">{signal.description}</p>
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="bg-gray-800/50 rounded p-2">
          <span className="text-gray-500">Spread</span>
          <div className="text-green-400 font-mono">{signal.spreadPercent.toFixed(1)}%</div>
        </div>
        <div className="bg-gray-800/50 rounded p-2">
          <span className="text-gray-500">Expected</span>
          <div className="text-green-400 font-mono">${signal.expectedProfit}</div>
        </div>
        <div className="bg-gray-800/50 rounded p-2">
          <span className="text-gray-500">Confidence</span>
          <div className="text-blue-400 font-mono">{(signal.confidence * 100).toFixed(0)}%</div>
        </div>
        <div className="bg-gray-800/50 rounded p-2">
          <span className="text-gray-500">Timeframe</span>
          <div className="text-gray-300">{signal.timeframe}</div>
        </div>
      </div>
    </div>
  );
}

function AIBrokerCard({ broker }: { broker: AIBrokerPresence }) {
  const getActionColor = () => {
    switch (broker.currentAction) {
      case 'accumulating': return 'text-green-400';
      case 'distributing': return 'text-red-400';
      case 'hedging': return 'text-blue-400';
      default: return 'text-gray-400';
    }
  };

  const getRiskBadge = () => {
    switch (broker.riskProfile) {
      case 'high': return 'bg-red-500/20 text-red-400';
      case 'medium': return 'bg-amber-500/20 text-amber-400';
      case 'low': return 'bg-green-500/20 text-green-400';
      default: return 'bg-gray-500/20 text-gray-400';
    }
  };

  return (
    <div className="bg-gray-800/40 rounded-lg p-3 border border-gray-700/50">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-purple-400" />
          <span className="text-sm font-medium text-gray-200">{broker.archetype}</span>
        </div>
        <Badge className={getRiskBadge()} variant="outline">
          {broker.riskProfile}
        </Badge>
      </div>
      <div className="flex items-center justify-between text-xs">
        <span className={getActionColor()}>
          {broker.currentAction.charAt(0).toUpperCase() + broker.currentAction.slice(1)}
        </span>
        <span className="text-gray-500">
          {broker.positionSize} position • {(broker.conviction * 100).toFixed(0)}% conviction
        </span>
      </div>
    </div>
  );
}

export function BrokerDashboard({ capital = 0, className = '' }: BrokerDashboardProps) {
  const { tier, isLoading: tierLoading } = useBrokerTier(capital);
  const { feed, isLoading: feedLoading } = useBrokerFeed(capital);
  const { arbitrage, isLoading: arbLoading, isLocked } = useArbitrageSignals(capital);

  if (tierLoading) {
    return (
      <div className={`animate-pulse bg-gray-800/50 rounded-lg p-6 ${className}`}>
        <div className="h-4 bg-gray-700 rounded w-1/3 mb-4"></div>
        <div className="h-20 bg-gray-700/50 rounded"></div>
      </div>
    );
  }

  return (
    <div className={`space-y-4 ${className}`}>
      <div className="bg-gradient-to-r from-gray-900 to-gray-800 border border-gray-700 rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-amber-400" />
            <span className="font-semibold text-gray-200">{tier?.name || 'Unknown Tier'}</span>
            <Badge variant="outline" className="text-xs">{tier?.tierId}</Badge>
          </div>
          <span className="text-xs text-gray-500">
            Access Level {tier?.accessLevel || 1}/8
          </span>
        </div>
        {tier?.capitalToNext && tier.capitalToNext > 0 && (
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-gray-400">
              <span>Progress to {tier.nextTier?.name || 'Next Tier'}</span>
              <span>${capital.toLocaleString()} / ${tier.maxCapital.toLocaleString()}</span>
            </div>
            <Progress 
              value={(capital / tier.maxCapital) * 100} 
              className="h-2"
            />
          </div>
        )}
        <div className="flex flex-wrap gap-1 mt-3">
          {tier?.features?.map((feature, idx) => (
            <Badge key={idx} variant="secondary" className="text-xs">
              {feature.replace(/_/g, ' ')}
            </Badge>
          ))}
        </div>
      </div>

      {feed && feed.feedItems.length > 0 && (
        <div className="bg-gray-900/80 border border-gray-800 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-200 flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-400" />
              Intelligence Feed
            </h3>
            <Badge variant="outline" className="text-xs">{feed.feedItems.length} items</Badge>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {feed.feedItems.slice(0, 5).map((item) => (
              <FeedItemCard key={item.id} item={item} />
            ))}
          </div>
        </div>
      )}

      <div className="bg-gray-900/80 border border-gray-800 rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-gray-200 flex items-center gap-2">
            <Zap className="w-4 h-4 text-yellow-400" />
            Arbitrage Opportunities
          </h3>
          {isLocked && (
            <Badge variant="outline" className="text-xs text-amber-400 border-amber-400/30">
              <Lock className="w-3 h-3 mr-1" />
              T5+ Only
            </Badge>
          )}
        </div>
        
        {isLocked ? (
          <div className="bg-gray-800/50 rounded-lg p-4 text-center">
            <Lock className="w-8 h-8 mx-auto text-gray-600 mb-2" />
            <p className="text-sm text-gray-400">{arbitrage?.message}</p>
            <p className="text-xs text-gray-500 mt-2">
              Reach $500,000 capital to unlock
            </p>
          </div>
        ) : arbitrage?.signals && arbitrage.signals.length > 0 ? (
          <div className="space-y-3">
            {arbitrage.signals.map((signal) => (
              <ArbitrageCard key={signal.id} signal={signal} />
            ))}
            <div className="flex items-center justify-between text-xs text-gray-400 pt-2 border-t border-gray-700">
              <span>{arbitrage.totalOpportunities} opportunities found</span>
              <span className="text-green-400">
                Total expected: ${arbitrage.totalExpectedProfit?.toLocaleString()}
              </span>
            </div>
          </div>
        ) : (
          <p className="text-sm text-gray-500 text-center py-4">
            No arbitrage opportunities at this time
          </p>
        )}
      </div>
    </div>
  );
}

interface AIBrokerPresenceWidgetProps {
  ticker: string;
  className?: string;
}

export function AIBrokerPresenceWidget({ ticker, className = '' }: AIBrokerPresenceWidgetProps) {
  const { presence, isLoading } = useAIBrokerPresence(ticker);

  if (isLoading) {
    return (
      <div className={`animate-pulse bg-gray-800/50 rounded-lg p-4 ${className}`}>
        <div className="h-4 bg-gray-700 rounded w-1/2 mb-3"></div>
        <div className="space-y-2">
          <div className="h-12 bg-gray-700/50 rounded"></div>
          <div className="h-12 bg-gray-700/50 rounded"></div>
        </div>
      </div>
    );
  }

  if (!presence) {
    return null;
  }

  const getSentimentColor = () => {
    switch (presence.netSentiment) {
      case 'bullish': return 'text-green-400';
      case 'bearish': return 'text-red-400';
      default: return 'text-gray-400';
    }
  };

  const getSentimentIcon = () => {
    switch (presence.netSentiment) {
      case 'bullish': return <TrendingUp className="w-4 h-4" />;
      case 'bearish': return <TrendingDown className="w-4 h-4" />;
      default: return <Activity className="w-4 h-4" />;
    }
  };

  return (
    <div className={`bg-gray-900/80 border border-gray-800 rounded-lg p-4 ${className}`}>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-200 flex items-center gap-2">
          <Users className="w-4 h-4 text-purple-400" />
          AI Broker Activity
        </h3>
        <div className={`flex items-center gap-1 ${getSentimentColor()}`}>
          {getSentimentIcon()}
          <span className="text-xs capitalize">{presence.netSentiment}</span>
        </div>
      </div>
      
      <div className="text-xs text-gray-400 mb-3">
        {presence.totalBrokers} AI brokers active on {ticker}
      </div>

      <div className="space-y-2 max-h-48 overflow-y-auto">
        {presence.presenceList.map((broker, idx) => (
          <AIBrokerCard key={idx} broker={broker} />
        ))}
      </div>

      {presence.dominantArchetype && (
        <div className="mt-3 pt-3 border-t border-gray-700">
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-500">Dominant archetype:</span>
            <span className="text-purple-400">{presence.dominantArchetype}</span>
          </div>
        </div>
      )}
    </div>
  );
}

interface AssetSlidersWidgetProps {
  capital?: number;
  userId?: string;
  className?: string;
}

function AllocationSlider({ 
  asset, 
  onChange,
  disabled = false,
}: { 
  asset: AssetAllocation; 
  onChange: (ticker: string, value: number) => void;
  disabled?: boolean;
}) {
  const drift = asset.currentAllocation - asset.targetAllocation;
  const driftColor = Math.abs(drift) > 5 ? 'text-red-400' : Math.abs(drift) > 2 ? 'text-amber-400' : 'text-gray-400';

  return (
    <div className="bg-gray-800/40 rounded-lg p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-gray-200 truncate max-w-[150px]">{asset.name}</span>
          {asset.locked && <Lock className="w-3 h-3 text-gray-500" />}
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-xs ${driftColor}`}>
            {drift > 0 ? '+' : ''}{drift.toFixed(1)}%
          </span>
          <span className="text-xs font-mono text-gray-300">{asset.targetAllocation}%</span>
        </div>
      </div>
      <div className="relative">
        <input
          type="range"
          min="0"
          max="50"
          value={asset.targetAllocation}
          onChange={(e) => onChange(asset.ticker, parseInt(e.target.value))}
          disabled={disabled || asset.locked}
          className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          style={{
            background: `linear-gradient(to right, #8b5cf6 0%, #8b5cf6 ${asset.targetAllocation * 2}%, #374151 ${asset.targetAllocation * 2}%, #374151 100%)`,
          }}
        />
        <div 
          className="absolute top-0 h-2 bg-green-500/30 rounded-lg pointer-events-none"
          style={{
            left: `${Math.min(asset.targetAllocation, asset.currentAllocation) * 2}%`,
            width: `${Math.abs(asset.currentAllocation - asset.targetAllocation) * 2}%`,
          }}
        />
      </div>
      <div className="flex justify-between text-xs text-gray-500 mt-1">
        <span>Current: {asset.currentAllocation}%</span>
        <span className="font-mono text-gray-400">{asset.ticker}</span>
      </div>
    </div>
  );
}

export function AssetSlidersWidget({ capital = 0, userId = 'default', className = '' }: AssetSlidersWidgetProps) {
  const { sliders, isLoading, error, isSaving, saveSliders, rebalance, isLocked } = useAssetSliders(capital, userId);
  const [localAllocations, setLocalAllocations] = useState<AssetAllocation[] | null>(null);
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    if (sliders?.allocations?.assets) {
      setLocalAllocations(sliders.allocations.assets);
      setHasChanges(false);
    }
  }, [sliders?.allocations?.assets]);

  const handleSliderChange = (ticker: string, value: number) => {
    if (!localAllocations) return;
    const updated = localAllocations.map(a => 
      a.ticker === ticker ? { ...a, targetAllocation: value } : a
    );
    setLocalAllocations(updated);
    setHasChanges(true);
  };

  const handleSave = async () => {
    if (!sliders?.allocations || !localAllocations) return;
    const updated = { ...sliders.allocations, assets: localAllocations };
    const success = await saveSliders(updated);
    if (success) {
      setHasChanges(false);
    }
  };

  const handleRebalance = async () => {
    const result = await rebalance();
    if (result.success) {
      setHasChanges(false);
    }
  };

  const totalAllocation = localAllocations?.reduce((sum, a) => sum + a.targetAllocation, 0) ?? 0;
  const isValidTotal = Math.abs(totalAllocation - 100) < 0.01;

  if (isLoading) {
    return (
      <div className={`animate-pulse bg-gray-800/50 rounded-lg p-4 ${className}`}>
        <div className="h-4 bg-gray-700 rounded w-1/2 mb-4"></div>
        <div className="space-y-3">
          {[1, 2, 3].map(i => <div key={i} className="h-16 bg-gray-700/50 rounded"></div>)}
        </div>
      </div>
    );
  }

  if (isLocked) {
    return (
      <div className={`bg-gray-900/80 border border-gray-800 rounded-lg p-4 ${className}`}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-gray-200 flex items-center gap-2">
            <Gauge className="w-4 h-4 text-blue-400" />
            Asset Allocation
          </h3>
          <Badge variant="outline" className="text-xs text-amber-400 border-amber-400/30">
            <Lock className="w-3 h-3 mr-1" />
            T3+ Only
          </Badge>
        </div>
        <div className="bg-gray-800/50 rounded-lg p-4 text-center">
          <Lock className="w-8 h-8 mx-auto text-gray-600 mb-2" />
          <p className="text-sm text-gray-400">{sliders?.message || 'Asset sliders unlock at Analyst tier'}</p>
          <p className="text-xs text-gray-500 mt-2">
            Reach $50,000 capital to unlock
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-gray-900/80 border border-gray-800 rounded-lg p-4 ${className}`}>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-200 flex items-center gap-2">
          <Gauge className="w-4 h-4 text-blue-400" />
          Asset Allocation
        </h3>
        <div className="flex items-center gap-2">
          <span className={`text-xs font-mono ${isValidTotal ? 'text-green-400' : 'text-red-400'}`}>
            {totalAllocation.toFixed(0)}%
          </span>
          {hasChanges && (
            <Badge variant="outline" className="text-xs text-amber-400">Unsaved</Badge>
          )}
        </div>
      </div>

      {error && (
        <div className="bg-red-900/20 border border-red-800/30 rounded-lg p-2 mb-3 text-xs text-red-400">
          {error}
        </div>
      )}

      <div className="space-y-2 max-h-64 overflow-y-auto mb-3">
        {localAllocations?.map(asset => (
          <AllocationSlider
            key={asset.ticker}
            asset={asset}
            onChange={handleSliderChange}
            disabled={isSaving}
          />
        ))}
      </div>

      <div className="flex gap-2">
        <Button
          onClick={handleSave}
          disabled={!hasChanges || !isValidTotal || isSaving}
          className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
          size="sm"
        >
          {isSaving ? <Activity className="w-4 h-4 animate-spin mr-2" /> : null}
          Save Targets
        </Button>
        {sliders?.tierFeatures?.autoRebalanceAvailable && (
          <Button
            onClick={handleRebalance}
            disabled={isSaving}
            variant="outline"
            className="text-green-400 border-green-700 hover:bg-green-900/30"
            size="sm"
          >
            <Target className="w-4 h-4 mr-2" />
            Rebalance
          </Button>
        )}
      </div>

      {!isValidTotal && (
        <p className="text-xs text-red-400 mt-2 text-center">
          Allocations must sum to 100% (currently {totalAllocation.toFixed(1)}%)
        </p>
      )}
    </div>
  );
}

interface MarketStatusPanelProps {
  capital?: number;
  className?: string;
}

export function MarketStatusPanel({ capital = 0, className = '' }: MarketStatusPanelProps) {
  const { intelligence, isLoading, hasMarketAccess } = useBrokerIntelligence(capital);
  const market = intelligence?.marketStatus;

  if (isLoading) {
    return (
      <div className={`animate-pulse bg-gray-800/50 rounded-lg p-4 ${className}`}>
        <div className="h-4 bg-gray-700 rounded w-1/2 mb-4"></div>
        <div className="grid grid-cols-3 gap-3">
          {[1, 2, 3].map(i => <div key={i} className="h-16 bg-gray-700/50 rounded"></div>)}
        </div>
      </div>
    );
  }

  if (!hasMarketAccess || !market) {
    return (
      <div className={`bg-gray-900/80 border border-gray-800 rounded-lg p-4 ${className}`}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-gray-200 flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-400" />
            Market Status
          </h3>
          <Badge variant="outline" className="text-xs text-amber-400 border-amber-400/30">
            <Lock className="w-3 h-3 mr-1" />
            T1+ Required
          </Badge>
        </div>
        <div className="bg-gray-800/50 rounded-lg p-4 text-center">
          <Lock className="w-8 h-8 mx-auto text-gray-600 mb-2" />
          <p className="text-sm text-gray-400">Market intelligence available at Associate tier (T1)</p>
        </div>
      </div>
    );
  }

  const getLiquidityColor = () => {
    switch (market.liquidity.state) {
      case 'LIVE': return 'text-green-400 bg-green-500/20';
      case 'THIN': return 'text-amber-400 bg-amber-500/20';
      case 'INDICATIVE': return 'text-blue-400 bg-blue-500/20';
      case 'STALE': return 'text-red-400 bg-red-500/20';
      case 'CLOSED': return 'text-gray-400 bg-gray-500/20';
      default: return 'text-gray-400 bg-gray-500/20';
    }
  };

  const getVolatilityColor = () => {
    switch (market.volatility.regime) {
      case 'LOW': return 'text-green-400';
      case 'NORMAL': return 'text-blue-400';
      case 'HIGH': return 'text-amber-400';
      case 'EXTREME': return 'text-red-400';
      default: return 'text-gray-400';
    }
  };

  return (
    <div className={`bg-gray-900/80 border border-gray-800 rounded-lg p-4 ${className}`}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-gray-200 flex items-center gap-2">
          <Activity className="w-4 h-4 text-blue-400" />
          Market Status
        </h3>
        <Badge className={getLiquidityColor()}>
          {market.liquidity.state}
        </Badge>
      </div>

      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="bg-gray-800/50 rounded-lg p-3 text-center">
          <div className="text-xs text-gray-500 mb-1">Mid Price</div>
          <div className="text-lg font-mono text-green-400">${market.orderBook.midPrice.toFixed(2)}</div>
        </div>
        <div className="bg-gray-800/50 rounded-lg p-3 text-center">
          <div className="text-xs text-gray-500 mb-1">Spread</div>
          <div className="text-lg font-mono text-amber-400">${market.orderBook.spread.toFixed(2)}</div>
        </div>
        <div className="bg-gray-800/50 rounded-lg p-3 text-center">
          <div className="text-xs text-gray-500 mb-1">Liquidity</div>
          <div className="text-lg font-mono text-blue-400">{market.liquidity.score}%</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-gray-800/40 rounded-lg p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-gray-500">Order Book Depth</span>
          </div>
          <div className="flex justify-between text-xs">
            <div className="text-green-400">
              <span className="text-gray-500">Bid:</span> {market.orderBook.bidDepth}
            </div>
            <div className="text-red-400">
              <span className="text-gray-500">Ask:</span> {market.orderBook.askDepth}
            </div>
          </div>
          <div className="mt-2 h-2 bg-gray-700 rounded overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-green-500 to-red-500"
              style={{ 
                width: `${Math.max(10, Math.min(90, 50 + market.orderBook.imbalance * 50))}%` 
              }}
            />
          </div>
        </div>
        <div className="bg-gray-800/40 rounded-lg p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-gray-500">Volatility</span>
            <span className={`text-xs font-semibold ${getVolatilityColor()}`}>
              {market.volatility.regime}
            </span>
          </div>
          <div className="flex justify-between text-xs">
            <div>
              <span className="text-gray-500">Current:</span>{' '}
              <span className="font-mono">{(market.volatility.current * 100).toFixed(1)}%</span>
            </div>
            <div>
              <span className="text-gray-500">Base:</span>{' '}
              <span className="font-mono text-gray-400">{(market.volatility.base * 100).toFixed(1)}%</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface DeskHealthPanelProps {
  capital?: number;
  className?: string;
}

export function DeskHealthPanel({ capital = 0, className = '' }: DeskHealthPanelProps) {
  const { desks, isLoading, isLocked } = useDeskIntelligence(capital);

  if (isLoading) {
    return (
      <div className={`animate-pulse bg-gray-800/50 rounded-lg p-4 ${className}`}>
        <div className="h-4 bg-gray-700 rounded w-1/2 mb-4"></div>
        <div className="space-y-2">
          {[1, 2, 3].map(i => <div key={i} className="h-8 bg-gray-700/50 rounded"></div>)}
        </div>
      </div>
    );
  }

  if (isLocked || !desks) {
    return (
      <div className={`bg-gray-900/80 border border-gray-800 rounded-lg p-4 ${className}`}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-gray-200 flex items-center gap-2">
            <Users className="w-4 h-4 text-purple-400" />
            Desk Health Monitor
          </h3>
          <Badge variant="outline" className="text-xs text-amber-400 border-amber-400/30">
            <Lock className="w-3 h-3 mr-1" />
            T4+ Required
          </Badge>
        </div>
        <div className="bg-gray-800/50 rounded-lg p-4 text-center">
          <Lock className="w-8 h-8 mx-auto text-gray-600 mb-2" />
          <p className="text-sm text-gray-400">Desk collapse monitoring unlocks at Senior Analyst tier</p>
          <p className="text-xs text-gray-500 mt-2">Reach $300,000 capital to unlock</p>
        </div>
      </div>
    );
  }

  const getSystemStateColor = () => {
    switch (desks.systemState) {
      case 'NORMAL': return 'text-green-400 bg-green-500/20';
      case 'STRESSED': return 'text-amber-400 bg-amber-500/20';
      case 'CRITICAL': return 'text-red-400 bg-red-500/20';
      default: return 'text-gray-400 bg-gray-500/20';
    }
  };

  return (
    <div className={`bg-gray-900/80 border border-gray-800 rounded-lg p-4 ${className}`}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-gray-200 flex items-center gap-2">
          <Users className="w-4 h-4 text-purple-400" />
          Desk Health Monitor
        </h3>
        <Badge className={getSystemStateColor()}>
          {desks.systemState}
        </Badge>
      </div>

      <div className="grid grid-cols-4 gap-2 mb-4">
        <div className="bg-gray-800/50 rounded p-2 text-center">
          <div className="text-lg font-mono text-green-400">{desks.summary.activeDesks}</div>
          <div className="text-xs text-gray-500">Active</div>
        </div>
        <div className="bg-gray-800/50 rounded p-2 text-center">
          <div className="text-lg font-mono text-amber-400">{desks.summary.stressedDesks}</div>
          <div className="text-xs text-gray-500">Stressed</div>
        </div>
        <div className="bg-gray-800/50 rounded p-2 text-center">
          <div className="text-lg font-mono text-red-400">{desks.summary.failedDesks}</div>
          <div className="text-xs text-gray-500">Failed</div>
        </div>
        <div className="bg-gray-800/50 rounded p-2 text-center">
          <div className="text-lg font-mono text-blue-400">{desks.summary.totalHouses}</div>
          <div className="text-xs text-gray-500">Houses</div>
        </div>
      </div>

      {desks.topRisks.length > 0 && (
        <div className="mb-3">
          <h4 className="text-xs text-gray-500 mb-2">Top Risk Desks</h4>
          <div className="space-y-1">
            {desks.topRisks.slice(0, 3).map(risk => (
              <div key={risk.deskId} className="flex items-center justify-between bg-red-900/20 rounded px-2 py-1 text-xs">
                <span className="text-gray-300">{risk.deskId}</span>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs">{risk.state}</Badge>
                  <span className="text-red-400 font-mono">{(risk.stressLevel * 100).toFixed(0)}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {desks.houseAlerts.length > 0 && (
        <div>
          <h4 className="text-xs text-gray-500 mb-2">House Alerts</h4>
          <div className="space-y-1">
            {desks.houseAlerts.map(alert => (
              <div key={alert.houseId} className="flex items-center justify-between bg-amber-900/20 rounded px-2 py-1 text-xs">
                <span className="text-gray-300">{alert.houseId}</span>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs">{alert.state}</Badge>
                  <span className="text-amber-400 font-mono">HSI: {(alert.hsi * 100).toFixed(0)}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {desks.topRisks.length === 0 && desks.houseAlerts.length === 0 && (
        <div className="text-center text-xs text-gray-500 py-2">
          All desks operating normally
        </div>
      )}
    </div>
  );
}

interface RegulatoryPanelProps {
  capital?: number;
  className?: string;
}

export function RegulatoryPanel({ capital = 0, className = '' }: RegulatoryPanelProps) {
  const { regulatory, isLoading, isLocked } = useRegulatoryIntelligence(capital);

  if (isLoading) {
    return (
      <div className={`animate-pulse bg-gray-800/50 rounded-lg p-4 ${className}`}>
        <div className="h-4 bg-gray-700 rounded w-1/2 mb-4"></div>
        <div className="space-y-2">
          {[1, 2, 3].map(i => <div key={i} className="h-10 bg-gray-700/50 rounded"></div>)}
        </div>
      </div>
    );
  }

  if (isLocked || !regulatory) {
    return (
      <div className={`bg-gray-900/80 border border-gray-800 rounded-lg p-4 ${className}`}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-gray-200 flex items-center gap-2">
            <Shield className="w-4 h-4 text-amber-400" />
            Regulatory Intelligence
          </h3>
          <Badge variant="outline" className="text-xs text-amber-400 border-amber-400/30">
            <Lock className="w-3 h-3 mr-1" />
            T6+ Required
          </Badge>
        </div>
        <div className="bg-gray-800/50 rounded-lg p-4 text-center">
          <Lock className="w-8 h-8 mx-auto text-gray-600 mb-2" />
          <p className="text-sm text-gray-400">Regulatory oversight unlocks at Director tier</p>
          <p className="text-xs text-gray-500 mt-2">Reach $5,000,000 capital to unlock</p>
        </div>
      </div>
    );
  }

  const getRegulatorStateColor = (state: string) => {
    switch (state) {
      case 'DORMANT': return 'text-gray-400 bg-gray-500/20';
      case 'OBSERVING': return 'text-blue-400 bg-blue-500/20';
      case 'INTERVENING': return 'text-red-400 bg-red-500/20';
      case 'WITHDRAWING': return 'text-amber-400 bg-amber-500/20';
      case 'POST_MORTEM': return 'text-purple-400 bg-purple-500/20';
      default: return 'text-gray-400 bg-gray-500/20';
    }
  };

  return (
    <div className={`bg-gray-900/80 border border-gray-800 rounded-lg p-4 ${className}`}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-gray-200 flex items-center gap-2">
          <Shield className="w-4 h-4 text-amber-400" />
          Regulatory Intelligence
        </h3>
        {regulatory.epoch && (
          <Badge variant="outline" className="text-xs text-purple-400 border-purple-400/30">
            {regulatory.epoch.name}
          </Badge>
        )}
      </div>

      <div className="space-y-2 mb-4">
        {regulatory.regulators.map(reg => (
          <div key={reg.id} className="flex items-center justify-between bg-gray-800/40 rounded px-3 py-2">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-gray-500" />
              <span className="text-sm text-gray-300">{reg.name}</span>
            </div>
            <Badge className={getRegulatorStateColor(reg.state)}>
              {reg.state}
            </Badge>
          </div>
        ))}
      </div>

      {regulatory.scars && regulatory.scars.total > 0 && (
        <div className="bg-red-900/20 border border-red-800/30 rounded-lg p-3 mb-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-red-400 font-semibold">Market Scars</span>
            <span className="text-xs font-mono text-red-400">{regulatory.scars.total} active</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {Object.entries(regulatory.scars.byType).map(([type, count]) => (
              <Badge key={type} variant="outline" className="text-xs text-red-400 border-red-400/30">
                {type}: {count}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {(regulatory.interventions?.length || 0) > 0 && (
        <div className="bg-amber-900/20 border border-amber-800/30 rounded-lg p-3">
          <div className="text-xs text-amber-400 font-semibold mb-2">Recent Interventions</div>
          <div className="space-y-1">
            {regulatory.interventions?.slice(0, 3).map(int => (
              <div key={int.id} className="flex items-center justify-between text-xs">
                <span className="text-gray-400">{int.regulatorId} - {int.type}</span>
                <span className="text-gray-500">{int.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {(!regulatory.interventions || regulatory.interventions.length === 0) && 
       (!regulatory.scars || regulatory.scars.total === 0) && (
        <div className="text-center text-xs text-gray-500 py-2">
          No active regulatory interventions
        </div>
      )}
    </div>
  );
}

interface CareerTierData {
  tier: number;
  name: string;
  capitalRequired: number;
  capabilities: string[];
  riskDimension: string;
  limits: {
    maxLeverage: string;
    maxPosition: string;
    marginDiscount: string;
  };
}

const CAREER_LADDER: CareerTierData[] = [
  {
    tier: 0,
    name: 'Paper Trader',
    capitalRequired: 0,
    capabilities: ['View Markets', 'Paper Trading', 'Build Resume', 'Apply to Firms'],
    riskDimension: 'Pre-career training',
    limits: { maxLeverage: '1.0x', maxPosition: '0%', marginDiscount: '0%' }
  },
  {
    tier: 1,
    name: 'Associate',
    capitalRequired: 0,
    capabilities: ['Execute Trades', 'Pledge Class'],
    riskDimension: 'Order execution basics',
    limits: { maxLeverage: '1.0x', maxPosition: '5%', marginDiscount: '0%' }
  },
  {
    tier: 2,
    name: 'Junior Broker',
    capitalRequired: 10000,
    capabilities: ['Client Management'],
    riskDimension: 'Client relationship responsibility',
    limits: { maxLeverage: '1.0x', maxPosition: '10%', marginDiscount: '0%' }
  },
  {
    tier: 3,
    name: 'Broker',
    capitalRequired: 50000,
    capabilities: ['Balance Sheet Access', 'Commodity Buffers'],
    riskDimension: 'Capital allocation',
    limits: { maxLeverage: '1.5x', maxPosition: '15%', marginDiscount: '0%' }
  },
  {
    tier: 4,
    name: 'Analyst',
    capitalRequired: 300000,
    capabilities: ['Repo Funding', 'Basic Options', 'Risk Analysis'],
    riskDimension: 'Leverage and derivatives',
    limits: { maxLeverage: '2.0x', maxPosition: '20%', marginDiscount: '5%' }
  },
  {
    tier: 5,
    name: 'Desk Lead',
    capitalRequired: 500000,
    capabilities: ['Arbitrage Signals', 'Advanced Options', 'CDS Trading', 'Team Lead'],
    riskDimension: 'Complex instruments and leadership',
    limits: { maxLeverage: '2.5x', maxPosition: '25%', marginDiscount: '10%' }
  },
  {
    tier: 6,
    name: 'Senior Broker',
    capitalRequired: 5000000,
    capabilities: ['Arbitrage Execution', 'Structured Products', 'Team Management'],
    riskDimension: 'Structured risk execution',
    limits: { maxLeverage: '3.0x', maxPosition: '30%', marginDiscount: '15%' }
  },
  {
    tier: 7,
    name: 'Partner',
    capitalRequired: 20000000,
    capabilities: ['Custom Arbitrage', 'House Policy', 'Regulatory Intel'],
    riskDimension: 'Institutional policy authority',
    limits: { maxLeverage: '4.0x', maxPosition: '40%', marginDiscount: '20%' }
  },
  {
    tier: 8,
    name: 'C-Level Executive',
    capitalRequired: 50000000,
    capabilities: ['Emergency Override', 'Ecosystem Intelligence'],
    riskDimension: 'Firm-wide authority',
    limits: { maxLeverage: '5.0x', maxPosition: '50%', marginDiscount: '25%' }
  },
  {
    tier: 9,
    name: 'Principal',
    capitalRequired: 100000000,
    capabilities: ['Full System Access', 'Meta-Intelligence', 'Epoch Authority'],
    riskDimension: 'Constitutional authority',
    limits: { maxLeverage: '6.0x', maxPosition: '60%', marginDiscount: '30%' }
  }
];

function formatCapital(amount: number): string {
  if (amount >= 1000000) return `$${(amount / 1000000).toFixed(0)}M`;
  if (amount >= 1000) return `$${(amount / 1000).toFixed(0)}K`;
  return `$${amount}`;
}

interface CareerLadderProps {
  capital?: number;
  isHiredByFirm?: boolean;
  className?: string;
}

export function CareerLadder({ capital = 0, isHiredByFirm = false, className = '' }: CareerLadderProps) {
  const calculateCurrentTier = (): number => {
    if (!isHiredByFirm) {
      return 0;
    }
    for (let i = CAREER_LADDER.length - 1; i >= 1; i--) {
      if (capital >= CAREER_LADDER[i].capitalRequired) {
        return CAREER_LADDER[i].tier;
      }
    }
    return 1;
  };

  const currentTier = calculateCurrentTier();

  const nextTier = CAREER_LADDER.find(t => t.tier === currentTier + 1);
  const calculateProgress = (): number => {
    if (!nextTier) return 100;
    if (currentTier === 0) {
      return 0;
    }
    if (nextTier.capitalRequired === 0) {
      return 0;
    }
    return Math.min(100, (capital / nextTier.capitalRequired) * 100);
  };
  const progressToNext = calculateProgress();

  return (
    <div className={`bg-gradient-to-b from-gray-900 via-gray-900 to-gray-950 border border-gray-700 rounded-lg ${className}`}>
      <div className="p-4 border-b border-gray-800">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-amber-400" />
            <span className="font-semibold text-gray-200">Career Ladder</span>
          </div>
          <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30">
            T{currentTier} • {CAREER_LADDER[currentTier]?.name}
          </Badge>
        </div>

        <div className="text-xs text-gray-400 mb-2">
          Current Capital: <span className="text-green-400 font-mono">${capital.toLocaleString()}</span>
        </div>

        {nextTier && (
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-gray-500">Progress to T{nextTier.tier}</span>
              <span className="text-gray-400">
                {currentTier === 0 
                  ? 'Apply to firm' 
                  : formatCapital(nextTier.capitalRequired)}
              </span>
            </div>
            {currentTier === 0 ? (
              <div className="text-xs text-purple-400 italic">
                Build your paper trading resume, then apply to a firm
              </div>
            ) : (
              <Progress value={progressToNext} className="h-1.5" />
            )}
          </div>
        )}
      </div>

      <div className="p-2 space-y-1 max-h-[500px] overflow-y-auto">
        {CAREER_LADDER.map((tier) => {
          const isUnlocked = tier.tier === 0 
            ? true 
            : tier.tier === 1 
              ? isHiredByFirm 
              : isHiredByFirm && capital >= tier.capitalRequired;
          const isCurrent = tier.tier === currentTier;
          const isNext = tier.tier === currentTier + 1;

          return (
            <div
              key={tier.tier}
              className={`rounded-lg p-3 transition-all ${
                isCurrent
                  ? 'bg-gradient-to-r from-amber-900/40 to-amber-800/20 border border-amber-600/50'
                  : isUnlocked
                  ? 'bg-gray-800/40 border border-gray-700/50'
                  : isNext
                  ? 'bg-gray-800/20 border border-gray-700/30 border-dashed'
                  : 'bg-gray-900/40 border border-gray-800/30 opacity-60'
              }`}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                    isCurrent
                      ? 'bg-amber-500 text-black'
                      : isUnlocked
                      ? 'bg-green-600 text-white'
                      : 'bg-gray-700 text-gray-400'
                  }`}>
                    {tier.tier}
                  </div>
                  <div>
                    <div className={`font-semibold text-sm ${
                      isCurrent ? 'text-amber-300' : isUnlocked ? 'text-gray-200' : 'text-gray-500'
                    }`}>
                      {tier.name}
                    </div>
                    <div className="text-xs text-gray-500">
                      {tier.tier === 0 
                        ? 'Build paper resume' 
                        : tier.tier === 1 
                          ? 'Requires firm acceptance' 
                          : formatCapital(tier.capitalRequired)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {isCurrent && (
                    <Badge className="bg-amber-500/30 text-amber-300 border-amber-500/50 text-xs">
                      Current
                    </Badge>
                  )}
                  {!isUnlocked && (
                    <Lock className="w-4 h-4 text-gray-600" />
                  )}
                </div>
              </div>

              <div className="text-xs text-gray-400 mb-2 italic">
                "{tier.riskDimension}"
              </div>

              <div className="flex flex-wrap gap-1 mb-2">
                {tier.capabilities.map((cap, i) => (
                  <Badge
                    key={i}
                    variant="outline"
                    className={`text-xs ${
                      isUnlocked
                        ? 'text-green-400 border-green-500/30'
                        : 'text-gray-500 border-gray-600/30'
                    }`}
                  >
                    {isUnlocked ? '✓' : '○'} {cap}
                  </Badge>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className={`bg-gray-900/60 rounded px-2 py-1 ${isUnlocked ? '' : 'opacity-50'}`}>
                  <div className="text-gray-500">Leverage</div>
                  <div className={isUnlocked ? 'text-blue-400 font-mono' : 'text-gray-600 font-mono'}>
                    {tier.limits.maxLeverage}
                  </div>
                </div>
                <div className={`bg-gray-900/60 rounded px-2 py-1 ${isUnlocked ? '' : 'opacity-50'}`}>
                  <div className="text-gray-500">Position</div>
                  <div className={isUnlocked ? 'text-purple-400 font-mono' : 'text-gray-600 font-mono'}>
                    {tier.limits.maxPosition}
                  </div>
                </div>
                <div className={`bg-gray-900/60 rounded px-2 py-1 ${isUnlocked ? '' : 'opacity-50'}`}>
                  <div className="text-gray-500">Margin</div>
                  <div className={isUnlocked ? 'text-green-400 font-mono' : 'text-gray-600 font-mono'}>
                    -{tier.limits.marginDiscount}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="p-3 border-t border-gray-800 bg-gray-900/50">
        <div className="text-xs text-gray-500 text-center">
          Power is cumulative, conditional, and accountable.
          <br />
          <span className="text-gray-600">Each tier unlocks one new risk dimension.</span>
        </div>
      </div>
    </div>
  );
}

interface IntelligenceBureauProps {
  capital?: number;
  className?: string;
}

export function IntelligenceBureau({ capital = 0, className = '' }: IntelligenceBureauProps) {
  const { intelligence, isLoading } = useBrokerIntelligence(capital);

  if (isLoading) {
    return (
      <div className={`animate-pulse space-y-4 ${className}`}>
        <div className="h-40 bg-gray-800/50 rounded-lg"></div>
        <div className="h-32 bg-gray-800/50 rounded-lg"></div>
        <div className="h-36 bg-gray-800/50 rounded-lg"></div>
      </div>
    );
  }

  return (
    <div className={`space-y-4 ${className}`}>
      <div className="bg-gradient-to-r from-gray-900 to-gray-800 border border-gray-700 rounded-lg p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Eye className="w-5 h-5 text-amber-400" />
            <span className="font-semibold text-gray-200">Nite Owl Intelligence Bureau</span>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs">{intelligence?.tier || 'T1'}</Badge>
            <span className="text-xs text-gray-500">
              Access Level {intelligence?.accessLevel || 1}/8
            </span>
          </div>
        </div>
      </div>

      <MarketStatusPanel capital={capital} />
      <DeskHealthPanel capital={capital} />
      <RegulatoryPanel capital={capital} />
    </div>
  );
}
