import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Calendar } from 'lucide-react';
import Highcharts from 'highcharts';
import HighchartsReact from 'highcharts-react-official';
import { useQuery } from '@tanstack/react-query';

export function DecadeAnalysisWidget() {
  const { data: comics } = useQuery<any>({
    queryKey: ['/api/comic-covers/random?limit=50'],
    refetchInterval: 60000
  });

  const items = comics?.data || [];
  
  const decadeCounts = items.reduce((acc: any, comic: any) => {
    const year = Math.floor(comic.onsaleDate ? new Date(comic.onsaleDate).getFullYear() / 10 * 10 : 2000);
    const decade = `${year}s`;
    acc[decade] = (acc[decade] || 0) + 1;
    return acc;
  }, {});

  const options: Highcharts.Options = {
    chart: { type: 'column', backgroundColor: 'transparent', style: { fontFamily: 'Hind, sans-serif' }, height: 250 },
    title: { text: '' },
    xAxis: { categories: Object.keys(decadeCounts).sort() },
    yAxis: { title: { text: '' }, gridLineColor: '#374151' },
    legend: { enabled: false },
    plotOptions: { column: { dataLabels: { enabled: true } } },
    series: [{
      type: 'column',
      name: 'Comics',
      data: Object.keys(decadeCounts).sort().map(k => decadeCounts[k]),
      color: '#8b5cf6'
    } as any]
  };

  return (
    <Card className="h-full !bg-[#1A1F2E] green-rimlight-hover">
      <CardHeader className="pb-2 space-y-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
          <Calendar className="w-5 h-5 text-purple-500" />
          By Decade
        </div>
      </CardHeader>
      <CardContent className="pt-2">
        <HighchartsReact highcharts={Highcharts} options={options} />
      </CardContent>
    </Card>
  );
}
