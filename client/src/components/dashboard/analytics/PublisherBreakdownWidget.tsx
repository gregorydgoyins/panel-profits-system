import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Building2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';

export function PublisherBreakdownWidget() {
  const { data: comics } = useQuery<any>({
    queryKey: ['/api/comic-covers/random?limit=12'],
    refetchInterval: 60000
  });

  const items = comics?.data || [];
  
  // Count publishers
  const publisherCounts = items.reduce((acc: any, comic: any) => {
    const pub = comic.publisher || 'Unknown';
    acc[pub] = (acc[pub] || 0) + 1;
    return acc;
  }, {});

  const topPublishers = Object.entries(publisherCounts)
    .sort(([, a]: any, [, b]: any) => b - a)
    .slice(0, 5);

  return (
    <Card className="h-full !bg-[#1A1F2E] analytics-rimlight-hover overflow-hidden flex flex-col">
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
          <Building2 className="w-5 h-5 text-green-500" />
          Publishers
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1 space-y-2">
        {topPublishers.map(([pub, count]: any, idx: number) => (
          <Link key={idx} href={`/publisher/${encodeURIComponent(pub)}`}>
            <div className="flex items-center justify-between p-2 hover:bg-slate-700/30 hover:border-green-500/50 rounded-md transition-colors cursor-pointer border border-transparent">
              <span style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{pub}</span>
              <div className="flex items-center gap-2">
                <div className="w-20 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                  <div className="h-full bg-green-500" style={{ width: `${(count / Math.max(...Object.values(publisherCounts) as number[])) * 100}%` }} />
                </div>
                <span className="text-xs text-gray-400 w-6 text-right">{count}</span>
              </div>
            </div>
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}
