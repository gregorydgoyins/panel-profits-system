import { useState } from 'react';
import { 
  AlertTriangle, BookOpen, TrendingDown, Activity, 
  Brain, Target, ExternalLink, ChevronRight, X,
  Droplets, Users, Clock
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useLossAutopsy, LossAutopsyRequest } from '@/hooks/useLossAutopsy';

interface LossAutopsyPanelProps {
  ticker: string;
  entryPrice: number;
  currentPrice: number;
  quantity?: number;
  entryTimestamp?: string;
  onClose?: () => void;
  className?: string;
}

export function LossAutopsyPanel({
  ticker,
  entryPrice,
  currentPrice,
  quantity,
  entryTimestamp,
  onClose,
  className = '',
}: LossAutopsyPanelProps) {
  const { data, isLoading, error, analyzePosition, isLoss } = useLossAutopsy();
  const [hasAnalyzed, setHasAnalyzed] = useState(false);

  const handleAnalyze = async () => {
    const request: LossAutopsyRequest = {
      ticker,
      entryPrice,
      currentPrice,
      quantity,
      entryTimestamp,
    };
    await analyzePosition(request);
    setHasAnalyzed(true);
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high': return 'bg-red-500/20 text-red-400 border-red-500/30';
      case 'medium': return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
      case 'low': return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
      default: return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
    }
  };

  const getSentimentColor = (sentiment: string) => {
    switch (sentiment) {
      case 'bearish': return 'text-red-400';
      case 'bullish': return 'text-green-400';
      default: return 'text-gray-400';
    }
  };

  if (!hasAnalyzed) {
    return (
      <div className={`bg-gradient-to-br from-red-950/40 to-gray-900/80 border border-red-800/40 rounded-lg p-4 ${className}`}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-400" />
            <span className="text-sm font-semibold text-red-300">Loss Detected</span>
          </div>
          {onClose && (
            <Button variant="ghost" size="sm" onClick={onClose} className="h-6 w-6 p-0">
              <X className="w-4 h-4" />
            </Button>
          )}
        </div>
        <p className="text-xs text-gray-400 mb-3">
          This position is down {((entryPrice - currentPrice) / entryPrice * 100).toFixed(1)}%. 
          Want to understand what went wrong?
        </p>
        <Button 
          onClick={handleAnalyze}
          disabled={isLoading}
          className="w-full bg-red-900/50 hover:bg-red-800/50 text-red-200 border border-red-700/50"
          size="sm"
        >
          {isLoading ? (
            <Activity className="w-4 h-4 animate-spin mr-2" />
          ) : (
            <Brain className="w-4 h-4 mr-2" />
          )}
          {isLoading ? 'Analyzing...' : 'Run Loss Autopsy'}
        </Button>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`bg-red-950/40 border border-red-800/40 rounded-lg p-4 ${className}`}>
        <div className="flex items-center gap-2 text-red-400">
          <AlertTriangle className="w-4 h-4" />
          <span className="text-sm">{error}</span>
        </div>
      </div>
    );
  }

  if (!data || !isLoss) {
    return (
      <div className={`bg-green-950/40 border border-green-800/40 rounded-lg p-4 ${className}`}>
        <div className="flex items-center gap-2 text-green-400">
          <TrendingDown className="w-4 h-4 rotate-180" />
          <span className="text-sm">Position is profitable. No autopsy needed.</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-gradient-to-br from-gray-900/95 to-red-950/30 border border-red-800/30 rounded-lg overflow-hidden ${className}`}>
      <div className="bg-red-900/30 px-4 py-3 border-b border-red-800/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-400" />
            <span className="font-semibold text-red-200">Loss Autopsy: {ticker}</span>
          </div>
          {onClose && (
            <Button variant="ghost" size="sm" onClick={onClose} className="h-6 w-6 p-0 text-gray-400 hover:text-white">
              <X className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-gray-800/50 rounded-lg p-3 text-center">
            <div className="text-xs text-gray-400 mb-1">Entry</div>
            <div className="text-sm font-mono text-gray-200">${data.summary?.entryPrice.toFixed(2)}</div>
          </div>
          <div className="bg-gray-800/50 rounded-lg p-3 text-center">
            <div className="text-xs text-gray-400 mb-1">Current</div>
            <div className="text-sm font-mono text-red-400">${data.summary?.currentPrice.toFixed(2)}</div>
          </div>
          <div className="bg-red-900/30 rounded-lg p-3 text-center border border-red-800/30">
            <div className="text-xs text-gray-400 mb-1">Loss</div>
            <div className="text-sm font-bold text-red-400">-{data.summary?.percentLoss.toFixed(1)}%</div>
          </div>
        </div>

        <div className="bg-amber-900/20 border border-amber-700/30 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <Brain className="w-5 h-5 text-amber-400 mt-0.5 flex-shrink-0" />
            <div>
              <div className="text-sm font-semibold text-amber-300 mb-1">
                {data.failedAssumption?.label}
              </div>
              <p className="text-xs text-gray-300 mb-2">
                {data.failedAssumption?.yourThesis}
              </p>
              <p className="text-xs text-amber-200/80 italic">
                {data.failedAssumption?.whatHappened}
              </p>
            </div>
          </div>
        </div>

        {data.marketForces && data.marketForces.length > 0 && (
          <div>
            <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">
              Contributing Market Forces
            </div>
            <div className="space-y-2">
              {data.marketForces.map((force, idx) => (
                <div 
                  key={idx}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${getSeverityColor(force.severity)}`}
                >
                  <Activity className="w-4 h-4 flex-shrink-0" />
                  <div className="flex-1">
                    <div className="text-sm font-medium">{force.label}</div>
                    <div className="text-xs opacity-70">{force.description}</div>
                  </div>
                  <Badge variant="outline" className={`text-xs ${getSeverityColor(force.severity)}`}>
                    {force.severity}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}

        {data.currentConditions && (
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-gray-800/30 rounded-lg p-2 text-center">
              <Droplets className="w-4 h-4 mx-auto mb-1 text-blue-400" />
              <div className="text-xs text-gray-400">Liquidity</div>
              <div className="text-sm font-mono text-gray-200">
                {(data.currentConditions.liquidity * 100).toFixed(0)}%
              </div>
            </div>
            <div className="bg-gray-800/30 rounded-lg p-2 text-center">
              <Users className={`w-4 h-4 mx-auto mb-1 ${getSentimentColor(data.currentConditions.brokerSentiment)}`} />
              <div className="text-xs text-gray-400">AI Brokers</div>
              <div className={`text-sm capitalize ${getSentimentColor(data.currentConditions.brokerSentiment)}`}>
                {data.currentConditions.brokerSentiment}
              </div>
            </div>
            <div className="bg-gray-800/30 rounded-lg p-2 text-center">
              <Clock className="w-4 h-4 mx-auto mb-1 text-gray-400" />
              <div className="text-xs text-gray-400">Held</div>
              <div className="text-sm text-gray-200">{data.summary?.holdingPeriod}</div>
            </div>
          </div>
        )}

        {data.learn && (
          <a 
            href={data.learn.url}
            className="block bg-gradient-to-r from-blue-900/30 to-purple-900/30 border border-blue-700/30 rounded-lg p-4 hover:border-blue-500/50 transition-colors group"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <BookOpen className="w-5 h-5 text-blue-400" />
                <div>
                  <div className="text-sm font-semibold text-blue-300 group-hover:text-blue-200">
                    {data.learn.title}
                  </div>
                  <div className="text-xs text-gray-400">
                    {data.learn.description}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-blue-400 group-hover:translate-x-1 transition-transform" />
            </div>
          </a>
        )}

        {data.nextSteps && data.nextSteps.length > 0 && (
          <div>
            <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">
              Recommended Next Steps
            </div>
            <div className="space-y-2">
              {data.nextSteps.map((step, idx) => (
                <div 
                  key={idx}
                  className="flex items-center gap-3 px-3 py-2 bg-gray-800/30 rounded-lg hover:bg-gray-800/50 transition-colors cursor-pointer"
                >
                  <div className="w-6 h-6 rounded-full bg-gray-700 flex items-center justify-center text-xs font-bold text-gray-300">
                    {idx + 1}
                  </div>
                  <div className="flex-1">
                    <div className="text-sm text-gray-200">{step.label}</div>
                    <div className="text-xs text-gray-400">{step.description}</div>
                  </div>
                  {step.url && (
                    <ExternalLink className="w-4 h-4 text-gray-500" />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function LossAutopsyTrigger({
  ticker,
  entryPrice,
  currentPrice,
  quantity,
  entryTimestamp,
}: Omit<LossAutopsyPanelProps, 'onClose' | 'className'>) {
  const [isOpen, setIsOpen] = useState(false);
  const isLoss = currentPrice < entryPrice;
  const percentLoss = ((entryPrice - currentPrice) / entryPrice) * 100;

  if (!isLoss || percentLoss < 5) {
    return null;
  }

  if (isOpen) {
    return (
      <LossAutopsyPanel
        ticker={ticker}
        entryPrice={entryPrice}
        currentPrice={currentPrice}
        quantity={quantity}
        entryTimestamp={entryTimestamp}
        onClose={() => setIsOpen(false)}
        className="mt-2"
      />
    );
  }

  return (
    <button
      onClick={() => setIsOpen(true)}
      className="flex items-center gap-2 px-3 py-1.5 bg-red-900/30 hover:bg-red-900/50 border border-red-800/40 rounded-lg text-xs text-red-300 transition-colors mt-2"
    >
      <AlertTriangle className="w-3 h-3" />
      <span>Why did this happen? Run Loss Autopsy</span>
    </button>
  );
}
