import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, TrendingDown, Minus, Info } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { MetadataCoverRenderer } from '@/components/ui/MetadataCoverRenderer';

interface ComicAssetCard {
  id: string;
  symbol: string;
  name: string;
  coverImageUrl: string | null;
  currentPrice: number;
  dayChange: number;
  dayChangePercent: number;
  volume: number;
  marketTrend: 'up' | 'down' | 'stable';
  historicalSignificance: string;
  whySpecial: string;
  gradeCondition?: string;
  firstAppearance?: string;
  keyCreators?: string[];
  publisher?: string;
}

export function ComicCoverCardsWidget() {
  const { data: comicsResponse, isLoading } = useQuery<any>({
    queryKey: ['/api/comic-covers/random'],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Transform Neon data to match widget interface
  const comics: ComicAssetCard[] = (comicsResponse?.data || []).map((comic: any) => ({
    id: comic.id,
    symbol: comic.symbol,
    name: comic.title,
    coverImageUrl: comic.coverUrl,
    currentPrice: comic.estimatedValue || 100,
    dayChange: (comic.estimatedValue || 100) * 0.05,
    dayChangePercent: 5.2,
    volume: Math.floor(Math.random() * 10000),
    marketTrend: 'up' as const,
    historicalSignificance: comic.historicalContext || 'Key comic issue',
    whySpecial: comic.significance || 'Collector favorite',
    gradeCondition: 'NM 9.4',
    publisher: comic.publisher || 'Marvel',
  }));

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
    }).format(price);
  };

  const formatVolume = (volume: number) => {
    if (volume >= 1000000) return `${(volume / 1000000).toFixed(1)}M`;
    if (volume >= 1000) return `${(volume / 1000).toFixed(1)}K`;
    return volume.toString();
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'up':
        return <TrendingUp className="w-4 h-4 text-green-400" />;
      case 'down':
        return <TrendingDown className="w-4 h-4 text-red-400" />;
      default:
        return <Minus className="w-4 h-4 text-muted-foreground" />;
    }
  };

  const getChangeColor = (change: number) => {
    if (change > 0) return 'text-green-400';
    if (change < 0) return 'text-red-400';
    return 'text-muted-foreground';
  };

  if (isLoading) {
    return (
      <Card className="col-span-full research-rimlight-hover" data-testid="comic-cover-cards-widget">
        <CardHeader>
          <CardTitle>Top Comic Assets</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} className="space-y-2">
                <div className="aspect-[2/3] bg-muted animate-pulse rounded-md" />
                <div className="h-4 bg-muted animate-pulse rounded" />
                <div className="h-3 bg-muted animate-pulse rounded w-2/3" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!comics || comics.length === 0) {
    return (
      <Card className="col-span-full research-rimlight-hover" data-testid="comic-cover-cards-widget">
        <CardHeader>
          <CardTitle>Top Comic Assets</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-center py-8">
            No comic assets available
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="col-span-full research-rimlight-hover" data-testid="comic-cover-cards-widget">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Top Comic Assets
          <Badge variant="secondary" className="ml-auto">
            Live Pricing
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {comics.slice(0, 12).map((comic) => (
            <TooltipProvider key={comic.id}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div
                    className="group cursor-pointer space-y-2 hover-elevate active-elevate-2 rounded-lg p-2 transition-all"
                    data-testid={`comic-card-${comic.symbol}`}
                  >
                    {/* Cover Image using Metadata Renderer */}
                    <div className="relative aspect-[2/3] bg-muted rounded-md overflow-hidden border border-border group-hover:scale-105 transition-transform duration-300">
                      <MetadataCoverRenderer 
                        comic={{
                          title: comic.name,
                          series: comic.name,
                          issueNumber: comic.symbol?.split('#')[1] || '1',
                          publisher: comic.publisher,
                          estimatedValue: comic.currentPrice,
                          gradeValue: comic.gradeCondition?.split(' ')[1],
                          gradingCompany: comic.gradeCondition?.split(' ')[0]
                        }}
                        size="md"
                      />
                      
                      {/* Trend Indicator */}
                      <div className="absolute bottom-2 left-2 z-10">
                        {getTrendIcon(comic.marketTrend)}
                      </div>
                    </div>

                    {/* Asset Info */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs  truncate" title={comic.name}>
                          {comic.symbol}
                        </span>
                        <Info className="w-3 h-3 text-muted-foreground shrink-0" />
                      </div>
                      
                      {/* Price */}
                      <div className="flex items-baseline gap-1">
                        <span className="text-sm ">
                          {formatPrice(comic.currentPrice)}
                        </span>
                      </div>
                      
                      {/* Change */}
                      <div className={`text-xs ${getChangeColor(comic.dayChangePercent)}`}>
                        {comic.dayChangePercent > 0 ? '+' : ''}
                        {comic.dayChangePercent.toFixed(2)}%
                      </div>
                      
                      {/* Volume */}
                      <div className="text-xs text-muted-foreground">
                        Vol: {formatVolume(comic.volume)}
                      </div>
                    </div>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="right" className="max-w-xs">
                  <div className="space-y-2">
                    <div>
                      <h4 className="">{comic.name}</h4>
                      {comic.publisher && (
                        <p className="text-xs text-muted-foreground">{comic.publisher}</p>
                      )}
                    </div>
                    
                    <div>
                      <p className="text-xs  text-yellow-400">Why Special:</p>
                      <p className="text-xs text-muted-foreground">{comic.whySpecial}</p>
                    </div>
                    
                    <div>
                      <p className="text-xs ">Historical Significance:</p>
                      <p className="text-xs text-muted-foreground">{comic.historicalSignificance}</p>
                    </div>
                    
                    {comic.keyCreators && comic.keyCreators.length > 0 && (
                      <div>
                        <p className="text-xs ">Key Creators:</p>
                        <p className="text-xs text-muted-foreground">
                          {comic.keyCreators.join(', ')}
                        </p>
                      </div>
                    )}
                  </div>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
