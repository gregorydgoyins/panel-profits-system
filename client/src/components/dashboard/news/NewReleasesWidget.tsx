import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Sparkles, Star } from 'lucide-react';
import { Link } from 'wouter';
import { MetadataCoverRenderer } from '@/components/ui/MetadataCoverRenderer';
import { formatPrice } from '@/lib/utils';

interface NewRelease {
  id: string;
  title: string;
  series: string;
  issueNumber: number;
  coverUrl: string | null;
  estimatedValue: number;
  onsaleDate: string;
  isKeyIssue: boolean;
  hasRealCover: boolean;
  publisher?: string;
}

export function NewReleasesWidget() {
  const { data } = useQuery<{ success: boolean; data: NewRelease[] }>({
    queryKey: ['/api/comic-covers/random?limit=12'],
    refetchInterval: 90000
  });

  const releases = data?.data || [];

  return (
    <Card 
      className="h-full !bg-[#1A1F2E] overflow-hidden flex flex-col rounded-lg news-rimlight-hover" 
      data-testid="widget-new-releases" 
      data-category="news"
    >
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
            <Sparkles className="w-4 h-4 text-green-500" />
            New Releases
          </div>
          <span style={{ fontSize: '10px', border: '1px solid rgba(34, 197, 94, 0.5)', color: 'rgb(52, 211, 153)', padding: '2px 8px', borderRadius: '4px' }}>
            {releases.length} titles
          </span>
        </div>
        <p className="text-muted-foreground text-xs" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
          Latest Marvel comics
        </p>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1">
        <div 
          className="h-full rounded-md p-2"
          style={{
            border: '2px solid rgba(6, 182, 212, 0.4)',
            transition: 'box-shadow 0.15s, border-color 0.15s'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'rgb(6, 182, 212)';
            e.currentTarget.style.boxShadow = '0 0 0 2px rgb(6, 182, 212)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'rgba(6, 182, 212, 0.4)';
            e.currentTarget.style.boxShadow = 'none';
          }}
        >
          <div className="grid grid-cols-3 gap-2 h-full overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-emerald-900/50 scrollbar-track-transparent">
            {releases.slice(0, 12).map((comic) => (
              <Link key={comic.id} href={`/issue/${comic.id}`}>
                <div 
                  className="relative rounded overflow-hidden cursor-pointer group h-full"
                  style={{
                    border: '2px solid rgba(132, 204, 22, 0.4)',
                    transition: 'box-shadow 0.15s, border-color 0.15s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = 'rgb(132, 204, 22)';
                    e.currentTarget.style.boxShadow = '0 0 0 2px rgb(132, 204, 22)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'rgba(132, 204, 22, 0.4)';
                    e.currentTarget.style.boxShadow = 'none';
                  }}
                >
                  <div className="aspect-[2/3] bg-black">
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
                        size="sm"
                      />
                    )}
                  </div>
                  {comic.isKeyIssue && (
                    <div className="absolute top-1 right-1">
                      <Star className="w-3 h-3 text-orange-400 fill-orange-400" />
                    </div>
                  )}
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-1.5">
                    <p className="text-white text-[10px] font-medium truncate" style={{ fontFamily: 'Hind, sans-serif' }}>
                      {comic.series} #{comic.issueNumber}
                    </p>
                    <p className="text-emerald-400 text-[10px]">
                      {formatPrice(comic.estimatedValue)}
                    </p>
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
