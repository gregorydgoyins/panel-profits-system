import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Timer, Flame, Users } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useState, useEffect } from 'react';
import { MetadataCoverRenderer } from '@/components/ui/MetadataCoverRenderer';
import { Link } from 'wouter';

interface Auction {
  id: string;
  title: string;
  currentBid: number;
  bidders: number;
  endsAt: Date;
  comic: any;
  hot: boolean;
}

export function AuctionCountdownWidget() {
  const [now, setNow] = useState(new Date());
  
  const { data } = useQuery<{ success: boolean; data: any[] }>({
    queryKey: ['/api/comic-covers/random?limit=4'],
    refetchInterval: 120000
  });

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const auctions: Auction[] = (data?.data || []).slice(0, 4).map((comic: any, idx: number) => {
    const hoursLeft = [0.5, 2, 8, 24][idx] || 1;
    const endsAt = new Date(now.getTime() + hoursLeft * 60 * 60 * 1000);
    
    return {
      id: comic.id || `auction-${idx}`,
      title: comic.title || `Auction ${idx + 1}`,
      currentBid: (comic.estimatedValue || 500) * (1 + Math.random() * 0.3),
      bidders: Math.floor(Math.random() * 20) + 5,
      endsAt,
      comic: comic,
      hot: hoursLeft < 1
    };
  });

  const formatTime = (endsAt: Date) => {
    const diff = endsAt.getTime() - now.getTime();
    if (diff <= 0) return 'ENDED';
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m ${seconds}s`;
  };

  return (
    <Card className="h-full !bg-[#1A1F2E] markets-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-auction-countdown">
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
            <Timer className="h-4 w-4 text-green-500" />
            Live Auctions
          </div>
          <Badge variant="outline" className="text-xs">
            {auctions.length} Active
          </Badge>
        </div>
        <p className="text-muted-foreground text-xs" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
          Ending soon
        </p>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1">
        <div className="h-full overflow-y-auto space-y-1.5 pr-1">
          {auctions.map((auction) => (
            <Link key={auction.id} href={`/issue/${auction.id}`}>
              <div 
                className={`flex items-center gap-2 p-2 rounded secondary-rimlight ${auction.hot ? 'secondary-red bg-red-500/5' : 'secondary-orange'}`}
              >
                <div className="w-8 h-12 rounded overflow-hidden shrink-0 bg-black">
                  {auction.comic?.hasRealCover && auction.comic?.coverUrl ? (
                    <img 
                      src={auction.comic.coverUrl} 
                      alt={auction.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <MetadataCoverRenderer
                      comic={{
                        title: auction.title,
                        series: auction.comic?.series,
                        publisher: auction.comic?.publisher,
                        issueNumber: auction.comic?.issueNumber,
                        estimatedValue: auction.currentBid,
                        era: auction.comic?.era
                      }}
                      size="sm"
                    />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1 mb-0.5">
                    <span className="text-xs truncate flex-1">{auction.title}</span>
                    {auction.hot && <Flame className="w-3 h-3 text-red-500 shrink-0" />}
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-green-500">
                      ${auction.currentBid.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </span>
                    <div className="flex items-center gap-1">
                      <Users className="w-3 h-3 text-muted-foreground" />
                      <span className="text-[10px] text-muted-foreground">{auction.bidders}</span>
                    </div>
                  </div>
                  <div className={`text-[10px] mt-0.5 ${auction.hot ? 'text-red-500' : 'text-yellow-500'}`}>
                    {formatTime(auction.endsAt)}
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
