import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, TrendingDown, Book } from 'lucide-react';
import { MetadataCoverRenderer } from '@/components/ui/MetadataCoverRenderer';

interface ComicAsset {
  id: string;
  symbol: string;
  name: string;
  currentPrice: number;
  changePercent: number;
  coverImageUrl?: string;
  issueNumber?: string;
  publisher?: string;
  year?: number;
}

export function ComicCoverWidget() {
  const { data: comicsResponse, isLoading } = useQuery<any>({
    queryKey: ['/api/comic-covers/random'],
    refetchInterval: 10000, // Refresh every 10 seconds
  });

  // Transform Neon data to match widget interface
  const comics: ComicAsset[] = (comicsResponse?.data || []).map((comic: any) => ({
    id: comic.id,
    symbol: comic.symbol,
    name: comic.title,
    currentPrice: comic.estimatedValue || 100,
    changePercent: 5.2,
    coverImageUrl: comic.coverUrl,
    issueNumber: comic.issueNumber?.toString(),
    publisher: comic.publisher || 'Marvel',
    year: comic.yearsOld ? new Date().getFullYear() - comic.yearsOld : 2020,
  }));

  const featuredComics = comics.slice(0, 6);

  if (isLoading) {
    return (
      <Card className="h-full research-rimlight-hover">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Book className="w-5 h-5" />
            Featured Comic Covers
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center text-muted-foreground py-8">
            Loading comic covers...
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full research-rimlight-hover" data-testid="widget-comic-covers">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Book className="w-5 h-5" />
          Featured Comic Covers
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {featuredComics.map((comic) => (
            <div
              key={comic.id}
              className="group relative aspect-[2/3] bg-card border border-border rounded-lg overflow-hidden hover-elevate cursor-pointer transition-all"
              data-testid={`comic-cover-${comic.symbol}`}
            >
              {/* Comic Cover using Metadata Renderer */}
              <div className="absolute inset-0">
                <MetadataCoverRenderer 
                  comic={{
                    title: comic.name,
                    series: comic.name,
                    issueNumber: comic.issueNumber,
                    publisher: comic.publisher,
                    estimatedValue: comic.currentPrice
                  }}
                  size="md"
                />
              </div>

              {/* Hover Overlay with Trading Info */}
              <div className="absolute inset-0 bg-black/80 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center p-3 text-center">
                <p className="text-xs  text-foreground mb-1">{comic.name}</p>
                {comic.publisher && (
                  <Badge variant="secondary" className="text-[10px] mb-2">
                    {comic.publisher}
                  </Badge>
                )}
                <p className="text-lg  text-foreground">${comic.currentPrice?.toFixed(2) || '0.00'}</p>
                <div className={`flex items-center gap-1 text-xs ${(comic.changePercent || 0) >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                  {(comic.changePercent || 0) >= 0 ? (
                    <TrendingUp className="w-3 h-3" />
                  ) : (
                    <TrendingDown className="w-3 h-3" />
                  )}
                  {(comic.changePercent || 0) >= 0 ? '+' : ''}{(comic.changePercent || 0).toFixed(2)}%
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
