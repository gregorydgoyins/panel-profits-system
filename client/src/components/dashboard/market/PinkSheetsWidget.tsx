import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, TrendingDown, Zap, AlertTriangle, Flame } from 'lucide-react';
import { Link } from 'wouter';
import { WidgetInfoButton } from '../shared/WidgetInfoButton';

interface PinkSheetStock {
  id: string;
  ticker: string;
  title: string;
  series: string;
  issueNumber: string;
  sharePrice: number;
  priceChange24h: number;
  volume24h: number;
  marketTier: string;
  specScore: number;
  catalystPotential: string;
  coverUrl?: string;
}

function formatPrice(price: number): string {
  if (price < 0.01) {
    return `$${price.toFixed(4)}`;
  } else if (price < 1) {
    return `$${price.toFixed(3)}`;
  }
  return `$${price.toFixed(2)}`;
}

function getSpecScoreColor(score: number): string {
  if (score >= 80) return 'text-green-400';
  if (score >= 60) return 'text-yellow-400';
  if (score >= 40) return 'text-orange-400';
  return 'text-red-400';
}

function getCatalystBadge(catalyst: string): { color: string; label: string } {
  switch (catalyst) {
    case 'movie_rumor':
      return { color: 'bg-purple-600', label: 'Movie Buzz' };
    case 'tv_development':
      return { color: 'bg-blue-600', label: 'TV Dev' };
    case 'creator_heat':
      return { color: 'bg-orange-600', label: 'Creator Heat' };
    case 'first_appearance':
      return { color: 'bg-green-600', label: '1st App' };
    case 'undervalued':
      return { color: 'bg-cyan-600', label: 'Undervalued' };
    default:
      return { color: 'bg-gray-600', label: 'Spec Play' };
  }
}

export function PinkSheetsWidget() {
  const { data, isLoading, error } = useQuery<{ success: boolean; stocks: PinkSheetStock[] }>({
    queryKey: ['/api/market/pink-sheets'],
    queryFn: async () => {
      const response = await fetch('/api/market/pink-sheets');
      if (!response.ok) throw new Error('Failed to fetch pink sheets');
      return response.json();
    },
    refetchInterval: 30000,
  });

  const stocks = data?.stocks || [];

  if (isLoading) {
    return (
      <Card className="h-full !bg-[#1A1F2E] overflow-hidden flex flex-col" style={{ border: '3px solid #FF1493' }}>
        <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
            <WidgetInfoButton widgetId="pink-sheets" categoryColor="#FF1493" />
            <AlertTriangle className="w-4 h-4 text-pink-500" />
            <span className="text-pink-400">Pink Sheets OTC</span>
          </div>
        </CardHeader>
        <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1">
          <div className="h-full bg-[#252B3C] rounded-lg animate-pulse" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="h-full !bg-[#1A1F2E] overflow-hidden flex flex-col" style={{ border: '3px solid #FF1493' }}>
        <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
            <WidgetInfoButton widgetId="pink-sheets" categoryColor="#FF1493" />
            <AlertTriangle className="w-4 h-4 text-pink-500" />
            <span className="text-pink-400">Pink Sheets OTC</span>
          </div>
        </CardHeader>
        <CardContent className="flex-1 px-3 pb-3 pt-1">
          <div className="text-center text-muted-foreground py-4 text-sm">
            Failed to load
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full !bg-[#1A1F2E] overflow-hidden flex flex-col" style={{ border: '3px solid #FF1493' }}>
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
            <WidgetInfoButton widgetId="pink-sheets" categoryColor="#FF1493" />
            <AlertTriangle className="w-4 h-4 text-pink-500" />
            <span className="text-pink-400">Pink Sheets OTC</span>
            <Badge variant="outline" className="text-xs border-pink-500 text-pink-400 ml-2">
              HIGH RISK
            </Badge>
          </div>
          <span className="text-xs text-gray-500">Under $0.50/share</span>
        </div>
      </CardHeader>
      
      <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1">
        <div className="bg-[#252B3C] p-2 rounded-lg h-full flex flex-col" style={{ border: '2px solid #00CED1' }}>
          <div className="bg-[#1E2433] rounded p-2 mb-2" style={{ border: '2px solid #FF6B35' }}>
            <p className="text-xs text-gray-400 leading-relaxed">
              <Flame className="w-3 h-3 inline mr-1 text-orange-500" />
              <strong className="text-pink-400">The Penny Pit:</strong> Micro-cap comics trading under $0.50/share. 
              High volatility, high risk, potential moonshots. These are speculation plays on undervalued 
              first appearances, rising creators, and media adaptation rumors.
            </p>
          </div>
          
          <div className="flex-1 overflow-y-auto space-y-2">
            {stocks.length === 0 ? (
              <div className="text-center text-gray-500 py-8">
                <AlertTriangle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No pink sheet stocks available</p>
                <p className="text-xs mt-1">All current stocks are above $0.50/share</p>
              </div>
            ) : (
              stocks.map((stock) => {
                const catalyst = getCatalystBadge(stock.catalystPotential);
                return (
                  <Link key={stock.id} href={`/issue/${stock.id}`}>
                    <div 
                      className="bg-[#1E2433] rounded p-2 cursor-pointer hover:bg-[#252B3C] transition-colors"
                      style={{ border: '1px solid #FF6B35' }}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          {stock.coverUrl && (
                            <img 
                              src={stock.coverUrl} 
                              alt={stock.title}
                              className="w-8 h-12 object-contain rounded"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-pink-400 font-mono text-xs">{stock.ticker}</span>
                              <Badge className={`text-[10px] ${catalyst.color}`}>
                                {catalyst.label}
                              </Badge>
                            </div>
                            <p className="text-xs text-gray-300 truncate">{stock.title}</p>
                          </div>
                        </div>
                        
                        <div className="text-right shrink-0 ml-2">
                          <div className="text-sm font-mono text-white">
                            {formatPrice(stock.sharePrice)}
                          </div>
                          <div className={`flex items-center justify-end text-xs ${stock.priceChange24h >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                            {stock.priceChange24h >= 0 ? (
                              <TrendingUp className="w-3 h-3 mr-0.5" />
                            ) : (
                              <TrendingDown className="w-3 h-3 mr-0.5" />
                            )}
                            {stock.priceChange24h >= 0 ? '+' : ''}{stock.priceChange24h.toFixed(1)}%
                          </div>
                        </div>
                        
                        <div className="ml-3 text-right shrink-0">
                          <div className="flex items-center gap-1">
                            <Zap className={`w-3 h-3 ${getSpecScoreColor(stock.specScore)}`} />
                            <span className={`text-xs font-bold ${getSpecScoreColor(stock.specScore)}`}>
                              {stock.specScore}
                            </span>
                          </div>
                          <span className="text-[10px] text-gray-500">SPEC</span>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
          
          <div className="mt-2 pt-2 border-t border-gray-700">
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>3x Volatility Multiplier Active</span>
              <span className="text-pink-400">{stocks.length} Spec Plays</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
