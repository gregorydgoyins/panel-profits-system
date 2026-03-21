import { useState } from 'react';
import { Info, Activity, AlertTriangle, Clock, XCircle, Zap, Newspaper, Bot, GitBranch, Sun, AlertOctagon } from 'lucide-react';

export type PriceConfidenceState = 'LIVE' | 'THIN' | 'INDICATIVE' | 'STALE' | 'CLOSED';

export interface PriceCause {
  source: 'news' | 'liquidity_decay' | 'ai_broker' | 'arbitrage' | 'market_hours' | 'stress_event';
  label: string;
  description: string;
  impact: 'positive' | 'negative' | 'neutral';
  magnitude: 'low' | 'medium' | 'high';
  timestamp: Date;
}

export interface PriceExplanation {
  ticker: string;
  confidence: {
    state: PriceConfidenceState;
    stateLabel: string;
    stateDescription: string;
    liquidity: number;
    liquidityLabel: string;
  };
  causes: PriceCause[];
  activeBrokers: { archetype: string; count: number; dominantAction: 'BUY' | 'SELL' | 'HOLD' }[];
  arbitrageOpportunity: boolean;
  lastUpdated: Date;
}

const STATE_STYLES: Record<PriceConfidenceState, { bg: string; border: string; text: string; icon: typeof Activity }> = {
  LIVE: { bg: 'bg-emerald-500/20', border: 'border-emerald-500/50', text: 'text-emerald-400', icon: Activity },
  THIN: { bg: 'bg-amber-500/20', border: 'border-amber-500/50', text: 'text-amber-400', icon: AlertTriangle },
  INDICATIVE: { bg: 'bg-orange-500/20', border: 'border-orange-500/50', text: 'text-orange-400', icon: Clock },
  STALE: { bg: 'bg-red-500/20', border: 'border-red-500/50', text: 'text-red-400', icon: AlertTriangle },
  CLOSED: { bg: 'bg-gray-500/20', border: 'border-gray-500/50', text: 'text-gray-400', icon: XCircle },
};

const CAUSE_ICONS: Record<PriceCause['source'], typeof Newspaper> = {
  news: Newspaper,
  liquidity_decay: Clock,
  ai_broker: Bot,
  arbitrage: GitBranch,
  market_hours: Sun,
  stress_event: AlertOctagon,
};

interface PriceConfidenceBadgeProps {
  state: PriceConfidenceState;
  stateLabel?: string;
  compact?: boolean;
  showTooltip?: boolean;
}

export function PriceConfidenceBadge({ state, stateLabel, compact = false, showTooltip = true }: PriceConfidenceBadgeProps) {
  const style = STATE_STYLES[state];
  const Icon = style.icon;

  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border ${style.bg} ${style.border} ${showTooltip ? 'cursor-help' : ''}`}
      title={showTooltip ? `Price Confidence: ${stateLabel || state}` : undefined}
    >
      <Icon className={`w-3 h-3 ${style.text}`} />
      {!compact && <span className={`text-xs font-medium ${style.text}`}>{stateLabel || state}</span>}
    </div>
  );
}

interface LiquidityMeterProps {
  liquidity: number;
  liquidityLabel: string;
  compact?: boolean;
}

export function LiquidityMeter({ liquidity, liquidityLabel, compact = false }: LiquidityMeterProps) {
  const percentage = Math.min(100, Math.max(0, liquidity * 100));
  
  const getColor = () => {
    if (percentage >= 70) return 'bg-emerald-500';
    if (percentage >= 40) return 'bg-amber-500';
    if (percentage >= 20) return 'bg-orange-500';
    return 'bg-red-500';
  };

  return (
    <div className="flex items-center gap-2">
      <div className={`${compact ? 'w-12' : 'w-20'} h-1.5 bg-gray-700 rounded-full overflow-hidden`}>
        <div 
          className={`h-full ${getColor()} transition-all duration-300`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      {!compact && <span className="text-xs text-gray-400">{liquidityLabel}</span>}
    </div>
  );
}

interface VolatilityCauseTagProps {
  cause: PriceCause;
  compact?: boolean;
}

export function VolatilityCauseTag({ cause, compact = false }: VolatilityCauseTagProps) {
  const Icon = CAUSE_ICONS[cause.source];
  
  const impactColor = cause.impact === 'positive' ? 'text-emerald-400' : 
                      cause.impact === 'negative' ? 'text-red-400' : 'text-gray-400';

  const magnitudeOpacity = cause.magnitude === 'high' ? 'opacity-100' : 
                           cause.magnitude === 'medium' ? 'opacity-75' : 'opacity-50';

  return (
    <div 
      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded bg-gray-800/60 border border-gray-700 ${magnitudeOpacity}`}
      title={cause.description}
    >
      <Icon className={`w-3 h-3 ${impactColor}`} />
      {!compact && <span className="text-xs text-gray-300">{cause.label}</span>}
    </div>
  );
}

