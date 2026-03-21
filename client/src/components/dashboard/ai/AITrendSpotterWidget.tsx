import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  Radar, TrendingUp, TrendingDown, Minus, 
  RefreshCw, Lightbulb, AlertTriangle, Zap 
} from 'lucide-react';

interface TrendData {
  emergingTrends: Array<{
    trend: string;
    momentum: 'rising' | 'stable' | 'cooling';
    description: string;
  }>;
  marketSignals: string[];
  contraryIndicators: string[];
  insight: string;
}

export function AITrendSpotterWidget() {
  const [trends, setTrends] = useState<TrendData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchTrends = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/ai/trend-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          comics: ['Amazing Spider-Man', 'X-Men', 'Batman'],
          characters: ['Spider-Man', 'Wolverine', 'Batman'],
          publishers: ['Marvel', 'DC', 'Image']
        })
      });
      const data = await response.json();
      if (data.success || data.data) {
        setTrends(data.data);
      }
    } catch (error) {
      console.error('Failed to fetch trend analysis:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrends();
  }, []);

  const getMomentumConfig = (momentum: string) => {
    switch (momentum) {
      case 'rising':
        return { icon: TrendingUp, color: 'text-emerald-400', bg: 'bg-emerald-500/20' };
      case 'cooling':
        return { icon: TrendingDown, color: 'text-red-400', bg: 'bg-red-500/20' };
      default:
        return { icon: Minus, color: 'text-amber-400', bg: 'bg-amber-500/20' };
    }
  };

  return (
    <Card className="bg-gradient-to-br from-cyan-900/40 via-teal-900/30 to-slate-900/50 border-cyan-500/30 h-full overflow-hidden">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-sm font-medium text-cyan-300">
            <Radar className="w-4 h-4 text-cyan-400" />
            AI Trend Spotter
          </CardTitle>
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={fetchTrends}
            disabled={loading}
            className="h-6 w-6 p-0 text-cyan-400 hover:text-cyan-300"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-3">
        {loading && !trends ? (
          <div className="flex items-center justify-center py-8">
            <div className="flex items-center gap-2 text-cyan-400">
              <Radar className="w-5 h-5 animate-pulse" />
              <span className="text-sm">Scanning market trends...</span>
            </div>
          </div>
        ) : trends ? (
          <>
            <div className="space-y-2">
              {trends.emergingTrends.slice(0, 4).map((trend, i) => {
                const config = getMomentumConfig(trend.momentum);
                const Icon = config.icon;
                return (
                  <div 
                    key={i} 
                    className={`flex items-start gap-2 p-2 rounded-lg ${config.bg} border border-white/5`}
                  >
                    <Icon className={`w-4 h-4 mt-0.5 ${config.color} flex-shrink-0`} />
                    <div className="min-w-0">
                      <div className={`text-sm font-medium ${config.color}`}>{trend.trend}</div>
                      <div className="text-xs text-gray-400 truncate">{trend.description}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                <Zap className="w-3.5 h-3.5" />
                <span className="font-medium">Bullish Signals</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {trends.marketSignals.slice(0, 3).map((signal, i) => (
                  <Badge 
                    key={i} 
                    variant="outline" 
                    className="text-[10px] bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  >
                    {signal}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs text-amber-400">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span className="font-medium">Watch Out</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {trends.contraryIndicators.slice(0, 2).map((indicator, i) => (
                  <Badge 
                    key={i} 
                    variant="outline" 
                    className="text-[10px] bg-amber-500/10 border-amber-500/30 text-amber-300"
                  >
                    {indicator}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="flex items-start gap-2 p-2 rounded-lg bg-blue-500/10 border border-blue-500/20">
              <Lightbulb className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-blue-300 leading-relaxed">
                {trends.insight}
              </p>
            </div>
          </>
        ) : (
          <div className="text-center py-4 text-gray-500 text-sm">
            Trend data unavailable
          </div>
        )}
      </CardContent>
    </Card>
  );
}
