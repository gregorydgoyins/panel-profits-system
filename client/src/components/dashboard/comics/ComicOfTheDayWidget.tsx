import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Star, TrendingUp, DollarSign, Users } from 'lucide-react';
import { MetadataCoverRenderer } from '@/components/ui/MetadataCoverRenderer';
import { formatPrice } from '@/lib/utils';
import { WidgetInfoButton } from '../shared/WidgetInfoButton';

function getComicEra(year: number): string {
  if (year < 1956) return 'Golden Age';
  if (year < 1970) return 'Silver Age';
  if (year < 1985) return 'Bronze Age';
  if (year < 2000) return 'Copper Age';
  return 'Modern Age';
}

interface ComicOfTheDay {
  id: number;
  title: string;
  series: string;
  issueNumber: number;
  coverUrl: string | null;
  description: string;
  printPrice: number;
  estimatedValue: number | null;
  onsaleDate: string | null;
  creators: Array<{ name: string; role: string }>;
  pageCount: number;
  format: string;
  yearsOld: number;
  isFirstIssue: boolean;
  isKeyIssue: boolean;
  keyCategory?: string;
  historicalContext: string;
  significance: string;
  hasRealCover?: boolean;
  publisher?: string;
  awaitingMarketData?: boolean;
}

export function ComicOfTheDayWidget() {
  const { data, isLoading, error } = useQuery<{ success: boolean; data: ComicOfTheDay }>({
    queryKey: ['/api/comic-covers/comic-of-the-day'],
    queryFn: async () => {
      const response = await fetch('/api/comic-covers/comic-of-the-day');
      if (!response.ok) throw new Error('Failed to fetch comic of the day');
      return response.json();
    },
    refetchInterval: 300 * 1000,
  });

  const comic = data?.data;

  if (isLoading || !comic) {
    return (
      <Card className="h-full !bg-[#1A1F2E] magenta-rimlight-hover overflow-hidden flex flex-col">
        <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
            <WidgetInfoButton widgetId="comic-of-the-day" categoryColor="#F97316" />
            <Star className="w-4 h-4 text-green-500" />
            <span>Comic of the Day</span>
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
      <Card className="h-full !bg-[#1A1F2E] magenta-rimlight-hover overflow-hidden flex flex-col">
        <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
            <WidgetInfoButton widgetId="comic-of-the-day" categoryColor="#F97316" />
            <Star className="w-4 h-4 text-green-500" />
            <span>Comic of the Day</span>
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

  // Guard against null estimatedValue to prevent synthetic percentage calculations
  const priceChangePercent = comic.awaitingMarketData || comic.estimatedValue === null 
    ? null 
    : ((comic.estimatedValue - comic.printPrice) / comic.printPrice) * 100;

  return (
    <Card className="h-full !bg-[#1A1F2E] magenta-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-comic-of-the-day">
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
          <Star className="w-4 h-4 text-green-500" />
          <span>Comic of the Day</span>
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1">
          <div className="bg-[#252B3C] p-2 rounded-lg h-full flex gap-3 secondary-rimlight secondary-teal">
          {/* Left - Cover Image or Digital Slab Card */}
          <Link href={`/issue/${comic.id}`} className="shrink-0 h-full block">
            <div className="h-full aspect-[2/3] rounded overflow-hidden secondary-teal cursor-pointer" data-testid="comic-of-the-day-cover">
              {comic.hasRealCover && comic.coverUrl ? (
                <img 
                  src={comic.coverUrl} 
                  alt={comic.title}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                    (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden');
                  }}
                />
              ) : null}
              <div className={comic.hasRealCover && comic.coverUrl ? 'hidden h-full' : 'h-full'}>
                <MetadataCoverRenderer 
                  comic={{
                    title: comic.title,
                    series: comic.series,
                    issueNumber: comic.issueNumber,
                    publisher: comic.publisher || comic.creators?.[0]?.name,
                    era: comic.onsaleDate ? getComicEra(new Date(comic.onsaleDate).getFullYear()) : 'Modern Age',
                    estimatedValue: comic.estimatedValue,
                    keyCategory: comic.isKeyIssue ? comic.significance : undefined
                  }}
                  size="lg"
                />
              </div>
            </div>
          </Link>

          {/* Right - Info Section with Narrative Box + CTAs */}
          <div className="flex-1 flex flex-col min-w-0 gap-2">
            {/* Orange-Rimmed Narrative Box - Clickable */}
            <Link 
              href={`/issue/${comic.id}`}
              className="flex-1 bg-[#1E2433] rounded-lg p-3 tertiary-orange flex flex-col cursor-pointer"
            >
              {comic.isKeyIssue && (
                <Badge className="mb-1 bg-yellow-500 text-black self-start text-sm" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '400' }}>
                  {comic.keyCategory || 'Key Issue'}
                </Badge>
              )}
              
              <h3 className="text-xl text-foreground line-clamp-2 leading-tight" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '500' }}>
                {comic.title}
              </h3>
              
              <div className="flex items-center gap-3 mt-1 mb-2">
                <div className="flex items-center gap-1 text-green-500">
                  <TrendingUp className="w-5 h-5" />
                  <span className="text-lg font-semibold" style={{ fontFamily: 'Hind, sans-serif' }}>
                    {comic.awaitingMarketData || comic.estimatedValue === null ? (
                      <span className="text-amber-400">Awaiting market data</span>
                    ) : (
                      formatPrice(comic.estimatedValue)
                    )}
                  </span>
                </div>
                {comic.pageCount && (
                  <span className="text-base text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif' }}>
                    {comic.pageCount} pages
                  </span>
                )}
              </div>

              <div className="flex gap-1 flex-wrap mb-2">
                <span 
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); window.location.href = '/markets?filter=comic'; }}
                  className="inline-block bg-orange-500/90 text-white text-sm px-2 py-0.5 rounded cursor-pointer secondary-orange"
                  style={{ fontFamily: 'Hind, sans-serif', fontWeight: '500' }}
                >
                  Comic
                </span>
                {comic.onsaleDate && (
                  <span 
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); window.location.href = `/markets?filter=year-${new Date(comic.onsaleDate).getFullYear()}`; }}
                    className="inline-block bg-slate-700/80 text-white text-sm px-2 py-0.5 rounded cursor-pointer secondary-teal"
                    style={{ fontFamily: 'Hind, sans-serif' }}
                  >
                    {new Date(comic.onsaleDate).getFullYear()}
                  </span>
                )}
                {comic.format && comic.format.toLowerCase() !== 'comic' && (
                  <span 
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); window.location.href = `/markets?filter=${comic.format.toLowerCase()}`; }}
                    className="inline-block bg-slate-700/80 text-white text-sm px-2 py-0.5 rounded cursor-pointer secondary-teal"
                    style={{ fontFamily: 'Hind, sans-serif' }}
                  >
                    {comic.format}
                  </span>
                )}
              </div>

              {/* Creators */}
              {comic.creators && comic.creators.length > 0 && (
                <div className="flex items-center gap-2 mb-2">
                  <Users className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  <div className="flex flex-wrap gap-1 overflow-hidden">
                    {comic.creators.slice(0, 3).map((creator, idx) => (
                      <span key={idx} className="text-sm text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif' }}>
                        {creator.name}{creator.role ? ` (${creator.role})` : ''}{idx < Math.min(comic.creators.length, 3) - 1 ? ',' : ''}
                      </span>
                    ))}
                    {comic.creators.length > 3 && (
                      <span className="text-sm text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif' }}>
                        +{comic.creators.length - 3} more
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Description - the actual comic synopsis */}
              <div className="flex-1 overflow-hidden">
                <p className="text-base text-foreground/85 line-clamp-3" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', lineHeight: '1.5' }}>
                  {comic.description || comic.historicalContext || 'Featured Marvel comic'}
                </p>
              </div>
            </Link>

            {/* CTA Buttons - Outside narrative box */}
            <div className="flex gap-2 shrink-0">
              <Link 
                href={`/order-desk/${comic.id}`}
                className="flex-1 bg-blue-600 rounded px-3 py-2 flex items-center justify-center gap-1 text-white text-base cursor-pointer cta-orange-rim"
                style={{ fontFamily: 'Hind, sans-serif', fontWeight: '500', minHeight: '40px' }}
              >
                <DollarSign className="w-4 h-4" />
                <span>Trade</span>
              </Link>
              <Link 
                href={`/issue/${comic.id}`}
                className="flex-1 rounded px-3 py-2 flex items-center justify-center gap-1 text-white text-base cursor-pointer cta-orange-rim" 
                style={{ fontFamily: 'Hind, sans-serif', fontWeight: '500', backgroundColor: '#8B7355', minHeight: '40px' }}
              >
                <span>View Details →</span>
              </Link>
            </div>
          </div>
          </div>
      </CardContent>
    </Card>
  );
}