interface PriceExplanationPanelProps {
  explanation: PriceExplanation;
  onClose?: () => void;
}

export function PriceExplanationPanel({ explanation, onClose }: PriceExplanationPanelProps) {
  const style = STATE_STYLES[explanation.confidence.state];
  const Icon = style.icon;

  return (
    <div className="absolute z-50 w-80 p-4 bg-gray-900 border border-gray-700 rounded-lg shadow-xl">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-semibold text-white">Why This Price Moved</h4>
        {onClose && (
          <button onClick={onClose} className="text-gray-500 hover:text-gray-300">
            <XCircle className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="space-y-4">
        <div className={`p-3 rounded ${style.bg} border ${style.border}`}>
          <div className="flex items-center gap-2 mb-1">
            <Icon className={`w-4 h-4 ${style.text}`} />
            <span className={`text-sm font-medium ${style.text}`}>
              {explanation.confidence.stateLabel}
            </span>
          </div>
          <p className="text-xs text-gray-400">{explanation.confidence.stateDescription}</p>
          <div className="mt-2">
            <LiquidityMeter 
              liquidity={explanation.confidence.liquidity} 
              liquidityLabel={explanation.confidence.liquidityLabel} 
            />
          </div>
        </div>

        {explanation.causes.length > 0 && (
          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide mb-2">Price Influences</p>
            <div className="space-y-2">
              {explanation.causes.map((cause, i) => {
                const CauseIcon = CAUSE_ICONS[cause.source];
                const impactColor = cause.impact === 'positive' ? 'text-emerald-400' : 
                                    cause.impact === 'negative' ? 'text-red-400' : 'text-gray-400';
                return (
                  <div key={i} className="flex items-start gap-2 p-2 bg-gray-800/50 rounded">
                    <CauseIcon className={`w-4 h-4 mt-0.5 ${impactColor} flex-shrink-0`} />
                    <div>
                      <p className="text-xs font-medium text-gray-200">{cause.label}</p>
                      <p className="text-xs text-gray-500">{cause.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {explanation.activeBrokers.length > 0 && (
          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide mb-2">AI Broker Activity</p>
            <div className="flex flex-wrap gap-1">
              {explanation.activeBrokers.slice(0, 4).map((broker, i) => (
                <span 
                  key={i} 
                  className="inline-flex items-center gap-1 px-2 py-0.5 text-xs bg-purple-500/20 text-purple-400 rounded border border-purple-500/30"
                >
                  <Bot className="w-3 h-3" />
                  {broker.archetype.replace(/_/g, ' ')}
                  <span className="text-purple-300">×{broker.count}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {explanation.arbitrageOpportunity && (
          <div className="flex items-center gap-2 p-2 bg-blue-500/10 border border-blue-500/30 rounded">
            <GitBranch className="w-4 h-4 text-blue-400" />
            <span className="text-xs text-blue-300">Arbitrage opportunity detected</span>
          </div>
        )}
      </div>
    </div>
  );
}

interface PriceWithExplanationProps {
  price: number;
  explanation?: PriceExplanation | null;
  isLoading?: boolean;
  className?: string;
}

export function PriceWithExplanation({ price, explanation, isLoading, className = '' }: PriceWithExplanationProps) {
  const [showPanel, setShowPanel] = useState(false);

  const formatPrice = (p: number) => `$${p.toFixed(2)}`;

  return (
    <div className={`relative inline-flex items-center gap-2 ${className}`}>
      <span className="font-mono text-white">{formatPrice(price)}</span>
      
      {explanation && (
        <>
          <PriceConfidenceBadge 
            state={explanation.confidence.state} 
            stateLabel={explanation.confidence.stateLabel}
            compact 
          />
          
          {explanation.causes.length > 0 && (
            <VolatilityCauseTag cause={explanation.causes[0]} compact />
          )}

          <button
            onClick={() => setShowPanel(!showPanel)}
            className="p-1 rounded hover:bg-gray-700 text-gray-400 hover:text-gray-200 transition-colors"
            title="Why this price?"
          >
            <Info className="w-4 h-4" />
          </button>
          
          {showPanel && (
            <PriceExplanationPanel 
              explanation={explanation} 
              onClose={() => setShowPanel(false)} 
            />
          )}
        </>
      )}
      
      {isLoading && (
        <div className="w-4 h-4 border-2 border-gray-600 border-t-gray-300 rounded-full animate-spin" />
      )}
    </div>
  );
}
