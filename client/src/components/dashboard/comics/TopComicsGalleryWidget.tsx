import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Image as ImageIcon, TrendingUp } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { MetadataCoverRenderer } from '@/components/ui/MetadataCoverRenderer';
import { Link } from 'wouter';

export function TopComicsGalleryWidget() {
  const { data: comics } = useQuery<any>({
    queryKey: ['/api/comic-covers/random?limit=6'],
    refetchInterval: 60000
  });

  const items = comics?.data || [];

  return (
    <Card className="h-full !bg-[#1A1F2E] dashboard-rimlight-hover overflow-hidden flex flex-col">
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
          <ImageIcon className="w-4 h-4 text-green-500" />
          Gallery
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1">
        <div className="grid grid-cols-2 gap-2 h-full overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-green-900/50 scrollbar-track-transparent">
          {items.slice(0, 6).map((comic: any, idx: number) => (
            <Link key={idx} href={`/issue/${comic.id}`}>
              <div className="relative rounded overflow-hidden bg-black group h-full secondary-rimlight secondary-red">
                {comic.hasRealCover && comic.coverUrl ? (
                  <img 
                    src={comic.coverUrl} 
                    alt={comic.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <MetadataCoverRenderer 
                    comic={{
                      title: comic.title,
                      series: comic.series,
                      issueNumber: comic.issueNumber,
                      publisher: comic.publisher,
                      era: comic.era,
                      estimatedValue: comic.estimatedValue,
                      gradeValue: comic.gradeValue,
                      gradingCompany: comic.gradingCompany,
                      keyCategory: comic.keyCategory
                    }}
                    size="sm"
                  />
                )}
                
                {/* Info overlay - always visible at bottom */}
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/95 via-black/80 to-transparent p-2 pt-8">
                  <p className="text-sm text-white font-medium truncate leading-tight" style={{ fontFamily: 'Hind, sans-serif' }}>
                    {comic.title}
                  </p>
                  {comic.issueNumber && (
                    <p className="text-xs text-gray-400 truncate" style={{ fontFamily: 'Hind, sans-serif' }}>
                      #{comic.issueNumber}
                    </p>
                  )}
                  <div className="flex items-center justify-between mt-1.5">
                    <div className="flex items-center gap-1 text-green-400">
                      <TrendingUp className="w-3 h-3" />
                      <span className="text-xs font-semibold" style={{ fontFamily: 'Hind, sans-serif' }}>
                        ${comic.estimatedValue?.toLocaleString() || '0'}
                      </span>
                    </div>
                    {comic.isKeyIssue && (
                      <span className="text-[10px] bg-yellow-500/80 text-black px-1.5 py-0.5 rounded font-medium" style={{ fontFamily: 'Hind, sans-serif' }}>
                        KEY
                      </span>
                    )}
                  </div>
                </div>

                {/* Hover effect - show more details */}
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <span className="text-white text-xs px-2 py-1 bg-green-600 rounded" style={{ fontFamily: 'Hind, sans-serif' }}>
                    View Details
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
