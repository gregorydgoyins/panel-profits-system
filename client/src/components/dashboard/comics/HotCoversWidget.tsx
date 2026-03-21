import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Flame, TrendingUp, Star } from 'lucide-react';
import { Link } from 'wouter';
import { MetadataCoverRenderer } from '@/components/ui/MetadataCoverRenderer';
import { calculatePriceChange } from '@/lib/pricing';
import { WidgetInfoButton } from '../shared/WidgetInfoButton';

interface HotCover {
  id: string;
  title: string;
  series: string;
  issueNumber: number;
  coverUrl: string | null;
  estimatedValue: number;
  priceChange: number;
  isKeyIssue: boolean;
  hasRealCover: boolean;
  publisher?: string;
  era?: string;
}

export function HotCoversWidget() {
  const { data, isLoading } = useQuery<{ success: boolean; data: any[] }>({
    queryKey: ['/api/comic-covers/hot?limit=8'],
    refetchInterval: 45000
  });

  const covers: HotCover[] = (data?.data || []).map((comic) => ({
    ...comic,
    priceChange: calculatePriceChange({
      id: comic.id,
      estimatedValue: comic.estimatedValue,
      isKeyIssue: comic.isKeyIssue,
      era: comic.era,
      publisher: comic.publisher
    })
  }));

  return (
    <Card 
      className="h-full !bg-[#1A1F2E] overflow-hidden flex flex-col rounded-lg trading-rimlight-hover" 
      data-testid="widget-hot-covers"
      data-category="trading"
    >
      <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <WidgetInfoButton widgetId="hot-covers" categoryColor="#F97316" />
            <Flame className="w-5 h-5 text-indigo-400" />
            Hot Covers
          </div>
          <span style={{ 
            fontSize: '12px', 
            backgroundColor: 'rgba(99, 102, 241, 0.2)', 
            color: 'rgb(129, 140, 248)', 
            border: '1px solid rgba(99, 102, 241, 0.5)', 
            padding: '4px 8px', 
            borderRadius: '4px' 
          }}>
            Trending
          </span>
        </div>
        <p className="text-muted-foreground text-sm mt-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
          Biggest movers today
        </p>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-4 pb-4 pt-2">
        <div 
          className="h-full rounded-md p-2"
          style={{
            border: '2px solid rgba(245, 158, 11, 0.4)',
            transition: 'box-shadow 0.15s, border-color 0.15s'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'rgb(245, 158, 11)';
            e.currentTarget.style.boxShadow = '0 0 0 2px rgb(245, 158, 11)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'rgba(245, 158, 11, 0.4)';
            e.currentTarget.style.boxShadow = 'none';
          }}
        >
          <div className="grid grid-cols-4 grid-rows-2 gap-3 h-full">
            {covers.slice(0, 8).map((comic, idx) => (
              <Link key={comic.id} href={`/issue/${comic.id}`}>
                <div 
                  className="relative rounded-lg overflow-hidden cursor-pointer group bg-black h-full"
                  style={{
                    border: '2px solid rgba(56, 189, 248, 0.4)',
                    transition: 'box-shadow 0.15s, border-color 0.15s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = 'rgb(56, 189, 248)';
                    e.currentTarget.style.boxShadow = '0 0 0 2px rgb(56, 189, 248)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'rgba(56, 189, 248, 0.4)';
                    e.currentTarget.style.boxShadow = 'none';
                  }}
                >
                  <div className="absolute top-2 left-2 z-10 bg-indigo-500/90 text-white text-sm font-bold w-6 h-6 rounded-full flex items-center justify-center" style={{ fontFamily: 'Hind, sans-serif' }}>
                    {idx + 1}
                  </div>
                  {comic.isKeyIssue && (
                    <div className="absolute top-2 right-2 z-10">
                      <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                    </div>
                  )}
                  <div className="w-full h-full">
                    {comic.hasRealCover && comic.coverUrl ? (
                      <img
                        src={comic.coverUrl}
                        alt={comic.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <MetadataCoverRenderer
                        comic={{
                          title: comic.title,
                          series: comic.series,
                          issueNumber: comic.issueNumber,
                          publisher: comic.publisher,
                          estimatedValue: comic.estimatedValue
                        }}
                        size="lg"
                      />
                    )}
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 to-transparent p-3">
                    <p className="text-white text-base font-medium truncate" style={{ fontFamily: 'Hind, sans-serif' }}>
                      {comic.title}
                    </p>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-sky-400 text-sm font-semibold">
                        ${comic.estimatedValue?.toFixed(2) || '0.00'}
                      </span>
                      <div className="flex items-center gap-1 text-green-400">
                        <TrendingUp className="w-4 h-4" />
                        <span className="text-sm font-medium">+{comic.priceChange.toFixed(1)}%</span>
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
