import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Image } from 'lucide-react';
import { Link } from 'wouter';

interface SpotlightComic {
  id: string;
  title: string;
  series: string;
  issueNumber: number;
  coverUrl: string;
  estimatedValue: number;
  isKeyIssue: boolean;
  keyCategory?: string;
  hasRealCover: boolean;
}

export function CoverSpotlightWidget() {
  const { data } = useQuery<{ success: boolean; data: SpotlightComic[] }>({
    queryKey: ['/api/comic-covers/random?limit=9'],
    refetchInterval: 120000
  });

  const comics = (data?.data || []).filter(c => c.hasRealCover && c.coverUrl).slice(0, 9);

  if (comics.length === 0) {
    return (
      <Card className="h-full !bg-[#1A1F2E] dashboard-rimlight-hover overflow-hidden flex flex-col">
        <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
            <Image className="w-4 h-4 text-green-500" />
            Cover Gallery
          </div>
        </CardHeader>
        <CardContent className="flex-1 flex items-center justify-center">
          <div className="animate-pulse text-muted-foreground">Loading covers...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full !bg-[#1A1F2E] dashboard-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-cover-spotlight">
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
          <Image className="w-4 h-4 text-green-500" />
          Cover Gallery
        </div>
        <p className="text-muted-foreground text-xs" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
          Click any cover for details
        </p>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1">
        <div className="h-full grid grid-cols-3 grid-rows-3 gap-2">
          {comics.map((comic) => (
            <Link key={comic.id} href={`/issue/${comic.id}`}>
              <div 
                className="relative w-full h-full rounded overflow-hidden cursor-pointer group transition-all duration-200 secondary-rimlight secondary-cyan border border-gray-700/50 min-h-[80px] bg-black/40"
              >
                <img
                  src={comic.coverUrl}
                  alt={comic.title}
                  className="absolute inset-0 w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                  <div className="absolute bottom-0 left-0 right-0 p-1.5">
                    <p className="text-white text-[10px] font-medium line-clamp-2 leading-tight" style={{ fontFamily: 'Hind, sans-serif' }}>
                      {comic.title}
                    </p>
                    <p className="text-green-400 text-[9px] font-bold mt-0.5">${comic.estimatedValue?.toFixed(2)}</p>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
