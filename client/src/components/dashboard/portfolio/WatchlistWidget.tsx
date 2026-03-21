import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Eye, TrendingUp, TrendingDown, Star } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';

export function WatchlistWidget() {
  const { data } = useQuery<{ success: boolean; data: any[] }>({
    queryKey: ['/api/assets/trending?limit=8'],
    refetchInterval: 30000
  });

  const watchlist = (data?.data || []).slice(0, 6).map((asset: any) => ({
    id: asset.id,
    symbol: asset.symbol || 'UNK',
    displayName: asset.displayName || 'Unknown',
    currentPrice: asset.currentPrice || 0,
    priceDelta: asset.priceDelta || 0,
    priceDeltaPercent: asset.priceDeltaPercent || 0,
    scarcityTier: asset.scarcityTier || 'common',
    isKey: asset.isKey || false,
    coverImageUrl: asset.coverImageUrl
  }));

  const getScarcityColor = (tier: string) => {
    switch (tier) {
      case 'mythic': return 'text-purple-500';
      case 'legendary': return 'text-orange-500';
      case 'epic': return 'text-blue-500';
      case 'rare': return 'text-green-500';
      default: return 'text-muted-foreground';
    }
  };

  return (
    <Card className="h-full !bg-[#1A1F2E] portfolio-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-watchlist">
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
            <Eye className="h-4 w-4 text-green-500" />
            Watchlist
          </div>
          <Badge variant="outline" className="text-xs">
            {watchlist.length} Items
          </Badge>
        </div>
        <p className="text-muted-foreground text-xs" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
          Your tracked comics
        </p>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1">
        <div className="h-full overflow-y-auto space-y-1.5 pr-1">
          {watchlist.map((item) => (
            <Link key={item.id} href={`/issue/${item.id}`}>
              <div className="p-2 rounded secondary-rimlight secondary-cyan">
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    <Badge variant="outline" className="text-xs px-1.5 py-0" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                      {item.symbol}
                    </Badge>
                    {item.isKey && <Star className="w-3 h-3 text-white fill-white" />}
                  </div>
                  <span className={`text-xs font-medium ${item.priceDelta >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                    ${item.currentPrice.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground truncate flex-1">{item.displayName}</span>
                  <div className="flex items-center gap-1 shrink-0 ml-2">
                    {item.priceDelta >= 0 ? (
                      <TrendingUp className="w-3 h-3 text-green-500" />
                    ) : (
                      <TrendingDown className="w-3 h-3 text-red-500" />
                    )}
                    <span className={item.priceDelta >= 0 ? 'text-green-500' : 'text-red-500'}>
                      {item.priceDeltaPercent >= 0 ? '+' : ''}{item.priceDeltaPercent.toFixed(1)}%
                    </span>
                  </div>
                </div>
                <div className="mt-1">
                  <span className={`text-[10px] ${getScarcityColor(item.scarcityTier)}`}>
                    {item.scarcityTier.toUpperCase()}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
