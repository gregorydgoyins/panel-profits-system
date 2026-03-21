import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { TrendingUp, Radio, Zap, Star, DollarSign, Eye } from 'lucide-react';
import { WidgetInfoButton } from '../shared/WidgetInfoButton';

interface MarketSignal {
  videoId: string;
  title: string;
  channel: string;
  timestamp: string | null;
  thumbnailUrl: string | null;
  signalType: string;
  relevanceScore: number;
}

const signalIcons: Record<string, typeof TrendingUp> = {
  SPECULATION: TrendingUp,
  KEY_ISSUE: Star,
  GRADING: Zap,
  VALUATION: DollarSign,
  REVIEW: Eye,
  ANALYSIS: Radio
};

const signalColors: Record<string, string> = {
  SPECULATION: 'text-orange-400 bg-orange-500/20 border-orange-500/50',
  KEY_ISSUE: 'text-yellow-400 bg-yellow-500/20 border-yellow-500/50',
  GRADING: 'text-purple-400 bg-purple-500/20 border-purple-500/50',
  VALUATION: 'text-green-400 bg-green-500/20 border-green-500/50',
  REVIEW: 'text-blue-400 bg-blue-500/20 border-blue-500/50',
  ANALYSIS: 'text-cyan-400 bg-cyan-500/20 border-cyan-500/50'
};

export function MarketSignalsWidget() {
  const { data, isLoading } = useQuery<{ success: boolean; data: MarketSignal[] }>({
    queryKey: ['/api/pinecone/market-signals?limit=8'],
    refetchInterval: 180000
  });

  const signals = data?.data || [];

  return (
    <Card 
      className="h-full !bg-[#1A1F2E] overflow-hidden flex flex-col rounded-lg analytics-rimlight-hover" 
      data-testid="widget-market-signals"
      data-category="analytics"
    >
      <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <WidgetInfoButton widgetId="market-signals" categoryColor="#10B981" />
            <Radio className="w-5 h-5 text-emerald-400" />
            Market Signals
          </div>
          <span style={{ 
            fontSize: '12px', 
            backgroundColor: 'rgba(16, 185, 129, 0.2)', 
            color: 'rgb(52, 211, 153)', 
            border: '1px solid rgba(16, 185, 129, 0.5)', 
            padding: '4px 8px', 
            borderRadius: '4px' 
          }}>
            Live Intel
          </span>
        </div>
        <p className="text-muted-foreground text-sm mt-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
          Video intel categorized by market relevance
        </p>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-4 pb-4 pt-2">
        {isLoading ? (
          <div className="grid grid-cols-2 gap-2">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-24 bg-[#252B3C] rounded-lg animate-pulse" />
            ))}
          </div>
        ) : signals.length === 0 ? (
          <div className="h-full flex items-center justify-center text-muted-foreground">
            No signals detected
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 h-full overflow-y-auto">
            {signals.map((signal) => {
              const Icon = signalIcons[signal.signalType] || Radio;
              const colorClass = signalColors[signal.signalType] || signalColors.ANALYSIS;
              
              return (
                <div
                  key={signal.videoId}
                  className="p-2 rounded-lg bg-[#252B3C] flex flex-col"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`px-1.5 py-0.5 rounded text-xs border ${colorClass}`} style={{ fontFamily: 'Hind, sans-serif' }}>
                      <Icon className="w-3 h-3 inline mr-1" />
                      {signal.signalType}
                    </span>
                    <span className="text-xs text-muted-foreground ml-auto">
                      {signal.relevanceScore}%
                    </span>
                  </div>
                  <h4 className="text-xs text-foreground line-clamp-2 flex-1" style={{ fontFamily: 'Hind, sans-serif' }}>
                    {signal.title}
                  </h4>
                  <span className="text-xs text-muted-foreground mt-1 truncate">
                    {signal.channel}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
