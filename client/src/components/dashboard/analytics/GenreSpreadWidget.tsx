import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Layers } from 'lucide-react';
import Highcharts from 'highcharts';
import HighchartsReact from 'highcharts-react-official';
import { useQuery } from '@tanstack/react-query';

export function GenreSpreadWidget() {
  const { data: comics } = useQuery<any>({
    queryKey: ['/api/comic-covers/random?limit=40'],
    refetchInterval: 60000
  });

  const items = comics?.data || [];
  
  const genreCounts: any = {};
  items.forEach((comic: any) => {
    if (comic.genres && Array.isArray(comic.genres)) {
      comic.genres.forEach((genre: string) => {
        genreCounts[genre] = (genreCounts[genre] || 0) + 1;
      });
    }
  });

  const genres = Object.entries(genreCounts)
    .sort(([, a]: any, [, b]: any) => b - a)
    .slice(0, 8);

  const options: Highcharts.Options = {
    chart: { type: 'bar', backgroundColor: 'transparent', style: { fontFamily: 'Hind, sans-serif' }, height: 250 },
    title: { text: '' },
    xAxis: { categories: genres.map(([g]) => g) },
    yAxis: { title: { text: '' }, gridLineColor: '#374151' },
    legend: { enabled: false },
    plotOptions: { bar: { dataLabels: { enabled: true } } },
    series: [{
      type: 'bar',
      name: 'Count',
      data: genres.map(([, count]: any) => count),
      color: '#06b6d4'
    } as any]
  };

  return (
    <Card className="h-full !bg-[#1A1F2E] green-rimlight-hover">
      <CardHeader className="pb-2 space-y-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
          <Layers className="w-5 h-5 text-cyan-500" />
          Genres
        </div>
      </CardHeader>
      <CardContent className="pt-2">
        <HighchartsReact highcharts={Highcharts} options={options} />
      </CardContent>
    </Card>
  );
}
