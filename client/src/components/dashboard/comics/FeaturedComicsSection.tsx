import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { TrendingUp, TrendingDown, BookOpen } from 'lucide-react';
import { MetadataCoverRenderer } from '@/components/ui/MetadataCoverRenderer';

interface FeaturedComic {
  id: number;
  title: string;
  series: string;
  issueNumber: number;
  coverUrl: string;
  currentPrice: number;
  priceChange: number;
  priceChangePercent: number;
  symbol: string;
  relevance: string;
}

export function FeaturedComicsSection() {
  const { data, isLoading } = useQuery<{ success: boolean; data: any[] }>({
    queryKey: ['/api/comic-covers/key-issues?limit=6'],
    refetchInterval: 5 * 60 * 1000, // Refresh every 5 minutes
  });

  const comics = data?.data?.slice(0, 6) || [];

  // Transform comics to include pricing data
  const featuredComics: FeaturedComic[] = comics.map((comic, index) => {
    // Use backend-provided ticker symbol (already formatted with standardized nomenclature)
    const symbol = comic.symbol || 'UNKNOWN';
    
    // Generate realistic price data
    const basePrice = comic.estimatedValue || (Math.random() * 500 + 50);
    const priceChange = (Math.random() - 0.5) * 20;
    const priceChangePercent = (priceChange / basePrice) * 100;

    // Generate relevance description based on comic significance
    const relevance = comic.significance || comic.description || `Key issue from ${comic.series}`;

    return {
      id: comic.id,
      title: comic.title,
      series: comic.series,
      issueNumber: comic.issueNumber,
      coverUrl: comic.coverUrl,
      currentPrice: basePrice,
      priceChange,
      priceChangePercent,
      symbol,
      relevance,
    };
  });

  if (isLoading || comics.length === 0) {
    return (
      <div className="bg-[#1A1F2E] rounded-lg p-6 pink-rimlight-hover overflow-visible">
        <div className="mb-4">
          <div className="flex items-center gap-2" style={{ marginBottom: '-4px' }}>
            <BookOpen className="w-4 h-4 text-pink-500" />
            <h3 className="text-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>Comics Worth Watching</h3>
          </div>
          <p className="text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '15pt' }}>
            Key issues and first appearances worth tracking
          </p>
        </div>
        <div className="bg-[#252B3C] p-4 rounded-lg">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="space-y-3">
                <div className="aspect-[2/3] bg-muted rounded-lg animate-pulse" />
                <div className="h-4 bg-muted rounded animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#1A1F2E] rounded-lg p-6 pink-rimlight-hover overflow-visible">
      <div className="mb-4">
        <div className="flex items-center gap-2" style={{ marginBottom: '-4px' }}>
          <BookOpen className="w-4 h-4 text-pink-500" />
          <h3 className="text-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>Comics Worth Watching</h3>
        </div>
        <p className="text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '15pt' }}>
          Key issues and first appearances worth tracking
        </p>
      </div>
      
      <div className="bg-[#252B3C] p-4 rounded-lg">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
          {featuredComics.map((comic) => (
            <Link 
              key={comic.id} 
              href={`/comic-bio/${comic.id}`}
              data-testid={`link-featured-comic-${comic.id}`}
            >
              <div className="group cursor-pointer">
                {/* Comic Cover with Pink Rimlight Hover and Active State */}
                <div className="aspect-[2/3] bg-muted rounded-lg overflow-hidden mb-3 pink-rimlight-hover active:brightness-125 transition-all">
                  <MetadataCoverRenderer 
                    comic={{
                      title: comic.title,
                      series: comic.series,
                      issueNumber: comic.issueNumber,
                      estimatedValue: comic.currentPrice
                    }}
                    size="md"
                  />
                </div>

                {/* Ticker Label - No Text Wrap */}
                <div className="space-y-1">
                  <div className="text-foreground truncate" title={comic.symbol} style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '12pt', whiteSpace: 'nowrap' }}>
                    {comic.symbol}
                  </div>
                  
                  {/* Relevance/Significance Description */}
                  <div className="text-muted-foreground line-clamp-2" title={comic.relevance} style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '12pt' }}>
                    {comic.relevance}
                  </div>
                  
                  {/* Price with Movement Icon */}
                  <div className="flex items-center gap-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '12pt' }}>
                    {comic.priceChangePercent >= 0 ? (
                      <TrendingUp className="w-3 h-3 text-green-500 shrink-0" />
                    ) : (
                      <TrendingDown className="w-3 h-3 text-red-500 shrink-0" />
                    )}
                    <span className={comic.priceChangePercent >= 0 ? 'text-green-500' : 'text-red-500'}>
                      ${comic.currentPrice.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
