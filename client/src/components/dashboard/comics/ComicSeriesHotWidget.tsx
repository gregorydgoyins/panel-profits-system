import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Flame } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { MetadataCoverRenderer } from '@/components/ui/MetadataCoverRenderer';

export function ComicSeriesHotWidget() {
  const { data: comics } = useQuery<any>({
    queryKey: ['/api/comic-covers/random?limit=15'],
    refetchInterval: 60000
  });

  const items = comics?.data || [];
  
  // Count series
  const seriesCounts = items.reduce((acc: any, comic: any) => {
    const series = comic.series || 'Unknown';
    acc[series] = (acc[series] || 0) + 1;
    return acc;
  }, {});

  const hotSeries = Object.entries(seriesCounts)
    .sort(([, a]: any, [, b]: any) => b - a)
    .slice(0, 4)
    .map(([series, count]: any) => {
      const comic = items.find((c: any) => c.series === series);
      return { series, count, comic };
    });

  return (
    <Card className="h-full !bg-[#1A1F2E] green-rimlight-hover">
      <CardHeader className="pb-2 space-y-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
          <Flame className="w-5 h-5 text-orange-500" />
          Hot Series
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {hotSeries.map(({ series, count, comic }: any, idx: number) => (
          <div key={idx} className="flex gap-2 p-2 rounded-lg transition-colors cursor-pointer secondary-rimlight secondary-red">
            <div className="w-12 h-16 bg-black rounded flex-shrink-0 flex items-center justify-center overflow-hidden">
              <MetadataCoverRenderer
                comic={{
                  title: comic?.title,
                  series: series,
                  publisher: comic?.publisher,
                  issueNumber: comic?.issueNumber,
                  estimatedValue: comic?.estimatedValue,
                  era: comic?.era
                }}
                size="sm"
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                {series}
              </p>
              <div className="flex items-center gap-1 mt-1">
                <div className="flex-1 h-1 bg-slate-700 rounded-full overflow-hidden">
                  <div className="h-full bg-orange-500" style={{ width: '75%' }} />
                </div>
                <span className="text-xs text-orange-500 font-semibold">{count}x</span>
              </div>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
