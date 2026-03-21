import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DollarSign } from 'lucide-react';
import Highcharts from 'highcharts';
import HighchartsReact from 'highcharts-react-official';
import { useQuery } from '@tanstack/react-query';

export function ValueDistributionWidget() {
  const { data: comics } = useQuery<any>({
    queryKey: ['/api/comic-covers/random?limit=40'],
    refetchInterval: 60000
  });

  const items = comics?.data || [];
  
  const valueBuckets = {
    '$0-50': 0,
    '$50-150': 0,
    '$150-500': 0,
    '$500-1k': 0,
    '$1k+': 0
  };

  items.forEach((comic: any) => {
    const value = comic.estimatedValue || 100;
    if (value < 50) valueBuckets['$0-50']++;
    else if (value < 150) valueBuckets['$50-150']++;
    else if (value < 500) valueBuckets['$150-500']++;
    else if (value < 1000) valueBuckets['$500-1k']++;
    else valueBuckets['$1k+']++;
  });

  const options: Highcharts.Options = {
    chart: { type: 'bar', backgroundColor: 'transparent', style: { fontFamily: 'Hind, sans-serif' }, height: 220 },
    title: { text: '' },
    xAxis: { categories: Object.keys(valueBuckets) },
    yAxis: { title: { text: '' }, gridLineColor: '#374151' },
    legend: { enabled: false },
    plotOptions: { bar: { dataLabels: { enabled: true } } },
    series: [{
      type: 'bar',
      name: 'Count',
      data: Object.values(valueBuckets),
      color: '#ec4899'
    } as any]
  };

  return (
    <Card className="h-full !bg-[#1A1F2E] green-rimlight-hover">
      <CardHeader className="pb-2 space-y-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
          <DollarSign className="w-5 h-5 text-pink-500" />
          Value Distribution
        </div>
      </CardHeader>
      <CardContent className="pt-2">
        <HighchartsReact highcharts={Highcharts} options={options} />
      </CardContent>
    </Card>
  );
}
