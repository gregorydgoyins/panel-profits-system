import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  Sparkles, TrendingUp, TrendingDown, Minus, 
  Eye, RefreshCw, Flame, Target 
} from 'lucide-react';

interface OracleData {
  prediction: string;
  sentiment: 'bullish' | 'bearish' | 'neutral';
  hotSectors: string[];
  watchList: string[];
  confidenceLevel: number;
  timeframe: string;
}

export function AIMarketOracleWidget() {
  const [oracle, setOracle] = useState<OracleData | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

  const fetchOracle = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/ai/market-oracle');
      const data = await response.json();
      if (data.success || data.data) {
        setOracle(data.data);
        setLastUpdate(new Date());
      }
    } catch (error) {
      console.error('Failed to fetch market oracle:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOracle();
  }, []);

  const getSentimentConfig = (sentiment: string) => {
    switch (sentiment) {
      case 'bullish':
        return { 
          icon: TrendingUp, 
          color: 'text-emerald-400', 
          bg: 'bg-emerald-500/20',
          border: 'border-emerald-500/30',
          label: 'BULLISH'
        };
      case 'bearish':
        return { 
          icon: TrendingDown, 
          color: 'text-red-400', 
          bg: 'bg-red-500/20',
          border: 'border-red-500/30',
          label: 'BEARISH'
        };
      default:
        return { 
          icon: Minus, 
          color: 'text-amber-400', 
          bg: 'bg-amber-500/20',
          border: 'border-amber-500/30',
          label: 'NEUTRAL'
        };
    }
  };

  const sentimentConfig = oracle ? getSentimentConfig(oracle.sentiment) : getSentimentConfig('neutral');
  const SentimentIcon = sentimentConfig.icon;

  return (
    <Card className="bg-gradient-to-br from-purple-900/40 via-indigo-900/30 to-slate-900/50 border-purple-500/30 h-full overflow-hidden">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-sm font-medium text-purple-300">
            <Sparkles className="w-4 h-4 text-purple-400" />
            AI Market Oracle
          </CardTitle>
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={fetchOracle}
            disabled={loading}
            className="h-6 w-6 p-0 text-purple-400 hover:text-purple-300"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-3">
        {loading && !oracle ? (
          <div className="flex items-center justify-center py-8">
            <div className="flex items-center gap-2 text-purple-400">
              <Sparkles className="w-5 h-5 animate-pulse" />
              <span className="text-sm">Consulting the oracle...</span>
            </div>
          </div>
        ) : oracle ? (
          <>
            <div className={`flex items-center gap-2 p-2 rounded-lg ${sentimentConfig.bg} border ${sentimentConfig.border}`}>
              <SentimentIcon className={`w-5 h-5 ${sentimentConfig.color}`} />
              <span className={`text-sm font-bold ${sentimentConfig.color}`}>
                {sentimentConfig.label}
              </span>
              <div className="ml-auto flex items-center gap-1.5">
                <span className="text-xs text-gray-400">Confidence</span>
                <span className={`text-sm font-mono font-bold ${sentimentConfig.color}`}>
                  {oracle.confidenceLevel}%
                </span>
              </div>
            </div>

            <p className="text-sm text-gray-300 leading-relaxed">
              {oracle.prediction}
            </p>

            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs text-amber-400">
                <Flame className="w-3.5 h-3.5" />
                <span className="font-medium">Hot Sectors</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {oracle.hotSectors.map((sector, i) => (
                  <Badge 
                    key={i} 
                    variant="outline" 
                    className="text-xs bg-amber-500/10 border-amber-500/30 text-amber-300"
                  >
                    {sector}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs text-cyan-400">
                <Target className="w-3.5 h-3.5" />
                <span className="font-medium">Watch List</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {oracle.watchList.map((item, i) => (
                  <Badge 
                    key={i} 
                    variant="outline" 
                    className="text-xs bg-cyan-500/10 border-cyan-500/30 text-cyan-300"
                  >
                    {item}
                  </Badge>
                ))}
              </div>
            </div>

            {lastUpdate && (
              <div className="flex items-center gap-1.5 text-[10px] text-gray-500 pt-1">
                <Eye className="w-3 h-3" />
                <span>Updated {lastUpdate.toLocaleTimeString()}</span>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-4 text-gray-500 text-sm">
            Oracle unavailable
          </div>
        )}
      </CardContent>
    </Card>
  );
}
